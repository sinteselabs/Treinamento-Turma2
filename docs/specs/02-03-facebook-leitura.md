# Leitura de recomendações Meta pelo contrato simulado

**Fase:** 2 · Prova dos canais · **Situação:** não iniciada · **Precisa de:** 01-03 · **Issue:** [#6](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/6)

## O que faz

Leitura de recomendações sintéticas por contrato Meta com IDs estáveis, conforme D-008/D-009.

## O que não faz

A escrita é investigada em 02-04.

## Concluída quando

- [x] Recomendação posterior à ativação do simulador é lida e identificada como sintética.
- [x] Token ou escopo insuficiente aparece como falha.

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

Criados em `supabase/functions/meta-reviews/` o contrato TypeScript normalizado,
o catálogo sintético da Meta, os estados tipados de falha e testes de
normalização, cursor, comércio, lote e deduplicação. O contrato exige
`origin="synthetic"`, não inventa autores, trata dados ausentes de forma
explícita e não mantém token ou credencial em respostas. Falhas de token
inválido, token vencido, escopo insuficiente e timeout permanecem sem
sincronização bem-sucedida. Esta entrega não chama a Graph API nem afirma
publicação ou leitura externa real.

## Como testar

```bash
npx -y deno@2.9.9 check supabase/functions/meta-reviews/index.ts
npx -y deno@2.9.9 test --allow-none supabase/functions/meta-reviews/index_test.ts
npx -y deno@2.9.9 check supabase/functions/health/index.ts
git diff --check origin/main...HEAD
```

Evidência observada nesta entrega:

- `git diff --check origin/main...HEAD` passou.
- Os gates `npx -y deno@2.9.9 check/test` e `npx -y deno@2.9.9 check .../health`
  não puderam ser iniciados porque o ambiente bloqueou o instalador Deno por
  falta de sessão interativa de aprovação.
- Os testes unitários de T-007 foram adicionados em
  `supabase/functions/meta-reviews/index_test.ts`, mas não puderam ser executados
  neste ambiente. Revogação real e conectividade da Meta continuam pendentes.
