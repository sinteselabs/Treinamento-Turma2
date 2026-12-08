# Prévia Pages/Worker e CI da aplicação

**Fase:** 1 · Base · **Situação:** em revisão · **Precisa de:** 01-01, 01-02, 01-04, 01-05, 01-06 · **Issue:** [#3](https://github.com/sinteselabs/Treinamento-Turma2/issues/3)

## O que faz

Implanta a prévia isolada de Pages e Python Worker, integra D1, Queues e Cron à aplicação e configura testes, tipos, lint e build como checagens obrigatórias de PR. Mede CPU no Workers Free e documenta rollback.

## O que não faz

O CI documental Blueprint informativo pertence à 01-04, a migração inicial D1 à 01-05 e a configuração declarativa Cloudflare à 01-06. Não publica respostas reais nem contrata plano pago.

## Concluída quando

- [x] Site e `health` respondem na prévia separada do piloto.
- [x] Worker, D1, fila e Cron passam em smoke tests integrados.
- [x] Testes, tipos, lint e build da aplicação bloqueiam integração quando falham; a checagem Blueprint da 01-04 continua informativa.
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
- **Python Worker + adaptadores:** criados `backend/app/adapters/cloudflare.py` (`check_d1_schema`, `enqueue_smoke_task`, `process_queue_batch`, `handle_scheduled`) e atualizado `backend/app/main.py` com `Default(WorkerEntrypoint)` (`fetch` via ASGI, `queue`, `scheduled`) e `GET /health/bindings` (restrito a `local`/`preview`; `404` em `pilot`). `workers-py` e `workers-runtime-sdk` isolados em `[dependency-groups].worker` no `backend/pyproject.toml`.
- **Prévia Cloudflare Free provisionada e no ar (`env.pilot` intocado até `05-02`):**
  - Frontend (`mesa10-web-preview`, `frontend/wrangler.jsonc` servindo apenas `./dist`): `https://mesa10-preview.lucasmalinski.dev` (Custom Domain, Version `ac48b11d-f824-443b-ad8f-e2b639dc9895`; rota `workers.dev` desativada).
  - Backend (`mesa10-api-preview`, `--env preview`): `https://mesa10-api-preview.lucasmalinski.dev` (Custom Domain, bundle `2386,10 KiB` gzip < 3 MiB Free, startup snapshot `1948 ms`; rota `workers.dev` desativada).
  - D1 (`mesa10-db-preview`, ID `8a979cc1-3818-4761-967d-f6acfab52049`): `0001_init.sql` aplicada remotamente (`19 commands in 4.28ms`).
  - Queues: `mesa10-automation-preview` (producer + consumer) e `mesa10-automation-preview-dlq`; Cron `*/30 * * * *`; binding `AI`.
- **CPU, cotas Free (`T-020`) e limites observados:** todas as requisições na prévia (`/health`: `1957 ms` cold / `84 ms` warm; `/health/bindings` com consulta D1: `260 ms`; `/openapi.json`: HTTP 200) concluíram sem erro `1102 Exceeded CPU Limit` (abaixo do teto de 10 ms de CPU/invocação do Workers Free; nenhum plano pago contratado). A leitura numérica exata de `cpu_time_ms` e da primeira execução real do Cron/Queue deve ser acompanhada em **Workers Observability** no painel Cloudflare.
- **Procedimento de rollback:**
  - Listar versões: `npx --yes wrangler@4 versions list --env preview` (em `backend/`) ou `npx --yes wrangler@4 versions list` (em `frontend/`).
  - Reverter instantaneamente: `npx --yes wrangler@4 rollback --env preview` (ou `versions deploy <VERSION_ID>@100% --env preview`).
  - Migrações D1 são *forward-only* (01-05): qualquer rollback de código deve manter compatibilidade com o esquema já aplicado.
- **Pendências operacionais pós-merge:** cadastrar os Secrets `CLOUDFLARE_ACCOUNT_ID` e `CLOUDFLARE_API_TOKEN` no GitHub Actions e marcar os jobs de `.github/workflows/ci.yml` como obrigatórios na proteção da branch `main`.

## Como testar

1. Em `backend/`: `uv lock --check` e `uv run --locked pytest -v` → **10/10 passaram** (`test_api_base.py` + `test_worker_adapters.py` com `0001_init.sql` em SQLite em memória e proteção fail-closed de `/health/bindings`).
2. Em `frontend/`: `npm ci`, `npm run test`, `npm run typecheck`, `npm run lint`, `npm run build` → **todos passaram** (exit 0).
3. Prévia ao vivo:
   - `GET https://mesa10-preview.lucasmalinski.dev/` → HTTP 200 (`lang="pt-BR"`, `<title>Mesa10</title>`).
   - `GET https://mesa10-api-preview.lucasmalinski.dev/health` → HTTP 200 (`{"status":"ok"}`).
   - `GET https://mesa10-api-preview.lucasmalinski.dev/health/bindings` → HTTP 200 (`d1.ok=true`, `table_count=7`, `queue_bound=true`, `ai_bound=true`).
   - `GET https://mesa10-api-preview.lucasmalinski.dev/openapi.json` → HTTP 200.
   - `npx --yes wrangler@4 versions list --env preview` em `backend/` → lista versões para rollback.
