import type { JSX } from 'react'
import { AlertTriangle, CircleDot, Database, HardDrive, XCircle } from 'lucide-react'
import { selectActiveTab, useStore } from '../store'
import { clockTime } from '../lib/format'

export function StatusBar(): JSX.Element {
  const tab = useStore(selectActiveTab)
  const cursor = useStore((s) => s.cursor)
  const settings = useStore((s) => s.settings)
  const tools = useStore((s) => s.tools)
  const view = useStore((s) => s.activeView)
  const toggleBottomPanel = useStore((s) => s.toggleBottomPanel)

  const errors = tab ? tab.diagnostics.filter((p) => p.severity === 'error').length : 0
  const warnings = tab ? tab.diagnostics.filter((p) => p.severity === 'warning').length : 0
  const stylua = tools?.tools.find((t) => t.name === 'stylua')
  const luau = tools?.tools.find((t) => t.name === 'luau')

  let saveLabel = ''
  let saveTone = 'text-mute'
  if (tab) {
    if (tab.saving) {
      saveLabel = 'Saving…'
      saveTone = 'text-accent'
    } else if (tab.dirty) {
      saveLabel = settings.autosave ? 'Autosaving…' : 'Unsaved changes'
      saveTone = settings.autosave ? 'text-accent' : 'text-amber-300'
    } else {
      saveLabel = `Saved ${clockTime(tab.savedAt)}`
    }
  }

  return (
    <footer className="relative z-20 flex h-[28px] shrink-0 items-center gap-3 border-t border-line bg-app/70 px-3 text-[11px] text-mute backdrop-blur-xl">
      {view === 'workspace' && tab ? (
        <>
          <span className="max-w-[220px] truncate font-medium text-dim">{tab.title}</span>
          <span className="text-line-strong">|</span>
          <span className="text-accent">Luau</span>
          <span className="tabular">
            Ln {cursor.line}, Col {cursor.column}
          </span>
          <span>{settings.insertSpaces ? `Spaces: ${settings.tabSize}` : `Tab size: ${settings.tabSize}`}</span>
          <span className="hidden xl:inline">UTF-8 · LF</span>
        </>
      ) : (
        <span className="font-medium text-dim">Lucid Studio</span>
      )}

      <div className="flex-1" />

      {tab ? (
        <>
          <button
            type="button"
            className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 transition-colors hover:bg-hover ${errors > 0 ? 'text-red-300' : 'text-mute hover:text-ink'}`}
            onClick={() => toggleBottomPanel('problems')}
            title="Show problems for the active script"
            data-testid="status-errors"
          >
            <XCircle size={12.5} />
            <span className="tabular">{errors}</span>
          </button>
          <button
            type="button"
            className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 transition-colors hover:bg-hover ${warnings > 0 ? 'text-amber-300' : 'text-mute hover:text-ink'}`}
            onClick={() => toggleBottomPanel('problems')}
            title="Show warnings for the active script"
            data-testid="status-warnings"
          >
            <AlertTriangle size={12.5} />
            <span className="tabular">{warnings}</span>
          </button>
          <span className="text-line-strong">|</span>
          <span className={`flex items-center gap-1.5 ${saveTone}`} data-testid="status-save">
            <CircleDot size={11} className={tab.saving || tab.dirty ? 'pulse-dot' : ''} />
            {saveLabel}
          </span>
        </>
      ) : null}

      <span className="text-line-strong">|</span>
      <span className="hidden items-center gap-1.5 lg:flex" title="Vendored Luau tooling versions">
        <HardDrive size={12} />
        {luau?.available ? `Luau ${luau.version ?? ''}` : 'Luau missing'}
        {stylua?.available ? ` · StyLua ${stylua.version ?? ''}` : ' · StyLua missing'}
      </span>
      <span className="text-line-strong">|</span>
      <span className="flex items-center gap-1.5" title="All data lives in a local SQLite database">
        <Database size={12} />
        Local · SQLite
      </span>
    </footer>
  )
}
