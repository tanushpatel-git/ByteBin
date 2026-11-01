import "server-only";

/**
 * Schema for ByteBin's Postgres database.
 *
 * Mongo used to own this: the documents were created implicitly by the first write and indexes came
 * from schema options. Postgres has no such luxury, so the shape lives here and `migrate()` replays
 * it. Every statement is idempotent, which is what lets the app self-heal on boot without a
 * separate migration step for local work — a production deploy should still run it deliberately.
 *
 * Roles are a `CHECK` constraint rather than a Postgres `ENUM` on purpose: adding a role is one
 * `ALTER TABLE ... DROP/ADD CONSTRAINT` instead of a type change that cannot be done inside a
 * transaction block.
 */
export const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
     id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     name           text        NOT NULL,
     email          text        NOT NULL,
     password       text        NOT NULL DEFAULT '',
     navy_code      text        NOT NULL DEFAULT '',
     role           text        NOT NULL DEFAULT 'guest'
                     CHECK (role IN ('guest', 'student', 'developer', 'merchant', 'navy', 'coastguard')),
     merchant_code  text        NOT NULL,
     firebase_uid   text        NOT NULL DEFAULT '',
     auth_provider  text        NOT NULL DEFAULT 'password',
     created_at     timestamptz NOT NULL DEFAULT now(),
     updated_at     timestamptz NOT NULL DEFAULT now()
   )`,

  // Emails are stored already lowercased by the callers, so a plain unique index is enough to make
  // "one account per address" a database guarantee instead of a check-then-insert race.
  `CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON users (email)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS users_merchant_code_key ON users (merchant_code)`,
  `CREATE INDEX IF NOT EXISTS users_firebase_uid_idx ON users (firebase_uid)`,

  /**
   * One row per issued refresh token. Rotation revokes the old row and writes a new one, so the
   * history of a session is reconstructable and a replayed token is detectable.
   *
   * Mongo's TTL index used to delete expired rows for free; Postgres has no equivalent, so
   * `refresh_tokens` is pruned by `pruneExpiredRefreshTokens()` on the write path.
   */
  `CREATE TABLE IF NOT EXISTS refresh_tokens (
     id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     user_id                  uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
     token_hash               text        NOT NULL,
     device_info              text        NOT NULL DEFAULT 'Unknown device',
     user_agent               text        NOT NULL DEFAULT '',
     expires_at               timestamptz NOT NULL,
     last_used_at             timestamptz,
     revoked_at               timestamptz,
     revoke_reason            text,
     rotated_at               timestamptz,
     /** Hash of the token that replaced this one, so reuse traces back to the live token. */
     replaced_by_token_hash   text,
     created_at               timestamptz NOT NULL DEFAULT now(),
     updated_at               timestamptz NOT NULL DEFAULT now()
   )`,

  `CREATE UNIQUE INDEX IF NOT EXISTS refresh_tokens_token_hash_key ON refresh_tokens (token_hash)`,
  `CREATE INDEX IF NOT EXISTS refresh_tokens_user_id_idx ON refresh_tokens (user_id)`,
  // Serves both the "is this token still live" lookup and the expiry sweep.
  `CREATE INDEX IF NOT EXISTS refresh_tokens_expires_at_idx ON refresh_tokens (expires_at)`,

  /**
   * One row per `byte login`. Unlike `refresh_tokens`, a CLI token is never rotated: the same token
   * stays valid for as long as it keeps being used, with `expires_at` sliding forward seven days on
   * every refresh. Rotation is exactly what broke the CLI's cookie flow — a missed or raced
   * Set-Cookie left the stored copy invalid, reuse-detection revoked the account, and signing in on
   * the web superseded the CLI outright. A separate table gives CLI sessions their own lifecycle:
   * they survive web logins, cannot be replayed-and-detected, and are pruned by
   * `pruneExpiredCliTokens()` on issue.
   */
  `CREATE TABLE IF NOT EXISTS cli_tokens (
     id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     user_id       uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
     token_hash    text        NOT NULL,
     device_info   text        NOT NULL DEFAULT 'Unknown device',
     user_agent    text        NOT NULL DEFAULT '',
     expires_at    timestamptz NOT NULL,
     last_used_at  timestamptz,
     revoked_at    timestamptz,
     revoke_reason text,
     created_at    timestamptz NOT NULL DEFAULT now(),
     updated_at    timestamptz NOT NULL DEFAULT now()
   )`,

  `CREATE UNIQUE INDEX IF NOT EXISTS cli_tokens_token_hash_key ON cli_tokens (token_hash)`,
  `CREATE INDEX IF NOT EXISTS cli_tokens_user_id_idx ON cli_tokens (user_id)`,
  `CREATE INDEX IF NOT EXISTS cli_tokens_expires_at_idx ON cli_tokens (expires_at)`,

  /**
   * One row per repo a user creates. Postgres owns the identity (`id`), which the file service stores
   * alongside the Mongo repo document as `projectId`. That shared key is what ties a repo back to its
   * owning account across the two stores. `repo_url` records the Mongo-side location and `title_code`
   * the shareable code id (e.g. `Bytebin/project-alpha/src`) the user copies into `byte push`, so
   * Postgres can resolve a project without a second query.
   *
   * `sub_repo` mirrors the sub repo names held in the Mongo document's `collections_files`, so the
   * project row is a faithful index of what the main repo currently contains: `NULL` (or empty) when
   * there are none, `{Sliding Window, Sub Array}` when there are. It is kept in step by the create and
   * delete routes and self-healed from Mongo on list, so a sub removed out-of-band still disappears
   * here. The sub code ids themselves are derived (`Bytebin/<main>/<sub>`), never stored.
   */
  `CREATE TABLE IF NOT EXISTS projects (
     id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     user_id        uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
     name           text        NOT NULL,
     repo_url       text        NOT NULL DEFAULT '',
     title_code     text        NOT NULL DEFAULT '',
     sub_repo       text[],
     created_at     timestamptz NOT NULL DEFAULT now(),
     updated_at     timestamptz NOT NULL DEFAULT now()
   )`,

  // `CREATE TABLE IF NOT EXISTS` above skips databases that already have `projects`, so these columns
  // are also added directly — idempotent, and what lets an existing deployment pick them up.
  `ALTER TABLE projects ADD COLUMN IF NOT EXISTS title_code text NOT NULL DEFAULT ''`,
  `ALTER TABLE projects ADD COLUMN IF NOT EXISTS sub_repo text[]`,

  `CREATE INDEX IF NOT EXISTS projects_user_id_idx ON projects (user_id)`,

  /**
   * One row per (user, repo) AI conversation. The whole thread lives as a single `messages` jsonb
   * array because it is only ever loaded and replaced as one unit — splitting it into per-turn rows
   * would turn every question into a delete-plus-insert for no read-side gain.
   *
   * Rows are written by the chat-history Kafka consumer (`chat-worker/`), never by the query API
   * itself, so asking a question stays as fast as the model call. The thread expires 7 days after
   * its last exchange (`expires_at` slides forward on every save) and is pruned lazily on the write
   * path, the same app-driven sweep `refresh_tokens` uses — Postgres has no TTL index.
   *
   * The foreign keys mean deleting an account or a repo takes its conversations with it; the
   * consumer drops a write that races a project deletion instead of leaving an orphan row.
   */
  `CREATE TABLE IF NOT EXISTS chat_history (
     user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
     project_id uuid        NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
     messages   jsonb       NOT NULL,
     expires_at timestamptz NOT NULL,
     created_at timestamptz NOT NULL DEFAULT now(),
     updated_at timestamptz NOT NULL DEFAULT now(),
     PRIMARY KEY (user_id, project_id)
   )`,

  // Serves the expiry sweep; the primary key already covers the per-conversation lookup.
  `CREATE INDEX IF NOT EXISTS chat_history_expires_at_idx ON chat_history (expires_at)`,

  /**
   * Saved AI conversations are independent, permanent records. Temporary chats never touch these
   * tables. Messages are normalized so every turn has a stable order and writes can append under a
   * row lock without replacing another tab's newer transcript.
   */
  `CREATE TABLE IF NOT EXISTS conversations (
     id         uuid PRIMARY KEY,
     user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
     project_id uuid        NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
     title      text        NOT NULL,
     created_at timestamptz NOT NULL DEFAULT now(),
     updated_at timestamptz NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS conversations_owner_project_updated_idx
     ON conversations (user_id, project_id, updated_at DESC)`,
  `CREATE TABLE IF NOT EXISTS conversation_messages (
     id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     conversation_id uuid        NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
     sequence        integer     NOT NULL CHECK (sequence > 0),
     turn_id         uuid,
     role            text        NOT NULL CHECK (role IN ('user', 'assistant')),
     content         text        NOT NULL,
     sources         jsonb       NOT NULL DEFAULT '[]'::jsonb,
     created_at      timestamptz NOT NULL DEFAULT now(),
     UNIQUE (conversation_id, sequence)
   )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS conversation_messages_turn_role_key
     ON conversation_messages (conversation_id, turn_id, role)
     WHERE turn_id IS NOT NULL`,
  `CREATE INDEX IF NOT EXISTS conversation_messages_order_idx
     ON conversation_messages (conversation_id, sequence)`,

  /**
   * One-time, non-destructive migration from the old one-thread-per-repo table. The mapping table
   * makes the copy idempotent while leaving the legacy table intact for rollback and recovery.
   */
  `CREATE TABLE IF NOT EXISTS chat_history_conversation_migration (
     user_id        uuid NOT NULL,
     project_id     uuid NOT NULL,
     conversation_id uuid NOT NULL UNIQUE,
     PRIMARY KEY (user_id, project_id)
   )`,
  `INSERT INTO chat_history_conversation_migration (user_id, project_id, conversation_id)
   SELECT history.user_id, history.project_id, gen_random_uuid()
     FROM chat_history AS history
   ON CONFLICT (user_id, project_id) DO NOTHING`,
  `INSERT INTO conversations (id, user_id, project_id, title, created_at, updated_at)
   SELECT migration.conversation_id,
          history.user_id,
          history.project_id,
          COALESCE(NULLIF(left(first_user.content, 80), ''), 'Repository chat'),
          history.created_at,
          history.updated_at
     FROM chat_history_conversation_migration AS migration
     JOIN chat_history AS history
       ON history.user_id = migration.user_id AND history.project_id = migration.project_id
     LEFT JOIN LATERAL (
       SELECT entry.value->>'content' AS content
         FROM jsonb_array_elements(history.messages) WITH ORDINALITY AS entry(value, ordinality)
        WHERE entry.value->>'role' = 'user'
        ORDER BY entry.ordinality
        LIMIT 1
     ) AS first_user ON true
   ON CONFLICT (id) DO NOTHING`,
  `INSERT INTO conversation_messages (conversation_id, sequence, role, content, sources, created_at)
   SELECT migration.conversation_id,
          message.ordinality::integer,
          message.value->>'role',
          message.value->>'content',
          COALESCE(message.value->'sources', '[]'::jsonb),
          history.updated_at
     FROM chat_history_conversation_migration AS migration
     JOIN chat_history AS history
       ON history.user_id = migration.user_id AND history.project_id = migration.project_id
     CROSS JOIN LATERAL jsonb_array_elements(history.messages) WITH ORDINALITY AS message(value, ordinality)
    WHERE message.value->>'role' IN ('user', 'assistant')
      AND jsonb_typeof(message.value->'content') = 'string'
   ON CONFLICT (conversation_id, sequence) DO NOTHING`,

  /**
   * GitHub App installation info for users
   */
  `CREATE TABLE IF NOT EXISTS github_installations (
     id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     user_id                uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
     installation_id        bigint      NOT NULL,
     account_login          text        NOT NULL,
     account_id             bigint,
     account_type           text,
     access_token           text,
     access_token_expires_at timestamptz,
     created_at             timestamptz NOT NULL DEFAULT now(),
     updated_at             timestamptz NOT NULL DEFAULT now(),
     UNIQUE(user_id, installation_id)
   )`,
  `CREATE INDEX IF NOT EXISTS github_installations_user_id_idx ON github_installations (user_id)`,
  `CREATE INDEX IF NOT EXISTS github_installations_installation_id_idx ON github_installations (installation_id)`,

  /**
   * Repos accessible via GitHub installations
   */
  `CREATE TABLE IF NOT EXISTS github_repos (
     id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     installation_id        uuid        NOT NULL REFERENCES github_installations (id) ON DELETE CASCADE,
     repo_id                bigint      NOT NULL,
     full_name              text        NOT NULL,
     owner                  text        NOT NULL,
     name                   text        NOT NULL,
     private                boolean     DEFAULT false,
     default_branch         text        NOT NULL DEFAULT 'main',
     description            text,
     language               text,
     html_url               text,
     clone_url              text,
     created_at             timestamptz NOT NULL DEFAULT now(),
     updated_at             timestamptz NOT NULL DEFAULT now(),
     UNIQUE(installation_id, repo_id)
   )`,
  `CREATE INDEX IF NOT EXISTS github_repos_installation_id_idx ON github_repos (installation_id)`,

  /**
   * Isolated Git workspaces for editing repos
   */
  `CREATE TABLE IF NOT EXISTS git_workspaces (
     id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     user_id                uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
     repo_id                uuid        NOT NULL REFERENCES github_repos (id) ON DELETE CASCADE,
     installation_id        uuid        NOT NULL REFERENCES github_installations (id) ON DELETE CASCADE,
     workspace_path         text        NOT NULL,
     branch                 text        NOT NULL,
     base_commit            text,
     status                 text        NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pushed', 'archived')),
     created_at             timestamptz NOT NULL DEFAULT now(),
     updated_at             timestamptz NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS git_workspaces_user_id_idx ON git_workspaces (user_id)`,
  `CREATE INDEX IF NOT EXISTS git_workspaces_repo_id_idx ON git_workspaces (repo_id)`,

  /**
   * AI edit sessions and proposed changes
   */
  `CREATE TABLE IF NOT EXISTS git_ai_sessions (
     id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     workspace_id           uuid        NOT NULL REFERENCES git_workspaces (id) ON DELETE CASCADE,
     user_id                uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
     prompt                 text        NOT NULL,
     status                 text        NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'applied', 'rejected')),
     changes                jsonb,
     created_at             timestamptz NOT NULL DEFAULT now(),
     updated_at             timestamptz NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS git_ai_sessions_workspace_id_idx ON git_ai_sessions (workspace_id)`,

  /**
   * Push history
   */
  `CREATE TABLE IF NOT EXISTS git_push_history (
     id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     workspace_id           uuid        NOT NULL REFERENCES git_workspaces (id) ON DELETE CASCADE,
     user_id                uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
     branch                 text        NOT NULL,
     commit_sha             text,
     pr_url                 text,
     status                 text        NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'success', 'failed')),
     message                text,
     created_at             timestamptz NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS git_push_history_workspace_id_idx ON git_push_history (workspace_id)`,
];
