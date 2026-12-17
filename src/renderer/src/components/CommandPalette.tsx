import { useEffect, useMemo, useRef, useState, type JSX, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import {
  Activity,
  Braces,
  CheckCircle2,
  Code2,
  Database,
  Download,
  ExternalLink,
  FileCode2,
  FilePlus2,
  FolderInput,
  HardDrive,
  LibraryBig,
  Plus,
  Save,
  Search,
  Settings2,
  Sparkles,
  TerminalSquare,
  Upload,
  WrapText
} from 'lucide-react'
import type { MenuAction } from '@shared/channels'
import { fuzzyScore, timeAgo } from '../lib/format'
import { useStore } from '../store'

interface PaletteCommand {
  id: string
  group: string
  label: string
  hint?: string
  keys?: string
  icon: JSX.Element
  run: () => unknown
}

export function CommandPalette(): JSX.Element | null {
  const mode = useStore((s) => s.palette)
  const closePalette = useStore((s) => s.closePalette)
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)

  // Storage hooks used inside command closures (read fresh state when executed).
  const scripts = useStore((s) => s.scripts)
  const settings = useStore((s) => s.settings)

  const commands = useMemo<PaletteCommand[]>(() => {
    const getState = useStore.getState
    const dispatch = (action: MenuAction): void => {
      window.dispatchEvent(new CustomEvent<MenuAction>('lucid:menu-action', { detail: action }))
    }
    const base: PaletteCommand[] = [
      { id: 'new-script', group: 'Workspace', label: 'New script', keys: 'Ctrl N', icon: <FilePlus2 size={15} />, run: () => getState().newScript() },
      { id: 'save', group: 'Workspace', label: 'Save active script', keys: 'Ctrl S', icon: <Save size={15} />, run: () => dispatch('save') },
      { id: 'save-all', group: 'Workspace', label: 'Save all scripts', keys: 'Ctrl ⇧ S', icon: <Save size={15} />, run: () => getState().saveAll() },
      { id: 'format', group: 'Workspace', label: 'Format active script with StyLua', keys: 'Ctrl Alt F', icon: <Sparkles size={15} />, run: () => getState().formatActive() },
      { id: 'analyze', group: 'Workspace', label: 'Analyze active script (luau-analyze + selene)', keys: 'F6', icon: <Activity size={15} />, run: () => getState().analyzeActive() },
      { id: 'run', group: 'Workspace', label: 'Run active script in the local Luau runtime', keys: 'F8', icon: <TerminalSquare size={15} />, run: () => getState().runActive() },
      { id: 'toggle-panel', group: 'Workspace', label: 'Toggle output panel', keys: 'Ctrl J', icon: <TerminalSquare size={15} />, run: () => getState().toggleBottomPanel() },
      { id: 'find', group: 'Workspace', label: 'Find in active script', keys: 'Ctrl F', icon: <Search size={15} />, run: () => getState().bridge?.find() },
      { id: 'replace', group: 'Workspace', label: 'Replace in active script', keys: 'Ctrl H', icon: <Search size={15} />, run: () => getState().bridge?.replace() },

      { id: 'view-workspace', group: 'Navigate', label: 'Go to Workspace', keys: 'Ctrl 1', icon: <Code2 size={15} />, run: () => getState().setView('workspace') },
      { id: 'view-library', group: 'Navigate', label: 'Go to Script Library', keys: 'Ctrl 2', icon: <LibraryBig size={15} />, run: () => getState().setView('library') },
      { id: 'view-console', group: 'Navigate', label: 'Go to Development Console', keys: 'Ctrl 3', icon: <TerminalSquare size={15} />, run: () => getState().setView('console') },
      { id: 'view-utilities', group: 'Navigate', label: 'Go to Utilities', keys: 'Ctrl 4', icon: <Braces size={15} />, run: () => getState().setView('utilities') },
      { id: 'view-settings', group: 'Navigate', label: 'Go to Settings', keys: 'Ctrl 5', icon: <Settings2 size={15} />, run: () => getState().setView('settings') },

      { id: 'import-scripts', group: 'Library', label: 'Import .luau / .lua files…', icon: <Download size={15} />, run: () => getState().importScripts(null) },
      { id: 'import-library', group: 'Library', label: 'Import a library export (.json)…', icon: <FolderInput size={15} />, run: () => getState().importLibraryFile() },
      { id: 'export-library', group: 'Library', label: 'Export the whole library (.json)…', icon: <Upload size={15} />, run: () => getState().exportLibraryFile() },

      { id: 'toggle-minimap', group: 'Editor', label: `Toggle minimap (currently ${settings.minimap ? 'on' : 'off'})`, icon: <WrapText size={15} />, run: () => getState().setSettings({ minimap: !getState().settings.minimap }) },
      { id: 'toggle-wrap', group: 'Editor', label: `Toggle word wrap (currently ${settings.wordWrap ? 'on' : 'off'})`, icon: <WrapText size={15} />, run: () => getState().setSettings({ wordWrap: !getState().settings.wordWrap }) },
      { id: 'toggle-autosave', group: 'Editor', label: `Toggle autosave (currently ${settings.autosave ? 'on' : 'off'})`, icon: <CheckCircle2 size={15} />, run: () => getState().setSettings({ autosave: !getState().settings.autosave }) },

      { id: 'check-updates', group: 'Application', label: 'Check for updates', icon: <Sparkles size={15} />, run: () => { getState().setView('settings'); void getState().checkUpdates() } },
      { id: 'open-data', group: 'Application', label: 'Open data folder', icon: <Database size={15} />, run: () => void window.lucid.app.openDataDir() },
      { id: 'open-docs', group: 'Application', label: 'Open Roblox Creator documentation', icon: <ExternalLink size={15} />, run: () => void window.lucid.app.openExternal('https://create.roblox.com/docs') },
      { id: 'open-luau', group: 'Application', label: 'Open Luau language documentation', icon: <ExternalLink size={15} />, run: () => void window.lucid.app.openExternal('https://create.roblox.com/docs/luau') },
      { id: 'open-studio', group: 'Application', label: 'Roblox Studio download page', icon: <HardDrive size={15} />, run: () => void window.lucid.app.openExternal('https://create.roblox.com/docs/studio/setting-up-roblox-studio') },
      { id: 'about', group: 'Application', label: 'About & build information', icon: <FileCode2 size={15} />, run: () => getState().setView('settings') }
    ]

    if (mode !== 'scripts') return base

    const scriptCommands: PaletteCommand[] = scripts.map((script) => ({
      id: `script-${script.id}`,
      group: 'Scripts',
      label: script.title,
      hint: `${script.lineCount} lines · ${script.favorite ? '★ · ' : ''}updated ${timeAgo(script.updatedAt)}`,
      icon: <FileCode2 size={15} />,
      run: () => void getState().openScript(script.id)
    }))
    return [
      { id: 'new-script-quick', group: 'Actions', label: 'New script', keys: 'Enter', icon: <Plus size={15} />, run: () => getState().newScript() },
      ...scriptCommands
    ]
  }, [mode, scripts, settings.minimap, settings.wordWrap, settings.autosave])

  const results = useMemo(() => {
    const q = query.trim()
    if (!q) {
      // Keep group order stable; scripts mode preserves recency order from the library query.
      return mode === 'scripts' ? commands.slice(0, 60) : commands
    }
    const ranked = commands
      .map((command) => {
        const labelScore = fuzzyScore(q, command.label)
        const groupScore = fuzzyScore(q, `${command.group} ${command.label}`)
        return { command, score: Math.max(labelScore, groupScore > 0 ? groupScore - 8 : -1) + (command.group === 'Scripts' ? 0 : 0) }
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 60)
    return ranked.map((entry) => entry.command)
  }, [commands, query, mode])

  useEffect(() => {
    if (!mode) return
    setQuery('')
    setIndex(0)
    const timer = setTimeout(() => inputRef.current?.focus(), 20)
    return () => clearTimeout(timer)
  }, [mode])

  useEffect(() => {
    setIndex(0)
  }, [query])

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [index])

  if (!mode) return null

  const execute = (command: PaletteCommand | undefined): void => {
    if (!command) return
    closePalette()
    void Promise.resolve(command.run()).catch(() => undefined)
  }

  const onKeyDown = (event: ReactKeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault()
      closePalette()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setIndex((i) => (results.length === 0 ? 0 : (i + 1) % results.length))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setIndex((i) => (results.length === 0 ? 0 : (i - 1 + results.length) % results.length))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      execute(results[index])
    }
  }

  let lastGroup = ''

  return (
    <div
      className="anim-fade fixed inset-0 z-[60] flex justify-center bg-black/55 px-4 pt-[11vh] backdrop-blur-[3px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closePalette()
      }}
      data-testid="palette-backdrop"
    >
      <div
        className="anim-pop panel flex h-fit max-h-[64vh] w-[620px] max-w-full flex-col overflow-hidden shadow-[0_40px_100px_-24px_rgba(0,0,0,0.9)]"
        role="dialog"
        aria-label={mode === 'scripts' ? 'Quick open script' : 'Command palette'}
        data-testid="palette"
      >
        <div className="flex items-center gap-2.5 border-b border-line px-4">
          <Search size={15} className="shrink-0 text-mute" />
          <input
            ref={inputRef}
            className="h-[46px] flex-1 bg-transparent text-[13.5px] text-ink outline-none placeholder:text-mute"
            placeholder={mode === 'scripts' ? 'Search scripts by name…' : 'Type a command…'}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
            spellCheck={false}
            data-testid="palette-input"
          />
          <span className="kbd">Esc</span>
        </div>

        <div ref={listRef} className="scroll-area max-h-[46vh] py-1.5" role="listbox">
          {results.length === 0 ? (
            <div className="px-4 py-8 text-center text-[12.5px] text-mute">
              {mode === 'scripts' && scripts.length === 0 ? 'Your library is empty — create a script to get started.' : 'No matching commands.'}
            </div>
          ) : (
            results.map((command, i) => {
              const showGroup = command.group !== lastGroup
              lastGroup = command.group
              const selected = i === index
              return (
                <div key={command.id + i}>
                  {showGroup ? <div className="label px-4 pb-1 pt-2.5 text-[10px]">{command.group}</div> : null}
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    data-index={i}
                    data-testid="palette-item"
                    className={`mx-1.5 flex w-[calc(100%-12px)] items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-left transition-colors ${
                      selected ? 'bg-accent/15 text-ink shadow-[inset_0_0_0_1px_rgb(var(--accent-rgb)/0.3)]' : 'text-dim hover:bg-hover'
                    }`}
                    onMouseMove={() => setIndex(i)}
                    onClick={() => execute(command)}
                  >
                    <span className={selected ? 'text-accent' : 'text-mute'}>{command.icon}</span>
                    <span className="min-w-0 flex-1 truncate text-[13px]">{command.label}</span>
                    {command.hint ? <span className="shrink-0 text-[11px] text-mute">{command.hint}</span> : null}
                    {command.keys ? <span className="kbd shrink-0">{command.keys}</span> : null}
                  </button>
                </div>
              )
            })
          )}
        </div>

        <div className="flex items-center gap-4 border-t border-line bg-app/40 px-4 py-2 text-[11px] text-mute">
          <span className="flex items-center gap-1.5">
            <span className="kbd">↑</span>
            <span className="kbd">↓</span> navigate
          </span>
          <span className="flex items-center gap-1.5">
            <span className="kbd">Enter</span> run
          </span>
          <span className="flex-1" />
          <span>{mode === 'scripts' ? 'Quick open' : 'Commands'}</span>
        </div>
      </div>
    </div>
  )
}
