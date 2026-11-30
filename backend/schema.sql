-- Forward Deployed: database schema
-- Safe to run many times: every statement uses IF NOT EXISTS.

-- ─── Players ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS players (
    id            SERIAL PRIMARY KEY,
    username      TEXT UNIQUE NOT NULL,
    display_name  TEXT NOT NULL,
    password_hash TEXT NOT NULL,             -- scrypt hash, never the raw password
    field_key     TEXT UNIQUE NOT NULL,      -- personal API key used in the curl quest
    xp            INTEGER NOT NULL DEFAULT 0,
    intro_done    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── P1 requirement: the calls table ──────────────────────────────────────
-- In the game this is the "Field Radio" log.
CREATE TABLE IF NOT EXISTS calls (
    id         SERIAL PRIMARY KEY,
    caller     TEXT NOT NULL,
    summary    TEXT NOT NULL,
    player_id  INTEGER REFERENCES players(id) ON DELETE SET NULL,  -- who sent it (if they used a Field Key)
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Game content (filled by seed.py from the content/ folder) ────────────
CREATE TABLE IF NOT EXISTS regions (
    slug        TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    week        TEXT NOT NULL,
    tagline     TEXT NOT NULL,
    description TEXT NOT NULL,
    order_idx   INTEGER NOT NULL,
    is_open     BOOLEAN NOT NULL DEFAULT FALSE   -- content ready to play?
);

CREATE TABLE IF NOT EXISTS badges (
    slug        TEXT PRIMARY KEY,
    region_slug TEXT NOT NULL REFERENCES regions(slug),
    name        TEXT NOT NULL,
    description TEXT NOT NULL,
    xp_bonus    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS quests (
    slug        TEXT PRIMARY KEY,
    region_slug TEXT NOT NULL REFERENCES regions(slug),
    title       TEXT NOT NULL,
    description TEXT NOT NULL,
    kind        TEXT NOT NULL,          -- intro | tour | curl | duel
    xp_reward   INTEGER NOT NULL,
    order_idx   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS codex_entries (
    slug        TEXT PRIMARY KEY,
    region_slug TEXT NOT NULL REFERENCES regions(slug),
    title       TEXT NOT NULL,
    category    TEXT NOT NULL,
    analogy     TEXT NOT NULL,
    body        TEXT NOT NULL,
    link_label  TEXT,
    link_url    TEXT,
    unlock_rule TEXT NOT NULL,          -- 'visit' (open a building) or 'quest:<quest slug>'
    order_idx   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS duel_questions (
    slug        TEXT PRIMARY KEY,
    request     TEXT NOT NULL,          -- e.g. "POST /calls"
    situation   TEXT NOT NULL,
    answer      INTEGER NOT NULL,       -- the correct status code
    explanation TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS field_notes (
    slug        TEXT PRIMARY KEY,
    region_slug TEXT NOT NULL REFERENCES regions(slug),
    author      TEXT NOT NULL,
    role        TEXT NOT NULL,
    body        TEXT NOT NULL
);

-- ─── Player progress ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS player_quests (
    player_id    INTEGER REFERENCES players(id) ON DELETE CASCADE,
    quest_slug   TEXT REFERENCES quests(slug) ON DELETE CASCADE,
    completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (player_id, quest_slug)
);

CREATE TABLE IF NOT EXISTS player_badges (
    player_id  INTEGER REFERENCES players(id) ON DELETE CASCADE,
    badge_slug TEXT REFERENCES badges(slug) ON DELETE CASCADE,
    earned_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (player_id, badge_slug)
);

CREATE TABLE IF NOT EXISTS player_codex (
    player_id   INTEGER REFERENCES players(id) ON DELETE CASCADE,
    entry_slug  TEXT REFERENCES codex_entries(slug) ON DELETE CASCADE,
    unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (player_id, entry_slug)
);

-- Things that just happened to a player (XP, level up, badge...).
-- The frontend polls these and plays the celebration animations.
CREATE TABLE IF NOT EXISTS player_events (
    id         SERIAL PRIMARY KEY,
    player_id  INTEGER REFERENCES players(id) ON DELETE CASCADE,
    kind       TEXT NOT NULL,           -- xp | level_up | badge | codex
    payload    JSONB NOT NULL,
    seen       BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_events_unseen ON player_events (player_id) WHERE NOT seen;
CREATE INDEX IF NOT EXISTS idx_calls_created ON calls (created_at DESC);
