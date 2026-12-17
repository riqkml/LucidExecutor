import { describe, expect, it } from 'vitest'
import { checkForUpdates, compareSemver, parseFeed } from '../../src/main/updater'

type FetchCall = { url: string }

function fakeFetch(body: unknown, init: { ok?: boolean; status?: number } = {}, calls?: FetchCall[]): typeof fetch {
  const impl = async (input: unknown): Promise<Response> => {
    calls?.push({ url: String(input) })
    return {
      ok: init.ok ?? true,
      status: init.status ?? 200,
      json: async () => body
    } as unknown as Response
  }
  return impl as unknown as typeof fetch
}

describe('compareSemver', () => {
  it('orders numeric components, not strings', () => {
    expect(compareSemver('1.2.10', '1.2.9')).toBe(1)
    expect(compareSemver('1.2.9', '1.10.0')).toBe(-1)
    expect(compareSemver('2.0.0', '2.0.0')).toBe(0)
    expect(compareSemver('v1.3.0', '1.2.9')).toBe(1)
    expect(compareSemver('1.2', '1.2.0')).toBe(0)
    expect(compareSemver('1.0.0', '1.0.1')).toBe(-1)
  })

  it('treats prereleases as lower than the release', () => {
    expect(compareSemver('1.1.0-beta.1', '1.1.0')).toBe(-1)
    expect(compareSemver('1.1.0', '1.1.0-beta.1')).toBe(1)
  })
})

describe('parseFeed', () => {
  it('accepts the documented shape and a nested "latest" wrapper', () => {
    expect(parseFeed({ version: '1.1.0', notes: 'fixes', url: 'https://example.com/a.exe', publishedAt: '2026-01-01' })).toEqual({
      version: '1.1.0',
      notes: 'fixes',
      url: 'https://example.com/a.exe',
      publishedAt: '2026-01-01'
    })
    expect(parseFeed({ latest: { version: '2.0.0' } })?.version).toBe('2.0.0')
  })

  it('rejects feeds without a valid version and unsafe URLs', () => {
    expect(parseFeed(null)).toBeNull()
    expect(parseFeed({})).toBeNull()
    expect(parseFeed({ version: 'latest' })).toBeNull()
    expect(parseFeed({ version: '1.0.0', url: 'javascript:alert(1)' })?.url).toBeUndefined()
  })
})

describe('checkForUpdates', () => {
  const now = 1_700_000_000_000

  it('reports disabled when no feed URL is configured', async () => {
    const result = await checkForUpdates({ currentVersion: '1.0.0', feedUrl: '' })
    expect(result.status).toBe('disabled')
    expect(result.currentVersion).toBe('1.0.0')
    expect(result.message).toMatch(/No update feed is configured/)
  })

  it('reports an available version and fetches the feed once', async () => {
    const calls: FetchCall[] = []
    const result = await checkForUpdates({
      currentVersion: '1.0.0',
      feedUrl: 'https://updates.example.com/lucid/latest.json',
      fetchImpl: fakeFetch({ version: '1.2.0', notes: 'New things', url: 'https://updates.example.com/Lucid-1.2.0.exe' }, {}, calls)
    })
    expect(result.status).toBe('available')
    expect(result.latestVersion).toBe('1.2.0')
    expect(result.notes).toBe('New things')
    expect(result.message).toContain('1.2.0')
    expect(calls).toEqual([{ url: 'https://updates.example.com/lucid/latest.json' }])
  })

  it('reports up to date when the feed version is not newer', async () => {
    const result = await checkForUpdates({
      currentVersion: '1.2.0',
      feedUrl: 'https://updates.example.com/latest.json',
      fetchImpl: fakeFetch({ version: '1.2.0' })
    })
    expect(result.status).toBe('up-to-date')
    expect(result.latestVersion).toBe('1.2.0')
  })

  it('surfaces HTTP errors as an error status', async () => {
    const result = await checkForUpdates({
      currentVersion: '1.0.0',
      feedUrl: 'https://updates.example.com/latest.json',
      fetchImpl: fakeFetch({}, { ok: false, status: 503 })
    })
    expect(result.status).toBe('error')
    expect(result.message).toContain('503')
  })

  it('surfaces malformed feeds and network failures as error statuses', async () => {
    const malformed = await checkForUpdates({
      currentVersion: '1.0.0',
      feedUrl: 'https://updates.example.com/latest.json',
      fetchImpl: fakeFetch({ hello: 'world' })
    })
    expect(malformed.status).toBe('error')
    expect(malformed.message).toMatch(/expected shape/)

    const failing = (async () => {
      throw new Error('getaddrinfo ENOTFOUND')
    }) as unknown as typeof fetch
    const offline = await checkForUpdates({ currentVersion: '1.0.0', feedUrl: 'https://updates.example.com/latest.json', fetchImpl: failing })
    expect(offline.status).toBe('error')
    expect(offline.message).toMatch(/Could not reach the update feed/)
  })

  it('rejects invalid or non-http(s) URLs without fetching', async () => {
    let called = false
    const spy = (async () => {
      called = true
      return { ok: true, status: 200, json: async () => ({ version: '9.9.9' }) } as unknown as Response
    }) as unknown as typeof fetch
    const result = await checkForUpdates({ currentVersion: '1.0.0', feedUrl: 'javascript:alert(1)', fetchImpl: spy })
    expect(result.status).toBe('error')
    expect(result.message).toMatch(/not a valid http\(s\) URL/)
    expect(called).toBe(false)
  })

  it('stamps results with a check time', async () => {
    const result = await checkForUpdates({ currentVersion: '1.0.0', feedUrl: '' })
    expect(result.checkedAt).toBeGreaterThanOrEqual(now)
  })
})
