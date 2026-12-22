# Agent state

## Current phase

- Text Origin Check, offline local-first desktop app (Rust + Tauri 2, Windows first).
- Package com.textorigincheck, current version 0.6.1 (0.6.0 report/settings, 0.5.0 database).
- Last feature commit: 8b578a1 (0.5.0 database); exe build workflow after (5412357..42cb93a,
  run 51102876705 green). Branch: arena/031772a6-text-origin-check.
- Phase 0 skeleton, Phase 1 heuristic engine and Check screen are done.
- Local database and history are implemented. Plagiarism comparison is not implemented yet.

## Known facts

- Core heuristics in crates/core/src/heuristics.rs: RU/EN auto-detection, overlapping
  windows, 14 features in 5 capped groups, score 0-100, explainable findings.
- Heuristic thresholds and weights are initial values, not calibrated yet.
- Check screen: paste text or import .txt/.docx/.pdf, backend command analyze_text,
  score, findings, flagged windows highlighted in the text preview.
- File import parsers for docx/pdf are built-in TypeScript, best-effort for complex PDFs.
- UI languages RU/EN via STRINGS and t() in ui/src/main.ts, choice stored in localStorage.
- Finding detail texts from core are in Russian only, even in EN interface.
- Themes: light warm and dark, clean gradients without patterns, balanced density.
- SQLite schema v1 in src-tauri/src/db.rs: documents and checks tables, FK set-null on
  document delete. Every analysis auto-saves a check record with full report JSON and text.
- Database screen: add from file, save checked text, open, delete, send to Check.
- History screen: list with scores, detail view with findings and fragment highlights, delete.
- Report redesigned (0.6.0): donut with score out of 100, one-line verdict, group bars
  (5 capped groups), findings table, per-window bars. Shared renderReportInto for Check/History.
- Navigation is a single scrollable page (0.6.1): sections stacked, sidebar buttons
  smooth-scroll via scrollIntoView, IntersectionObserver spy highlights the active button.
- Settings screen is real: theme/lang synced with sidebar, autosave, fragment highlight,
  analysis window size (120/180/260/360 via analyze_with_window), risk thresholds (levelOf
  uses settings, defaults 38/62). Persisted in localStorage text-origin-check-settings.
- Shingles, winnowing and similarity in core are still stubs.
- User corpus for calibration: 30 own human works, 2 generated, 3 generated and edited.
  Corpus is not in the repo; corpus/ folder at repo root is git-ignored and stays local.
- Console harness toc-eval evaluates a labelled corpus (human/ai/ai_edited) and exports CSV.
- Calibration point: school project-passport text (RU, 927 words, markdown tables) scored
  25.5 low via Python mirror; top flags: few short sentences, list/table lines, repeated starts.
- Agent sandbox has no Rust toolchain; Rust is verified via GitHub Actions
  windows-latest build (.github/workflows/build-windows.yml). Two core compile
  errors (float min ambiguity, slice compare) were found and fixed by that build.
  UI build (tsc + Vite) verified here.

## Open questions and next steps

- User to download the exe artifact from the latest green Actions run and test locally.
- User to run toc-eval on the own corpus; then calibrate weights and thresholds.
- Next feature: plagiarism comparison against local documents (shingles/winnowing in core).
- Calibration on the user corpus is still pending and can run in parallel with the above.
- Decide EN localization of core finding details if EN interface needs it fully.

## Working rules for this project

- Read this file first in a new session; confirm the phase in a few lines, then wait.
- Start tasks with git log --oneline -5 and git status.
- Locate symbols with grep, open only nearby ranges, do not paste full files in replies.
- Do not add comments or docs about the assistant or session origin; keep UI strings via STRINGS/t().
- Do not change DB schema, heuristic logic or theme system unless the task says so.
- Update this file at the end of every task (small edit) and include it in the commit.
- Record user-visible changes in CHANGELOG.md and keep version numbers in sync.
