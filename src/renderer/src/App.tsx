import { useEffect, type JSX } from 'react'
import type { MenuAction } from '@shared/channels'
import { CommandPalette } from './components/CommandPalette'
import { ModalHost } from './components/Modal'
import { Sidebar } from './components/Sidebar'
import { StatusBar } from './components/StatusBar'
import { TitleBar } from './components/TitleBar'
import { ToastHost } from './components/Toasts'
import { useStore } from './store'
import { ConsoleView } from './views/ConsoleView'
import { LibraryView } from './views/LibraryView'
import { SettingsView } from './views/SettingsView'
import { UtilitiesView } from './views/UtilitiesView'
import { WorkspaceView } from './views/WorkspaceView'

/** Executes a named action coming from a menu event, a shortcut or a palette entry. */
export async function runMenuAction(action: MenuAction): Promise<void> {
  const s = useStore.getState()
  switch (action) {
    case 'new-script':
      await s.newScript()
      break
    case 'open-library':
      s.setView('library')
      break
    case 'save': {
      const id = s.activeTabId
      if (!id) break
      if (s.settings.formatOnSave) await s.formatActive()
      if (useStore.getState().tabs.some((t) => t.id === id)) await useStore.getState().saveTab(id)
      break
    }
    case 'save-all':
      await s.saveAll()
      break
    case 'format':
      await s.formatActive()
      break
    case 'analyze':
      await s.analyzeActive()
      break
    case 'run':
      await s.runActive()
      break
    case 'command-palette':
      s.openPalette('commands')
      break
    case 'quick-open':
      s.openPalette('scripts')
      break
    case 'close-tab':
      if (s.activeTabId) await s.closeTab(s.activeTabId)
      break
    case 'find':
      s.bridge?.find()
      break
    case 'replace':
      s.bridge?.replace()
      break
    case 'import-scripts':
      await s.importScripts(null)
      break
    case 'goto-view-workspace':
      s.setView('workspace')
      break
    case 'goto-view-library':
      s.setView('library')
      break
    case 'goto-view-console':
      s.setView('console')
      break
    case 'goto-view-utilities':
      s.setView('utilities')
      break
    case 'goto-view-settings':
      s.setView('settings')
      break
    default:
      break
  }
}

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

export function App(): JSX.Element {
  const booted = useStore((s) => s.booted)
  const bootError = useStore((s) => s.bootError)
  const activeView = useStore((s) => s.activeView)

  /* ---------------------------------- boot ---------------------------------- */
  useEffect(() => {
    void useStore.getState().boot()
  }, [])

  /* --------------------------- menu + shortcuts ----------------------------- */
  useEffect(() => {
    const lucid = window.lucid
    const offMenu = lucid.app.onMenuAction((action) => void runMenuAction(action))
    const offBeforeClose = lucid.app.onBeforeClose(() => useStore.getState().flushDirty())
    const offFlush = lucid.app.onFlushRequest(() => useStore.getState().flushDirty())

    const onKeyDown = (event: KeyboardEvent): void => {
      const state = useStore.getState()
      // Dialogs and the palette own the keyboard while they are open.
      if (state.modal || state.palette) return
      const mod = event.ctrlKey || event.metaKey
      const key = event.key.toLowerCase()
      const typing = isTypingTarget(event.target)

      const fire = (action: MenuAction): void => {
        event.preventDefault()
        event.stopPropagation()
        void runMenuAction(action)
      }

      if (mod && key === 's') {
        fire(event.shiftKey ? 'save-all' : 'save')
        return
      }
      if (mod && key === 'p') {
        event.preventDefault()
        event.stopPropagation()
        state.openPalette(event.shiftKey ? 'commands' : 'scripts')
        return
      }
      if (mod && key === 'n' && !event.shiftKey) {
        fire('new-script')
        return
      }
      if (mod && key === 'w' && !event.shiftKey && !typing) {
        fire('close-tab')
        return
      }
      if (mod && event.altKey && key === 'f') {
        fire('format')
        return
      }
      if (mod && !event.shiftKey && !event.altKey && ['1', '2', '3', '4', '5'].includes(event.key) && !typing) {
        const targets: Record<string, MenuAction> = {
          '1': 'goto-view-workspace',
          '2': 'goto-view-library',
          '3': 'goto-view-console',
          '4': 'goto-view-utilities',
          '5': 'goto-view-settings'
        }
        fire(targets[event.key])
        return
      }
      if (event.key === 'F6') {
        fire('analyze')
        return
      }
      if (event.key === 'F8') {
        fire('run')
        return
      }
      if (mod && key === 'j' && !typing) {
        event.preventDefault()
        event.stopPropagation()
        state.toggleBottomPanel()
      }
    }

    // Capture phase so Monaco's own keybindings (Ctrl+Shift+P, Alt+Shift+F, ...) do not swallow them.
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      offMenu()
      offBeforeClose()
      offFlush()
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [])

  if (bootError) {
    return (
      <div className="flex h-full items-center justify-center bg-app p-8">
        <div className="panel max-w-lg p-6">
          <div className="text-[15px] font-semibold text-ink">Lucid Studio could not start</div>
          <p className="mt-2 text-[12.5px] leading-relaxed text-dim">{bootError}</p>
          <p className="mt-3 text-[12px] leading-relaxed text-mute">
            Check that the local database folder is writable, then relaunch the app. The main-process log is in{' '}
            <span className="selectable font-mono text-[11.5px] text-dim">%APPDATA%\Lucid Studio\logs\main.log</span>.
          </p>
          <div className="mt-4 flex justify-end">
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              Try again
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (!booted) {
    return (
      <div className="flex h-full items-center justify-center bg-app">
        <div className="anim-fade flex flex-col items-center gap-4">
          <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-gradient shadow-[0_18px_50px_-14px_rgb(var(--accent-rgb)/0.9)]">
            <span className="text-[20px] font-bold leading-none text-white">L</span>
          </div>
          <div className="text-center">
            <div className="text-[13px] font-semibold text-ink">Lucid Studio</div>
            <div className="mt-0.5 text-[11.5px] text-mute">Opening your local workspace…</div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      <div className="ambient" />
      <TitleBar />
      <div className="relative z-10 flex min-h-0 flex-1">
        <Sidebar />
        <main className="relative min-w-0 flex-1 overflow-hidden">
          {/* The workspace stays mounted so Monaco models, undo history and cursor positions survive view switches. */}
          <div className={activeView === 'workspace' ? 'h-full' : 'hidden'} data-testid="view-workspace">
            <WorkspaceView />
          </div>
          {activeView === 'library' ? (
            <div className="anim-rise h-full" data-testid="view-library">
              <LibraryView />
            </div>
          ) : null}
          {activeView === 'console' ? (
            <div className="anim-rise h-full" data-testid="view-console">
              <ConsoleView />
            </div>
          ) : null}
          {activeView === 'utilities' ? (
            <div className="anim-rise h-full" data-testid="view-utilities">
              <UtilitiesView />
            </div>
          ) : null}
          {activeView === 'settings' ? (
            <div className="anim-rise h-full" data-testid="view-settings">
              <SettingsView />
            </div>
          ) : null}
        </main>
      </div>
      <StatusBar />
      <CommandPalette />
      <ModalHost />
      <ToastHost />
    </div>
  )
}
