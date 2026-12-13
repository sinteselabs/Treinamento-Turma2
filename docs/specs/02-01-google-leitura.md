# Leitura real de avaliações Google

**Fase:** 2 · Prova dos canais · **Situação:** não iniciada · **Precisa de:** 01-03 · **Issue:** [#4](https://github.com/sinteselabs/Treinamento-Turma2/issues/4)

## O que faz

Conexão autorizada e leitura de avaliações novas do Google com IDs externos.
Nesta entrega, o adaptador Google usa o catálogo sintético e determinístico
de `backend/app/adapters/synthetic_reviews.py`. O contrato normaliza ID externo,
canal, texto, nota, autor fictício e datas UTC.

## O que não faz

Publicação entra em 02-02. O catálogo sintético não usa conta real, não chama
a API do Google e não comprova leitura ou publicação em uma conta autorizada.
Para a validação real, 02-02 e T-001 permanecem exigidos.

## Concluída quando

- [ ] Contrato sintético normaliza avaliações Google com origem e ID estável.
- [ ] Datas inválidas e IDs ausentes são rejeitados.
- [ ] Reprocessamento sintético não cria duplicatas.
- [ ] Token inválido real não produz sincronização falsa; ainda não verificado sem conta Google.

## Testes

- Unidade: contrato, normalização e deduplicação de mocks sintéticos.
- Integração futura: API real do Google e falhas simuladas.
- **Linhas do plano de testes:** T-007 (Google)

## Como será construída

- **Abordagem e interface:** Adaptador isolado e marco da conexão persistido; oferece fetch_new_reviews.
- **Risco:** Perfil sem verificação/permissão pode impedir leitura; registrar requisito exato.

## Onde no código

backend/app/adapters/, backend/app/domain/, tests/ (áreas planejadas).

## Origem

FR-05, UC-02, D-001.

## Resultado da entrega

Criados o contrato `NormalizedReview`, o catálogo sintético do Google e testes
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
