# Consulta de avaliações e autores

**Fase:** 3 · Produto web · **Situação:** não iniciada · **Precisa de:** 03-00, 03-01, 03-07 · **Issue:** [#11](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/11)

## O que faz

Tela paginada das avaliações novas dos dois canais, com origem e histórico do mesmo autor quando houver ID confiável, sobre a consulta de 03-07 (D-011).

## O que não faz

Não une pessoas de canais diferentes pelo nome nem importa avaliações antigas.

## Concluída quando

- [ ] Usuário autorizado vê apenas avaliações do próprio comércio.
- [ ] Página suporta até 100 itens; origem e autor quando fornecidos ficam claros.

## Testes

- Unidade: filtros e paginação. Integração: dados dos dois adaptadores. Ponta a ponta: consulta em dois comércios.
- **Linhas do plano de testes:** T-017 (base)

## Como será construída

- **Abordagem e interface:** Índices por comércio/data e ID externo do autor por canal; acesso sempre autorizado.
- **Risco:** Busca sem índice pode ler demais no D1; medir linhas e latência.

## Onde no código

`frontend/src/`.

## Origem

FR-02, FR-05, UC-02, D-004, D-011, NFR-04.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
