# Leitura de avaliações Google pelo contrato simulado

**Fase:** 2 · Prova dos canais · **Situação:** não iniciada · **Precisa de:** 01-03 · **Issue:** [#4](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/4)

## O que faz

Leitura de avaliações novas do simulador Google com IDs externos sintéticos e origem explícita, conforme D-008.

## O que não faz

Publicação entra em 02-02.

## Concluída quando

- [ ] Avaliação posterior à ativação do simulador é lida com origem e ID sintéticos.
- [ ] Token inválido não produz sincronização falsa.

## Testes

- Unidade: normalização e deduplicação. Contrato: simulador e falhas; API real não verificada.
- **Linhas do plano de testes:** T-007 (Google)

## Como será construída

- **Abordagem e interface:** Adaptador isolado e marco da conexão persistido; oferece fetch_new_reviews.
- **Risco:** Perfil sem verificação/permissão impede prova externa; registrar limite sem declarar sincronização real.

## Onde no código

backend/app/adapters/, backend/app/domain/, tests/ (áreas planejadas).

## Origem

FR-05, UC-02, D-008.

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
