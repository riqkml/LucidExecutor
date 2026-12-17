import type { MenuAction } from './channels'
import type {
  AnalyzeRequest,
  AnalyzeResult,
  AppInfo,
  ExportResult,
  FolderRecord,
  FormatRequest,
  FormatResult,
  ImportScriptsResult,
  LibraryStats,
  OpenExternalResult,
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
} from './types'

/** Shape of the bridge exposed by the preload script as `window.lucid`. */
export interface LucidApi {
  scripts: {
    list(query?: ScriptQuery): Promise<ScriptSummary[]>
    get(id: string): Promise<ScriptRecord | null>
    create(input?: ScriptCreateInput): Promise<ScriptRecord>
    update(id: string, patch: ScriptUpdateInput): Promise<ScriptRecord | null>
    remove(id: string): Promise<boolean>
    duplicate(id: string): Promise<ScriptRecord | null>
    toggleFavorite(id: string): Promise<ScriptRecord | null>
    stats(): Promise<LibraryStats>
  }
  folders: {
    list(): Promise<FolderRecord[]>
    create(name: string, parentId?: string | null): Promise<FolderRecord>
    rename(id: string, name: string): Promise<FolderRecord>
    remove(id: string): Promise<boolean>
  }
  settings: {
    getAll(): Promise<Settings>
    set(patch: SettingsPatch): Promise<Settings>
    setMany(patch: SettingsPatch): Promise<Settings>
    reset(): Promise<Settings>
  }
  session: {
    get(): Promise<SessionState>
    set(session: SessionState): Promise<SessionState>
  }
  tools: {
    status(): Promise<ToolsReport>
    format(request: FormatRequest): Promise<FormatResult>
    analyze(request: AnalyzeRequest): Promise<AnalyzeResult>
    run(request: RunRequest): Promise<RunResult>
  }
  library: {
    importScripts(folderId?: string | null): Promise<ImportScriptsResult>
    exportScript(id: string): Promise<ExportResult>
    exportLibrary(): Promise<ExportResult>
    importLibrary(): Promise<{ canceled: boolean; importedScripts?: number; importedFolders?: number; error?: string }>
  }
  runs: {
    list(limit?: number): Promise<RunRecord[]>
    add(run: RunRecord): Promise<boolean>
    clear(): Promise<boolean>
  }
  app: {
    info(): Promise<AppInfo>
    openExternal(url: string): Promise<OpenExternalResult>
    openDataDir(): Promise<OpenExternalResult>
    checkUpdates(feedUrl: string): Promise<UpdateCheckResult>
    relaunch(): Promise<boolean>
    onMenuAction(callback: (action: MenuAction) => void): () => void
    /** Main asks the renderer to persist dirty buffers before it closes the window. */
    onBeforeClose(callback: () => Promise<void> | void): () => void
    /** Main asks the renderer to persist dirty buffers when the window loses focus. */
    onFlushRequest(callback: () => Promise<void> | void): () => void
  }
}
