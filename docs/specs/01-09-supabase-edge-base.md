# Base de Edge Functions Supabase

**Fase:** 1 · Migração D-010 · **Situação:** concluída · **Precisa de:** D-010 / PR #48 · **Issue:** [#56](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/56)

## O que faz

Cria a função TypeScript `health` no Supabase e checa seus tipos no CI. Ela responde apenas `{"status":"ok"}` para GET; não consulta Auth, banco, fila nem expõe identificadores de ambiente. Outros métodos recebem 405.

## O que não faz

Não substitui a prévia Cloudflare existente nem implementa rotas de produto. A medição de p95/p99 e os fluxos de Auth, banco e filas pertencem à validação posterior de T-031. Funções de usuário e de serviço exigirão autenticação e autorização próprias; esta rota pública não deve ser copiada para dados ou comandos.

## Concluída quando

- [x] `deno check index.ts` passa localmente.
- [x] `deno check index.ts` passa no CI do PR #57.
- [x] GET responde 200 e POST responde 405 no Deno local.
- [x] Revisão por outra pessoa e deploy em prévia isolada comprovados.

## Como testar

Em `supabase/functions/health`, executar `deno check index.ts`. Localmente com Deno 2.9.9, a invocação direta de `fetch` confirmou 200/405; o job CI usa a mesma versão. Para repetir a prova remota na prévia isolada, executar `curl.exe -i https://luopzvbadrgtnpbgtgdu.supabase.co/functions/v1/health` e `curl.exe -i -X POST https://luopzvbadrgtnpbgtgdu.supabase.co/functions/v1/health`. Esperado: GET 200 com `{"status":"ok"}` sem credencial e POST 405 com `Allow: GET`. Conferir os registros em [Logs da função](https://supabase.com/dashboard/project/luopzvbadrgtnpbgtgdu/functions/health/logs). A configuração pública está em `supabase/config.toml` com `verify_jwt = false` somente para `health`.

## Origem e risco

D-010 e T-031. O teste remoto de saúde não comprova disponibilidade prolongada, p95/p99, Auth, RLS hospedada, custos ou rollback; esses itens de T-031 seguem abertos. Outras funções não devem desabilitar validação JWT por analogia com `health`.

## Resultado da entrega

O PR #57 recebeu aprovação de Lucas e foi integrado com check Deno verde. Em 2026-12-16, o projeto Free isolado `mesa10-preview` foi criado na região São Paulo (`sa-east-1`). O código de `supabase/functions/health/index.ts` foi publicado pelo editor do painel Supabase; a verificação JWT legada foi desativada para corresponder a `supabase/config.toml`. O teste do painel retornou POST 405 e GET 200 com `{"status":"ok"}`. A URL pública respondeu `{"status":"ok"}` sem credenciais. Os logs registraram GET 200 e POST 405 em `/functions/v1/health`. Nenhuma migração de dados, configuração de Auth ou transferência de tráfego foi feita nesta tarefa; a prévia Cloudflare segue ativa.
