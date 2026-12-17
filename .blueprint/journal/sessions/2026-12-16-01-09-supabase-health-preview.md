# Sessão 2026-12-16 · 01-09 / issue #56

- **Branch documental:** `codex/56-supabase-preview-proof`
- **Resultado:** função `health` publicada e testada na prévia Supabase isolada.

## Feito

- Confirmado que o PR #57 foi integrado com aprovação de Lucas e check Deno verde.
- Criado projeto Free `mesa10-preview` na organização `pedro`, região São Paulo (`sa-east-1`), ref `luopzvbadrgtnpbgtgdu`.
- Publicado o código versionado de `supabase/functions/health/index.ts` pelo editor Supabase. Ajustada a verificação JWT legada para desligada, conforme `supabase/config.toml`; nenhuma chave ou senha foi registrada no repositório.
- Teste remoto no painel: POST 405; GET 200 com `{"status":"ok"}`. Acesso direto sem credencial à URL pública retornou `{"status":"ok"}`. Logs da função registraram GET 200 e POST 405 em 2026-12-16.

## Limites

- A CLI local não estava autenticada; este deploy usou o editor do painel. Migrações PostgreSQL, Auth, frontend, p95/p99, SMTP, cotas, pausa, rollback e fluxo de produto continuam pendentes no roteiro de prévia e em T-031.
- A prévia Cloudflare permanece ativa; nenhum dado ou tráfego foi transferido.
