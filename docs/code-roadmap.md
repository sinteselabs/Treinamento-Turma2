# Mapa do código

> **Em resumo:** ainda não existe código da aplicação. A arquitetura prevê `frontend/` para o site, `backend/` para a API e processamento, e `tests/` para verificações. Cada área passa de planejada a existente na tarefa que a cria.

## Como usar

Encontre a área citada na spec, leia apenas seus caminhos e os documentos necessários ao contrato. Execute os testes da área durante o trabalho e a suíte completa antes da entrega. Ao criar uma pasta, mova sua linha da seção Planejado para Áreas e registre o comando real de teste.

## Áreas existentes

| Área | Caminho | Conteúdo | Ler quando |
|---|---|---|---|
| Plano e specs | `docs/plan.md`, `docs/specs/` | Sequência, dependências e critérios por tarefa | Iniciar ou encerrar uma tarefa |
| Arquitetura e dados | `docs/architecture.md`, `docs/data-model.md`, `docs/data-classification.md` | Contratos, dados e limites de privacidade | Alterar API, persistência ou IA |
| Testes planejados | `docs/test-plan.md` | Evidências exigidas para cada requisito de qualidade e falha | Implementar ou validar comportamento |
| Referência visual | `docs/design-system/`, `docs/design.md` | Design system e direção da interface | Criar componentes e telas |

Nenhuma área de código existe ainda; os comandos de teste por área entram aqui quando forem criados.

## Pontos de entrada

`AGENTS.md` orienta o trabalho; `.blueprint/state.md` indica o estado atual. O servidor e o site serão criados nas tarefas 01-01 e 01-02.

## Código compartilhado

Os contratos entre `backend/app/api/`, `backend/app/domain/` e `backend/app/adapters/` serão definidos nas tarefas que os criarem. Consulte `docs/architecture.md` antes de alterá-los.

## Como o código será escrito

- **Stack:** Python/FastAPI e React/TypeScript, por D-002; configuração concreta nas tarefas 01-01 e 01-02.
- **Formato, lint e testes:** ferramentas e comandos previstos em `docs/plan.md`; 01-04 cria CI documental informativo e 01-03 configura as checagens obrigatórias da aplicação após 01-01 e 01-02.
- **Erros:** preservar o estado real de publicação e expor falhas recuperáveis, conforme `docs/architecture.md`.
- **Migrações:** a migração inicial versionada pertence a 01-05; 01-03 integra e verifica sua aplicação na prévia. Não há ferramenta de migração configurada ainda.
- **Branches e revisão:** branch por mudança, revisão cruzada e testes verdes antes da integração, conforme `docs/plan.md`; não há padrão de nome de commit fixado.

## Não ler por padrão

Quando existirem, ignore diretórios de dependências, artefatos de build, caches, dumps e segredos. Abra arquivos gerados apenas se a tarefa exigir.

## Manutenção

Um commit que cria, move, renomeia ou exclui uma área importante atualiza este mapa. Caminhos em Áreas existentes devem existir; caminhos ainda futuros ficam apenas entre as marcas abaixo.

<!-- blueprint:planned -->
## Planejado

| Área | Caminho | O que haverá ali | Tarefa |
|---|---|---|---|
| API HTTP | `backend/app/api/` | Rotas FastAPI e contratos HTTP | 01-01 · Base local da API FastAPI |
| Regras de domínio | `backend/app/domain/` | Contas, permissões, avaliações, respostas, automação e IA | 01-01 · Base local da API FastAPI |
| Site web | `frontend/` | React/TypeScript, design system e telas | 01-02 · Base do site |
| Adaptadores externos | `backend/app/adapters/` | D1, filas, Workers AI, Google e Meta | 01-03 · Prévia Pages/Worker e integração |
| Migrações | `backend/migrations/0001_init.sql` | Esquema inicial versionado do D1 | 01-05 · Migração inicial D1 |
| Testes integrados | `tests/` | Contratos, integrações e jornadas entre módulos | 01-01 · Base local da API FastAPI |
| Configuração Cloudflare | `backend/wrangler.jsonc`, `backend/.env.example` | Bindings D1, Queues, Cron, Workers AI e exemplo sem segredos | 01-06 · Configuração declarativa |
| CI documental | `.github/workflows/blueprint-check.yml` | Checagem Blueprint inicialmente informativa | 01-04 · CI documental |
| CI e deploy da aplicação | `.github/workflows/` | Testes, tipos, lint, build e publicação após integração | 01-03 · Prévia Pages/Worker |
<!-- /blueprint:planned -->
