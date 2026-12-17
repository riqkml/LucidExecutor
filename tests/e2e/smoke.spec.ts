import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const ROOT = resolve(__dirname, '../..')
const ARTIFACTS = join(ROOT, 'tests', 'e2e', 'artifacts')

export interface Launched {
  app: ElectronApplication
  page: Page
  userDataDir: string
  errors: string[]
}

export async function launchApp(userDataDir?: string, env: Record<string, string> = {}): Promise<Launched> {
  const dir = userDataDir ?? mkdtempSync(join(tmpdir(), 'lucid-e2e-'))
  const app = await electron.launch({
    args: [ROOT],
    cwd: ROOT,
    env: {
      ...process.env,
      LUCID_USER_DATA: dir,
      LUCID_BIN_DIR: join(ROOT, 'resources', 'bin'),
      ...env
    },
    timeout: 40_000
  })
  const errors: string[] = []
  const page = await app.firstWindow()
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  await page.setViewportSize({ width: 1480, height: 900 }).catch(() => undefined)
  await page.waitForSelector('[data-testid="workspace-empty"], [data-testid="editor-tab"]', { timeout: 40_000 })
  return { app, page, userDataDir: dir, errors }
}

test('boots into an empty workspace with the Luau tooling available', async () => {
  mkdirSync(ARTIFACTS, { recursive: true })
  const { app, page, errors } = await launchApp()
  try {
    await expect(page.locator('[data-testid="view-workspace"]')).toBeVisible()
    await expect(page.getByTestId('workspace-empty')).toBeVisible()
    await expect(page.getByText('No script open')).toBeVisible()
    await expect(page.locator('nav[aria-label="Primary"]')).toContainText('4/4')
    await expect(page.locator('footer')).toContainText('Local · SQLite')
    await page.screenshot({ path: join(ARTIFACTS, 'smoke-workspace-empty.png') })
    expect(errors).toEqual([])
    const title = await page.title()
    expect(title).toBe('Lucid Studio')
  } finally {
    await app.close()
  }
})
