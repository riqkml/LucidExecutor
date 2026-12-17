/** Canonical IPC channel names. Imported by main, preload and (types only) renderer. */
export const CH = {
  /* scripts */
  scriptsList: 'scripts:list',
  scriptsGet: 'scripts:get',
  scriptsCreate: 'scripts:create',
  scriptsUpdate: 'scripts:update',
  scriptsDelete: 'scripts:delete',
  scriptsDuplicate: 'scripts:duplicate',
  scriptsToggleFavorite: 'scripts:toggle-favorite',
  scriptsSetFolder: 'scripts:set-folder',
  scriptsStats: 'scripts:stats',
  /* folders */
  foldersList: 'folders:list',
  foldersCreate: 'folders:create',
  foldersRename: 'folders:rename',
  foldersDelete: 'folders:delete',
  /* settings + session */
  settingsGetAll: 'settings:get-all',
  settingsSet: 'settings:set',
  settingsSetMany: 'settings:set-many',
  settingsReset: 'settings:reset',
  sessionGet: 'session:get',
  sessionSet: 'session:set',
  /* tools */
  toolsStatus: 'tools:status',
  toolsFormat: 'tools:format',
  toolsAnalyze: 'tools:analyze',
  toolsRun: 'tools:run',
  /* files */
  dialogImportScripts: 'dialog:import-scripts',
  dialogExportScript: 'dialog:export-script',
  dialogExportLibrary: 'dialog:export-library',
  dialogImportLibrary: 'dialog:import-library',
  /* runs + logs */
  runsList: 'runs:list',
  runsAdd: 'runs:add',
  runsClear: 'runs:clear',
  /* app */
  appInfo: 'app:info',
  appOpenExternal: 'app:open-external',
  appOpenDataDir: 'app:open-data-dir',
  appRelaunch: 'app:relaunch',
  appCheckUpdates: 'app:check-updates',
  /* events from main → renderer */
  evtMenuAction: 'event:menu-action',
  evtBeforeClose: 'event:before-close',
  evtFlushRequest: 'event:flush-request',
  evtFlushDone: 'event:flush-done'
} as const

export type ChannelName = (typeof CH)[keyof typeof CH]

/** Actions emitted by the application menu / keyboard accelerators. */
export type MenuAction =
  | 'new-script'
  | 'open-library'
  | 'save'
  | 'save-all'
  | 'format'
  | 'analyze'
  | 'run'
  | 'command-palette'
  | 'quick-open'
  | 'goto-view-workspace'
  | 'goto-view-library'
  | 'goto-view-console'
  | 'goto-view-utilities'
  | 'goto-view-settings'
  | 'import-scripts'
  | 'close-tab'
  | 'find'
  | 'replace'
