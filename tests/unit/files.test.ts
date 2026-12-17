import { afterEach, describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isLuauFileName, parseLibraryExport, readScriptFiles, sanitizeFileName, writeFileAtomic } from '../../src/main/files'

const dirs: string[] = []
function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'lucid-files-test-'))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('sanitizeFileName', () => {
  it('removes characters Windows forbids and collapses whitespace', () => {
    expect(sanitizeFileName('a/b\\c:d*e?f"g<h>i|j')).toBe('a b c d e f g h i j')
    expect(sanitizeFileName('  My   Script  ')).toBe('My Script')
    expect(sanitizeFileName('trailing dots... ')).toBe('trailing dots')
  })
  it('falls back when nothing usable remains', () => {
    expect(sanitizeFileName('   ')).toBe('script')
    expect(sanitizeFileName('???', 'fallback')).toBe('fallback')
  })
  it('caps the length', () => {
    expect(sanitizeFileName('x'.repeat(300)).length).toBe(100)
  })
})

describe('isLuauFileName', () => {
  it('accepts .lua and .luau in any case', () => {
    expect(isLuauFileName('a.luau')).toBe(true)
    expect(isLuauFileName('A.LUA')).toBe(true)
    expect(isLuauFileName('a.txt')).toBe(false)
    expect(isLuauFileName('lua')).toBe(false)
  })
})

describe('writeFileAtomic', () => {
  it('writes the file, creates parent folders and leaves no temp files behind', () => {
    const dir = tempDir()
    const target = join(dir, 'nested', 'deep', 'script.luau')
    writeFileAtomic(target, 'print("hello")')
    expect(readFileSync(target, 'utf8')).toBe('print("hello")')
    const siblings = readdirSync(join(dir, 'nested', 'deep'))
    expect(siblings).toEqual(['script.luau'])
  })

  it('overwrites an existing file completely', () => {
    const dir = tempDir()
    const target = join(dir, 'file.luau')
    writeFileAtomic(target, 'a very long original content that is longer than the replacement')
    writeFileAtomic(target, 'short')
    expect(readFileSync(target, 'utf8')).toBe('short')
    expect(readdirSync(dir)).toEqual(['file.luau'])
  })

  it('propagates errors instead of half-writing the target', () => {
    const dir = tempDir()
    const blockingFile = join(dir, 'blocker')
    writeFileSync(blockingFile, 'i am a file')
    // Parent "folder" is a file, so creating the nested target must throw and leave nothing behind.
    expect(() => writeFileAtomic(join(blockingFile, 'x.luau'), 'data')).toThrow()
    expect(existsSync(join(dir, 'x.luau'))).toBe(false)
  })
})

describe('readScriptFiles', () => {
  it('reads Luau files, normalises BOM and line endings, and explains every skip', () => {
    const dir = tempDir()
    const good = join(dir, 'Good.luau')
    writeFileSync(good, '\uFEFFprint("hi")\r\nprint("again")\r\n', 'utf8')
    writeFileSync(join(dir, 'legacy.lua'), 'return 1', 'utf8')
    writeFileSync(join(dir, 'notes.txt'), 'not a script', 'utf8')
    writeFileSync(join(dir, 'binary.luau'), Buffer.from([0x70, 0x72, 0x00, 0x69]))
    writeFileSync(join(dir, 'huge.lua'), 'x'.repeat(2 * 1024 * 1024 + 10), 'utf8')

    const { files, skipped } = readScriptFiles([
      good,
      join(dir, 'legacy.lua'),
      join(dir, 'notes.txt'),
      join(dir, 'binary.luau'),
      join(dir, 'huge.lua'),
      join(dir, 'does-not-exist.luau')
    ])

    expect(files.map((f) => f.fileName)).toEqual(['Good.luau', 'legacy.lua'])
    expect(files[0].content).toBe('print("hi")\nprint("again")\n')
    expect(files[0].size).toBe(Buffer.byteLength(readFileSync(good)))
    expect(files[1].content).toBe('return 1')

    const reasons = Object.fromEntries(skipped.map((s) => [s.fileName, s.reason]))
    expect(reasons['notes.txt']).toMatch(/Not a \.lua or \.luau file/)
    expect(reasons['binary.luau']).toMatch(/Binary content/)
    expect(reasons['huge.lua']).toMatch(/Larger than/)
    expect(reasons['does-not-exist.luau']).toMatch(/Unreadable/)
  })
})

describe('parseLibraryExport', () => {
  const minimal = {
    format: 'lucid-library-export',
    version: 1,
    exportedAt: '2026-01-01T00:00:00.000Z',
    folders: [{ id: 'f1', name: 'Combat', parentId: null, sortOrder: 1, createdAt: 1, updatedAt: 2 }],
    scripts: [{ id: 's1', title: 'Sword', folderId: 'f1', language: 'luau', content: 'return 1', description: 'd', tags: ['weapon'], favorite: true, createdAt: 1, updatedAt: 2, openedAt: null }]
  }

  it('parses a valid export and normalises fields', () => {
    const parsed = parseLibraryExport(JSON.stringify(minimal))
    expect(parsed.folders).toHaveLength(1)
    expect(parsed.scripts[0]).toMatchObject({ id: 's1', title: 'Sword', folderId: 'f1', favorite: true, tags: ['weapon'] })
  })

  it('rejects invalid JSON and foreign files', () => {
    expect(() => parseLibraryExport('{oops')).toThrow(/not valid JSON/)
    expect(() => parseLibraryExport(JSON.stringify({ format: 'other', version: 1, folders: [], scripts: [] }))).toThrow(/not a Lucid library export/)
    expect(() => parseLibraryExport(JSON.stringify({ format: 'lucid-library-export', version: 2, folders: [], scripts: [] }))).toThrow(/not a Lucid library export/)
    expect(() => parseLibraryExport(JSON.stringify({ format: 'lucid-library-export', version: 1 }))).toThrow(/missing its scripts or folders/)
  })

  it('drops malformed entries and coerces optional fields safely', () => {
    const messy = {
      format: 'lucid-library-export',
      version: 1,
      folders: [{ id: 'ok', name: 'Fine' }, { name: 'no id' }, null],
      scripts: [{ id: 'a', title: 'T', content: 42, tags: 'not-an-array', favorite: 1 }, { title: 'missing id' }, null]
    }
    const parsed = parseLibraryExport(JSON.stringify(messy))
    expect(parsed.folders.map((f) => f.name)).toEqual(['Fine'])
    expect(parsed.scripts).toHaveLength(1)
    expect(parsed.scripts[0]).toMatchObject({ id: 'a', content: '', tags: [], favorite: true })
  })
})
