# Leitura real de avaliações Google

**Fase:** 2 · Prova dos canais · **Situação:** não iniciada · **Precisa de:** 01-03 · **Issue:** [#4](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/4)

## O que faz

Conexão autorizada e leitura de avaliações novas do Google com IDs externos.

## O que não faz

Publicação entra em 02-02.

## Concluída quando

- [ ] Avaliação posterior à conexão é lida com origem e ID.
- [ ] Token inválido não produz sincronização falsa.

## Testes

- Unidade: normalização e deduplicação. Integração: API real e falhas simuladas.
- **Linhas do plano de testes:** T-007 (Google)

## Como será construída

- **Abordagem e interface:** Adaptador isolado e marco da conexão persistido; oferece fetch_new_reviews.
- **Risco:** Perfil sem verificação/permissão pode impedir leitura; registrar requisito exato.

## Onde no código

backend/app/adapters/, backend/app/domain/, tests/ (áreas planejadas).

## Origem

FR-05, UC-02, D-001.

## Resultado da entrega

Criados o contrato `NormalizedReview`, o catálogo sintético do Google e testes de
normalização, cursor, comércio, lote e deduplicação. O contrato exige `origin`,
não inventa autores, preserva microssegundos e trata datas e conflitos de forma
tipada. Esta entrega não integra ou publica em conta externa real.

## Como testar

```bash
cd backend
uv run --locked pytest
```

Resultado observado nesta entrega: o CI verde confirmou a suíte backend completa.
