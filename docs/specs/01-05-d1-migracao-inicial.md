# Migração inicial do D1

**Fase:** 1 · Base · **Situação:** em revisão · **Precisa de:** nenhuma tarefa de aplicação · **Issue:** [#22](https://github.com/sinteselabs/Treinamento-Turma2/issues/22)

## O que faz

Cria `backend/migrations/0001_init.sql` com o esquema inicial D1 baseado nas entidades e regras de `docs/data-model.md`.

## O que não faz

Não cria endpoints, adaptadores, lógica de negócio ou implantação. Não transforma campos ainda indefinidos do modelo em decisões silenciosas.

## Concluída quando

- [x] A migração aplica em banco SQLite/D1 local vazio e cria estritamente as 7 entidades de `docs/data-model.md` — comércios (`commerces`), integrantes (`members`), permissões (`member_permissions`), conexões (`channel_connections`), avaliações (`reviews`), respostas (`responses`) e configuração de automação (`automation_configs`) — conforme o modelo aprovado e D-006 (verificado em SQLite descartável em memória; aplicação via `wrangler d1 migrations apply --local` aguarda `backend/wrangler.jsonc` da tarefa paralela 01-06).
- [x] Chaves, índices e restrições preservam vínculos por comércio e evitam duplicatas externas conforme contrato documentado.
- [x] Campos e políticas ainda abertos, inclusive credenciais, retenção e exclusão, ficam explicitados sem segredos ou decisões implícitas.
- [x] Aplicação da migração e recuperação de falha são reproduzíveis em banco descartável.

## Testes

- Aplicar em D1 local descartável; verificar esquema, restrições entre comércios e reexecução conforme a estratégia de migração escolhida.
- **Linha do plano de testes:** T-025

## Como será construída

- **Abordagem e interface:** Traduzir `docs/data-model.md` em SQL versionado, mantendo identificadores estáveis em inglês (`snake_case`, D-006) para a aplicação posterior.
- **Risco:** Decisões de retenção e formato de credenciais ainda abertas exigem revisão antes de implantação real.

## Onde no código

`backend/migrations/0001_init.sql` (arquivo exclusivo desta tarefa).

## Origem

D-003, D-004, D-005, D-006, `docs/data-model.md` e discussão da issue #3.

## Resultado da entrega

- **Mudanças realizadas:**
  - Criado `backend/migrations/0001_init.sql` (migração inicial versionada compatível com Cloudflare D1 / SQLite) contendo estritamente as 7 entidades de `docs/data-model.md` e 11 índices explícitos, com todos os identificadores e valores de `status`/enums padronizados em inglês (`snake_case`, D-006), mantendo interface e documentação em `pt-BR`:
    1. `commerces` — identificação e ciclo de vida do comércio (`active`, `closure_requested`, `closed`).
    2. `members` — contas de dono (`owner`), gerente (`manager`) e funcionário (`staff`) com isolamento por `commerce_id`, chave composta `UNIQUE (commerce_id, id)` e unicidade por `(commerce_id, email COLLATE NOCASE)` (sem campos fora do escopo v1 como número de carteirinha, estoque ou jornada).
    3. `member_permissions` — seis permissões independentes (`can_view_reviews`, `can_write_responses`, `can_publish_responses`, `can_edit_responses`, `can_delete_responses`, `can_configure_automation`) com padrão conservador `0` e FKs compostas por comércio (`(commerce_id, member_id)` e `(commerce_id, granted_by_member_id)`).
    4. `channel_connections` — conexões `google` e `facebook` (até duas por comércio), marco `connected_at` para coletar apenas avaliações novas, estado de sincronização (F-01, T-007) e unicidade de conta externa ativa entre comércios.
    5. `reviews` — avaliações com chave externa única por `(commerce_id, channel, external_review_id)`, FK composta `(commerce_id, channel_connection_id, channel)`, campos opcionais de nota (`rating` 1..5) e recomendação (`recommendation_type`: `positive` / `negative`), `author_name`/`author_external_id` mantidos localmente (nunca enviados à IA, D-004) e índices para paginação (Q-04), recorrência de autor e expiração futura.
    6. `responses` — respostas com FK composta `(commerce_id, review_id, channel)`, controle otimista via `version` (F-05, T-011), máquina de estados de `docs/architecture.md` UC-03 + exclusão lógica padronizada em inglês conforme D-006 (`pending`, `generating`, `validating`, `ready`, `publishing`, `published`, `temporary_failure`, `blocked`, `uncertain_result`, `deleted`), trava contra texto vazio, exigência de `published_at` quando `status = 'published'` (D-001) e `deleted_at` quando `status = 'deleted'`, além de índices únicos parciais impedindo publicação concorrente/duplicada por `(commerce_id, review_id)` e duplicidade de `(commerce_id, channel, external_reply_id)`.
    7. `automation_configs` — configuração única por comércio, desligada por padrão (`enabled = 0`), com `selection_criteria_json` validado por `json_valid` e versionado (`config_version`).
- **Tabelas operacionais pendentes para migrações incrementais (`0002+`):**
  - Mantidas fora de `0001_init.sql` para preservar fidelidade estrita às 7 entidades de `docs/data-model.md`, entrando em migrações incrementais quando seus contratos forem implementados:
    - `sessions` → tarefa `03-01` (autenticação, sessões no servidor e expiração/rotação);
    - `member_invites` → tarefa `03-02` (convites de gerentes/funcionários e gestão de equipe);
    - `automation_tasks` → tarefa `04-02` (tarefas duráveis em D1 para resistir à retenção de 24 h do Cloudflare Queues Free e reconciliação via Cron Trigger);
    - Trilha de auditoria dedicada (`03-02`, `04-03`) e medição detalhada de uso/Neurons (`01-03`, `04-01`, D-005).
  - As chaves compostas `UNIQUE (commerce_id, id)` já presentes em `members`, `reviews` e `responses` preparam o vínculo isolado por comércio para essas migrações futuras.
- **Estratégia de migração e recuperação:**
  - Migrações forward-only versionadas (`0001_init.sql`, `0002_...`). Em D1, o histórico é controlado por `d1_migrations` via `wrangler d1 migrations apply`. Todo DDL usa `IF NOT EXISTS` para reexecução idempotente sem perda de dados em ambientes descartáveis/recuperação.
  - Nenhum `PRAGMA` é embutido no arquivo de migração (compatibilidade com execução transacional do D1); testes locais em SQLite puro habilitam `PRAGMA foreign_keys = ON`.
  - Adotado `ON DELETE RESTRICT` nas FKs em vez de `ON DELETE CASCADE` para não decidir silenciosamente efeitos de exclusão antes de 04-03.
- **Decisões em aberto preservadas explicitamente nos comentários SQL (sem decisão silenciosa nem segredos):**
  - Formato final de `credential_ref`, cifragem, rotação e gestão de segredos OAuth (01-03 / 02-01 / 02-03).
  - Marco inicial da retenção aproximada de 3 anos (`retention_expires_at` permanece `NULL`), prazo exato por categoria, base legal, papéis de controlador/operador, prazo operacional de encerramento de conta e exclusão em backups/logs (D-004 / 04-03).
  - Efeito da exclusão de comércio, remoção de integrante, desconexão de canal e exclusão local sobre respostas já publicadas nos canais externos (D-004 / 03-05 / 04-03).
  - Confirmação com Erick sobre permissões iniciais de gerente/funcionário (`DEFAULT 0` conservador em `member_permissions`), critérios concretos de seleção e lista de tons em `automation_configs` (03-06), e parâmetros de automação/IA (04-01 / 04-02).
  - Viabilidade de publicação/edição/exclusão em recomendações do Facebook (D-001 / 02-04).
- **Riscos e pontos não verificados nesta entrega:**
  - Execução via `wrangler d1 migrations apply --local` e na prévia remota da Cloudflare **não foi verificada** nesta branch porque `backend/wrangler.jsonc` é escopo da tarefa paralela `01-06` e a integração de prévia pertence à `01-03`.
  - Atualização de `docs/code-roadmap.md` (mover `backend/migrations/0001_init.sql` de Planejado para Áreas existentes) ficou fora do escopo desta branch paralela e deve ser aplicada na integração.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
