-- ============================================================================
-- Mesa10 · Migração inicial do Cloudflare D1 (SQLite)
-- Tarefa: 01-05 · Issue: #22 · Teste: T-025
-- Origem: D-003, D-004, D-005, D-006, docs/data-model.md,
--         docs/data-classification.md, docs/architecture.md
-- ============================================================================
-- Escopo da migração 0001_init.sql:
--   * Contém estritamente as 7 entidades de docs/data-model.md:
--     1. commerces
--     2. members
--     3. member_permissions
--     4. channel_connections
--     5. reviews
--     6. responses
--     7. automation_configs
--   * Tabelas operacionais pendentes entram em migrações incrementais 0002+:
--       - sessions         → tarefa 03-01 (autenticação e sessões)
--       - member_invites   → tarefa 03-02 (convites de equipe)
--       - automation_tasks → tarefa 04-02 (tarefas duráveis e reconciliação)
--       - trilha de auditoria dedicada (03-02, 04-03) e medição detalhada de
--         uso/Neurons (01-03, 04-01, D-005).
--
-- Convenções e estratégia de migração/recuperação:
--   * Idioma técnico (D-006): todos os identificadores (tabelas, colunas,
--     índices) e valores de status/enums no banco estão em inglês (snake_case);
--     interface do usuário e documentação permanecem em pt-BR.
--   * Migrações versionadas e somente para frente (0001_init.sql, 0002_...).
--   * Em Cloudflare D1, `wrangler d1 migrations apply` registra cada arquivo em
--     `d1_migrations` e aplica integridade referencial. Em testes locais com
--     SQLite puro, habilite `PRAGMA foreign_keys = ON;` antes de executar.
--   * DDL usa `IF NOT EXISTS` para tornar a reexecução idempotente em bancos
--     descartáveis/recuperação sem apagar dados existentes.
--   * Horários são armazenados em UTC ISO-8601 (Q-01); formatação pt-BR fica
--     na interface.
--   * Exclusão em cascata (`ON DELETE CASCADE`) é evitada propositalmente:
--     usa-se `ON DELETE RESTRICT` para não decidir silenciosamente efeitos de
--     exclusão antes da política final (D-004, 04-03).
--   * Fora de escopo na v1 (não criar colunas): número de carteirinha,
--     estoque e controle de jornadas (docs/data-model.md,
--     docs/data-classification.md).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Comércios (docs/data-model.md, FR-02, D-004, D-006)
--    Política em aberto (D-004 / 04-03): efeito da exclusão do comércio sobre
--    equipe, avaliações, respostas, prazo operacional, exclusão em backups/logs
--    e exceções legais aguardam definição com Erick e revisão jurídica.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS commerces (
    id TEXT PRIMARY KEY CHECK (length(trim(id)) > 0),
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'closure_requested', 'closed')),
    closure_requested_at TEXT,
    closed_at TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- ----------------------------------------------------------------------------
-- 2. Integrantes / usuários por comércio (FR-01, FR-02, FR-03, FR-12, D-004,
--    D-006)
--    Dados pessoais: name e email.
--    Em aberto:
--      * Método exato de autenticação/hash de senha definido em 03-01 (nunca
--        armazenar senha em texto puro).
--      * Efeito da remoção de integrante sobre histórico e sessões (03-01/04-03).
--      * Unicidade de e-mail escopada por comércio (permite revisão em 03-01
--        caso uma mesma pessoa possa atuar em mais de um comércio).
--    Nota: tabelas `sessions` (03-01) e `member_invites` (03-02) serão criadas
--    em migrações incrementais 0002+ referenciando `(commerce_id, id)`.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS members (
    id TEXT PRIMARY KEY CHECK (length(trim(id)) > 0),
    commerce_id TEXT NOT NULL REFERENCES commerces (id) ON DELETE RESTRICT,
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    email TEXT NOT NULL CHECK (length(trim(email)) > 0 AND instr(email, '@') > 1),
    role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'staff')),
    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('invited', 'active', 'disabled')),
    password_hash TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    UNIQUE (commerce_id, id),
    UNIQUE (commerce_id, email COLLATE NOCASE)
);

CREATE INDEX IF NOT EXISTS idx_members_commerce_role
    ON members (commerce_id, role, status);

-- ----------------------------------------------------------------------------
-- 3. Seis permissões independentes por integrante (FR-03, FR-04, FR-10, FR-11,
--    UC-01, T-002, T-012, D-006)
--    Em aberto: permissões iniciais de gerente e funcionário antes da concessão
--    pelo dono ainda serão confirmadas com Erick; DEFAULT 0 adota a dedução
--    conservadora documentada em docs/architecture.md (UC-01) e spec 03-02.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS member_permissions (
    member_id TEXT PRIMARY KEY CHECK (length(trim(member_id)) > 0),
    commerce_id TEXT NOT NULL REFERENCES commerces (id) ON DELETE RESTRICT,
    can_view_reviews INTEGER NOT NULL DEFAULT 0 CHECK (can_view_reviews IN (0, 1)),
    can_write_responses INTEGER NOT NULL DEFAULT 0 CHECK (can_write_responses IN (0, 1)),
    can_publish_responses INTEGER NOT NULL DEFAULT 0 CHECK (can_publish_responses IN (0, 1)),
    can_edit_responses INTEGER NOT NULL DEFAULT 0 CHECK (can_edit_responses IN (0, 1)),
    can_delete_responses INTEGER NOT NULL DEFAULT 0 CHECK (can_delete_responses IN (0, 1)),
    can_configure_automation INTEGER NOT NULL DEFAULT 0 CHECK (can_configure_automation IN (0, 1)),
    granted_by_member_id TEXT,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    FOREIGN KEY (commerce_id, member_id)
        REFERENCES members (commerce_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (commerce_id, granted_by_member_id)
        REFERENCES members (commerce_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_member_permissions_commerce
    ON member_permissions (commerce_id);

-- ----------------------------------------------------------------------------
-- 4. Conexões de canal Google e Facebook (docs/data-model.md, FR-05, UC-02,
--    F-01, T-007, D-001, D-003, D-006)
--    * Até duas conexões por comércio na v1 (uma google, uma facebook).
--    * `connected_at` marca o início da coleta (não importa avaliações antigas).
--    * POLÍTICA EM ABERTO (credenciais): `credential_ref` guarda apenas
--      referência opaca ou envelope cifrado cujo formato, chave em segredo da
--      Cloudflare, rotação e classificação de dados pessoais da conta
--      autorizada serão fechados em 01-03/02-01/02-03. NUNCA gravar tokens ou
--      segredos em texto aberto no banco ou em logs.
--    * POLÍTICA EM ABERTO (desconexão): efeito sobre avaliações já guardadas
--      não foi definido; desconexão usa estado `disconnected` sem apagar dados.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS channel_connections (
    id TEXT PRIMARY KEY CHECK (length(trim(id)) > 0),
    commerce_id TEXT NOT NULL REFERENCES commerces (id) ON DELETE RESTRICT,
    channel TEXT NOT NULL CHECK (channel IN ('google', 'facebook')),
    external_account_id TEXT,
    external_account_name TEXT,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'connected', 'expired', 'error', 'disconnected')),
    connected_at TEXT,
    last_sync_at TEXT,
    last_sync_status TEXT
        CHECK (last_sync_status IS NULL OR last_sync_status IN ('ok', 'error')),
    last_sync_error TEXT,
    credential_ref TEXT,
    token_expires_at TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    UNIQUE (commerce_id, id),
    UNIQUE (commerce_id, id, channel),
    UNIQUE (commerce_id, channel)
);

-- Evita reutilização silenciosa da mesma conta externa ativa por outro comércio
-- (docs/data-model.md).
CREATE UNIQUE INDEX IF NOT EXISTS idx_channel_connections_active_external
    ON channel_connections (channel, external_account_id)
    WHERE external_account_id IS NOT NULL AND status <> 'disconnected';

CREATE INDEX IF NOT EXISTS idx_channel_connections_sync
    ON channel_connections (status, last_sync_at);
