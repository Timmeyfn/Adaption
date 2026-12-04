# Changelog

Every change this fork makes on top of Natro Macro goes here, newest first.
Each entry says **what** changed, **why**, and **which files** it touched.
Changes that come in from upstream Natro are listed as "Upstream sync" with the Natro version.

## [Unreleased]

### Phase 0: Repo setup (2026-12-04)
- **Added** `FORK_NOTICE.md`, which says this is a modified version of Natro Macro (GPL-3.0 §5a) and credits the Natro Team.
- **Added** `docs/ARCHITECTURE.md`, a map of how the macro works (processes, IPC messages, main loop, settings,
  paths/patterns/walk, image search, libraries).
- **Added** `docs/ROADMAP.md` with the planned phases (make the fork its own, modern menu, AI detection, smarter pathing).
- **Added** `CHANGELOG.md` (this file) and `CLAUDE.md` (working rules for AI-assisted development).
- **Changed** `README.md`: added a fork notice at the top. Natro's original README is kept below it.
- No macro code changed. Behavior is identical to Natro Macro v1.1.2.

## Base
- Forked from [NatroTeam/NatroMacro](https://github.com/NatroTeam/NatroMacro) at **v1.1.2**
  (commit `094f9c7`, "Add permissions to workflows"), with full history.
