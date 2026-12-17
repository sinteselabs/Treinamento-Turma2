# Consulta de avaliações e autores

**Fase:** 3 · Produto web · **Situação:** integrada (issue #11 fechada) · **Precisa de:** 03-00, 03-01, 03-07 · **Issue:** [#11](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/11)

## O que faz

Tela paginada das avaliações novas dos dois canais, com origem e histórico do mesmo autor quando houver ID confiável, sobre a consulta de 03-07 (D-011).

## O que não faz

Não une pessoas de canais diferentes pelo nome nem importa avaliações antigas.

## Concluída quando

- [x] Usuário autorizado vê apenas avaliações do próprio comércio (menu exige `view_reviews` e `list_reviews` aplica RLS/permissão no servidor; prova na prévia hospedada pendente).
- [x] Página suporta até 100 itens; origem e autor quando fornecidos ficam claros.

## Testes

- Unidade: filtros e paginação. Integração: dados dos dois adaptadores. Ponta a ponta: consulta em dois comércios.
- **Linhas do plano de testes:** T-017 (base)

## Como será construída

- **Abordagem e interface:** Índices por comércio/data e ID externo do autor por canal; acesso sempre autorizado.
- **Risco:** Busca sem índice pode ler demais no D1; medir linhas e latência.

## Onde no código

`frontend/src/` (`ReviewsScreen.tsx`, `reviews.ts`, `reviews.css`, `reviews.test.jsx`, `AppShell.tsx`).

## Origem

FR-02, FR-05, UC-02, D-004, D-011, NFR-04.

## Resultado da entrega

**Complemento da demo (2026-12-17):** a tela mostra um pequeno catálogo fictício, identificado como demonstração, para qualquer conta autenticada sem comércio. Quando a consulta autorizada de um comércio retorna vazia sem filtros, mostra o mesmo catálogo mantendo o resumo de sincronização e a barra de filtros/botão `Atualizar` visíveis. Nenhum desses itens é salvo no banco ou recebe resposta/publicação; registros reais do comércio continuam vindo de `list_reviews` e sujeitos às permissões existentes.

**Como testar o complemento:** após login com conta sem comércio, abrir `#/avaliacoes` e conferir os itens Google e Facebook e o aviso de demonstração. Repetir com comércio sem avaliações; depois confirmar que uma consulta com dados do comércio mostra os dados persistidos. `npm run test`, `npm run typecheck`, `npm run lint` e `npm run build` passaram localmente; a prévia hospedada ainda não foi verificada.

Tela **Avaliações** (`ReviewsScreen.tsx`, `reviews.ts`, `reviews.css`) ligada ao `AppShell.tsx` para usuário autorizado com `view_reviews` (`access.ts`).

- **Consulta paginada (`03-07`):** chama `list_reviews` (`loadReviews`) com limite configurável (`20`, `50` padrão, `100`), filtros opcionais de canal (`google`, `facebook`) e origem (`synthetic`, `live`), e paginação por cursor opaco (`{ received_at, id }`), sem duplicar itens (`mergeReviewPages`). Na troca de filtros ou atualização (`runFirstPageLoad`), a lista anterior é limpa imediatamente e respostas obsoletas são descartadas pelo identificador da requisição (`requestId`), mantendo `Carregando avaliações…` até a nova resposta chegar; em `Carregar mais` (`runLoadMorePage`), os itens já carregados continuam visíveis.
- **Origem e histórico de autor (D-008 / D-004):** cada item identifica claramente `Modo simulado` (`synthetic`) ou `Conta real` (`live`). Quando `author_external_id` é confiável (`canShowAuthorHistory`), o detalhe exibe **Ver histórico deste autor** (`filterByAuthor`, fixando canal + ID externo); quando ausente, a ação é omitida e nomes nunca agrupam pessoas.
- **Sincronização e preparo para 03-05:** para o dono, exibe o resumo de estado/falhas das conexões já lidas no `Workspace` (`SyncSummary`) sem expor `list_channel_connections` a outros perfis; `ReviewDetail` expõe `renderDetailFooter` para encaixar as ações manuais da 03-05.
- **Limites:** sem `jsdom` para testar efeitos/hooks no DOM; latência p95 da tela (T-017), E2E e prova contra Supabase hospedado seguem pendentes.

## Como testar

Em `frontend/`: `npm run test`, `npm run typecheck`, `npm run lint` e `npm run build`. Resultado observado: passaram os 7 arquivos de teste (68 testes, sendo 5 em `src/reviews.test.jsx` cobrindo parâmetros/limite de `list_reviews`, histórico condicional por `author_external_id`, mesclagem de páginas, erros `42501`/`28000`/`22023`, marcação da tela e limpeza da lista na troca de filtros/atualização com promessas controladas), além de `tsc --noEmit`, `eslint` e `vite build`.

**Não verificado nesta entrega:** hooks com DOM (`jsdom`), p95 da tela (T-017), E2E (05-03/05-01) e chamada real contra o Supabase de prévia.

## Complemento de UX · 17/12/2026

A tela passa a consultar review_inbox, com totais, status e período. O dono pode gerar uma amostra sintética se a lista estiver vazia. [Testes, resultados e riscos da entrega](../../.blueprint/journal/sessions/2026-12-17-ux-mesa10.md).
