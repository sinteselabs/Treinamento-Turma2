# Sessão 2026-12-08 · 01-03 · Prévia Pages/Worker e CI da aplicação

- **Branch:** `feat/01-03-ci-worker-local`
- **Tarefa:** `01-03 · Prévia Pages/Worker e CI da aplicação` (Issue [#3](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/3))
- **Situação:** em revisão ([PR #34](https://github.com/Erick-wilding675/Treinamento-Turma2/pull/34)); ajustes da revisão do Calderón aplicados e verificados ao vivo na prévia Cloudflare Free.

## Feito

- Criados `.github/workflows/ci.yml`, `.github/workflows/deploy-preview.yml`, `.gitattributes` (`eol=lf`) e `backend/.python-version` (`3.13`).
- Criado `backend/app/adapters/cloudflare.py` e atualizado `backend/app/main.py` (`Default(WorkerEntrypoint)` e `GET /health/bindings` fail-closed restrito a `local`/`preview`). Por **D-007**, a rota temporária `POST /health/queue-smoke` foi removida após a comprovação real da Queue na prévia (`404` confirmado ao vivo).
- Criado `tests/test_worker_adapters.py` (**11/11 testes passando** no backend) e validados todos os checks do frontend (`test`, `typecheck`, `lint`, `build`).
- Provisionada a prévia isolada na Cloudflare Free (`mesa10-db-preview` com `0001_init.sql`, `mesa10-automation-preview` + DLQ, `mesa10-web-preview` protegido por Cloudflare Access e `mesa10-api-preview`).
- Comprovados ao vivo em Workers Observability:
  - D1: `GET /health/bindings` → 200 (`7/7` tabelas, `cpuTimeMs: 26 ms`).
  - Cron `*/30 * * * *`: `eventType: "scheduled"`, `outcome: "ok"`, `d1_all OK`, `cpuTimeMs: 9 ms`.
  - Queue `mesa10-automation-preview`: `POST /health/queue-smoke` → `queue_send OK` + consumer `eventType: "queue"`, `outcome: "ok"`, `cpuTimeMs: 3 ms`.
  - Alerta de `D-005`: rotas FastAPI HTTP mediram `18–58 ms` de CPU (acima do teto nominal de 10 ms Free, sem erro `1102` até agora); registrado sem contratar plano pago.
- Secrets `CLOUDFLARE_ACCOUNT_ID` e `CLOUDFLARE_API_TOKEN` já cadastrados no GitHub Actions e conferidos via `gh secret list`.

## Em aberto (bloqueio externo de permissão)

- Ativar *required status checks* de `.github/workflows/ci.yml` na proteção da branch `main` exige permissão `admin` na org `sinteselabs` (equipe possui `maintain`). Mantido aberto na spec `01-03` para um admin da organização habilitar.
