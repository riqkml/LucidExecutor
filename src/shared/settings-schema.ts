import { ACCENTS, DEFAULT_SETTINGS, LIMITS, THEMES } from './defaults'
import type { Settings, SettingsPatch, ViewId } from './types'

const THEME_IDS = new Set(THEMES.map((t) => t.id))
const ACCENT_IDS = new Set(ACCENTS.map((a) => a.id))
const VIEWS: ViewId[] = ['workspace', 'library', 'console', 'utilities', 'settings']

export function clamp(value: number, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.round(value)))
}

function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function asString(value: unknown, fallback: string, maxLength = 400): string {
  if (typeof value !== 'string') return fallback
  return value.slice(0, maxLength)
}

function sanitizeFeedUrl(value: unknown): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim().slice(0, 500)
  if (!trimmed) return ''
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return ''
    return parsed.toString()
  } catch {
    return ''
  }
}

/**
 * Coerces an arbitrary patch into a valid Settings object. Unknown keys are dropped,
 * numbers are clamped and enums fall back to the current value.
 */
export function sanitizeSettingsPatch(current: Settings, patch: SettingsPatch | Record<string, unknown>): Settings {
  const p = (patch ?? {}) as Record<string, unknown>
  const next: Settings = { ...current }
  const has = (key: keyof Settings) => Object.prototype.hasOwnProperty.call(p, key)

  if (has('theme') && THEME_IDS.has(p.theme as Settings['theme'])) next.theme = p.theme as Settings['theme']
  if (has('accent') && ACCENT_IDS.has(p.accent as Settings['accent'])) next.accent = p.accent as Settings['accent']
  if (has('fontSize')) next.fontSize = clamp(Number(p.fontSize), LIMITS.fontSizeMin, LIMITS.fontSizeMax, current.fontSize)
  if (has('fontFamily')) next.fontFamily = asString(p.fontFamily, current.fontFamily, 160) || DEFAULT_SETTINGS.fontFamily
  if (has('fontLigatures')) next.fontLigatures = asBool(p.fontLigatures, current.fontLigatures)
  if (has('tabSize')) next.tabSize = clamp(Number(p.tabSize), LIMITS.tabSizeMin, LIMITS.tabSizeMax, current.tabSize)
  if (has('insertSpaces')) next.insertSpaces = asBool(p.insertSpaces, current.insertSpaces)
  if (has('wordWrap')) next.wordWrap = asBool(p.wordWrap, current.wordWrap)
  if (has('minimap')) next.minimap = asBool(p.minimap, current.minimap)
  if (has('formatOnSave')) next.formatOnSave = asBool(p.formatOnSave, current.formatOnSave)
  if (has('autosave')) next.autosave = asBool(p.autosave, current.autosave)
  if (has('autosaveDelayMs')) {
    next.autosaveDelayMs = clamp(Number(p.autosaveDelayMs), LIMITS.autosaveMinMs, LIMITS.autosaveMaxMs, current.autosaveDelayMs)
  }
  if (has('restoreSession')) next.restoreSession = asBool(p.restoreSession, current.restoreSession)
  if (has('startView')) {
    if (p.startView === 'last' || VIEWS.includes(p.startView as ViewId)) next.startView = p.startView as Settings['startView']
  }
  if (has('lastView') && VIEWS.includes(p.lastView as ViewId)) next.lastView = p.lastView as ViewId
  if (has('diagnosticsOnOpen')) next.diagnosticsOnOpen = asBool(p.diagnosticsOnOpen, current.diagnosticsOnOpen)
  if (has('checkUpdatesOnStart')) next.checkUpdatesOnStart = asBool(p.checkUpdatesOnStart, current.checkUpdatesOnStart)
  if (has('updateFeedUrl')) next.updateFeedUrl = sanitizeFeedUrl(p.updateFeedUrl)

  return next
}

/** Fills missing/invalid keys of a persisted settings blob with defaults. */
export function hydrateSettings(raw: Partial<Settings> | null | undefined): Settings {
  const base = sanitizeSettingsPatch(DEFAULT_SETTINGS, (raw ?? {}) as Record<string, unknown>)
  // Empty feed URL is valid; sanitizeFeedUrl('') returns '' so nothing extra is needed.
  return base
}

export function parseJsonSafe<T>(text: string | null | undefined, fallback: T): T {
  if (!text) return fallback
  try {
    return JSON.parse(text) as T
  } catch {
    return fallback
  }
}
