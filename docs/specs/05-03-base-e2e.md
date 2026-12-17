# Base de testes ponta a ponta e acessibilidade

**Fase:** 5 · Entrega · **Situação:** integrada (PR #107); issue #86 aguardando conferência para fechar · **Precisa de:** 01-02 · **Issue:** [#86](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/86)

## O que faz

Primeira parte de 05-01 (D-011): Playwright configurado em `frontend/`, com comando documentado, e checagem automática de acessibilidade nas telas que já existem (login, equipe), rodando no CI.

## O que não faz

Não executa a validação completa nem mede carga (05-01).

## Concluída quando

- [x] Um comando roda os testes ponta a ponta localmente e no CI, sem segredos.
- [x] Login e equipe passam pela checagem automática de acessibilidade, ou as falhas ficam registradas.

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

- **Mudanças:** `@playwright/test` e `@axe-core/playwright` (só desenvolvimento); `frontend/playwright.config.ts`; `frontend/e2e/` com `fake-supabase.ts` (contas e dados fictícios, intercepta o host reservado `e2e.supabase.test`), `smoke.spec.ts` (login, credencial inválida, dono até Equipe) e `a11y.spec.ts` (axe WCAG 2.2 AA em login e equipe); job `e2e` informativo (`continue-on-error`) no CI; Vitest ignora `e2e/`.
- **Pressupostos:** o build é compilado com URL e chave falsas, então nada sai da máquina e não há segredo. Dois projetos Playwright: Chromium desktop e 360 px.
- **Limites:** Auth e banco são simulados, então RLS e Auth real não são exercitados (T-029 segue nos testes SQL). Só Chromium. Só login e equipe (a spec não pede mais). Os arquivos `e2e/` não passam pelo `tsc` do projeto nem pelo ESLint (exigiria `@types/node` e ampliar o lint).
- **Pontos de revisão / perguntas para a equipe:** (1) o job de CI deve virar bloqueante? (2) a 05-01 roda E2E real contra qual Supabase (local via CLI/Docker ou prévia com contas de teste)? (3) incluir `e2e/` no typecheck e lint?

## Como testar

Em `frontend/`: `npm ci`; `npx playwright install chromium` (uma vez); `npm run e2e` (compila, sobe o preview na porta 4173 e roda). Resultado: 10 de 10 testes passaram (5 em desktop, 5 em 360 px), sem violações axe em login e equipe. `npm run test` (73 testes), `typecheck`, `lint` e `build`: passaram. Job de CI: não verificado (só roda no GitHub).
