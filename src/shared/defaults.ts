import type { AccentId, Settings, ThemeId } from './types'

export const DEFAULT_SETTINGS: Settings = {
  theme: 'midnight',
  accent: 'violet',
  fontSize: 14,
  fontFamily: "'JetBrains Mono', 'Cascadia Code', Consolas, monospace",
  fontLigatures: true,
  tabSize: 4,
  insertSpaces: true,
  wordWrap: false,
  minimap: true,
  formatOnSave: false,
  autosave: true,
  autosaveDelayMs: 1200,
  restoreSession: true,
  startView: 'workspace',
  lastView: 'workspace',
  diagnosticsOnOpen: false,
  checkUpdatesOnStart: false,
  updateFeedUrl: ''
}

export interface ThemeMeta {
  id: ThemeId
  label: string
  hint: string
  /** Swatch colours shown in the settings picker (app bg, panel bg, border). */
  swatch: [string, string, string]
}

export const THEMES: ThemeMeta[] = [
  { id: 'midnight', label: 'Midnight', hint: 'Near-black navy with deep indigo panels', swatch: ['#07070f', '#0f0f1b', '#232338'] },
  { id: 'serotonin', label: 'Serotonin', hint: 'Abyssal blue base, electric highlights', swatch: ['#04070f', '#0a1120', '#1b2b47'] },
  { id: 'matcha', label: 'Matcha', hint: 'Forest black, soft jade surfaces', swatch: ['#050a08', '#0b1411', '#1d2e27'] },
  { id: 'potassium', label: 'Potassium', hint: 'Warm aubergine with plum surfaces', swatch: ['#0a0609', '#150e15', '#33202f'] },
  { id: 'obsidian', label: 'Obsidian', hint: 'Neutral graphite, zero colour cast', swatch: ['#09090b', '#121214', '#27272a'] }
]

export interface AccentMeta {
  id: AccentId
  label: string
  /** RGB channels so CSS can apply alpha: rgb(var(--accent) / 0.2). */
  rgb: [number, number, number]
  rgb2: [number, number, number]
}

export const ACCENTS: AccentMeta[] = [
  { id: 'violet', label: 'Violet', rgb: [139, 124, 255], rgb2: [99, 102, 241] },
  { id: 'blue', label: 'Azure', rgb: [96, 148, 255], rgb2: [56, 189, 248] },
  { id: 'cyan', label: 'Cyan', rgb: [56, 205, 230], rgb2: [59, 130, 246] },
  { id: 'emerald', label: 'Emerald', rgb: [64, 222, 160], rgb2: [45, 212, 191] },
  { id: 'amber', label: 'Amber', rgb: [250, 180, 80], rgb2: [251, 146, 60] },
  { id: 'rose', label: 'Rose', rgb: [250, 114, 164], rgb2: [244, 114, 182] }
]

export interface FontOption {
  id: string
  label: string
  stack: string
}

export const FONT_OPTIONS: FontOption[] = [
  { id: 'jetbrains', label: 'JetBrains Mono', stack: "'JetBrains Mono', 'Cascadia Code', Consolas, monospace" },
  { id: 'cascadia', label: 'Cascadia Code', stack: "'Cascadia Code', 'Cascadia Mono', Consolas, monospace" },
  { id: 'firacode', label: 'Fira Code', stack: "'Fira Code', 'Cascadia Code', Consolas, monospace" },
  { id: 'consolas', label: 'Consolas', stack: "Consolas, 'Courier New', monospace" },
  { id: 'sourcecodepro', label: 'Source Code Pro', stack: "'Source Code Pro', Consolas, monospace" }
]

export const UI_FONT_STACK =
  "'Segoe UI Variable Text', 'Segoe UI', Inter, system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif"

export const LIMITS = {
  maxImportedFileBytes: 2 * 1024 * 1024,
  maxImportedFiles: 200,
  autosaveMinMs: 400,
  autosaveMaxMs: 10_000,
  fontSizeMin: 10,
  fontSizeMax: 28,
  tabSizeMin: 2,
  tabSizeMax: 8,
  runTimeoutDefaultMs: 10_000,
  runTimeoutMaxMs: 30_000,
  logRetention: 600,
  runRetention: 200
} as const

export const LUAU_EXTENSIONS = ['.luau', '.lua'] as const
