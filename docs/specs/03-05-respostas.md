# Respostas manuais, edição e exclusão

**Fase:** 3 · Produto web · **Situação:** integrada (issue #12 fechada) · **Precisa de:** 03-00, 03-04, 03-08 · **Issue:** [#12](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/12)

## O que faz

Na tela de avaliações, usuário autorizado escreve/publica e dono ou delegado edita/apaga, sobre as funções de 03-08 (D-011); a tela mostra o estado confirmado.

## O que não faz

Automação por IA entra em 04-02; operação externa não disponível não será simulada como sucesso.

## Concluída quando

- [x] Cada ação exige sua permissão independente (botões exibidos conforme `write_responses`, `edit_responses`, `delete_responses`, `publish_responses`; servidor valida em 03-08; prova na prévia hospedada pendente).
- [x] Estado local corresponde ao canal confirmado (distingue `Confirmada (modo simulado)`, `Publicação ainda não confirmada` e `Falha temporária`, e oferece `Consultar confirmação` para reconciliação).
- [x] Edição concorrente devolve conflito (`40001` preserva rascunho e oferece recarga explícita).

## Testes

- Unidade: permissões/versões. Integração: Google/Meta e D1. Ponta a ponta: criar/editar/apagar.
- **Linhas do plano de testes:** T-011

## Como será construída

- **Abordagem e interface:** Controle de versão, estados e adaptadores oficiais; efeito externo marcado somente após confirmação.
- **Risco:** Edição/exclusão Meta pode não existir; informar capacidade real.

## Onde no código

`frontend/src/` (`ReviewResponsePanel.tsx`, `responses.ts`, `responses.css`, `responses.test.jsx`, `ReviewsScreen.tsx`, `AppShell.tsx`).

## Origem

FR-07, FR-08, FR-10, UC-04, D-011.

## Resultado da entrega

Painel **Resposta** (`ReviewResponsePanel.tsx`, `responses.ts`, `responses.css`) integrado ao detalhe de `ReviewsScreen.tsx` sobre as RPCs e a Edge Function `response-actions` da 03-08.

- **Leitura e ações por permissão:** carrega respostas da página de avaliações sob RLS (`loadResponsesForReviews` / `syncPageResponses`), priorizando a resposta ativa sobre linhas `deleted`. Quando a leitura das respostas falha, não converte em mapa vazio: marca `responseKnown = false`, exibe o erro explícito com **Recarregar resposta** e bloqueia criação/edição/publicação até confirmar o estado real no servidor. Exibe criação (`create_response`) para `write_responses`, edição (`edit_response`) para `edit_responses`, exclusão (`delete_response`) para `delete_responses` e publicação/reconciliação (`response-actions`) para `publish_responses`.
- **Estados fiéis e limites de canal (D-008 / D-009):** nunca apresenta resposta simulada como publicada no Google ou Facebook (`Confirmada (modo simulado)` quando `externally_published === false`); diferencia `uncertain_result` (`Publicação ainda não confirmada` + ação `Consultar confirmação`) de `temporary_failure`; em `published`, oculta edição/exclusão e informa que não estão disponíveis no canal.
- **Concorrência e validação (`T-011`):** valida o corpo até 4096 bytes UTF-8 (`validateResponseBody`), envia `version` esperada em edição/exclusão/publicação, trava ações concorrentes durante RPC/Edge/releitura e trata `40001` preservando o rascunho e oferecendo `Recarregar resposta`.
- **Limites:** sem `jsdom` para eventos/hooks no DOM; chamada real à Edge Function `response-actions` na prévia Supabase e E2E seguem pendentes.

## Como testar

Em `frontend/`: `npm run test`, `npm run typecheck`, `npm run lint` e `npm run build`. Resultado observado: passaram os 8 arquivos de teste (73 testes, sendo 5 em `src/responses.test.jsx` cobrindo validação até 4096 bytes, contratos de leitura/RPC/`response-actions`, bloqueio de ações quando a leitura falha, permissões independentes, estados simulado/incerto/publicado, conflito `40001` e trava), além de `tsc --noEmit`, `eslint` e `vite build`.

**Não verificado nesta entrega:** hooks com DOM (`jsdom`), chamada HTTP à Edge Function `response-actions` na prévia hospedada e E2E (05-03/05-01).

## Complemento de UX · 17/12/2026

O modo assistido preenche o rascunho de avaliações simuladas. A publicação depende de ação separada e da permissão correspondente. [Testes, resultados e riscos da entrega](../../.blueprint/journal/sessions/2026-12-17-ux-mesa10.md).
