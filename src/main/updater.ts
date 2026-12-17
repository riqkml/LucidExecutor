import type { UpdateCheckResult, UpdateFeed } from '@shared/types'

/** Compares dotted numeric versions ("1.2.10" > "1.2.9"). Prerelease suffixes sort lower. */
export function compareSemver(a: string, b: string): number {
  const parse = (v: string): { parts: number[]; prerelease: boolean } => {
    const [core, pre] = v.trim().replace(/^v/i, '').split('-', 2)
    const parts = core.split('.').map((n) => {
      const parsed = Number.parseInt(n, 10)
      return Number.isFinite(parsed) ? parsed : 0
    })
    return { parts, prerelease: Boolean(pre) }
  }
  const pa = parse(a)
  const pb = parse(b)
  const len = Math.max(pa.parts.length, pb.parts.length)
  for (let i = 0; i < len; i++) {
    const diff = (pa.parts[i] ?? 0) - (pb.parts[i] ?? 0)
    if (diff !== 0) return diff > 0 ? 1 : -1
  }
  if (pa.prerelease === pb.prerelease) return 0
  return pa.prerelease ? -1 : 1
}

interface RawFeed {
  version?: unknown
  notes?: unknown
  url?: unknown
  publishedAt?: unknown
  published_at?: unknown
  latest?: { version?: unknown; notes?: unknown; url?: unknown; publishedAt?: unknown }
}

export function parseFeed(raw: unknown): UpdateFeed | null {
  const r = raw as RawFeed
  if (!r || typeof r !== 'object') return null
  const src = r.latest && typeof r.latest === 'object' ? r.latest : r
  const version = typeof src.version === 'string' ? src.version : ''
  if (!/^\d+(\.\d+){0,2}/.test(version.trim())) return null
  const notes = typeof src.notes === 'string' ? src.notes.slice(0, 4000) : undefined
  const url = typeof src.url === 'string' && /^https?:\/\//.test(src.url) ? src.url : undefined
  const publishedRaw = src.publishedAt ?? r.publishedAt ?? r.published_at
  const publishedAt = typeof publishedRaw === 'string' ? publishedRaw : undefined
  return { version: version.trim(), notes, url, publishedAt }
}

export interface UpdaterOptions {
  currentVersion: string
  feedUrl: string
  fetchImpl?: typeof fetch
}

/**
 * Update architecture: a static JSON feed (https) shaped like
 *   { "version": "1.1.0", "notes": "...", "url": "https://.../Lucid-Studio-Setup-1.1.0.exe", "publishedAt": "..." }
 * Because builds are unsigned and there is no hosted feed by default, the app only
 * *reports* an available version and links to the download — it never self-installs.
 */
export async function checkForUpdates(options: UpdaterOptions): Promise<UpdateCheckResult> {
  const checkedAt = Date.now()
  const currentVersion = options.currentVersion
  const feedUrl = (options.feedUrl ?? '').trim()
  if (!feedUrl) {
    return {
      status: 'disabled',
      currentVersion,
      message: 'No update feed is configured. Set an HTTPS URL to a latest.json feed in Settings → Updates to enable checks.',
      checkedAt
    }
  }
  let parsedUrl: URL
  try {
    parsedUrl = new URL(feedUrl)
    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') throw new Error('unsupported protocol')
  } catch {
    return { status: 'error', currentVersion, message: 'The update feed URL is not a valid http(s) URL.', checkedAt }
  }

  const doFetch = options.fetchImpl ?? fetch
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await doFetch(parsedUrl.toString(), { signal: controller.signal, headers: { accept: 'application/json' } })
    if (!response.ok) {
      return { status: 'error', currentVersion, message: `The update feed responded with HTTP ${response.status}.`, checkedAt }
    }
    const raw: unknown = await response.json()
    const feed = parseFeed(raw)
    if (!feed) {
      return { status: 'error', currentVersion, message: 'The update feed JSON is not in the expected shape ({ "version": "x.y.z", ... }).', checkedAt }
    }
    if (compareSemver(feed.version, currentVersion) > 0) {
      return {
        status: 'available',
        currentVersion,
        latestVersion: feed.version,
        notes: feed.notes,
        url: feed.url,
        publishedAt: feed.publishedAt,
        message: `Version ${feed.version} is available (you have ${currentVersion}).`,
        checkedAt
      }
    }
    return {
      status: 'up-to-date',
      currentVersion,
      latestVersion: feed.version,
      message: `You are on the latest version (${currentVersion}).`,
      checkedAt
    }
  } catch (error) {
    const aborted = error instanceof Error && error.name === 'AbortError'
    return {
      status: 'error',
      currentVersion,
      message: aborted ? 'The update feed did not respond within 8 seconds.' : `Could not reach the update feed: ${error instanceof Error ? error.message : String(error)}`,
      checkedAt
    }
  } finally {
    clearTimeout(timer)
  }
}
