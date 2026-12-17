# 2026-12-17 · Demo de avaliações para toda conta

- **Problema:** a prévia tinha conexões simuladas, mas a coleta ainda não gravava avaliações para elas; contas sem comércio nem alcançavam a tela.
- **Mudança:** catálogo fictício local, marcado como demonstração, visível após login sem configurar comércio. Em comércio com consulta vazia e sem filtros, a mesma demonstração aparece abaixo do estado de sincronização e da barra de filtros/atualização, permitindo recarregar quando chegarem avaliações persistidas. `docs/code-roadmap.md` atualizado com `DemoReviews.tsx`. A consulta e as permissões de dados do comércio não foram ampliadas.
- **Limite:** a demonstração não gera registros, respostas nem publicação. A coleta automática de avaliações sintéticas do comércio permanece na tarefa 04-02.
- **Verificação:** `npm run test` (9 arquivos, 74 testes), `npm run typecheck`, `npm run lint` e `npm run build` passaram. Prévia hospedada depende de merge/deploy e não foi verificada nesta branch.
