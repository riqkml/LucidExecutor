import { describe, expect, it } from 'vitest'
import { resolve } from 'node:path'
import { analyzeCode, formatCode, getToolStatuses, runCode } from '../../src/main/tooling'
import { SNIPPETS } from '@shared/snippets'
import { TEMPLATES } from '@shared/templates'

const BIN = resolve(__dirname, '../../resources/bin')
const NO_BIN = resolve(__dirname, 'no-such-bin')

describe('vendored Luau tooling', () => {
  it('finds all four tools and reports their versions', async () => {
    const report = await getToolStatuses(BIN)
    expect(report.ok).toBe(true)
    expect(report.tools.map((t) => t.name).sort()).toEqual(['luau', 'luau-analyze', 'selene', 'stylua'])
    expect(report.tools.find((t) => t.name === 'stylua')?.version).toBe('2.7.0')
    expect(report.tools.find((t) => t.name === 'selene')?.version).toBe('0.33.0')
    expect(report.tools.find((t) => t.name === 'luau')?.version).toBe('0.750')
    expect(report.tools.find((t) => t.name === 'luau-analyze')?.version).toBe('0.750')
    expect(report.tools.every((t) => t.available && t.path?.startsWith(BIN))).toBe(true)
  })

  it('degrades gracefully when the binaries are missing', async () => {
    const report = await getToolStatuses(NO_BIN)
    expect(report.ok).toBe(false)
    expect(report.tools.every((t) => !t.available && t.error)).toBe(true)

    const format = await formatCode(NO_BIN, { code: 'local x = 1' })
    expect(format.ok).toBe(false)
    expect(format.error).toMatch(/not installed/i)

    const analysis = await analyzeCode(NO_BIN, { code: 'local x = 1', scriptTitle: 'x' })
    expect(analysis.ok).toBe(false)
    expect(analysis.ran).toEqual([])
    expect(analysis.toolErrors).toHaveLength(2)

    const run = await runCode(NO_BIN, { code: 'print(1)' })
    expect(run.ok).toBe(false)
    expect(run.status).toBe('failed')
    expect(run.error).toMatch(/not installed/i)
  })

  it('formats with StyLua and is idempotent', async () => {
    const first = await formatCode(BIN, { code: 'local function f(a,b)\nreturn a+b\nend\n', tabSize: 4, insertSpaces: true })
    expect(first.ok).toBe(true)
    expect(first.changed).toBe(true)
    expect(first.code).toContain('function f(a, b)')
    expect(first.code).toContain('a + b')
    expect(first.code).not.toContain('\r')

    const second = await formatCode(BIN, { code: first.code ?? '', tabSize: 4, insertSpaces: true })
    expect(second.ok).toBe(true)
    expect(second.changed).toBe(false)

    const tabs = await formatCode(BIN, { code: 'if true then\nprint(1)\nend\n', tabSize: 4, insertSpaces: false })
    expect(tabs.ok).toBe(true)
    expect(tabs.code).toContain('\tprint(1)')

    const spaces = await formatCode(BIN, { code: 'if true then\nprint(1)\nend\n', tabSize: 2, insertSpaces: true })
    expect(spaces.ok).toBe(true)
    expect(spaces.code).toContain('\n  print(1)\n')
  })

  it('returns a readable error for code StyLua cannot parse', async () => {
    const result = await formatCode(BIN, { code: 'local = = =' })
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/StyLua could not format this file/)
  })

  it('treats empty input as already formatted', async () => {
    const result = await formatCode(BIN, { code: '   \n' })
    expect(result.ok).toBe(true)
    expect(result.changed).toBe(false)
  })

  it('runs luau-analyze and selene together and de-duplicates findings', async () => {
    const result = await analyzeCode(BIN, { code: 'local unused = 1\n', scriptTitle: 'lint-probe' })
    expect(result.ran.sort()).toEqual(['luau-analyze', 'selene'])
    expect(result.toolErrors).toEqual([])
    // Both tools flag the unused local at 1:7; exactly one finding survives, deterministically.
    expect(result.problems).toHaveLength(1)
    expect(result.problems[0]).toMatchObject({ line: 1, column: 7, severity: 'warning', source: 'luau-analyze', code: 'LocalUnused' })
    expect(result.ok).toBe(true) // warnings only
  })

  it('reports Roblox-specific rule violations that only selene knows about', async () => {
    const code = 'local part = Instance.new("Part")\npart.Color = Color3.new(300, 0, 0)\n'
    const result = await analyzeCode(BIN, { code, scriptTitle: 'roblox-rules' })
    expect(result.toolErrors).toEqual([])
    const finding = result.problems.find((p) => p.code === 'roblox_incorrect_color3_new_bounds')
    expect(finding).toMatchObject({ line: 2, severity: 'error', source: 'selene' })
    expect(result.ok).toBe(false)
  })

  it('does not flood Roblox scripts with "unknown global" noise from luau-analyze', async () => {
    const code = 'local Players = game:GetService("Players")\nlocal part = Instance.new("Part")\nprint(Players, part, Enum.EasingStyle.Quad, TweenInfo.new(1), task.wait())\n'
    const result = await analyzeCode(BIN, { code, scriptTitle: 'roblox-globals' })
    expect(result.problems.filter((p) => p.source === 'luau-analyze')).toEqual([])
    expect(result.problems.filter((p) => p.severity === 'error')).toEqual([])
  })

  it('reports syntax errors as errors', async () => {
    const result = await analyzeCode(BIN, { code: 'local function broken(\n', scriptTitle: 'syntax-probe' })
    expect(result.ok).toBe(false)
    expect(result.problems.some((p) => p.severity === 'error' && p.code === 'SyntaxError')).toBe(true)
  })

  it('accepts clean typed code with no findings', async () => {
    const code = 'local function add(a: number, b: number): number\n\treturn a + b\nend\nprint(add(1, 2))\n'
    const result = await analyzeCode(BIN, { code, scriptTitle: 'clean' })
    expect(result.toolErrors).toEqual([])
    expect(result.problems).toEqual([])
    expect(result.ok).toBe(true)
  })

  it('runs code in the local Luau runtime and captures stdout', async () => {
    const result = await runCode(BIN, { code: 'print("hi", 1 + 1)\nfor i = 1, 3 do print(i) end', fileName: 'demo.luau' })
    expect(result.ok).toBe(true)
    expect(result.status).toBe('ok')
    expect(result.exitCode).toBe(0)
    expect(result.output).toContain('hi\t2')
    expect(result.output).toMatch(/3\s*$/)
  })

  it('reports runtime errors with file and line information', async () => {
    const result = await runCode(BIN, { code: 'local t = nil\nprint(t.x)\n', fileName: 'boom.luau' })
    expect(result.ok).toBe(false)
    expect(result.status).toBe('error')
    expect(result.problems[0]).toMatchObject({ line: 2, severity: 'error', source: 'runtime' })
    expect(result.problems[0].message).toMatch(/nil/)
  })

  it('stops infinite loops with a timeout instead of hanging', async () => {
    const result = await runCode(BIN, { code: 'while true do end', fileName: 'loop.luau', timeoutMs: 600 })
    expect(result.status).toBe('timeout')
    expect(result.ok).toBe(false)
    expect(result.error).toBe('timeout')
    expect(result.output).toContain('timeout')
  })

  it('treats a syntax error in runCode as a failed run with a finding', async () => {
    const result = await runCode(BIN, { code: 'local = =', fileName: 'bad.luau' })
    expect(result.ok).toBe(false)
    expect(result.status).toBe('error')
    expect(result.problems.length).toBeGreaterThan(0)
  })
})

describe('bundled templates', () => {
  for (const template of TEMPLATES) {
    it(`"${template.id}" is valid Luau, error-free and already StyLua-formatted`, async () => {
      const analysis = await analyzeCode(BIN, { code: template.content, scriptTitle: `tpl_${template.id}` })
      expect(analysis.problems.filter((p) => p.code === 'SyntaxError'), JSON.stringify(analysis.problems)).toEqual([])
      expect(analysis.problems.filter((p) => p.severity === 'error'), JSON.stringify(analysis.problems)).toEqual([])
      const formatted = await formatCode(BIN, { code: template.content, fileName: `${template.id}.luau`, tabSize: 4, insertSpaces: true })
      expect(formatted.ok).toBe(true)
      // StyLua always terminates the file with a newline; templates ship without that final newline,
      // so the only acceptable difference between "shipped" and "formatted" is that one newline.
      expect(formatted.code?.trimEnd(), formatted.code).toBe(template.content.trimEnd())
    })
  }
})

describe('bundled snippets', () => {
  it('every snippet parses as Luau', async () => {
    for (const snippet of SNIPPETS) {
      const analysis = await analyzeCode(BIN, { code: `${snippet.code}\n`, scriptTitle: `snippet_${snippet.id}` })
      const syntax = analysis.problems.filter((p) => p.code === 'SyntaxError')
      expect(syntax, `snippet ${snippet.id}: ${JSON.stringify(syntax)}`).toEqual([])
    }
  }, 180_000)

  it('every snippet can be formatted with StyLua', async () => {
    for (const snippet of SNIPPETS) {
      const result = await formatCode(BIN, { code: `${snippet.code}\n`, tabSize: 4, insertSpaces: true })
      expect(result.ok, `snippet ${snippet.id}: ${result.error}`).toBe(true)
    }
  }, 180_000)
})
