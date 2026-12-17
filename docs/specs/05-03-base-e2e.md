# Base de testes ponta a ponta e acessibilidade

**Fase:** 5 · Entrega · **Situação:** não iniciada · **Precisa de:** 01-02 · **Issue:** [#86](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/86)

## O que faz

Primeira parte de 05-01 (D-011): Playwright configurado em `frontend/`, com comando documentado, e checagem automática de acessibilidade nas telas que já existem (login, equipe), rodando no CI.

## O que não faz

Não executa a validação completa nem mede carga (05-01).

## Concluída quando

- [ ] Um comando roda os testes ponta a ponta localmente e no CI, sem segredos.
- [ ] Login e equipe passam pela checagem automática de acessibilidade, ou as falhas ficam registradas.

## Testes

- Ponta a ponta: login e equipe com Auth simulado.
- **Linhas do plano de testes:** T-015 (base), T-016 (base)

## Como será construída

- **Abordagem e interface:** Playwright com checagem de acessibilidade por biblioteca leve; novas dependências só de desenvolvimento.
- **Risco:** testes frágeis; usar seletores por papel e texto.

## Onde no código

`frontend/` (testes ponta a ponta), `.github/workflows/`.

## Origem

Q-02, Q-03, D-011.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
