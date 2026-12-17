import type { JSX } from 'react'
import { Blocks, Code2, LibraryBig, Settings2, TerminalSquare } from 'lucide-react'
import type { ViewId } from '@shared/types'
import { useStore } from '../store'

interface NavItem {
  id: ViewId
  label: string
  icon: JSX.Element
  title: string
}

const NAV: NavItem[] = [
  { id: 'workspace', label: 'Code', icon: <Code2 size={19} strokeWidth={1.9} />, title: 'Workspace — script editor (Ctrl+1)' },
  { id: 'library', label: 'Library', icon: <LibraryBig size={19} strokeWidth={1.9} />, title: 'Script library (Ctrl+2)' },
  { id: 'console', label: 'Console', icon: <TerminalSquare size={19} strokeWidth={1.9} />, title: 'Development console (Ctrl+3)' },
  { id: 'utilities', label: 'Kit', icon: <Blocks size={19} strokeWidth={1.9} />, title: 'Development utilities (Ctrl+4)' }
]

export function Sidebar(): JSX.Element {
  const view = useStore((s) => s.activeView)
  const setView = useStore((s) => s.setView)
  const tools = useStore((s) => s.tools)

  const healthy = tools?.ok ?? false
  const available = tools ? tools.tools.filter((t) => t.available).length : 0
  const total = tools ? tools.tools.length : 4

  return (
    <nav className="relative z-20 flex w-[68px] shrink-0 flex-col items-center border-r border-line bg-app/55 py-3" aria-label="Primary">
      <div className="flex flex-col items-center gap-1.5">
        {NAV.map((item) => {
          const active = view === item.id
          return (
            <button
              key={item.id}
              type="button"
              title={item.title}
              aria-current={active ? 'page' : undefined}
              data-testid={`nav-${item.id}`}
              onClick={() => setView(item.id)}
              className={`group relative flex h-[54px] w-[54px] flex-col items-center justify-center gap-1 rounded-2xl transition-all duration-200 ${
                active
                  ? 'bg-accent/12 text-accent shadow-[inset_0_0_0_1px_rgb(var(--accent-rgb)/0.28),0_10px_26px_-14px_rgb(var(--accent-rgb)/0.8)]'
                  : 'text-mute hover:bg-hover hover:text-ink'
              }`}
            >
              <span className={`transition-transform duration-200 ${active ? 'scale-105' : 'group-hover:scale-105'}`}>{item.icon}</span>
              <span className={`text-[10.5px] font-medium tracking-[0.01em] ${active ? 'text-ink' : ''}`}>{item.label}</span>
              {active ? <span className="absolute -left-[7px] top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-accent-gradient" /> : null}
            </button>
          )
        })}
      </div>

      <div className="flex-1" />

      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={() => setView('settings')}
          title={tools ? `Luau tools: ${available}/${total} available — click for Settings` : 'Luau tools status'}
          className="flex w-[54px] flex-col items-center gap-1 rounded-xl py-1.5 text-[10px] text-mute transition-colors hover:bg-hover hover:text-ink"
        >
          <span className="flex items-center gap-1.5">
            <span className={`h-[7px] w-[7px] rounded-full ${healthy ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]' : 'bg-amber-400'}`} />
            <span className="tabular font-medium">{tools ? `${available}/${total}` : '—'}</span>
          </span>
          <span>tools</span>
        </button>

        <button
          type="button"
          title="Settings (Ctrl+5)"
          aria-current={view === 'settings' ? 'page' : undefined}
          data-testid="nav-settings"
          onClick={() => setView('settings')}
          className={`group relative flex h-[54px] w-[54px] flex-col items-center justify-center gap-1 rounded-2xl transition-all duration-200 ${
            view === 'settings'
              ? 'bg-accent/12 text-accent shadow-[inset_0_0_0_1px_rgb(var(--accent-rgb)/0.28)]'
              : 'text-mute hover:bg-hover hover:text-ink'
          }`}
        >
          <Settings2 size={19} strokeWidth={1.9} className="transition-transform duration-300 group-hover:rotate-45" />
          <span className={`text-[10.5px] font-medium ${view === 'settings' ? 'text-ink' : ''}`}>Settings</span>
        </button>
      </div>
    </nav>
  )
}
