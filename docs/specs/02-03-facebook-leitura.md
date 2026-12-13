# Leitura real de recomendações Facebook

**Fase:** 2 · Prova dos canais · **Situação:** não iniciada · **Precisa de:** 01-03 · **Issue:** [#6](https://github.com/sinteselabs/Treinamento-Turma2/issues/6)

## O que faz

Conexão de Página Meta e leitura de recomendações novas com IDs.
Nesta entrega, o adaptador Meta usa o catálogo sintético e determinístico
de `backend/app/adapters/synthetic_reviews.py`. O contrato normaliza ID externo,
canal, texto, recomendação positiva/negativa, autor fictício e datas UTC.

## O que não faz

A escrita é investigada em 02-04. O catálogo sintético não usa Página Meta real,
não chama a API e não demonstra leitura ou publicação em conta autorizada.
D-001 e T-001 continuam dependendo de prova externa real.

## Concluída quando

- [ ] Contrato sintético normaliza recomendações Meta com origem e ID estável.
- [ ] Datas inválidas e IDs ausentes são rejeitados.
- [ ] Reprocessamento sintético não cria duplicatas.
- [ ] Token ou escopo real insuficiente aparece como falha; ainda não verificado sem conta Meta.

## Testes

- Unidade: contrato, normalização e deduplicação de mocks sintéticos.
- Integração futura: Página real do Meta e erros simulados.
- **Linhas do plano de testes:** T-007 (Meta)

## Como será construída

- **Abordagem e interface:** Adaptador Meta separado do Google; oferece fetch_new_reviews.
- **Risco:** Permissão ou revisão do app Meta pode bloquear leitura.

## Onde no código

backend/app/adapters/, backend/app/domain/, tests/ (áreas planejadas).

## Origem

FR-05, UC-02, D-001.

## Resultado da entrega

Criados o contrato `NormalizedReview`, o catálogo sintético da Meta e testes
de validação, cursor, comércio e deduplicação. O contrato exige `origin`, aceita
autor ausente sem inventar dados e trata datas e conflitos de forma explícita.
Os dados são fictícios e não contêm PII real nem credenciais. Esta entrega valida
normalização e porta sintética; não integra ou publica em conta externa real.

## Como testar

```bash
cd backend
python3 -m pytest ../tests/test_synthetic_reviews.py
```

Resultado observado nesta entrega: 20 testes passaram. A suíte completa via
`uv run --locked pytest` não pôde ser executada neste ambiente porque `uv` não
está disponível; o gate completo precisa ser reexecutado pelo CI ou supervisor.
