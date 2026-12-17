# Base local da API FastAPI

**Fase:** 1 · Base · **Situação:** integrada; base legada da Cloudflare, substituída por D-010 · **Precisa de:** nada · **Issue:** [#1](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/1)

## O que faz

API FastAPI local com /health, OpenAPI e teste passando.

## O que não faz

Autenticação e canais ficam para tarefas posteriores.

## Concluída quando

- [x] Servidor local responde em /health.
- [x] Teste da rota e caso de erro passam.

## Testes

- Unidade: rota de saúde. Integração: inicialização e OpenAPI.
- **Linhas do plano de testes:** T-003 (base)

## Como será construída

- **Abordagem e interface:** Python e dependências mínimas compatíveis com Workers; criação de app.main e comandos backend.
- **Risco:** Pacote incompatível com Pyodide; verificar no deploy.

## Onde no código

`backend/app/main.py`, `backend/pyproject.toml`, `backend/uv.lock` e `tests/test_api_base.py`.

## Origem

D-002, D-003, D-005.

## Resultado da entrega

- `app.main:app` usa FastAPI por D-002. `GET /health` expõe `{"status":"ok"}` e entra no OpenAPI padrão. Os três testes cobrem a base local citada pela spec em T-003.
- A configuração usa Python 3.12 ou posterior e mantém FastAPI nas dependências de runtime e instala HTTPX, pytest e Uvicorn pelo grupo de desenvolvimento. O pytest descobre `../tests` a partir de `backend/`.
- Comece a revisão por `backend/pyproject.toml:5`, onde estão as dependências cuja compatibilidade com Pyodide ainda precisa ser demonstrada, e por `backend/app/main.py:7`, onde está o contrato HTTP.
- O lock foi atualizado com `uv lock` e passou em `uv lock --check`. A instalação com `--no-dev` incluiu FastAPI e deixou o Uvicorn de fora. A revisão do diff pelo Playmaker conferiu o escopo, o contrato HTTP e a cobertura de testes. A aprovação da equipe fica no PR.
- A verificação em Cloudflare Workers e o CI obrigatório da aplicação ficam para 01-03. A checagem Blueprint informativa aponta os caminhos ausentes `frontend/` e `.claude/skills/`, também ausentes em `main`.

## Como testar

1. Em `backend/`, execute `uv run pytest` ou `uv run --locked pytest`. Ambos passaram com três testes e um aviso de depreciação do uso de HTTPX pelo TestClient de Starlette.
2. Execute `uv run uvicorn app.main:app --reload` no mesmo diretório.
3. Faça requisições em `http://127.0.0.1:8000`. No teste local, `/health` respondeu HTTP 200 com `{"status":"ok"}`, `/openapi.json` respondeu HTTP 200 com a operação GET de `/health` e `/missing` respondeu HTTP 404.
