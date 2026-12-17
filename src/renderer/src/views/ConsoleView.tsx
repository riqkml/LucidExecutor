import { useEffect, useMemo, useRef, useState, type JSX } from 'react'
import { Activity, AlertTriangle, CheckCircle2, CircleSlash, Clock, Eraser, Play, Search, TerminalSquare, Trash2, XCircle } from 'lucide-react'
import type { LogEntry, LogLevel, RunRecord } from '@shared/types'
import { clockTime, formatDuration, pluralize, timeAgo } from '../lib/format'
import { useStore } from '../store'

type LevelFilter = 'all' | 'error' | 'warn' | 'info' | 'success' | 'system'

const LEVEL_FILTERS: Array<{ id: LevelFilter; label: string; dot?: string }> = [
  { id: 'all', label: 'All' },
  { id: 'error', label: 'Errors', dot: 'bg-red-400' },
  { id: 'warn', label: 'Warnings', dot: 'bg-amber-300' },
  { id: 'info', label: 'Info', dot: 'bg-sky-300' },
  { id: 'success', label: 'Success', dot: 'bg-emerald-400' },
  { id: 'system', label: 'System', dot: 'bg-accent' }
]

const DOT: Record<LogLevel, string> = {
  info: 'bg-sky-300',
  warn: 'bg-amber-300',
  error: 'bg-red-400',
  success: 'bg-emerald-400',
  system: 'bg-accent',
  debug: 'bg-mute'
}

const MESSAGE_TONE: Record<LogLevel, string> = {
  info: 'text-dim',
  warn: 'text-amber-200',
  error: 'text-red-200',
  success: 'text-emerald-200',
  system: 'text-ink',
  debug: 'text-mute'
}

export function ConsoleView(): JSX.Element {
  const logs = useStore((s) => s.logs)
  const runs = useStore((s) => s.runs)
  const clearLogs = useStore((s) => s.clearLogs)
  const [level, setLevel] = useState<LevelFilter>('all')
  const [query, setQuery] = useState('')
  const [follow, setFollow] = useState(true)
  const scrollRef = useRef<HTMLDivElement | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return logs.filter((entry) => {
      if (level !== 'all' && entry.level !== level) return false
      if (!q) return true
      return (
        entry.message.toLowerCase().includes(q) ||
        entry.source.includes(q) ||
        (entry.scriptTitle ?? '').toLowerCase().includes(q)
      )
    })
  }, [logs, level, query])

  useEffect(() => {
    if (!follow) return
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [filtered.length, follow])

  const errorCount = logs.filter((l) => l.level === 'error').length
  const warnCount = logs.filter((l) => l.level === 'warn').length

  const clearHistory = async (): Promise<void> => {
    try {
      await window.lucid.runs.clear()
      await useStore.getState().refreshRuns()
      useStore.getState().toast('success', 'Run history cleared')
    } catch (error) {
      useStore.getState().toast('error', `Could not clear run history: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-3 border-b border-line px-5 py-3.5">
        <div className="min-w-0">
          <h1 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">Development Console</h1>
          <div className="mt-0.5 text-[11.5px] text-mute">
            Local output from the editor, the Luau tooling and the local runtime. Nothing here leaves your machine.
          </div>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            className="btn"
            title="Analyze the active script (F6)"
            onClick={() => {
              const state = useStore.getState()
              void state.analyzeActive()
              if (state.activeView !== 'workspace') return
            }}
          >
            <Activity size={14} />
            Analyze active
          </button>
          <button type="button" className="btn" title="Run the active script in the local Luau runtime (F8)" onClick={() => void useStore.getState().runActive()}>
            <Play size={14} />
            Run active
          </button>
          <button type="button" className="btn" title="Clear the output stream" data-testid="console-clear" onClick={clearLogs}>
            <Eraser size={14} />
            Clear output
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* log stream */}
        <section className="flex min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-line bg-panel/30 px-4 py-2">
            {LEVEL_FILTERS.map((option) => {
              const active = level === option.id
              const count =
                option.id === 'all' ? logs.length : logs.filter((l) => l.level === option.id).length
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setLevel(option.id)}
                  className={`flex h-[24px] items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
                    active ? 'border-[rgb(var(--accent-rgb)/0.4)] bg-accent/12 text-ink' : 'border-line bg-raised/60 text-mute hover:text-ink'
                  }`}
                  aria-pressed={active}
                  data-testid={`console-filter-${option.id}`}
                >
                  {option.dot ? <span className={`h-[6px] w-[6px] rounded-full ${option.dot}`} /> : null}
                  {option.label}
                  <span className="tabular text-[10px] text-mute">{count}</span>
                </button>
              )
            })}

            <div className="relative ml-auto w-[220px]">
              <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-mute" />
              <input
                className="input h-[28px] pl-7 text-[12px]"
                placeholder="Filter output…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                spellCheck={false}
                aria-label="Filter console output"
                data-testid="console-search"
              />
            </div>
            <button
              type="button"
              className={`btn h-[28px] px-2.5 text-[11.5px] ${follow ? 'border-[rgb(var(--accent-rgb)/0.4)] text-accent' : ''}`}
              onClick={() => setFollow((v) => !v)}
              title="Automatically scroll to the newest entry"
              aria-pressed={follow}
            >
              Follow
            </button>
          </div>

          <div
            ref={scrollRef}
            className="scroll-area min-h-0 flex-1 bg-app/30 py-2 font-mono text-[12px]"
            style={{ fontFamily: 'var(--font-code, Consolas, monospace)' }}
            data-testid="console-log"
          >
            {filtered.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center font-sans text-[12.5px] text-mute">
                <TerminalSquare size={22} className="text-mute" />
                {logs.length === 0 ? (
                  <>
                    <div className="text-dim">No output yet</div>
                    <div className="max-w-md leading-relaxed">
                      Open a script and press <span className="kbd">F6</span> to analyze it or <span className="kbd">F8</span> to run it locally. Results,
                      errors and tool output appear here.
                    </div>
                  </>
                ) : (
                  <div>No entries match the current filter.</div>
                )}
              </div>
            ) : (
              filtered.map((entry) => <LogRow key={entry.id} entry={entry} />)
            )}
          </div>

          <div className="flex h-[28px] shrink-0 items-center gap-3 border-t border-line px-4 text-[11px] text-mute">
            <span>
              {pluralize(filtered.length, 'entry', 'entries')}
              {filtered.length !== logs.length ? ` of ${logs.length}` : ''}
            </span>
            <span className="text-red-300">{errorCount} errors</span>
            <span className="text-amber-300">{warnCount} warnings</span>
            <span className="flex-1" />
            <span>Log keeps the most recent 600 entries for this session</span>
          </div>
        </section>

        {/* run history */}
        <aside className="flex w-[318px] shrink-0 flex-col border-l border-line bg-panel/30">
          <div className="flex h-[41px] shrink-0 items-center justify-between border-b border-line px-4">
            <span className="label text-[10px]">Run history</span>
            <button type="button" className="icon-btn h-6 w-6" title="Clear run history" aria-label="Clear run history" onClick={() => void clearHistory()} data-testid="runs-clear">
              <Trash2 size={13} />
            </button>
          </div>
          <div className="scroll-area min-h-0 flex-1 p-2.5" data-testid="run-history">
            {runs.length === 0 ? (
              <div className="px-2 py-6 text-center text-[12px] leading-relaxed text-mute">
                Runs and analyses you start are recorded here — the last 200 are kept in the local database.
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                {runs.map((run) => (
                  <RunRow key={run.id} run={run} />
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}

function LogRow({ entry }: { entry: LogEntry }): JSX.Element {
  const jumpable = Boolean(entry.scriptId && entry.line)
  return (
    <div className="flex items-start gap-2.5 px-4 py-[3px] leading-relaxed transition-colors hover:bg-hover/60" data-testid="console-row">
      <span className="tabular w-[62px] shrink-0 pt-[1px] text-[10.5px] text-mute">{clockTime(entry.ts)}</span>
      <span className={`mt-[7px] h-[6px] w-[6px] shrink-0 rounded-full ${DOT[entry.level]}`} />
      <span className="w-[58px] shrink-0 pt-[1px] text-[10px] uppercase tracking-wider text-mute">{entry.source}</span>
      <span className={`selectable min-w-0 flex-1 whitespace-pre-wrap break-words ${MESSAGE_TONE[entry.level]}`}>{entry.message}</span>
      {jumpable ? (
        <button
          type="button"
          className="kbd shrink-0 border-0 focus-ring"
          title={`Open ${entry.scriptTitle ?? 'script'} at line ${entry.line}`}
          data-testid="log-jump"
          onClick={() => void useStore.getState().revealLocation(entry.scriptId as string, entry.line as number, entry.column ?? 1)}
        >
          {entry.scriptTitle ? `${entry.scriptTitle} ` : ''}Ln {entry.line}
        </button>
      ) : null}
    </div>
  )
}

function runIcon(run: RunRecord): JSX.Element {
  switch (run.status) {
    case 'ok':
    case 'clean':
      return <CheckCircle2 size={14} className="text-emerald-300" />
    case 'problems':
      return <AlertTriangle size={14} className="text-amber-300" />
    case 'timeout':
      return <Clock size={14} className="text-amber-300" />
    case 'failed':
      return <CircleSlash size={14} className="text-mute" />
    default:
      return <XCircle size={14} className="text-red-300" />
  }
}

const STATUS_LABEL: Record<RunRecord['status'], string> = {
  ok: 'finished',
  error: 'error',
  timeout: 'timed out',
  failed: 'could not start',
  clean: 'clean',
  problems: 'findings'
}

function RunRow({ run }: { run: RunRecord }): JSX.Element {
  const scriptExists = useStore((s) => s.scripts.some((sc) => sc.id === run.scriptId))
  const firstLine = run.output.split(/\r?\n/).find((line) => line.trim().length > 0)
  const open = (): void => {
    if (run.scriptId && scriptExists) void useStore.getState().openScript(run.scriptId)
  }
  return (
    <button
      type="button"
      data-testid="run-row"
      className={`card-hover w-full rounded-xl border border-line bg-panel/60 px-3 py-2.5 text-left ${run.scriptId && scriptExists ? 'cursor-pointer' : 'cursor-default'}`}
      onClick={open}
      title={run.scriptId && scriptExists ? 'Open this script in the editor' : undefined}
    >
      <div className="flex items-center gap-2">
        {runIcon(run)}
        <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-ink">{run.scriptTitle}</span>
        <span className="chip h-[19px] px-1.5 text-[10px]">{run.mode === 'run' ? 'run' : 'check'}</span>
      </div>
      <div className="mt-1.5 flex items-center gap-2 text-[11px] text-mute">
        <span>{STATUS_LABEL[run.status]}</span>
        <span>·</span>
        <span className="tabular">{formatDuration(run.durationMs)}</span>
        {run.problemCount > 0 ? (
          <>
            <span>·</span>
            <span>{pluralize(run.problemCount, 'finding')}</span>
          </>
        ) : null}
        <span className="ml-auto">{timeAgo(run.startedAt)}</span>
      </div>
      {firstLine ? (
        <div className="mt-1.5 truncate font-mono text-[10.5px] text-mute" style={{ fontFamily: 'var(--font-code, Consolas, monospace)' }}>
          {firstLine}
        </div>
      ) : null}
    </button>
  )
}
