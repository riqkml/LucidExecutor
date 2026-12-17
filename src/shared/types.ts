/**
 * Shared contracts between the Electron main process, the preload bridge and the
 * renderer. Everything crossing the process boundary is described here.
 */

export type ViewId = 'workspace' | 'library' | 'console' | 'utilities' | 'settings'
export type LanguageId = 'luau'
export type ThemeId = 'midnight' | 'serotonin' | 'matcha' | 'potassium' | 'obsidian'
export type AccentId = 'violet' | 'blue' | 'cyan' | 'emerald' | 'amber' | 'rose'
export type Severity = 'error' | 'warning' | 'info'
export type ProblemSource = 'selene' | 'luau-analyze' | 'syntax' | 'runtime' | 'format'
export type LogLevel = 'info' | 'warn' | 'error' | 'debug' | 'success' | 'system'
export type LogSource = 'app' | 'editor' | 'library' | 'console' | 'tools' | 'runtime'

/* ---------------------------------- data --------------------------------- */

export interface FolderRecord {
  id: string
  name: string
  parentId: string | null
  sortOrder: number
  createdAt: number
  updatedAt: number
}

export interface ScriptSummary {
  id: string
  title: string
  folderId: string | null
  language: LanguageId
  description: string
  tags: string[]
  favorite: boolean
  size: number
  lineCount: number
  createdAt: number
  updatedAt: number
  openedAt: number | null
}

export interface ScriptRecord extends ScriptSummary {
  content: string
}

export interface ScriptCreateInput {
  title?: string
  folderId?: string | null
  content?: string
  description?: string
  tags?: string[]
  favorite?: boolean
}

export interface ScriptUpdateInput {
  title?: string
  folderId?: string | null
  content?: string
  description?: string
  tags?: string[]
  favorite?: boolean
  touchOpened?: boolean
}

export interface ScriptQuery {
  search?: string
  folderId?: string | null | 'all'
  favoriteOnly?: boolean
  sort?: 'updated' | 'created' | 'title' | 'opened'
  direction?: 'asc' | 'desc'
}

export interface LibraryStats {
  scripts: number
  folders: number
  favorites: number
  bytes: number
  languages: Record<string, number>
}

/* --------------------------------- tools --------------------------------- */

export interface Problem {
  line: number
  column: number
  endLine?: number
  endColumn?: number
  severity: Severity
  source: ProblemSource
  code?: string
  message: string
}

export interface FormatRequest {
  code: string
  /** File name hint for StyLua (used to pick the parser, always .luau here). */
  fileName?: string
  tabSize?: number
  insertSpaces?: boolean
}

export interface FormatResult {
  ok: boolean
  code?: string
  changed: boolean
  durationMs: number
  error?: string
}

export interface AnalyzeRequest {
  code: string
  fileName?: string
  /** Filename of the script being analysed, used to filter tool output. */
  scriptTitle?: string
}

export interface AnalyzeResult {
  ok: boolean
  problems: Problem[]
  durationMs: number
  ran: Array<'luau-analyze' | 'selene'>
  toolErrors: string[]
}

export interface RunRequest {
  code: string
  fileName?: string
  timeoutMs?: number
}

export interface RunResult {
  ok: boolean
  status: 'ok' | 'error' | 'timeout' | 'failed'
  output: string
  durationMs: number
  problems: Problem[]
  exitCode: number | null
  error?: string
}

export type ToolName = 'stylua' | 'luau' | 'luau-analyze' | 'selene'

export interface ToolStatus {
  name: ToolName
  label: string
  available: boolean
  version: string | null
  path: string | null
  purpose: string
  error?: string
}

export interface ToolsReport {
  ok: boolean
  binDir: string
  tools: ToolStatus[]
}

/* --------------------------------- logs ---------------------------------- */

export interface LogEntry {
  id: string
  ts: number
  level: LogLevel
  source: LogSource
  message: string
  scriptId?: string
  scriptTitle?: string
  line?: number
  column?: number
}

export interface RunRecord {
  id: string
  scriptId: string | null
  scriptTitle: string
  mode: 'run' | 'check'
  status: 'ok' | 'error' | 'timeout' | 'failed' | 'clean' | 'problems'
  startedAt: number
  durationMs: number
  output: string
  problemCount: number
}

/* ------------------------------- settings -------------------------------- */

export interface Settings {
  theme: ThemeId
  accent: AccentId
  fontSize: number
  fontFamily: string
  fontLigatures: boolean
  tabSize: number
  insertSpaces: boolean
  wordWrap: boolean
  minimap: boolean
  formatOnSave: boolean
  autosave: boolean
  autosaveDelayMs: number
  restoreSession: boolean
  startView: ViewId | 'last'
  lastView: ViewId
  diagnosticsOnOpen: boolean
  checkUpdatesOnStart: boolean
  updateFeedUrl: string
}

export type SettingsPatch = Partial<Settings>

/* ------------------------------- session --------------------------------- */

export interface SessionState {
  openTabs: string[]
  activeTabId: string | null
  /** Per-tab view state persisted through Monaco's viewState API. */
  cursorLine?: number
  cursorColumn?: number
}

/* --------------------------------- app ----------------------------------- */

export interface AppInfo {
  name: string
  version: string
  electron: string
  chrome: string
  node: string
  v8: string
  platform: string
  arch: string
  isPackaged: boolean
  dbPath: string
  dbSizeBytes: number
  dataDir: string
  binDir: string
  logsDir: string
  locale: string
}

/* ------------------------------ file dialogs ------------------------------ */

export interface ImportedFile {
  fileName: string
  content: string
  size: number
}

export interface ImportResult {
  canceled: boolean
  files: ImportedFile[]
  skipped: Array<{ fileName: string; reason: string }>
}

export interface ExportResult {
  canceled: boolean
  path?: string
  error?: string
}

export interface OpenExternalResult {
  ok: boolean
  error?: string
}

/* -------------------------------- updater --------------------------------- */

export interface UpdateFeed {
  version: string
  notes?: string
  url?: string
  publishedAt?: string
}

export interface UpdateCheckResult {
  status: 'disabled' | 'error' | 'up-to-date' | 'available'
  currentVersion: string
  latestVersion?: string
  notes?: string
  url?: string
  publishedAt?: string
  message: string
  checkedAt: number
}

/* --------------------------------- library -------------------------------- */

export interface ImportScriptsResult {
  canceled: boolean
  imported: ScriptSummary[]
  skipped: Array<{ fileName: string; reason: string }>
}

export interface ExportScriptsResult {
  canceled: boolean
  path?: string
  count?: number
  error?: string
}

export interface LibraryExport {
  format: 'lucid-library-export'
  version: 1
  exportedAt: string
  folders: FolderRecord[]
  scripts: Array<Omit<ScriptRecord, 'id' | 'folderId'> & { id: string; folderId: string | null }>
}
