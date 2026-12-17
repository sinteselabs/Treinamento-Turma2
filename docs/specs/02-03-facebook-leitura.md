# Leitura de recomendações Meta pelo contrato simulado

**Fase:** 2 · Prova dos canais · **Situação:** integrada no modo simulado (D-008) · **Precisa de:** 01-03 · **Issue:** [#6](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/6)

## O que faz

A função TypeScript `supabase/functions/meta-reviews/index.ts` expõe `fetch_new_reviews` e um POST para testar a leitura sintética da Meta. A escrita fica para 02-04.

## Concluída quando

- [x] Recomendação posterior à ativação do simulador é lida e identificada como sintética.
- [x] Token ou escopo insuficiente aparece como falha.

## Onde no código

`supabase/functions/meta-reviews/index.ts` e `supabase/functions/meta-reviews/index_test.ts`.

## Contrato e resultado da entrega

FR-05, UC-02, D-008, D-009 e D-010. Exemplo de POST para o catálogo de teste:

```json
{
  "connection": {
    "mode": "simulated",
    "access_token": "valid-synthetic-token",
    "scopes": ["pages_read_user_content"]
  },
  "page_size": 2
}
```

O exemplo usa somente valores fictícios. A tela de conexão usa a RPC `list_channel_connections` da entrega compartilhada. O navegador não deve consultar a tabela nem enviar credenciais reais ao simulador.

O catálogo filtra comércio e Página, deduplica por ID e inclui somente publicações posteriores a `connected_at`, usando `received_at` quando falta `published_at`. O cursor opaco de recebimento e ID preserva microssegundos. Passe `next_cursor` como `since_cursor` até receber uma página vazia. A página vazia preserva o último cursor para a retomada. O POST retorna cinco recomendações ao percorrer as páginas. A amostra `meta-fb-before-activation` foi publicada um microssegundo antes do marco e recebida depois, por isso fica fora da demonstração.

O resultado inclui `mode: simulated`, `origin: synthetic` e `reviews`. Em falhas, `synchronized: false` e `error_code` indicam o problema sem avançar o cursor. Exemplos de `scenario` para testes são `token_expired`, `invalid_token`, `insufficient_scope`, `rate_limited` e `timeout`. A leitura bem-sucedida indica apenas o resultado da página simulada. O estado da conexão e a última sincronização persistida são independentes.

## Limites do simulador (D-010)

O POST é exclusivo da demonstração. O gateway exige JWT. O servidor fixa o comércio `commerce-synthetic-001`, a Página `page-synthetic-001` e o marco `2026-05-10T14:00:00Z`. O corpo aceita somente `connection` com os três campos do exemplo e, opcionalmente, `page_size` (1 a 100) e `since_cursor`. Enviar comércio, Página, data ou cenário no corpo retorna HTTP 400. O adaptador local continua aceitando marcos variáveis para testar o corte.

O marcador fictício `expired` em `connection.access_token` retorna HTTP 401 com `token_expired` para orientar a reconexão. Token ausente ou desconhecido retorna 401 com `invalid_token`. Ambos preservam a possibilidade de retomar do último cursor. O campo simula a credencial do canal e é independente do JWT do gateway.

## Como testar

```bash
deno check supabase/functions/meta-reviews/index.ts
deno test supabase/functions/meta-reviews/index_test.ts
deno lint supabase/functions/meta-reviews
deno check supabase/functions/health/index.ts
git diff --check origin/main...HEAD
```

T-007 e FR-05 verificados localmente em Deno 2.9.9 com dez testes aprovados, lint e checagem de tipos sem erros. Cobertura de corte temporal, isolamento, dados ausentes, conflito de duplicatas, paginação, falhas, retomada, método indevido e JSON inválido.

A função não grava no banco nem consulta a Graph API. A integração com persistência, a prévia hospedada e a revogação real permanecem sem verificação. Antes de usar dados do produto, validar a sessão, o vínculo ativo e a permissão no servidor e obter o marco da conexão persistida sob autorização. Os parâmetros simulados não comprovam identidade.
