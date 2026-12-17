import { create } from 'zustand'
import { DEFAULT_SETTINGS, LIMITS } from '@shared/defaults'
import { sanitizeSettingsPatch } from '@shared/settings-schema'
import type {
  AppInfo,
  FolderRecord,
  LibraryStats,
  LogEntry,
  LogLevel,
  LogSource,
  Problem,
  RunRecord,
  ScriptCreateInput,
  ScriptSummary,
  ScriptUpdateInput,
  Settings,
  SettingsPatch,
  ToolsReport,
  UpdateCheckResult,
  ViewId
} from '@shared/types'
import { applyTheme } from './lib/theme'

/* The shared types file intentionally does not describe renderer-only state. */
export interface TabState {
  id: string
  title: string
  content: string
  savedContent: string
  dirty: boolean
  saving: boolean
  savedAt: number
  diagnostics: Problem[]
  analyzedAt: number | null
  analyzing: boolean
}

export interface Toast {
  id: number
  kind: 'info' | 'success' | 'error' | 'warn'
  message: string
}

export interface ModalState {
  kind: 'confirm' | 'prompt'
  title: string
  message?: string
  confirmLabel: string
  cancelLabel: string
  danger?: boolean
  inputLabel?: string
  initialValue?: string
  placeholder?: string
  resolve: (value: string | boolean | null) => void
}

export type PaletteMode = 'commands' | 'scripts'
export type UtilitiesTab = 'snippets' | 'templates' | 'docs' | 'shortcuts'

export interface CursorPosition {
  line: number
  column: number
}

/** Imperative hooks that WorkspaceView registers for the active Monaco editor. */
export interface EditorBridge {
  insertText(code: string): void
  focus(): void
  find(): void
  replace(): void
  goTo(line: number, column?: number): void
  setContent(content: string): void
}

interface ConfirmOptions {
  title: string
  message?: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}

interface PromptOptions {
  title: string
  message?: string
  inputLabel?: string
  initialValue?: string
  placeholder?: string
  confirmLabel?: string
}

interface LucidState {
  booted: boolean
  booting: boolean
  bootError: string | null
  info: AppInfo | null
  settings: Settings
  tools: ToolsReport | null
  folders: FolderRecord[]
  scripts: ScriptSummary[]
  stats: LibraryStats | null
  tabs: TabState[]
  activeTabId: string | null
  activeView: ViewId
  bottomPanel: 'output' | 'problems' | null
  logs: LogEntry[]
  runs: RunRecord[]
  toasts: Toast[]
  modal: ModalState | null
  palette: PaletteMode | null
  bridge: EditorBridge | null
  cursor: CursorPosition
  updateResult: UpdateCheckResult | null
  updateChecking: boolean

  boot(): Promise<void>
  setView(view: ViewId): void
  utilitiesTab: UtilitiesTab
  setUtilitiesTab(tab: UtilitiesTab): void
  toggleBottomPanel(tab?: 'output' | 'problems'): void
  refreshLibrary(): Promise<void>
  refreshTools(): Promise<void>
  refreshRuns(): Promise<void>
  openScript(id: string): Promise<void>
  newScript(input?: ScriptCreateInput, options?: { open?: boolean; view?: boolean }): Promise<string | null>
  closeTab(id: string): Promise<void>
  setActiveTab(id: string): void
  updateTabContent(id: string, content: string): void
  saveTab(id: string): Promise<boolean>
  saveAll(): Promise<void>
  flushDirty(): Promise<void>
  registerBridge(bridge: EditorBridge | null): void
  updateCursor(cursor: CursorPosition): void
  log(level: LogLevel, source: LogSource, message: string, extra?: Partial<LogEntry>): void
  clearLogs(): void
  toast(kind: Toast['kind'], message: string): void
  dismissToast(id: number): void
  askConfirm(options: ConfirmOptions): Promise<boolean>
  askPrompt(options: PromptOptions): Promise<string | null>
  resolveModal(value: string | boolean | null): void
  openPalette(mode: PaletteMode): void
  closePalette(): void
  setSettings(patch: SettingsPatch): Promise<void>
  resetSettings(): Promise<void>
  checkUpdates(): Promise<UpdateCheckResult | null>
  toggleFavorite(id: string): Promise<void>
  updateScript(id: string, patch: ScriptUpdateInput, options?: { silent?: boolean }): Promise<void>
  deleteScript(id: string): Promise<boolean>
  duplicateScript(id: string): Promise<string | null>
  formatActive(): Promise<boolean>
  analyzeActive(): Promise<void>
  runActive(): Promise<void>
  createFolder(name: string, parentId?: string | null): Promise<string | null>
  renameFolder(id: string, name: string): Promise<void>
  deleteFolder(id: string): Promise<void>
  importScripts(folderId?: string | null): Promise<void>
  importLibraryFile(): Promise<void>
  exportLibraryFile(): Promise<void>
  insertIntoActiveEditor(code: string): Promise<boolean>
  revealLocation(scriptId: string, line: number, column?: number): Promise<void>
  setBridgeContent(id: string, content: string): void
}

const api = (): Window['lucid'] => window.lucid

let logSeq = 0
let toastSeq = 0
let sessionTimer: ReturnType<typeof setTimeout> | null = null
const autosaveTimers = new Map<string, ReturnType<typeof setTimeout>>()

function applyThemeToDom(settings: Settings): void {
  applyTheme(settings)
}

function addTab(state: { tabs: TabState[] }, record: {
  id: string
  title: string
  content: string
  updatedAt: number
}): TabState[] {
  if (state.tabs.some((t) => t.id === record.id)) return state.tabs
  const tab: TabState = {
    id: record.id,
    title: record.title,
    content: record.content,
    savedContent: record.content,
    dirty: false,
    saving: false,
    savedAt: record.updatedAt,
    diagnostics: [],
    analyzedAt: null,
    analyzing: false
  }
  return [...state.tabs, tab]
}

function clearAutosave(id: string): void {
  const timer = autosaveTimers.get(id)
  if (timer) {
    clearTimeout(timer)
    autosaveTimers.delete(id)
  }
}

export const useStore = create<LucidState>((set, get) => ({
  booted: false,
  booting: false,
  bootError: null,
  info: null,
  settings: DEFAULT_SETTINGS,
  tools: null,
  folders: [],
  scripts: [],
  stats: null,
  tabs: [],
  activeTabId: null,
  activeView: 'workspace',
  utilitiesTab: 'snippets',
  bottomPanel: null,
  logs: [],
  runs: [],
  toasts: [],
  modal: null,
  palette: null,
  bridge: null,
  cursor: { line: 1, column: 1 },
  updateResult: null,
  updateChecking: false,

  /* ------------------------------- lifecycle ------------------------------ */

  boot: async () => {
    if (get().booted || get().booting) return
    set({ booting: true })
    const lucid = api()
    try {
      const [settings, info, tools, folders, scripts, stats, session, runs] = await Promise.all([
        lucid.settings.getAll(),
        lucid.app.info(),
        lucid.tools.status(),
        lucid.folders.list(),
        lucid.scripts.list({ sort: 'updated', direction: 'desc' }),
        lucid.scripts.stats(),
        lucid.session.get(),
        lucid.runs.list(60)
      ])
      const view: ViewId = settings.startView === 'last' ? settings.lastView : settings.startView
      set({ settings, info, tools, folders, scripts, stats, runs, activeView: view, booted: true, booting: false, bootError: null })
      applyThemeToDom(settings)

      const restored: TabRef[] = []
      if (settings.restoreSession && session.openTabs.length > 0) {
        for (const id of session.openTabs.slice(0, 12)) {
          const record = await lucid.scripts.get(id)
          if (record) restored.push({ id: record.id, title: record.title, content: record.content, updatedAt: record.updatedAt })
        }
      }
      if (restored.length > 0) {
        set((s) => {
          let tabs = s.tabs
          for (const r of restored) tabs = addTab({ tabs }, r)
          const active = session.activeTabId && tabs.some((t) => t.id === session.activeTabId) ? session.activeTabId : tabs[tabs.length - 1]?.id ?? null
          return { tabs, activeTabId: active }
        })
        scheduleSessionSave()
      }

      const readyCount = tools.tools.filter((t) => t.available).length
      get().log('system', 'app', `Lucid Studio ${info.version} ready · ${readyCount}/${tools.tools.length} Luau tools available · database ${info.dbPath}`)
      if (!tools.ok) {
        const missing = tools.tools.filter((t) => !t.available).map((t) => t.label)
        get().log('warn', 'tools', `Missing Luau tooling: ${missing.join(', ')}. Related actions are disabled until the binaries are present in ${tools.binDir}.`)
      }
      get().log('info', 'app', 'Local-only workspace: no telemetry, no network access unless you configure an update feed or open a documentation link.')

      if (settings.checkUpdatesOnStart && settings.updateFeedUrl) void get().checkUpdates()

      // Persist lastView for "startView: last" the first time we resolve it.
      if (settings.startView !== 'last' && settings.lastView !== view) {
        void lucid.settings.set({ lastView: view }).catch(() => undefined)
      }
    } catch (error) {
      set({ booted: true, booting: false, bootError: error instanceof Error ? error.message : String(error) })
    }
  },

  setView: (view) => {
    if (get().activeView === view) return
    set({ activeView: view })
    void api()
      .settings.set({ lastView: view })
      .catch(() => undefined)
  },

  setUtilitiesTab: (tab) => set({ utilitiesTab: tab }),

  toggleBottomPanel: (tab) => {
    set((s) => {
      if (!tab) return { bottomPanel: s.bottomPanel ? null : 'output' }
      return { bottomPanel: s.bottomPanel === tab ? null : tab }
    })
  },

  refreshLibrary: async () => {
    const lucid = api()
    try {
      const [scripts, folders, stats] = await Promise.all([
        lucid.scripts.list({ sort: 'updated', direction: 'desc' }),
        lucid.folders.list(),
        lucid.scripts.stats()
      ])
      set({ scripts, folders, stats })
    } catch (error) {
      get().toast('error', `Could not refresh the library: ${error instanceof Error ? error.message : String(error)}`)
    }
  },

  refreshTools: async () => {
    try {
      const tools = await api().tools.status()
      set({ tools })
    } catch (error) {
      get().log('error', 'tools', `Tool check failed: ${String(error)}`)
    }
  },

  refreshRuns: async () => {
    try {
      set({ runs: await api().runs.list(60) })
    } catch {
      /* non-critical */
    }
  },

  /* --------------------------------- tabs --------------------------------- */

  openScript: async (id) => {
    const state = get()
    const existing = state.tabs.find((t) => t.id === id)
    if (existing) {
      set({ activeTabId: id })
      scheduleSessionSave()
      return
    }
    try {
      const record = await api().scripts.get(id)
      if (!record) {
        get().toast('error', 'That script no longer exists in the library.')
        void get().refreshLibrary()
        return
      }
      set((s) => {
        const tabs = addTab({ tabs: s.tabs }, record)
        return { tabs, activeTabId: record.id, activeView: 'workspace' }
      })
      void api()
        .scripts.update(id, { touchOpened: true })
        .then((updated) => {
          if (!updated) return
          set((s) => ({ scripts: s.scripts.map((sc) => (sc.id === id ? { ...sc, openedAt: updated.openedAt } : sc)) }))
        })
        .catch(() => undefined)
      scheduleSessionSave()
    } catch (error) {
      get().toast('error', `Could not open script: ${error instanceof Error ? error.message : String(error)}`)
    }
  },

  newScript: async (input, options) => {
    try {
      const record = await api().scripts.create(input ?? {})
      const { content: _content, ...summary } = record
      const tab = {
        id: record.id,
        title: record.title,
        content: record.content,
        savedContent: record.content,
        dirty: false,
        saving: false,
        savedAt: record.updatedAt,
        diagnostics: [],
        analyzedAt: null,
        analyzing: false
      }
      set((s) => ({
        scripts: [summary, ...s.scripts.filter((sc) => sc.id !== record.id)],
        tabs: [...s.tabs, tab],
        activeTabId: record.id,
        activeView: options?.view === false ? s.activeView : 'workspace',
        stats: s.stats ? { ...s.stats, scripts: s.stats.scripts + 1, bytes: s.stats.bytes + summary.size } : s.stats
      }))
      scheduleSessionSave()
      get().log('success', 'library', `Created ${record.title}`)
      if (options?.open !== false) {
        // The tab is created directly above; nothing else to fetch.
      }
      return record.id
    } catch (error) {
      get().toast('error', `Could not create script: ${error instanceof Error ? error.message : String(error)}`)
      return null
    }
  },

  closeTab: async (id) => {
    const tab = get().tabs.find((t) => t.id === id)
    if (!tab) return
    if (tab.dirty) await get().saveTab(id)
    clearAutosave(id)
    set((s) => {
      const index = s.tabs.findIndex((t) => t.id === id)
      const tabs = s.tabs.filter((t) => t.id !== id)
      let activeTabId = s.activeTabId
      if (s.activeTabId === id) {
        activeTabId = tabs[Math.min(index, tabs.length - 1)]?.id ?? null
      }
      return { tabs, activeTabId }
    })
    scheduleSessionSave()
  },

  setActiveTab: (id) => {
    if (!get().tabs.some((t) => t.id === id)) return
    set({ activeTabId: id })
    scheduleSessionSave()
  },

  updateTabContent: (id, content) => {
    const { settings, tabs } = get()
    const tab = tabs.find((t) => t.id === id)
    if (!tab || tab.content === content) return
    set({
      tabs: tabs.map((t) => (t.id === id ? { ...t, content, dirty: content !== t.savedContent } : t))
    })
    clearAutosave(id)
    if (settings.autosave) {
      autosaveTimers.set(
        id,
        setTimeout(() => {
          autosaveTimers.delete(id)
          void get().saveTab(id)
        }, settings.autosaveDelayMs)
      )
    }
  },

  saveTab: async (id) => {
    const tab = get().tabs.find((t) => t.id === id)
    if (!tab) return false
    if (!tab.dirty && tab.content === tab.savedContent) return true
    clearAutosave(id)
    const snapshot = tab.content
    set((s) => ({ tabs: s.tabs.map((t) => (t.id === id ? { ...t, saving: true } : t)) }))
    try {
      const updated = await api().scripts.update(id, { content: snapshot })
      if (!updated) throw new Error('script was removed from the library')
      const now = Date.now()
      set((s) => ({
        tabs: s.tabs.map((t) =>
          t.id === id
            ? { ...t, saving: false, savedContent: snapshot, dirty: t.content !== snapshot, savedAt: now }
            : t
        ),
        scripts: s.scripts.map((sc) =>
          sc.id === id ? { ...sc, updatedAt: now, size: updated.size, lineCount: updated.lineCount, title: updated.title } : sc
        )
      }))
      return true
    } catch (error) {
      set((s) => ({ tabs: s.tabs.map((t) => (t.id === id ? { ...t, saving: false } : t)) }))
      get().toast('error', `Save failed: ${error instanceof Error ? error.message : String(error)}`)
      get().log('error', 'editor', `Could not save "${tab.title}": ${error instanceof Error ? error.message : String(error)}`)
      return false
    }
  },

  saveAll: async () => {
    const dirty = get().tabs.filter((t) => t.dirty || t.content !== t.savedContent)
    if (dirty.length === 0) return
    let ok = 0
    for (const tab of dirty) {
      if (await get().saveTab(tab.id)) ok++
    }
    if (ok === dirty.length) get().toast('success', `Saved ${dirty.length === 1 ? '1 script' : `${dirty.length} scripts`}`)
  },

  flushDirty: async () => {
    const dirty = get().tabs.filter((t) => t.dirty || t.content !== t.savedContent)
    for (const tab of dirty) {
      clearAutosave(tab.id)
      await get().saveTab(tab.id)
    }
  },

  registerBridge: (bridge) => set({ bridge }),

  updateCursor: (cursor) => {
    const prev = get().cursor
    if (prev.line === cursor.line && prev.column === cursor.column) return
    set({ cursor })
    scheduleSessionSave()
  },

  /* ------------------------------ logs / ui ------------------------------- */

  log: (level, source, message, extra) => {
    const entry: LogEntry = { id: `log-${++logSeq}`, ts: Date.now(), level, source, message, ...extra }
    set((s) => {
      const logs = [...s.logs, entry]
      return { logs: logs.length > LIMITS.logRetention ? logs.slice(logs.length - LIMITS.logRetention) : logs }
    })
  },

  clearLogs: () => set({ logs: [] }),

  toast: (kind, message) => {
    const id = ++toastSeq
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, kind, message }] }))
    setTimeout(() => get().dismissToast(id), kind === 'error' ? 7000 : 4200)
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  askConfirm: (options) =>
    new Promise<boolean>((resolve) => {
      set({
        modal: {
          kind: 'confirm',
          title: options.title,
          message: options.message,
          confirmLabel: options.confirmLabel ?? 'Confirm',
          cancelLabel: options.cancelLabel ?? 'Cancel',
          danger: options.danger,
          resolve: (value) => resolve(value === true)
        }
      })
    }),

  askPrompt: (options) =>
    new Promise<string | null>((resolve) => {
      set({
        modal: {
          kind: 'prompt',
          title: options.title,
          message: options.message,
          confirmLabel: options.confirmLabel ?? 'Save',
          cancelLabel: 'Cancel',
          inputLabel: options.inputLabel,
          initialValue: options.initialValue ?? '',
          placeholder: options.placeholder,
          resolve: (value) => resolve(typeof value === 'string' ? value : null)
        }
      })
    }),

  resolveModal: (value) => {
    const modal = get().modal
    if (!modal) return
    set({ modal: null })
    modal.resolve(value)
  },

  openPalette: (mode) => set({ palette: mode }),
  closePalette: () => set({ palette: null }),

  /* ------------------------------- settings ------------------------------- */

  setSettings: async (patch) => {
    const prev = get().settings
    const optimistic = sanitizeSettingsPatch(prev, patch)
    set({ settings: optimistic })
    applyThemeToDom(optimistic)
    try {
      const saved = await api().settings.set(patch)
      set({ settings: saved })
      applyThemeToDom(saved)
    } catch (error) {
      set({ settings: prev })
      applyThemeToDom(prev)
      get().toast('error', `Could not save settings: ${error instanceof Error ? error.message : String(error)}`)
    }
  },

  resetSettings: async () => {
    try {
      const saved = await api().settings.reset()
      set({ settings: saved })
      applyThemeToDom(saved)
      get().toast('success', 'Settings restored to defaults')
    } catch (error) {
      get().toast('error', `Could not reset settings: ${error instanceof Error ? error.message : String(error)}`)
    }
  },

  checkUpdates: async () => {
    set({ updateChecking: true })
    try {
      const result = await api().app.checkUpdates(get().settings.updateFeedUrl)
      set({ updateResult: result, updateChecking: false })
      get().log(result.status === 'available' ? 'success' : result.status === 'error' ? 'warn' : 'info', 'app', `Update check: ${result.message}`)
      return result
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      set({ updateChecking: false })
      get().toast('error', `Update check failed: ${message}`)
      return null
    }
  },

  /* ------------------------------- library -------------------------------- */

  toggleFavorite: async (id) => {
    try {
      const updated = await api().scripts.toggleFavorite(id)
      if (!updated) return
      set((s) => ({
        scripts: s.scripts.map((sc) => (sc.id === id ? { ...sc, favorite: updated.favorite, updatedAt: updated.updatedAt } : sc)),
        stats: s.stats ? { ...s.stats, favorites: s.stats.favorites + (updated.favorite ? 1 : -1) } : s.stats
      }))
    } catch (error) {
      get().toast('error', `Could not update favorite: ${error instanceof Error ? error.message : String(error)}`)
    }
  },

  updateScript: async (id, patch, options) => {
    try {
      const updated = await api().scripts.update(id, patch)
      if (!updated) {
        get().toast('error', 'That script no longer exists in the library.')
        void get().refreshLibrary()
        return
      }
      const { content: _content, ...summary } = updated
      set((s) => ({
        scripts: s.scripts.map((sc) => (sc.id === id ? { ...sc, ...summary } : sc)),
        tabs: s.tabs.map((t) => (t.id === id ? { ...t, title: updated.title } : t))
      }))
      if (!options?.silent) get().log('info', 'library', `Updated metadata for ${updated.title}`)
    } catch (error) {
      get().toast('error', `Could not update script: ${error instanceof Error ? error.message : String(error)}`)
    }
  },

  deleteScript: async (id) => {
    const title = get().tabs.find((t) => t.id === id)?.title ?? get().scripts.find((s) => s.id === id)?.title ?? 'script'
    try {
      const removed = await api().scripts.remove(id)
      if (!removed) {
        get().toast('error', 'That script no longer exists in the library.')
        void get().refreshLibrary()
        return false
      }
      clearAutosave(id)
      set((s) => {
        const tabs = s.tabs.filter((t) => t.id !== id)
        let activeTabId = s.activeTabId
        if (s.activeTabId === id) activeTabId = tabs[tabs.length - 1]?.id ?? null
        return { tabs, activeTabId }
      })
      await get().refreshLibrary()
      scheduleSessionSave()
      get().log('warn', 'library', `Deleted ${title}`)
      get().toast('success', `Deleted “${title}”`)
      return true
    } catch (error) {
      get().toast('error', `Could not delete script: ${error instanceof Error ? error.message : String(error)}`)
      return false
    }
  },

  duplicateScript: async (id) => {
    try {
      const copy = await api().scripts.duplicate(id)
      if (!copy) {
        get().toast('error', 'That script no longer exists in the library.')
        return null
      }
      await get().refreshLibrary()
      get().toast('success', `Duplicated as “${copy.title}”`)
      get().log('info', 'library', `Duplicated script → ${copy.title}`)
      return copy.id
    } catch (error) {
      get().toast('error', `Could not duplicate script: ${error instanceof Error ? error.message : String(error)}`)
      return null
    }
  },

  setBridgeContent: (id, content) => {
    const bridge = get().bridge
    const tab = get().tabs.find((t) => t.id === id)
    if (!tab) return
    if (bridge && get().activeTabId === id && get().activeView === 'workspace') {
      bridge.setContent(content)
      // The editor change listener calls updateTabContent; keep a direct fallback for models that are not mounted.
      if (get().tabs.find((t) => t.id === id)?.content !== content) get().updateTabContent(id, content)
    } else {
      get().updateTabContent(id, content)
    }
  },

  /* --------------------------------- tools -------------------------------- */

  formatActive: async () => {
    const state = get()
    const tab = state.tabs.find((t) => t.id === state.activeTabId)
    if (!tab) {
      state.toast('warn', 'Open a script to format it.')
      return false
    }
    if (!state.tools?.tools.find((t) => t.name === 'stylua')?.available) {
      state.toast('error', 'StyLua is not available — see Settings → Luau tools.')
      return false
    }
    try {
      const result = await api().tools.format({
        code: tab.content,
        fileName: `${tab.title}.luau`,
        tabSize: state.settings.tabSize,
        insertSpaces: state.settings.insertSpaces
      })
      if (!result.ok) {
        state.toast('error', result.error ?? 'Formatting failed')
        state.log('error', 'tools', `Format failed for ${tab.title}: ${result.error ?? 'unknown error'}`)
        return false
      }
      if (result.changed) {
        get().setBridgeContent(tab.id, result.code ?? tab.content)
        state.log('success', 'tools', `Formatted ${tab.title} with StyLua in ${result.durationMs} ms`)
        state.toast('success', `Formatted ${tab.title}`)
      } else {
        state.log('info', 'tools', `${tab.title} is already formatted (${result.durationMs} ms)`)
      }
      return true
    } catch (error) {
      state.toast('error', `Formatting failed: ${error instanceof Error ? error.message : String(error)}`)
      return false
    }
  },

  analyzeActive: async () => {
    const state = get()
    const tab = state.tabs.find((t) => t.id === state.activeTabId)
    if (!tab) {
      state.toast('warn', 'Open a script to analyze it.')
      return
    }
    if (!state.tools?.ok) {
      state.toast('error', 'Luau analysis tools are not all available — see Settings → Luau tools.')
    }
    const id = tab.id
    const startedAt = Date.now()
    set((s) => ({ tabs: s.tabs.map((t) => (t.id === id ? { ...t, analyzing: true } : t)) }))
    state.log('system', 'tools', `Analyzing ${tab.title} (luau-analyze + selene)…`)
    try {
      const result = await api().tools.analyze({ code: tab.content, fileName: `${tab.title}.luau`, scriptTitle: tab.title })
      const errors = result.problems.filter((p) => p.severity === 'error').length
      const warnings = result.problems.filter((p) => p.severity === 'warning').length
      set((s) => ({
        tabs: s.tabs.map((t) =>
          t.id === id ? { ...t, analyzing: false, diagnostics: result.problems, analyzedAt: Date.now() } : t
        )
      }))
      if (result.problems.length > 0) set({ bottomPanel: 'problems' })
      for (const toolError of result.toolErrors) state.log('warn', 'tools', toolError)
      for (const problem of result.problems) {
        state.log(problem.severity === 'error' ? 'error' : 'warn', 'tools', `${problem.line}:${problem.column} · ${problem.code ? `${problem.code} — ` : ''}${problem.message}`, {
          scriptId: id,
          scriptTitle: tab.title,
          line: problem.line,
          column: problem.column
        })
      }
      state.log(
        errors === 0 && warnings === 0 ? 'success' : errors > 0 ? 'error' : 'warn',
        'tools',
        `Analysis of ${tab.title}: ${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'} · ${result.durationMs} ms · tools: ${result.ran.join(', ') || 'none'}`
      )
      const run: RunRecord = {
        id: `run-${startedAt}-${Math.random().toString(36).slice(2, 8)}`,
        scriptId: id,
        scriptTitle: tab.title,
        mode: 'check',
        status: errors > 0 ? 'error' : result.problems.length > 0 ? 'problems' : 'clean',
        startedAt,
        durationMs: result.durationMs,
        output: result.problems.map((p) => `${p.line}:${p.column} ${p.severity} [${p.source}${p.code ? `:${p.code}` : ''}] ${p.message}`).join('\n'),
        problemCount: result.problems.length
      }
      void api()
        .runs.add(run)
        .then(() => get().refreshRuns())
        .catch(() => undefined)
    } catch (error) {
      set((s) => ({ tabs: s.tabs.map((t) => (t.id === id ? { ...t, analyzing: false } : t)) }))
      state.log('error', 'tools', `Analysis failed for ${tab.title}: ${error instanceof Error ? error.message : String(error)}`)
      state.toast('error', 'Analysis failed — see the console for details.')
    }
  },

  runActive: async () => {
    const state = get()
    const tab = state.tabs.find((t) => t.id === state.activeTabId)
    if (!tab) {
      state.toast('warn', 'Open a script to run it.')
      return
    }
    if (!state.tools?.tools.find((t) => t.name === 'luau')?.available) {
      state.toast('error', 'The Luau runtime is not available — see Settings → Luau tools.')
      return
    }
    const id = tab.id
    const startedAt = Date.now()
    state.log('system', 'runtime', `Running ${tab.title} in the local Luau runtime (no Roblox API available)…`)
    try {
      const result = await api().tools.run({
        code: tab.content,
        fileName: `${tab.title.replace(/[^A-Za-z0-9_.-]/g, '_') || 'script'}.luau`,
        timeoutMs: LIMITS.runTimeoutDefaultMs
      })
      const output = result.output.trim()
      if (output) {
        const lines = result.output.replace(/\r\n/g, '\n').split('\n')
        if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop()
        for (const line of lines.slice(0, 200)) {
          state.log(result.ok ? 'info' : 'error', 'runtime', line.length > 0 ? line : ' ', { scriptId: id, scriptTitle: tab.title })
        }
        if (lines.length > 200) state.log('warn', 'runtime', `… ${lines.length - 200} more output lines omitted`)
      }
      if (result.status === 'failed') state.log('error', 'runtime', result.error ?? 'The Luau runtime could not be started.')
      else if (result.status === 'timeout') state.log('error', 'runtime', result.error ?? 'Execution timed out.')
      else if (result.ok) state.log('success', 'runtime', `${tab.title} finished in ${result.durationMs} ms (exit code ${result.exitCode ?? 0})`)
      else state.log('error', 'runtime', `${tab.title} stopped with ${result.problems.length || 1} error(s) after ${result.durationMs} ms`)

      if (result.problems.length > 0 || result.status !== 'ok') {
        const runtimeProblems = result.problems.map((p) => ({ ...p, line: p.line }))
        set((s) => ({
          tabs: s.tabs.map((t) => (t.id === id ? { ...t, diagnostics: runtimeProblems, analyzedAt: Date.now() } : t))
        }))
      }

      const run: RunRecord = {
        id: `run-${startedAt}-${Math.random().toString(36).slice(2, 8)}`,
        scriptId: id,
        scriptTitle: tab.title,
        mode: 'run',
        status: result.ok ? 'ok' : result.status === 'timeout' ? 'timeout' : 'error',
        startedAt,
        durationMs: result.durationMs,
        output: result.output.slice(0, 50_000),
        problemCount: result.problems.length
      }
      void api()
        .runs.add(run)
        .then(() => get().refreshRuns())
        .catch(() => undefined)
    } catch (error) {
      state.log('error', 'runtime', `Could not run ${tab.title}: ${error instanceof Error ? error.message : String(error)}`)
      state.toast('error', 'Run failed — see the console for details.')
    }
  },

  /* -------------------------------- folders ------------------------------- */

  createFolder: async (name, parentId = null) => {
    try {
      const folder = await api().folders.create(name, parentId)
      set((s) => ({ folders: [...s.folders, folder], stats: s.stats ? { ...s.stats, folders: s.stats.folders + 1 } : s.stats }))
      get().log('success', 'library', `Created folder “${folder.name}”`)
      return folder.id
    } catch (error) {
      get().toast('error', `Could not create folder: ${error instanceof Error ? error.message : String(error)}`)
      return null
    }
  },

  renameFolder: async (id, name) => {
    try {
      const folder = await api().folders.rename(id, name)
      set((s) => ({ folders: s.folders.map((f) => (f.id === id ? folder : f)) }))
      get().log('info', 'library', `Renamed folder to “${folder.name}”`)
    } catch (error) {
      get().toast('error', `Could not rename folder: ${error instanceof Error ? error.message : String(error)}`)
    }
  },

  deleteFolder: async (id) => {
    try {
      const ok = await api().folders.remove(id)
      if (!ok) return
      await get().refreshLibrary()
      get().log('warn', 'library', 'Deleted folder — its scripts were moved to the parent folder')
    } catch (error) {
      get().toast('error', `Could not delete folder: ${error instanceof Error ? error.message : String(error)}`)
    }
  },

  revealLocation: async (scriptId, line, column) => {
    if (!get().tabs.some((t) => t.id === scriptId)) {
      await get().openScript(scriptId)
      if (!get().tabs.some((t) => t.id === scriptId)) return
    } else {
      set({ activeTabId: scriptId })
    }
    if (get().activeView !== 'workspace') set({ activeView: 'workspace' })
    // Wait until the workspace editor has the requested model active, then move the cursor.
    for (let attempt = 0; attempt < 40; attempt++) {
      const state = get()
      if (state.bridge && state.activeTabId === scriptId && state.activeView === 'workspace') break
      await new Promise((resolve) => setTimeout(resolve, 25))
    }
    const state = get()
    if (state.activeTabId !== scriptId || !state.bridge) return
    state.bridge.goTo(line, column ?? 1)
  },

  importLibraryFile: async () => {
    try {
      const result = await api().library.importLibrary()
      if (result.canceled) return
      if (result.error) {
        get().toast('error', `Library import failed: ${result.error}`)
        get().log('error', 'library', `Library import failed: ${result.error}`)
        return
      }
      await get().refreshLibrary()
      const count = result.importedScripts ?? 0
      const folders = result.importedFolders ?? 0
      get().toast('success', `Imported ${count} script${count === 1 ? '' : 's'} in ${folders} folder${folders === 1 ? '' : 's'}`)
      get().log('success', 'library', `Library import: +${count} scripts, +${folders} folders`)
    } catch (error) {
      get().toast('error', `Library import failed: ${error instanceof Error ? error.message : String(error)}`)
    }
  },

  exportLibraryFile: async () => {
    try {
      const result = await api().library.exportLibrary()
      if (result.canceled) return
      if (result.error || !result.path) {
        get().toast('error', `Library export failed: ${result.error ?? 'no path returned'}`)
        return
      }
      get().toast('success', `Library exported to ${result.path}`)
      get().log('success', 'library', `Library exported to ${result.path}`)
    } catch (error) {
      get().toast('error', `Library export failed: ${error instanceof Error ? error.message : String(error)}`)
    }
  },

  insertIntoActiveEditor: async (code) => {
    const state = get()
    if (!state.activeTabId) {
      state.toast('warn', 'Open a script first — snippets are inserted into the active editor.')
      return false
    }
    if (state.activeView !== 'workspace') {
      set({ activeView: 'workspace' })
      // Wait for WorkspaceView to mount the editor and register its bridge.
      for (let attempt = 0; attempt < 40 && !get().bridge; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 25))
      }
    }
    const bridge = get().bridge
    if (!bridge) {
      get().toast('error', 'The editor is still loading — try again in a moment.')
      return false
    }
    bridge.insertText(code)
    const title = get().tabs.find((t) => t.id === get().activeTabId)?.title ?? 'script'
    get().log('info', 'editor', `Inserted snippet into ${title}`)
    return true
  },

  importScripts: async (folderId = null) => {
    try {
      const result = await api().library.importScripts(folderId)
      if (result.canceled) return
      for (const skipped of result.skipped) get().log('warn', 'library', `Skipped ${skipped.fileName}: ${skipped.reason}`)
      if (result.imported.length > 0) {
        await get().refreshLibrary()
        for (const item of result.imported) get().log('success', 'library', `Imported ${item.title} (${item.lineCount} lines)`)
        get().toast('success', `Imported ${result.imported.length} script${result.imported.length === 1 ? '' : 's'}${result.skipped.length ? ` · ${result.skipped.length} skipped` : ''}`)
      } else if (result.skipped.length > 0) {
        get().toast('warn', `Nothing imported — ${result.skipped.length} file(s) skipped, see the console.`)
      }
    } catch (error) {
      get().toast('error', `Import failed: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
}))

/* --------------------------------- helpers -------------------------------- */

interface TabRef {
  id: string
  title: string
  content: string
  updatedAt: number
}

function scheduleSessionSave(): void {
  if (sessionTimer) clearTimeout(sessionTimer)
  sessionTimer = setTimeout(() => {
    sessionTimer = null
    const { tabs, activeTabId, cursor } = useStore.getState()
    void api()
      .session.set({ openTabs: tabs.map((t) => t.id), activeTabId, cursorLine: cursor.line, cursorColumn: cursor.column })
      .catch(() => undefined)
  }, 500)
}

export const selectActiveTab = (state: LucidState): TabState | null => state.tabs.find((t) => t.id === state.activeTabId) ?? null
