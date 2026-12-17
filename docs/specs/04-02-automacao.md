# Fila, tentativas e publicação automática

**Fase:** 4 · IA e operação · **Situação:** em revisão (partes 1 e 2) · **Precisa de:** 04-04, 03-08, 03-09 · **Issue:** [#15](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/15)

## O que faz

Supabase Cron e Supabase Queues (`pgmq`) orquestram, em Edge Functions TypeScript, a coleta de avaliações novas, a criação da resposta, a geração com as travas de 04-01, a publicação pelo adaptador do canal e a recuperação de pendências. O estado de cada resposta fica em `responses` no PostgreSQL; a fila transporta só o ID.

A base (fila, Cron, reserva, tentativas e reconciliação com IA e canal falsos) é entregue em 04-04; esta tarefa liga a elegibilidade de 03-09 e a publicação pelas funções de 03-08 (D-011). As regras abaixo valem para as duas.

## O que não faz

- Não declara publicação sem confirmação do canal e não repete envio sem consultar o canal antes.
- Não publica em Google ou Facebook reais: na primeira entrega usa os simuladores identificados (D-008/D-009); a troca por API real depende de permissões e prova próprias.
- Não cria telas nem regras de elegibilidade e tom (03-06), nem ações manuais de publicar, editar e apagar (03-05); apenas as consome.
- Não contrata plano pago (D-010).

## Concluída quando

- [ ] Avaliação elegível recebe no máximo uma resposta publicada, mesmo com mensagem entregue duas vezes ou consumidores concorrentes.
- [ ] Falha da IA, do canal, cota esgotada ou queda do consumidor deixam a resposta em estado recuperável, retomada pela reconciliação.
- [ ] Resultado incerto, incluindo `publishing` com reserva vencida, é consultado no canal antes de qualquer nova tentativa; consulta inconclusiva mantém o bloqueio.
- [ ] Só falha comprovadamente anterior ao envio vira `temporary_failure`; quando não há prova de ausência de escrita (inclusive 5xx), vira `uncertain_result`.
- [ ] Recusa confirmada pelo canal termina em `rejected` com motivo registrado e não gera nova tentativa.
- [ ] Falha recuperável que esgota as tentativas pausa a automação daquela resposta com motivo visível e pode ser retomada após correção, sem virar `rejected`.
- [ ] Mensagem enfileirada é consumida pelo job do Cron, sem chamada manual.
- [ ] Cota esgotada (IA, banco ou função) aparece como automação indisponível, sem afirmar que a automação está ativa.

## Testes

- Unidade: transições de estado, limite de tentativas e decisão de reenfileirar (incluindo recusa confirmada → `rejected` sem reenfileirar e limite esgotado → pausa retomável em `temporary_failure`), com fila, IA e canal falsos.
- Integração: migrações com `pgmq` e Cron em PostgreSQL descartável (`supabase/tests/`), reentrega da mesma mensagem, consumidor interrompido depois de `ready` e depois do aceite do canal antes de `published`, os casos de timeout e 5xx de T-009 e reconciliação.
- Ponta a ponta: fluxo completo nos dois simuladores na prévia `mesa10-preview`, com o consumidor disparado só pelo job do Cron.
- **Linhas do plano de testes:** T-009, T-010, T-013, T-030; contribui para T-031. T-006 ficou histórica com D-005.

## Como será construída

- **Coleta e enfileiramento (Cron):** um job do Supabase Cron chama periodicamente uma Edge Function de agendamento. Ela usa os adaptadores de leitura (02-01/02-03) para gravar avaliações novas, aplica a configuração do comércio (`automation_configs`, 03-06), cria a linha em `responses` (`origin = 'ai'`, `status = 'pending'`) **antes** de enfileirar e só então envia o ID da resposta ao `pgmq`.
- **Gatilho do consumidor (Cron):** o `pgmq` não executa ninguém ao receber mensagem. Um segundo job do Supabase Cron chama a Edge Function de consumo em intervalo curto (ordem de 1 minuto, ajustado à cota do Free); cada chamada lê um lote limitado e encerra. Sem esse job as respostas ficariam enfileiradas indefinidamente, por isso o teste de ponta a ponta comprova que uma mensagem enfileirada é consumida pelo job, sem chamada manual.
- **Consumidor:** a Edge Function de consumo lê mensagens do `pgmq` com tempo de invisibilidade. Para cada ID, reserva a resposta por `UPDATE … WHERE status IN (…)` condicional (só um consumidor avança), chama `generateReply` de 04-01, grava `ready`, `blocked` ou `temporary_failure` com `ai_model` e `last_error_code`, e passa a `publishing`. O índice único `idx_responses_one_published_per_review` impede duas respostas em `publishing`/`published`/`uncertain_result` para a mesma avaliação.
- **Publicação:** o adaptador do canal (02-02/02-04) publica. Confirmação grava `published`, `external_reply_id` e `published_at`; falha recuperável comprovadamente anterior ao envio (conexão recusada, timeout antes do envio, limite de taxa, cota, permissão que pode ser restabelecida) grava `temporary_failure`; recusa confirmada pelo canal (conteúdo recusado, avaliação removida) grava o estado terminal `rejected`, com o motivo em `last_error_code`, e nunca volta à fila; quando o adaptador não consegue comprovar ausência de escrita (timeout depois do envio, conexão perdida aguardando a confirmação, erro 5xx do canal, resposta ambígua) grava `uncertain_result`, nunca `temporary_failure`. A mensagem só é removida da fila depois de o estado estar gravado.
- **Reconciliação (Cron):** reenfileira respostas paradas em `pending`, `generating`, `validating`, `ready` (consumidor caiu antes do envio) ou `temporary_failure` além de um prazo e dentro do limite de tentativas; `rejected`, `blocked`, `published` e `deleted` são terminais e não são reenfileirados; esgotado o limite de tentativas, a resposta permanece em `temporary_failure` com o motivo em `last_error_code` e a reconciliação deixa de reenfileirá-la (tentativas automáticas pausadas, motivo visível); após a correção, a retomada zera a contagem e reenfileira, sem que a falha seja apresentada como recusa definitiva; para `uncertain_result` e para `publishing` com reserva vencida (consumidor caiu durante ou depois do envio, antes de gravar o resultado), consulta o canal antes de qualquer reenvio: resposta encontrada grava `published`; ausência confirmada permite nova tentativa; consulta que falha ou é inconclusiva mantém `uncertain_result`, e o índice único continua bloqueando outra publicação para a avaliação. Mensagem perdida ou expirada não perde trabalho, porque o estado está em `responses`.
- **Contrato a acrescentar:** `responses` ainda não guarda contagem de tentativas nem próximo horário de tentativa, e o `CHECK` de `status` não tem estado terminal para recusa confirmada do canal; a migração desta tarefa precisa adicionar as colunas de tentativa e o valor `rejected` ao `CHECK` (nomes em inglês, D-006).
- **Segredos e autorização:** `CF_ACCOUNT_ID`, `CF_AI_TOKEN`, `AI_MODEL_PRIMARY` e `AI_MODEL_FALLBACK` nos segredos das funções no Supabase, nunca no repositório nem no GitHub. As funções de agendamento e consumo não são públicas: o Cron as chama com credencial guardada no servidor, e a chave administrativa não sai delas.
- **Entrega em partes (D-011):** a base de fila, Cron, reserva, tentativas e reconciliação, testada com IA e canal falsos, é a tarefa 04-04; esta tarefa liga a elegibilidade real (03-09) e a publicação (03-08).
- **Riscos:** limites do plano Free (tempo e CPU das Edge Functions, 500 MB de banco, pausa do projeto após inatividade) e cota diária de Neurons do Workers AI compartilhada entre os modelos; disponibilidade de `pgmq` e Cron no Free a confirmar na prévia. Medir e reportar em T-030/T-031.

## Onde no código

- `supabase/migrations/`: fila `pgmq`, jobs do Cron e colunas de tentativa em `responses`.
- `supabase/functions/`: Edge Functions de agendamento e de consumo (nomes a definir na implementação, área nova no `docs/code-roadmap.md`).
- `supabase/functions/_shared/ai/` (04-01, PR #69) e os adaptadores de canal de 02-01 a 02-04, reaproveitados como módulos.
- `supabase/tests/`: testes de fila, reentrega e reconciliação.

## Origem

FR-09, FR-14, FR-15, UC-03, F-01 a F-04, F-07, D-004, D-008, D-009, D-010. D-001 e D-005 ficam como histórico.

## Resultado da entrega

Entrega dividida em duas partes para respeitar o limite de tamanho por PR; nada é publicado em canal real (D-008/D-009).

**Mudanças — Parte 1 (#108, integrada na `main`)**

- Migração `20261217040000_automation_publish.sql` (só funções `service_role`): `automation_candidate_reviews`, `automation_create_responses` (`origin = 'ai'`, `pending`, com trava na avaliação) e `automation_channel_context`.
- `automation-scheduler/collect.ts`: aplica `isEligible` (03-09) aos candidatos e cria só as respostas elegíveis antes de `automation_reconcile`.
- `_shared/automation/simulated_channel.ts`: canal do consumidor sobre os adaptadores simulados de 03-08 (`publish_reply`/`get_reply` de Google e Meta), reaproveitando `classifyPublishError`.

**Mudanças — Parte 2 (coleta sintética persistida, pausa e correções de publicação simulada)**

- Migração `20261217060000_automation_collect_reviews.sql` (`service_role`): `automation_simulated_connections` (prioriza conexões `simulated` + `connected` de comércios ativos ainda não sincronizadas), `automation_store_reviews` (grava avaliações pós-`connected_at` em `public.reviews` com deduplicação `(commerce_id, channel, external_review_id)` e atualiza `last_sync_at`/`last_sync_status`/`last_sync_error`) e trigger `automation_configs_disable_pause` (ao desligar `enabled`, remove placeholders `pending` de IA ainda sem texto e pausa rascunhos/retentativas de IA não reservados com `last_error_code = 'automation_disabled'`).
- `automation-scheduler/ingest.ts` + `index.ts`: projeta de forma determinística os catálogos sintéticos de 02-01 (`GOOGLE_SYNTHETIC_CATALOG`, 29 avaliações únicas) e 02-03 (`META_SYNTHETIC_CATALOG`, 5 recomendações pós-ativação) na linha do tempo pós-`connected_at` de cada conexão simulada antes de chamar `collect` e `automation_reconcile`.
- Publicação manual simulada (03-08): `response-actions/index.ts` aplica o mesmo fallback `SIMULATED_ACCOUNT` quando `external_account_id` é nulo (mantendo `external_account_id` nulo no modo simulado para preservar `idx_channel_connections_active_external` para contas reais) e mapeia rejeição de JWT (`28000`/`PGRST30*`/HTTP 401) para 401; `supabase/config.toml` declara `[functions.response-actions]` para publicação automática na prévia `mesa10-preview`.

**Decisões e limites consolidados**

- `external_account_id` permanece nulo em `connect_simulated_channel`; simuladores usam `SIMULATED_ACCOUNT` tanto no consumidor quanto em `response-actions`.
- Simulador volátil mantém `inconclusive` quando ausente após reinício (postura segura de T-009/03-08, sem reenvio às cegas).
- Pendentes: prova ponta a ponta na prévia hospedada `mesa10-preview` após merge/deploy desta parte 2 (T-030/T-031) e aviso visual de cota esgotada na tela (T-013).

## Como testar

- `powershell -File supabase/tests/run-local.ps1` (PostgreSQL 18 descartável, 2026-12-17): todas as 15 migrações e 12 suítes SQL passaram, incluindo `automation_publish.sql` e `automation_collect_reviews.sql` (privilégios, ingestão pós-conexão, deduplicação, registro de erro de sincronização e pausa ao desligar automação).
- Em `supabase/functions/`: `npx --yes deno@2.9.9 check */index.ts` e `npx --yes deno@2.9.9 test --node-modules-dir=auto` (2026-12-17): sem erros de tipo e 82 testes passaram (incluindo `ingest_test.ts` validando leitura dos catálogos Google/Meta e publicação tanto automática quanto manual com `external_account_id` nulo).
- Regressão da aplicação: `uv run --locked pytest` em `backend/` (95 passaram) e `npm run test`, `npm run typecheck` e `npm run lint` em `frontend/` (73 passaram).
- Checagem Blueprint (`npx --yes blueprintlabs@0.4.1 check`): informativa (registrada abaixo/no PR).
- **Não verificado localmente:** disparo real pelo Cron na prévia hospedada `mesa10-preview` e aviso de cota esgotada na interface (T-013).
