-- PostgreSQL schema for My Circle
-- Compatible with PostgreSQL 13+ (uses built-in gen_random_uuid())

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(254) NOT NULL,
  password_hash TEXT NOT NULL,
  name VARCHAR(100) NOT NULL,
  bio VARCHAR(500) NOT NULL DEFAULT '',
  location VARCHAR(120) NOT NULL DEFAULT '',
  privacy_setting VARCHAR(16) NOT NULL DEFAULT 'open'
    CONSTRAINT chk_users_privacy_setting CHECK (privacy_setting IN ('open', 'approval')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower
  ON users (LOWER(email));

CREATE INDEX IF NOT EXISTS idx_users_name_lower
  ON users (LOWER(name));

CREATE TABLE IF NOT EXISTS relationships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(16) NOT NULL
    CONSTRAINT chk_relationships_status CHECK (status IN ('pending', 'active')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_no_self_relationship CHECK (requester_id <> recipient_id),
  CONSTRAINT uq_relationships_direction UNIQUE (requester_id, recipient_id)
);

CREATE INDEX IF NOT EXISTS idx_relationships_requester_status
  ON relationships (requester_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_relationships_recipient_status
  ON relationships (recipient_id, status, updated_at DESC);

CREATE TABLE IF NOT EXISTS activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action VARCHAR(32) NOT NULL
    CONSTRAINT chk_activities_action CHECK (
      action IN (
        'added_to_circle',
        'request_sent',
        'request_accepted',
        'request_rejected',
        'request_cancelled',
        'removed_from_circle'
      )
    ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_activities_distinct_users CHECK (actor_id <> subject_id)
);

CREATE INDEX IF NOT EXISTS idx_activities_actor_created
  ON activities (actor_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_activities_subject_created
  ON activities (subject_id, created_at DESC);
