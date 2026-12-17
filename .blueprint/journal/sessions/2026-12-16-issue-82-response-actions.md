# 2026-12-16 · 03-08 · Funções de resposta

- Issue #82; dependências #49, #9, #5 e #7 fechadas no GitHub.
- Contratos de escrita implementados como RPCs com permissão e versão; publicação sintética por Edge Function com confirmação persistida.
- PostgreSQL local descartável: migrações e testes de isolamento, permissões, conflito e estados passaram.
- Revisão de 2026-12-16: migração renomeada para depois das migrações integradas; `finish_response_publish` depende do `GRANT` para `service_role`, sem claim legado. Reserva humana vencida passa a resultado incerto e pode ser consultada por ação `reconcile` sem republicação. Erro 5xx e timeout permanecem incertos.
- Deno: checagem de tipos e 22 testes de classificação e reconciliação passaram localmente. PR #93 integrado durante a correção; PR #94 rebaseado sobre `main` com o ajuste complementar. CI de aplicação e Blueprint do #94 passou; HTTP em prévia e revisão cruzada ainda pendentes.
- Edição ou exclusão de resposta publicada não tem capacidade comprovada nos canais; a RPC devolve operação indisponível.
