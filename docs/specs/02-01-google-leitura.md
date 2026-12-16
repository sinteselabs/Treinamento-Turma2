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

- **Abordagem e interface:** Adaptador isolado e marco da conexão persistido; oferece fetch_new_reviews.
- **Risco:** Perfil sem verificação/permissão impede prova externa; registrar limite sem declarar sincronização real.

## Onde no código

backend/app/adapters/, backend/app/domain/, tests/ (áreas planejadas).

## Origem

FR-05, UC-02, D-008.

## Resultado da entrega

Criada uma Edge Function Supabase TypeScript atrás de `fetch_new_reviews`, com
catálogo sintético Google, normalização, IDs externos estáveis, origem sintética
explícita, corte temporal, cursor, paginação e deduplicação. Token inválido,
escopo insuficiente e timeout são falhas tipadas e a rota HTTP não recebe nem
exibe credenciais. Esta entrega não integra ou publica em conta externa real.

T-007 tem cobertura local definida para normalização, deduplicação, cursor,
corte temporal e os cenários de token inválido, escopo insuficiente e timeout;
o código não faz chamadas de rede nem cria registros externos. Limites: não
houve deploy, troca de token real ou validação de autorização do Google.

## Como testar

```bash
npx -y deno@2.9.9 check supabase/functions/google-reviews/index.ts
npx -y deno@2.9.9 test --allow-none supabase/functions/google-reviews/index_test.ts
git diff --check origin/main...HEAD
```

Resultado observado: `git diff --check origin/main...HEAD` passou. Os gates Deno
não puderam ser iniciados neste ambiente porque o executor bloqueou `npx` e
downloads externos sem sessão interativa; não há resultado local de testes
Deno nesta validação. A integração externa real não foi verificada.
