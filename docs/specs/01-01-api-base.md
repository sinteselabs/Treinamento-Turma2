# Base local da API FastAPI

**Fase:** 1 · Base · **Situação:** não iniciada · **Precisa de:** nada · **Issue:** [#1](https://github.com/sinteselabs/Treinamento-Turma2/issues/1)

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

backend/app/api/, backend/app/domain/, tests/ (áreas planejadas).

## Origem

D-002, D-003, D-005.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
