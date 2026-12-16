# Base de Edge Functions Supabase

**Fase:** 1 · Migração D-010 · **Situação:** em revisão · **Precisa de:** D-010 / PR #48 · **Issue:** [#56](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/56)

## O que faz

Cria a função TypeScript `health` no Supabase e checa seus tipos no CI. Ela responde apenas `{"status":"ok"}` para GET; não consulta Auth, banco, fila nem expõe identificadores de ambiente. Outros métodos recebem 405.

## O que não faz

Não substitui a prévia Cloudflare existente nem implementa rotas de produto. O deploy no Supabase e a medição de p95/p99 dependem do projeto de prévia, ainda inexistente. Funções de usuário e de serviço exigirão autenticação e autorização próprias; esta rota pública não deve ser copiada para dados ou comandos.

## Concluída quando

- [x] `deno check index.ts` passa localmente.
- [x] `deno check index.ts` passa no CI do PR #57.
- [x] GET responde 200 e POST responde 405 no Deno local.
- [ ] Revisão por outra pessoa e deploy em prévia isolada comprovados.

## Como testar

Em `supabase/functions/health`, executar `deno check index.ts`. Localmente com Deno 2.9.9, a invocação direta de `fetch` confirmou 200/405; o job CI usa a mesma versão. Quando houver projeto de prévia, publicar com CLI Supabase e chamar a URL da função sem credencial, conferindo resposta e logs. A configuração pública está em `supabase/config.toml` com `verify_jwt = false` somente para `health`.

## Origem e risco

D-010 e T-031. A resposta local não prova deploy, disponibilidade ou consumo remoto. Outras funções não devem desabilitar validação JWT por analogia com `health`.

## Resultado da entrega

Base criada e verificada localmente e no CI do PR #57; prévia remota e revisão seguem pendentes.
