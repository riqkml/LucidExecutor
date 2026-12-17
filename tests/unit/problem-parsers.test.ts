import { describe, expect, it } from 'vitest'
import { dedupeProblems, parseLuauAnalyze, parseRuntimeError, parseSeleneJson, summarizeProblems } from '@shared/problem-parsers'

describe('parseSeleneJson', () => {
  it('parses JSON findings and converts 0-based positions to 1-based', () => {
    const stdout = [
      '{"severity":"Warning","code":"unused_variable","message":"unused is assigned a value, but never used","primary_label":{"filename":"t.luau","span":{"start":43,"start_line":3,"start_column":6,"end":49,"end_line":3,"end_column":12},"message":""},"notes":[],"secondary_labels":[]}',
      'Results:',
      '0 errors',
      '1 warnings',
      '0 parse errors'
    ].join('\n')
    const problems = parseSeleneJson(stdout)
    expect(problems).toHaveLength(1)
    expect(problems[0]).toMatchObject({
      line: 4,
      column: 7,
      endLine: 4,
      endColumn: 13,
      severity: 'warning',
      source: 'selene',
      code: 'unused_variable',
      message: 'unused is assigned a value, but never used'
    })
  })

  it('marks selene Error severity as an error and ignores garbage lines', () => {
    const stdout = 'not json\n{"severity":"Error","code":"incorrect_standard_library_use","message":"bad call","primary_label":{"span":{"start_line":0,"start_column":0}}}\n{broken'
    const problems = parseSeleneJson(stdout)
    expect(problems).toHaveLength(1)
    expect(problems[0]).toMatchObject({ line: 1, column: 1, severity: 'error', source: 'selene', code: 'incorrect_standard_library_use' })
  })

  it('returns an empty list when there are no findings', () => {
    expect(parseSeleneJson('Results:\n0 errors\n0 warnings\n0 parse errors')).toEqual([])
  })
})

describe('parseLuauAnalyze', () => {
  it('parses gnu-formatted lint findings as warnings', () => {
    const out = "./t.luau:4.7-4.12: LocalUnused: Variable 'unused' is never used; prefix with '_' to silence\r\n"
    const problems = parseLuauAnalyze(out)
    expect(problems).toEqual([
      {
        line: 4,
        column: 7,
        endLine: 4,
        endColumn: 12,
        severity: 'warning',
        source: 'luau-analyze',
        code: 'LocalUnused',
        message: "Variable 'unused' is never used; prefix with '_' to silence"
      }
    ])
  })

  it('classifies syntax errors, type errors and unknown symbols as errors', () => {
    const out = [
      "./a.luau:1.1-1.6: SyntaxError: Expected identifier when parsing expression, got '='",
      "./a.luau:2.5-2.9: TypeError: Type 'string' could not be converted to 'number'",
      './a.luau:3.1-3.4: UnknownSymbol: Unknown global foo',
      './a.luau:5.1-5.9: ImportUnused: Imported import is never used'
    ].join('\n')
    const problems = parseLuauAnalyze(out)
    expect(problems.map((p) => [p.line, p.severity, p.code])).toEqual([
      [1, 'error', 'SyntaxError'],
      [2, 'error', 'TypeError'],
      [3, 'error', 'UnknownSymbol'],
      [5, 'warning', 'ImportUnused']
    ])
    expect(problems[1].message).toBe("Type 'string' could not be converted to 'number'")
  })

  it('ignores non-matching lines', () => {
    expect(parseLuauAnalyze('')).toEqual([])
    expect(parseLuauAnalyze('something crashed without a location')).toEqual([])
  })
})

describe('summaries and de-duplication', () => {
  const base = { line: 2, column: 3, source: 'selene' as const, message: 'm' }

  it('keeps the error when two tools report the same position, regardless of input order', () => {
    for (const input of [
      [
        { ...base, severity: 'warning' as const, source: 'selene' as const, message: 'unused' },
        { ...base, severity: 'error' as const, source: 'luau-analyze' as const, code: 'TypeError', message: 'type' }
      ],
      [
        { ...base, severity: 'error' as const, source: 'luau-analyze' as const, code: 'TypeError', message: 'type' },
        { ...base, severity: 'warning' as const, source: 'selene' as const, message: 'unused' }
      ]
    ]) {
      const merged = dedupeProblems(input)
      expect(merged).toHaveLength(1)
      expect(merged[0].severity).toBe('error')
      expect(merged[0].source).toBe('luau-analyze')
    }
  })

  it('prefers luau-analyze at equal severity so output is deterministic', () => {
    const merged = dedupeProblems([
      { ...base, severity: 'error', source: 'selene', message: 'selene parse error' },
      { ...base, severity: 'error', source: 'luau-analyze', code: 'SyntaxError', message: 'luau syntax error' }
    ])
    expect(merged).toHaveLength(1)
    expect(merged[0].code).toBe('SyntaxError')
  })

  it('keeps findings from different lines and sorts by position', () => {
    const merged = dedupeProblems([
      { ...base, line: 9, column: 1, severity: 'warning' },
      { ...base, line: 2, column: 3, severity: 'warning' },
      { ...base, line: 2, column: 8, severity: 'error' }
    ])
    expect(merged.map((p) => `${p.line}:${p.column}`)).toEqual(['2:3', '2:8', '9:1'])
  })

  it('summarizes severities', () => {
    expect(
      summarizeProblems([
        { line: 1, column: 1, severity: 'error', source: 'selene', message: '' },
        { line: 1, column: 2, severity: 'warning', source: 'selene', message: '' },
        { line: 1, column: 3, severity: 'warning', source: 'selene', message: '' },
        { line: 1, column: 4, severity: 'info', source: 'selene', message: '' }
      ])
    ).toEqual({ errors: 1, warnings: 2, infos: 1 })
  })
})

describe('parseRuntimeError', () => {
  it('extracts the line of a Luau runtime error', () => {
    expect(parseRuntimeError('run.luau:12: attempt to index nil with \'x\'\nstack traceback:', 'run.luau')).toEqual({ line: 12, column: 1 })
  })
  it('escapes regex characters in the file name and returns null when absent', () => {
    expect(parseRuntimeError('a.b+1.luau:3: boom', 'a.b+1.luau')).toEqual({ line: 3, column: 1 })
    expect(parseRuntimeError('no location here', 'run.luau')).toBeNull()
  })
})
