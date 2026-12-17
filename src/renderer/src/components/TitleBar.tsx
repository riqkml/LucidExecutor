import type { JSX } from 'react'
import { Command, Search } from 'lucide-react'
import { useStore } from '../store'

export function TitleBar(): JSX.Element {
  const openPalette = useStore((s) => s.openPalette)
  return (
    <header
      className="drag relative z-30 flex h-10 shrink-0 items-center border-b border-line bg-app/80 backdrop-blur-xl"
      style={{ paddingRight: 148 }}
    >
      <div className="flex w-[68px] shrink-0 items-center justify-center">
        <div className="relative flex h-[26px] w-[26px] items-center justify-center rounded-[9px] bg-accent-gradient shadow-[0_6px_18px_-6px_rgb(var(--accent-rgb)/0.9)]">
          <span className="text-[13px] font-bold leading-none text-white">L</span>
          <span className="absolute -right-0.5 -top-0.5 h-[7px] w-[7px] rounded-full border border-app bg-emerald-400" />
        </div>
      </div>

      <div className="flex min-w-0 items-center gap-2">
        <span className="text-[13px] font-semibold tracking-[-0.01em] text-ink">Lucid</span>
        <span className="text-[13px] font-medium text-mute">Studio</span>
        <span className="chip ml-1 hidden h-[19px] px-2 text-[10px] text-mute sm:inline-flex">Roblox Dev Companion</span>
      </div>

      <div className="drag h-full flex-1" />

      <div className="no-drag flex items-center gap-1.5">
        <button
          type="button"
          className="btn btn-ghost h-[26px] gap-2 border border-line/70 bg-raised/60 px-2.5 text-[11.5px] text-mute hover:text-ink"
          onClick={() => openPalette('scripts')}
          title="Quick open a script (Ctrl+P)"
          data-testid="titlebar-search"
        >
          <Search size={12.5} />
          <span>Search scripts</span>
          <span className="kbd h-[17px] border-0 bg-app/70 px-1.5 text-[10px]">Ctrl P</span>
        </button>
        <button
          type="button"
          className="btn btn-ghost h-[26px] gap-2 border border-line/70 bg-raised/60 px-2.5 text-[11.5px] text-mute hover:text-ink"
          onClick={() => openPalette('commands')}
          title="Command palette (Ctrl+Shift+P)"
          data-testid="titlebar-commands"
        >
          <Command size={12.5} />
          <span className="kbd h-[17px] border-0 bg-app/70 px-1.5 text-[10px]">Ctrl ⇧ P</span>
        </button>
      </div>
    </header>
  )
}
