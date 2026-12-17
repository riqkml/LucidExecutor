import { contextBridge, ipcRenderer } from 'electron'
import { CH, type MenuAction } from '@shared/channels'
import type { LucidApi } from '@shared/api'

const invoke = <T>(channel: string, ...args: unknown[]): Promise<T> => ipcRenderer.invoke(channel, ...args) as Promise<T>

/**
 * Registers a listener that runs async work (flushing dirty buffers) and then reports
 * completion to main with `evtFlushDone`. Calls are serialised so overlapping requests
 * never race each other.
 */
function registerFlushListener(channel: string, callback: () => Promise<void> | void): () => void {
  let chain: Promise<void> = Promise.resolve()
  const listener = (): void => {
    chain = chain.then(async () => {
      try {
        await callback()
      } catch {
        /* a failed flush must never hang the window */
      }
      ipcRenderer.send(CH.evtFlushDone)
    })
  }
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api: LucidApi = {
  scripts: {
    list: (query) => invoke(CH.scriptsList, query ?? {}),
    get: (id) => invoke(CH.scriptsGet, id),
    create: (input) => invoke(CH.scriptsCreate, input ?? {}),
    update: (id, patch) => invoke(CH.scriptsUpdate, id, patch),
    remove: (id) => invoke(CH.scriptsDelete, id),
    duplicate: (id) => invoke(CH.scriptsDuplicate, id),
    toggleFavorite: (id) => invoke(CH.scriptsToggleFavorite, id),
    stats: () => invoke(CH.scriptsStats)
  },
  folders: {
    list: () => invoke(CH.foldersList),
    create: (name, parentId = null) => invoke(CH.foldersCreate, name, parentId),
    rename: (id, name) => invoke(CH.foldersRename, id, name),
    remove: (id) => invoke(CH.foldersDelete, id)
  },
  settings: {
    getAll: () => invoke(CH.settingsGetAll),
    set: (patch) => invoke(CH.settingsSet, patch),
    setMany: (patch) => invoke(CH.settingsSetMany, patch),
    reset: () => invoke(CH.settingsReset)
  },
  session: {
    get: () => invoke(CH.sessionGet),
    set: (session) => invoke(CH.sessionSet, session)
  },
  tools: {
    status: () => invoke(CH.toolsStatus),
    format: (request) => invoke(CH.toolsFormat, request),
    analyze: (request) => invoke(CH.toolsAnalyze, request),
    run: (request) => invoke(CH.toolsRun, request)
  },
  library: {
    importScripts: (folderId = null) => invoke(CH.dialogImportScripts, folderId),
    exportScript: (id) => invoke(CH.dialogExportScript, id),
    exportLibrary: () => invoke(CH.dialogExportLibrary),
    importLibrary: () => invoke(CH.dialogImportLibrary)
  },
  runs: {
    list: (limit = 50) => invoke(CH.runsList, limit),
    add: (run) => invoke(CH.runsAdd, run),
    clear: () => invoke(CH.runsClear)
  },
  app: {
    info: () => invoke(CH.appInfo),
    openExternal: (url) => invoke(CH.appOpenExternal, url),
    openDataDir: () => invoke(CH.appOpenDataDir),
    checkUpdates: (feedUrl) => invoke(CH.appCheckUpdates, feedUrl),
    relaunch: () => invoke(CH.appRelaunch),
    onMenuAction: (callback: (action: MenuAction) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, action: MenuAction): void => callback(action)
      ipcRenderer.on(CH.evtMenuAction, listener)
      return () => ipcRenderer.removeListener(CH.evtMenuAction, listener)
    },
    onBeforeClose: (callback: () => Promise<void> | void) => registerFlushListener(CH.evtBeforeClose, callback),
    onFlushRequest: (callback: () => Promise<void> | void) => registerFlushListener(CH.evtFlushRequest, callback)
  }
}

contextBridge.exposeInMainWorld('lucid', api)
