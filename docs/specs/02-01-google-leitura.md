# Leitura de avaliações Google pelo contrato simulado

**Fase:** 2 · Prova dos canais · **Situação:** em revisão · **Precisa de:** 01-03 · **Issue:** [#4](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/4)

## O que faz

Leitura de avaliações novas do simulador Google com IDs externos sintéticos e origem explícita, conforme D-008.

## O que não faz

Publicação entra em 02-02.

## Concluída quando

- [x] Avaliação posterior à ativação do simulador é lida com origem e ID sintéticos.
- [x] Token inválido não produz sincronização falsa.

## Testes

- Unidade: normalização, timestamps, corte temporal, deduplicação e paginação. Contrato: simulador e falhas tipadas; API real não verificada.
- **Linhas do plano de testes:** T-007 (Google)

## Como será construída

- **Abordagem e interface:** O adaptador isolado recebe o marco da conexão em `connected_at` e oferece `fetch_new_reviews`.
- **Risco:** Perfil sem verificação/permissão impede prova externa; registrar limite sem declarar sincronização real.

## Onde no código

`supabase/functions/google-reviews/index.ts` e `index_test.ts`.

## Origem

FR-05, UC-02, D-008, D-010.

## Resultado da entrega

A função TypeScript lê o catálogo de `commerce-synthetic-001` em modo `simulated`.
O objeto `connection` no POST exige `commerce_id`, `external_account_id`
(`account-synthetic-google`) e `connected_at`. Para testar a autorização,
`connection.access_token` é obrigatório e só aceita o marcador `valid-synthetic-token`.
Nunca envie credenciais reais ou tokens na URL. A leitura
considera publicações estritamente posteriores à conexão e usa `received_at`
quando a publicação não tem data. O cursor combina recepção UTC e ID externo
para distinguir empates. Cada avaliação contém `origin: "synthetic"`.

Em falhas, a resposta HTTP traz `synchronized: false` e um `error_code` curto.
O catálogo é fixo (janeiro a junho de 2026). Marcos posteriores retornam lista vazia.
A leitura local não grava o cursor nem atualiza a conexão. A RPC de consulta
da tela é uma entrega SQL compartilhada. Persistência, prévia hospedada e
autorização real do Google não foram verificadas.

## Limites do simulador (D-010)

O gateway exige JWT. O POST recebe `commerce_id` e `connected_at` fictícios do chamador, sem consultar vínculo ou marco persistido. Alterar a data pode mostrar todo o catálogo de teste. Antes de acessar dados do produto, validar a sessão e o vínculo ativo no servidor e obter o marco de `channel_connections` sob autorização. A leitura atual não serve como prova de sincronização no banco.

Use POST com `mode` igual a `simulated` na conexão e páginas de 1 a 100 itens. Só os testes locais do adaptador podem injetar falhas via `scenario`. O CI executa `deno check` e os testes de todas as funções presentes.

## Como testar

```bash
deno check supabase/functions/google-reviews/index.ts
deno test supabase/functions/google-reviews/index_test.ts
git diff --check origin/main...HEAD
```

Em 16/12/2026, Deno 2.9.9 aprovou a checagem de tipos e os 14 testes locais.
