-- D-010 / T-028. Port of the seven D1 entities to PostgreSQL.
-- No user accounts, credentials or application data are created here.
create schema if not exists private;
revoke all on schema private from public, anon;


CREATE TABLE IF NOT EXISTS commerces (
    id TEXT PRIMARY KEY CHECK (length(trim(id)) > 0),
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'closure_requested', 'closed')),
    closure_requested_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT (now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT (now())
);
CREATE TABLE IF NOT EXISTS members (
    id TEXT PRIMARY KEY CHECK (length(trim(id)) > 0),
    commerce_id TEXT NOT NULL REFERENCES commerces (id) ON DELETE RESTRICT,
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    email TEXT NOT NULL CHECK (length(trim(email)) > 0 AND position('@' in email) > 1),
    role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'staff')),
    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('invited', 'active', 'disabled')),
    auth_user_id UUID REFERENCES auth.users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT (now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT (now()),
    UNIQUE (commerce_id, id),
    CHECK (status <> 'active' OR auth_user_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_members_commerce_role
    ON members (commerce_id, role, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_members_commerce_email
    ON members (commerce_id, lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS idx_members_commerce_auth
    ON members (commerce_id, auth_user_id) WHERE auth_user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_members_auth_user
    ON members (auth_user_id, commerce_id) WHERE auth_user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS member_permissions (
    member_id TEXT PRIMARY KEY CHECK (length(trim(member_id)) > 0),
    commerce_id TEXT NOT NULL REFERENCES commerces (id) ON DELETE RESTRICT,
    can_view_reviews BOOLEAN NOT NULL DEFAULT false,
    can_write_responses BOOLEAN NOT NULL DEFAULT false,
    can_publish_responses BOOLEAN NOT NULL DEFAULT false,
    can_edit_responses BOOLEAN NOT NULL DEFAULT false,
    can_delete_responses BOOLEAN NOT NULL DEFAULT false,
    can_configure_automation BOOLEAN NOT NULL DEFAULT false,
    granted_by_member_id TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT (now()),
    FOREIGN KEY (commerce_id, member_id)
        REFERENCES members (commerce_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (commerce_id, granted_by_member_id)
        REFERENCES members (commerce_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_member_permissions_commerce
    ON member_permissions (commerce_id);

CREATE TABLE IF NOT EXISTS channel_connections (
    id TEXT PRIMARY KEY CHECK (length(trim(id)) > 0),
    commerce_id TEXT NOT NULL REFERENCES commerces (id) ON DELETE RESTRICT,
    channel TEXT NOT NULL CHECK (channel IN ('google', 'facebook')),
    external_account_id TEXT,
    external_account_name TEXT,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'connected', 'expired', 'error', 'disconnected')),
    connected_at TIMESTAMPTZ,
    last_sync_at TIMESTAMPTZ,
    last_sync_status TEXT
        CHECK (last_sync_status IS NULL OR last_sync_status IN ('ok', 'error')),
    last_sync_error TEXT,
    credential_ref TEXT,
    token_expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT (now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT (now()),
    UNIQUE (commerce_id, id),
    UNIQUE (commerce_id, id, channel),
    UNIQUE (commerce_id, channel)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_channel_connections_active_external
    ON channel_connections (channel, external_account_id)
    WHERE external_account_id IS NOT NULL AND status <> 'disconnected';

CREATE INDEX IF NOT EXISTS idx_channel_connections_sync
    ON channel_connections (status, last_sync_at);

CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY CHECK (length(trim(id)) > 0),
    commerce_id TEXT NOT NULL REFERENCES commerces (id) ON DELETE RESTRICT,
    channel_connection_id TEXT NOT NULL,
    channel TEXT NOT NULL CHECK (channel IN ('google', 'facebook')),
    external_review_id TEXT NOT NULL CHECK (length(trim(external_review_id)) > 0),
    author_name TEXT,
    author_external_id TEXT,
    rating INTEGER CHECK (rating IS NULL OR (rating BETWEEN 1 AND 5)),
    recommendation_type TEXT
        CHECK (recommendation_type IS NULL OR recommendation_type IN ('positive', 'negative')),
    review_text TEXT,
    published_at TIMESTAMPTZ,
    received_at TIMESTAMPTZ NOT NULL DEFAULT (now()),
    retention_expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT (now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT (now()),
    UNIQUE (commerce_id, id),
    UNIQUE (commerce_id, id, channel),
    UNIQUE (commerce_id, channel, external_review_id),
    FOREIGN KEY (commerce_id, channel_connection_id, channel)
        REFERENCES channel_connections (commerce_id, id, channel) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_reviews_commerce_received
    ON reviews (commerce_id, received_at DESC, id);

CREATE INDEX IF NOT EXISTS idx_reviews_commerce_author
    ON reviews (commerce_id, channel, author_external_id)
    WHERE author_external_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_reviews_retention_expires
    ON reviews (retention_expires_at)
    WHERE retention_expires_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS responses (
    id TEXT PRIMARY KEY CHECK (length(trim(id)) > 0),
    commerce_id TEXT NOT NULL REFERENCES commerces (id) ON DELETE RESTRICT,
    review_id TEXT NOT NULL,
    channel TEXT NOT NULL CHECK (channel IN ('google', 'facebook')),
    body TEXT CHECK (body IS NULL OR length(trim(body)) > 0),
    origin TEXT NOT NULL CHECK (origin IN ('ai', 'human', 'ai_edited')),
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN (
            'pending',
            'generating',
            'validating',
            'ready',
            'publishing',
            'published',
            'temporary_failure',
            'blocked',
            'uncertain_result',
            'deleted'
        )),
    version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
    external_reply_id TEXT,
    author_member_id TEXT,
    tone TEXT,
    ai_model TEXT,
    last_error_code TEXT,
    published_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ,
    retention_expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT (now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT (now()),
    CHECK (
        status NOT IN ('validating', 'ready', 'publishing', 'published', 'uncertain_result')
        OR (body IS NOT NULL AND length(trim(body)) > 0)
    ),
    CHECK (status <> 'published' OR published_at IS NOT NULL),
    CHECK (status <> 'deleted' OR deleted_at IS NOT NULL),
    UNIQUE (commerce_id, id),
    FOREIGN KEY (commerce_id, review_id, channel)
        REFERENCES reviews (commerce_id, id, channel) ON DELETE RESTRICT,
    FOREIGN KEY (commerce_id, author_member_id)
        REFERENCES members (commerce_id, id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_responses_one_published_per_review
    ON responses (commerce_id, review_id)
    WHERE status IN ('publishing', 'published', 'uncertain_result');

CREATE UNIQUE INDEX IF NOT EXISTS idx_responses_external_reply_unique
    ON responses (commerce_id, channel, external_reply_id)
    WHERE external_reply_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_responses_commerce_review
    ON responses (commerce_id, review_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_responses_retention_expires
    ON responses (retention_expires_at)
    WHERE retention_expires_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS automation_configs (
    id TEXT PRIMARY KEY CHECK (length(trim(id)) > 0),
    commerce_id TEXT NOT NULL UNIQUE REFERENCES commerces (id) ON DELETE RESTRICT,
    enabled BOOLEAN NOT NULL DEFAULT false,
    selection_criteria_json JSONB NOT NULL DEFAULT '{}'::jsonb
        CHECK (jsonb_typeof(selection_criteria_json) = 'object'),
    default_tone TEXT,
    config_version INTEGER NOT NULL DEFAULT 1 CHECK (config_version >= 1),
    updated_by_member_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT (now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT (now()),
    FOREIGN KEY (commerce_id, updated_by_member_id)
        REFERENCES members (commerce_id, id) ON DELETE RESTRICT
);
