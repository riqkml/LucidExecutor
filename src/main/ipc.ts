import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { CH } from '@shared/channels'
import { LIMITS } from '@shared/defaults'
import type {
  AnalyzeRequest,
  AnalyzeResult,
  AppInfo,
  ExportResult,
  FormatRequest,
  FormatResult,
  ImportScriptsResult,
  RunRecord,
  RunRequest,
  RunResult,
  ScriptCreateInput,
  ScriptQuery,
  ScriptRecord,
  ScriptSummary,
  ScriptUpdateInput,
  SessionState,
  Settings,
  SettingsPatch,
  ToolsReport,
  UpdateCheckResult
} from '@shared/types'
import type { Db } from './db'
import { transaction } from './db'
import * as repo from './repo'
import * as files from './files'
import * as tooling from './tooling'
import { checkForUpdates } from './updater'

export interface IpcContext {
  db: Db
  binDir: string
  dataDir: string
  dbPath: string
  logsDir: string
  getWindow: () => BrowserWindow | null
}

function str(value: unknown, name: string, allowEmpty = false): string {
  if (typeof value !== 'string') throw new Error(`${name} must be a string`)
  if (!allowEmpty && value.length === 0) throw new Error(`${name} must not be empty`)
  if (value.length > 4_000_000) throw new Error(`${name} is too large`)
  return value
}

function handle<TArgs extends unknown[], TResult>(channel: string, handler: (...args: TArgs) => TResult | Promise<TResult>): void {
  ipcMain.removeHandler(channel)
  ipcMain.handle(channel, async (_event, ...args: unknown[]) => {
    try {
      return await handler(...(args as TArgs))
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      throw new Error(message)
    }
  })
}

export function registerIpc(ctx: IpcContext): void {
  const { db, binDir } = ctx
  const win = (): BrowserWindow | null => ctx.getWindow()

  /* -------------------------------- scripts ------------------------------- */

  handle(CH.scriptsList, (query: ScriptQuery | undefined): ScriptSummary[] => repo.listScripts(db, query ?? {}))
  handle(CH.scriptsGet, (id: string): ScriptRecord | null => repo.getScript(db, str(id, 'id')))
  handle(CH.scriptsCreate, (input: ScriptCreateInput | undefined): ScriptRecord => repo.createScript(db, input ?? {}))
  handle(CH.scriptsUpdate, (id: string, patch: ScriptUpdateInput): ScriptRecord | null =>
    repo.updateScript(db, str(id, 'id'), patch ?? {})
  )
  handle(CH.scriptsDelete, (id: string): boolean => repo.deleteScript(db, str(id, 'id')))
  handle(CH.scriptsDuplicate, (id: string): ScriptRecord | null => repo.duplicateScript(db, str(id, 'id')))
  handle(CH.scriptsToggleFavorite, (id: string): ScriptRecord | null => repo.toggleFavorite(db, str(id, 'id')))
  handle(CH.scriptsSetFolder, (id: string, folderId: string | null): ScriptRecord | null =>
    repo.updateScript(db, str(id, 'id'), { folderId: folderId ?? null })
  )
  handle(CH.scriptsStats, () => repo.libraryStats(db))

  /* -------------------------------- folders ------------------------------- */

  handle(CH.foldersList, () => repo.listFolders(db))
  handle(CH.foldersCreate, (name: string, parentId: string | null = null) => repo.createFolder(db, str(name, 'name').trim() || 'New Folder', parentId ?? null))
  handle(CH.foldersRename, (id: string, name: string) => {
    const updated = repo.renameFolder(db, str(id, 'id'), str(name, 'name'))
    if (!updated) throw new Error('Folder not found or the name is empty.')
    return updated
  })
  handle(CH.foldersDelete, (id: string): boolean => repo.deleteFolder(db, str(id, 'id')))

  /* ------------------------- settings and session ------------------------- */

  handle(CH.settingsGetAll, (): Settings => repo.getSettings(db))
  handle(CH.settingsSet, (patch: SettingsPatch): Settings => repo.setSettings(db, patch ?? {}))
  handle(CH.settingsSetMany, (patch: SettingsPatch): Settings => repo.setSettings(db, patch ?? {}))
  handle(CH.settingsReset, (): Settings => repo.resetSettings(db))
  handle(CH.sessionGet, (): SessionState => repo.getSession(db))
  handle(CH.sessionSet, (session: SessionState): SessionState => repo.setSession(db, session))

  /* --------------------------------- tools -------------------------------- */

  handle(CH.toolsStatus, (): Promise<ToolsReport> => tooling.getToolStatuses(binDir))
  handle(CH.toolsFormat, (request: FormatRequest): Promise<FormatResult> => tooling.formatCode(binDir, request))
  handle(CH.toolsAnalyze, (request: AnalyzeRequest): Promise<AnalyzeResult> => tooling.analyzeCode(binDir, request))
  handle(CH.toolsRun, (request: RunRequest): Promise<RunResult> =>
    tooling.runCode(binDir, {
      code: str(request?.code ?? '', 'code', true),
      fileName: request?.fileName,
      timeoutMs: Math.min(Math.max(request?.timeoutMs ?? LIMITS.runTimeoutDefaultMs, 500), LIMITS.runTimeoutMaxMs)
    })
  )

  /* -------------------------- import / export ----------------------------- */

  handle(CH.dialogImportScripts, async (folderId: string | null = null): Promise<ImportScriptsResult> => {
    const result = await files.pickAndImportScripts(win())
    if (result.canceled) return { canceled: true, imported: [], skipped: [] }
    const imported: ScriptSummary[] = []
    const skipped = [...result.skipped]
    transaction(db, () => {
      for (const file of result.files) {
        const title = file.fileName.replace(/\.(luau|lua)$/i, '')
        const created = repo.createScript(db, { title, content: file.content, folderId: folderId ?? null })
        const { content: _content, ...summary } = created
        imported.push(summary)
      }
    })
    return { canceled: false, imported, skipped }
  })

  handle(CH.dialogExportScript, async (id: string): Promise<ExportResult> => {
    const script = repo.getScript(db, str(id, 'id'))
    if (!script) throw new Error('Script not found.')
    return files.pickAndExportScript(win(), script.title, script.content)
  })

  handle(CH.dialogExportLibrary, async (): Promise<ExportResult> => {
    const data = repo.buildLibraryExport(db)
    return files.pickAndExportLibrary(win(), data)
  })

  handle(CH.dialogImportLibrary, async (): Promise<{ canceled: boolean; importedScripts?: number; importedFolders?: number; error?: string }> => {
    const result = await files.pickAndReadLibrary(win())
    if (result.canceled) return { canceled: true }
    if (result.error || !result.data) return { canceled: false, error: result.error ?? 'Unreadable export' }
    const counts = repo.importLibraryExport(db, result.data)
    return { canceled: false, ...counts }
  })

  /* ---------------------------------- runs -------------------------------- */

  handle(CH.runsList, (limit = 50): RunRecord[] => repo.listRuns(db, Math.min(Math.max(Number(limit) || 50, 1), 200)))
  handle(CH.runsAdd, (run: RunRecord): boolean => {
    repo.addRun(db, run)
    return true
  })
  handle(CH.runsClear, (): boolean => {
    repo.clearRuns(db)
    return true
  })

  /* ---------------------------------- app --------------------------------- */

  handle(CH.appInfo, (): AppInfo => {
    const dbSize = existsSync(ctx.dbPath) ? statSync(ctx.dbPath).size : 0
    return {
      name: 'Lucid Studio',
      version: app.getVersion(),
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      node: process.versions.node,
      v8: process.versions.v8,
      platform: process.platform,
      arch: process.arch,
      isPackaged: app.isPackaged,
      dbPath: ctx.dbPath,
      dataDir: ctx.dataDir,
      binDir: ctx.binDir,
      logsDir: ctx.logsDir,
      locale: app.getLocale(),
      dbSizeBytes: dbSize
    }
  })

  handle(CH.appOpenExternal, async (url: string): Promise<{ ok: boolean; error?: string }> => {
    const target = str(url, 'url')
    let parsed: URL
    try {
      parsed = new URL(target)
    } catch {
      return { ok: false, error: 'Not a valid URL.' }
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return { ok: false, error: 'Only http(s) links can be opened.' }
    await shell.openExternal(parsed.toString())
    return { ok: true }
  })

  handle(CH.appOpenDataDir, async (): Promise<{ ok: boolean; error?: string }> => {
    const error = await shell.openPath(ctx.dataDir)
    return error ? { ok: false, error } : { ok: true }
  })

  handle(CH.appCheckUpdates, async (feedUrl: string): Promise<UpdateCheckResult> => {
    return checkForUpdates({ currentVersion: app.getVersion(), feedUrl: typeof feedUrl === 'string' ? feedUrl : '' })
  })

  handle(CH.appRelaunch, (): boolean => {
    app.relaunch()
    setTimeout(() => app.exit(0), 50)
    return true
  })
}

export const DATA_FILES = { database: 'lucid.db' } as const
export function databasePathFor(dataDir: string): string {
  return join(dataDir, DATA_FILES.database)
}
