# 2026-12-16 · 03-08 · Funções de resposta

- Issue #82; dependências #49, #9, #5 e #7 fechadas no GitHub.
- Contratos de escrita implementados como RPCs com permissão e versão; publicação sintética por Edge Function com confirmação persistida.
- PostgreSQL local descartável: migrações e testes de isolamento, permissões, conflito e estados passaram.
- Deno: checagem de tipos e 18 testes passaram, incluindo HTTP com RPCs falsas e recusa sem JWT. CI da aplicação e Blueprint passaram nos PRs draft #93 e #94; prévia Supabase foi pulada. HTTP em prévia e revisão cruzada ainda pendentes.
- Edição ou exclusão de resposta publicada não tem capacidade comprovada nos canais; a RPC devolve operação indisponível.
