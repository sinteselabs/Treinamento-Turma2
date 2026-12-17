# Mapa do código

> **Em resumo:** D-010 inicia o alvo Supabase em `supabase/`; `backend/` e `tests/` preservam a prévia Cloudflare até a transição. O site permanece em `frontend/`.

## Como usar

Encontre a área citada na spec, leia apenas seus caminhos e os documentos necessários ao contrato. Execute os testes da área durante o trabalho e a suíte completa antes da entrega. Ao criar uma pasta, mova sua linha da seção Planejado para Áreas e registre o comando real de teste.

## Áreas existentes

| Área | Caminho | Conteúdo | Ler quando |
|---|---|---|---|
| Plano e specs | `docs/plan.md`, `docs/specs/` | Sequência, dependências e critérios por tarefa | Iniciar ou encerrar uma tarefa |
| Roteiro da prévia Supabase | `docs/playbooks/supabase-preview.md` | Configuração de projeto isolado, Auth, migrações, frontend, função e verificação | Preparar ou validar a prévia D-010. |
| Arquitetura e dados | `docs/architecture.md`, `docs/data-model.md`, `docs/data-classification.md` | Contratos, dados e limites de privacidade | Alterar API, persistência ou IA |
| Testes planejados | `docs/test-plan.md` | Evidências exigidas para cada requisito de qualidade e falha | Implementar ou validar comportamento |
| Esquema PostgreSQL e RLS | `supabase/migrations/` | Sete entidades portadas de D1, políticas de leitura, cadastro atômico do comércio, funções de equipe (03-02) e RPCs de resposta (03-08), com auditoria de equipe em `private`; nenhuma escrita direta nas tabelas pelo navegador | Alterar persistência ou autorização. Validar com `supabase/tests/run-local.ps1`. |
| Consulta de avaliações | `supabase/migrations/20261217030600_list_reviews.sql`, `supabase/tests/list_reviews.sql` | 03-07 · RPC de leitura com RLS, origem, cursor e histórico por autor e canal | Integrar 03-04/03-08. Testar com a suíte PostgreSQL e medir com a opção de [03-07](specs/03-07-consulta-avaliacoes.md). |
| Conexões no onboarding | `supabase/migrations/20261216190000_channel_connections.sql`, `supabase/migrations/20261216230000_connect_simulated_channel.sql`, `supabase/tests/channel_connections.sql` | RPCs `list_channel_connections` e `connect_simulated_channel`, exclusivas do dono, e modo do canal | Alterar o contrato descrito em `docs/data-model.md`. |
| Supabase Edge Functions | `supabase/functions/`, `supabase/config.toml` | Função pública de saúde e `response-actions` declaradas na configuração Supabase; cada função valida credencial ou JWT próprio | Alterar API ou configuração Supabase. Validar com Deno e CI; deploy remoto fica para prévia isolada. |
| Automação (fila) | `supabase/functions/automation-consumer/`, `supabase/functions/automation-scheduler/`, `supabase/migrations/*_automation_queue.sql`, `supabase/migrations/*_automation_reconcile.sql`, `supabase/migrations/*_automation_publish.sql`, `supabase/migrations/*_automation_collect_reviews.sql`, `supabase/functions/_shared/automation/simulated_channel.ts`, `supabase/tests/automation_queue.sql`, `supabase/tests/automation_reconcile.sql`, `supabase/tests/automation_publish.sql`, `supabase/tests/automation_collect_reviews.sql` | Fila `pgmq`, jobs do Supabase Cron, reserva, tentativas e reconciliação (04-04); ingestão sintética dos adaptadores 02-01/02-03 em `reviews`, candidatas elegíveis (03-09), pausa ao desligar automação e publicação simulada pelo canal de 03-08 (04-02); Cron autentica com `automation_cron_secret` do Vault e `AUTOMATION_CRON_SECRET` nas funções | Alterar estados de `responses`, coleta, tentativas ou jobs: seguir `docs/specs/04-02-automacao.md` e testar com `deno test` e o job PostgreSQL. |
| IA de respostas (AI-01) | `supabase/functions/_shared/ai/` | Mascaramento de dados pessoais, payload ao endpoint de chat completions do Workers AI, fallback limitado e validação da resposta (04-01); configurado por `CF_ACCOUNT_ID`, `CF_AI_TOKEN`, `AI_MODEL_PRIMARY` e `AI_MODEL_FALLBACK` | Alterar geração ou travas da IA. Testar com `deno test _shared/ai/reply_test.ts` em `supabase/functions/`. |
| Elegibilidade da automação | `supabase/functions/_shared/automation/`, `supabase/migrations/20261216230900_automation_config.sql`, `supabase/tests/automation_config.sql` | `isEligible` sem I/O e gravação validada e versionada de `automation_configs` por `save_automation_config` (03-09), usada pela 04-02 | Alterar o formato de `selection_criteria_json`: mudar SQL, TypeScript e os dois testes juntos. |
| Encerramento de conta | `supabase/migrations/20261217052000_close_commerce_account.sql`, `supabase/tests/close_commerce_account.sql` | 04-03 · RPC do dono que desativa a equipe, desconecta canais, apaga avaliações, respostas e configuração e grava trilha só com contagens | Tela de encerramento (Pedro e Sofia), exclusão da conta de login e tratamento de backups ficam de fora. Testar com a suíte PostgreSQL. |
| Retenção de avaliações e respostas | `supabase/migrations/20261217030100_retention_expiry.sql`, `supabase/migrations/20261217030400_retention_anonymized_marker.sql`, `supabase/tests/retention_expiry.sql` | Expiração por categoria e marcador explícito de anonimização; o ID recebido do canal não indica se a avaliação já foi tratada | Alterar prazos ou anonimização. Validar com `supabase/tests/run-local.ps1`. |
| Testes PostgreSQL | `supabase/tests/` | Inicialização local descartável, isolamento, equipe, automação e respostas com permissão e versão (`response_actions.sql`) | Alterar migrações ou RLS. Requer PostgreSQL 17+ CLI no PATH. |
| Referência visual | `docs/design-system/`, `docs/design.md` | Design system e direção da interface | Criar componentes e telas |
| Marca Mesa10 | `docs/brand/`, `frontend/public/brand/` | Grade de construção aprovada e SVGs da logo e símbolo em claro/escuro | Alterar a identidade, cabeçalho ou favicon |
| API HTTP e migração D1 legada | `backend/app/main.py`, `backend/migrations/0001_init.sql` | FastAPI, rota de saúde, OpenAPI, entrypoint Python Worker (`Default`) e esquema D1 preservado durante transição D-010 | Alterar o app legado ou comparar paridade de dados. Teste com `uv run --locked pytest` em `backend/`. |
| Adaptadores Cloudflare | `backend/app/adapters/cloudflare.py` | Smoke checks de D1, produtor/consumidor de Queue e handler de Cron | Alterar integração com bindings Cloudflare. Teste com `uv run --locked pytest` em `backend/`. |
| Testes da API e adaptadores | `tests/test_api_base.py`, `tests/test_worker_adapters.py` | Saúde, OpenAPI, rota inexistente, D1 (`backend/migrations/0001_init.sql`), Queue e Cron | Alterar a base HTTP ou adaptadores Cloudflare |
| Site web | `frontend/` | React/TypeScript, Vite, tela inicial em pt-BR e tokens do design system | Alterar a interface. Teste com `npm run test` em `frontend/`. |
| Conta, equipe e caixa de entrada | `frontend/src/AccountScreen.tsx`, `CommerceSettingsScreen.tsx`, `TechnicalId.tsx`, `ReviewsScreen.tsx`, `TeamScreen.tsx`, `frontend/e2e/ux.spec.ts` | Preferências, convites, filtros e amostra D-008 | Conferir migrações `owner_settings`, `review_inbox` e `supabase/tests/ux.sql` |
| Sugestão assistida | `frontend/src/suggestion.ts`, `supabase/functions/suggest-reply/`, migração `assisted_replies` | Autorização por RPC, prévia e sugestão com o adaptador AI-01 | Testar com Deno e com o fluxo simulado |
| Cliente Auth web e onboarding | `frontend/src/supabase.ts`, `frontend/src/AuthPanel.tsx`, `frontend/src/CommercePanel.tsx`, `frontend/src/AppShell.tsx`, `frontend/src/access.ts`, `frontend/src/Invitations.tsx`, `frontend/src/TeamScreen.tsx`, `frontend/src/team.ts`, `frontend/src/ConnectionsScreen.tsx`, `frontend/src/connections.ts`, `frontend/src/AutomationScreen.tsx`, `frontend/src/automation.ts`, `frontend/src/automation.css`, `frontend/src/ReviewsScreen.tsx`, `frontend/src/DemoReviews.tsx`, `frontend/src/reviews.ts`, `frontend/src/reviews.css`, `frontend/src/ReviewResponsePanel.tsx`, `frontend/src/responses.ts`, `frontend/src/responses.css`, `frontend/.env.example` | Cliente com chave publicável, login/cadastro/Google/recuperação, lista de comércios sob RLS, cadastro inicial por RPC, equipe, conexões, automação, avaliações (incluindo catálogo fictício de demonstração) e respostas manuais | Alterar autenticação, onboarding, automação, avaliações ou respostas. Validar `typecheck`, `lint`, `test` e `build` em `frontend/`. |
| CI da aplicação e documental | `.github/workflows/ci.yml`, `.github/workflows/blueprint-check.yml` | Backend legado, frontend, PostgreSQL 17/RLS descartável, check Deno de Edge Functions e checagem Blueprint informativa em PR | Alterar comandos ou passos de CI em PR |
| Testes ponta a ponta e acessibilidade | `frontend/playwright.config.ts`, `frontend/e2e/` | Playwright contra o build com Supabase falso (`fake-supabase.ts`, contas fictícias), fumaça de login e equipe e checagem axe WCAG 2.2 AA (05-03) | Adicionar jornadas (05-01) ou mudar telas. Rodar `npm run e2e` em `frontend/`. |
| Deploy de prévia | `.github/workflows/deploy-preview.yml`, `frontend/wrangler.jsonc` | Publicação automática/manual da prévia Cloudflare Free (Pages/Static Assets + Worker `--env preview`) | Alterar deploy ou bindings de prévia |
| Configuração Cloudflare | `backend/wrangler.jsonc`, `backend/.env.example` | Bindings e observabilidade; arquivos locais de segredos são ignorados por `.gitignore` | 01-06 ou 01-07. Validar com `wrangler deploy --dry-run` em `backend/`. |
| Domínio de avaliações | `backend/app/domain/review_contract.py` | Contrato normalizado, origem, autor opcional, comércio e cursor para avaliações | Alterar contratos de leitura ou dados de autor; testar com `python3 -m pytest ../tests/test_synthetic_reviews.py` em `backend/` |
| Leitura e resposta Meta | `supabase/functions/meta-reviews/` | Catálogo sintético, corte de publicação, cursor e erros de leitura (02-03); resposta simulada, idempotência e consulta para reconciliação em `supabase/functions/meta-reviews/replies.ts`, sem rota HTTP (02-04) | 02-03 e 02-04 · executar `deno test meta-reviews/` em `supabase/functions/` |
| Adaptador sintético | `backend/app/adapters/synthetic_reviews.py` | Catálogo determinístico Google/Facebook, filtro de comércio/cursor e deduplicação | Alterar mocks ou substituição de adapters; testar com `python3 -m pytest ../tests/test_synthetic_reviews.py` em `backend/` |
| Leitura e resposta Google | `supabase/functions/google-reviews/` | Catálogo sintético, corte de publicação, cursor e erros de leitura; resposta simulada (uma por avaliação), confirmação e reconciliação em `supabase/functions/google-reviews/replies.ts` | 02-01, 02-02 · executar `deno test` no diretório da função |
| Simulador Google | `backend/app/adapters/google_synthetic.py` | Catálogo Google sintético, leitura, paginação, falhas, publicação simulada e reconciliação observável | Alterar cenários ou contrato do canal; testar com `python3 -m pytest ../tests/test_google_synthetic.py` em `backend/` |

## Pontos de entrada

`AGENTS.md` orienta o trabalho; `.blueprint/state.md` indica o estado atual. A API local inicia em `backend/app/main.py`; o site local inicia em `frontend/index.html`.

## Código compartilhado

Os contratos entre `backend/app/api/`, `backend/app/domain/` e `backend/app/adapters/` serão definidos nas tarefas que os criarem. Consulte `docs/architecture.md` antes de alterá-los.

## Como o código será escrito

- **Stack:** React/TypeScript (Cloudflare Pages) com Supabase Auth, PostgreSQL + RLS, Edge Functions em TypeScript, Cron e Queues (`pgmq`), mantendo IA por adaptador HTTP, conforme D-010 (`backend/` preserva a prévia Cloudflare legada até a virada).
- **Formato, lint e testes:** comandos em `AGENTS.md` e `docs/plan.md`; 01-04 mantém CI documental informativo e `.github/workflows/ci.yml` valida frontend, PostgreSQL/RLS, Edge Functions e backend legado.
- **Erros:** preservar o estado real de publicação e expor falhas recuperáveis, conforme `docs/architecture.md`.
- **Migrações:** migrações SQL incrementais em `supabase/migrations/` (validadas em banco PostgreSQL descartável no CI e por `supabase/tests/run-local.ps1`).
- **Branches e revisão:** branch por mudança, revisão cruzada e testes verdes antes da integração, conforme `docs/plan.md`; não há padrão de nome de commit fixado.

## Não ler por padrão

Quando existirem, ignore diretórios de dependências, artefatos de build, caches, dumps e segredos. Abra arquivos gerados apenas se a tarefa exigir.

## Manutenção

Um commit que cria, move, renomeia ou exclui uma área importante atualiza este mapa. Caminhos em Áreas existentes devem existir; caminhos ainda futuros ficam apenas entre as marcas abaixo.

<!-- blueprint:planned -->
## Planejado

| Área | Caminho | O que haverá ali | Tarefa |
|---|---|---|---|
| Funções compartilhadas Supabase | `supabase/functions/_shared/` | Helpers de CORS, validação e adaptadores HTTP de servidor | 02-01..02-06, 04-01, 04-02 |
<!-- /blueprint:planned -->
