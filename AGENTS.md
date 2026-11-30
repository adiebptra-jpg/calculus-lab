# Calculus Lab: rules for AI coding assistants

Read `docs/ARCHITECTURE.md` before changing code. The short version:

## Layers (arrows only point down)
`src/ui` → `src/app` → `src/core`; `src/storage` is shared; `electron/` owns windows and files.
- `src/core`: maths only. No DOM, Electron, files, network, or `require`.
- `src/app`: pure controllers, i18n, geometry. No DOM or Electron.
- `src/ui`: views only. Never `innerHTML`/`outerHTML`/`insertAdjacentHTML`; use `el()`/`fill()` from `src/ui/context.js`.
- `electron/`: the only place that reads or writes files. Every IPC argument is checked again in `electron/main.js`.
`tests/architecture.test.mjs` enforces these rules.

## When you change…
- **a result in `src/core`**: bump `ENGINE_VERSION` in `src/core/version.js` and add a line to its history.
- **the project file shape**: bump `FORMAT_VERSION` in `src/storage/schema.js`, add a migration step in `migrate()`, update `docs/PROJECT-FORMAT.md`, add a case to `tests/storage/migration.test.mjs`.
- **any text the user reads**: add the key to both `id` and `en` in `src/app/i18n/messages.js`. Engine messages (English, in `src/core`) also need a rule in `src/app/i18n/core-messages.js`.
- **a UI workspace**: each `src/ui/views/*.js` exports `fillInputs, calculate, rerender, check, relabel, wire, show`.

## Before you finish
- `npm test` must pass (Windows PowerShell: `npm.cmd test`).
- `npm audit --audit-level=high` must be clean.
- Never weaken: `contextIsolation`, `sandbox`, `nodeIntegration: false`, the CSP in `src/ui/index.html`, or the id/size checks in `electron/storage/file-store.js`.
- Commit messages and docs are in Bahasa Indonesia; code and comments in English.
