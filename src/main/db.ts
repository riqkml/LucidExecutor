import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

export type Db = DatabaseSync

const SCHEMA_VERSION = 1

const SCHEMA_V1 = `
CREATE TABLE IF NOT EXISTS folders (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  parent_id TEXT REFERENCES folders(id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS scripts (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  folder_id TEXT REFERENCES folders(id) ON DELETE SET NULL,
  language TEXT NOT NULL DEFAULT 'luau',
  content TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '[]',
  favorite INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  opened_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_scripts_folder ON scripts(folder_id);
CREATE INDEX IF NOT EXISTS idx_scripts_updated ON scripts(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_scripts_favorite ON scripts(favorite);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY,
  script_id TEXT,
  script_title TEXT NOT NULL,
  mode TEXT NOT NULL,
  status TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  duration_ms INTEGER NOT NULL,
  output TEXT NOT NULL DEFAULT '',
  problem_count INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_runs_started ON runs(started_at DESC);
`

/**
 * Opens (creating when needed) the local SQLite database.
 * WAL journal + synchronous=FULL means a committed autosave survives a crash or power loss.
 */
export function openDatabase(dbPath: string): Db {
  if (dbPath !== ':memory:') {
    mkdirSync(dirname(dbPath), { recursive: true })
  }
  const db = new DatabaseSync(dbPath)
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;')
    db.exec('PRAGMA synchronous = FULL;')
  }
  db.exec('PRAGMA foreign_keys = ON;')
  db.exec('PRAGMA busy_timeout = 5000;')
  migrate(db)
  return db
}

export function migrate(db: Db): void {
  const row = db.prepare('PRAGMA user_version').get() as { user_version?: number } | undefined
  const current = Number(row?.user_version ?? 0)
  if (current >= SCHEMA_VERSION) return
  db.exec('BEGIN IMMEDIATE')
  try {
    if (current < 1) db.exec(SCHEMA_V1)
    db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

/** Nesting depth per connection, so repository functions can call each other inside a transaction. */
const txDepth = new WeakMap<Db, number>()

/**
 * Runs `fn` inside an IMMEDIATE transaction, rolling back on any throw.
 * Nested calls use SAVEPOINTs: an inner failure rolls back only the inner work and the
 * error propagates, which lets outer transactions decide whether to continue or abort.
 */
export function transaction<T>(db: Db, fn: () => T): T {
  const depth = txDepth.get(db) ?? 0

  if (depth > 0) {
    const savepoint = `lucid_sp_${depth}`
    db.exec(`SAVEPOINT ${savepoint}`)
    txDepth.set(db, depth + 1)
    try {
      const result = fn()
      db.exec(`RELEASE ${savepoint}`)
      return result
    } catch (error) {
      try {
        db.exec(`ROLLBACK TO ${savepoint}`)
        db.exec(`RELEASE ${savepoint}`)
      } catch {
        /* the savepoint may already have been rolled back by SQLite */
      }
      throw error
    } finally {
      txDepth.set(db, depth)
    }
  }

  db.exec('BEGIN IMMEDIATE')
  txDepth.set(db, 1)
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (error) {
    try {
      db.exec('ROLLBACK')
    } catch {
      /* the transaction may already have been rolled back by SQLite */
    }
    throw error
  } finally {
    txDepth.set(db, 0)
  }
}
