# Base local do site React

**Fase:** 1 · Base · **Situação:** implementada, validação em navegador pendente · **Precisa de:** nada · **Issue:** [#2](https://github.com/sinteselabs/Treinamento-Turma2/issues/2)

## O que faz

React/TypeScript com Vite, tela pt-BR e tokens do design system.

## O que não faz

Telas completas e logo final ficam para tarefas posteriores.

## Concluída quando

- [ ] Site abre localmente.
- [x] Teste, tipos, lint e build passam.

## Testes

- Unidade: componente inicial. Integração: build e assets. Ponta a ponta: abrir site.
- **Linhas do plano de testes:** T-014/T-015 (base)

## Como será construída

- **Abordagem e interface:** Componentes acessíveis e scripts npm para CI; integrar só tokens necessários.
- **Risco:** Exemplos do design system podem exigir correção de teclado e foco.

## Onde no código

frontend/, docs/design-system/, tests/ (áreas planejadas).

## Origem

D-002, NFR-01, NFR-02, NFR-07.

## Resultado da entrega

A base React/Vite em `frontend/` exibe uma tela em pt-BR com título, região principal e link para pular ao conteúdo (T-014/T-015). O CSS aplica um recorte dos tokens escuros da Síntese Labs para cores, tipografia, raio, espaçamento e foco. A marca aparece em texto. O componente usa TypeScript e a entrada de montagem e o teste de renderização usam JSX.

A prova do componente cobre a estrutura e o destino do link. A visibilidade do foco e o comportamento com teclado ainda precisam de verificação em navegador. O servidor local retornou `listen EPERM` e o Chromium headless retornou `shutdown: Operation not permitted` neste ambiente. A auditoria completa de acessibilidade segue em 05-01. Revisão por outra pessoa, atualização do mapa pelo gerente e CI da aplicação (01-03) estão pendentes. A checagem informativa Blueprint apontou ausência de `.claude/skills/`.

## Como testar

Em `frontend/`, com Node 22.12+ ou 20.19+ da série 20, execute `npm ci`, `npm run test`, `npm run typecheck`, `npm run lint` e `npm run build`. A execução com Node 22.23.1 e npm 10.9.8 usou o cache local do npm, instalou 180 pacotes e passou em um teste. Tipos e lint passaram sem diagnósticos. Vite compilou 15 módulos e gerou `dist/index.html` e os bundles CSS e JS. A inspeção dos arquivos confirmou que o HTML em pt-BR referencia os dois bundles existentes, que o JS contém o link para pular ao conteúdo e que o CSS contém a regra de foco.

Para a pendência visual, execute `npm run dev` e abra o endereço impresso pelo Vite. A página deve mostrar “Mesa10” e a descrição em português. Pressione Tab para focar “Pular para o conteúdo” e Enter para mover o foco para o conteúdo principal. O contorno violeta deve aparecer nos dois pontos. Para conferir o build no navegador, execute `npm run preview` após o build e repita no endereço de prévia.
