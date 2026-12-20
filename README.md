# Text Origin Check

An offline, local-first desktop application for checking text on your own
device. It compares text against other documents you keep locally and
examines writing patterns with plain heuristics. No accounts, no cloud,
no network access at runtime.

- Package identifier: `com.textorigincheck`
- Status: Phase 0 — project skeleton only. No checking features yet.

## Layout

```
Cargo.toml                  workspace root
crates/core/                text-origin-check-core library
  src/types.rs              domain types (documents, reports, findings)
  src/preprocessing.rs      text normalization and tokenization (stubs)
  src/shingles.rs           shingle extraction (stub)
  src/winnowing.rs          fingerprint selection (stub)
  src/similarity.rs         similarity scores (stub)
  src/heuristics.rs         writing-pattern heuristics (stub)
src-tauri/                  Tauri 2 backend
  src/lib.rs                app builder, state wiring
  src/commands.rs           Tauri commands
  src/state.rs              application state
  src/db.rs                 SQLite connection stub (bundled rusqlite)
  tauri.conf.json           window and bundle configuration
  capabilities/             window permissions (core only)
ui/                         frontend (TypeScript + CSS, built with Vite)
  index.html
  src/main.ts
  src/style.css
```

The backend is intentionally permission-minimal: the default capability
grants only core window permissions. There are no filesystem, shell, or
HTTP permissions, and the content security policy allows same-origin
content only.

## Prerequisites

- Rust (stable, via rustup) and the Tauri CLI:

  ```
  cargo install tauri-cli --version "^2.0"
  ```

- Node.js 18+ and npm
- On Windows: Microsoft C++ Build Tools and WebView2 (bundled with
  Windows 11; install the Evergreen runtime on older systems)

## Run

Install the frontend dependencies once:

```
npm --prefix ui install
```

Then either use Cargo directly:

```
cargo check
cargo tauri dev
```

or build the frontend on its own:

```
npm --prefix ui run build
```

Windows is the first target platform; macOS and Linux builds follow from
the same codebase.

## Next phases

Feature work comes after this skeleton: document storage in SQLite,
preprocessing, shingling and fingerprint comparison against the local
collection, and heuristic writing-pattern signals. Nothing in Phase 0
implements those yet.
