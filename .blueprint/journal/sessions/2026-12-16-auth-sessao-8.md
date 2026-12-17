# 03-01 · Sessões Supabase e isolamento (#8)

Retomamos a expiração sem evento e os testes por ID de duas contas. Corrigimos a concorrência entre renovação e logout e a recuperação que podia reabrir. Plano, spec e T-019 seguem D-010 e 01-08.

Na revisão do PR #75, “Voltar para entrar” em “Definir nova senha” passou a encerrar apenas a sessão local. Se a saída falhar, a recuperação continua restrita e permite tentar de novo. Após a saída, uma renovação atrasada não restaura a sessão. Os testes simulam renovação durante e após o cancelamento, erro e rejeição de signOut. A leitura atrasada usa `new Promise` compatível com Node 20.

Em `frontend/` com Node 22.23.1, passaram `npm ci --offline` (190 pacotes), `npm run test` (42 testes em quatro arquivos), `npm run typecheck`, `npm run lint` e `npm run build` (66 módulos). Na raiz, `deno test supabase/functions` passou com 50 testes e `git diff --check origin/main...HEAD` não apontou problemas. O `blueprint check` informativo apontou referências a decisões substituídas e caminhos ausentes no mapa (`/ai/v1/chat/completions` e `replies.ts`). Node 20 e cancelamento no navegador seguem sem verificação.

O gestor confirmou migrações, rls.sql, onboarding, team_permissions e channel_connections no PostgreSQL 17 descartável. Não repetimos SQL. Relógio e Auth simulados não comprovam o fluxo hospedado. A #62 cobre saúde. Falta executar o roteiro de duas contas da spec na prévia, inclusive expiração e troca de conta.
