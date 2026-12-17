# Confirmação de resposta Meta no modo simulado

**Fase:** 2 · Prova dos canais · **Situação:** integrada no modo simulado (D-008) · **Precisa de:** 02-03 · **Issue:** [#7](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/7)

## O que faz

Simulador Meta responde à recomendação sintética correta e confirma o resultado sem declarar publicação externa.

## O que não faz

Operação real na Meta depende de rota oficial, permissões e conta autorizada; não é critério de D-008.

## Concluída quando

- [x] Contrato, permissões e condições oficiais conhecidas ficam registrados, com lacunas explícitas.
- [x] Resposta simulada aparece na recomendação sintética correta; nenhuma publicação externa é alegada.

## Testes

- Unidade: estados/erros. Contrato: chamada e confirmação simuladas. Ponta a ponta: resposta identificada como sintética.
- **Linhas do plano de testes:** T-001/T-009 (Facebook)

## Como será construída

- **Abordagem e interface:** Pesquisar a escrita oficial e exercer `publish_reply`/`get_reply` no simulador antes das telas.
- **Risco:** API pode não oferecer escrita a recomendações; registrar integração real como não verificada.

## Onde no código

`supabase/functions/meta-reviews/replies.ts` e `replies_test.ts`, sobre o catálogo e a leitura de `index.ts` (02-03).

## Condições oficiais conhecidas (Graph API v27.0, lidas em 2026-12-16)

| Ponto | O que a documentação diz | Fonte |
|---|---|---|
| Ler recomendações | `GET /{page-id}/ratings`, token de Página de quem pode executar `CREATE_CONTENT`, `MANAGE` ou `MODERATE`, permissão `pages_read_user_content`. Cada item traz `open_graph_story`, `recommendation_type`, `review_text`, `created_time` e `reviewer`. | [Page Ratings](https://developers.facebook.com/docs/graph-api/reference/page/ratings/) |
| Nó Recommendation | Não pode ser consultado diretamente; campos e bordas que o retornam dão erro 12 a partir da v22.0. Criar, editar e apagar não são suportados. | [Recommendation](https://developers.facebook.com/docs/graph-api/reference/recommendation/) |
| Responder | **Não documentado.** `POST /{object-id}/comments` com `message` exige `pages_manage_engagement` ou token de Página com `MODERATE`, mas a lista de objetos comentáveis não inclui recomendação nem `SingleRecommendationStory`. Comentar no `open_graph_story` é a rota provável, a provar com conta real. | [Comments](https://developers.facebook.com/docs/graph-api/reference/object/comments/) |
| Conferir depois | `GET /{object-id}/comments?filter=stream` lista comentários, se o story for aceito como objeto (não confirmado); `total_count` pode divergir por exclusões ou privacidade. | [Comments](https://developers.facebook.com/docs/graph-api/reference/object/comments/) |
| Acesso | App Review para dados que não são do próprio app ou Página; Business Verification para Advanced Access; questionário de uso de dados e Data Use Checkup anual. | [Permissions](https://developers.facebook.com/docs/permissions/reference/pages_manage_engagement) |

**Lacunas:** a rota de resposta a recomendação, sua consulta posterior e o nível de acesso necessário para a Página do próprio comércio não foram confirmados; nenhuma chamada real foi feita.

## Resultado da entrega

- **Mudanças:** `replies.ts` exporta `publish_reply` e `get_reply`, espelhando a rota provável (`pages_manage_engagement` para escrever; a leitura valida token, modo e `pages_read_user_content`). Só aceita recomendações que a conexão pode ler (mesmo comércio e Página, publicadas depois de `connected_at`). A resposta traz `mode: simulated`, `origin: synthetic` e `externally_published: false`.
- **Idempotência:** a chave (`idempotency_key`) por comércio e Página devolve a mesma resposta em nova tentativa; a mesma chave com outro texto ou recomendação dá `duplicate_conflict` (409).
- **Resultado incerto:** `timeout_after_write` grava e responde `timeout`; `timeout_before_write` não grava. `get_reply` pela chave é a consulta de reconciliação que 04-02 usará antes de repetir. `index.ts` ganhou o código `not_found` (404).
- **Pressupostos:** o estado do simulador é um `Map` passado pelo chamador; o estado persistido da resposta é `responses` (04-02). Não há rota HTTP de escrita (D-007).
- **Revisão:** conferir se a leitura com `page_size` 100 basta para validar a recomendação (marcado `ponytail:`) e se o contrato serve à 02-02.

## Como testar

Em `supabase/functions/`:

- `deno test meta-reviews/` → 17 testes passaram em Deno 2.9.9 (2026-12-16): 10 da 02-03 e 7 da 02-04 (T-001 identificação sintética, T-009 timeout antes e depois da escrita, T-010 idempotência e conflito, recomendação fora do escopo, autorização e falhas sem gravação).
- `deno check meta-reviews/index.ts meta-reviews/replies.ts` e `deno lint meta-reviews` → sem erros.
- **Não verificado:** chamada à Graph API real, persistência em `responses` e exibição na tela.

## Origem

FR-09, UC-03, D-007, D-008, D-009, D-010.
