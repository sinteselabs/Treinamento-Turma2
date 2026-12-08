# Wireframes visuais do produto

**Fase:** 3 · Produto web · **Situação:** não iniciada · **Precisa de:** nada · **Issue:** [#32](https://github.com/sinteselabs/Treinamento-Turma2/issues/32)

## O que faz

Transforma `docs/wireframes.md` em wireframes visuais revisáveis para as seis telas da primeira versão: login, onboarding, avaliações e respostas, equipe e permissões, conexões e automação. Mostra a navegação em celular (a partir de 360 px) e computador.

## O que não faz

Não implementa frontend, API, automação nem identidade final. Logo Mesa10, método de autenticação, critérios de seleção e opções de tom ainda dependem de definição; marcar essas lacunas sem inventar regras.

## Concluída quando

- [ ] Fonte editável e versão visual fácil de consultar estão vinculadas em `docs/wireframes.md` ou versionadas no repositório, acessíveis à equipe.
- [ ] As seis telas, transições e versões para celular e computador correspondem a `docs/wireframes.md` e `docs/use-cases.md`.
- [ ] Estados vazios, carregamento, falha, conexão pendente, publicação não confirmada e ausência de permissão aparecem onde aplicáveis, com texto em pt-BR.
- [ ] As seis permissões independentes e a distinção entre dono, gerente e funcionário ficam claras nas ações e na navegação.
- [ ] Foco, ordem de leitura, nomes de controles e adaptação a 360 px estão anotados para orientar a implementação.
- [ ] Pedro ou Sofia revisa o fluxo com outra pessoa da equipe; divergências e decisões pendentes ficam registradas.

## Testes

- Revisão manual: percorrer UC-01 a UC-04 como dono, gerente e funcionário; conferir telas, estados, navegação e permissões contra `docs/requirements.md`.
- Revisão visual em 360 px e desktop e inspeção das anotações de teclado, foco e leitura. Isto prepara T-014, T-015 e T-016, mas não comprova o site implementado.
- **Linhas do plano de testes:** T-014, T-015 e T-016 (preparação; execução final nas tarefas de implementação/validação).

## Como será construída

- **Abordagem e interface:** partir de `docs/wireframes.md`, `docs/design.md`, `docs/design-system/` e `docs/use-cases.md`; organizar quadros por tela, largura e estado, com transições e pendências. Indicar a marca Mesa10 como provisória.
- **Risco:** o desenho pode aparentar especificar regra aberta ou publicação confirmada sem confirmação externa. Marcar hipóteses e estados explicitamente; wireframe não prova integração real (D-001).

## Onde no código

`docs/wireframes.md`, `docs/design.md`, `docs/design-system/` e artefato visual vinculado ou versionado em `docs/`. Nenhum código de aplicação é necessário.

## Origem

FR-03, FR-04, FR-05, FR-10, FR-11, FR-13, UC-01 a UC-04, NFR-01, NFR-02, NFR-03, NFR-07, D-001.

## Resultado da entrega

A preencher na entrega com artefatos e links, revisão realizada, mudanças de fluxo, pressupostos, limites e pontos pendentes.

## Como testar

A preencher na entrega com roteiro percorrido, larguras e estados inspecionados, responsáveis pela revisão e resultado observado. Testes do frontend ainda não se aplicam à criação documental do wireframe.
