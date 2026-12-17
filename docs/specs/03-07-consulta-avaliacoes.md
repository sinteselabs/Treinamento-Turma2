# Consulta paginada de avaliações

**Fase:** 3 · Produto web · **Situação:** integrada (issue #81 fechada) · **Precisa de:** 01-08, 02-01, 02-03 · **Issue:** [#81](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/81)

## O que faz

Função SQL (RPC) que lista as avaliações do comércio do usuário, com paginação por cursor de até 100 itens, filtros por canal e origem, e histórico do mesmo autor quando o canal fornece ID confiável. É o contrato que a tela de 03-04 e a resposta de 03-08 consomem (D-011).

## O que não faz

Não cria tela (03-04), não une autores de canais diferentes pelo nome e não importa avaliações antigas.

## Concluída quando

- [x] Usuário autorizado lê apenas avaliações do próprio comércio, inclusive por chamada direta à RPC.
- [x] Página de até 100 itens com cursor estável; origem e autor aparecem quando fornecidos.
- [x] Índices por comércio/data e por autor externo cobrem as consultas.

## Testes

- Integração: PostgreSQL descartável em `supabase/tests/` com dois comércios, paginação, filtros e acesso cruzado.
- **Linhas do plano de testes:** T-017 (base), T-029

## Como será construída

- **Abordagem e interface:** RPC `security invoker` sobre as tabelas de 01-08, respeitando o RLS de leitura; o contrato de retorno fica documentado nesta spec para 03-04 começar com dados falsos.
- **Risco:** consulta sem índice lê demais; medir com `EXPLAIN` no banco descartável.

## Onde no código

`supabase/migrations/20261217030600_list_reviews.sql` e `supabase/tests/list_reviews.sql`.

## Origem

FR-02, FR-05, UC-02, D-004, D-010, D-011, NFR-04.

## Resultado da entrega

A RPC `public.list_reviews` usa `security invoker`. Apenas `authenticated` recebe execução. A função confere `view_reviews` e lê a tabela com RLS. Dono ativo ou integrante com a permissão recebe dados. Acesso sem vínculo ou com permissão revogada retorna `42501`.

### Contrato para 03-04 e 03-08

```ts
const { data, error } = await supabase.rpc('list_reviews', {
  p_commerce_id: commerceId,
  p_limit: 50,
  p_cursor: previousPage?.next_cursor ?? null,
  p_channel: 'google',
  p_origin: 'synthetic',
  p_author_external_id: null,
})
```

- Apenas `p_commerce_id` é obrigatório. A página padrão tem 50 itens. O limite aceita inteiros de 1 a 100.
- Filtros opcionais aceitam `google` ou `facebook` e `synthetic` ou `live`. Para histórico, envie o canal e o ID externo exato do autor. Sem ID confiável, a tela deve omitir a ação de histórico. Nomes nunca são usados para agrupar pessoas.
- O resultado tem `reviews` e `next_cursor`. Cada item traz `id` interno para a resposta de 03-08, `external_review_id`, `channel`, `origin`, `received_at` e os campos anuláveis `published_at`, `author_name`, `author_external_id`, `rating`, `recommendation_type` e `review_text`. Nenhuma credencial do canal é retornada.
- A ordem é decrescente por `received_at` e `id`. Reenvie o objeto `{received_at, id}` sem converter a data para milissegundos. O cursor é nulo na última página, inclusive quando cheia. Sem resultados, `reviews` é uma lista vazia. Pare ao receber cursor nulo e reinicie ao mudar filtros ou comércio. Entradas inválidas retornam `22023`.
- O cursor marca uma posição. Avaliações mais recentes entram ao atualizar a primeira página. Não há fotografia congelada do banco.

### Evidências e limites

Passaram as cinco suítes em PostgreSQL 17.12 descartável. O teste percorreu 102 avaliações sem duplicatas, com 101 empates na data, e verificou filtros, dois canais, autores homônimos, acesso cruzado nos dois sentidos e revogação. Uma segunda base com registros anteriores à migração preservou uma avaliação de cada canal com a origem esperada.

A migração infere a origem antiga pelo modo atual da conexão; antes de aplicar em base da prévia que possa ter trocado de modo, conferir em somente leitura `mode` x quantidade de avaliações por conexão. Para novas entradas, um gatilho registra a origem e impede reclassificação (os fluxos de retenção e escrita não alteram `origin`, `commerce_id`, `channel_connection_id` ou `channel`). A atualização e a reconstrução de dois índices podem bloquear gravações durante a migração.

Em uma execução com 20 mil registros adicionais, o plano interno usou `idx_reviews_commerce_received` na primeira página e na página com cursor, e `idx_reviews_commerce_author` no histórico. Cada consulta leu 101 linhas do índice para devolver 100. Tempos locais de 8,1 ms, 6,6 ms e 6,6 ms, respectivamente. Os testes incluem privilégios (`anon`/`service_role` bloqueados via `has_function_privilege`), paginação com sessão em `America/Sao_Paulo` e integrante com acesso em dois comércios. A meta de p95 da tela (T-017), o deploy e a prova hospedada seguem pendentes.

**Rollback na prévia:** se necessário reverter, remover a função `public.list_reviews(text, integer, jsonb, text, text, text)`, o gatilho `set_review_origin` em `public.reviews`, `private.set_review_origin()`, a coluna `reviews.origin` e recriar os índices originais `idx_reviews_commerce_received` e `idx_reviews_commerce_author`.

## Como testar

Execute `powershell -File supabase/tests/run-local.ps1` com PostgreSQL 17+ no Windows. No Linux, a verificação usou `psql -X -v ON_ERROR_STOP=1` em banco descartável, aplicando `supabase/tests/bootstrap.sql`, todas as migrações em ordem e os arquivos de teste do job PostgreSQL. O script PowerShell não foi executado localmente.

Para repetir a medição em banco descartável já preparado, com permissão para carregar `auto_explain`, use `psql -X -v ON_ERROR_STOP=1 -v measure=1 -f supabase/tests/list_reviews.sql`. A opção imprime os planos internos da RPC. O teste termina com rollback.

## Complemento de UX · 17/12/2026

review_inbox preserva list_reviews para clientes anteriores e calcula os totais antes da paginação sob RLS. [Testes, resultados e riscos da entrega](../../.blueprint/journal/sessions/2026-12-17-ux-mesa10.md).
