# Agent state

## Current phase

- Text Origin Check, offline local-first desktop app (Rust + Tauri 2, Windows first).
- Package com.textorigincheck, current version 0.4.0 (0.3.0 was themes).
- Last feature commit: 85db232 (0.4.0 Check screen). Branch: arena/031772a6-text-origin-check.
- Phase 0 skeleton and Phase 1 heuristic engine are done. Check screen is implemented.
- Database, history and plagiarism comparison are not implemented yet.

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
- DB layer is a SQLite connection stub only (src-tauri/src/db.rs), no schema, no history yet.
- Shingles, winnowing and similarity in core are still stubs.
- User corpus for calibration: 30 own human works, 2 generated, 3 generated and edited.
  Corpus is not in the repo; corpus/ folder at repo root is git-ignored and stays local.
- Console harness toc-eval evaluates a labelled corpus (human/ai/ai_edited) and exports CSV.
- Agent sandbox has no Rust toolchain: cargo test/build cannot be verified here.
  UI build (tsc + Vite) and Tauri config validation were verified here.

## Open questions and next steps

- User to run cargo test and cargo tauri dev locally and report any errors.
- User to run toc-eval on the own corpus; then calibrate weights and thresholds.
- Next feature choice: local database with history and documents, or calibration first.
- After database: plagiarism comparison against local documents (shingles/winnowing).
- Decide EN localization of core finding details if EN interface needs it fully.

## Working rules for this project

- Read this file first in a new session; confirm the phase in a few lines, then wait.
- Start tasks with git log --oneline -5 and git status.
- Locate symbols with grep, open only nearby ranges, do not paste full files in replies.
- Do not add comments or docs about the assistant or session origin; keep UI strings via STRINGS/t().
- Do not change DB schema, heuristic logic or theme system unless the task says so.
- Update this file at the end of every task (small edit) and include it in the commit.
- Record user-visible changes in CHANGELOG.md and keep version numbers in sync.
