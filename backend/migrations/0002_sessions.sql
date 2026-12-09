-- ============================================================================
-- Mesa10 · Migração 0002 · Sessões de login (03-01 · Issue #8)
-- Origem: FR-01, FR-02, NFR-06, D-004, D-006, D-008 · Teste: T-019
-- ============================================================================
-- * Guarda somente o SHA-256 do token de sessão (`id`); o token em si vive
--   apenas no cookie HttpOnly do navegador (D-008).
-- * `commerce_id` da sessão é a única fonte do comércio da requisição; a API
--   nunca aceita commerce_id vindo do navegador (FR-02, NFR-06).
-- * Expiração absoluta (`expires_at`) e revogação no logout (`revoked_at`).
-- * Horários em UTC ISO-8601 no formato '%Y-%m-%dT%H:%M:%SZ', comparáveis
--   como texto, como na 0001.
-- ============================================================================

CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY CHECK (length(id) = 64),
    commerce_id TEXT NOT NULL REFERENCES commerces (id) ON DELETE RESTRICT,
    member_id TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    expires_at TEXT NOT NULL,
    revoked_at TEXT,
    FOREIGN KEY (commerce_id, member_id)
        REFERENCES members (commerce_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_sessions_member
    ON sessions (commerce_id, member_id);

CREATE INDEX IF NOT EXISTS idx_sessions_expires
    ON sessions (expires_at);

-- Pressuposto da 03-01: um e-mail pertence a um único integrante em todo o
-- Mesa10, para que o login por e-mail não seja ambíguo. A 0001 só garantia
-- unicidade por comércio. Se uma pessoa precisar atuar em mais de um comércio
-- (convites, 03-02), rever com uma escolha de comércio após o login.
CREATE UNIQUE INDEX IF NOT EXISTS idx_members_email_global
    ON members (email COLLATE NOCASE);
