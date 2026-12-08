# Base local da API FastAPI

**Fase:** 1 · Base · **Situação:** implementação local pendente de verificação · **Precisa de:** nada · **Issue:** [#1](https://github.com/sinteselabs/Treinamento-Turma2/issues/1)

## O que faz

API FastAPI local com /health, OpenAPI e teste passando.

## O que não faz

Autenticação e canais ficam para tarefas posteriores.

## Concluída quando

- [ ] Servidor local responde em /health.
- [ ] Teste da rota e caso de erro passam.

## Testes

- Unidade: rota de saúde. Integração: inicialização e OpenAPI.
- **Linhas do plano de testes:** T-003 (base)

## Como será construída

- **Abordagem e interface:** Python e dependências mínimas compatíveis com Workers; criação de app.main e comandos backend.
- **Risco:** Pacote incompatível com Pyodide; verificar no deploy.

## Onde no código

`backend/app/main.py`, `backend/pyproject.toml` e `tests/test_api_base.py`.

## Origem

D-002, D-003, D-005.

## Resultado da entrega

- `app.main:app` usa FastAPI por D-002. `GET /health` expõe `{"status":"ok"}` e entra no OpenAPI padrão. Os três testes cobrem a base local citada pela spec em T-003.
- A configuração usa Python 3.12 ou posterior e separa HTTPX e pytest no grupo de desenvolvimento. O pytest descobre `../tests` a partir de `backend/`.
- Comece a revisão por `backend/pyproject.toml:5`, onde estão as dependências cuja compatibilidade com Pyodide ainda precisa ser demonstrada, e por `backend/app/main.py:7`, onde está o contrato HTTP.
- A resolução no PyPI falhou por DNS e o cache local não contém FastAPI. A solicitação de execução com acesso à rede falhou no mecanismo de aprovação. A geração de `uv.lock`, o servidor, as três respostas HTTP e os resultados dos testes seguem sem verificação.
- A compatibilidade e o consumo no Worker serão verificados em 01-03, que também configura a CI obrigatória da aplicação. A checagem Blueprint de 01-04 é informativa. Nesta execução, `blueprint check` apontou caminhos ausentes no arquivo de entrada (`frontend/` e `.claude/skills/`). O mapa do código fica com o gerente ao preparar o PR, e a revisão por outra pessoa está pendente.

## Como testar

A partir de `backend/`, execute `uv lock` para gerar o lock no ambiente com acesso ao PyPI. A tentativa de resolução desta sessão falhou por DNS.

1. Execute `uv run pytest` e `uv run --locked pytest`. Esperado: três testes passam. Nesta sessão, o primeiro comando falhou ao resolver o PyPI e o segundo informou ausência de `uv.lock`.
2. Execute `uv run uvicorn app.main:app --reload`. A tentativa com `--offline` parou antes de iniciar o servidor por falta de FastAPI no cache.
3. Em outro terminal, execute `curl -i http://127.0.0.1:8000/health` e espere HTTP 200 com `{"status":"ok"}`. Execute `curl -i http://127.0.0.1:8000/openapi.json` e espere HTTP 200 com a operação GET de `/health`. Execute `curl -i http://127.0.0.1:8000/missing` e espere HTTP 404. As respostas HTTP estão pendentes.
