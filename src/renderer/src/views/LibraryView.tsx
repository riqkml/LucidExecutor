import { useEffect, useMemo, useState, type JSX } from 'react'
import {
  Copy,
  Download,
  FileCode2,
  Folder,
  FolderOpen,
  FolderPlus,
  Loader2,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X
} from 'lucide-react'
import type { ScriptSummary } from '@shared/types'
import { EmptyState } from '../components/ui'
import { formatBytes, formatDateTime, pluralize, timeAgo } from '../lib/format'
import { useStore } from '../store'

type SortKey = 'updated' | 'created' | 'title' | 'opened'

const SORT_LABELS: Record<SortKey, string> = {
  updated: 'Recently updated',
  created: 'Newest first',
  title: 'Title A–Z',
  opened: 'Recently opened'
}

export function LibraryView(): JSX.Element {
  const scripts = useStore((s) => s.scripts)
  const folders = useStore((s) => s.folders)
  const stats = useStore((s) => s.stats)

  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<string>('all')
  const [sort, setSort] = useState<SortKey>('updated')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [searchResults, setSearchResults] = useState<ScriptSummary[] | null>(null)
  const [searching, setSearching] = useState(false)

  /* Content search runs in SQLite (title, description, tags and script body). */
  useEffect(() => {
    const q = query.trim()
    if (!q) {
      setSearchResults(null)
      setSearching(false)
      return
    }
    let alive = true
    setSearching(true)
    const timer = setTimeout(() => {
      window.lucid.scripts
        .list({ search: q, sort: 'updated', direction: 'desc' })
        .then((found) => {
          if (!alive) return
          setSearchResults(found)
          setSearching(false)
        })
        .catch(() => {
          if (!alive) return
          setSearchResults([])
          setSearching(false)
        })
    }, 140)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [query, scripts])

  /* A deleted folder must not stay selected. */
  useEffect(() => {
    if (filter === 'all' || filter === 'favorites' || filter === 'unfiled') return
    if (!folders.some((f) => f.id === filter)) setFilter('all')
  }, [folders, filter])

  const list = useMemo(() => {
    let base = searchResults ?? scripts
    if (filter === 'favorites') base = base.filter((s) => s.favorite)
    else if (filter === 'unfiled') base = base.filter((s) => s.folderId === null)
    else if (filter !== 'all') base = base.filter((s) => s.folderId === filter)

    const sorted = [...base]
    switch (sort) {
      case 'title':
        sorted.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }))
        break
      case 'created':
        sorted.sort((a, b) => b.createdAt - a.createdAt)
        break
      case 'opened':
        sorted.sort((a, b) => (b.openedAt ?? 0) - (a.openedAt ?? 0))
        break
      default:
        sorted.sort((a, b) => b.updatedAt - a.updatedAt)
    }
    return sorted
  }, [scripts, searchResults, filter, sort])

  useEffect(() => {
    if (selectedId && list.some((s) => s.id === selectedId)) return
    setSelectedId(list[0]?.id ?? null)
  }, [list, selectedId])

  const selected = list.find((s) => s.id === selectedId) ?? null
  const favorites = scripts.filter((s) => s.favorite).length
  const unfiled = scripts.filter((s) => s.folderId === null).length
  const countIn = (folderId: string): number => scripts.filter((s) => s.folderId === folderId).length

  const createFolder = async (): Promise<void> => {
    const name = await useStore.getState().askPrompt({
      title: 'New folder',
      message: 'Folders group scripts in the library. They are stored in the local database.',
      inputLabel: 'Folder name',
      placeholder: 'e.g. Combat, UI, DataStores',
      confirmLabel: 'Create folder'
    })
    if (name) await useStore.getState().createFolder(name)
  }

  const renameFolder = async (id: string, current: string): Promise<void> => {
    const name = await useStore.getState().askPrompt({ title: 'Rename folder', inputLabel: 'Folder name', initialValue: current, confirmLabel: 'Rename' })
    if (name && name !== current) await useStore.getState().renameFolder(id, name)
  }

  const removeFolder = async (id: string, current: string): Promise<void> => {
    const ok = await useStore.getState().askConfirm({
      title: `Delete folder “${current}”?`,
      message: 'Scripts inside it are kept and moved to the folder’s parent (or to Unfiled). Nothing is deleted except the folder itself.',
      confirmLabel: 'Delete folder',
      danger: true
    })
    if (!ok) return
    await useStore.getState().deleteFolder(id)
    if (filter === id) setFilter('all')
  }

  const deleteScript = async (script: ScriptSummary): Promise<void> => {
    const state = useStore.getState()
    const dirty = state.tabs.some((t) => t.id === script.id && t.dirty)
    const ok = await state.askConfirm({
      title: `Delete “${script.title}”?`,
      message: dirty
        ? 'The script is open in the editor with unsaved changes. Deleting removes the script and its content from the library permanently.'
        : 'The script and its content are removed from the library permanently. Export it first if you want to keep a copy.',
      confirmLabel: 'Delete script',
      danger: true
    })
    if (ok) await useStore.getState().deleteScript(script.id)
  }

  const exportScript = async (script: ScriptSummary): Promise<void> => {
    const state = useStore.getState()
    const tab = state.tabs.find((t) => t.id === script.id)
    if (tab?.dirty) await state.saveTab(script.id)
    try {
      const result = await window.lucid.library.exportScript(script.id)
      if (result.canceled) return
      if (result.error) {
        state.toast('error', `Export failed: ${result.error}`)
        return
      }
      state.toast('success', `Exported “${script.title}” to ${result.path}`)
      state.log('success', 'library', `Exported ${script.title} → ${result.path}`)
    } catch (error) {
      state.toast('error', `Export failed: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* header */}
      <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-line px-5 py-3.5">
        <div className="min-w-0">
          <h1 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">Script Library</h1>
          <div className="mt-0.5 text-[11.5px] text-mute" data-testid="library-stats">
            {stats ? `${pluralize(stats.scripts, 'script')} · ${pluralize(stats.folders, 'folder')} · ${stats.favorites} favorite${stats.favorites === 1 ? '' : 's'} · ${formatBytes(stats.bytes)}` : 'Loading…'}
          </div>
        </div>

        <div className="relative ml-auto w-[260px]">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
          <input
            className="input pl-8 pr-8"
            placeholder="Search titles, tags and code…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            spellCheck={false}
            data-testid="library-search"
            aria-label="Search scripts"
          />
          {searching ? (
            <Loader2 size={13} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-accent" />
          ) : query ? (
            <button type="button" className="icon-btn absolute right-1.5 top-1/2 h-6 w-6 -translate-y-1/2" onClick={() => setQuery('')} aria-label="Clear search">
              <X size={12} />
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          <button type="button" className="btn btn-primary" data-testid="library-new-script" onClick={() => void useStore.getState().newScript({ folderId: filter !== 'all' && filter !== 'favorites' && filter !== 'unfiled' ? filter : null })}>
            <Plus size={14} />
            New script
          </button>
          <button type="button" className="btn" data-testid="library-new-folder" onClick={() => void createFolder()}>
            <FolderPlus size={14} />
            New folder
          </button>
          <button
            type="button"
            className="btn"
            data-testid="library-import"
            onClick={() => void useStore.getState().importScripts(filter !== 'all' && filter !== 'favorites' && filter !== 'unfiled' ? filter : null)}
          >
            <Download size={14} />
            Import
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* folders column */}
        <aside className="flex w-[214px] shrink-0 flex-col border-r border-line bg-panel/30">
          <div className="label px-4 pb-2 pt-4 text-[10px]">Folders</div>
          <div className="scroll-area min-h-0 flex-1 px-2 pb-3">
            <FilterRow
              active={filter === 'all'}
              icon={<FileCode2 size={14} />}
              label="All scripts"
              count={scripts.length}
              onClick={() => setFilter('all')}
              testId="filter-all"
            />
            <FilterRow
              active={filter === 'favorites'}
              icon={<Star size={14} />}
              label="Favorites"
              count={favorites}
              onClick={() => setFilter('favorites')}
              testId="filter-favorites"
            />
            {unfiled > 0 || filter === 'unfiled' ? (
              <FilterRow
                active={filter === 'unfiled'}
                icon={<Folder size={14} />}
                label="Unfiled"
                count={unfiled}
                onClick={() => setFilter('unfiled')}
                testId="filter-unfiled"
              />
            ) : null}

            <div className="my-2 h-px bg-line" />

            {folders.length === 0 ? (
              <div className="px-2.5 py-2 text-[11.5px] leading-relaxed text-mute">
                No folders yet. Use <span className="text-dim">New folder</span> to group related scripts.
              </div>
            ) : (
              folders.map((folder) => (
                <div
                  key={folder.id}
                  className={`group relative flex items-center rounded-lg transition-colors ${filter === folder.id ? 'bg-accent/12 text-ink shadow-[inset_0_0_0_1px_rgb(var(--accent-rgb)/0.25)]' : 'text-dim hover:bg-hover'}`}
                  data-testid="folder-row"
                >
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-[7px] text-left text-[12.5px]"
                    onClick={() => setFilter(folder.id)}
                    title={folder.name}
                  >
                    <FolderOpen size={14} className={filter === folder.id ? 'shrink-0 text-accent' : 'shrink-0 text-mute'} />
                    <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                    <span className="tabular shrink-0 text-[11px] text-mute">{countIn(folder.id)}</span>
                  </button>
                  <div className="absolute right-1 flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      type="button"
                      className="icon-btn h-6 w-6 bg-panel"
                      title="Rename folder"
                      aria-label={`Rename folder ${folder.name}`}
                      data-testid="folder-rename"
                      onClick={() => void renameFolder(folder.id, folder.name)}
                    >
                      <Pencil size={11.5} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn h-6 w-6 bg-panel hover:text-red-300"
                      title="Delete folder"
                      aria-label={`Delete folder ${folder.name}`}
                      data-testid="folder-delete"
                      onClick={() => void removeFolder(folder.id, folder.name)}
                    >
                      <Trash2 size={11.5} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* list column */}
        <section className="flex min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-2">
            <span className="text-[11.5px] text-mute" data-testid="library-count">
              {searching ? 'Searching…' : `${pluralize(list.length, 'script')}${query.trim() ? ` matching “${query.trim()}”` : ''}`}
            </span>
            <label className="flex items-center gap-2 text-[11.5px] text-mute">
              Sort
              <select className="select h-[26px] text-[11.5px]" value={sort} onChange={(event) => setSort(event.target.value as SortKey)} aria-label="Sort scripts" data-testid="library-sort">
                {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
                  <option key={key} value={key}>
                    {SORT_LABELS[key]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="scroll-area min-h-0 flex-1 p-3">
            {scripts.length === 0 ? (
              <EmptyState
                icon={<FileCode2 size={22} />}
                title="Your library is empty"
                description="Create a script, start from a template, or import existing .luau / .lua files. Scripts are saved in a local SQLite database."
                action={
                  <>
                    <button type="button" className="btn btn-primary" onClick={() => void useStore.getState().newScript()}>
                      <Plus size={14} />
                      New script
                    </button>
                    <button type="button" className="btn" onClick={() => void useStore.getState().importScripts(null)}>
                      <Download size={14} />
                      Import files
                    </button>
                  </>
                }
              />
            ) : list.length === 0 ? (
              <EmptyState icon={<Search size={20} />} title="Nothing matches" description="No script in this view matches the current search or filter." />
            ) : (
              <div className="flex flex-col gap-1.5" data-testid="script-list">
                {list.map((script) => (
                  <ScriptRow
                    key={script.id}
                    script={script}
                    active={script.id === selectedId}
                    onSelect={() => setSelectedId(script.id)}
                    onOpen={() => void useStore.getState().openScript(script.id)}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* details column */}
        <aside className="flex w-[330px] shrink-0 flex-col border-l border-line bg-panel/30" data-testid="library-details">
          {selected ? (
            <ScriptDetails key={selected.id} script={selected} onExport={() => void exportScript(selected)} onDelete={() => void deleteScript(selected)} />
          ) : (
            <div className="flex flex-1 items-center justify-center px-6 text-center text-[12px] text-mute">Select a script to see its details.</div>
          )}
        </aside>
      </div>
    </div>
  )
}

function FilterRow({
  active,
  icon,
  label,
  count,
  onClick,
  testId
}: {
  active: boolean
  icon: JSX.Element
  label: string
  count: number
  onClick: () => void
  testId?: string
}): JSX.Element {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-[7px] text-left text-[12.5px] transition-colors ${
        active ? 'bg-accent/12 text-ink shadow-[inset_0_0_0_1px_rgb(var(--accent-rgb)/0.25)]' : 'text-dim hover:bg-hover'
      }`}
    >
      <span className={active ? 'shrink-0 text-accent' : 'shrink-0 text-mute'}>{icon}</span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className="tabular shrink-0 text-[11px] text-mute">{count}</span>
    </button>
  )
}

function ScriptRow({ script, active, onSelect, onOpen }: { script: ScriptSummary; active: boolean; onSelect: () => void; onOpen: () => void }): JSX.Element {
  return (
    <div
      role="button"
      tabIndex={0}
      data-testid="script-row"
      aria-current={active ? 'true' : undefined}
      onClick={onSelect}
      onDoubleClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter') onOpen()
      }}
      className={`group card-hover flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 outline-none ${
        active ? 'border-[rgb(var(--accent-rgb)/0.45)] bg-accent/8 shadow-[0_10px_30px_-18px_rgb(var(--accent-rgb)/0.9)]' : 'border-line bg-panel/60'
      }`}
    >
      <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line ${active ? 'bg-accent/15 text-accent' : 'bg-raised text-mute'}`}>
        <FileCode2 size={15} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">{script.title}</div>
          <button
            type="button"
            className={`icon-btn h-6 w-6 shrink-0 ${script.favorite ? 'text-amber-300' : 'opacity-0 group-hover:opacity-100'}`}
            title={script.favorite ? 'Remove from favorites' : 'Add to favorites'}
            aria-label={script.favorite ? `Remove ${script.title} from favorites` : `Add ${script.title} to favorites`}
            aria-pressed={script.favorite}
            data-testid="script-star"
            onClick={(event) => {
              event.stopPropagation()
              void useStore.getState().toggleFavorite(script.id)
            }}
          >
            <Star size={13} fill={script.favorite ? 'currentColor' : 'none'} />
          </button>
        </div>
        <div className="mt-0.5 truncate text-[11.5px] text-mute">{script.description || 'No description'}</div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {script.tags.slice(0, 4).map((tag) => (
            <span key={tag} className="chip h-[19px] px-1.5 text-[10px]">
              {tag}
            </span>
          ))}
          <span className="ml-auto shrink-0 text-[10.5px] text-mute">
            {script.lineCount} lines · {formatBytes(script.size)} · {timeAgo(script.updatedAt)}
          </span>
        </div>
      </div>
    </div>
  )
}

function ScriptDetails({ script, onExport, onDelete }: { script: ScriptSummary; onExport: () => void; onDelete: () => void }): JSX.Element {
  const folders = useStore((s) => s.folders)
  const [title, setTitle] = useState(script.title)
  const [description, setDescription] = useState(script.description)
  const [tags, setTags] = useState(script.tags.join(', '))
  const [preview, setPreview] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    window.lucid.scripts
      .get(script.id)
      .then((record) => {
        if (!alive) return
        const open = useStore.getState().tabs.find((t) => t.id === script.id)
        const content = open ? open.content : (record?.content ?? '')
        const lines = content.split('\n')
        setPreview(lines.slice(0, 14).join('\n') + (lines.length > 14 ? `\n… ${lines.length - 14} more lines` : ''))
      })
      .catch(() => {
        if (alive) setPreview(null)
      })
    return () => {
      alive = false
    }
  }, [script.id, script.updatedAt])

  const commitTitle = (): void => {
    const next = title.trim()
    if (!next) {
      setTitle(script.title)
      return
    }
    if (next !== script.title) void useStore.getState().updateScript(script.id, { title: next }, { silent: true })
  }

  const commitDescription = (): void => {
    if (description.trim() !== script.description) void useStore.getState().updateScript(script.id, { description: description.trim() }, { silent: true })
  }

  const commitTags = (): void => {
    const parsed = Array.from(new Set(tags.split(',').map((t) => t.trim().toLowerCase().replace(/\s+/g, '-')).filter(Boolean)))
    if (parsed.join(',') !== script.tags.join(',')) void useStore.getState().updateScript(script.id, { tags: parsed }, { silent: true })
  }

  return (
    <div className="scroll-area flex min-h-0 flex-1 flex-col">
      <div className="border-b border-line p-4">
        <input
          className="w-full rounded-lg border border-transparent bg-transparent px-1 py-0.5 text-[14px] font-semibold text-ink outline-none transition-colors hover:border-line focus:border-[rgb(var(--accent-rgb)/0.6)] focus:bg-app"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          onBlur={commitTitle}
          onKeyDown={(event) => {
            if (event.key === 'Enter') (event.target as HTMLInputElement).blur()
            if (event.key === 'Escape') {
              setTitle(script.title)
              ;(event.target as HTMLInputElement).blur()
            }
          }}
          maxLength={160}
          spellCheck={false}
          aria-label="Script title"
          data-testid="detail-title"
        />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-primary col-span-2" data-testid="detail-open" onClick={() => void useStore.getState().openScript(script.id)}>
            <FileCode2 size={14} />
            Open in editor
          </button>
          <button type="button" className="btn" data-testid="detail-duplicate" onClick={() => void useStore.getState().duplicateScript(script.id)}>
            <Copy size={13} />
            Duplicate
          </button>
          <button type="button" className="btn" data-testid="detail-export" onClick={onExport}>
            <Upload size={13} />
            Export
          </button>
          <button type="button" className="btn btn-danger col-span-2" data-testid="detail-delete" onClick={onDelete}>
            <Trash2 size={13} />
            Delete script
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3.5 border-b border-line p-4">
        <label className="block">
          <span className="label mb-1.5 block text-[10px]">Description</span>
          <textarea
            className="input"
            rows={2}
            placeholder="What does this script do?"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            onBlur={commitDescription}
            maxLength={2000}
            data-testid="detail-description"
          />
        </label>

        <label className="block">
          <span className="label mb-1.5 block text-[10px]">Tags (comma separated)</span>
          <input
            className="input"
            placeholder="combat, module, ui"
            value={tags}
            onChange={(event) => setTags(event.target.value)}
            onBlur={commitTags}
            onKeyDown={(event) => {
              if (event.key === 'Enter') (event.target as HTMLInputElement).blur()
            }}
            spellCheck={false}
            data-testid="detail-tags"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="label mb-1.5 block text-[10px]">Folder</span>
            <select
              className="select w-full"
              value={script.folderId ?? ''}
              onChange={(event) => void useStore.getState().updateScript(script.id, { folderId: event.target.value || null }, { silent: true })}
              data-testid="detail-folder"
            >
              <option value="">Unfiled</option>
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>
          </label>
          <div>
            <span className="label mb-1.5 block text-[10px]">Favorite</span>
            <button
              type="button"
              className={`btn w-full ${script.favorite ? 'border-amber-300/40 text-amber-200' : ''}`}
              onClick={() => void useStore.getState().toggleFavorite(script.id)}
              aria-pressed={script.favorite}
              data-testid="detail-favorite"
            >
              <Star size={13} fill={script.favorite ? 'currentColor' : 'none'} />
              {script.favorite ? 'Favorited' : 'Add favorite'}
            </button>
          </div>
        </div>
      </div>

      <div className="border-b border-line p-4">
        <div className="label mb-2 text-[10px]">Preview</div>
        <pre
          className="selectable max-h-[150px] overflow-auto rounded-lg border border-line bg-app/70 p-3 font-mono text-[11px] leading-relaxed text-dim"
          style={{ fontFamily: 'var(--font-code, Consolas, monospace)' }}
          data-testid="detail-preview"
        >
          {preview === null ? 'Loading…' : preview.length > 0 ? preview : 'Empty script'}
        </pre>
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 p-4 text-[11.5px]">
        <dt className="text-mute">Size</dt>
        <dd className="tabular text-right text-dim">{formatBytes(script.size)} · {pluralize(script.lineCount, 'line')}</dd>
        <dt className="text-mute">Created</dt>
        <dd className="text-right text-dim">{formatDateTime(script.createdAt)}</dd>
        <dt className="text-mute">Updated</dt>
        <dd className="text-right text-dim">{formatDateTime(script.updatedAt)}</dd>
        <dt className="text-mute">Last opened</dt>
        <dd className="text-right text-dim">{script.openedAt ? formatDateTime(script.openedAt) : 'never'}</dd>
        <dt className="text-mute">Language</dt>
        <dd className="text-right text-dim">Luau</dd>
      </dl>
    </div>
  )
}
