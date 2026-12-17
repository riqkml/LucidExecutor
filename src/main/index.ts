import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron'
import { appendFileSync, existsSync, mkdirSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { CH } from '@shared/channels'
import type { Db } from './db'
import { openDatabase } from './db'
import { databasePathFor, registerIpc } from './ipc'

/* -------------------------------------------------------------------------- */
/* Paths + logging (must run before app is ready)                              */
/* -------------------------------------------------------------------------- */

// Tests and portable setups can redirect all user data to a scratch directory.
const userDataOverride = process.env.LUCID_USER_DATA
if (userDataOverride && userDataOverride.trim().length > 0) {
  app.setPath('userData', userDataOverride)
}

const dataDir = app.getPath('userData')
const logsDir = join(dataDir, 'logs')
const logFile = join(logsDir, 'main.log')
mkdirSync(logsDir, { recursive: true })

function logLine(message: string): void {
  try {
    if (existsSync(logFile) && statSync(logFile).size > 1024 * 1024) {
      renameSync(logFile, `${logFile}.1`)
    }
    appendFileSync(logFile, `[${new Date().toISOString()}] ${message}\n`, 'utf8')
  } catch {
    /* logging must never crash the app */
  }
}

process.on('uncaughtException', (error) => logLine(`uncaughtException: ${error.stack ?? error.message}`))
process.on('unhandledRejection', (reason) => logLine(`unhandledRejection: ${String(reason)}`))

/* -------------------------------------------------------------------------- */
/* Single instance                                                             */
/* -------------------------------------------------------------------------- */

let mainWindow: BrowserWindow | null = null
let db: Db | null = null
let pendingCloser: (() => void) | null = null

ipcMain.on(CH.evtFlushDone, () => {
  const closer = pendingCloser
  pendingCloser = null
  if (closer) closer()
})

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })
}

/* -------------------------------------------------------------------------- */
/* Window                                                                      */
/* -------------------------------------------------------------------------- */

function resolveBinDir(): string {
  const override = process.env.LUCID_BIN_DIR
  if (override && existsSync(override)) return override
  if (app.isPackaged) return join(process.resourcesPath, 'bin')
  return join(app.getAppPath(), 'resources', 'bin')
}

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1480,
    height: 930,
    minWidth: 1080,
    minHeight: 680,
    show: false,
    backgroundColor: '#07070f',
    title: 'Lucid Studio',
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#07070f', symbolColor: '#a3a3c2', height: 40 },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      webSecurity: true
    }
  })

  win.once('ready-to-show', () => win.show())

  /* -------- flush unsaved buffers before the window is allowed to close -------- */
  let closeApproved = false
  let closeFallback: ReturnType<typeof setTimeout> | null = null
  win.on('close', (event) => {
    if (closeApproved) return
    event.preventDefault()
    pendingCloser = () => {
      closeApproved = true
      if (closeFallback) clearTimeout(closeFallback)
      closeFallback = null
      if (!win.isDestroyed()) win.close()
    }
    win.webContents.send(CH.evtBeforeClose)
    // Never let a wedged renderer block closing the app.
    closeFallback = setTimeout(() => pendingCloser?.(), 1500)
  })

  // Flush dirty buffers to SQLite whenever the window loses focus.
  win.on('blur', () => {
    if (!win.isDestroyed()) win.webContents.send(CH.evtFlushRequest)
  })

  // Never navigate the app window away or open child windows; external links go to the OS browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event, url) => {
    const devUrl = process.env.ELECTRON_RENDERER_URL
    const isDev = Boolean(devUrl) && url.startsWith(devUrl as string)
    if (!isDev) {
      event.preventDefault()
      if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
    }
  })

  // F12 / Ctrl+Shift+I toggle DevTools regardless of the (hidden) menu bar.
  win.webContents.on('before-input-event', (event, input) => {
    const isF12 = input.key === 'F12'
    const isInspect = (input.control || input.meta) && input.shift && input.key.toLowerCase() === 'i'
    if (input.type === 'keyDown' && (isF12 || isInspect)) {
      win.webContents.toggleDevTools()
      event.preventDefault()
    }
  })

  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null
  })

  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
    void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return win
}

/* -------------------------------------------------------------------------- */
/* Lifecycle                                                                   */
/* -------------------------------------------------------------------------- */

app.whenReady().then(() => {
  Menu.setApplicationMenu(null)

  try {
    const dbPath = databasePathFor(dataDir)
    db = openDatabase(dbPath)
    logLine(`startup: Lucid Studio ${app.getVersion()} electron=${process.versions.electron} node=${process.versions.node} db=${dbPath}`)
    registerIpc({
      db,
      binDir: resolveBinDir(),
      dataDir,
      dbPath,
      logsDir,
      getWindow: () => mainWindow
    })
  } catch (error) {
    logLine(`fatal: could not initialise the local database: ${String(error)}`)
    dialog.showErrorBox('Lucid Studio could not start', `The local database could not be opened.\n\n${String(error)}\n\nData folder: ${dataDir}`)
    app.exit(1)
    return
  }

  mainWindow = createWindow()

  // Warm the window on macOS when the dock icon is clicked with no windows open.
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) mainWindow = createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => {
  if (db) {
    try {
      db.close()
    } catch {
      /* closing an already-closed handle is harmless */
    }
    db = null
    logLine('shutdown: database closed')
  }
})
