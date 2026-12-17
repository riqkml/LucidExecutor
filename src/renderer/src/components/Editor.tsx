import { useEffect, useRef, type JSX } from 'react'
import * as monaco from 'monaco-editor/editor/editor.api'
import EditorWorker from 'monaco-editor/editor/editor.worker?worker'
import { accentChannels } from '../lib/theme'
import { defineLucidTheme, LUAU_LANGUAGE_ID, LUCID_THEME_ID, registerLuau } from '../editor/luau'
import { selectActiveTab, useStore } from '../store'
import type { Problem } from '@shared/types'

window.MonacoEnvironment = {
  getWorker: () => new EditorWorker()
}

let languageReady = false
function ensureLanguage(): void {
  if (languageReady) return
  registerLuau(monaco)
  languageReady = true
}

const SEVERITY: Record<Problem['severity'], monaco.MarkerSeverity> = {
  error: monaco.MarkerSeverity.Error,
  warning: monaco.MarkerSeverity.Warning,
  info: monaco.MarkerSeverity.Info
}

function buildMarkers(model: monaco.editor.ITextModel, problems: Problem[]): monaco.editor.IMarkerData[] {
  const lineCount = model.getLineCount()
  return problems.map((problem) => {
    const line = Math.min(Math.max(problem.line, 1), lineCount)
    const maxColumn = model.getLineMaxColumn(line)
    const startColumn = Math.min(Math.max(problem.column, 1), maxColumn)
    const endColumn = problem.endLine === line && problem.endColumn ? Math.min(Math.max(problem.endColumn, startColumn + 1), maxColumn) : maxColumn
    return {
      severity: SEVERITY[problem.severity],
      startLineNumber: line,
      startColumn,
      endLineNumber: line,
      endColumn: Math.max(endColumn, startColumn),
      message: `${problem.code ? `[${problem.code}] ` : ''}${problem.message}  ·  ${problem.source}`,
      source: `lucid:${problem.source}`,
      code: problem.code
    }
  })
}

/**
 * Single Monaco instance that swaps models as tabs change. One model is kept per open
 * script for the lifetime of its tab so undo history survives tab switches.
 */
export function Editor(): JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null)
  const modelsRef = useRef(new Map<string, monaco.editor.ITextModel>())
  const viewStatesRef = useRef(new Map<string, monaco.editor.ICodeEditorViewState | null>())
  const activeModelIdRef = useRef<string | null>(null)

  const activeTabId = useStore((s) => s.activeTabId)
  const tabs = useStore((s) => s.tabs)
  const activeContent = useStore((s) => selectActiveTab(s)?.content ?? '')
  const diagnostics = useStore((s) => selectActiveTab(s)?.diagnostics ?? EMPTY_PROBLEMS)
  const settings = useStore((s) => s.settings)
  const accent = accentChannels(settings.accent)

  /* ------------------------------ mount editor ------------------------------ */
  useEffect(() => {
    ensureLanguage()
    const initial = useStore.getState().settings
    const initialAccent = accentChannels(initial.accent)
    defineLucidTheme(monaco, initialAccent.a, initialAccent.b)
    if (!containerRef.current) return
    const editor = monaco.editor.create(containerRef.current, {
      model: null,
      theme: LUCID_THEME_ID,
      automaticLayout: true,
      fontSize: initial.fontSize,
      fontFamily: initial.fontFamily,
      fontLigatures: initial.fontLigatures,
      lineHeight: 1.6,
      tabSize: initial.tabSize,
      insertSpaces: initial.insertSpaces,
      minimap: { enabled: initial.minimap, renderCharacters: false, maxColumn: 90, scale: 1 },
      wordWrap: initial.wordWrap ? 'on' : 'off',
      lineNumbers: 'on',
      glyphMargin: false,
      folding: true,
      foldingHighlight: true,
      showFoldingControls: 'mouseover',
      padding: { top: 14, bottom: 24 },
      scrollBeyondLastLine: false,
      smoothScrolling: true,
      cursorBlinking: 'smooth',
      cursorSmoothCaretAnimation: 'on',
      renderLineHighlight: 'all',
      renderWhitespace: 'selection',
      bracketPairColorization: { enabled: true, independentColorPoolPerBracketType: true },
      guides: { bracketPairs: 'active', indentation: true, highlightActiveIndentation: true },
      stickyScroll: { enabled: false },
      fixedOverflowWidgets: true,
      scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10, useShadows: false },
      overviewRulerLanes: 2,
      overviewRulerBorder: false,
      hideCursorInOverviewRuler: true,
      contextmenu: true,
      quickSuggestions: { other: true, comments: false, strings: false },
      suggestOnTriggerCharacters: true,
      wordBasedSuggestions: 'off',
      snippetSuggestions: 'top',
      acceptSuggestionOnEnter: 'on',
      tabCompletion: 'off',
      parameterHints: { enabled: false },
      multiCursorModifier: 'alt',
      dragAndDrop: true,
      stickyTabStops: false,
      unicodeHighlight: { ambiguousCharacters: false }
    })
    editorRef.current = editor

    const changeSub = editor.onDidChangeModelContent(() => {
      const id = activeModelIdRef.current
      const model = editor.getModel()
      if (!id || !model) return
      useStore.getState().updateTabContent(id, model.getValue())
    })
    const cursorSub = editor.onDidChangeCursorPosition((event) => {
      if (activeModelIdRef.current === null) return
      useStore.getState().updateCursor({ line: event.position.lineNumber, column: event.position.column })
    })

    const bridge: import('../store').EditorBridge = {
      insertText: (code) => {
        const model = editor.getModel()
        const selection = editor.getSelection()
        if (!model || !selection) return
        editor.pushUndoStop()
        editor.executeEdits('lucid-insert', [{ range: selection, text: code, forceMoveMarkers: true }])
        editor.pushUndoStop()
        const end = editor.getSelection()?.getEndPosition()
        if (end) {
          editor.setPosition(end)
          editor.revealPositionInCenterIfOutsideViewport(end)
        }
        editor.focus()
      },
      focus: () => editor.focus(),
      find: () => {
        void editor.getAction('actions.find')?.run()
      },
      replace: () => {
        void editor.getAction('editor.action.startFindReplaceAction')?.run()
      },
      goTo: (line, column) => {
        const model = editor.getModel()
        if (!model) return
        const safeLine = Math.min(Math.max(1, line), model.getLineCount())
        const safeColumn = Math.min(Math.max(1, column ?? 1), model.getLineMaxColumn(safeLine))
        editor.setPosition({ lineNumber: safeLine, column: safeColumn })
        editor.revealLineInCenter(safeLine)
        editor.focus()
      },
      setContent: (content) => {
        const model = editor.getModel()
        if (!model || model.getValue() === content) return
        const position = editor.getPosition()
        editor.pushUndoStop()
        editor.executeEdits('lucid-set-content', [{ range: model.getFullModelRange(), text: content, forceMoveMarkers: true }])
        editor.pushUndoStop()
        if (position) {
          const line = Math.min(position.lineNumber, model.getLineCount())
          editor.setPosition({ lineNumber: line, column: Math.min(position.column, model.getLineMaxColumn(line)) })
        }
      }
    }
    useStore.getState().registerBridge(bridge)

    return () => {
      const id = activeModelIdRef.current
      if (id) {
        const state = editor.saveViewState()
        viewStatesRef.current.set(id, state)
      }
      changeSub.dispose()
      cursorSub.dispose()
      useStore.getState().registerBridge(null)
      editor.dispose()
      editorRef.current = null
      for (const model of modelsRef.current.values()) model.dispose()
      modelsRef.current.clear()
      activeModelIdRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ----------------------------- tab → model swap --------------------------- */
  useEffect(() => {
    const editor = editorRef.current
    if (!editor) return
    const state = useStore.getState()
    const tab = state.tabs.find((t) => t.id === activeTabId) ?? null

    const previousId = activeModelIdRef.current
    if (previousId && editor.getModel()) {
      viewStatesRef.current.set(previousId, editor.saveViewState())
    }

    if (!tab) {
      activeModelIdRef.current = null
      editor.setModel(null)
      return
    }

    let model = modelsRef.current.get(tab.id)
    if (!model) {
      model = monaco.editor.createModel(tab.content, LUAU_LANGUAGE_ID, monaco.Uri.parse(`inmemory://lucid/${tab.id}.luau`))
      modelsRef.current.set(tab.id, model)
    } else if (model.getValue() !== tab.content) {
      model.setValue(tab.content)
    }
    model.updateOptions({ tabSize: state.settings.tabSize, insertSpaces: state.settings.insertSpaces })
    activeModelIdRef.current = tab.id
    editor.setModel(model)
    const saved = viewStatesRef.current.get(tab.id)
    if (saved) editor.restoreViewState(saved)
    editor.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTabId])

  /* ------------------- external content changes (format etc.) --------------- */
  useEffect(() => {
    const editor = editorRef.current
    const id = activeModelIdRef.current
    if (!editor || !id) return
    const model = editor.getModel()
    if (!model) return
    if (model.getValue() !== activeContent) {
      model.setValue(activeContent)
    }
  }, [activeContent])

  /* ---------------------------- diagnostics markers ------------------------- */
  useEffect(() => {
    const id = activeTabId
    if (!id) return
    const model = modelsRef.current.get(id)
    if (!model) return
    monaco.editor.setModelMarkers(model, 'lucid', buildMarkers(model, diagnostics))
  }, [diagnostics, activeTabId, activeContent])

  /* --------------------- dispose models of closed tabs ---------------------- */
  useEffect(() => {
    const open = new Set(tabs.map((t) => t.id))
    for (const [id, model] of modelsRef.current) {
      if (open.has(id)) continue
      if (activeModelIdRef.current === id) {
        activeModelIdRef.current = null
        editorRef.current?.setModel(null)
      }
      model.dispose()
      modelsRef.current.delete(id)
      viewStatesRef.current.delete(id)
    }
  }, [tabs])

  /* ----------------------- settings and accent → editor --------------------- */
  useEffect(() => {
    const editor = editorRef.current
    if (!editor) return
    editor.updateOptions({
      fontSize: settings.fontSize,
      fontFamily: settings.fontFamily,
      fontLigatures: settings.fontLigatures,
      wordWrap: settings.wordWrap ? 'on' : 'off',
      minimap: { enabled: settings.minimap, renderCharacters: false, maxColumn: 90, scale: 1 }
    })
    for (const model of modelsRef.current.values()) {
      model.updateOptions({ tabSize: settings.tabSize, insertSpaces: settings.insertSpaces })
    }
  }, [settings.fontSize, settings.fontFamily, settings.fontLigatures, settings.wordWrap, settings.minimap, settings.tabSize, settings.insertSpaces])

  useEffect(() => {
    defineLucidTheme(monaco, accent.a, accent.b)
    monaco.editor.setTheme(LUCID_THEME_ID)
  }, [accent.a, accent.b])

  const empty = tabs.length === 0
  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="absolute inset-0" data-testid="monaco-editor" style={{ opacity: empty ? 0 : 1, transition: 'opacity 160ms ease' }} />
    </div>
  )
}

const EMPTY_PROBLEMS: Problem[] = []
