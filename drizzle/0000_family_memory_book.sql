CREATE TABLE IF NOT EXISTS members (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS invitations (
 code_hash TEXT PRIMARY KEY, member_id TEXT NOT NULL, scope TEXT NOT NULL, expires_at INTEGER NOT NULL, used_at INTEGER
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY, member_id TEXT NOT NULL, scope TEXT NOT NULL, expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS memories (
 key TEXT PRIMARY KEY, kind TEXT NOT NULL, title TEXT NOT NULL, caption TEXT NOT NULL DEFAULT '', creator_id TEXT NOT NULL,
 event_date TEXT NOT NULL, occasion TEXT NOT NULL DEFAULT 'Everyday', album TEXT NOT NULL DEFAULT '', audience TEXT NOT NULL DEFAULT 'all',
 unlock_date TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, content_type TEXT NOT NULL DEFAULT '', size INTEGER NOT NULL DEFAULT 0,
 status TEXT NOT NULL DEFAULT 'ready'
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS memory_state (
 member_id TEXT NOT NULL, memory_key TEXT NOT NULL, seen_at TEXT, favorite INTEGER NOT NULL DEFAULT 0, heart INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(member_id,memory_key)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_memories_date ON memories(event_date DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_memories_created ON memories(created_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_state_key ON memory_state(memory_key);
