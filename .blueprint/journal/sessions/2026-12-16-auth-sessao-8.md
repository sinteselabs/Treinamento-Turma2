# 03-01 · Sessões Supabase e isolamento (#8)

Retomamos a expiração sem evento e os testes por ID de duas contas. Corrigimos a concorrência entre renovação e logout e a recuperação que podia reabrir. Plano, spec e T-019 seguem D-010 e 01-08.

Em frontend/, passaram npm ci --offline (190 pacotes), npm run test (28 testes), npm run typecheck, npm run lint e npm run build (64 módulos). Na raiz passaram deno test supabase/functions (26 testes) e git diff --check origin/main...HEAD. O blueprint check informativo apontou T-030 sem tarefa e referências a decisões substituídas no legado e em 04-02.

O gestor confirmou migrações, rls.sql, onboarding, team_permissions e channel_connections no PostgreSQL 17 descartável. Não repetimos SQL. Relógio e Auth simulados não comprovam o fluxo hospedado. A #62 cobre saúde. Falta executar o roteiro de duas contas da spec na prévia, inclusive expiração e troca de conta.
