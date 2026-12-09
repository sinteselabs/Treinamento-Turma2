# Mapa do código

> **Em resumo:** a arquitetura organiza `frontend/` para o site, `backend/` para a API e processamento, e `tests/` para verificações. Cada área passa de planejada a existente na tarefa que a cria.

## Como usar

Encontre a área citada na spec, leia apenas seus caminhos e os documentos necessários ao contrato. Execute os testes da área durante o trabalho e a suíte completa antes da entrega. Ao criar uma pasta, mova sua linha da seção Planejado para Áreas e registre o comando real de teste.

## Áreas existentes

| Área | Caminho | Conteúdo | Ler quando |
|---|---|---|---|
| Plano e specs | `docs/plan.md`, `docs/specs/` | Sequência, dependências e critérios por tarefa | Iniciar ou encerrar uma tarefa |
| Arquitetura e dados | `docs/architecture.md`, `docs/data-model.md`, `docs/data-classification.md` | Contratos, dados e limites de privacidade | Alterar API, persistência ou IA |
| Testes planejados | `docs/test-plan.md` | Evidências exigidas para cada requisito de qualidade e falha | Implementar ou validar comportamento |
| Referência visual | `docs/design-system/`, `docs/design.md` | Design system e direção da interface | Criar componentes e telas |
| API HTTP | `backend/app/main.py` | FastAPI, rota de saúde, OpenAPI e entrypoint Python Worker (`Default`) | Alterar o app ou o contrato HTTP. Teste com `uv run --locked pytest` em `backend/`. |
| Adaptadores Cloudflare | `backend/app/adapters/cloudflare.py` | Smoke checks de D1, produtor/consumidor de Queue e handler de Cron | Alterar integração com bindings Cloudflare. Teste com `uv run --locked pytest` em `backend/`. |
| Contas e sessões | `backend/app/api/identity.py`, `backend/app/domain/identity.py`, `backend/app/adapters/d1_identity.py` | Cadastro, login/logout, sessão em cookie, `require_actor` e consultas escopadas por comércio (03-01, D-008) | Criar rota com dado de comércio (use `require_actor`) ou alterar autenticação. Teste com `uv run --locked pytest` em `backend/`. |
| Migrações D1 | `backend/migrations/` | `0001_init.sql` (esquema inicial) e `0002_sessions.sql` (sessões e e-mail único); migrações só para frente | Alterar o esquema: crie um arquivo novo, nunca edite um já aplicado |
| Testes de identidade | `tests/test_identity_sessions.py` | Senha, sessão, expiração e acesso cruzado em toda rota (T-019) | Criar ou alterar rotas |
| Testes da API e adaptadores | `tests/test_api_base.py`, `tests/test_worker_adapters.py` | Saúde, OpenAPI, rota inexistente, D1 (`0001_init.sql`), Queue e Cron | Alterar a base HTTP ou adaptadores Cloudflare |
| Site web | `frontend/` | React/TypeScript, Vite, tela inicial em pt-BR e tokens do design system | Alterar a interface. Teste com `npm run test` em `frontend/`. |
| CI da aplicação | `.github/workflows/ci.yml` | Checagens obrigatórias de backend (`uv lock`, `pytest`) e frontend (`test`, `typecheck`, `lint`, `build`) | Alterar comandos ou passos de CI em PR |
| Deploy de prévia | `.github/workflows/deploy-preview.yml`, `frontend/wrangler.jsonc` | Publicação automática/manual da prévia Cloudflare Free (Pages/Static Assets + Worker `--env preview`) | Alterar deploy ou bindings de prévia |
| Configuração Cloudflare | `backend/wrangler.jsonc`, `backend/.env.example` | Bindings e observabilidade; arquivos locais de segredos são ignorados por `.gitignore` | 01-06 ou 01-07. Validar com `wrangler deploy --dry-run` em `backend/`. |

## Pontos de entrada

`AGENTS.md` orienta o trabalho; `.blueprint/state.md` indica o estado atual. A API local inicia em `backend/app/main.py`; o site local inicia em `frontend/index.html`.

## Código compartilhado

`backend/app/api/` recebe HTTP e obtém o ator com `require_actor`; `backend/app/domain/` guarda regras puras; `backend/app/adapters/` fala com D1 e bindings, sempre recebendo `commerce_id` da sessão. Rotas novas com dado de comércio entram automaticamente nos testes de T-019. Consulte `docs/architecture.md` antes de alterá-los.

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
| Regras de domínio (demais) | `backend/app/domain/` | Permissões, avaliações, respostas, automação e IA (identidade já existe) | 03-02 em diante |
| CI documental | `.github/workflows/blueprint-check.yml` | Checagem Blueprint inicialmente informativa | 01-04 · CI documental |
<!-- /blueprint:planned -->
