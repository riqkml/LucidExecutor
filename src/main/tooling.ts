import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { LIMITS } from '@shared/defaults'
import { dedupeProblems, parseLuauAnalyze, parseRuntimeError, parseSeleneJson } from '@shared/problem-parsers'
import type { AnalyzeRequest, AnalyzeResult, FormatRequest, FormatResult, Problem, RunRequest, RunResult, ToolName, ToolStatus, ToolsReport } from '@shared/types'

interface ExecResult {
  stdout: string
  stderr: string
  exitCode: number | null
  timedOut: boolean
  spawnError?: string
  durationMs: number
}

interface ExecOptions {
  input?: string
  timeoutMs?: number
  cwd?: string
}

const DEFAULT_TIMEOUT_MS = 15_000
const MAX_OUTPUT_BYTES = 512 * 1024

/** Spawns a vendored binary, optionally feeds stdin and enforces a hard timeout. */
export function execTool(file: string, args: string[], options: ExecOptions = {}): Promise<ExecResult> {
  return new Promise((resolve) => {
    const started = Date.now()
    let stdout = ''
    let stderr = ''
    let timedOut = false
    let settled = false

    let child: ReturnType<typeof spawn>
    try {
      child = spawn(file, args, { cwd: options.cwd, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
    } catch (error) {
      resolve({ stdout: '', stderr: '', exitCode: null, timedOut: false, spawnError: String(error), durationMs: Date.now() - started })
      return
    }

    const finish = (exitCode: number | null, spawnError?: string): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve({ stdout, stderr, exitCode, timedOut, spawnError, durationMs: Date.now() - started })
    }

    const timer = setTimeout(() => {
      timedOut = true
      try {
        child.kill()
      } catch {
        /* already dead */
      }
      // Give the process a moment to die, then resolve regardless.
      setTimeout(() => finish(null), 400)
    }, options.timeoutMs ?? DEFAULT_TIMEOUT_MS)

    child.stdout?.on('data', (chunk: Buffer) => {
      if (stdout.length < MAX_OUTPUT_BYTES) stdout += chunk.toString('utf8')
    })
    child.stderr?.on('data', (chunk: Buffer) => {
      if (stderr.length < MAX_OUTPUT_BYTES) stderr += chunk.toString('utf8')
    })
    child.on('error', (error) => finish(null, String(error)))
    child.on('close', (code) => finish(code))

    if (child.stdin) {
      child.stdin.on('error', () => {
        /* EPIPE when the tool exits before reading stdin */
      })
      if (options.input !== undefined) child.stdin.end(options.input, 'utf8')
      else child.stdin.end()
    }
  })
}

/* ------------------------------ bin resolution ----------------------------- */

export interface ToolSpec {
  name: ToolName
  label: string
  exe: string
  purpose: string
  versionArgs: string[] | null
}

export const TOOL_SPECS: ToolSpec[] = [
  {
    name: 'stylua',
    label: 'StyLua',
    exe: 'stylua.exe',
    purpose: 'Deterministic Luau code formatting',
    versionArgs: ['--version']
  },
  {
    name: 'luau',
    label: 'Luau runtime',
    exe: 'luau.exe',
    purpose: 'Local execution of pure-Luau scripts (no Roblox API)',
    versionArgs: null
  },
  {
    name: 'luau-analyze',
    label: 'Luau analyzer',
    exe: 'luau-analyze.exe',
    purpose: 'Luau type checking and lint (SyntaxError, TypeError, unused locals)',
    versionArgs: null
  },
  {
    name: 'selene',
    label: 'Selene',
    exe: 'selene.exe',
    purpose: 'Static analysis with the Roblox standard library',
    versionArgs: ['--version']
  }
]

function readVersionManifest(binDir: string): Record<string, string> {
  try {
    return JSON.parse(readFileSync(join(binDir, 'versions.json'), 'utf8')) as Record<string, string>
  } catch {
    return {}
  }
}

function firstLine(text: string): string {
  return (text.split(/\r?\n/).find((l) => l.trim().length > 0) ?? '').trim()
}

export function toolPath(binDir: string, spec: ToolSpec): string {
  return join(binDir, spec.exe)
}

export async function getToolStatuses(binDir: string): Promise<ToolsReport> {
  const manifest = readVersionManifest(binDir)
  const tools: ToolStatus[] = []
  for (const spec of TOOL_SPECS) {
    const path = toolPath(binDir, spec)
    if (!existsSync(path)) {
      tools.push({
        name: spec.name,
        label: spec.label,
        available: false,
        version: null,
        path: null,
        purpose: spec.purpose,
        error: `Missing binary: ${spec.exe}`
      })
      continue
    }
    let version: string | null = manifest[spec.name] ?? null
    let error: string | undefined
    if (spec.versionArgs) {
      const res = await execTool(path, spec.versionArgs, { timeoutMs: 5000 })
      const text = firstLine(res.stdout || res.stderr)
      if (res.exitCode === 0 && text) {
        const match = /(\d+\.\d+(?:\.\d+)?)/.exec(text)
        version = match ? match[1] : text
      } else if (res.spawnError) {
        error = res.spawnError
      }
    }
    tools.push({ name: spec.name, label: spec.label, available: !error, version, path, purpose: spec.purpose, error })
  }
  return { ok: tools.every((t) => t.available), binDir, tools }
}

function requireTool(binDir: string, name: ToolName): { path: string } | { error: string } {
  const spec = TOOL_SPECS.find((s) => s.name === name)
  if (!spec) return { error: `Unknown tool: ${name}` }
  const path = toolPath(binDir, spec)
  if (!existsSync(path)) return { error: `${spec.label} is not installed (${path} is missing)` }
  return { path }
}

function makeWorkDir(): string {
  return mkdtempSync(join(tmpdir(), 'lucid-studio-'))
}

function safeRemove(dir: string): void {
  try {
    rmSync(dir, { recursive: true, force: true })
  } catch {
    /* best-effort cleanup of the temp work dir */
  }
}

/* --------------------------------- format --------------------------------- */

export async function formatCode(binDir: string, request: FormatRequest): Promise<FormatResult> {
  const started = Date.now()
  const tool = requireTool(binDir, 'stylua')
  if ('error' in tool) return { ok: false, changed: false, durationMs: 0, error: tool.error }
  if (!request.code.trim()) return { ok: true, code: request.code, changed: false, durationMs: 0 }

  const fileName = (request.fileName ?? 'script.luau').replace(/[\\/]/g, '_')
  const tabSize = request.tabSize ?? 4
  const insertSpaces = request.insertSpaces ?? true
  const args = [
    '-',
    '--syntax',
    'Luau',
    '--stdin-filepath',
    fileName,
    '--indent-type',
    insertSpaces ? 'Spaces' : 'Tabs',
    '--indent-width',
    String(tabSize)
  ]
  const res = await execTool(tool.path, args, { input: request.code, timeoutMs: DEFAULT_TIMEOUT_MS })
  if (res.timedOut) return { ok: false, changed: false, durationMs: res.durationMs, error: 'StyLua timed out' }
  if (res.spawnError) return { ok: false, changed: false, durationMs: res.durationMs, error: res.spawnError }
  if (res.exitCode !== 0) {
    const detail = firstLine(res.stderr) || firstLine(res.stdout) || `exit code ${res.exitCode}`
    return { ok: false, changed: false, durationMs: Date.now() - started, error: `StyLua could not format this file: ${detail}` }
  }
  const formatted = res.stdout
  return { ok: true, code: formatted, changed: formatted !== request.code, durationMs: Date.now() - started }
}

/* --------------------------------- analyze -------------------------------- */

const SELENE_CONFIG = `std = "roblox"\n# Lucid Studio static analysis config: Roblox standard library, default rule set.\n`

/**
 * The standalone luau-analyze CLI ships Luau's built-in types only — it has no Roblox
 * type definitions (those live in luau-lsp). Every Roblox global (`game`, `Instance`,
 * `Enum`, `TweenInfo`, `task`, ...) would therefore be reported as an error in real
 * Roblox scripts. Selene covers the Roblox standard library instead, so these
 * "unknown global/type" findings from luau-analyze are expected noise and are dropped.
 */
const LUAU_ANALYZE_NO_ROBLOX_DEFS = /^Unknown (global|type) '/

export async function analyzeCode(binDir: string, request: AnalyzeRequest): Promise<AnalyzeResult> {
  const started = Date.now()
  const workDir = makeWorkDir()
  const fileName = `${(request.scriptTitle ?? 'script').replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 60) || 'script'}.luau`
  const filePath = join(workDir, fileName)
  writeFileSync(filePath, request.code, 'utf8')
  writeFileSync(join(workDir, 'selene.toml'), SELENE_CONFIG, 'utf8')

  const problems: Problem[] = []
  const toolErrors: string[] = []
  const ran: AnalyzeResult['ran'] = []
  let anyToolRan = false

  const luau = requireTool(binDir, 'luau-analyze')
  const selene = requireTool(binDir, 'selene')

  try {
    const jobs: Array<Promise<void>> = []

    if ('path' in luau) {
      jobs.push(
        execTool(luau.path, ['--formatter=gnu', filePath], { timeoutMs: DEFAULT_TIMEOUT_MS, cwd: workDir }).then((res) => {
          ran.push('luau-analyze')
          anyToolRan = true
          if (res.timedOut) toolErrors.push('luau-analyze timed out')
          else if (res.spawnError) toolErrors.push(`luau-analyze: ${res.spawnError}`)
          // luau-analyze exits non-zero when it reports findings; that is not a tool failure.
          const parsed = parseLuauAnalyze(res.stdout + '\n' + res.stderr).filter((p) => !LUAU_ANALYZE_NO_ROBLOX_DEFS.test(p.message))
          for (const p of parsed) problems.push({ ...p, line: Math.max(1, p.line), column: Math.max(1, p.column) })
        })
      )
    } else {
      toolErrors.push(luau.error)
    }

    if ('path' in selene) {
      jobs.push(
        execTool(selene.path, ['--display-style=json', '--config', join(workDir, 'selene.toml'), filePath], {
          timeoutMs: DEFAULT_TIMEOUT_MS,
          cwd: workDir
        }).then((res) => {
          ran.push('selene')
          anyToolRan = true
          if (res.timedOut) toolErrors.push('selene timed out')
          else if (res.spawnError) toolErrors.push(`selene: ${res.spawnError}`)
          const found = parseSeleneJson(res.stdout)
          const isConfigFailure = res.exitCode !== 0 && found.length === 0 && res.stderr.trim().length > 0
          if (isConfigFailure) toolErrors.push(`selene: ${firstLine(res.stderr)}`)
          for (const p of found) problems.push(p)
        })
      )
    } else {
      toolErrors.push(selene.error)
    }

    if (jobs.length > 0) await Promise.all(jobs)
  } finally {
    safeRemove(workDir)
  }

  return {
    ok: anyToolRan && problems.every((p) => p.severity !== 'error'),
    problems: dedupeProblems(problems),
    durationMs: Date.now() - started,
    ran,
    toolErrors
  }
}

/* ----------------------------------- run ---------------------------------- */

export async function runCode(binDir: string, request: RunRequest): Promise<RunResult> {
  const started = Date.now()
  const tool = requireTool(binDir, 'luau')
  if ('error' in tool) {
    return { ok: false, status: 'failed', output: '', durationMs: 0, problems: [], exitCode: null, error: tool.error }
  }
  const timeoutMs = Math.min(Math.max(request.timeoutMs ?? LIMITS.runTimeoutDefaultMs, 500), LIMITS.runTimeoutMaxMs)
  const workDir = makeWorkDir()
  const fileName = `${(request.fileName ?? 'run').replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 60) || 'run'}.luau`
  const filePath = join(workDir, fileName)

  try {
    writeFileSync(filePath, request.code, 'utf8')
    const res = await execTool(tool.path, [fileName], { timeoutMs, cwd: workDir })
    const durationMs = Date.now() - started
    const combined = [res.stdout, res.stderr].filter((s) => s.length > 0).join(res.stdout && res.stderr ? '\n' : '')

    if (res.spawnError) {
      return { ok: false, status: 'failed', output: combined, durationMs, problems: [], exitCode: null, error: res.spawnError }
    }

    if (res.timedOut) {
      const output = `${combined}${combined && !combined.endsWith('\n') ? '\n' : ''}[lucid] execution stopped after ${timeoutMs} ms (timeout)`
      const problems: Problem[] = [
        { line: 1, column: 1, severity: 'error', source: 'runtime', message: `Execution timed out after ${timeoutMs} ms (possible infinite loop).` }
      ]
      return { ok: false, status: 'timeout', output, durationMs, problems, exitCode: null, error: 'timeout' }
    }

    const problems: Problem[] = []
    for (const rawLine of combined.split(/\r?\n/)) {
      const trimmed = rawLine.trim()
      if (!trimmed.startsWith(`${fileName}:`)) continue
      const m = new RegExp(`^${fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:(\\d+):\\s*(.*)$`).exec(trimmed)
      if (m) {
        problems.push({ line: Number(m[1]), column: 1, severity: 'error', source: 'runtime', message: m[2] || 'runtime error' })
      }
    }
    if (problems.length === 0 && res.exitCode !== 0) {
      const loc = parseRuntimeError(combined, fileName)
      problems.push({
        line: loc?.line ?? 1,
        column: loc?.column ?? 1,
        severity: 'error',
        source: 'runtime',
        message: firstLine(combined) || `luau exited with code ${res.exitCode}`
      })
    }

    const ok = res.exitCode === 0 && problems.length === 0
    return {
      ok,
      status: ok ? 'ok' : 'error',
      output: combined,
      durationMs,
      problems,
      exitCode: res.exitCode,
      error: ok ? undefined : problems[0]?.message
    }
  } finally {
    safeRemove(workDir)
  }
}
