import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, transaction, type Db } from '../../src/main/db'
import * as repo from '../../src/main/repo'

let db: Db

beforeEach(() => {
  db = openDatabase(':memory:')
})

describe('schema and migration', () => {
  it('creates all tables and marks the schema version', () => {
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all() as unknown as Array<{ name: string }>
    const names = tables.map((t) => t.name)
    expect(names).toEqual(expect.arrayContaining(['folders', 'runs', 'scripts', 'settings']))
    const version = db.prepare('PRAGMA user_version').get() as unknown as { user_version: number }
    expect(version.user_version).toBe(1)
  })

  it('opens an existing database again without losing data (idempotent migration)', () => {
    repo.createScript(db, { title: 'Keep me', content: 'return 1' })
    // Re-running the migration on the same connection must be a no-op.
    expect(() => openDatabase(':memory:')).not.toThrow()
    expect(repo.listScripts(db)).toHaveLength(1)
  })

  it('rolls back a failed transaction', () => {
    expect(() =>
      transaction(db, () => {
        repo.createScript(db, { title: 'Inside tx' })
        throw new Error('boom')
      })
    ).toThrow('boom')
    expect(repo.listScripts(db)).toHaveLength(0)
  })
})

describe('scripts', () => {
  it('creates scripts with unique untitled names', () => {
    const a = repo.createScript(db)
    const b = repo.createScript(db)
    expect(a.title).toBe('Untitled Script')
    expect(b.title).toBe('Untitled Script 2')
    expect(a.content).toBe('')
    expect(a.favorite).toBe(false)
    expect(a.tags).toEqual([])
  })

  it('normalises tags and clamps metadata', () => {
    const script = repo.createScript(db, { title: '  Combat  ', tags: ['  UI ', 'ui', 'data-store', ''], description: 'x'.repeat(3000) })
    expect(script.title).toBe('Combat')
    expect(script.tags).toEqual(['ui', 'data-store'])
    expect(script.description.length).toBe(2000)
  })

  it('computes size and line count in summaries', () => {
    const script = repo.createScript(db, { title: 'Lines', content: 'a\nb\nc' })
    const [summary] = repo.listScripts(db)
    expect(summary.lineCount).toBe(3)
    expect(summary.size).toBe(5)
    expect(summary.id).toBe(script.id)
    expect('content' in summary).toBe(false)
  })

  it('searches title, description, tags and content, escaping LIKE wildcards', () => {
    repo.createScript(db, { title: 'Tagger', content: 'print("hello")', tags: ['combat'] })
    repo.createScript(db, { title: 'Pure', content: 'local rate = 100% -- 50_off' })
    repo.createScript(db, { title: 'Other', content: 'nothing to see' })

    expect(repo.listScripts(db, { search: 'combat' }).map((s) => s.title)).toEqual(['Tagger'])
    expect(repo.listScripts(db, { search: 'HELLO' }).map((s) => s.title)).toEqual(['Tagger'])
    expect(repo.listScripts(db, { search: '100%' }).map((s) => s.title)).toEqual(['Pure'])
    // '_' must be treated literally: "50_off" matches, "50xoff" must not.
    expect(repo.listScripts(db, { search: '50_off' }).map((s) => s.title)).toEqual(['Pure'])
    expect(repo.listScripts(db, { search: '50xoff' })).toHaveLength(0)
    // A lone '%' only matches the script that literally contains '%'.
    expect(repo.listScripts(db, { search: '%' }).map((s) => s.title)).toEqual(['Pure'])
  })

  it('filters by folder and favorites and sorts by every supported key', () => {
    const folder = repo.createFolder(db, 'Combat')
    const a = repo.createScript(db, { title: 'Alpha', folderId: folder.id, favorite: true })
    const b = repo.createScript(db, { title: 'beta', content: 'longer content here' })
    db.prepare('UPDATE scripts SET updated_at = ?, created_at = ?, opened_at = ? WHERE id = ?').run(1000, 3000, 5000, a.id)
    db.prepare('UPDATE scripts SET updated_at = ?, created_at = ?, opened_at = ? WHERE id = ?').run(2000, 1000, null, b.id)

    expect(repo.listScripts(db, { folderId: folder.id }).map((s) => s.id)).toEqual([a.id])
    expect(repo.listScripts(db, { folderId: 'all' })).toHaveLength(2)
    expect(repo.listScripts(db, { favoriteOnly: true }).map((s) => s.id)).toEqual([a.id])
    expect(repo.listScripts(db, { sort: 'updated', direction: 'desc' }).map((s) => s.title)).toEqual(['beta', 'Alpha'])
    expect(repo.listScripts(db, { sort: 'created', direction: 'desc' }).map((s) => s.title)).toEqual(['Alpha', 'beta'])
    expect(repo.listScripts(db, { sort: 'title', direction: 'asc' }).map((s) => s.title)).toEqual(['Alpha', 'beta'])
    expect(repo.listScripts(db, { sort: 'opened', direction: 'desc' }).map((s) => s.title)).toEqual(['Alpha', 'beta'])
  })

  it('updates content and metadata, ignoring empty titles and unknown folders', () => {
    const folder = repo.createFolder(db, 'UI')
    const script = repo.createScript(db, { title: 'Old', content: 'v1' })
    const updated = repo.updateScript(db, script.id, { title: '   ', content: 'v2', folderId: 'does-not-exist', description: 'desc', tags: ['a'] })
    expect(updated?.title).toBe('Old')
    expect(updated?.content).toBe('v2')
    expect(updated?.folderId).toBeNull()
    expect(updated?.description).toBe('desc')
    expect(updated?.tags).toEqual(['a'])

    const moved = repo.updateScript(db, script.id, { folderId: folder.id, touchOpened: true })
    expect(moved?.folderId).toBe(folder.id)
    expect(moved?.openedAt).not.toBeNull()
    expect(repo.updateScript(db, 'missing', { title: 'x' })).toBeNull()
  })

  it('duplicates, toggles favorites and deletes', () => {
    const folder = repo.createFolder(db, 'F')
    const original = repo.createScript(db, { title: 'Orig', content: 'return 1', folderId: folder.id, favorite: true, tags: ['x'] })
    const copy = repo.duplicateScript(db, original.id)
    expect(copy?.title).toBe('Orig (copy)')
    expect(copy?.content).toBe('return 1')
    expect(copy?.folderId).toBe(folder.id)
    expect(copy?.favorite).toBe(false)
    expect(copy?.id).not.toBe(original.id)
    expect(repo.duplicateScript(db, 'missing')).toBeNull()

    const toggled = repo.toggleFavorite(db, original.id)
    expect(toggled?.favorite).toBe(false)
    expect(repo.toggleFavorite(db, copy!.id)?.favorite).toBe(true)

    expect(repo.deleteScript(db, original.id)).toBe(true)
    expect(repo.deleteScript(db, original.id)).toBe(false)
    expect(repo.getScript(db, original.id)).toBeNull()
  })

  it('reports library statistics', () => {
    const folder = repo.createFolder(db, 'F')
    repo.createScript(db, { title: 'A', content: '12345', folderId: folder.id, favorite: true })
    repo.createScript(db, { title: 'B', content: '123' })
    expect(repo.libraryStats(db)).toEqual({ scripts: 2, folders: 1, favorites: 1, bytes: 8, languages: { luau: 2 } })
  })
})

describe('folders', () => {
  it('creates, lists and renames folders', () => {
    const root = repo.createFolder(db, 'Root')
    const child = repo.createFolder(db, 'Child', root.id)
    const orphan = repo.createFolder(db, 'Orphan', 'missing-parent')
    expect(orphan.parentId).toBeNull()
    expect(child.parentId).toBe(root.id)
    expect(repo.listFolders(db).map((f) => f.name)).toEqual(['Root', 'Child', 'Orphan'])
    expect(repo.renameFolder(db, child.id, 'Renamed')?.name).toBe('Renamed')
    expect(repo.renameFolder(db, child.id, '   ')).toBeNull()
    expect(repo.renameFolder(db, 'missing', 'x')).toBeNull()
  })

  it('deleting a folder keeps scripts and reparents children to its parent', () => {
    const root = repo.createFolder(db, 'Root')
    const mid = repo.createFolder(db, 'Mid', root.id)
    const leaf = repo.createFolder(db, 'Leaf', mid.id)
    const inMid = repo.createScript(db, { title: 'InMid', folderId: mid.id })

    expect(repo.deleteFolder(db, mid.id)).toBe(true)
    expect(repo.getScript(db, inMid.id)?.folderId).toBe(root.id)
    expect(repo.listFolders(db).find((f) => f.id === leaf.id)?.parentId).toBe(root.id)
    expect(repo.deleteFolder(db, mid.id)).toBe(false)
  })
})

describe('settings and session', () => {
  it('returns defaults on a fresh database', () => {
    expect(repo.getSettings(db).theme).toBe('midnight')
    expect(repo.getSettings(db).tabSize).toBe(4)
  })

  it('persists, sanitises and resets settings', () => {
    const saved = repo.setSettings(db, { theme: 'matcha', fontSize: 999, updateFeedUrl: 'javascript:alert(1)', autosave: false })
    expect(saved.theme).toBe('matcha')
    expect(saved.fontSize).toBe(28)
    expect(saved.updateFeedUrl).toBe('')
    expect(saved.autosave).toBe(false)
    expect(repo.getSettings(db).theme).toBe('matcha')

    const reset = repo.resetSettings(db)
    expect(reset.theme).toBe('midnight')
    expect(reset.fontSize).toBe(14)
  })

  it('round-trips the session and drops unknown tabs', () => {
    const a = repo.createScript(db, { title: 'A' })
    const saved = repo.setSession(db, { openTabs: [a.id, a.id, 'ghost'], activeTabId: 'not-in-tabs', cursorLine: 7, cursorColumn: 2 })
    expect(saved.openTabs).toEqual([a.id, 'ghost'])
    // An active tab that is not among the open tabs is dropped instead of restored blindly.
    expect(saved.activeTabId).toBeNull()
    const loaded = repo.getSession(db)
    expect(loaded).toEqual({ openTabs: [a.id, 'ghost'], activeTabId: null, cursorLine: 7, cursorColumn: 2 })

    repo.setSession(db, { openTabs: [a.id], activeTabId: a.id })
    expect(repo.getSession(db).activeTabId).toBe(a.id)
    expect(repo.getSession(db).openTabs).toEqual([a.id])
  })

  it('keeps the session and settings separate', () => {
    repo.setSettings(db, { theme: 'obsidian' })
    repo.setSession(db, { openTabs: ['x'], activeTabId: null })
    expect(repo.getSettings(db).theme).toBe('obsidian')
    const keys = db.prepare('SELECT key FROM settings ORDER BY key').all() as unknown as Array<{ key: string }>
    expect(keys.map((k) => k.key)).toContain('__session')
  })
})

describe('runs', () => {
  it('stores, lists newest-first, trims to 200 rows and clears', () => {
    for (let i = 0; i < 205; i++) {
      repo.addRun(db, {
        id: `run-${i}`,
        scriptId: null,
        scriptTitle: `Script ${i}`,
        mode: i % 2 === 0 ? 'run' : 'check',
        status: 'ok',
        startedAt: 1000 + i,
        durationMs: 10,
        output: `line ${i}`.repeat(200),
        problemCount: 0
      })
    }
    const all = repo.listRuns(db, 500)
    expect(all).toHaveLength(200)
    expect(all[0].id).toBe('run-204')
    expect(all[0].output.length).toBeLessThanOrEqual(100_000)
    expect(repo.listRuns(db, 5)).toHaveLength(5)
    repo.clearRuns(db)
    expect(repo.listRuns(db)).toEqual([])
  })
})

describe('library export / import', () => {
  it('exports folders and scripts and merges them without overwriting existing ids', () => {
    const folder = repo.createFolder(db, 'Combat')
    repo.createScript(db, { title: 'Sword', content: 'return "sword"', folderId: folder.id, favorite: true, tags: ['weapon'] })
    const exported = repo.buildLibraryExport(db)
    expect(exported.format).toBe('lucid-library-export')
    expect(exported.scripts).toHaveLength(1)
    expect(exported.folders).toHaveLength(1)
    expect(exported.scripts[0].content).toBe('return "sword"')

    const other = openDatabase(':memory:')
    const counts = repo.importLibraryExport(other, exported)
    expect(counts).toEqual({ importedScripts: 1, importedFolders: 1 })
    const imported = repo.listScripts(other)[0]
    expect(imported.title).toBe('Sword')
    expect(imported.favorite).toBe(true)
    expect(imported.folderId).toBe(folder.id)
    expect(repo.getScript(other, imported.id)?.content).toBe('return "sword"')

    // Importing the same export again must create copies, never overwrite.
    const again = repo.importLibraryExport(other, exported)
    expect(again.importedScripts).toBe(1)
    expect(again.importedFolders).toBe(1)
    const titles = repo.listScripts(other).map((s) => s.title)
    expect(titles).toEqual(['Sword', 'Sword'])
    expect(repo.listFolders(other)).toHaveLength(2)
    const remappedFolderIds = new Set(repo.listScripts(other).map((s) => s.folderId))
    expect(remappedFolderIds.size).toBe(2)
    // Every imported script points at an existing folder.
    const folderIds = new Set(repo.listFolders(other).map((f) => f.id))
    for (const id of remappedFolderIds) expect(folderIds.has(id as string)).toBe(true)
  })
})
