# Lucid Studio — Roblox Dev Companion

A local-first desktop application for writing, organising and checking Luau scripts for Roblox development. Dark, minimalist editor UI (inspired by Potassium / Serotonin / Matcha), a real Monaco editor, a SQLite-backed script library, and genuine Luau tooling bundled with the app.

Lucid Studio is a **development tool**. It does not inject into Roblox, modify client memory, bypass anti-cheat (Hyperion included), or execute code in third-party experiences. "Run" executes plain Luau locally in the bundled `luau` interpreter, which has no Roblox API.

## Features

### Workspace
- Multi-tab Monaco editor with Luau syntax highlighting, line numbers, find & replace (Monaco's built-in widget), bracket matching, and a code minimap (toggleable).
- Format with **StyLua** (whole file, respects tab size / indent settings, or format-on-save).
- Analyze with **luau-analyze** + **selene** (Roblox standard library); findings appear as editor squiggles, in the Problems panel, and in the status bar. Click a finding to jump to it.
- Run the active script in the local **Luau** runtime (F8); output, errors with line numbers, and timeouts are reported in the output panel. Infinite loops are killed after the configured timeout.
- Autosave (optional) with configurable delay, crash-safe flush before close / on window blur, manual save with Ctrl+S, Save All with Ctrl+Shift+S.
- Session restore: reopens the tabs you had open, with cursor position.

### Script Library
- Folders (nested), favourites, tags, descriptions.
- Search across titles, descriptions, tags and content; sort by updated / created / title / last opened.
- Import `.lua` / `.luau` files from disk (validated, size-limited, binary files rejected with a reason), export a single script, export/import the whole library as a JSON file (imports merge without overwriting existing IDs).
- Duplicate and delete with confirmation.

### Development Console
- Persistent log of app events, tool runs, import/export results and errors (SQLite `runs` table, last 200 runs).
- Level filters, run history with duration and problem counts, clear history.

### Utilities
- Luau code snippets (copy, or insert at the cursor).
- Script templates that create a new library entry (module skeleton, server script, local UI, RemoteEvent handler/client, DataStore service, heartbeat loop, tween helper).
- Bundled Roblox API reference and Roblox Studio shortcut cheatsheet, searchable.

### Settings
- Themes (Midnight, Serotonin, Matcha, Potassium, Obsidian), accent colours, editor font family and size, tab size, autosave, diagnostics-on-open, default start view, update feed URL, data folder shortcut, library export/import, reset to defaults.
- Settings, session, scripts, folders and run history are stored in a SQLite database in the OS user-data folder (`%APPDATA%\Lucid Studio` on Windows); override with the `LUCID_USER_DATA` environment variable.
- Update check: point it at a JSON feed (`{ "version": "1.2.0", "url": "https://…", "notes": "…" }`); Lucid compares versions and opens the download page in your browser. There is no silent self-update.

## Tech stack

| Layer | Choice |
| --- | --- |
| Shell | Electron 45 (context-isolated preload, no node integration in the renderer) |
| UI | React 19, TypeScript 7, Tailwind CSS 4, zustand, lucide-react |
| Editor | Monaco Editor 0.58 with a custom Luau tokenizer/theme |
| Persistence | SQLite via Node's built-in `node:sqlite` (runs inside Electron's Node) |
| Luau tooling | Vendored native binaries in `resources/bin`: StyLua 2.7.0, luau / luau-analyze 0.750, selene 0.33.0 |
| Build | electron-vite 6, electron-builder 26 |
| Tests | Vitest 5 (unit, run under Electron's Node) and Playwright (E2E against the built app) |

**Why Electron and not Tauri?** The machine this was built on has no Rust toolchain, no MSVC and no admin rights, so a Tauri/Rust build was not possible there. Electron + `node:sqlite` needs no native module compilation.

## Getting started

Requirements: Windows 10/11 x64, Node.js 20+ with npm.

```bash
npm install            # if npm's arborist crashes with "Cannot read properties of null (reading 'edgesOut')", retry with: npm install --legacy-peer-deps
npm run dev            # dev server with hot reload (electron-vite)
npm run build          # production build into out/
npx electron .         # run the production build (or: npm start)
```

## Verify

```bash
npm run typecheck      # tsc for main/preload (tsconfig.node.json) and renderer (tsconfig.web.json)
npm run test:unit      # 86 tests, 6 files — runs Vitest through Electron's Node (ELECTRON_RUN_AS_NODE=1) because node:sqlite needs Node >= 22.5
npm run test:e2e       # Playwright: launches the built app (run `npm run build` first)
```

`scripts/run-unit.mjs` spawns the Electron binary as Node so the main-process modules (which import `node:sqlite`) can be tested without a native addon. Plain Node 20 on PATH will not run these tests directly.

## Packaging

```bash
npm run build && npx electron-builder --win --x64
```

Packaging config is expected under the `build` key of `package.json`; the installer has **not** been built or verified yet (see Known limitations). When packaging, `resources/bin` must be shipped with the app and located via `process.resourcesPath` (the main process already honours the `LUCID_BIN_DIR` override).

## Project structure

```
src/
  shared/      types, IPC channel names, defaults/themes, problem parsers, settings schema,
               templates, snippets, API reference data, Studio shortcuts, preload API types
  main/        db.ts (schema + migrations + nested transactions), repo.ts (CRUD, search, export/import),
               tooling.ts (stylua/luau-analyze/selene/luau runners + parsers), files.ts (atomic writes,
               import/export parsing), updater.ts, ipc.ts, index.ts (window, menu, flush-before-close)
  preload/     contextBridge API exposed as window.lucid
  renderer/    React app: store.ts (zustand), App.tsx, components/ (Editor, TitleBar, Sidebar, StatusBar,
               CommandPalette, ModalHost, ToastHost, ui), views/ (Workspace, Library, Console, Utilities, Settings)
resources/bin/ native Luau tooling (see versions.json)
tests/unit/    Vitest suites (problem parsers, settings schema, updater, repo, tooling/templates/snippets, files)
tests/e2e/     Playwright smoke test + screenshots
scripts/       run-unit.mjs
docs/          PLAN.md
```

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| New script | Ctrl+N |
| Save / Save all | Ctrl+S / Ctrl+Shift+S |
| Close tab | Ctrl+W |
| Format with StyLua | Ctrl+Alt+F |
| Analyze | F6 |
| Run in local Luau | F8 |
| Toggle output panel | Ctrl+J |
| Quick open scripts | Ctrl+P |
| Command palette | Ctrl+Shift+P |
| Go to Workspace / Library / Console / Utilities / Settings | Ctrl+1 … Ctrl+5 |
| Find / replace in editor | Ctrl+F / Ctrl+H (Monaco) |

## Notes on analysis accuracy

The standalone `luau-analyze` binary ships Luau's built-in types only and has no Roblox type definitions, so it reports every Roblox global (`game`, `Instance`, `Enum`, `TweenInfo`, `task`, …) as an unknown. Lucid drops those "Unknown global/type" findings from luau-analyze and relies on **selene** (configured with `std = "roblox"`) for Roblox standard-library checks. When both tools report the same position, one finding is kept: errors win over warnings, and luau-analyze wins ties, so results do not depend on process timing.

## Known limitations

- The Windows installer (electron-builder) is not built or verified yet; run the app from source with `npx electron .` after `npm run build`.
- No auto-update: the update check compares versions against a JSON feed and opens the download URL; installing is manual.
- Local "Run" is plain Luau — `game:GetService`, `Instance`, `task`, `warn` etc. do not exist there. It is useful for pure-Luau modules, math, string/table logic and algorithm checks only.
- Analyze and format operate on the whole file with default StyLua/selene settings (indent width/type follow the editor settings); there is no `.stylua.toml` / `selene.toml` per-project discovery yet.
- Single window, single user, local data only. No cloud sync or collaboration.
- Library import/export covers scripts, folders, tags, descriptions and favourites; run history and settings are not exported.
- Tested on Windows 11 x64 only.

## Third-party components

Native tools bundled under `resources/bin` keep their upstream licences:
- StyLua v2.7.0 — https://github.com/JohnnyMorganz/StyLua (MPL-2.0)
- Luau (luau, luau-analyze) 0.750 — https://github.com/luau-lang/luau (MIT)
- selene 0.33.0 — https://github.com/Kampfkarren/selene (MPL-2.0)

## License

MIT (application code). See the upstream projects above for the bundled binaries.
