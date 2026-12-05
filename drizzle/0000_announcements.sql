CREATE TABLE IF NOT EXISTS announcements (id TEXT PRIMARY KEY, code TEXT NOT NULL, title TEXT NOT NULL, published_at TEXT NOT NULL, record_json TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS announcements_by_code ON announcements (code, published_at DESC);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS announcement_searches (query TEXT PRIMARY KEY, fetched_at TEXT NOT NULL, result_json TEXT NOT NULL);
