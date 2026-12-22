# Text Origin Check

An offline, local-first desktop application for checking text on your own
device. It compares text against other documents you keep locally and
examines writing patterns with plain heuristics. No accounts, no cloud,
no network access at runtime.

- Package identifier: `com.textorigincheck`
- Status: core text heuristics, the Check screen (paste or import a
  .txt/.docx/.pdf file, score with highlighted fragments), and the
  local SQLite database with document storage and check history are
  implemented; plagiarism comparison comes in later phases. Release
  history is tracked in `CHANGELOG.md`.

## Layout

```
Cargo.toml                  workspace root
crates/core/                text-origin-check-core library
  src/types.rs              domain types (documents, reports, findings)
  src/preprocessing.rs      language detection, sentences, paragraphs, words
  src/shingles.rs           shingle extraction (stub)
  src/winnowing.rs          fingerprint selection (stub)
  src/similarity.rs         similarity scores (stub)
  src/heuristics.rs         writing-pattern features and scoring (Phase 1)
  src/bin/toc-eval.rs       console harness for labelled text corpora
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

## Text heuristics (Phase 1)

`text_origin_check_core::heuristics::analyze` scores a text from 0 to 100
and explains itself. It detects Russian vs English automatically, splits
the text into overlapping windows of roughly 180 words, and computes
about fourteen features in five capped groups: sentence rhythm, lexical
diversity and repetition, template phrases and connectors (built-in
Russian and English lists), paragraph structure, and punctuation habits.
Each finding carries the feature value, its contribution, and a
human-readable detail. Short texts report low confidence. The score is a
signal about machine-like writing style, not proof of authorship; the
group weights and thresholds are initial values meant to be calibrated
against a labelled corpus.

## Testing on a labelled corpus

Arrange plain-text files by label, for example:

```
corpus/
  human/        your own manually written works
  ai/           unedited generated works
  ai_edited/    generated works you edited yourself
```

The `corpus/` folder is git-ignored and stays on your machine. Run:

```
cargo run --release -p text-origin-check-core --bin toc-eval -- corpus --csv results.csv
```

The harness prints per-file scores and a per-label summary: how many
texts were flagged (medium/high) and how many scored high. Comparing
those numbers across labels is how the weights get calibrated.

## Next phases

Document storage in SQLite, file import (paste, .txt, .docx, .pdf),
shingling and fingerprint comparison against the local collection, the
full Check screen with fragment highlighting and an exportable report,
and calibration of the heuristic weights against a labelled corpus.
