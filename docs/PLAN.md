# Lucid Studio — implementation plan

Working title: **Lucid Studio** (package `lucid-studio`), the Hermes Roblox Development Companion.
Scope: local desktop tooling for Roblox *development* — Luau editing, script library, local
analysis/console, offline references, settings. **No** injection, memory access, anti-cheat or
client modification of any kind, and none is being built.

## Stack decision (deviation from the brief, with reason)

The brief proposed Tauri + Rust. This machine has no Rust toolchain, no MSVC build tools, no C
compiler and the account has no administrator rights, so `cargo`/`tauri build` cannot produce a
binary here and installing the MSVC linker is not possible without elevation.

Chosen stack, which keeps the same architecture split (privileged core + web UI, typed IPC bridge,
local SQLite) and is fully buildable on this box:

| Layer            | Brief              | Built with                                   |
| ---------------- | ------------------ | -------------------------------------------- |
| Desktop shell    | Tauri + Rust       | Electron 45 (main process = privileged core) |
| UI               | React + TS         | React 19 + TypeScript + Vite                 |
| Styling          | Tailwind           | Tailwind CSS 4 + CSS-variable theme tokens   |
| Editor           | Monaco             | monaco-editor with a custom Luau grammar     |
| Persistence      | SQLite             | SQLite through Node's built-in `node:sqlite` |
| Luau tooling     | (Rust backend)     | vendored native binaries: StyLua, luau, luau-analyze, selene |

Vendored binaries (all pinned, all local, run as child processes with stdin/file input and a
timeout):
- `stylua.exe` 2.7.0 — code formatting
- `luau.exe` 0.750 — local script execution (standalone Luau runtime, no Roblox API)
- `luau-analyze.exe` 0.750 — Luau type checking / lint (`--formatter=gnu`)
- `selene.exe` 0.33.0 — static analysis with the Roblox standard library (`std = "roblox"`)

No native npm modules are compiled: `node:sqlite` avoids `better-sqlite3`/`electron-rebuild`.

## Architecture

```
renderer (sandboxed, contextIsolation)      preload              main
React views  ── window.lucid.* (typed) ──►  contextBridge  ──►  ipcMain handlers
                                                            ├─ repository (node:sqlite, WAL)
                                                            ├─ tooling    (child_process)
                                                            ├─ dialogs/export (atomic writes)
                                                            └─ updater    (feed fetch)
```

- Renderer never touches Node or the filesystem; only the typed `window.lucid` bridge.
- Shared contracts live in `src/shared/` (types, channels, defaults, seeds, templates, docs).
- Main is split into `db.ts` (connection/migrations), `repo.ts` (pure data access, unit-testable),
  `tooling.ts` (format/analyze/run), `files.ts` (import/export), `updater.ts`, `ipc.ts`, `index.ts`.
- Renderer state is a small zustand store (`workspaceStore`) + per-view components; Monaco wrapped
  in `components/Editor.tsx` with a custom Luau tokenizer, themes and a diagnostics hook.

## Data model (SQLite)

- `folders(id, name, parent_id, sort_order, created_at, updated_at)`
- `scripts(id, title, folder_id, language, content, description, tags, favorite, created_at,
  updated_at, opened_at)`
- `settings(key, value)`  — JSON blobs, defaults applied on read
- `runs(id, script_id, script_title, mode, status, started_at, duration_ms, output, problems)`
- `meta(key, value)` — schema version

## Phases

1. Research & architecture — done (above), plus `docs/DECISIONS.md`.
2. UI implementation — shell (custom title bar + icon rail), all six views, theme tokens.
3. Core functionality — Monaco Luau editing, tabs/autosave/session, library CRUD + import/export,
   console with real tool output, utilities, settings persistence.
4. QA — `npm run typecheck`, unit tests, Playwright-Electron E2E, real runs, fix defects.
5. Production build — electron-builder NSIS/portable, README, feature/limitation lists.
