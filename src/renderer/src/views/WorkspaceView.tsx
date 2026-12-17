import { useEffect, useMemo, useRef, type JSX, type ReactNode } from 'react'
import {
  Activity,
  AlertTriangle,
  Download,
  ExternalLink,
  FileCode2,
  Info,
  LayoutTemplate,
  Loader2,
  PanelBottom,
  Play,
  Plus,
  Sparkles,
  X,
  XCircle
} from 'lucide-react'
import type { LogEntry, Problem, Settings } from '@shared/types'
import { Editor } from '../components/Editor'
import { EmptyState } from '../components/ui'
import { clockTime, timeAgo } from '../lib/format'
import { selectActiveTab, useStore, type TabState } from '../store'

export function WorkspaceView(): JSX.Element {
  const tabs = useStore((s) => s.tabs)
  const activeTabId = useStore((s) => s.activeTabId)
  const bottomPanel = useStore((s) => s.bottomPanel)
  const settings = useStore((s) => s.settings)
  const tools = useStore((s) => s.tools)
  const activeTab = useStore(selectActiveTab)

  const styluaOk = Boolean(tools?.tools.find((t) => t.name === 'stylua')?.available)
  const runOk = Boolean(tools?.tools.find((t) => t.name === 'luau')?.available)
  const analyzeOk = Boolean(tools?.ok)
  const hasTab = Boolean(activeTabId)

  // Optional: analyze a freshly opened tab once, when the user enabled it in settings.
  useEffect(() => {
    if (!settings.diagnosticsOnOpen || !activeTabId) return
    const state = useStore.getState()
    const tab = state.tabs.find((t) => t.id === activeTabId)
    if (tab && tab.analyzedAt === null && !tab.analyzing && state.tools?.ok) void state.analyzeActive()
  }, [activeTabId, settings.diagnosticsOnOpen])

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* tab strip + editor toolbar */}
      <div className="flex h-[42px] shrink-0 items-stretch border-b border-line bg-panel/50">
        <div className="scroll-area flex min-w-0 flex-1 items-stretch overflow-y-hidden" role="tablist" aria-label="Open scripts">
          {tabs.map((tab) => (
            <TabButton key={tab.id} tab={tab} active={tab.id === activeTabId} />
          ))}
          <button
            type="button"
            className="mx-1 my-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-mute transition-colors hover:bg-hover hover:text-ink"
            title="New script (Ctrl+N)"
            aria-label="New script"
            data-testid="tab-new"
            onClick={() => void useStore.getState().newScript()}
          >
            <Plus size={15} />
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1 border-l border-line px-2">
          <ToolbarButton
            icon={<Sparkles size={14} />}
            label="Format"
            title="Format with StyLua (Ctrl+Alt+F)"
            disabled={!hasTab || !styluaOk}
            onClick={() => void useStore.getState().formatActive()}
            testId="toolbar-format"
          />
          <ToolbarButton
            icon={activeTab?.analyzing ? <Loader2 size={14} className="animate-spin" /> : <Activity size={14} />}
            label="Analyze"
            title="Analyze with luau-analyze + selene (F6)"
            disabled={!hasTab || !analyzeOk || Boolean(activeTab?.analyzing)}
            onClick={() => void useStore.getState().analyzeActive()}
            testId="toolbar-analyze"
          />
          <ToolbarButton
            icon={<Play size={14} />}
            label="Run"
            title="Run in the local Luau runtime — no Roblox API (F8)"
            disabled={!hasTab || !runOk}
            onClick={() => void useStore.getState().runActive()}
            testId="toolbar-run"
          />
          <span className="mx-1 h-5 w-px bg-line" />
          <button
            type="button"
            className={`icon-btn ${bottomPanel ? 'bg-accent/12 text-accent' : ''}`}
            title="Toggle output panel (Ctrl+J)"
            aria-label="Toggle output panel"
            data-testid="toolbar-panel"
            onClick={() => useStore.getState().toggleBottomPanel()}
          >
            <PanelBottom size={15} />
          </button>
        </div>
      </div>

      {/* editor surface */}
      <div className="relative min-h-0 flex-1 bg-panel/25">
        <Editor />
        {tabs.length === 0 ? <EmptyWorkspace /> : null}
      </div>

      {bottomPanel && tabs.length > 0 ? <BottomPanel panel={bottomPanel} /> : null}
    </div>
  )
}

function TabButton({ tab, active }: { tab: TabState; active: boolean }): JSX.Element {
  return (
    <div
      role="tab"
      aria-selected={active}
      data-testid="editor-tab"
      data-active={active}
      className={`group relative flex min-w-0 max-w-[230px] shrink-0 cursor-pointer items-center gap-2 border-r border-line px-3 text-[12px] transition-colors ${
        active ? 'bg-app text-ink' : 'text-mute hover:bg-hover hover:text-dim'
      }`}
      onClick={() => useStore.getState().setActiveTab(tab.id)}
      onAuxClick={(event) => {
        if (event.button === 1) void useStore.getState().closeTab(tab.id)
      }}
      title={tab.title}
    >
      {active ? <span className="absolute inset-x-0 top-0 h-[2px] bg-accent-gradient" /> : null}
      <FileCode2 size={13} className={active ? 'shrink-0 text-accent' : 'shrink-0 text-mute'} />
      <span className="min-w-0 flex-1 truncate">{tab.title}</span>
      {tab.analyzing ? <Loader2 size={12} className="shrink-0 animate-spin text-accent" /> : null}
      {tab.dirty && !tab.analyzing ? (
        <span className="h-[6px] w-[6px] shrink-0 rounded-full bg-accent" title="Unsaved changes" data-testid="tab-dirty" />
      ) : null}
      <button
        type="button"
        className={`icon-btn h-5 w-5 shrink-0 ${active ? 'opacity-60' : 'opacity-0 group-hover:opacity-100'}`}
        aria-label={`Close ${tab.title}`}
        title="Close tab"
        data-testid="tab-close"
        onClick={(event) => {
          event.stopPropagation()
          void useStore.getState().closeTab(tab.id)
        }}
      >
        <X size={12} />
      </button>
    </div>
  )
}

function ToolbarButton({
  icon,
  label,
  title,
  disabled,
  onClick,
  testId
}: {
  icon: ReactNode
  label: string
  title: string
  disabled?: boolean
  onClick: () => void
  testId?: string
}): JSX.Element {
  return (
    <button
      type="button"
      className="btn btn-ghost h-[28px] gap-1.5 px-2 text-[11.5px]"
      title={title}
      disabled={disabled}
      onClick={onClick}
      data-testid={testId}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}

function EmptyWorkspace(): JSX.Element {
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-app/55 backdrop-blur-[2px]" data-testid="workspace-empty">
      <EmptyState
        icon={<FileCode2 size={22} />}
        title="No script open"
        description="Create a script, import .luau files, or start from a template. Everything is stored in your local library."
        action={
          <>
            <button type="button" className="btn btn-primary" data-testid="empty-new-script" onClick={() => void useStore.getState().newScript()}>
              <Plus size={14} />
              New script
            </button>
            <button type="button" className="btn" onClick={() => void useStore.getState().importScripts(null)}>
              <Download size={14} />
              Import files
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                const state = useStore.getState()
                state.setUtilitiesTab('templates')
                state.setView('utilities')
              }}
            >
              <LayoutTemplate size={14} />
              Templates
            </button>
          </>
        }
      />
    </div>
  )
}

function BottomPanel({ panel }: { panel: 'output' | 'problems' }): JSX.Element {
  const toggle = useStore((s) => s.toggleBottomPanel)
  const active = useStore(selectActiveTab)
  const logs = useStore((s) => s.logs)
  const settings = useStore((s) => s.settings)
  const outputRef = useRef<HTMLDivElement | null>(null)

  const problems = active?.diagnostics ?? []
  const errorCount = problems.filter((p) => p.severity === 'error').length
  const warningCount = problems.filter((p) => p.severity === 'warning').length
  const visibleLogs = useMemo(() => logs.slice(-150), [logs])

  useEffect(() => {
    if (panel !== 'output') return
    const el = outputRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [visibleLogs, panel])

  return (
    <section className="flex h-[228px] shrink-0 flex-col border-t border-line bg-panel/75" data-testid="bottom-panel">
      <header className="flex h-[36px] shrink-0 items-center gap-1 border-b border-line px-2">
        <PanelTab
          active={panel === 'problems'}
          onClick={() => toggle('problems')}
          testId="bottom-tab-problems"
          label={
            <>
              Problems
              <span className={`tabular rounded-md px-1.5 text-[10.5px] ${problems.length > 0 ? 'bg-accent/15 text-accent' : 'bg-raised text-mute'}`}>{problems.length}</span>
            </>
          }
        />
        <PanelTab active={panel === 'output'} onClick={() => toggle('output')} testId="bottom-tab-output" label="Output" />
        <div className="flex-1" />
        {panel === 'problems' && active?.analyzedAt ? (
          <span className="text-[11px] text-mute">
            {errorCount} errors · {warningCount} warnings · checked {timeAgo(active.analyzedAt)}
          </span>
        ) : null}
        <button
          type="button"
          className="icon-btn h-6 w-6"
          title="Open the full Development Console"
          aria-label="Open the full Development Console"
          data-testid="panel-open-console"
          onClick={() => useStore.getState().setView('console')}
        >
          <ExternalLink size={13} />
        </button>
        <button type="button" className="icon-btn h-6 w-6" title="Hide panel (Ctrl+J)" aria-label="Hide panel" onClick={() => toggle()}>
          <X size={13} />
        </button>
      </header>

      {panel === 'problems' ? (
        problems.length === 0 ? (
          <div className="flex flex-1 items-center justify-center gap-2 px-6 text-center text-[12px] text-mute">
            <Info size={14} className="shrink-0" />
            <span>
              No findings for {active ? `“${active.title}”` : 'the active script'}. Run <span className="kbd">F6</span> to check it with luau-analyze and selene.
            </span>
          </div>
        ) : (
          <div className="scroll-area min-h-0 flex-1 py-1" data-testid="problems-list">
            {problems.map((problem, index) => (
              <ProblemRow key={`${problem.line}:${problem.column}:${index}`} problem={problem} />
            ))}
          </div>
        )
      ) : (
        <div ref={outputRef} className="scroll-area min-h-0 flex-1 py-1.5" data-testid="output-list">
          {visibleLogs.length === 0 ? (
            <div className="flex h-full items-center justify-center text-[12px] text-mute">Nothing logged yet.</div>
          ) : (
            visibleLogs.map((entry) => <OutputRow key={entry.id} entry={entry} settings={settings} />)
          )}
        </div>
      )}
    </section>
  )
}

function PanelTab({
  active,
  onClick,
  label,
  testId
}: {
  active: boolean
  onClick: () => void
  label: ReactNode
  testId: string
}): JSX.Element {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className={`flex h-full items-center gap-1.5 border-b-2 px-2.5 text-[12px] font-medium transition-colors ${
        active ? 'border-accent text-ink' : 'border-transparent text-mute hover:text-dim'
      }`}
    >
      {label}
    </button>
  )
}

function ProblemRow({ problem }: { problem: Problem }): JSX.Element {
  const icon =
    problem.severity === 'error' ? (
      <XCircle size={13} className="mt-[3px] shrink-0 text-red-300" />
    ) : problem.severity === 'warning' ? (
      <AlertTriangle size={13} className="mt-[3px] shrink-0 text-amber-300" />
    ) : (
      <Info size={13} className="mt-[3px] shrink-0 text-sky-300" />
    )
  return (
    <button
      type="button"
      className="flex w-full items-start gap-2.5 px-3 py-[5px] text-left transition-colors hover:bg-hover"
      title="Jump to this location in the editor"
      data-testid="problem-row"
      onClick={() => useStore.getState().bridge?.goTo(problem.line, problem.column)}
    >
      {icon}
      <span className="tabular w-[92px] shrink-0 pt-[1px] text-[11px] text-mute">
        Ln {problem.line}, Col {problem.column}
      </span>
      <span className="selectable min-w-0 flex-1 text-[12px] leading-relaxed text-dim">{problem.message}</span>
      {problem.code ? <span className="chip h-[19px] shrink-0 px-1.5 text-[10px]">{problem.code}</span> : null}
      <span className="chip h-[19px] shrink-0 px-1.5 text-[10px] text-mute">{problem.source}</span>
    </button>
  )
}

const LEVEL_DOT: Record<LogEntry['level'], string> = {
  info: 'bg-sky-300',
  warn: 'bg-amber-300',
  error: 'bg-red-400',
  success: 'bg-emerald-400',
  system: 'bg-accent',
  debug: 'bg-mute'
}

const LEVEL_TEXT: Record<LogEntry['level'], string> = {
  info: 'text-dim',
  warn: 'text-amber-200',
  error: 'text-red-200',
  success: 'text-emerald-200',
  system: 'text-ink',
  debug: 'text-mute'
}

function OutputRow({ entry, settings }: { entry: LogEntry; settings: Settings }): JSX.Element {
  return (
    <div className="flex items-start gap-2 px-3 py-[2px] font-mono text-[11.5px] leading-relaxed" style={{ fontFamily: settings.fontFamily }}>
      <span className="tabular shrink-0 pt-[1px] text-[10.5px] text-mute">{clockTime(entry.ts)}</span>
      <span className={`mt-[6px] h-[6px] w-[6px] shrink-0 rounded-full ${LEVEL_DOT[entry.level]}`} />
      <span className={`selectable min-w-0 flex-1 whitespace-pre-wrap break-words ${LEVEL_TEXT[entry.level]}`}>{entry.message}</span>
      {entry.scriptTitle && entry.line ? (
        <button
          type="button"
          className="kbd ml-1 shrink-0 border-0 focus-ring"
          title={`Go to ${entry.scriptTitle} line ${entry.line}`}
          onClick={() => useStore.getState().bridge?.goTo(entry.line ?? 1, entry.column ?? 1)}
        >
          Ln {entry.line}
        </button>
      ) : null}
    </div>
  )
}
