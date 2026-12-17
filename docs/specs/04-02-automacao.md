# Fila, tentativas e publicação automática

**Fase:** 4 · IA e operação · **Situação:** em andamento (parte 1, rascunho local) · **Precisa de:** 04-04, 03-08, 03-09 · **Issue:** [#15](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/15)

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

Parte 1 de 2 (rascunho para revisão do Calderón; limite de ~400 linhas por PR). Nada é publicado em canal real: o canal é o simulador de 03-08 (D-008/D-009).

**Mudanças**

- Migração `20261217040000_automation_publish.sql` (só funções `service_role`): `automation_candidate_reviews` (avaliações sem resposta, de comércio ativo com a automação ligada, em conexão simulada conectada e não anonimizada), `automation_create_responses` (cria `responses` `origin = 'ai'`, `pending`, com trava na avaliação; a reconciliação de 04-04 a enfileira) e `automation_channel_context` (dados do canal só para quem tem a reserva vigente; nulo se a conexão não for simulada e conectada).
- `automation-scheduler`: `collect.ts` aplica `isEligible` (03-09) aos candidatos e cria só as elegíveis; depois chama a reconciliação.
- `_shared/automation/simulated_channel.ts`: canal do consumidor sobre os adaptadores simulados de 03-08 (`publish_reply`/`get_reply` de Google e Meta). Reaproveita `classifyPublishError`: falha anterior ao envio vira `not_sent`; sem prova (inclusive 5xx e timeout) vira `uncertain`; avaliação não encontrada para a conexão vira `rejected` (`review_removed`). `automation-consumer` troca `noChannel` por ele. `Target` ganha `responseId` e `leaseToken`.
- Resultado: resposta elegível sai de `pending`, é gerada, publicada em modo simulado e termina em `published` ("confirmada, modo simulado"; `externally_published` continua falso).

**Pressupostos e limites (perguntas para o Calderón)**

1. **Ingestão de avaliações:** nada hoje grava avaliações dos adaptadores em `reviews`; a coleta (02-01/02-03 para o banco) fica para a parte 2. A parte 1 só atende avaliações já gravadas.
2. **Conta simulada:** `connect_simulated_channel` não grava `external_account_id`, mas os simuladores aceitam só contas fixas (`account-synthetic-google`, `page-synthetic-001`). Usei essas contas quando o campo é nulo. Isso também significa que `reserve_response_publish` (03-08, manual) falha com conexão criada pelo site; confirmar.
3. **Ausência no canal:** o simulador é volátil (memória do isolate). A consulta que não acha a resposta devolve `inconclusive` (como 03-08), nunca `absent`; logo `uncertain_result` não se resolve sozinho depois de reinício. A spec manda permitir nova tentativa com ausência confirmada: precisa de decisão (estado do simulador no banco?).
4. **Recusa confirmada:** só mapeei "avaliação não encontrada" para `rejected`; conteúdo recusado não existe nos simuladores. 03-08 trata `not_found` de Meta como falha recuperável para humanos.
5. **Desligar a automação** não cancela respostas `pending` já criadas; a elegibilidade só é aplicada na criação.
6. **Cota esgotada (IA, banco, função):** o consumidor responde `automation_unavailable` (503) e a IA grava `quota` em `last_error_code`; falta o aviso na tela (03-06/03-05) e o teste T-013 na prévia.
7. Candidatos: 200 mais recentes por execução; avaliações inelegíveis ficam sem resposta e reaparecem (teto documentado no SQL).

**Parte 2 (pendente):** ingestão de avaliações novas pelos adaptadores, prova ponta a ponta nos dois simuladores na prévia com o Cron, T-013 (cota), aviso de automação indisponível, decisões 2 a 5.

## Como testar

- `deno check supabase/functions` e `deno test supabase/functions` (2026-12-17): sem erros, 80 testes passaram, incluindo `simulated_channel_test.ts` (5), `automation-scheduler/collect_test.ts` (2) e os 6 de 04-04 sem mudança.
- `supabase/tests/automation_publish.sql` (candidatas, linha pendente única, contexto do canal e privilégios): **não verificado**, escrito sem PostgreSQL local; roda no job do CI.
- **Não verificado:** fluxo ponta a ponta na prévia (`mesa10-preview`) e recuperação de falhas reais.
