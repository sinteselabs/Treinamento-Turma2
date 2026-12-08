# Sessão 2026-12-08 · 01-03 · Prévia Pages/Worker e CI da aplicação

- **Branch:** `feat/01-03-ci-worker-local`
- **Tarefa:** `01-03 · Prévia Pages/Worker e CI da aplicação` (Issue [#3](https://github.com/sinteselabs/Treinamento-Turma2/issues/3))
- **Situação:** implementada e verificada localmente e na prévia Cloudflare Free; pronta para push e revisão do Calderón.

## Feito

- Criados `.github/workflows/ci.yml`, `.github/workflows/deploy-preview.yml`, `.gitattributes` (`eol=lf`) e `backend/.python-version` (`3.13`).
- Criado `backend/app/adapters/cloudflare.py` e atualizado `backend/app/main.py` (`Default(WorkerEntrypoint)` + `GET /health/bindings` restrito a `local`/`preview`).
- Criado `tests/test_worker_adapters.py` (**10/10 testes passando** no backend, incluindo fail-closed de `/health/bindings` sem `APP_ENV`) e validados todos os checks do frontend (`test`, `typecheck`, `lint`, `build`).
- Provisionada a prévia isolada na Cloudflare Free (`mesa10-db-preview` com `0001_init.sql` aplicada, `mesa10-automation-preview` + DLQ, `mesa10-web-preview` e `mesa10-api-preview`).
- Smoke tests ao vivo aprovados em `https://mesa10-preview.lucasmalinski.dev` e `https://mesa10-api-preview.lucasmalinski.dev` (`/health` 200; `/health/bindings` 200 com 7/7 tabelas D1 + Queue + AI; `wrangler versions list` OK para rollback).

## Pendências pós-merge

- Cadastrar `CLOUDFLARE_ACCOUNT_ID` e `CLOUDFLARE_API_TOKEN` nos Secrets do GitHub Actions e ativar checagens obrigatórias de `.github/workflows/ci.yml` na proteção de `main`.
- Acompanhar `cpu_time_ms` e primeira execução real do Cron/Queue em Workers Observability.
