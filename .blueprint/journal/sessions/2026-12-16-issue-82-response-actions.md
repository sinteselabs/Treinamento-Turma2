# 2026-12-16 · 03-08 · Funções de resposta

- Issue #82; dependências #49, #9, #5 e #7 fechadas no GitHub.
- Contratos de escrita implementados como RPCs com permissão e versão; publicação sintética por Edge Function com confirmação persistida.
- PostgreSQL local descartável: migrações e testes de isolamento, permissões, conflito e estados passaram.
- Deno: checagem de tipos e testes dos adaptadores passaram. HTTP em prévia, CI e revisão cruzada ainda pendentes.
- Edição ou exclusão de resposta publicada não tem capacidade comprovada nos canais; a RPC devolve operação indisponível.
