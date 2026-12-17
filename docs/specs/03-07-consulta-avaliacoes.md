# Consulta paginada de avaliações

**Fase:** 3 · Produto web · **Situação:** não iniciada · **Precisa de:** 01-08, 02-01, 02-03 · **Issue:** [#81](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/81)

## O que faz

Função SQL (RPC) que lista as avaliações do comércio do usuário, com paginação por cursor de até 100 itens, filtros por canal e origem, e histórico do mesmo autor quando o canal fornece ID confiável. É o contrato que a tela de 03-04 e a resposta de 03-08 consomem (D-011).

## O que não faz

Não cria tela (03-04), não une autores de canais diferentes pelo nome e não importa avaliações antigas.

## Concluída quando

- [ ] Usuário autorizado lê apenas avaliações do próprio comércio, inclusive por chamada direta à RPC.
- [ ] Página de até 100 itens com cursor estável; origem e autor aparecem quando fornecidos.
- [ ] Índices por comércio/data e por autor externo cobrem as consultas.

## Testes

- Integração: PostgreSQL descartável em `supabase/tests/` com dois comércios, paginação, filtros e acesso cruzado.
- **Linhas do plano de testes:** T-017 (base), T-029

## Como será construída

- **Abordagem e interface:** RPC `security invoker` sobre as tabelas de 01-08, respeitando o RLS de leitura; o contrato de retorno fica documentado nesta spec para 03-04 começar com dados falsos.
- **Risco:** consulta sem índice lê demais; medir com `EXPLAIN` no banco descartável.

## Onde no código

`supabase/migrations/` (migração própria), `supabase/tests/`.

## Origem

FR-02, FR-05, UC-02, D-004, D-010, D-011, NFR-04.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
