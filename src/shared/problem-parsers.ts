import type { Problem, Severity } from './types'

/**
 * Pure parsers for the vendored Luau tooling output. Kept in `shared` so they can be
 * unit-tested without spawning processes.
 */

/** selene `--display-style=json` prints one JSON object per finding, then a "Results:" footer. */
export function parseSeleneJson(stdout: string): Problem[] {
  const problems: Problem[] = []
  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line.startsWith('{')) continue
    try {
      const item = JSON.parse(line) as {
        severity?: string
        code?: string
        message?: string
        primary_label?: {
          filename?: string
          span?: { start_line?: number; start_column?: number; end_line?: number; end_column?: number }
          message?: string
        }
      }
      const span = item.primary_label?.span
      const severity: Severity = item.severity === 'Error' ? 'error' : item.severity === 'Warning' ? 'warning' : 'info'
      problems.push({
        line: (span?.start_line ?? 0) + 1,
        column: (span?.start_column ?? 0) + 1,
        endLine: span?.end_line !== undefined ? span.end_line + 1 : undefined,
        endColumn: span?.end_column !== undefined ? span.end_column + 1 : undefined,
        severity,
        source: 'selene',
        code: item.code,
        message: item.message ?? 'selene finding'
      })
    } catch {
      /* ignore unparseable lines (e.g. the Results footer) */
    }
  }
  return problems
}

/**
 * luau-analyze `--formatter=gnu` emits lines like:
 *   ./file.luau:4.7-4.12: LocalUnused: Variable 'unused' is never used
 *   ./file.luau:3.1-3.6: SyntaxError: Expected identifier
 */
const GNU_RE = /^(.+?):(\d+)\.(\d+)(?:-(\d+)\.(\d+))?:\s*(.+)$/

export function parseLuauAnalyze(stdout: string): Problem[] {
  const problems: Problem[] = []
  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim()
    const m = GNU_RE.exec(line)
    if (!m) continue
    const [, , lineStr, colStr, endLineStr, endColStr, rest] = m
    const message = rest.trim()
    // luau-analyze prefixes findings with a lint/type name followed by ': '
    const codeMatch = /^([A-Za-z][A-Za-z0-9_]*):\s+(.*)$/.exec(message)
    const code = codeMatch ? codeMatch[1] : undefined
    const text = codeMatch ? codeMatch[2] : message
    // luau-analyze lint findings (LocalUnused, ImportUnused, ...) are warnings;
    // syntax errors, type errors and unknown-symbol errors are real errors.
    const errorish =
      code === undefined ||
      code === 'SyntaxError' ||
      code.startsWith('TypeError') ||
      code.startsWith('Unknown')
    problems.push({
      line: Number(lineStr),
      column: Number(colStr),
      endLine: endLineStr ? Number(endLineStr) : undefined,
      endColumn: endColStr ? Number(endColStr) : undefined,
      severity: errorish ? 'error' : 'warning',
      source: 'luau-analyze',
      code,
      message: text
    })
  }
  return problems
}

/** Extracts a file:line style location from a runtime error message. */
export function parseRuntimeError(text: string, fileName: string): { line: number; column: number } | null {
  const escaped = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const m = new RegExp(`${escaped}:(\\d+):`).exec(text)
  if (!m) return null
  return { line: Number(m[1]), column: 1 }
}

export function summarizeProblems(problems: Problem[]): { errors: number; warnings: number; infos: number } {
  let errors = 0
  let warnings = 0
  let infos = 0
  for (const p of problems) {
    if (p.severity === 'error') errors++
    else if (p.severity === 'warning') warnings++
    else infos++
  }
  return { errors, warnings, infos }
}

export function problemKey(p: Problem): string {
  return `${p.source}:${p.line}:${p.column}:${p.code ?? ''}:${p.message}`
}

const SEVERITY_RANK: Record<Severity, number> = { error: 0, warning: 1, info: 2 }
const SOURCE_RANK: Record<Problem['source'], number> = { 'luau-analyze': 0, selene: 1, runtime: 2, syntax: 3, format: 4 }

/**
 * Keeps one finding per position (line:column) when both tools report the same spot.
 * Errors win over warnings; at equal severity luau-analyze's message is kept, so the
 * result does not depend on which child process finished first.
 */
export function dedupeProblems(problems: Problem[]): Problem[] {
  const ranked = [...problems].sort(
    (a, b) =>
      SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || SOURCE_RANK[a.source] - SOURCE_RANK[b.source] || a.line - b.line || a.column - b.column
  )
  const best = new Map<string, Problem>()
  for (const problem of ranked) {
    const key = `${problem.line}:${problem.column}`
    if (!best.has(key)) best.set(key, problem)
  }
  return Array.from(best.values()).sort(
    (a, b) => a.line - b.line || a.column - b.column || SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || SOURCE_RANK[a.source] - SOURCE_RANK[b.source]
  )
}
