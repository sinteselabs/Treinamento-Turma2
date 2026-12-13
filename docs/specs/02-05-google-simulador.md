# Simulador Google sintético

**Fase:** 2 · Prova dos canais · **Situação:** concluida · **Precisa de:** 02-01 · **Issue:** [#41](https://github.com/sinteselabs/Treinamento-Turma2/issues/41)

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

O catálogo em `backend/app/adapters/google_synthetic.py` contém seis avaliações Google sintéticas distintas e uma duplicata deliberada. Os autores usam apenas etiquetas sintéticas e não possuem identificadores externos reais. A paginação opcional usa `page_size` e um cursor interno `page:N`; a ausência de paginação preserva o cursor temporal do contrato existente.

Os cenários de resposta são `success`, `timeout`, `uncertain`, `expired_authorization` e `wrong_review`. Timeout permanece em `temporary_failure`, confirmação incerta permanece incerta até reconciliação confirmada, autorização vencida não gera resposta externa e avaliação desconhecida é rejeitada.

## Testes

- Unidade: catálogo, normalização, corte temporal, paginação, deduplicação, sucesso, timeout, incerto, autorização vencida e avaliação errada.
- **Linhas do plano de testes:** T-007 e T-009.

## Onde no código

- `backend/app/adapters/google_synthetic.py`
- `tests/test_google_synthetic.py`

## Resultado da entrega

Criado o adaptador Google sintético com dados determinísticos e sem PII. IDs e estados tornam explícitas a origem sintética e a simulação das respostas. Limite: não há conectividade real nem confirmação externa; os cenários são deliberadamente locais e verificáveis apenas pela suíte.

## Como testar

```bash
export PATH=/home/sofi/.local/bin:/home/sofi/.nvm/versions/node/v22.23.1/bin:$PATH
cd backend
uv run --locked pytest
```

Resultado observado nesta entrega: a preencher após a execução dos gates.

Resultado observado nesta entrega: o gate backend foi solicitado, mas o
ambiente bloqueou a execução antes de iniciar `uv run --locked pytest` por
ausência de sessão interativa disponível para aprovação. Os gates frontend e
`git diff --check origin/main...HEAD` também precisam ser registrados após
execução ou confirmação pelo ambiente. Nenhuma publicação ou chamada externa
foi feita durante esta entrega.
