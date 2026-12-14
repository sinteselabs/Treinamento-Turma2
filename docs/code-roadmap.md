# Mapa do código

> **Em resumo:** D-010 inicia o alvo Supabase em `supabase/`; `backend/` e `tests/` preservam a prévia Cloudflare até a transição. O site permanece em `frontend/`.

## Como usar

Encontre a área citada na spec, leia apenas seus caminhos e os documentos necessários ao contrato. Execute os testes da área durante o trabalho e a suíte completa antes da entrega. Ao criar uma pasta, mova sua linha da seção Planejado para Áreas e registre o comando real de teste.

## Áreas existentes

| Área | Caminho | Conteúdo | Ler quando |
|---|---|---|---|
| Plano e specs | `docs/plan.md`, `docs/specs/` | Sequência, dependências e critérios por tarefa | Iniciar ou encerrar uma tarefa |
| Roteiro da prévia Supabase | `docs/playbooks/supabase-preview.md` | Configuração de projeto isolado, Auth, migrações, frontend, função e verificação | Preparar ou validar a prévia D-010. |
| Arquitetura e dados | `docs/architecture.md`, `docs/data-model.md`, `docs/data-classification.md` | Contratos, dados e limites de privacidade | Alterar API, persistência ou IA |
| Testes planejados | `docs/test-plan.md` | Evidências exigidas para cada requisito de qualidade e falha | Implementar ou validar comportamento |
| Esquema PostgreSQL e RLS | `supabase/migrations/` | Sete entidades portadas de D1, políticas de leitura e função de cadastro atômico do comércio; nenhuma escrita direta nas tabelas pelo navegador | Alterar persistência ou autorização. Validar com `supabase/tests/run-local.ps1`. |
| Supabase Edge Functions | `supabase/functions/`, `supabase/config.toml` | Função pública de saúde em TypeScript; funções futuras exigirão autenticação e autorização próprias | Alterar API ou configuração Supabase. Validar com Deno e CI; deploy remoto fica para prévia isolada. |
| Testes PostgreSQL | `supabase/tests/` | Inicialização local descartável e testes de dois comércios, permissões, revogação e cadastro inicial | Alterar migrações ou RLS. Requer PostgreSQL 18 CLI no PATH. |
| Referência visual | `docs/design-system/`, `docs/design.md` | Design system e direção da interface | Criar componentes e telas |
| API HTTP | `backend/app/main.py` | FastAPI, rota de saúde, OpenAPI e entrypoint Python Worker (`Default`) | Alterar o app ou o contrato HTTP. Teste com `uv run --locked pytest` em `backend/`. |
| Adaptadores Cloudflare | `backend/app/adapters/cloudflare.py` | Smoke checks de D1, produtor/consumidor de Queue e handler de Cron | Alterar integração com bindings Cloudflare. Teste com `uv run --locked pytest` em `backend/`. |
| Testes da API e adaptadores | `tests/test_api_base.py`, `tests/test_worker_adapters.py` | Saúde, OpenAPI, rota inexistente, D1 (`0001_init.sql`), Queue e Cron | Alterar a base HTTP ou adaptadores Cloudflare |
| Site web | `frontend/` | React/TypeScript, Vite, tela inicial em pt-BR e tokens do design system | Alterar a interface. Teste com `npm run test` em `frontend/`. |
| Cliente Auth web e onboarding | `frontend/src/supabase.ts`, `frontend/src/AuthPanel.tsx`, `frontend/src/CommercePanel.tsx`, `frontend/.env.example` | Cliente com chave publicável, login/cadastro/Google/recuperação, lista de comércios sob RLS e cadastro inicial por RPC | Alterar autenticação ou onboarding. Validar `typecheck`, `lint`, `test` e `build` em `frontend/`. |
| CI da aplicação | `.github/workflows/ci.yml` | Backend legado, frontend e PostgreSQL/RLS descartável em PR | Alterar comandos ou passos de CI em PR |
| Deploy de prévia | `.github/workflows/deploy-preview.yml`, `frontend/wrangler.jsonc` | Publicação automática/manual da prévia Cloudflare Free (Pages/Static Assets + Worker `--env preview`) | Alterar deploy ou bindings de prévia |
| Configuração Cloudflare | `backend/wrangler.jsonc`, `backend/.env.example` | Bindings e observabilidade; arquivos locais de segredos são ignorados por `.gitignore` | 01-06 ou 01-07. Validar com `wrangler deploy --dry-run` em `backend/`. |
| Domínio de avaliações | `backend/app/domain/review_contract.py` | Contrato normalizado, origem, autor opcional, comércio e cursor para avaliações | Alterar contratos de leitura ou dados de autor; testar com `python3 -m pytest ../tests/test_synthetic_reviews.py` em `backend/` |
| Adaptador sintético | `backend/app/adapters/synthetic_reviews.py` | Catálogo determinístico Google/Facebook, filtro de comércio/cursor e deduplicação | Alterar mocks ou substituição de adapters; testar com `python3 -m pytest ../tests/test_synthetic_reviews.py` em `backend/` |

## Pontos de entrada

`AGENTS.md` orienta o trabalho; `.blueprint/state.md` indica o estado atual. A API local inicia em `backend/app/main.py`; o site local inicia em `frontend/index.html`.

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
| Migrações | `backend/migrations/0001_init.sql` | Esquema inicial versionado do D1 | 01-05 · Migração inicial D1 |
| CI documental | `.github/workflows/blueprint-check.yml` | Checagem Blueprint inicialmente informativa | 01-04 · CI documental |
<!-- /blueprint:planned -->
