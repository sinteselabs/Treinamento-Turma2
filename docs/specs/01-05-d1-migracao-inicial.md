# Migração inicial do D1

**Fase:** 1 · Base · **Situação:** concluída · **Precisa de:** nenhuma tarefa de aplicação · **Issue:** [#22](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/22)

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

Verificação executada em banco SQLite descartável em memória com Node.js v26.13.1 (`node:sqlite`, `DatabaseSync(':memory:')`) e `PRAGMA foreign_keys = ON` (T-025), cobrindo rollback de transação com falha, criação estrita das 7 tabelas de `docs/data-model.md` e 11 índices explícitos, carga válida em dois comércios distintos (`c1` e `c2`) com valores em inglês (D-006), padrão `0` nas 6 permissões, default `'pending'` em `responses.status` e `0` em `automation_configs.enabled`, reexecução idempotente e 21 checagens negativas de isolamento entre comércios, consistência de canal, duplicidade externa, rejeição de status em português (D-006), restrições `CHECK` e `ON DELETE RESTRICT`.

**Comando executado (PowerShell 5.1, na raiz do repositório):**

```powershell
@'
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');

const sql = fs.readFileSync('backend/migrations/0001_init.sql', 'utf8');
const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys = ON;');
assert.equal(db.prepare('PRAGMA foreign_keys;').get().foreign_keys, 1);

// 1. Recuperação de falha em transação descartável (rollback deixa banco limpo)
db.exec('BEGIN;');
try {
  db.exec(sql);
  db.exec('SELECT * FROM nonexistent_table_to_simulate_failure;');
  db.exec('COMMIT;');
} catch {
  db.exec('ROLLBACK;');
}
assert.equal(
  db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get().n,
  0
);

// 2. Aplicação limpa da migração (estritamente as 7 entidades de docs/data-model.md)
db.exec(sql);
const expectedTables = [
  'automation_configs',
  'channel_connections',
  'commerces',
  'member_permissions',
  'members',
  'responses',
  'reviews',
];
const actualTables = db
  .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
  .all()
  .map((r) => r.name);
assert.deepEqual(actualTables, expectedTables);

const actualIndexes = db
  .prepare("SELECT name FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_autoindex_%' ORDER BY name")
  .all()
  .map((r) => r.name);
assert.equal(actualIndexes.length, 11);

// 3. Carga válida em dois comércios distintos (c1 e c2) com valores em inglês (D-006)
db.exec(`
  INSERT INTO commerces (id, name) VALUES ('c1', 'Café Um'), ('c2', 'Padaria Dois');
  INSERT INTO members (id, commerce_id, name, email, role) VALUES
    ('m1', 'c1', 'Dono Um', 'dono1@mesa10.test', 'owner'),
    ('m2', 'c1', 'Gerente Um', 'gerente1@mesa10.test', 'manager'),
    ('m3', 'c2', 'Dono Dois', 'dono2@mesa10.test', 'owner');
  INSERT INTO member_permissions (member_id, commerce_id, granted_by_member_id) VALUES
    ('m1', 'c1', NULL),
    ('m2', 'c1', 'm1');
  INSERT INTO channel_connections (id, commerce_id, channel, external_account_id, status, connected_at) VALUES
    ('cc1_g', 'c1', 'google', 'g_acc_1', 'connected', '2026-12-01T00:00:00Z'),
    ('cc1_f', 'c1', 'facebook', 'fb_page_1', 'connected', '2026-12-01T00:00:00Z'),
    ('cc2_g', 'c2', 'google', 'g_acc_2', 'connected', '2026-12-01T00:00:00Z');
  INSERT INTO reviews (id, commerce_id, channel_connection_id, channel, external_review_id, author_name, author_external_id, rating, review_text) VALUES
    ('r1', 'c1', 'cc1_g', 'google', 'ext_rev_1', 'Ana', 'auth_1', 5, 'Excelente atendimento!');
  INSERT INTO reviews (id, commerce_id, channel_connection_id, channel, external_review_id, recommendation_type, review_text) VALUES
    ('r2', 'c1', 'cc1_f', 'facebook', 'ext_rev_1', 'positive', 'Recomendo muito!');
  INSERT INTO reviews (id, commerce_id, channel_connection_id, channel, external_review_id, rating) VALUES
    ('r3', 'c2', 'cc2_g', 'google', 'ext_rev_1', 4);
  INSERT INTO responses (id, commerce_id, review_id, channel, body, origin, status, external_reply_id, published_at) VALUES
    ('resp1', 'c1', 'r1', 'google', 'Obrigado pela visita!', 'ai', 'published', 'ext_rep_1', '2026-12-02T12:00:00Z');
  INSERT INTO responses (id, commerce_id, review_id, channel, body, origin, status, external_reply_id, author_member_id) VALUES
    ('resp2', 'c1', 'r2', 'facebook', 'Agradecemos a recomendação!', 'human', 'ready', 'ext_rep_1', 'm1');
  INSERT INTO responses (id, commerce_id, review_id, channel, origin) VALUES
    ('resp3', 'c2', 'r3', 'google', 'ai');
  INSERT INTO automation_configs (id, commerce_id, updated_by_member_id) VALUES
    ('cfg1', 'c1', 'm1');
`);

// Confirma padrões conservadores e defaults em inglês (D-006)
const perms = db.prepare('SELECT * FROM member_permissions WHERE member_id = ?').get('m2');
for (const col of [
  'can_view_reviews',
  'can_write_responses',
  'can_publish_responses',
  'can_edit_responses',
  'can_delete_responses',
  'can_configure_automation',
]) {
  assert.equal(perms[col], 0, `${col} deveria iniciar em 0`);
}
assert.equal(db.prepare('SELECT status FROM responses WHERE id = ?').get('resp3').status, 'pending');
assert.equal(db.prepare('SELECT enabled FROM automation_configs WHERE id = ?').get('cfg1').enabled, 0);

// 4. Reexecução idempotente preserva dados existentes
db.exec(sql);
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM commerces').get().n, 2);
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM reviews').get().n, 3);
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM responses').get().n, 3);

// 5. Restrições de isolamento por comércio, duplicidade externa, D-006 e CHECKs (T-025)
let failedAsExpected = 0;
function expectFail(label, stmt) {
  let threw = false;
  try {
    db.exec(stmt);
  } catch {
    threw = true;
  }
  assert.equal(threw, true, `Deveria falhar: ${label}`);
  failedAsExpected += 1;
}

expectFail('member_permissions cruzado', `INSERT INTO member_permissions (member_id, commerce_id) VALUES ('m3', 'c1');`);
expectFail('member_permissions granted_by cruzado', `UPDATE member_permissions SET granted_by_member_id = 'm3' WHERE member_id = 'm2';`);
expectFail('reviews conexão de outro comércio', `INSERT INTO reviews (id, commerce_id, channel_connection_id, channel, external_review_id) VALUES ('r_bad1', 'c2', 'cc1_g', 'google', 'ext_x');`);
expectFail('reviews canal divergente da conexão', `INSERT INTO reviews (id, commerce_id, channel_connection_id, channel, external_review_id) VALUES ('r_bad2', 'c1', 'cc1_g', 'facebook', 'ext_y');`);
expectFail('responses avaliação de outro comércio', `INSERT INTO responses (id, commerce_id, review_id, channel, body, origin, status) VALUES ('resp_bad1', 'c2', 'r1', 'google', 'Oi', 'human', 'ready');`);
expectFail('responses canal divergente da avaliação', `INSERT INTO responses (id, commerce_id, review_id, channel, body, origin, status) VALUES ('resp_bad_ch', 'c1', 'r1', 'facebook', 'Oi', 'human', 'ready');`);
expectFail('responses autor de outro comércio', `INSERT INTO responses (id, commerce_id, review_id, channel, body, origin, status, author_member_id) VALUES ('resp_bad2', 'c2', 'r3', 'google', 'Oi', 'human', 'ready', 'm1');`);
expectFail('automation_configs updated_by de outro comércio', `INSERT INTO automation_configs (id, commerce_id, updated_by_member_id) VALUES ('cfg_bad', 'c2', 'm1');`);
expectFail('avaliação externa duplicada no mesmo comércio/canal', `INSERT INTO reviews (id, commerce_id, channel_connection_id, channel, external_review_id) VALUES ('r_dup', 'c1', 'cc1_g', 'google', 'ext_rev_1');`);
expectFail('canal duplicado no mesmo comércio', `INSERT INTO channel_connections (id, commerce_id, channel, external_account_id) VALUES ('cc_dup', 'c1', 'google', 'g_acc_99');`);
expectFail('conta externa ativa reutilizada em outro comércio', `INSERT INTO channel_connections (id, commerce_id, channel, external_account_id, status) VALUES ('cc_reuse', 'c2', 'facebook', 'fb_page_1', 'connected');`);
expectFail('segunda resposta publishing/published/uncertain_result na mesma avaliação', `INSERT INTO responses (id, commerce_id, review_id, channel, body, origin, status) VALUES ('resp_dup', 'c1', 'r1', 'google', 'Outra', 'ai', 'publishing');`);
expectFail('external_reply_id duplicado no mesmo comércio/canal', `INSERT INTO responses (id, commerce_id, review_id, channel, body, origin, status, external_reply_id) VALUES ('resp_ext_dup', 'c1', 'r1', 'google', 'Oi', 'human', 'ready', 'ext_rep_1');`);
expectFail('status em português rejeitado conforme D-006', `INSERT INTO responses (id, commerce_id, review_id, channel, body, origin, status, published_at) VALUES ('resp_pt', 'c2', 'r3', 'google', 'Oi', 'ai', 'publicada', '2026-12-02T12:00:00Z');`);
expectFail('texto vazio em published', `INSERT INTO responses (id, commerce_id, review_id, channel, body, origin, status, published_at) VALUES ('resp_empty', 'c2', 'r3', 'google', '   ', 'ai', 'published', '2026-12-02T12:00:00Z');`);
expectFail('published sem published_at', `INSERT INTO responses (id, commerce_id, review_id, channel, body, origin, status) VALUES ('resp_nopub', 'c2', 'r3', 'google', 'Obrigado!', 'ai', 'published');`);
expectFail('deleted sem deleted_at', `INSERT INTO responses (id, commerce_id, review_id, channel, body, origin, status) VALUES ('resp_nodel', 'c2', 'r3', 'google', 'Obrigado!', 'human', 'deleted');`);
expectFail('flag de permissão inválida', `UPDATE member_permissions SET can_view_reviews = 2 WHERE member_id = 'm2';`);
expectFail('nota fora de 1..5', `INSERT INTO reviews (id, commerce_id, channel_connection_id, channel, external_review_id, rating) VALUES ('r_bad_rate', 'c2', 'cc2_g', 'google', 'ext_r99', 6);`);
expectFail('JSON inválido em automation_configs', `INSERT INTO automation_configs (id, commerce_id, selection_criteria_json) VALUES ('cfg2', 'c2', '{invalid');`);
expectFail('ON DELETE RESTRICT bloqueia exclusão silenciosa de comércio', `DELETE FROM commerces WHERE id = 'c1';`);

console.log(JSON.stringify({
  status: 'PASS',
  tables: actualTables.length,
  indexes: actualIndexes.length,
  negativeChecksPassed: failedAsExpected,
  rollbackRecovery: 'PASS',
  idempotentRerun: 'PASS',
}, null, 2));
'@ | node -
```

**Saída real observada (código de saída `0`):**

```json
{
  "status": "PASS",
  "tables": 7,
  "indexes": 11,
  "negativeChecksPassed": 21,
  "rollbackRecovery": "PASS",
  "idempotentRerun": "PASS"
}
```

**Não verificado nesta entrega:** aplicação via `wrangler d1 migrations apply --local` (depende de `backend/wrangler.jsonc` da tarefa paralela 01-06; será comprovada na integração de 01-03).
