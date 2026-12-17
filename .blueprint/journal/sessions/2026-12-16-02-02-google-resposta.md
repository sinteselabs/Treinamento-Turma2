# Sessão 2026-12-16 · 02-02 resposta simulada Google

- **Branch:** `feat/02-02-google-resposta` · **Issue:** #5
- **Resultado:** `publish_reply`/`get_reply` no simulador Google em TypeScript, uma resposta por avaliação como o `PUT .../reply` oficial.

## Feito

- `supabase/functions/google-reviews/replies.ts` e 6 testes (T-001, T-009).
- Conferida a documentação oficial do Business Profile (upsert, 4096 bytes, `business.manage`, `deleteReply`, moderação).
- Spec, T-009 e mapa do código atualizados.

## Pendente

- Moderação real (`reviewReplyState`) e local verificado não simulados.
- Edição e exclusão na 03-05; estado em `responses` na 03-05/04-02.
