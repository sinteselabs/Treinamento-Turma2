# 02-01 e 02-03 · Contrato de conexões para 03-03

Acordo de Sofia e Pedro para #4 e #6 sob D-008, D-009 e D-010. A RPC de leitura retorna Google e Facebook ao dono ativo, com modo separado do estado, marco temporal e erros sanitizados. O contrato e a preparação de bancos já populados constam em `docs/data-model.md`. A consulta não ativa canais nem sincroniza avaliações.

Em PostgreSQL 16 local descartável, passaram bootstrap, seis migrações, RLS, onboarding, equipe e `supabase/tests/channel_connections.sql`. Uma tabela com vínculo anterior bloqueou a migração como esperado. Para repetir a suíte em PostgreSQL 17+, execute `powershell -File supabase/tests/run-local.ps1`. O novo passo Deno passou com health nesta branch. A execução pelo PowerShell, o CI remoto, o Supabase hospedado e a tela não foram verificados nesta entrega.

A verificação informativa Blueprint mantém duas pendências anteriores, T-030 sem tarefa vinculada e referências a decisões substituídas no legado e em 04-02.

PR #65 · Em pending e disconnected o histórico é preservado sem código de erro ativo. A RPC mantém a lista fechada na saída para tratar códigos desconhecidos ou nulos sem rejeitar o registro da falha. Quatro suítes SQL passaram no PostgreSQL 16 descartável. Prévia remota não verificada.
