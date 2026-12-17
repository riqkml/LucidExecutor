import { ACCENTS } from '@shared/defaults'
import type { AccentId, Settings, ThemeId } from '@shared/types'

export function accentChannels(accent: AccentId): { a: string; b: string; hex: string } {
  const meta = ACCENTS.find((entry) => entry.id === accent) ?? ACCENTS[0]
  const a = meta.rgb.join(' ')
  const b = meta.rgb2.join(' ')
  const hex = `#${meta.rgb.map((n) => n.toString(16).padStart(2, '0')).join('')}`
  return { a, b, hex }
}

/** Applies theme, accent and code-font tokens to the document root. */
export function applyTheme(settings: Pick<Settings, 'theme' | 'accent' | 'fontFamily'>): void {
  const root = document.documentElement
  root.dataset.theme = settings.theme satisfies ThemeId
  const { a, b } = accentChannels(settings.accent)
  root.style.setProperty('--accent-rgb', a)
  root.style.setProperty('--accent2-rgb', b)
  root.style.setProperty('--font-code', settings.fontFamily)
}
