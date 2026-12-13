# Contrato e simulador sintético Meta

**Fase:** 2 · Simulador de canais · **Situação:** concluída · **Precisa de:** 02-03 · **Issue:** [#42](https://github.com/sinteselabs/Treinamento-Turma2/issues/42)

## O que faz

Define uma interface versionável para `fetch_new_reviews`, `publish_reply` e
`get_reply` no modo Meta/Facebook. O adaptador sintético reutiliza
`NormalizedReview`, valida autorização, pagina resultados, evita duplicatas e
mantém estados separados de origem e confirmação externa.

## O que não faz

Não chama Graph API, não cria contas ou páginas, não usa credenciais reais e não
publica conteúdo em uma Página Meta. Esta entrega não comprova D-001.

## Contrato

- `fetch_new_reviews(authorization, since_cursor, page_size, catalog)` retorna
  `ReviewPage` com avaliações normalizadas e cursor opaco.
- `publish_reply(authorization, review_external_id, text, idempotency_key)` usa
  chave idempotente e nunca repete publicação durante reprocessamento.
- `get_reply(reply_id, authorization?)` consulta o registro sintético.
- `reconcile_reply(reply_id)` permite confirmar ou registrar reconciliação sem
  inferir publicação externa em respostas incertas.

Autorização exige `commerce_id`, `page_id`, token e escopo
`pages_manage_engagement`. Falhas são tipadas para token inválido, vencido,
escopo insuficiente, timeout e recurso não encontrado.

## Estados

`origin` distingue `synthetic`, `connected` e `externally_published`.
`publication_state` distingue `synthetic`, `not_requested`, `published`,
`uncertain`, `reconciliation_needed`, `externally_published` e `failed`.
Resultado incerto deixa `externally_published=False` até reconciliação.

## Catálogo sintético

O catálogo contém recomendações positivas e negativas, texto ausente,
autor ausente, datas determinísticas e entradas repetíveis. A paginação usa
cursor inteiro determinístico de índice, separado dos cursores temporais do
contrato geral de avaliações.

## Configuração de provedores

`MESA10_META_PROVIDER=synthetic` é o padrão e não exige credenciais.
`MESA10_META_PROVIDER=real` exige `MESA10_META_PAGE_ID` e
`MESA10_META_ACCESS_TOKEN` (ou os aliases `META_PAGE_ID` e
`META_ACCESS_TOKEN`). A implementação real ainda não existe: o adaptador falha
explicitamente e não faz requisição Graph.

Publicação externa real depende de aplicativo Meta aprovado, Página vinculada,
permissões oficiais aceitas e confirmação da rota de resposta a recomendações.
No estado atual, nenhuma resposta sintética deve ser mostrada como publicada.

## Testes

- Unidade: catalogo, normalização, paginação, deduplicação, autorização,
  timeout, estado incerto, reconciliação e idempotência.
- Comando backend: `cd backend && uv run --locked pytest`
- Testes desta entrega: `cd backend && uv run --locked pytest ../tests/test_meta_synthetic.py`
- Evidência de revisão: a correção usa `item["text"]` para manter o catálogo
  bruto como `dict`; `git diff --check origin/main...HEAD` passou.
- Limite desta sessão: os gates backend e frontend não puderam ser iniciados
  porque o ambiente bloqueou os executáveis com aprovação interativa.

## Resultado da entrega

Criados o adaptador sintético Meta, o catálogo determinístico e a suíte de
contrato. Não houve chamada externa nem comprovação de publicação em conta real.
O código prepara a troca por configuração, mas a rota real fica bloqueada até
implementação e aprovação.

## Como testar

```bash
cd backend
uv run --locked pytest ../tests/test_meta_synthetic.py
```

Observe avaliações sintéticas, cursor de página, falhas tipadas e uma resposta
incerta que só muda para `externally_published` após reconciliação.
