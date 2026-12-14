<!-- blueprint:start -->
## Blueprint

Mesa10 é um site para comércios receberem avaliações novas do Google e Facebook e responderem com automação assistida por IA.

| O quê | Onde |
|---|---|
| Documentos do produto | `docs/` |
| Plano e specs das tarefas | `docs/plan.md`, `docs/specs/` |
| Acompanhamento das tarefas | GitHub Issues (uma por spec, milestone por fase) |
| Estado do projeto | `.blueprint/state.md` |
| Decisões e razões | `docs/decisions.md` |
| Testes a comprovar | `docs/test-plan.md` |
| Áreas do código | `docs/code-roadmap.md` |
| Guias das duas frentes | `docs/playbooks/` |
| Registro das sessões e marcos | `.blueprint/journal/` |

### Comandos planejados

Ainda não há código de aplicação. Confirme estes comandos quando as tarefas indicadas criarem os projetos.

| Para | Comando | Tarefa que cria |
|---|---|---|
| Rodar a API local | `uv run uvicorn app.main:app --reload` em `backend/` | 01-01 |
| Testar a API | `uv run pytest` em `backend/` | 01-01 |
| Rodar o site local | `npm run dev` em `frontend/` | 01-02 |
| Testar, checar tipos, lint e build do site | `npm run test`, `npm run typecheck`, `npm run lint`, `npm run build` em `frontend/` | 01-02 |
| Verificar o Blueprint | `blueprint check` ou `npx --yes blueprintlabs check` | 01-04 no workflow informativo |

### Decisões que orientam as tarefas

As razões e limites estão em `docs/decisions.md`. Uma mudança nelas exige nova decisão registrada.

- D-001 · Exigência histórica de publicação real nos dois canais, substituída por D-008.
- D-008 · Erick autorizou primeira entrega com avaliações sintéticas e respostas simuladas identificadas nos dois canais.
- D-009 · Integração Meta usa adaptador substituível; operação real depende de permissões, rota e prova futura.
- D-002 · Backend em Python/FastAPI; frontend em React/TypeScript.
- D-003 · Hospedagem do piloto na Cloudflare.
- D-004 · Retenção aproximada de três anos; dados de autor ficam no app, e PII é reduzida antes da IA; exclusão local no encerramento.
- D-005 · Piloto nas franquias gratuitas de Pages, Python Workers, D1, Queues e Workers AI; plano pago requer nova decisão.

### Como trabalhar aqui

1. Leia `.blueprint/state.md` no começo da sessão. Use o plano e a spec da tarefa como fonte do escopo.
2. Anuncie o número e o nome da tarefa antes de começar. Siga as dependências de `docs/plan.md`. Uma tarefa só termina quando seus critérios e a conclusão comum do plano forem comprovados.
3. Consulte `docs/code-roadmap.md` e abra somente as áreas pertinentes à tarefa. Atualize o mapa no mesmo commit que criar, mover ou apagar uma área importante.
4. Registre no resultado da spec o que mudou, como testar, o resultado observado e os principais riscos. Teste não executado deve ser descrito como não verificado.
5. A checagem Blueprint de 01-04 é inicialmente informativa; registre falhas sem tratá-las como bloqueio. As checagens da aplicação de 01-03 são obrigatórias quando configuradas.
6. Associe regras implementadas aos identificadores existentes de requisito, decisão ou teste em comentários úteis e nomes dos testes. Não invente identificadores.
7. Entregue mudanças pequenas, com branch própria, revisão por outra pessoa e pipeline verde antes de integrar ou publicar. Divida mudanças maiores que cerca de 400 linhas ou 10 arquivos por entrega.
8. Mantenha contratos entre aplicação, IA e infraestrutura explícitos. Pedro e Sofia respondem pelo backend/frontend do produto; Calderón e Lucas pela IA, processamento e Cloudflare. Use `docs/playbooks/` para repasses.
9. Não grave segredos no repositório. Dados pessoais, permissões, exclusão e publicação externa exigem verificação específica conforme `docs/test-plan.md`.
10. Se uma decisão de stack, hospedagem, dados pessoais ou custo precisar mudar, apresente opções e recomendação à pessoa responsável e registre a decisão antes da implementação. Não contrate plano pago por conta própria.
11. Ao concluir a sessão, atualize a spec, os documentos que o código tornou incorretos e `.blueprint/journal/`. Não declare publicação em canal externo antes de confirmação real.

### Método

Este projeto usa Blueprint. As skills estão em `.agents/skills/` e `.claude/skills/`; os arquivos deste repositório são a fonte do estado e do plano.
<!-- blueprint:end -->
