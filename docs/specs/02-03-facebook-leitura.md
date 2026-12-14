# Leitura de recomendações Meta pelo contrato simulado

**Fase:** 2 · Prova dos canais · **Situação:** não iniciada · **Precisa de:** 01-03 · **Issue:** [#6](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/6)

## O que faz

Leitura de recomendações sintéticas por contrato Meta com IDs estáveis, conforme D-008/D-009.

## O que não faz

A escrita é investigada em 02-04.

## Concluída quando

- [ ] Recomendação posterior à ativação do simulador é lida e identificada como sintética.
- [ ] Token ou escopo insuficiente aparece como falha.

## Testes

- Unidade: normalização/deduplicação. Contrato: simulador e erros; Página real não verificada.
- **Linhas do plano de testes:** T-007 (Meta)

## Como será construída

- **Abordagem e interface:** Adaptador Meta separado do Google; oferece fetch_new_reviews.
- **Risco:** Permissão ou revisão do app Meta pode bloquear leitura.

## Onde no código

backend/app/adapters/, backend/app/domain/, tests/ (áreas planejadas).

## Origem

FR-05, UC-02, D-008, D-009.

## Resultado da entrega

Criados o contrato `NormalizedReview`, o catálogo sintético da Meta e testes de
normalização, cursor, comércio, lote e deduplicação. O contrato exige `origin`,
não inventa autores, preserva microssegundos e trata datas e conflitos de forma
tipada. Esta entrega não integra ou publica em conta externa real.

## Como testar

```bash
cd backend
uv run --locked pytest
```

Resultado observado nesta entrega: o CI verde confirmou a suíte backend completa.
