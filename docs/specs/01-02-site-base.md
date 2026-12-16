# Base local do site React

**Fase:** 1 · Base · **Situação:** em revisão · **Precisa de:** nada · **Issue:** [#2](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/2)

## O que faz

React/TypeScript com Vite, tela pt-BR e tokens do design system.

## O que não faz

Telas completas de avaliações, equipe e configuração ficam para tarefas posteriores.

## Concluída quando

- [x] Site abre localmente.
- [x] Teste, tipos, lint e build passam.

## Testes

- Unidade: componente inicial. Integração: build e assets. Ponta a ponta: abrir site.
- **Linhas do plano de testes:** T-014/T-015 (base)

## Como será construída

- **Abordagem e interface:** Componentes acessíveis e scripts npm para CI; integrar só tokens necessários.
- **Risco:** Exemplos do design system podem exigir correção de teclado e foco.

## Onde no código

`frontend/src/App.tsx`, `frontend/src/styles.css` e `frontend/src/App.test.jsx`. A referência dos tokens está em `docs/design-system/`.

## Origem

D-002, NFR-01, NFR-02, NFR-07.

## Resultado da entrega

A base React/Vite em `frontend/` exibe uma tela em pt-BR com título, região principal e link para pular ao conteúdo (T-014/T-015). O CSS aplica um recorte dos tokens escuros da Síntese Labs para cores, tipografia, raio, espaçamento e foco. A marca aparece em texto. O componente usa TypeScript e a entrada de montagem e o teste de renderização usam JSX.

O teste do componente cobre a estrutura e o destino do link. O teste em Chromium confirmou que a página abre em pt-BR sem erros de JavaScript e que Tab e Enter movem o foco para o conteúdo principal. A auditoria completa de acessibilidade segue em 05-01. A aprovação da equipe fica no PR. A checagem Blueprint informativa aponta a ausência de `.claude/skills/`, também ausente em `main`. O CI da aplicação fica para 01-03.

## Como testar

Em `frontend/`, com Node 22.12+ ou 20.19+ da série 20, execute `npm ci`, `npm run test`, `npm run typecheck`, `npm run lint` e `npm run build`. A execução com Node 22.23.1 e npm 10.9.8 passou em instalação limpa e em um teste. Tipos e lint passaram sem diagnósticos. Uma verificação pelo ESLint via stdin confirmou que a regra de variáveis não usadas se aplica a arquivos `.js`, `.jsx`, `.ts` e `.tsx` em `src/`. Vite compilou 15 módulos e gerou `dist/index.html` e os bundles CSS e JS. A inspeção dos arquivos confirmou que o HTML em pt-BR referencia os dois bundles existentes, que o JS contém o link para pular ao conteúdo e que o CSS contém a regra de foco.

Para reproduzir a verificação no navegador, execute `npm run dev` e abra o endereço impresso pelo Vite. A página deve mostrar “Mesa10” e a descrição em português. Pressione Tab para focar “Pular para o conteúdo” e Enter para mover o foco para o conteúdo principal. O contorno violeta deve aparecer nos dois pontos. Para conferir o build no navegador, execute `npm run preview` após o build e repita no endereço de prévia.


## Complemento de identidade · 2026-12-16

A logo Mesa10 aprovada pela pessoa responsável foi adicionada ao cabeçalho comum do site, portanto aparece nos estados atuais de entrada, cadastro, recuperação, senha nova e conta conectada. O título principal continua acessível pelo texto alternativo da imagem. O símbolo isolado foi ligado ao favicon em versões para preferência clara e escura. Os quatro SVGs de uso ficam em frontend/public/brand; docs/brand/mesa10-construction.svg conserva a grade de construção visível. A versão escura é usada na página atual, que ainda tem somente o tema escuro.

Verificação local no worktree da logo: npm ci, npm run test (3 testes), npm run typecheck, npm run lint e npm run build passaram em frontend/. O build contém os quatro SVGs em dist/brand e os links de favicon em dist/index.html. A inspeção XML confirmou que os contornos originais, transforms e guias de construção continuam presentes. Os fluxos de Auth hospedado e a legibilidade visual do favicon em 16/32 px não foram comprovados nesta entrega.

A checagem informativa npx --yes blueprintlabs check terminou com 3 problemas fora do escopo da marca: T-030 sem tarefa associada no plano de testes; referências a decisões de stack substituídas ainda presentes em código e spec; e caminho team_permissions.sql inexistente no mapa do código. Essas pendências não são falhas dos testes da aplicação.

PR #64 publicado com revisão solicitada a @nobony. Os cinco checks do GitHub passaram; a revisão humana permanece pendente.
