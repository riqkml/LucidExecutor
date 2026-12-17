import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '@shared/defaults'
import { hydrateSettings, sanitizeSettingsPatch } from '@shared/settings-schema'

describe('sanitizeSettingsPatch', () => {
  it('clamps numeric settings to their allowed ranges', () => {
    const next = sanitizeSettingsPatch(DEFAULT_SETTINGS, { fontSize: 99, tabSize: 1, autosaveDelayMs: 50 })
    expect(next.fontSize).toBe(28)
    expect(next.tabSize).toBe(2)
    expect(next.autosaveDelayMs).toBe(400)
    expect(sanitizeSettingsPatch(DEFAULT_SETTINGS, { fontSize: -3 }).fontSize).toBe(10)
    expect(sanitizeSettingsPatch(DEFAULT_SETTINGS, { tabSize: 100 }).tabSize).toBe(8)
    expect(sanitizeSettingsPatch(DEFAULT_SETTINGS, { autosaveDelayMs: 999_999 }).autosaveDelayMs).toBe(10_000)
  })

  it('falls back to the current value for non-numeric numbers', () => {
    const next = sanitizeSettingsPatch(DEFAULT_SETTINGS, { fontSize: 'huge' as unknown as number })
    expect(next.fontSize).toBe(DEFAULT_SETTINGS.fontSize)
    expect(sanitizeSettingsPatch(DEFAULT_SETTINGS, { fontSize: Number.NaN }).fontSize).toBe(DEFAULT_SETTINGS.fontSize)
  })

  it('ignores unknown themes, accents, views and extra keys', () => {
    const next = sanitizeSettingsPatch(DEFAULT_SETTINGS, {
      theme: 'neon-hazard' as never,
      accent: 'chartreuse' as never,
      startView: 'hacked' as never,
      notASetting: true
    } as Record<string, unknown>)
    expect(next.theme).toBe('midnight')
    expect(next.accent).toBe('violet')
    expect(next.startView).toBe('workspace')
    expect('notASetting' in next).toBe(false)
  })

  it('accepts valid enum values', () => {
    const next = sanitizeSettingsPatch(DEFAULT_SETTINGS, { theme: 'matcha', accent: 'emerald', startView: 'last', lastView: 'console' })
    expect(next).toMatchObject({ theme: 'matcha', accent: 'emerald', startView: 'last', lastView: 'console' })
  })

  it('only accepts http(s) update feed URLs and trims whitespace', () => {
    expect(sanitizeSettingsPatch(DEFAULT_SETTINGS, { updateFeedUrl: 'https://example.com/latest.json' }).updateFeedUrl).toBe('https://example.com/latest.json')
    expect(sanitizeSettingsPatch(DEFAULT_SETTINGS, { updateFeedUrl: '  https://example.com/a.json  ' }).updateFeedUrl).toBe('https://example.com/a.json')
    expect(sanitizeSettingsPatch(DEFAULT_SETTINGS, { updateFeedUrl: 'javascript:alert(1)' }).updateFeedUrl).toBe('')
    expect(sanitizeSettingsPatch(DEFAULT_SETTINGS, { updateFeedUrl: 'file:///C:/x.json' }).updateFeedUrl).toBe('')
    expect(sanitizeSettingsPatch(DEFAULT_SETTINGS, { updateFeedUrl: 'not a url' }).updateFeedUrl).toBe('')
    expect(sanitizeSettingsPatch(DEFAULT_SETTINGS, { updateFeedUrl: '' }).updateFeedUrl).toBe('')
  })

  it('coerces boolean fields and drops non-boolean values', () => {
    const next = sanitizeSettingsPatch(DEFAULT_SETTINGS, { autosave: false, minimap: 'yes' as unknown as boolean })
    expect(next.autosave).toBe(false)
    expect(next.minimap).toBe(DEFAULT_SETTINGS.minimap)
  })

  it('does not mutate the current settings object', () => {
    const snapshot = JSON.stringify(DEFAULT_SETTINGS)
    sanitizeSettingsPatch(DEFAULT_SETTINGS, { theme: 'obsidian', fontSize: 22 })
    expect(JSON.stringify(DEFAULT_SETTINGS)).toBe(snapshot)
  })
})

describe('hydrateSettings', () => {
  it('returns defaults for empty or missing input', () => {
    expect(hydrateSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(hydrateSettings({})).toEqual(DEFAULT_SETTINGS)
  })

  it('keeps valid persisted values and repairs invalid ones', () => {
    const hydrated = hydrateSettings({ theme: 'serotonin', fontSize: 500, autosave: false, updateFeedUrl: 'ftp://x' })
    expect(hydrated.theme).toBe('serotonin')
    expect(hydrated.fontSize).toBe(28)
    expect(hydrated.autosave).toBe(false)
    expect(hydrated.updateFeedUrl).toBe('')
    expect(hydrated.tabSize).toBe(DEFAULT_SETTINGS.tabSize)
  })
})
