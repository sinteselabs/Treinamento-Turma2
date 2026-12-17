# Prévia Pages/Worker e CI da aplicação

**Fase:** 1 · Base · **Situação:** integrada; prévia Cloudflare legada, substituída por D-010 · **Precisa de:** 01-01, 01-02, 01-04, 01-05, 01-06 · **Issue:** [#3](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/3)

## O que faz

Implanta a prévia isolada de Pages e Python Worker, integra D1, Queues e Cron à aplicação e configura testes, tipos, lint e build como checagens obrigatórias de PR. Mede CPU no Workers Free e documenta rollback.

## O que não faz

O CI documental Blueprint informativo pertence à 01-04, a migração inicial D1 à 01-05 e a configuração declarativa Cloudflare à 01-06. Não publica respostas reais nem contrata plano pago.

## Concluída quando

- [x] Site e `health` respondem na prévia separada do piloto.
- [x] Worker, D1, fila e Cron passam em smoke tests integrados.
- [ ] Testes, tipos, lint e build da aplicação bloqueiam integração quando falham; a checagem Blueprint da 01-04 continua informativa. *(Workflow `.github/workflows/ci.yml` criado e verde em PR; ativar required status checks na proteção de `main` depende de permissão `admin` na org `sinteselabs` — equipe possui `maintain`.)*
- [x] CPU por invocação, cotas gratuitas relevantes e procedimento de rollback ficam registrados.

## Testes

- Integração: Worker, D1, fila e Cron. Ponta a ponta: URL de prévia.
- **Linhas do plano de testes:** T-003, T-020

## Como será construída

- **Abordagem e interface:** Usar os artefatos de 01-04, 01-05 e 01-06, com ambientes de prévia/piloto separados e segredos fora do Git. Configurar pipeline da aplicação depois que 01-01 e 01-02 fornecerem comandos reais.
- **Risco:** FastAPI pode exceder 10 ms de CPU Free ou usar biblioteca incompatível; medir cedo.

## Onde no código

`.github/workflows/ci.yml`, `.github/workflows/deploy-preview.yml`, `.gitattributes`, `frontend/wrangler.jsonc`, `backend/.python-version`, `backend/.gitignore`, `backend/pyproject.toml`, `backend/uv.lock`, `backend/wrangler.jsonc` (seção `env.preview`), `backend/app/main.py`, `backend/app/adapters/cloudflare.py`, `tests/test_worker_adapters.py` e `docs/code-roadmap.md`.

## Origem

D-003, D-005, Q-07 e discussão da issue #3.

## Resultado da entrega

- **CI obrigatório e portabilidade:** criados `.github/workflows/ci.yml` (`uv lock --check`, `uv run --locked pytest -v` no backend; `npm ci`, `test`, `typecheck`, `lint`, `build` no frontend), `.github/workflows/deploy-preview.yml` (deploy automático na prévia filtrado para `backend/**` e `frontend/**` após CI verde + `workflow_dispatch`), `.gitattributes` (`eol=lf`) e `backend/.python-version` (`3.13`). O workflow `.github/workflows/blueprint-check.yml` (`01-04`) permanece informativo.
- **Python Worker + adaptadores:** criados `backend/app/adapters/cloudflare.py` (`check_d1_schema`, `enqueue_smoke_task`, `process_queue_batch`, `handle_scheduled`) e atualizado `backend/app/main.py` com `Default(WorkerEntrypoint)` (`fetch` via ASGI, `queue`, `scheduled`) e `GET /health/bindings` (*fail-closed*, restrito a `local`/`preview`; `404` em `pilot` ou sem `APP_ENV`). Por **D-007**, a rota temporária `POST /health/queue-smoke` usada na comprovação da Queue foi removida após a evidência real (`404` confirmado na prévia) para não expor escrita sem autenticação às cotas gratuitas. `workers-py` e `workers-runtime-sdk` isolados em `[dependency-groups].worker` no `backend/pyproject.toml`.
- **Prévia Cloudflare Free provisionada e no ar (`env.pilot` intocado até `05-02`):**
  - Frontend (`mesa10-web-preview`, `frontend/wrangler.jsonc` servindo apenas `./dist`): `https://mesa10-preview.lucasmalinski.dev` (Custom Domain, Version `ac48b11d-f824-443b-ad8f-e2b639dc9895`; protegido por Cloudflare Access para a equipe; rota `workers.dev` desativada).
  - Backend (`mesa10-api-preview`, `--env preview`): `https://mesa10-api-preview.lucasmalinski.dev` (Custom Domain, Version `25887178-efc5-4350-89fd-5b5003db65e0`, bundle `2386,10 KiB` gzip < 3 MiB Free; rota `workers.dev` desativada).
  - D1 (`mesa10-db-preview`, ID `8a979cc1-3818-4761-967d-f6acfab52049`): `0001_init.sql` aplicada remotamente (`19 commands in 4.28ms`).
  - Queues: `mesa10-automation-preview` (producer + consumer) e `mesa10-automation-preview-dlq`; Cron `*/30 * * * *`; binding `AI`.
- **Smoke tests reais e CPU medida em Workers Observability (`T-003`, `T-020`, `D-005`):**
  - **Cron real (`eventType: "scheduled"`, `*/30 * * * *`):** `outcome: "ok"`, `d1_all OK`, **`cpuTimeMs: 9 ms`**, `wallTimeMs: 171 ms` (dentro do teto de 10 ms Free).
  - **Queue real (`POST /health/queue-smoke` → `mesa10-automation-preview`):** producer `queue_send OK` + consumer `eventType: "queue"`, `outcome: "ok"`, **`cpuTimeMs: 3 ms`**, `wallTimeMs: 16 ms` (dentro do teto de 10 ms Free).
  - **HTTP FastAPI (`eventType: "fetch"`):** `/docs` (`18 ms`), `/openapi.json` (`23 ms`), `/health/bindings` com D1 (`26 ms`, `wallTimeMs: 251 ms`, `7/7` tabelas OK), `/` (`20–58 ms`), cold start pós-deploy em `/health/queue-smoke` (`128 ms`). **Risco registrado (`D-005`):** rotas HTTP com FastAPI mediram **18–58 ms de CPU** (acima do teto nominal de 10 ms do Workers Free), embora não tenham retornado erro `1102` até aqui. Nenhum plano pago foi contratado; manter monitoramento e avaliar gatilho de `D-005` se surgirem erros `1102` sob carga real.
- **Secrets do GitHub Actions:** `CLOUDFLARE_ACCOUNT_ID` e `CLOUDFLARE_API_TOKEN` (escopo mínimo) **já cadastrados** no repositório e verificados via `gh secret list` (`2026-12-08T14:37Z` e `14:43Z`).
- **Bloqueio de merge na `main` (pendência de permissão `admin`):** `.github/workflows/ci.yml` já executa e passa em PR, mas ativar *required status checks* na proteção da branch `main` (`branches/main/protection` → 404) requer permissão `admin` na org `sinteselabs` (equipe tem `maintain`). Solicitar a um admin da org habilitar `Backend · uv lock & pytest (01-03 · T-003)` e `Frontend · test, typecheck, lint & build (01-03 · T-014/T-015)` como obrigatórios, mantendo `Blueprint check (01-04 · T-024 · informativo)` não bloqueante.
- **Procedimento de rollback:**
  - Listar versões: `npx --yes wrangler@4 versions list --env preview` (em `backend/`) ou `npx --yes wrangler@4 versions list` (em `frontend/`).
  - Reverter instantaneamente: `npx --yes wrangler@4 rollback --env preview` (ou `versions deploy <VERSION_ID>@100% --env preview`).
  - Migrações D1 são *forward-only* (01-05): qualquer rollback de código deve manter compatibilidade com o esquema já aplicado.

## Como testar

1. Em `backend/`: `uv lock --check` e `uv run --locked pytest -v` → **11/11 passaram** (`test_api_base.py` + `test_worker_adapters.py` com `0001_init.sql` em SQLite em memória, proteção fail-closed de `/health/bindings` e garantia `D-007` de que `/health/queue-smoke` retorna `404`).
2. Em `frontend/`: `npm ci`, `npm run test`, `npm run typecheck`, `npm run lint`, `npm run build` → **todos passaram** (exit 0).
3. Prévia ao vivo:
   - `GET https://mesa10-preview.lucasmalinski.dev/` → `302` para Cloudflare Access (protegido para os 4 e-mails da equipe).
   - `GET https://mesa10-api-preview.lucasmalinski.dev/health` → HTTP 200 (`{"status":"ok"}`).
   - `GET https://mesa10-api-preview.lucasmalinski.dev/health/bindings` → HTTP 200 (`d1.ok=true`, `table_count=7`, `queue_bound=true`, `ai_bound=true`, `cpuTimeMs: 26 ms`).
   - `POST` / `GET https://mesa10-api-preview.lucasmalinski.dev/health/queue-smoke` → HTTP `404` após remoção da rota por `D-007` (evidência da Queue real já registrada na revisão anterior: `eventType: "queue"`, `outcome: "ok"`, `cpuTimeMs: 3 ms`).
   - Cron real `*/30 * * * *` em Workers Observability → `eventType: "scheduled"`, `outcome: "ok"`, `d1_all OK`, `cpuTimeMs: 9 ms`.
   - `gh secret list` → confirma `CLOUDFLARE_ACCOUNT_ID` e `CLOUDFLARE_API_TOKEN` cadastrados.
   - `npx --yes wrangler@4 versions list --env preview` em `backend/` → lista versões para rollback.
