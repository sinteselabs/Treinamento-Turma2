# Plano de trabalho

**Projeto:** Mesa10 · **Versão:** 0.1 · **Data:** 2026-11-20

> **Em resumo:** D-010 aprovou migrar a base de execução para Supabase Auth/PostgreSQL/Edge Functions/Cron/Queues, mantendo Pages. As tarefas 01-01/01-03/01-05/01-06 registram entregas históricas Cloudflare e a prévia atual; 01-08 inicia o esquema Supabase. O alvo e a ordem de PRs estão em `docs/supabase-migration.md`. D-008/D-009 preservam a demonstração sintética identificada.

## Migração D-010 antes das próximas tarefas de produto

Dividir em PRs revisáveis: decisão e contratos; PostgreSQL/RLS; Auth/API mínima; Cron/Queues, adaptadores e deploy. A fase 3 depende da base Supabase validada em prévia isolada. As specs já concluídas da base Cloudflare permanecem como evidência histórica; atualizar specs futuras, comandos, CI e diagramas no PR que substituir cada componente. Não fechar uma issue antiga de produto com um PR que só prepara a migração. Não transferir tráfego nem descartar dados da prévia anterior antes da validação e de um plano de retorno.

## Como o trabalho avança

- D-011 separou o contrato ou backend de cada tarefa restante (03-07, 03-08, 03-09, 04-04, 04-05, 05-03) da tela ou ligação, que mantém o número original; D-012 registra os responsáveis.
- Cada tarefa tem spec própria e dependências explícitas. Tarefas independentes podem ocorrer em paralelo, cada uma em branch própria; integrar uma por vez após revisão e testes. Dividir uma tarefa antes de executá-la se ultrapassar aproximadamente 400 linhas alteradas ou 10 arquivos por entrega.
- Pedro e Sofia são responsáveis pelas interfaces, API de produto, contas, permissões, canais, avaliações e respostas. Calderón e Lucas são responsáveis pela geração e validação por IA, filas/agendamento, D1, Cloudflare, CI e deploys. Uma pessoa de outra frente revisa contratos compartilhados; ninguém aprova o próprio trabalho.
- A equipe decide e executa a liberação técnica e entrega o sistema funcionando a Erick. A aceitação comercial e final do escopo cabe a Erick; sua forma exata de aceite será acertada antes da entrega.
- Ao fim da fase 2, registrar quais contratos foram provados com simuladores e quais operações externas continuam sem prova. Publicação simulada não é publicação no Facebook ou Google.
- Nenhum plano pago é contratado sem nova decisão; monitorar as cotas gratuitas desde a fase 1.

### Conclusão comum a toda tarefa

- Critérios da spec verificados e resultado descrito nela, incluindo riscos, suposições e o que não foi comprovado.
- Testes pertinentes passando; build, tipos e lint quando aplicáveis. As checagens obrigatórias da aplicação devem estar verdes; a checagem documental Blueprint de 01-04 começa informativa e seu resultado deve ser registrado.
- Revisão por outra pessoa, sem segredos em Git, e mapa do código atualizado para pastas criadas ou movidas.
- A spec recebe comandos e resultado de teste reproduzível quando a entrega é feita.

## Como executar, testar e publicar

| O quê | Como | Criado por |
|---|---|---|
| Backend local | `uv run uvicorn app.main:app --reload` em `backend/` (comando planejado) | 01-01 |
| Testes backend | `uv run pytest` em `backend/` (planejado) | 01-01 |
| Frontend local | `npm run dev` em `frontend/` (planejado) | 01-02 |
| Testes, tipos e build frontend | `npm run test`, `npm run typecheck`, `npm run lint`, `npm run build` em `frontend/` (planejados) | 01-02 |
| Ponta a ponta | Playwright, comando a definir na tarefa, com contas e ambiente de teste separados | 05-01 |
| CI documental | Checagem Blueprint em PR, inicialmente informativa; falhas visíveis sem bloquear integração | 01-04 |
| CI da aplicação | Testes, lint, tipos e build em PR; integração somente com checagens obrigatórias verdes | 01-03 |
| CI PostgreSQL | Aplicar migrações em banco descartável e testar isolamento; job novo deve passar antes de integrar 01-08 | 01-08 |
| Migrações D1 | Esquema inicial versionado e validado em banco descartável | 01-05 |
| Configuração Cloudflare | Bindings D1, Queues, Cron e Workers AI, com exemplo sem segredos | 01-06 |
| Ambientes | Local, prévia Cloudflare histórica e prévia Supabase isolada (`mesa10-preview`) conforme `playbooks/supabase-preview.md`; modo sintético identificado; canais reais exigem credenciais autorizadas e prova | 01-03, 01-09, 05-02 |
| Segredos | Variáveis e segredos do ambiente Cloudflare; exemplos sem valores reais no repositório; proteção de arquivos locais e logs OAuth antes de uso real | 01-06, 01-07, 01-03 |
| Publicação | Deploy versionado de Pages e Workers após checagens; rollback à versão anterior e migração de dados compatível | 01-03, 05-02 |

Os comandos são contratos do plano; ainda não existem e serão confirmados quando as tarefas correspondentes criarem código e configuração. `docs/test-plan.md` liga cada verificação à tarefa.

## Fases

| Fase | Resultado | Critério de conclusão |
|---|---|---|
| 1 · Base | Site, API, teste e implantação mínima Cloudflare | Comandos locais e CI passam; Pages e Worker respondem; CPU gratuita é medida. |
| 2 · Prova dos canais | Contratos e simulação dos fluxos Google e Meta | Leitura e resposta sintéticas testadas nos dois adaptadores, com estados fiéis e limites externos documentados. |
| 3 · Produto web | Onboarding, contas, permissões, avaliações, respostas e configuração | Jornadas de dono, gerente e funcionário funcionam e respeitam o comércio. |
| 4 · IA e operação | Geração, mascaramento, travas, fallback, fila, recuperação e exclusão | Fluxo automático confiável e estados verificáveis; falhas não geram publicação falsa ou duplicada. |
| 5 · Entrega | Testes completos, revisão de privacidade, deploy e repasse | Critérios de D-008/D-009 e testes de aceitação sintéticos demonstrados; Erick recebe operação e acesso documentados. |

## Tarefas

| Nº | Tarefa e resultado | Responsáveis | Precisa de | Spec | Issue |
|---|---|---|---|---|---|
| 01-01 | Criar API FastAPI local, rota de saúde e teste passando | Pedro e Sofia | - | `specs/01-01-api-base.md` | [#1](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/1) |
| 01-02 | Criar site React/TS com design system e teste/build passando | Pedro e Sofia | - | `specs/01-02-site-base.md` | [#2](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/2) |
| 01-03 | Implantar prévia Pages/Worker e CI da aplicação | Lucas e Calderón | 01-01, 01-02, 01-04, 01-05, 01-06 | `specs/01-03-cloudflare-base.md` | [#3](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/3) |
| 01-04 | Criar CI documental Blueprint informativo | Lucas e Calderón | - | `specs/01-04-blueprint-check.md` | [#21](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/21) |
| 01-05 | Criar migração inicial do D1 | Lucas e Calderón | - | `specs/01-05-d1-migracao-inicial.md` | [#22](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/22) |
| 01-06 | Declarar configuração Cloudflare D1, Queues, Cron e Workers AI | Lucas e Calderón | - | `specs/01-06-cloudflare-config.md` | [#23](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/23) |
| 01-07 | Proteger segredos locais e callbacks OAuth antes da implantação | Calderón e Lucas | 01-06; antes de credenciais ou OAuth reais | `specs/01-07-segredos-oauth.md` | [#28](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/28) |
| 01-08 | Portar esquema para PostgreSQL e políticas RLS de leitura | Calderón e Lucas | D-010; PR documental #48 | `specs/01-08-supabase-schema-rls.md` | [#49](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/49) |
| 01-09 | Criar função de saúde Supabase Edge e checagem Deno no CI | Calderón e Lucas | D-010; PR documental #48 | `specs/01-09-supabase-edge-base.md` | [#56](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/56) |
| 02-01 | Ler avaliações novas do Google com conta autorizada | Pedro e Sofia | 01-03 | `specs/02-01-google-leitura.md` | [#4](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/4) |
| 02-02 | Publicar e confirmar resposta real no Google | Pedro e Sofia | 02-01 | `specs/02-02-google-publicacao.md` | [#5](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/5) |
| 02-03 | Ler recomendações novas do Facebook com conta autorizada | Pedro e Sofia | 01-03 | `specs/02-03-facebook-leitura.md` | [#6](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/6) |
| 02-04 | Provar publicação real de resposta no Facebook | Pedro e Sofia, apoio de Lucas e Calderón | 02-03 | `specs/02-04-facebook-publicacao.md` | [#7](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/7) |
| 03-00 | Criar wireframes visuais das seis telas e estados | Pedro e Sofia | - | `specs/03-00-wireframes-visuais.md` | [#32](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/32) |
| 03-01 | Contas e sessões com Supabase Auth e isolamento por comércio com PostgreSQL RLS (D-010) | Pedro e Sofia | 01-08 | `specs/03-01-contas-comercios.md` | [#8](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/8) |
| 03-02 | Criar convites e seis permissões independentes | Pedro e Sofia | 03-01 | `specs/03-02-equipe-permissoes.md` | [#9](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/9) |
| 03-03 | Criar telas de login, equipe, onboarding e conexão | Pedro e Sofia | 03-00, 03-02, 02-01, 02-03 | `specs/03-03-onboarding-equipe.md` | [#10](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/10) |
| 03-04 | Criar tela de avaliações e histórico de autor | Pedro e Sofia | 03-00, 03-01, 03-07 | `specs/03-04-avaliacoes.md` | [#11](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/11) |
| 03-05 | Criar tela de resposta manual, edição, exclusão e estados | Pedro e Sofia | 03-00, 03-04, 03-08 | `specs/03-05-respostas.md` | [#12](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/12) |
| 03-06 | Criar tela da configuração da seleção e ativação automática | Pedro e Sofia | 03-00, 03-09 | `specs/03-06-configuracao.md` | [#13](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/13) |
| 03-07 | Criar consulta paginada de avaliações (RPC) | Pedro e Sofia | 01-08, 02-01, 02-03 | `specs/03-07-consulta-avaliacoes.md` | [#81](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/81) |
| 03-08 | Criar funções de resposta, edição e exclusão com permissão e versão | Calderón | 01-08, 03-02, 02-02, 02-04 | `specs/03-08-funcoes-resposta.md` | [#82](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/82) |
| 03-09 | Criar gravação da configuração e elegibilidade | Lucas | 01-08, 03-02 | `specs/03-09-elegibilidade.md` | [#83](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/83) |
| 03-10 | Criar sugestão de resposta da IA sob demanda | Pedro | 03-05, 04-01 | `specs/03-10-sugestao-ia.md` | [#111](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/111) |
| 04-01 | Criar mascaramento, geração, validações e fallback da IA | Calderón e Lucas | — | `specs/04-01-ia-guardrails.md` | [#14](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/14) |
| 04-02 | Ligar a fila à elegibilidade e à publicação | Calderón e Lucas, integração com Pedro e Sofia | 04-04, 03-08, 03-09 | `specs/04-02-automacao.md` | [#15](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/15) |
| 04-03 | Criar encerramento de conta e exclusão dos dados locais | Pedro e Sofia, apoio de Lucas | 04-05, 03-08 | `specs/04-03-retencao-exclusao.md` | [#16](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/16) |
| 04-04 | Criar base da fila, tentativas e reconciliação com IA e canal falsos | Lucas, com Calderón | 01-08, 01-09, 04-01 | `specs/04-04-base-fila.md` | [#84](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/84) |
| 04-05 | Criar expiração agendada dos dados locais | Lucas | 01-08 | `specs/04-05-expiracao.md` | [#85](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/85) |
| 05-01 | Verificar segurança, acessibilidade, desempenho e fluxo real | Toda a equipe | 03-03, 04-03, 05-03 | `specs/05-01-validacao.md` | [#17](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/17) |
| 05-02 | Publicar versão validada e entregar operação a Erick | Toda a equipe; Lucas conduz deploy | 05-01 | `specs/05-02-entrega.md` | [#18](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/18) |
| 05-03 | Criar base de testes ponta a ponta e acessibilidade | Quem liberar primeiro | 01-02 | `specs/05-03-base-e2e.md` | [#86](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/86) |

### Acompanhamento no GitHub Issues

Cada tarefa tem uma issue em `Erick-wilding675/Treinamento-Turma2`, com milestone da fase, labels `fase:*`, `frente:produto` ou `frente:ia-infra`, `D-001` quando aplicável, e dependências nativas ("blocked by") iguais à coluna "Precisa de". A spec continua sendo a fonte do escopo; a issue acompanha o andamento. Feche a issue pelo PR que conclui a tarefa (`Closes #N`) e só depois de cumprir a conclusão comum.

## Dependências de pessoas e serviços

- A fase 2 usa simuladores por D-008/D-009; perfil Google, Página Meta e permissões oficiais serão necessários somente para validação externa futura. Publicação real no Facebook continua sem rota confirmada.
- A política de retenção, a base legal, o papel de cada agente de dados, os textos de privacidade e o tratamento internacional precisam de validação com Erick e revisão jurídica antes de operar com clientes reais.
- Erick deve confirmar escopo final, critérios de seleção da automação e aceite da entrega. A equipe pode desenvolver e testar o que independe dessas respostas.
- Se o plano gratuito atingir CPU, banco, fila ou IA antes de cumprir a automação real, trazer a decisão de custo à pessoa. D-005 não autoriza gasto.
