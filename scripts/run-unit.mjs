/**
 * Runs Vitest with Electron's bundled Node runtime (ELECTRON_RUN_AS_NODE=1).
 *
 * Why: the repository layer is tested against the real `node:sqlite` module, which is
 * only present in Node >= 22.5. The Electron devDependency is always installed, so its
 * Node gives the tests the same SQLite build the app itself uses — no native addons,
 * no second Node version to manage.
 */
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

const require = createRequire(import.meta.url)
const electronPath = require('electron')
const vitestEntry = join(process.cwd(), 'node_modules', 'vitest', 'vitest.mjs')

if (!existsSync(vitestEntry)) {
  console.error('vitest is not installed. Run `npm install` first.')
  process.exit(1)
}

const args = [vitestEntry, 'run', ...process.argv.slice(2)]
const child = spawn(electronPath, args, {
  stdio: 'inherit',
  env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }
})

child.on('error', (error) => {
  console.error('Could not start Electron as Node:', error.message)
  process.exit(1)
})
child.on('exit', (code, signal) => {
  process.exit(code ?? (signal ? 1 : 0))
})
