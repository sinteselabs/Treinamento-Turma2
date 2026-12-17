# Funções de resposta, edição e exclusão

**Fase:** 3 · Produto web · **Situação:** não iniciada · **Precisa de:** 01-08, 03-02, 02-02, 02-04 · **Issue:** [#82](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/82)

## O que faz

Funções de servidor para escrever, publicar, editar e apagar respostas, cada ação exigindo sua permissão independente (03-02), com controle de versão e conflito na edição concorrente. Publicam pelos adaptadores sintéticos de 02-02/02-04 e só marcam o efeito externo após confirmação do canal. É o contrato que a tela de 03-05 e a automação de 04-02 consomem (D-011).

## O que não faz

Não cria tela (03-05) nem gera texto por IA (04-01/04-02). Operação externa indisponível não é simulada como sucesso.

## Concluída quando

- [ ] Cada ação é recusada no servidor sem a permissão correspondente, inclusive por chamada direta.
- [ ] Edição concorrente devolve conflito pela versão.
- [ ] Estado local só vira `published` com confirmação do canal; resultado incerto segue as regras de 04-02.

## Testes

- Unidade: permissões, versões e transições de estado com adaptador falso. Integração: PostgreSQL descartável e adaptadores sintéticos.
- **Linhas do plano de testes:** T-011, T-012

## Como será construída

- **Abordagem e interface:** Edge Function ou RPC por ação, reaproveitando `supabase/functions/google-reviews/replies.ts` e `meta-reviews/replies.ts`; os estados seguem o `CHECK` de `responses`. Não alterar o `CHECK` de `status`: isso é da migração de 04-04.
- **Risco:** edição e exclusão na Meta podem não existir; informar a capacidade real por canal.

## Onde no código

`supabase/functions/` (função nova), `supabase/migrations/` (migração própria, se precisar), `supabase/tests/`.

## Origem

FR-07, FR-08, FR-10, UC-04, D-008, D-009, D-010, D-011.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
