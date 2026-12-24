CREATE TABLE IF NOT EXISTS gift_settings (
 id TEXT PRIMARY KEY, greeting_title TEXT NOT NULL, greeting_body TEXT NOT NULL, signature TEXT NOT NULL, video_key TEXT NOT NULL DEFAULT ''
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS gift_opened (
 member_id TEXT PRIMARY KEY, opened_at TEXT NOT NULL
);
