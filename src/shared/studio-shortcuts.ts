/**
 * Roblox Studio workflow reference. Kept to long-standing default bindings; Studio lets
 * every shortcut be rebound (File → Advanced → Customize Shortcuts), so the UI labels
 * these as defaults.
 */

export interface StudioShortcut {
  id: string
  category: 'Playtesting' | 'Editing' | 'Script editor' | 'View' | 'Explorer & Properties'
  keys: string
  action: string
  note?: string
}

export const STUDIO_SHORTCUTS: StudioShortcut[] = [
  { id: 'play', category: 'Playtesting', keys: 'F5', action: 'Start a playtest', note: 'Play Solo; use the client/server toggle to test multiplayer' },
  { id: 'run', category: 'Playtesting', keys: 'F8', action: 'Run the simulation without a character' },
  { id: 'stop', category: 'Playtesting', keys: 'Shift+F5', action: 'Stop the active playtest or simulation' },
  { id: 'save', category: 'Editing', keys: 'Ctrl+S', action: 'Save the place' },
  { id: 'undo', category: 'Editing', keys: 'Ctrl+Z', action: 'Undo the last change' },
  { id: 'redo', category: 'Editing', keys: 'Ctrl+Y', action: 'Redo the last undone change' },
  { id: 'duplicate', category: 'Editing', keys: 'Ctrl+D', action: 'Duplicate the selected object(s)' },
  { id: 'group', category: 'Editing', keys: 'Ctrl+G', action: 'Group the selection into a Model' },
  { id: 'ungroup', category: 'Editing', keys: 'Ctrl+U', action: 'Ungroup the selected Model' },
  { id: 'delete', category: 'Editing', keys: 'Delete', action: 'Delete the selected object(s)' },
  { id: 'find', category: 'Script editor', keys: 'Ctrl+F', action: 'Find in the current script' },
  { id: 'replace', category: 'Script editor', keys: 'Ctrl+H', action: 'Find and replace in the current script' },
  { id: 'goto-line', category: 'Script editor', keys: 'Ctrl+G', action: 'Go to line' },
  { id: 'comment', category: 'Script editor', keys: 'Ctrl+/', action: 'Toggle line comment' },
  { id: 'indent', category: 'Script editor', keys: 'Tab / Shift+Tab', action: 'Indent or unindent selected lines' },
  { id: 'autocomplete', category: 'Script editor', keys: 'Ctrl+Space', action: 'Trigger autocomplete' },
  { id: 'rename', category: 'Explorer & Properties', keys: 'F2', action: 'Rename the selected object' },
  { id: 'explorer-focus', category: 'Explorer & Properties', keys: 'Ctrl+Shift+E', action: 'Focus the Explorer window' },
  { id: 'properties-focus', category: 'Explorer & Properties', keys: 'Ctrl+Shift+P', action: 'Focus the Properties window' },
  { id: 'output-focus', category: 'View', keys: 'Ctrl+Shift+O', action: 'Focus the Output window' }
]

export const STUDIO_WORKFLOW_TIPS: Array<{ title: string; body: string }> = [
  {
    title: 'Keep logic in ModuleScripts',
    body: 'Put reusable code in ModuleScripts under ReplicatedStorage (shared), ServerScriptService (server) or StarterPlayerScripts (client), and keep Script/LocalScript as thin entry points. Test modules with luau-analyze before pasting into Studio.'
  },
  {
    title: 'Validate every remote call',
    body: 'RemoteEvent handlers receive arbitrary client data. Check argument types and ranges, apply a per-player cooldown and only then touch game state.'
  },
  {
    title: 'Name the script the way Studio will',
    body: 'Lucid titles are used when exporting files. For a Script inside ServerScriptService, "ServerScriptService.PlayerLifecycle" as a folder-relative file name keeps exports easy to match back to the Explorer tree.'
  },
  {
    title: 'Test locally first',
    body: 'Use Console → Run to execute pure-Luau logic (algorithms, data transforms, string handling) in a real Luau runtime. Roblox APIs such as game, workspace and task are not available in the local runner — check those in Studio.'
  },
  {
    title: 'Format before pasting back',
    body: 'Run Format (Ctrl+Shift+F in Lucid) to normalise indentation with StyLua so pasted scripts keep Studio\'s style consistent.'
  }
]
