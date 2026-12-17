# Funções de resposta, edição e exclusão

**Fase:** 3 · Produto web · **Situação:** integrada (PRs #93 e #94); issue #82 aguardando conferência para fechar · **Precisa de:** 01-08, 03-02, 02-02, 02-04 · **Issue:** [#82](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/82)

## O que faz

Funções de servidor para escrever, publicar, editar e apagar respostas, cada ação exigindo sua permissão independente (03-02), com controle de versão e conflito na edição concorrente. Publicam pelos adaptadores sintéticos de 02-02/02-04 e só marcam o efeito externo após confirmação do canal. É o contrato que a tela de 03-05 e a automação de 04-02 consomem (D-011).

## O que não faz

Não cria tela (03-05) nem gera texto por IA (04-01/04-02). Operação externa indisponível não é simulada como sucesso.

## Concluída quando

- [x] Cada ação é recusada no servidor sem a permissão correspondente, inclusive por chamada direta à RPC.
- [x] Edição concorrente devolve conflito pela versão.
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

RPCs `create_response`, `edit_response`, `delete_response` e `reserve_response_publish` validam a permissão correspondente com `private.can_access`; `finish_response_publish` é restrita ao papel de serviço pelo `GRANT`. Edição e exclusão de resposta publicada retornam operação indisponível porque os simuladores não oferecem esses efeitos. A Edge Function `response-actions` publica só no modo simulado, devolve `externally_published: false` e grava `published` apenas após confirmação do adaptador. Erro 5xx, timeout e confirmação perdida ficam `uncertain_result`; só falha comprovadamente anterior ao envio vira `temporary_failure`. Uma chamada autorizada com `action: "reconcile"` consulta o canal depois da reserva vencer, sem republicar. Se o simulador volátil não puder confirmar a resposta, o estado segue incerto e bloqueia nova publicação; não há prova de publicação externa. Entrega em [#93](https://github.com/Erick-wilding675/Treinamento-Turma2/pull/93) e [#94](https://github.com/Erick-wilding675/Treinamento-Turma2/pull/94); revisão cruzada e teste HTTP em prévia isolada seguem pendentes.

## Como testar

Em `supabase/tests/`: `./run-local.ps1` passou com PostgreSQL 18 descartável, incluindo T-011/T-012, confirmação, resultado incerto e recuperação de reserva vencida. Em `supabase/functions/`: `npx --yes deno@2.9.9 check response-actions/index.ts google-reviews/index.ts meta-reviews/index.ts` passou; `npx --yes deno@2.9.9 test --node-modules-dir=auto google-reviews/replies_test.ts meta-reviews/replies_test.ts` passou (22 testes). Os checks de aplicação e Blueprint do PR #94 baseado em `main` passaram; a prévia Supabase foi pulada, então a chamada HTTP nela ainda não foi verificada.
