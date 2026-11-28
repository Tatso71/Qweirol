-- Schema iniziale della memoria locale. Eseguire una volta su un database vuoto.
PRAGMA foreign_keys = ON;
BEGIN;

CREATE TABLE characters (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    prompt TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Una revisione può essere un concept, una reference o una fase 3D.
-- asset_path punta al file sul disco, relativo alla cartella del database.
CREATE TABLE revisions (
    id INTEGER PRIMARY KEY,
    character_id INTEGER NOT NULL REFERENCES characters(id),
    parent_id INTEGER,
    stage TEXT NOT NULL,
    prompt TEXT,
    asset_path TEXT NOT NULL,
    approved_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (character_id, id),
    FOREIGN KEY (character_id, parent_id) REFERENCES revisions(character_id, id)
);

CREATE TABLE feedback (
    id INTEGER PRIMARY KEY,
    character_id INTEGER NOT NULL,
    revision_id INTEGER NOT NULL,
    result_revision_id INTEGER,
    area TEXT,
    request TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (character_id, revision_id) REFERENCES revisions(character_id, id),
    FOREIGN KEY (character_id, result_revision_id) REFERENCES revisions(character_id, id)
);

-- character_id nullo indica una preferenza riutilizzabile tra personaggi.
CREATE TABLE preferences (
    id INTEGER PRIMARY KEY,
    character_id INTEGER REFERENCES characters(id),
    instruction TEXT NOT NULL,
    approved_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE preference_evidence (
    preference_id INTEGER NOT NULL REFERENCES preferences(id) ON DELETE CASCADE,
    feedback_id INTEGER NOT NULL REFERENCES feedback(id),
    PRIMARY KEY (preference_id, feedback_id)
);

PRAGMA user_version = 1;
COMMIT;
