-- The shared links' pictures (src/card.js): what each shows, and the picture once drawn.
CREATE TABLE IF NOT EXISTS shares (id TEXT PRIMARY KEY, code TEXT NOT NULL, ts INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS cards (id TEXT PRIMARY KEY, pic TEXT NOT NULL, png BLOB);
