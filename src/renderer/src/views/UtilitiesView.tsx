import { useEffect, useMemo, useState, type JSX } from 'react'
import {
  BookOpen,
  Copy,
  ExternalLink,
  Keyboard,
  LayoutTemplate,
  Puzzle,
  Search
} from 'lucide-react'
import { API_DOCS, type ApiDocEntry } from '@shared/api-docs'
import { SNIPPETS, SNIPPET_CATEGORIES, type Snippet } from '@shared/snippets'
import { STUDIO_SHORTCUTS, STUDIO_WORKFLOW_TIPS, type StudioShortcut } from '@shared/studio-shortcuts'
import { TEMPLATES, type ScriptTemplate } from '@shared/templates'
import { fuzzyScore } from '../lib/format'
import { useStore, type UtilitiesTab } from '../store'

const TABS: Array<{ id: UtilitiesTab; label: string; description: string; icon: JSX.Element }> = [
  { id: 'snippets', label: 'Snippets', description: 'Insertable Luau building blocks', icon: <Puzzle size={15} /> },
  { id: 'templates', label: 'Templates', description: 'Complete script starting points', icon: <LayoutTemplate size={15} /> },
  { id: 'docs', label: 'API Reference', description: 'Offline Roblox API quick reference', icon: <BookOpen size={15} /> },
  { id: 'shortcuts', label: 'Studio Shortcuts', description: 'Roblox Studio workflow cheat sheet', icon: <Keyboard size={15} /> }
]

export function UtilitiesView(): JSX.Element {
  const tab = useStore((s) => s.utilitiesTab)
  const setTab = useStore((s) => s.setUtilitiesTab)
  const current = TABS.find((t) => t.id === tab) ?? TABS[0]

  return (
    <div className="flex h-full min-h-0">
      <aside className="flex w-[206px] shrink-0 flex-col border-r border-line bg-panel/30 p-3">
        <div className="label px-2 pb-2 pt-1 text-[10px]">Development Utilities</div>
        <nav className="flex flex-col gap-1" aria-label="Utilities sections">
          {TABS.map((item) => {
            const active = item.id === tab
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`utilities-tab-${item.id}`}
                aria-current={active ? 'page' : undefined}
                onClick={() => setTab(item.id)}
                className={`flex items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                  active ? 'bg-accent/12 text-ink shadow-[inset_0_0_0_1px_rgb(var(--accent-rgb)/0.25)]' : 'text-dim hover:bg-hover'
                }`}
              >
                <span className={`mt-0.5 shrink-0 ${active ? 'text-accent' : 'text-mute'}`}>{item.icon}</span>
                <span className="min-w-0">
                  <span className="block text-[12.5px] font-medium">{item.label}</span>
                  <span className="mt-0.5 block text-[10.5px] leading-snug text-mute">{item.description}</span>
                </span>
              </button>
            )
          })}
        </nav>
        <div className="mt-auto rounded-xl border border-line bg-raised/50 p-3 text-[11px] leading-relaxed text-mute">
          Everything in this section is plain Luau reference material for Roblox development. It never connects to a running Roblox client.
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="shrink-0 border-b border-line px-5 py-3.5">
          <h1 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">{current.label}</h1>
          <div className="mt-0.5 text-[11.5px] text-mute">{current.description}</div>
        </header>
        <div className="min-h-0 flex-1">
          {tab === 'snippets' ? <SnippetsSection /> : null}
          {tab === 'templates' ? <TemplatesSection /> : null}
          {tab === 'docs' ? <DocsSection /> : null}
          {tab === 'shortcuts' ? <ShortcutsSection /> : null}
        </div>
      </section>
    </div>
  )
}

function SearchBox({ value, onChange, placeholder, testId }: { value: string; onChange: (v: string) => void; placeholder: string; testId?: string }): JSX.Element {
  return (
    <div className="relative w-[240px]">
      <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
      <input className="input h-[30px] pl-8 text-[12px]" placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} spellCheck={false} data-testid={testId} />
    </div>
  )
}

function CodeBlock({ code, className = '' }: { code: string; className?: string }): JSX.Element {
  return (
    <pre
      className={`selectable overflow-auto rounded-xl border border-line bg-app/70 p-3 font-mono text-[11px] leading-relaxed text-dim ${className}`}
      style={{ fontFamily: 'var(--font-code, Consolas, monospace)' }}
    >
      {code}
    </pre>
  )
}

async function copyText(text: string, label: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
    useStore.getState().toast('success', `Copied ${label} to the clipboard`)
  } catch (error) {
    useStore.getState().toast('error', `Clipboard is not available: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/* --------------------------------- snippets -------------------------------- */

function SnippetsSection(): JSX.Element {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string>('All')
  const hasTab = useStore((s) => s.activeTabId !== null)

  const list = useMemo(() => {
    const q = query.trim()
    return SNIPPETS.filter((snippet) => {
      if (category !== 'All' && snippet.category !== category) return false
      if (!q) return true
      return fuzzyScore(q, `${snippet.title} ${snippet.description} ${snippet.category}`) > 0 || snippet.code.toLowerCase().includes(q.toLowerCase())
    })
  }, [query, category])

  const insert = async (snippet: Snippet): Promise<void> => {
    const ok = await useStore.getState().insertIntoActiveEditor(snippet.code)
    if (ok) useStore.getState().toast('success', `Inserted “${snippet.title}”`)
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-line bg-panel/25 px-5 py-2.5">
        {(['All', ...SNIPPET_CATEGORIES] as string[]).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            aria-pressed={category === cat}
            className={`h-[24px] rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
              category === cat ? 'border-[rgb(var(--accent-rgb)/0.4)] bg-accent/12 text-ink' : 'border-line bg-raised/60 text-mute hover:text-ink'
            }`}
          >
            {cat}
          </button>
        ))}
        <div className="ml-auto">
          <SearchBox value={query} onChange={setQuery} placeholder="Search snippets…" testId="snippets-search" />
        </div>
      </div>

      <div className="scroll-area min-h-0 flex-1 p-4">
        {list.length === 0 ? (
          <div className="py-12 text-center text-[12.5px] text-mute">No snippets match “{query}”.</div>
        ) : (
          <div className="grid grid-cols-1 gap-3 2xl:grid-cols-2" data-testid="snippet-grid">
            {list.map((snippet) => (
              <article key={snippet.id} className="panel flex flex-col p-4" data-testid="snippet-card">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-[13px] font-semibold text-ink">{snippet.title}</h3>
                  <span className="chip h-[19px] shrink-0 px-1.5 text-[10px]">{snippet.category}</span>
                </div>
                <p className="mt-1 text-[11.5px] leading-relaxed text-mute">{snippet.description}</p>
                <CodeBlock code={snippet.code} className="mt-3 max-h-[150px] flex-1" />
                <div className="mt-3 flex items-center gap-1.5">
                  <button
                    type="button"
                    className="btn btn-primary h-[28px] px-2.5 text-[11.5px]"
                    disabled={!hasTab}
                    title={hasTab ? 'Insert at the cursor in the active script' : 'Open or create a script in the editor first'}
                    data-testid="snippet-insert"
                    onClick={() => void insert(snippet)}
                  >
                    Insert into editor
                  </button>
                  <button type="button" className="btn h-[28px] px-2.5 text-[11.5px]" onClick={() => void copyText(snippet.code, `“${snippet.title}”`)} data-testid="snippet-copy">
                    <Copy size={12} />
                    Copy
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/* -------------------------------- templates -------------------------------- */

function uniqueTitle(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base
  for (let n = 2; n < 10_000; n++) {
    const candidate = `${base} ${n}`
    if (!taken.has(candidate)) return candidate
  }
  return `${base} ${Date.now()}`
}

function TemplatesSection(): JSX.Element {
  const scripts = useStore((s) => s.scripts)

  const createFromTemplate = async (template: ScriptTemplate): Promise<void> => {
    const taken = new Set(scripts.map((s) => s.title))
    const title = uniqueTitle(template.suggestedTitle, taken)
    const id = await useStore.getState().newScript({
      title,
      content: template.content,
      description: template.description,
      tags: [template.category.toLowerCase()]
    })
    if (id) useStore.getState().toast('success', `Created “${title}” from the ${template.name} template`)
  }

  return (
    <div className="scroll-area h-full p-4">
      <div className="grid grid-cols-1 gap-3 2xl:grid-cols-2" data-testid="template-grid">
        {TEMPLATES.map((template) => (
          <article key={template.id} className="panel flex flex-col p-4" data-testid="template-card">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-[13px] font-semibold text-ink">{template.name}</h3>
                <div className="mt-0.5 text-[11.5px] leading-relaxed text-mute">{template.description}</div>
              </div>
              <span className="chip h-[19px] shrink-0 px-1.5 text-[10px]">{template.category}</span>
            </div>
            <CodeBlock code={template.content} className="mt-3 max-h-[210px]" />
            <div className="mt-3 flex items-center gap-1.5">
              <button type="button" className="btn btn-primary h-[28px] px-2.5 text-[11.5px]" data-testid="template-create" onClick={() => void createFromTemplate(template)}>
                Create script
              </button>
              <button type="button" className="btn h-[28px] px-2.5 text-[11.5px]" onClick={() => void copyText(template.content, `“${template.name}”`)}>
                <Copy size={12} />
                Copy
              </button>
              <span className="ml-auto text-[11px] text-mute">suggested name: {template.suggestedTitle}</span>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}

/* ----------------------------------- docs ---------------------------------- */

const KIND_LABEL: Record<ApiDocEntry['kind'], string> = {
  class: 'Class',
  datatype: 'Datatype',
  guide: 'Guide',
  library: 'Library'
}

function DocsSection(): JSX.Element {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [selectedId, setSelectedId] = useState<string>(API_DOCS[0].id)

  const categories = useMemo(() => ['All', ...Array.from(new Set(API_DOCS.map((doc) => doc.category)))], [])
  const filtered = useMemo(() => {
    const q = query.trim()
    return API_DOCS.filter((doc) => {
      if (category !== 'All' && doc.category !== category) return false
      if (!q) return true
      const haystack = `${doc.name} ${doc.summary} ${doc.category} ${(doc.members ?? []).map((m) => `${m.name} ${m.summary}`).join(' ')}`.toLowerCase()
      return haystack.includes(q.toLowerCase())
    })
  }, [query, category])

  useEffect(() => {
    if (!filtered.some((doc) => doc.id === selectedId)) setSelectedId(filtered[0]?.id ?? '')
  }, [filtered, selectedId])

  const selected = API_DOCS.find((doc) => doc.id === selectedId) ?? null

  return (
    <div className="flex h-full min-h-0">
      <div className="flex w-[300px] shrink-0 flex-col border-r border-line">
        <div className="shrink-0 space-y-2 border-b border-line p-3">
          <SearchBox value={query} onChange={setQuery} placeholder="Search classes, methods…" testId="docs-search" />
          <select className="select w-full text-[12px]" value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter by category">
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'All' ? 'All categories' : cat}
              </option>
            ))}
          </select>
        </div>
        <div className="scroll-area min-h-0 flex-1 p-2" data-testid="docs-list">
          {filtered.length === 0 ? (
            <div className="px-3 py-8 text-center text-[12px] text-mute">No entries match.</div>
          ) : (
            filtered.map((doc) => (
              <button
                key={doc.id}
                type="button"
                data-testid="doc-row"
                onClick={() => setSelectedId(doc.id)}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                  doc.id === selectedId ? 'bg-accent/12 text-ink shadow-[inset_0_0_0_1px_rgb(var(--accent-rgb)/0.25)]' : 'text-dim hover:bg-hover'
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-medium">{doc.name}</span>
                  <span className="block truncate text-[10.5px] text-mute">{doc.category}</span>
                </span>
                <span className="chip h-[18px] shrink-0 px-1.5 text-[9.5px]">{KIND_LABEL[doc.kind]}</span>
              </button>
            ))
          )}
        </div>
      </div>

      <div className="scroll-area min-h-0 flex-1 p-5" data-testid="doc-detail">
        {selected ? (
          <article className="mx-auto max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[18px] font-semibold tracking-[-0.01em] text-ink">{selected.name}</h2>
              <span className="chip h-[20px] px-2 text-[10px] text-accent">{KIND_LABEL[selected.kind]}</span>
              <span className="chip h-[20px] px-2 text-[10px]">{selected.category}</span>
              <button
                type="button"
                className="btn ml-auto h-[28px] px-2.5 text-[11.5px]"
                onClick={() => void window.lucid.app.openExternal(selected.url)}
                data-testid="doc-open-external"
              >
                <ExternalLink size={12} />
                Open official docs
              </button>
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-dim">{selected.summary}</p>

            {selected.members && selected.members.length > 0 ? (
              <div className="mt-5">
                <div className="label mb-2 text-[10px]">Members</div>
                <div className="overflow-hidden rounded-xl border border-line">
                  {selected.members.map((member) => (
                    <div key={member.name} className="border-b border-line px-4 py-3 last:border-b-0">
                      <code className="selectable block whitespace-pre-wrap break-words font-mono text-[12px] text-accent" style={{ fontFamily: 'var(--font-code, Consolas, monospace)' }}>
                        {member.signature}
                      </code>
                      <div className="mt-1 text-[12px] leading-relaxed text-mute">{member.summary}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {selected.example ? (
              <div className="mt-5">
                <div className="label mb-2 text-[10px]">Example</div>
                <CodeBlock code={selected.example} />
              </div>
            ) : null}

            <div className="mt-5 rounded-xl border border-line bg-raised/40 px-4 py-3 text-[11.5px] leading-relaxed text-mute">
              Reference links open in your browser on create.roblox.com. The summary above is bundled offline with Lucid Studio — the official page is always authoritative for
              the current engine version.
              <div className="selectable mt-1 break-all font-mono text-[10.5px] text-mute">{selected.url}</div>
            </div>
          </article>
        ) : (
          <div className="flex h-full items-center justify-center text-[12.5px] text-mute">Select an entry to read its reference.</div>
        )}
      </div>
    </div>
  )
}

/* --------------------------------- shortcuts ------------------------------- */

const CATEGORY_ORDER: StudioShortcut['category'][] = ['Playtesting', 'Editing', 'Script editor', 'View', 'Explorer & Properties']

function Keys({ keys }: { keys: string }): JSX.Element {
 const combos = keys.split(' / ')
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {combos.map((combo, index) => (
        <span key={combo} className="flex items-center gap-1.5">
          {index > 0 ? <span className="text-[10px] text-mute">or</span> : null}
          <span className="kbd h-[22px] px-2 text-[11px]">{combo}</span>
        </span>
      ))}
    </span>
  )
}

function ShortcutsSection(): JSX.Element {
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return STUDIO_SHORTCUTS
    return STUDIO_SHORTCUTS.filter((s) => `${s.keys} ${s.action} ${s.category} ${s.note ?? ''}`.toLowerCase().includes(q))
  }, [query])

  const grouped = CATEGORY_ORDER.map((category) => ({ category, rows: filtered.filter((s) => s.category === category) })).filter((g) => g.rows.length > 0)

  return (
    <div className="scroll-area h-full">
      <div className="mx-auto max-w-4xl p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="text-[12px] leading-relaxed text-mute">
            Default Roblox Studio bindings. Studio lets you rebind any shortcut in <span className="text-dim">File → Advanced → Customize Shortcuts</span>.
          </div>
          <div className="ml-auto">
            <SearchBox value={query} onChange={setQuery} placeholder="Search shortcuts…" testId="shortcuts-search" />
          </div>
        </div>

        {grouped.length === 0 ? (
          <div className="py-12 text-center text-[12.5px] text-mute">No shortcuts match “{query}”.</div>
        ) : (
          <div className="mt-4 flex flex-col gap-5" data-testid="shortcuts-list">
            {grouped.map((group) => (
              <div key={group.category}>
                <div className="label mb-2 text-[10px]">{group.category}</div>
                <div className="overflow-hidden rounded-2xl border border-line bg-panel/50">
                  {group.rows.map((row) => (
                    <div key={row.id} className="flex items-center gap-4 border-b border-line px-4 py-2.5 last:border-b-0">
                      <div className="w-[190px] shrink-0">
                        <Keys keys={row.keys} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[12.5px] text-ink">{row.action}</div>
                        {row.note ? <div className="mt-0.5 text-[11px] text-mute">{row.note}</div> : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-7">
          <div className="label mb-2 text-[10px]">Workflow notes</div>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {STUDIO_WORKFLOW_TIPS.map((tip) => (
              <div key={tip.title} className="panel p-4">
                <div className="text-[12.5px] font-semibold text-ink">{tip.title}</div>
                <p className="mt-1.5 text-[12px] leading-relaxed text-mute">{tip.body}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="h-6" />
      </div>
    </div>
  )
}

