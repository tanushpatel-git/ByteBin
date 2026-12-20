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
     merchant_code  text        NOT NULL,
     firebase_uid   text        NOT NULL DEFAULT '',
     auth_provider  text        NOT NULL DEFAULT 'password',
     avatar_url     text        NOT NULL DEFAULT '',
     avatar_file_id text        NOT NULL DEFAULT '',
     created_at     timestamptz NOT NULL DEFAULT now(),
     updated_at     timestamptz NOT NULL DEFAULT now()
   )`,

  // Existing databases already have `users`, so the avatar columns are also added directly.
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url text NOT NULL DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_file_id text NOT NULL DEFAULT ''`,

  // Drop the retired `role` column if a previous deploy created it.
  `ALTER TABLE users DROP COLUMN IF EXISTS role`,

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

  // Tlux's general assistant has no project id. This row is only written after explicit user save.
  `CREATE TABLE IF NOT EXISTS assistant_chat_history (
     user_id    uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
     messages   jsonb       NOT NULL,
     expires_at timestamptz NOT NULL,
     created_at timestamptz NOT NULL DEFAULT now(),
     updated_at timestamptz NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS assistant_chat_history_expires_at_idx ON assistant_chat_history (expires_at)`,
  `ALTER TABLE assistant_chat_history ADD COLUMN IF NOT EXISTS migrated_to_conversations boolean NOT NULL DEFAULT false`,
  `CREATE TABLE IF NOT EXISTS assistant_conversations (
     id         uuid PRIMARY KEY,
     user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
     title      text        NOT NULL,
     messages   jsonb       NOT NULL,
     summary    text        NOT NULL DEFAULT '',
     expires_at timestamptz NOT NULL,
     created_at timestamptz NOT NULL DEFAULT now(),
     updated_at timestamptz NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS assistant_conversations_user_updated_idx ON assistant_conversations (user_id, updated_at DESC)`,
  `CREATE INDEX IF NOT EXISTS assistant_conversations_expires_at_idx ON assistant_conversations (expires_at)`,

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

  /**
   * One row per live preview started from a Git Control repository. The sandbox name is generated
   * from the row id, so the row is written before Vercel Sandbox is called and the background
   * starter can always find its own record. Tokens and parsed project secrets are deliberately not
   * stored here: only the public preview URLs and redacted logs are persisted.
   */
  `CREATE TABLE IF NOT EXISTS git_preview_sessions (
      id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id       uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      repo_id       uuid        NOT NULL REFERENCES github_repos (id) ON DELETE CASCADE,
      sandbox_name  text        NOT NULL,
      branch        text        NOT NULL DEFAULT 'main',
      status        text        NOT NULL DEFAULT 'creating'
                    CHECK (status IN ('creating', 'starting', 'running', 'failed', 'stopped', 'expired')),
      frontend_url  text,
      backend_url   text,
      project_root  text,
      logs          text        NOT NULL DEFAULT '',
      error         text,
      expires_at    timestamptz,
      created_at    timestamptz NOT NULL DEFAULT now(),
      updated_at    timestamptz NOT NULL DEFAULT now()
    )`,
  `CREATE INDEX IF NOT EXISTS git_preview_sessions_user_created_idx ON git_preview_sessions (user_id, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS git_preview_sessions_status_idx ON git_preview_sessions (status, updated_at)`,
  // A repo has at most one live preview per user; stopped/failed rows stay as history.
  `CREATE UNIQUE INDEX IF NOT EXISTS git_preview_sessions_active_user_repo_idx
      ON git_preview_sessions (user_id, repo_id)
      WHERE status IN ('creating', 'starting', 'running')`,

  /**
   * One row per notification delivered to a user. Rows older than 30 days are pruned lazily on
   * read (and on insert), so the table never grows without bound. `source` records who generated it:
   * ByteBin itself or another user.
   */
  `CREATE TABLE IF NOT EXISTS notifications (
     id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
     user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
     title      text        NOT NULL,
     message    text        NOT NULL,
     source     text        NOT NULL DEFAULT 'bytebin'
                 CHECK (source IN ('bytebin', 'user')),
     read       boolean     NOT NULL DEFAULT false,
     created_at timestamptz NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS notifications_user_id_created_at_idx ON notifications (user_id, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS notifications_created_at_idx ON notifications (created_at)`,

  /**
   * One row per connection request. `from_user_id` is the requester / student side and
   * `to_user_id` is the merchant-code owner / developer side of that connection; the accounts'
   * stored roles do not gate it. `UNIQUE (from_user_id, to_user_id)` makes "one request per pair"
   * a database guarantee; a declined request is reopened by flipping the same row back to `pending`
   * rather than inserting a duplicate. Requests are always resolved by the recipient, so the index
   * on `to_user_id` serves the code owner's inbox.
   */
  `CREATE TABLE IF NOT EXISTS connection_requests (
     id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
     from_user_id uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
     to_user_id   uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
     status       text        NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'accepted', 'rejected')),
     created_at   timestamptz NOT NULL DEFAULT now(),
     updated_at   timestamptz NOT NULL DEFAULT now(),
     UNIQUE (from_user_id, to_user_id)
   )`,
  `CREATE INDEX IF NOT EXISTS connection_requests_to_user_idx ON connection_requests (to_user_id, status)`,
  `CREATE INDEX IF NOT EXISTS connection_requests_from_user_idx ON connection_requests (from_user_id, status)`,

  /**
   * Per-repo visibility overrides for connected viewers. A repo is visible to an accepted connection
   * by default, so a row is only needed when the owner changes that: `allowed = false` hides the
   * repo from that viewer, and `allowed = true` restores it. The composite primary key makes the
   * (repo, viewer) pair unique, so toggling is a single upsert. Deleting the repo or either account
   * removes the override with it.
   */
  `CREATE TABLE IF NOT EXISTS repo_access (
     project_id uuid        NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
     viewer_id  uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
     allowed    boolean     NOT NULL DEFAULT true,
     updated_at timestamptz NOT NULL DEFAULT now(),
     PRIMARY KEY (project_id, viewer_id)
   )`,
  `CREATE INDEX IF NOT EXISTS repo_access_viewer_id_idx ON repo_access (viewer_id)`,
];
