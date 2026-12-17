import { BrowserWindow, dialog } from 'electron'
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { LIMITS, LUAU_EXTENSIONS } from '@shared/defaults'
import type { ExportResult, ImportedFile, ImportResult, LibraryExport } from '@shared/types'

const TEXT_ENCODINGS = ['utf8', 'utf-8'] as const

/** Removes characters Windows forbids in file names and collapses whitespace. */
export function sanitizeFileName(name: string, fallback = 'script'): string {
  const cleaned = name
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/g, '')
    .slice(0, 100)
  return cleaned || fallback
}

/**
 * Crash-safe write: the data is fully written and flushed to a temp file in the same
 * directory, then renamed over the target. A crash can never leave a half-written target.
 */
export function writeFileAtomic(target: string, data: string): void {
  mkdirSync(dirname(target), { recursive: true })
  const temp = join(dirname(target), `.${basename(target)}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`)
  try {
    writeFileSync(temp, data, { encoding: 'utf8' })
    renameSync(temp, target)
  } catch (error) {
    try {
      if (existsSync(temp)) unlinkSync(temp)
    } catch {
      /* ignore cleanup failure, surface the original error */
    }
    throw error
  }
}

export function isLuauFileName(fileName: string): boolean {
  return (LUAU_EXTENSIONS as readonly string[]).includes(extname(fileName).toLowerCase())
}

/** Reads script files from disk, enforcing size + count limits and decoding UTF-8. */
export function readScriptFiles(paths: string[]): { files: ImportedFile[]; skipped: Array<{ fileName: string; reason: string }> } {
  const files: ImportedFile[] = []
  const skipped: Array<{ fileName: string; reason: string }> = []
  for (const filePath of paths.slice(0, LIMITS.maxImportedFiles)) {
    const fileName = basename(filePath)
    try {
      if (!isLuauFileName(fileName)) {
        skipped.push({ fileName, reason: 'Not a .lua or .luau file' })
        continue
      }
      const stat = statSync(filePath)
      if (!stat.isFile()) {
        skipped.push({ fileName, reason: 'Not a regular file' })
        continue
      }
      if (stat.size > LIMITS.maxImportedFileBytes) {
        skipped.push({ fileName, reason: `Larger than ${Math.round(LIMITS.maxImportedFileBytes / 1024)} KB` })
        continue
      }
      const buffer = readFileSync(filePath)
      if (buffer.includes(0)) {
        skipped.push({ fileName, reason: 'Binary content (contains NUL bytes)' })
        continue
      }
      const content = buffer.toString(TEXT_ENCODINGS[0]).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')
      files.push({ fileName, content, size: buffer.byteLength })
    } catch (error) {
      skipped.push({ fileName, reason: `Unreadable: ${String(error)}` })
    }
  }
  if (paths.length > LIMITS.maxImportedFiles) {
    skipped.push({ fileName: `${paths.length - LIMITS.maxImportedFiles} more files`, reason: `Only ${LIMITS.maxImportedFiles} files per import` })
  }
  return { files, skipped }
}

export async function pickAndImportScripts(win: BrowserWindow | null): Promise<ImportResult> {
  const options: Electron.OpenDialogOptions = {
    title: 'Import Luau scripts',
    buttonLabel: 'Import',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Luau scripts', extensions: ['luau', 'lua'] },
      { name: 'All files', extensions: ['*'] }
    ]
  }
  const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
  if (result.canceled || result.filePaths.length === 0) return { canceled: true, files: [], skipped: [] }
  const { files, skipped } = readScriptFiles(result.filePaths)
  return { canceled: false, files, skipped }
}

export async function pickAndExportScript(
  win: BrowserWindow | null,
  defaultTitle: string,
  content: string
): Promise<ExportResult> {
  const options: Electron.SaveDialogOptions = {
    title: 'Export script',
    buttonLabel: 'Export',
    defaultPath: `${sanitizeFileName(defaultTitle)}.luau`,
    filters: [
      { name: 'Luau script', extensions: ['luau'] },
      { name: 'Lua script', extensions: ['lua'] }
    ]
  }
  const result = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options)
  if (result.canceled || !result.filePath) return { canceled: true }
  try {
    writeFileAtomic(result.filePath, content)
    return { canceled: false, path: result.filePath }
  } catch (error) {
    return { canceled: false, error: `Could not write file: ${String(error)}` }
  }
}

export async function pickAndExportLibrary(win: BrowserWindow | null, data: LibraryExport): Promise<ExportResult> {
  const options: Electron.SaveDialogOptions = {
    title: 'Export library',
    buttonLabel: 'Export',
    defaultPath: `lucid-library-${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: 'Lucid library export', extensions: ['json'] }]
  }
  const result = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options)
  if (result.canceled || !result.filePath) return { canceled: true }
  try {
    writeFileAtomic(result.filePath, JSON.stringify(data, null, 2))
    return { canceled: false, path: result.filePath }
  } catch (error) {
    return { canceled: false, error: `Could not write export: ${String(error)}` }
  }
}

export function parseLibraryExport(text: string): LibraryExport {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('The selected file is not valid JSON.')
  }
  const data = raw as Partial<LibraryExport>
  if (!data || data.format !== 'lucid-library-export' || data.version !== 1) {
    throw new Error('The selected file is not a Lucid library export (format "lucid-library-export", version 1).')
  }
  if (!Array.isArray(data.scripts) || !Array.isArray(data.folders)) {
    throw new Error('The export is missing its scripts or folders list.')
  }
  const folders = data.folders
    .filter((f) => f && typeof f.id === 'string' && typeof f.name === 'string')
    .map((f) => ({
      id: String(f.id),
      name: String(f.name).slice(0, 60) || 'Folder',
      parentId: typeof f.parentId === 'string' ? f.parentId : null,
      sortOrder: Number.isFinite(Number(f.sortOrder)) ? Number(f.sortOrder) : 0,
      createdAt: Number.isFinite(Number(f.createdAt)) ? Number(f.createdAt) : Date.now(),
      updatedAt: Number.isFinite(Number(f.updatedAt)) ? Number(f.updatedAt) : Date.now()
    }))
  const scripts = data.scripts
    .filter((s) => s && typeof s.id === 'string' && typeof s.title === 'string')
    .map((s) => ({
      id: String(s.id),
      title: String(s.title).slice(0, 160) || 'Imported script',
      folderId: typeof s.folderId === 'string' ? s.folderId : null,
      language: 'luau' as const,
      content: typeof s.content === 'string' ? s.content : '',
      description: typeof s.description === 'string' ? s.description.slice(0, 2000) : '',
      tags: Array.isArray(s.tags) ? s.tags.map(String) : [],
      favorite: Boolean(s.favorite),
      size: 0,
      lineCount: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      openedAt: null
    }))
  return { format: 'lucid-library-export', version: 1, exportedAt: String(data.exportedAt ?? new Date().toISOString()), folders, scripts }
}

export async function pickAndReadLibrary(win: BrowserWindow | null): Promise<{ canceled: boolean; data?: LibraryExport; error?: string }> {
  const options: Electron.OpenDialogOptions = {
    title: 'Import library',
    buttonLabel: 'Import',
    properties: ['openFile'],
    filters: [{ name: 'Lucid library export', extensions: ['json'] }]
  }
  const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
  if (result.canceled || result.filePaths.length === 0) return { canceled: true }
  try {
    const stat = statSync(result.filePaths[0])
    if (stat.size > 50 * 1024 * 1024) return { canceled: false, error: 'The export is larger than 50 MB.' }
    const text = readFileSync(result.filePaths[0], 'utf8')
    return { canceled: false, data: parseLibraryExport(text) }
  } catch (error) {
    return { canceled: false, error: error instanceof Error ? error.message : String(error) }
  }
}
