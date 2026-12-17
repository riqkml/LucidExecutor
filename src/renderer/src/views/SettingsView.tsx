import { useEffect, useState, type JSX, type ReactNode } from 'react'
import {
  Activity,
  Check,
  Database,
  Download,
  ExternalLink,
  Info,
  Palette,
  Power,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Upload
} from 'lucide-react'
import { ACCENTS, FONT_OPTIONS, LIMITS, THEMES } from '@shared/defaults'
import type { Settings, UpdateCheckResult, ViewId } from '@shared/types'
import { SettingRow, Toggle } from '../components/ui'
import { formatBytes, formatDateTime } from '../lib/format'
import { useStore } from '../store'

type Section = 'appearance' | 'editor' | 'workflow' | 'tools' | 'updates' | 'data'

const SECTIONS: Array<{ id: Section; label: string; hint: string; icon: JSX.Element }> = [
  { id: 'appearance', label: 'Appearance', hint: 'Theme and accent colour', icon: <Palette size={15} /> },
  { id: 'editor', label: 'Editor', hint: 'Fonts, indentation, layout', icon: <SlidersHorizontal size={15} /> },
  { id: 'workflow', label: 'Autosave & startup', hint: 'Saving, session, launch view', icon: <Activity size={15} /> },
  { id: 'tools', label: 'Luau tools', hint: 'StyLua, luau, selene status', icon: <ShieldCheck size={15} /> },
  { id: 'updates', label: 'Updates', hint: 'Update feed and version', icon: <Sparkles size={15} /> },
  { id: 'data', label: 'Data & about', hint: 'Storage, library files, build info', icon: <Database size={15} /> }
]

function Card({ title, description, children, actions }: { title: string; description?: string; children: ReactNode; actions?: ReactNode }): JSX.Element {
  return (
    <section className="panel overflow-hidden">
      <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-3.5">
        <div>
          <h2 className="text-[13.5px] font-semibold text-ink">{title}</h2>
          {description ? <p className="mt-0.5 max-w-2xl text-[11.5px] leading-relaxed text-mute">{description}</p> : null}
        </div>
        {actions}
      </header>
      <div>{children}</div>
    </section>
  )
}

export function SettingsView(): JSX.Element {
  const [section, setSection] = useState<Section>('appearance')
  return (
    <div className="flex h-full min-h-0">
      <aside className="flex w-[228px] shrink-0 flex-col border-r border-line bg-panel/30 p-3">
        <div className="label px-2 pb-2 pt-1 text-[10px]">Settings</div>
        <nav className="flex flex-col gap-1" aria-label="Settings sections">
          {SECTIONS.map((item) => {
            const active = section === item.id
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`settings-nav-${item.id}`}
                aria-current={active ? 'page' : undefined}
                onClick={() => setSection(item.id)}
                className={`flex items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                  active ? 'bg-accent/12 text-ink shadow-[inset_0_0_0_1px_rgb(var(--accent-rgb)/0.25)]' : 'text-dim hover:bg-hover'
                }`}
              >
                <span className={`mt-0.5 shrink-0 ${active ? 'text-accent' : 'text-mute'}`}>{item.icon}</span>
                <span className="min-w-0">
                  <span className="block text-[12.5px] font-medium">{item.label}</span>
                  <span className="mt-0.5 block text-[10.5px] leading-snug text-mute">{item.hint}</span>
                </span>
              </button>
            )
          })}
        </nav>
        <div className="mt-auto rounded-xl border border-line bg-raised/50 p-3 text-[11px] leading-relaxed text-mute">
          Settings are stored in the local SQLite database and applied immediately. They travel with this device only.
        </div>
      </aside>

      <div className="scroll-area min-h-0 flex-1">
        <div className="mx-auto flex max-w-3xl flex-col gap-4 p-5" key={section}>
          {section === 'appearance' ? <AppearanceSection /> : null}
          {section === 'editor' ? <EditorSection /> : null}
          {section === 'workflow' ? <WorkflowSection /> : null}
          {section === 'tools' ? <ToolsSection /> : null}
          {section === 'updates' ? <UpdatesSection /> : null}
          {section === 'data' ? <DataSection /> : null}
        </div>
      </div>
    </div>
  )
}

/* -------------------------------- appearance ------------------------------- */

function AppearanceSection(): JSX.Element {
  const settings = useStore((s) => s.settings)
  const setSettings = useStore((s) => s.setSettings)
  return (
    <>
      <Card title="Background theme" description="Each theme is a complete surface palette: app background, panels, borders and text tones. The choice applies instantly and persists across launches.">
        <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2">
          {THEMES.map((theme) => {
            const active = settings.theme === theme.id
            return (
              <button
                key={theme.id}
                type="button"
                data-testid={`settings-theme-${theme.id}`}
                aria-pressed={active}
                onClick={() => void setSettings({ theme: theme.id })}
                className={`rounded-xl border p-3.5 text-left transition-all duration-200 ${
                  active
                    ? 'border-[rgb(var(--accent-rgb)/0.6)] bg-accent/6 shadow-[0_0_0_1px_rgb(var(--accent-rgb)/0.35),0_16px_36px_-22px_rgb(var(--accent-rgb)/0.9)]'
                    : 'border-line bg-raised/40 hover:border-line-strong hover:bg-raised'
                }`}
              >
                <div className="flex gap-1.5">
                  {theme.swatch.map((color) => (
                    <span key={color} className="h-10 flex-1 rounded-lg border border-white/5" style={{ background: color }} />
                  ))}
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-ink">{theme.label}</span>
                  {active ? <Check size={14} className="text-accent" /> : null}
                </div>
                <div className="mt-0.5 text-[11px] leading-relaxed text-mute">{theme.hint}</div>
              </button>
            )
          })}
        </div>
      </Card>

      <Card title="Accent colour" description="Used for highlights, focus rings, selection and the primary buttons. Pairs are applied as gradients.">
        <div className="flex flex-wrap items-center gap-3 p-5">
          {ACCENTS.map((accent) => {
            const active = settings.accent === accent.id
            return (
              <button
                key={accent.id}
                type="button"
                data-testid={`settings-accent-${accent.id}`}
                aria-pressed={active}
                aria-label={`${accent.label} accent`}
                title={accent.label}
                onClick={() => void setSettings({ accent: accent.id })}
                className={`relative h-9 w-9 rounded-full transition-transform duration-150 hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  active ? 'ring-2 ring-white/80 ring-offset-2 ring-offset-panel' : ''
                }`}
                style={{ background: `linear-gradient(135deg, rgb(${accent.rgb.join(' ')}), rgb(${accent.rgb2.join(' ')}))` }}
              >
                {active ? <Check size={15} className="absolute inset-0 m-auto text-white" /> : null}
              </button>
            )
          })}
          <span className="ml-1 text-[11.5px] text-mute">
            Active: <span className="text-dim">{ACCENTS.find((a) => a.id === settings.accent)?.label}</span>
          </span>
        </div>
      </Card>

      <Card title="Preview" description="A quick look at the current combination.">
        <div className="p-5">
          <div className="rounded-xl border border-line bg-app/70 p-4">
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-accent-gradient px-2.5 py-1 text-[11.5px] font-semibold text-white">Primary action</span>
              <span className="chip">Accent chip</span>
              <span className="text-[12px] text-gradient font-semibold">Gradient text</span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-raised">
              <div className="h-full w-2/3 rounded-full bg-accent-gradient" />
            </div>
            <div className="mt-3 flex items-center gap-2 text-[11.5px] text-mute">
              <span className="h-2 w-2 rounded-full bg-accent" />
              Muted text · <span className="text-dim">dimmed text</span> · <span className="text-ink">primary text</span>
            </div>
          </div>
        </div>
      </Card>
    </>
  )
}

/* ---------------------------------- editor --------------------------------- */

function useDraftNumber(value: number): [number, (next: number) => void, () => void, () => void] {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  return [draft, setDraft, () => undefined, () => undefined]
}

function EditorSection(): JSX.Element {
  const settings = useStore((s) => s.settings)
  const setSettings = useStore((s) => s.setSettings)
  const [draftSize, setDraftSize] = useDraftNumber(settings.fontSize)
  const commitSize = (): void => {
    if (draftSize !== settings.fontSize) void setSettings({ fontSize: draftSize })
  }
  const fontKnown = FONT_OPTIONS.some((f) => f.stack === settings.fontFamily)

  return (
    <>
      <Card title="Typography" description="Font settings apply to the editor immediately. If a font is not installed, the next family in the stack is used.">
        <SettingRow title="Font size" description={`${LIMITS.fontSizeMin}–${LIMITS.fontSizeMax} px`}>
          <input
            type="range"
            min={LIMITS.fontSizeMin}
            max={LIMITS.fontSizeMax}
            step={1}
            value={draftSize}
            onChange={(event) => setDraftSize(Number(event.target.value))}
            onPointerUp={commitSize}
            onKeyUp={commitSize}
            onBlur={commitSize}
            className="w-[180px] accent-[var(--accent)]"
            aria-label="Editor font size"
            data-testid="settings-fontSize"
          />
          <span className="tabular w-[46px] text-right text-[12.5px] text-ink">{draftSize}px</span>
        </SettingRow>
        <SettingRow title="Font family" description="Editor and output monospace font">
          <select
            className="select w-[230px]"
            value={settings.fontFamily}
            onChange={(event) => void setSettings({ fontFamily: event.target.value })}
            aria-label="Editor font family"
            data-testid="settings-fontFamily"
          >
            {FONT_OPTIONS.map((font) => (
              <option key={font.id} value={font.stack}>
                {font.label}
              </option>
            ))}
            {!fontKnown ? <option value={settings.fontFamily}>Custom (from settings)</option> : null}
          </select>
        </SettingRow>
        <SettingRow title="Ligatures" description="Render programming ligatures when the font supports them">
          <Toggle checked={settings.fontLigatures} onChange={(v) => void setSettings({ fontLigatures: v })} label="Font ligatures" testId="settings-fontLigatures" />
        </SettingRow>
      </Card>

      <Card title="Indentation">
        <SettingRow title="Tab size" description="Columns per indentation level">
          <div className="inline-flex rounded-[9px] border border-line bg-app p-0.5">
            {[2, 3, 4, 8].map((size) => (
              <button
                key={size}
                type="button"
                data-testid={`settings-tabSize-${size}`}
                onClick={() => void setSettings({ tabSize: size })}
                aria-pressed={settings.tabSize === size}
                className={`h-[26px] w-8 rounded-[7px] text-[12px] font-medium transition-all ${
                  settings.tabSize === size ? 'bg-active text-ink shadow-[inset_0_0_0_1px_var(--line-strong)]' : 'text-mute hover:text-ink'
                }`}
              >
                {size}
              </button>
            ))}
          </div>
        </SettingRow>
        <SettingRow title="Insert spaces" description="Indent with spaces (off = tabs)">
          <Toggle checked={settings.insertSpaces} onChange={(v) => void setSettings({ insertSpaces: v })} label="Insert spaces" testId="settings-insertSpaces" />
        </SettingRow>
      </Card>

      <Card title="Layout & assistance">
        <SettingRow title="Word wrap">
          <Toggle checked={settings.wordWrap} onChange={(v) => void setSettings({ wordWrap: v })} label="Word wrap" testId="settings-wordWrap" />
        </SettingRow>
        <SettingRow title="Minimap" description="Code overview on the right side of the editor">
          <Toggle checked={settings.minimap} onChange={(v) => void setSettings({ minimap: v })} label="Minimap" testId="settings-minimap" />
        </SettingRow>
        <SettingRow title="Format on save" description="Run StyLua before every manual save (Ctrl+S)">
          <Toggle checked={settings.formatOnSave} onChange={(v) => void setSettings({ formatOnSave: v })} label="Format on save" testId="settings-formatOnSave" />
        </SettingRow>
        <SettingRow title="Analyze scripts when opened" description="Run luau-analyze and selene automatically the first time a tab is shown">
          <Toggle checked={settings.diagnosticsOnOpen} onChange={(v) => void setSettings({ diagnosticsOnOpen: v })} label="Analyze on open" testId="settings-diagnosticsOnOpen" />
        </SettingRow>
      </Card>
    </>
  )
}

/* --------------------------------- workflow -------------------------------- */

function WorkflowSection(): JSX.Element {
  const settings = useStore((s) => s.settings)
  const setSettings = useStore((s) => s.setSettings)
  const [draftDelay, setDraftDelay] = useDraftNumber(settings.autosaveDelayMs)
  const commitDelay = (): void => {
    if (draftDelay !== settings.autosaveDelayMs) void setSettings({ autosaveDelayMs: draftDelay })
  }
  const startViewKnown: Array<Settings['startView']> = ['workspace', 'library', 'console', 'utilities', 'settings', 'last']

  return (
    <>
      <Card title="Autosave" description="When enabled, edits are written to the local database shortly after you stop typing. Dirty buffers are also flushed when the window loses focus and before the app closes.">
        <SettingRow title="Autosave" description="Save changes automatically while editing">
          <Toggle checked={settings.autosave} onChange={(v) => void setSettings({ autosave: v })} label="Autosave" testId="settings-autosave" />
        </SettingRow>
        <SettingRow title="Autosave delay" description={settings.autosave ? 'Quiet time before a save is written' : 'Enable autosave to use this setting'}>
          <input
            type="range"
            min={LIMITS.autosaveMinMs}
            max={LIMITS.autosaveMaxMs}
            step={100}
            value={draftDelay}
            disabled={!settings.autosave}
            onChange={(event) => setDraftDelay(Number(event.target.value))}
            onPointerUp={commitDelay}
            onKeyUp={commitDelay}
            onBlur={commitDelay}
            className="w-[180px] accent-[var(--accent)] disabled:opacity-40"
            aria-label="Autosave delay"
            data-testid="settings-autosaveDelay"
          />
          <span className="tabular w-[52px] text-right text-[12.5px] text-ink">{(draftDelay / 1000).toFixed(1)} s</span>
        </SettingRow>
      </Card>

      <Card title="Startup">
        <SettingRow title="Restore session" description="Reopen the tabs that were open when you last quit (if the scripts still exist)">
          <Toggle checked={settings.restoreSession} onChange={(v) => void setSettings({ restoreSession: v })} label="Restore session" testId="settings-restoreSession" />
        </SettingRow>
        <SettingRow title="Start view" description="What to show when the app launches">
          <select
            className="select w-[190px]"
            value={settings.startView}
            onChange={(event) => void setSettings({ startView: event.target.value as Settings['startView'] })}
            aria-label="Start view"
            data-testid="settings-startView"
          >
            {startViewKnown.map((view) => (
              <option key={view} value={view}>
                {view === 'last' ? 'Last used view' : LABELS[view as ViewId]}
              </option>
            ))}
          </select>
        </SettingRow>
        <SettingRow title="Check for updates on start" description="Requires an update feed URL in the Updates section">
          <Toggle checked={settings.checkUpdatesOnStart} onChange={(v) => void setSettings({ checkUpdatesOnStart: v })} label="Check for updates on start" testId="settings-checkUpdatesOnStart" />
        </SettingRow>
      </Card>
    </>
  )
}

const LABELS: Record<ViewId, string> = {
  workspace: 'Workspace (editor)',
  library: 'Script Library',
  console: 'Development Console',
  utilities: 'Development Utilities',
  settings: 'Settings'
}

/* ----------------------------------- tools --------------------------------- */

function ToolsSection(): JSX.Element {
  const tools = useStore((s) => s.tools)
  const refreshTools = useStore((s) => s.refreshTools)
  const [checking, setChecking] = useState(false)

  const recheck = async (): Promise<void> => {
    setChecking(true)
    await refreshTools()
    setChecking(false)
    const state = useStore.getState()
    const ok = state.tools?.ok
    state.toast(ok ? 'success' : 'warn', ok ? 'All Luau tools are available' : 'Some Luau tools are missing — see the list')
    state.log(ok ? 'success' : 'warn', 'tools', `Tool check: ${state.tools?.tools.map((t) => `${t.name}=${t.available ? (t.version ?? 'ok') : 'missing'}`).join(', ')}`)
  }

  return (
    <>
      <Card
        title="Bundled Luau tooling"
        description="These native binaries ship inside the app folder (resources/bin) and run as local child processes. Nothing is downloaded at runtime, and no code is sent anywhere."
        actions={
          <button type="button" className="btn" onClick={() => void recheck()} disabled={checking} data-testid="settings-recheck-tools">
            <RefreshCw size={13} className={checking ? 'animate-spin' : ''} />
            Re-check
          </button>
        }
      >
        <div className="divide-y divide-line">
          {(tools?.tools ?? []).map((tool) => (
            <div key={tool.name} className="flex items-start gap-3 px-5 py-3.5" data-testid={`tool-row-${tool.name}`} data-available={tool.available}>
              <span className={`mt-[5px] h-[8px] w-[8px] shrink-0 rounded-full ${tool.available ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]' : 'bg-red-400'}`} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-medium text-ink">{tool.label}</span>
                  <span className="chip h-[19px] px-1.5 text-[10px]">{tool.available ? `v${tool.version ?? 'unknown'}` : 'missing'}</span>
                  <span className="font-mono text-[10.5px] text-mute">{tool.name === 'luau' ? 'luau.exe' : tool.name === 'luau-analyze' ? 'luau-analyze.exe' : `${tool.name}.exe`}</span>
                </div>
                <div className="mt-0.5 text-[11.5px] leading-relaxed text-mute">{tool.purpose}</div>
                {tool.path ? <div className="selectable mt-1 break-all font-mono text-[10.5px] text-mute">{tool.path}</div> : null}
                {tool.error ? <div className="mt-1 text-[11.5px] text-red-300">{tool.error}</div> : null}
              </div>
            </div>
          ))}
          {!tools ? <div className="px-5 py-4 text-[12px] text-mute">Checking tools…</div> : null}
        </div>
      </Card>

      <Card title="What each tool is used for">
        <div className="grid grid-cols-1 gap-3 p-5 md:grid-cols-2">
          {[
            ['StyLua', 'Formats the active script (Format button, Ctrl+Alt+F, or format on save).'],
            ['Luau runtime', 'Runs pure-Luau code locally from Console → Run (F8) and captures its output. Roblox APIs are not present.'],
            ['luau-analyze', 'Type checks and lints the active script: syntax errors, type errors, unused locals.'],
            ['Selene', 'Static analysis with the Roblox standard library (std = "roblox").']
          ].map(([name, text]) => (
            <div key={name} className="rounded-xl border border-line bg-raised/40 p-3.5">
              <div className="text-[12.5px] font-semibold text-ink">{name}</div>
              <div className="mt-1 text-[11.5px] leading-relaxed text-mute">{text}</div>
            </div>
          ))}
        </div>
      </Card>
    </>
  )
}

/* ---------------------------------- updates -------------------------------- */

function UpdatesSection(): JSX.Element {
  const settings = useStore((s) => s.settings)
  const info = useStore((s) => s.info)
  const result = useStore((s) => s.updateResult)
  const checking = useStore((s) => s.updateChecking)
  const setSettings = useStore((s) => s.setSettings)
  const checkUpdates = useStore((s) => s.checkUpdates)
  const toast = useStore((s) => s.toast)
  const [draft, setDraft] = useState(settings.updateFeedUrl)

  useEffect(() => setDraft(settings.updateFeedUrl), [settings.updateFeedUrl])

  const commitUrl = async (): Promise<void> => {
    const next = draft.trim()
    if (next === settings.updateFeedUrl) return
    if (next) {
      try {
        const parsed = new URL(next)
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw new Error('unsupported')
      } catch {
        toast('error', 'Enter a valid http(s) URL for the update feed, or leave the field empty.')
        setDraft(settings.updateFeedUrl)
        return
      }
    }
    await setSettings({ updateFeedUrl: next })
  }

  return (
    <>
      <Card title="Version" description="Lucid Studio checks a static JSON feed for a newer version number. It never downloads or installs anything by itself.">
        <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 p-5 text-[12px] md:grid-cols-3">
          <InfoItem label="App version" value={info ? `${info.version}${info.isPackaged ? '' : ' (dev)'}` : '—'} />
          <InfoItem label="Electron" value={info?.electron ?? '—'} />
          <InfoItem label="Chromium" value={info?.chrome ?? '—'} />
          <InfoItem label="Node.js" value={info?.node ?? '—'} />
          <InfoItem label="Platform" value={info ? `${info.platform} · ${info.arch}` : '—'} />
          <InfoItem label="Locale" value={info?.locale ?? '—'} />
        </div>
      </Card>

      <Card title="Update feed">
        <div className="space-y-4 p-5">
          <label className="block">
            <span className="label mb-1.5 block text-[10px]">Feed URL (https)</span>
            <div className="flex items-center gap-2">
              <input
                className="input flex-1"
                placeholder="https://example.com/lucid/latest.json"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void commitUrl()
                }}
                spellCheck={false}
                data-testid="settings-update-url"
              />
              <button type="button" className="btn" disabled={draft.trim() === settings.updateFeedUrl} onClick={() => void commitUrl()} data-testid="settings-update-save">
                Save URL
              </button>
            </div>
            <span className="mt-1.5 block text-[11px] leading-relaxed text-mute">
              Expected JSON: <span className="font-mono text-[10.5px] text-dim">{'{ "version": "1.1.0", "notes": "…", "url": "https://…/Setup.exe", "publishedAt": "…" }'}</span>. Leave empty to
              disable update checks.
            </span>
          </label>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-raised/40 px-4 py-3">
            <div>
              <div className="text-[12.5px] font-medium text-ink">Check for updates on start</div>
              <div className="text-[11px] text-mute">Only runs when a feed URL is saved.</div>
            </div>
            <Toggle checked={settings.checkUpdatesOnStart} onChange={(v) => void setSettings({ checkUpdatesOnStart: v })} label="Check for updates on start" />
          </div>

          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-primary" onClick={() => void checkUpdates()} disabled={checking} data-testid="settings-check-updates">
              <RefreshCw size={13} className={checking ? 'animate-spin' : ''} />
              {checking ? 'Checking…' : 'Check for updates'}
            </button>
            <span className="text-[11px] text-mute">Uses the saved URL{settings.updateFeedUrl ? '' : ' (none saved yet)'}</span>
          </div>

          {result ? <UpdateResultCard result={result} /> : null}
        </div>
      </Card>
    </>
  )
}

function InfoItem({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div>
      <div className="label text-[10px]">{label}</div>
      <div className="selectable mt-0.5 break-all font-mono text-[11.5px] text-dim">{value}</div>
    </div>
  )
}

function UpdateResultCard({ result }: { result: UpdateCheckResult }): JSX.Element {
  const tone =
    result.status === 'available'
      ? 'border-[rgb(var(--accent-rgb)/0.45)] bg-accent/8'
      : result.status === 'up-to-date'
        ? 'border-emerald-400/30 bg-emerald-400/6'
        : result.status === 'error'
          ? 'border-red-400/30 bg-red-400/6'
          : 'border-line bg-raised/40'
  return (
    <div className={`rounded-xl border p-4 ${tone}`} data-testid="update-result" data-status={result.status}>
      <div className="flex items-start gap-2.5">
        <Info size={15} className={result.status === 'error' ? 'mt-0.5 shrink-0 text-red-300' : 'mt-0.5 shrink-0 text-accent'} />
        <div className="min-w-0 flex-1">
          <div className="text-[12.5px] font-medium text-ink" data-testid="update-message">
            {result.message}
          </div>
          <div className="mt-0.5 text-[11px] text-mute">
            {result.status === 'disabled' ? 'Not configured' : `Checked ${formatDateTime(result.checkedAt)}`}
            {result.latestVersion ? ` · feed reports ${result.latestVersion}` : ''}
          </div>
          {result.notes ? (
            <pre className="selectable mt-2 whitespace-pre-wrap rounded-lg border border-line bg-app/50 p-3 font-mono text-[11px] leading-relaxed text-dim">{result.notes}</pre>
          ) : null}
          {result.status === 'available' && result.url ? (
            <button type="button" className="btn btn-primary mt-3" onClick={() => void window.lucid.app.openExternal(result.url as string)} data-testid="update-open">
              <ExternalLink size={13} />
              Open download page
            </button>
          ) : null}
          {result.status === 'available' && !result.url ? (
            <div className="mt-2 text-[11.5px] leading-relaxed text-mute">The feed did not include a download URL. Add a “url” field to the feed JSON to show a download button here.</div>
          ) : null}
        </div>
      </div>
    </div>
  )
}

/* ---------------------------------- data ----------------------------------- */

function DataSection(): JSX.Element {
  const info = useStore((s) => s.info)
  const stats = useStore((s) => s.stats)
  const askConfirm = useStore((s) => s.askConfirm)
  const [busy, setBusy] = useState<string | null>(null)

  const run = async (key: string, action: () => Promise<void> | void): Promise<void> => {
    setBusy(key)
    try {
      await action()
    } finally {
      setBusy(null)
    }
  }

  const resetSettings = async (): Promise<void> => {
    const ok = await askConfirm({
      title: 'Reset all settings?',
      message: 'Theme, editor, autosave and startup options return to their defaults. Scripts, folders and run history are not touched.',
      confirmLabel: 'Reset settings',
      danger: true
    })
    if (ok) await useStore.getState().resetSettings()
  }

  const relaunch = async (): Promise<void> => {
    const ok = await askConfirm({ title: 'Relaunch Lucid Studio?', message: 'Unsaved buffers are saved first. The window closes and reopens.', confirmLabel: 'Relaunch' })
    if (!ok) return
    await useStore.getState().flushDirty()
    await window.lucid.app.relaunch()
  }

  return (
    <>
      <Card title="Local storage" description="Scripts, folders, settings, session state and run history live in one SQLite database in your user profile.">
        <div className="grid grid-cols-2 gap-3 p-5 md:grid-cols-5">
          {[
            ['Scripts', stats ? String(stats.scripts) : '—'],
            ['Folders', stats ? String(stats.folders) : '—'],
            ['Favorites', stats ? String(stats.favorites) : '—'],
            ['Content', stats ? formatBytes(stats.bytes) : '—'],
            ['Database file', info ? formatBytes(info.dbSizeBytes) : '—']
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-line bg-raised/40 p-3.5">
              <div className="label text-[10px]">{label}</div>
              <div className="tabular mt-1 text-[18px] font-semibold text-ink">{value}</div>
            </div>
          ))}
        </div>
        <div className="space-y-2 border-t border-line px-5 py-4">
          {info ? (
            <>
              <PathRow label="Database" value={info.dbPath} />
              <PathRow label="Data folder" value={info.dataDir} />
              <PathRow label="Luau tools" value={info.binDir} />
              <PathRow label="Logs" value={info.logsDir} />
            </>
          ) : null}
          <div className="pt-1">
            <button type="button" className="btn" onClick={() => void window.lucid.app.openDataDir()} data-testid="settings-open-data">
              <ExternalLink size={13} />
              Open data folder
            </button>
          </div>
        </div>
      </Card>

      <Card title="Library backup">
        <div className="flex flex-wrap items-center gap-2 p-5">
          <button type="button" className="btn" disabled={busy !== null} onClick={() => void run('export', () => useStore.getState().exportLibraryFile())} data-testid="settings-export-library">
            <Upload size={13} />
            {busy === 'export' ? 'Exporting…' : 'Export library…'}
          </button>
          <button type="button" className="btn" disabled={busy !== null} onClick={() => void run('import', () => useStore.getState().importLibraryFile())} data-testid="settings-import-library">
            <Download size={13} />
            {busy === 'import' ? 'Importing…' : 'Import library…'}
          </button>
          <span className="text-[11.5px] text-mute">A library export is one JSON file with every folder and script. Importing merges — existing scripts are never overwritten.</span>
        </div>
      </Card>

      <Card title="Maintenance">
        <div className="flex flex-wrap items-center gap-2 p-5">
          <button type="button" className="btn" onClick={() => void resetSettings()} data-testid="settings-reset">
            <RotateCcw size={13} />
            Reset settings to defaults
          </button>
          <button type="button" className="btn" onClick={() => void relaunch()} data-testid="settings-relaunch">
            <Power size={13} />
            Relaunch app
          </button>
        </div>
      </Card>

      <Card title="About Lucid Studio">
        <div className="space-y-3 p-5 text-[12px] leading-relaxed text-dim">
          <p>
            Lucid Studio is a local, personal-use development companion for Roblox creators: a Luau editor with a script library, offline static analysis (luau-analyze and selene), a
            deterministic formatter (StyLua) and a local Luau runtime for quick experiments. It is built with Electron, React, TypeScript, Monaco and SQLite.
          </p>
          <p className="rounded-xl border border-line bg-raised/40 p-3.5 text-[11.5px] text-mute">
            <ShieldCheck size={13} className="mr-1.5 inline-block align-[-2px] text-emerald-300" />
            Scope: this application never injects into, attaches to, reads memory from, patches or otherwise modifies Roblox clients, Roblox Studio or any Roblox experience. It has no
            executor functionality, no anti-cheat or Hyperion circumvention, and no telemetry. It is an independent project and is not affiliated with or endorsed by Roblox Corporation.
            “Roblox”, “Roblox Studio” and “Luau” are trademarks of their respective owners.
          </p>
          <p className="text-[11.5px] text-mute">
            Bundled third-party tools: StyLua 2.7.0 (MPL-2.0), luau / luau-analyze 0.750 (MIT), selene 0.33.0 (MPL-2.0). See docs/THIRD_PARTY.md in the source tree for details.
            {info ? ` Build: ${info.version} on Electron ${info.electron} / Node ${info.node}.` : ''}
          </p>
        </div>
      </Card>
    </>
  )
}

function PathRow({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div className="flex items-baseline gap-3 text-[11.5px]">
      <span className="w-[92px] shrink-0 text-mute">{label}</span>
      <span className="selectable min-w-0 flex-1 break-all font-mono text-[11px] text-dim">{value}</span>
    </div>
  )
}

