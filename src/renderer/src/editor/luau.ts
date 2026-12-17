import type * as Monaco from 'monaco-editor/editor/editor.api'
import { SNIPPETS } from '@shared/snippets'

type MonacoApi = typeof Monaco

export const LUAU_LANGUAGE_ID = 'luau'
export const LUCID_THEME_ID = 'lucid'

const KEYWORDS = [
  'and',
  'break',
  'continue',
  'do',
  'else',
  'elseif',
  'end',
  'export',
  'for',
  'function',
  'if',
  'in',
  'local',
  'not',
  'or',
  'repeat',
  'return',
  'then',
  'type',
  'until',
  'while'
]

const CONSTANTS = ['true', 'false', 'nil']

const DATATYPES = [
  'Axes',
  'BrickColor',
  'CFrame',
  'CatalogSearchParams',
  'Color3',
  'ColorSequence',
  'ColorSequenceKeypoint',
  'DateTime',
  'DockWidgetPluginGuiInfo',
  'Enum',
  'EnumItem',
  'Faces',
  'Font',
  'Instance',
  'NumberRange',
  'NumberSequence',
  'NumberSequenceKeypoint',
  'OverlapParams',
  'PathWaypoint',
  'PhysicalProperties',
  'Random',
  'Ray',
  'RaycastParams',
  'RaycastResult',
  'Rect',
  'Region3',
  'Region3int16',
  'SharedTable',
  'TweenInfo',
  'UDim',
  'UDim2',
  'Vector2',
  'Vector3',
  'Vector3int16'
]

const BUILTINS = [
  'game',
  'workspace',
  'script',
  'task',
  'math',
  'string',
  'table',
  'os',
  'coroutine',
  'debug',
  'utf8',
  'bit32',
  'buffer',
  'require',
  'typeof',
  'type',
  'print',
  'warn',
  'error',
  'assert',
  'pcall',
  'xpcall',
  'ipairs',
  'pairs',
  'next',
  'select',
  'tostring',
  'tonumber',
  'setmetatable',
  'getmetatable',
  'rawget',
  'rawset',
  'rawequal',
  'rawlen',
  'unpack',
  'tick',
  'time',
  'wait',
  'spawn',
  'delay',
  'newproxy',
  'collectgarbage',
  'loadstring'
]

/** Tokenizer based on the Lua grammar Monaco ships, extended for Luau constructs. */
const LUAU_MONARCH: Monaco.languages.IMonarchLanguage = {
  defaultToken: '',
  tokenPostfix: '.luau',
  keywords: KEYWORDS,
  constants: CONSTANTS,
  datatypes: DATATYPES,
  builtins: BUILTINS,
  brackets: [
    { open: '{', close: '}', token: 'delimiter.curly' },
    { open: '[', close: ']', token: 'delimiter.square' },
    { open: '(', close: ')', token: 'delimiter.parenthesis' }
  ],
  operators: ['=', '>', '<', '!', '~', '?', ':', '==', '<=', '>=', '!=', '&&', '||', '++', '--', '+', '-', '*', '/', '%', '^', '..', '+=', '-=', '*=', '/=', '%=', '^=', '..=', '->', '::'],
  symbols: /[=><!~?:&|+\-*/^%]+/,
  escapes: /\\(?:[abfnrtv\\"']|x[0-9A-Fa-f]{2,4}|u[0-9A-Fa-f]{4,8}|\d{1,3})/,

  tokenizer: {
    root: [
      [/--\[(=*)\[/, 'comment', '@blockComment'],
      [/--.*$/, 'comment'],
      [/@[A-Za-z_]\w*/, 'annotation'],
      [/\b(?:and|break|continue|do|else|elseif|end|export|for|function|if|in|local|not|or|repeat|return|then|type|until|while)\b/, 'keyword'],
      [/\b(?:true|false|nil)\b/, 'constant.language'],
      [/\bself\b/, 'variable.language'],
      [/\[(=*)\[/, 'string', '@longString'],
      [/`/, 'string', '@interpString'],
      [/"/, 'string', '@dqString'],
      [/'/, 'string', '@sqString'],
      [/\b0[xX][0-9a-fA-F_]+\b/, 'number.hex'],
      [/\b0[bB][01_]+\b/, 'number.binary'],
      [/\b\d[\d_]*(\.\d[\d_]*)?([eE][+-]?\d+)?\b/, 'number'],
      [/\.\d[\d_]*([eE][+-]?\d+)?/, 'number'],
      [/\b(?:Axes|BrickColor|CFrame|CatalogSearchParams|Color3|ColorSequence|ColorSequenceKeypoint|DateTime|DockWidgetPluginGuiInfo|Enum|EnumItem|Faces|Font|Instance|NumberRange|NumberSequence|NumberSequenceKeypoint|OverlapParams|PathWaypoint|PhysicalProperties|Random|Ray|RaycastParams|RaycastResult|Rect|Region3|Region3int16|SharedTable|TweenInfo|UDim|UDim2|Vector2|Vector3|Vector3int16)\b/, 'type.identifier'],
      [/\b(?:game|workspace|script|task|math|string|table|os|coroutine|debug|utf8|bit32|buffer|require|typeof|print|warn|error|assert|pcall|xpcall|ipairs|pairs|next|select|tostring|tonumber|setmetatable|getmetatable|rawget|rawset|rawequal|rawlen|unpack|tick|time|wait|spawn|delay|newproxy|collectgarbage|loadstring)(?=\s*\()/, 'predefined.call'],
      [/\b(?:game|workspace|script|task|math|string|table|os|coroutine|debug|utf8|bit32|buffer)\b/, 'predefined'],
      [/[A-Za-z_]\w*(?=\s*\()/, 'function'],
      [/[A-Za-z_]\w*/, 'identifier'],
      [/[{}()[\]]/, '@brackets'],
      [/[;,.]/, 'delimiter'],
      [/::|->|\+=|-=|\*=|\/=|%=|\^=|\.\.=|\.\.|==|~=|<=|>=|[+\-*/%^#=<>~]/, 'operator'],
      [/[ \t\r\n]+/, 'white']
    ],
    blockComment: [
      [/[^\]]+/, 'comment'],
      [/\]\]=*\]/, 'comment', '@pop'],
      [/\]/, 'comment']
    ],
    longString: [
      [/[^\[\]]+/, 'string'],
      [/\]\]/, 'string', '@pop'],
      [/\[/, 'string']
    ],
    dqString: [
      [/[^\\"]+/, 'string'],
      [/@escapes/, 'string.escape'],
      [/\\./, 'string.escape'],
      [/"/, 'string', '@pop']
    ],
    sqString: [
      [/[^\\']+/, 'string'],
      [/@escapes/, 'string.escape'],
      [/\\./, 'string.escape'],
      [/'/, 'string', '@pop']
    ],
    interpString: [
      [/[^`\\]+/, 'string'],
      [/@escapes/, 'string.escape'],
      [/\\./, 'string.escape'],
      [/`/, 'string', '@pop']
    ]
  }
}

const TOKEN_RULES: Monaco.editor.ITokenThemeRule[] = [
  { token: 'comment', foreground: '5f6385', fontStyle: 'italic' },
  { token: 'keyword', foreground: 'b9a2ff' },
  { token: 'constant.language', foreground: 'f38bb8' },
  { token: 'variable.language', foreground: 'f38bb8', fontStyle: 'italic' },
  { token: 'predefined', foreground: '67c7f5' },
  { token: 'predefined.call', foreground: '67c7f5' },
  { token: 'type.identifier', foreground: '4fd6c8' },
  { token: 'function', foreground: '7fb2ff' },
  { token: 'identifier', foreground: 'e6e6f5' },
  { token: 'number', foreground: 'f7b06a' },
  { token: 'number.hex', foreground: 'f7b06a' },
  { token: 'number.binary', foreground: 'f7b06a' },
  { token: 'string', foreground: '8fe3b0' },
  { token: 'string.escape', foreground: 'f7b06a' },
  { token: 'annotation', foreground: 'ffb86b' },
  { token: 'operator', foreground: 'a9a9d0' },
  { token: 'delimiter', foreground: '8b8bb0' },
  { token: 'delimiter.curly', foreground: 'c9c9e6' },
  { token: 'delimiter.square', foreground: 'c9c9e6' },
  { token: 'delimiter.parenthesis', foreground: 'c9c9e6' },
  { token: 'bracket', foreground: 'c9c9e6' }
]

function rgba(rgb: string, alpha: number): string {
  const [r, g, b] = rgb.split(/\s+/).map((n) => Number(n))
  return `#${[r, g, b].map((n) => Math.max(0, Math.min(255, Math.round(n || 0))).toString(16).padStart(2, '0')).join('')}${Math.round(alpha * 255)
    .toString(16)
    .padStart(2, '0')}`
}

export function defineLucidTheme(monaco: MonacoApi, accentRgb: string, accent2Rgb: string): void {
  monaco.editor.defineTheme(LUCID_THEME_ID, {
    base: 'vs-dark',
    inherit: true,
    rules: TOKEN_RULES,
    colors: {
      'editor.background': '#00000000',
      'editor.foreground': '#e6e6f5',
      'editor.lineHighlightBackground': '#ffffff07',
      'editor.lineHighlightBorder': '#00000000',
      'editorLineNumber.foreground': '#4a4d70',
      'editorLineNumber.activeForeground': '#c9c9e6',
      'editor.selectionBackground': rgba(accentRgb, 0.3),
      'editor.inactiveSelectionBackground': rgba(accentRgb, 0.16),
      'editor.selectionHighlightBackground': rgba(accentRgb, 0.14),
      'editor.wordHighlightBackground': rgba(accentRgb, 0.12),
      'editor.wordHighlightStrongBackground': rgba(accentRgb, 0.18),
      'editor.findMatchBackground': rgba(accentRgb, 0.32),
      'editor.findMatchHighlightBackground': rgba(accentRgb, 0.16),
      'editorCursor.foreground': rgba(accentRgb, 1),
      'editorIndentGuide.background1': '#ffffff0c',
      'editorIndentGuide.activeBackground1': '#ffffff28',
      'editorWhitespace.foreground': '#ffffff12',
      'editorBracketMatch.background': rgba(accentRgb, 0.18),
      'editorBracketMatch.border': rgba(accentRgb, 0.55),
      'editorBracketHighlight.foreground1': rgba(accentRgb, 1),
      'editorBracketHighlight.foreground2': rgba(accent2Rgb, 1),
      'editorGutter.background': '#00000000',
      'editorOverviewRuler.border': '#00000000',
      'editorWidget.background': '#12121f',
      'editorWidget.border': '#2b2b47',
      'editorSuggestWidget.background': '#12121f',
      'editorSuggestWidget.border': '#2b2b47',
      'editorSuggestWidget.selectedBackground': '#1f1f36',
      'editorSuggestWidget.highlightForeground': rgba(accentRgb, 1),
      'editorHoverWidget.background': '#12121f',
      'editorHoverWidget.border': '#2b2b47',
      'input.background': '#0a0a14',
      'input.border': '#2b2b47',
      'focusBorder': rgba(accentRgb, 0.55),
      'scrollbarSlider.background': '#ffffff12',
      'scrollbarSlider.hoverBackground': '#ffffff22',
      'scrollbarSlider.activeBackground': '#ffffff30',
      'minimap.background': '#00000000',
      'editorError.foreground': '#f87171',
      'editorWarning.foreground': '#fbbf24',
      'editorInfo.foreground': '#67c7f5',
      'editorUnnecessaryCode.opacity': '#00000080'
    }
  })
}

const SERVICES = [
  'Players',
  'Workspace',
  'ReplicatedStorage',
  'ReplicatedFirst',
  'ServerScriptService',
  'ServerStorage',
  'StarterGui',
  'StarterPack',
  'StarterPlayer',
  'Lighting',
  'RunService',
  'TweenService',
  'UserInputService',
  'ContextActionService',
  'CollectionService',
  'DataStoreService',
  'HttpService',
  'MarketplaceService',
  'TeleportService',
  'SoundService',
  'PhysicsService',
  'Debris',
  'InsertService',
  'PathfindingService',
  'ProximityPromptService',
  'TextChatService',
  'Teams',
  'TextService',
  'PolicyService',
  'LocalizationService'
]

const GLOBAL_DOCS: Array<[string, string]> = [
  ['print', 'print(...) — prints its arguments to the output.'],
  ['warn', 'warn(...) — prints a message in yellow in the output window.'],
  ['task.wait', 'task.wait(seconds?) — yields the current thread for at least `seconds` (default 0).'],
  ['task.spawn', 'task.spawn(fn, ...) — runs `fn` immediately on a new thread and returns it.'],
  ['task.delay', 'task.delay(seconds, fn, ...) — schedules `fn` after `seconds`.'],
  ['task.defer', 'task.defer(fn, ...) — schedules `fn` for the next resumption point without yielding.'],
  ['task.cancel', 'task.cancel(thread) — cancels a scheduled or suspended thread.'],
  ['typeof', 'typeof(value) — like type(), but returns Roblox datatype names such as "Vector3".'],
  ['Instance.new', 'Instance.new(className, parent?) — creates an instance; set Parent last for speed.'],
  ['pcall', 'pcall(fn, ...) — calls fn in protected mode and returns (ok, result...).'],
  ['game:GetService', 'game:GetService("Players") — returns the singleton service for a class name.'],
  ['game:GetService("Players")', 'Players service: player lifecycle and LocalPlayer.'],
  ['Instance', 'Instance.new / FindFirstChild / WaitForChild / GetDescendants / Destroy'],
  ['Enum', 'Enum.KeyCode / Enum.Material / Enum.EasingStyle — enumerations.'],
  ['CFrame', 'CFrame.new(x, y, z) / CFrame.Angles(rx, ry, rz) / CFrame.lookAt(at, target)'],
  ['Vector3', 'Vector3.new(x, y, z) / .Magnitude / .Unit / :Dot() / :Cross()'],
  ['Color3', 'Color3.fromRGB(r, g, b) / fromHSV(h, s, v) / :Lerp(other, alpha)']
]

export function registerLuau(monaco: MonacoApi): void {
  monaco.languages.register({
    id: LUAU_LANGUAGE_ID,
    extensions: ['.luau', '.lua'],
    aliases: ['Luau', 'luau', 'Roblox Lua'],
    mimetypes: ['text/x-luau', 'text/x-lua']
  })

  monaco.languages.setLanguageConfiguration(LUAU_LANGUAGE_ID, {
    comments: { lineComment: '--', blockComment: ['--[[', ']]'] },
    brackets: [
      ['{', '}'],
      ['[', ']'],
      ['(', ')']
    ],
    autoClosingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '(', close: ')' },
      { open: '"', close: '"', notIn: ['string'] },
      { open: "'", close: "'", notIn: ['string'] },
      { open: '`', close: '`', notIn: ['string'] },
      { open: '--[[', close: ']]', notIn: ['string'] }
    ],
    surroundingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '(', close: ')' },
      { open: '"', close: '"' },
      { open: "'", close: "'" },
      { open: '`', close: '`' }
    ],
    indentationRules: {
      increaseIndentPattern:
        /^\s*(?:local\s+)?(?:function\b|if\b.*\bthen\s*$|for\b.*\bdo\s*$|while\b.*\bdo\s*$|repeat\s*$|else\s*$|elseif\b.*\bthen\s*$|do\s*$|[A-Za-z_][\w.]*\s*=?\s*function\b.*\)\s*$)/,
      decreaseIndentPattern: /^\s*(?:end\b|else\b|elseif\b|until\b|\)\s*$)/
    },
    folding: { markers: { start: /^\s*--\s*#?region\b/, end: /^\s*--\s*#?endregion\b/ } },
    onEnterRules: [
      { beforeText: /^\s*--(?!\[\[).*$/, action: { indentAction: monaco.languages.IndentAction.None, appendText: '-- ' } }
    ],
    wordPattern: /(-?\d*\.\d\w*)|([^`~!@#%^&*()\-=+[{\]}\\|;:'",.<>/?\s]+)/g
  })

  monaco.languages.setMonarchTokensProvider(LUAU_LANGUAGE_ID, LUAU_MONARCH)

  monaco.languages.registerCompletionItemProvider(LUAU_LANGUAGE_ID, {
    triggerCharacters: [':', '.', '"'],
    provideCompletionItems: (model, position) => {
      const word = model.getWordUntilPosition(position)
      const range = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn)
      const linePrefix = model.getLineContent(position.lineNumber).slice(0, position.column - 1)
      const suggestions: Monaco.languages.CompletionItem[] = []

      // Inside game:GetService(" — offer service names.
      if (/GetService\(\s*"[A-Za-z]*$/.test(linePrefix)) {
        for (const service of SERVICES) {
          suggestions.push({
            label: `"${service}"`,
            kind: monaco.languages.CompletionItemKind.Module,
            insertText: `${service}"`,
            range,
            detail: 'Roblox service',
            sortText: `0_${service}`
          })
        }
        return { suggestions }
      }

      for (const [label, documentation] of GLOBAL_DOCS) {
        const insert = label.replace(/^task\./, '')
        if (!label.startsWith('task.') && label.includes('(')) continue
        suggestions.push({
          label,
          kind: monaco.languages.CompletionItemKind.Function,
          insertText: label.startsWith('task.') ? insert : label,
          range,
          detail: 'Luau / Roblox',
          documentation,
          sortText: `1_${label}`
        })
      }

      suggestions.push({
        label: 'game:GetService',
        kind: monaco.languages.CompletionItemKind.Snippet,
        insertText: 'game:GetService("${1:Players}")',
        insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
        range,
        detail: 'Roblox service lookup',
        documentation: 'game:GetService("ServiceName") — resolves a service by class name.'
      })

      for (const kw of KEYWORDS) {
        suggestions.push({
          label: kw,
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: kw,
          range,
          sortText: `3_${kw}`
        })
      }

      for (const snippet of SNIPPETS) {
        suggestions.push({
          label: snippet.title,
          kind: monaco.languages.CompletionItemKind.Snippet,
          insertText: snippet.code,
          range,
          detail: `Lucid snippet · ${snippet.category}`,
          documentation: { value: `${snippet.description}\n\n\`\`\`luau\n${snippet.code}\n\`\`\`` },
          sortText: `2_${snippet.id}`
        })
      }

      return { suggestions }
    }
  })
}
