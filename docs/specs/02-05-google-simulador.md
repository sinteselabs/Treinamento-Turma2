# Simulador Google sintético

**Fase:** 2 · Prova dos canais · **Situação:** revisão · **Precisa de:** 02-01 · **Issue:** [#41](https://github.com/sinteselabs/Treinamento-Turma2/issues/41) · **PR:** [#44](https://github.com/sinteselabs/Treinamento-Turma2/pull/44)

## O que faz

Disponibiliza avaliações Google sintéticas normalizadas e um adaptador totalmente local para exercitar leitura, paginação, respostas simuladas e reconciliação.

## O que não faz

Não usa credenciais, não chama a rede do Google e não publica ou afirma publicação em conta externa. O HTTP, os segredos e os adaptadores reais não foram alterados.

## Concluída quando

- [x] O catálogo tem IDs estáveis, textos realistas sem PII, notas, datas, texto ausente e duplicata.
- [x] `fetch_new_reviews(connection, since_cursor)` filtra o corte, normaliza e deduplica.
- [x] `publish_reply`, `get_reply` e `reconcile_reply` cobrem sucesso, timeout, confirmação incerta, autorização vencida e avaliação errada.
- [x] Avaliações têm `origin="synthetic"` e respostas têm `origin="synthetic"` e `simulated=True`.
- [x] Nenhuma chamada ou publicação real foi feita.

## Catálogo e contrato

O catálogo em `backend/app/adapters/google_synthetic.py` contém seis avaliações Google sintéticas distintas e uma duplicata deliberada. Os IDs usam o prefixo `google-sim-*`, separado dos IDs sintéticos existentes em `synthetic_reviews.py`. Os autores usam apenas etiquetas sintéticas e não possuem identificadores externos reais. A paginação opcional usa `page_size` e cursores `page:N[:cutoff]`; a última página e as leituras vazias preservam o cursor temporal mais recente da leitura.

Os cenários de leitura são `success`, `invalid_token`, `insufficient_scope` e `timeout`. Os cenários de publicação são `success`, `timeout`, `timeout_landed`, `timeout_lost`, `uncertain`, `expired_authorization`, `wrong_review`, `forbidden`, `rate_limited` e `server_error`. Cenários desconhecidos são rejeitados. Timeout é incerto; `timeout_landed` só vira publicação confirmada se o Google sintético tiver gravado a avaliação e o texto exatos; `timeout_lost` permanece incerto. Autorização vencida não gera resposta externa e avaliação ou comércio desconhecidos são rejeitados.

## Testes

- Unidade: catálogo, normalização, corte temporal, paginação terminal, deduplicação, sucesso, timeout landed/lost, incerto, falhas 403/429/5xx, autorização vencida, avaliação/comércio errados e cenários desconhecidos.
- **Linhas do plano de testes:** T-007 e T-009.

## Onde no código

- `backend/app/adapters/google_synthetic.py`
- `tests/test_google_synthetic.py`

## Resultado da entrega

O adaptador Google sintético usa dados determinísticos sem PII e deixa explícitas origem sintética e simulação. A reconciliação compara com o estado observado no próprio simulador, não recebe confirmação arbitrária do chamador. Limite: não há conectividade real nem confirmação externa; os cenários são deliberadamente locais e verificáveis pela suíte.

## Como testar

```bash
cd backend
python3 -m pytest ../tests/test_google_synthetic.py
python3 -m pytest ../tests
```

Resultado observado nesta branch:
- Backend: 63 testes passaram, incluindo 18 testes específicos do simulador, com uma advertência de depreciação de `httpx` no TestClient do Starlette.
- Frontend: 1 teste passou; typecheck, lint e build passaram.
- `git diff --check` passou sem erros de whitespace.
- Blueprint check passou nas validações documentais do projeto; restaram dois problemas informativos já existentes sobre `.claude/skills/` ausente e o caminho histórico da migração no roadmap.

## Como trocar para a API real

Manter o contrato `fetch_new_reviews(connection, since_cursor, page_size)`, `publish_reply(connection, review_external_id, text, scenario)`, `get_reply(connection, reply_id)` e `reconcile_reply(connection, reply_id)`. O adaptador real deve transformar respostas HTTP em `InvalidTokenError`, `InsufficientScopeError`, `ReviewFetchTimeoutError` e na família `ReplyPublish*Error` de `review_contract.py`, sem retornar publicação confirmada em timeout. Nenhuma troca deve usar o catálogo sintético ou aceitar IDs de outro comércio.
