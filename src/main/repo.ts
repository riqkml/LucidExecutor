import { randomUUID } from 'node:crypto'
import type { Db } from './db'
import { transaction } from './db'
import { hydrateSettings, parseJsonSafe, sanitizeSettingsPatch } from '@shared/settings-schema'
import type {
  FolderRecord,
  LibraryExport,
  LibraryStats,
  RunRecord,
  ScriptCreateInput,
  ScriptQuery,
  ScriptRecord,
  ScriptSummary,
  ScriptUpdateInput,
  SessionState,
  Settings,
  SettingsPatch
} from '@shared/types'

/* --------------------------------- helpers -------------------------------- */

export function newId(): string {
  return randomUUID().replace(/-/g, '').slice(0, 16)
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`)
}

function parseTags(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((t) => String(t)).filter(Boolean)
  if (typeof raw !== 'string') return []
  const parsed = parseJsonSafe<unknown>(raw, [])
  if (!Array.isArray(parsed)) return []
  return parsed.map((t) => String(t)).filter(Boolean)
}

function normalizeTags(tags: unknown): string {
  const list = Array.isArray(tags) ? tags : parseTags(tags)
  const cleaned = Array.from(
    new Set(
      list
        .map((t) => String(t).trim().toLowerCase().replace(/\s+/g, '-'))
        .filter((t) => t.length > 0)
        .map((t) => t.slice(0, 24))
    )
  ).slice(0, 12)
  return JSON.stringify(cleaned)
}

/* ---------------------------------- rows ---------------------------------- */

interface ScriptRow {
  id: string
  title: string
  folder_id: string | null
  language: string
  content: string
  description: string
  tags: string
  favorite: number
  created_at: number
  updated_at: number
  opened_at: number | null
  size?: number
  line_count?: number
}

interface FolderRow {
  id: string
  name: string
  parent_id: string | null
  sort_order: number
  created_at: number
  updated_at: number
}

const SUMMARY_COLUMNS = `
  id, title, folder_id, language, description, tags, favorite, created_at, updated_at, opened_at,
  CAST(length(CAST(content AS BLOB)) AS INTEGER) AS size,
  CASE WHEN content = '' THEN 0 ELSE length(content) - length(replace(content, char(10), '')) + 1 END AS line_count
`

function toSummary(row: ScriptRow): ScriptSummary {
  return {
    id: row.id,
    title: row.title,
    folderId: row.folder_id ?? null,
    language: 'luau',
    description: row.description ?? '',
    tags: parseTags(row.tags),
    favorite: Boolean(row.favorite),
    size: Number(row.size ?? 0),
    lineCount: Number(row.line_count ?? 0),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    openedAt: row.opened_at === null || row.opened_at === undefined ? null : Number(row.opened_at)
  }
}

function toRecord(row: ScriptRow): ScriptRecord {
  return { ...toSummary(row), content: row.content }
}

function toFolder(row: FolderRow): FolderRecord {
  return {
    id: row.id,
    name: row.name,
    parentId: row.parent_id ?? null,
    sortOrder: Number(row.sort_order),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at)
  }
}

/* --------------------------------- scripts -------------------------------- */

const SORT_COLUMNS: Record<NonNullable<ScriptQuery['sort']>, string> = {
  updated: 'updated_at',
  created: 'created_at',
  title: 'title COLLATE NOCASE',
  opened: 'COALESCE(opened_at, 0)'
}

export function listScripts(db: Db, query: ScriptQuery = {}): ScriptSummary[] {
  const where: string[] = []
  const params: Array<string | number> = []
  const search = (query.search ?? '').trim()

  if (search) {
    const like = `%${escapeLike(search)}%`
    where.push(
      `(title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\' OR content LIKE ? ESCAPE '\\' OR tags LIKE ? ESCAPE '\\')`
    )
    params.push(like, like, like, like)
  }
  if (query.folderId && query.folderId !== 'all') {
    where.push('folder_id = ?')
    params.push(query.folderId)
  }
  if (query.favoriteOnly) where.push('favorite = 1')

  const sort = SORT_COLUMNS[query.sort ?? 'updated'] ?? SORT_COLUMNS.updated
  const direction = query.direction === 'asc' ? 'ASC' : 'DESC'
  const sql = `SELECT ${SUMMARY_COLUMNS} FROM scripts ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY ${sort} ${direction}`
  const rows = db.prepare(sql).all(...params) as unknown as ScriptRow[]
  return rows.map(toSummary)
}

export function getScript(db: Db, id: string): ScriptRecord | null {
  const row = db.prepare(`SELECT ${SUMMARY_COLUMNS}, content FROM scripts WHERE id = ?`).get(id) as unknown as
    | ScriptRow
    | undefined
  return row ? toRecord(row) : null
}

function nextUntitledTitle(db: Db): string {
  const base = 'Untitled Script'
  const rows = db.prepare(`SELECT title FROM scripts WHERE title LIKE ? ESCAPE '\\'`).all(`${escapeLike(base)}%`) as unknown as Array<{
    title: string
  }>
  const taken = new Set(rows.map((r) => r.title))
  if (!taken.has(base)) return base
  for (let n = 2; n < 10_000; n++) {
    const candidate = `${base} ${n}`
    if (!taken.has(candidate)) return candidate
  }
  return `${base} ${Date.now()}`
}

export function createScript(db: Db, input: ScriptCreateInput = {}): ScriptRecord {
  const now = Date.now()
  return transaction(db, () => {
    const id = newId()
    const title = (input.title ?? '').trim() || nextUntitledTitle(db)
    let folderId: string | null = input.folderId ?? null
    if (folderId && !db.prepare('SELECT 1 AS ok FROM folders WHERE id = ?').get(folderId)) folderId = null
    db.prepare(
      `INSERT INTO scripts (id, title, folder_id, language, content, description, tags, favorite, created_at, updated_at, opened_at)
       VALUES (?, ?, ?, 'luau', ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      title.slice(0, 160),
      folderId,
      input.content ?? '',
      (input.description ?? '').slice(0, 2000),
      normalizeTags(input.tags),
      input.favorite ? 1 : 0,
      now,
      now,
      now
    )
    return getScript(db, id) as ScriptRecord
  })
}

export function updateScript(db: Db, id: string, patch: ScriptUpdateInput): ScriptRecord | null {
  const existing = getScript(db, id)
  if (!existing) return null
  const sets: string[] = []
  const params: Array<string | number | null> = []
  const now = Date.now()

  if (patch.title !== undefined) {
    const title = patch.title.trim().slice(0, 160)
    if (title) {
      sets.push('title = ?')
      params.push(title)
    }
  }
  if (patch.content !== undefined) {
    sets.push('content = ?')
    params.push(patch.content)
  }
  if (patch.description !== undefined) {
    sets.push('description = ?')
    params.push(patch.description.slice(0, 2000))
  }
  if (patch.tags !== undefined) {
    sets.push('tags = ?')
    params.push(normalizeTags(patch.tags))
  }
  if (patch.favorite !== undefined) {
    sets.push('favorite = ?')
    params.push(patch.favorite ? 1 : 0)
  }
  if (patch.folderId !== undefined) {
    let folderId = patch.folderId
    if (folderId && !db.prepare('SELECT 1 AS ok FROM folders WHERE id = ?').get(folderId)) folderId = null
    sets.push('folder_id = ?')
    params.push(folderId)
  }
  if (patch.touchOpened) {
    sets.push('opened_at = ?')
    params.push(now)
  }

  const contentChanged = patch.content !== undefined && patch.content !== existing.content
  const metadataChanged =
    patch.title !== undefined ||
    patch.description !== undefined ||
    patch.tags !== undefined ||
    patch.favorite !== undefined ||
    patch.folderId !== undefined

  if (sets.length === 0) return existing
  if (contentChanged || metadataChanged) {
    sets.push('updated_at = ?')
    params.push(now)
  }
  db.prepare(`UPDATE scripts SET ${sets.join(', ')} WHERE id = ?`).run(...params, id)
  return getScript(db, id)
}

export function deleteScript(db: Db, id: string): boolean {
  const result = db.prepare('DELETE FROM scripts WHERE id = ?').run(id)
  return Number(result.changes) > 0
}

export function duplicateScript(db: Db, id: string): ScriptRecord | null {
  const original = getScript(db, id)
  if (!original) return null
  const now = Date.now()
  return transaction(db, () => {
    const copyId = newId()
    const title = `${original.title} (copy)`.slice(0, 160)
    db.prepare(
      `INSERT INTO scripts (id, title, folder_id, language, content, description, tags, favorite, created_at, updated_at, opened_at)
       VALUES (?, ?, ?, 'luau', ?, ?, ?, 0, ?, ?, NULL)`
    ).run(copyId, title, original.folderId, original.content, original.description, JSON.stringify(original.tags), now, now)
    return getScript(db, copyId) as ScriptRecord
  })
}

export function toggleFavorite(db: Db, id: string): ScriptRecord | null {
  const existing = getScript(db, id)
  if (!existing) return null
  return updateScript(db, id, { favorite: !existing.favorite })
}

export function libraryStats(db: Db): LibraryStats {
  const row = db.prepare(
    `SELECT COUNT(*) AS scripts,
            COALESCE(SUM(CAST(length(CAST(content AS BLOB)) AS INTEGER)), 0) AS bytes,
            COALESCE(SUM(favorite), 0) AS favorites
     FROM scripts`
  ).get() as unknown as { scripts: number; bytes: number; favorites: number }
  const folders = db.prepare('SELECT COUNT(*) AS folders FROM folders').get() as unknown as { folders: number }
  return {
    scripts: Number(row.scripts),
    bytes: Number(row.bytes),
    favorites: Number(row.favorites),
    folders: Number(folders.folders),
    languages: { luau: Number(row.scripts) }
  }
}

/* --------------------------------- folders -------------------------------- */

export function listFolders(db: Db): FolderRecord[] {
  const rows = db.prepare('SELECT * FROM folders ORDER BY sort_order ASC, name COLLATE NOCASE ASC').all() as unknown as FolderRow[]
  return rows.map(toFolder)
}

export function createFolder(db: Db, name: string, parentId: string | null = null): FolderRecord {
  const now = Date.now()
  const id = newId()
  const clean = name.trim().slice(0, 60) || 'New Folder'
  let parent: string | null = parentId
  if (parent && !db.prepare('SELECT 1 AS ok FROM folders WHERE id = ?').get(parent)) parent = null
  const order = db.prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM folders').get() as unknown as { next: number }
  db.prepare('INSERT INTO folders (id, name, parent_id, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    id,
    clean,
    parent,
    Number(order.next),
    now,
    now
  )
  return toFolder(db.prepare('SELECT * FROM folders WHERE id = ?').get(id) as unknown as FolderRow)
}

export function renameFolder(db: Db, id: string, name: string): FolderRecord | null {
  const clean = name.trim().slice(0, 60)
  if (!clean) return null
  const result = db.prepare('UPDATE folders SET name = ?, updated_at = ? WHERE id = ?').run(clean, Date.now(), id)
  if (Number(result.changes) === 0) return null
  return toFolder(db.prepare('SELECT * FROM folders WHERE id = ?').get(id) as unknown as FolderRow)
}

/** Deletes a folder; its scripts and child folders move up to the deleted folder's parent. */
export function deleteFolder(db: Db, id: string): boolean {
  return transaction(db, () => {
    const folder = db.prepare('SELECT * FROM folders WHERE id = ?').get(id) as unknown as FolderRow | undefined
    if (!folder) return false
    db.prepare('UPDATE scripts SET folder_id = ? WHERE folder_id = ?').run(folder.parent_id, id)
    db.prepare('UPDATE folders SET parent_id = ? WHERE parent_id = ?').run(folder.parent_id, id)
    const result = db.prepare('DELETE FROM folders WHERE id = ?').run(id)
    return Number(result.changes) > 0
  })
}

/* --------------------------------- settings ------------------------------- */

export function getSettings(db: Db): Settings {
  const rows = db.prepare('SELECT key, value FROM settings').all() as unknown as Array<{ key: string; value: string }>
  const raw: Record<string, unknown> = {}
  for (const row of rows) {
    if (row.key.startsWith('__')) continue
    raw[row.key] = parseJsonSafe<unknown>(row.value, undefined)
  }
  return hydrateSettings(raw as Partial<Settings>)
}

function writeSetting(db: Db, key: string, value: unknown): void {
  db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, JSON.stringify(value))
}

export function setSettings(db: Db, patch: SettingsPatch): Settings {
  const next = sanitizeSettingsPatch(getSettings(db), patch)
  transaction(db, () => {
    for (const [key, value] of Object.entries(next)) {
      if (key === 'lastView' && !(key in patch)) continue
      writeSetting(db, key, value)
    }
  })
  return next
}

export function resetSettings(db: Db): Settings {
  transaction(db, () => {
    // Escape the underscores: LIKE '__%' would otherwise match every key of length >= 2.
    db.prepare("DELETE FROM settings WHERE key NOT LIKE '\\_\\_%' ESCAPE '\\'").run()
  })
  return getSettings(db)
}

/* --------------------------------- session -------------------------------- */

export function getSession(db: Db): SessionState {
  const row = db.prepare("SELECT value FROM settings WHERE key = '__session'").get() as unknown as { value: string } | undefined
  const parsed = parseJsonSafe<Partial<SessionState>>(row?.value, {})
  const openTabs = Array.isArray(parsed.openTabs) ? parsed.openTabs.filter((t): t is string => typeof t === 'string') : []
  const activeTabId = typeof parsed.activeTabId === 'string' && openTabs.includes(parsed.activeTabId) ? parsed.activeTabId : null
  return { openTabs, activeTabId, cursorLine: parsed.cursorLine, cursorColumn: parsed.cursorColumn }
}

export function setSession(db: Db, session: SessionState): SessionState {
  const clean: SessionState = {
    openTabs: Array.from(new Set(session.openTabs.filter((t) => typeof t === 'string'))).slice(0, 50),
    activeTabId: session.activeTabId ?? null,
    cursorLine: session.cursorLine,
    cursorColumn: session.cursorColumn
  }
  if (clean.activeTabId && !clean.openTabs.includes(clean.activeTabId)) clean.activeTabId = null
  writeSetting(db, '__session', clean)
  return clean
}

/* ----------------------------------- runs --------------------------------- */

export function addRun(db: Db, run: RunRecord): void {
  transaction(db, () => {
    db.prepare(
      'INSERT INTO runs (id, script_id, script_title, mode, status, started_at, duration_ms, output, problem_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      run.id || newId(),
      run.scriptId,
      run.scriptTitle,
      run.mode,
      run.status,
      run.startedAt,
      run.durationMs,
      run.output.slice(0, 100_000),
      run.problemCount
    )
    db.prepare('DELETE FROM runs WHERE id NOT IN (SELECT id FROM runs ORDER BY started_at DESC LIMIT 200)').run()
  })
}

export function listRuns(db: Db, limit = 50): RunRecord[] {
  const rows = db.prepare('SELECT * FROM runs ORDER BY started_at DESC LIMIT ?').all(limit) as unknown as Array<{
    id: string
    script_id: string | null
    script_title: string
    mode: string
    status: string
    started_at: number
    duration_ms: number
    output: string
    problem_count: number
  }>
  return rows.map((r) => ({
    id: r.id,
    scriptId: r.script_id ?? null,
    scriptTitle: r.script_title,
    mode: r.mode === 'check' ? 'check' : 'run',
    status: r.status as RunRecord['status'],
    startedAt: Number(r.started_at),
    durationMs: Number(r.duration_ms),
    output: r.output ?? '',
    problemCount: Number(r.problem_count)
  }))
}

export function clearRuns(db: Db): void {
  db.prepare('DELETE FROM runs').run()
}

/* ------------------------------- diagnostics ------------------------------ */

export interface DbHealth {
  path: string
  ok: boolean
  tables: Array<{ name: string; rows: number }>
  sizeBytes: number
  error?: string
}

export function databaseHealth(db: Db, dbPath: string, fileSizeBytes: number): DbHealth {
  try {
    const names = ['scripts', 'folders', 'settings', 'runs']
    const tables = names.map((name) => {
      const row = db.prepare(`SELECT COUNT(*) AS c FROM ${name}`).get() as unknown as { c: number }
      return { name, rows: Number(row.c) }
    })
    return { path: dbPath, ok: true, tables, sizeBytes: fileSizeBytes }
  } catch (error) {
    return { path: dbPath, ok: false, tables: [], sizeBytes: fileSizeBytes, error: String(error) }
  }
}

/* ----------------------------- library export ----------------------------- */

/** Assembles the portable JSON export of the whole library. */
export function buildLibraryExport(db: Db): LibraryExport {
  const folders = listFolders(db)
  const summaries = listScripts(db, { sort: 'created', direction: 'asc' })
  const scripts = summaries
    .map((s) => getScript(db, s.id))
    .filter((s): s is ScriptRecord => s !== null)
  return { format: 'lucid-library-export', version: 1, exportedAt: new Date().toISOString(), folders, scripts }
}

/** Merges an export into the database. Existing ids are remapped so nothing is overwritten. */
export function importLibraryExport(db: Db, data: LibraryExport): { importedScripts: number; importedFolders: number } {
  return transaction(db, () => {
    const now = Date.now()
    const folderMap = new Map<string, string>()
    const existingFolders = new Set(listFolders(db).map((f) => f.id))

    // First pass: reserve ids for every folder in the export.
    for (const folder of data.folders) {
      folderMap.set(folder.id, existingFolders.has(folder.id) ? newId() : folder.id)
    }
    for (const folder of data.folders) {
      const newFolderId = folderMap.get(folder.id) as string
      const parentId = folder.parentId ? (folderMap.get(folder.parentId) ?? null) : null
      db.prepare(
        'INSERT INTO folders (id, name, parent_id, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(newFolderId, folder.name.slice(0, 60) || 'Folder', parentId, Number(folder.sortOrder) || 0, now, now)
    }

    let importedScripts = 0
    for (const script of data.scripts) {
      const id = getScript(db, script.id) ? newId() : script.id
      const folderId = script.folderId ? (folderMap.get(script.folderId) ?? null) : null
      db.prepare(
        `INSERT INTO scripts (id, title, folder_id, language, content, description, tags, favorite, created_at, updated_at, opened_at)
         VALUES (?, ?, ?, 'luau', ?, ?, ?, ?, ?, ?, NULL)`
      ).run(
        id,
        String(script.title).slice(0, 160) || 'Imported script',
        folderId,
        typeof script.content === 'string' ? script.content : '',
        String(script.description ?? '').slice(0, 2000),
        JSON.stringify(Array.isArray(script.tags) ? script.tags.map((t) => String(t).toLowerCase()).slice(0, 12) : []),
        script.favorite ? 1 : 0,
        now,
        now
      )
      importedScripts++
    }
    return { importedScripts, importedFolders: data.folders.length }
  })
}
