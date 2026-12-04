# Changelog

Every change this fork makes on top of Natro Macro goes here, newest first.
Each entry says **what** changed, **why**, and **which files** it touched.
Changes that come in from upstream Natro are listed as "Upstream sync" with the Natro version.

## [Unreleased]

### Phase 2, part 1: new menu with the Gather tab (2026-12-04)
- **Added** a new HTML/CSS menu in a Microsoft Edge WebView2 window, opened with the **New Menu** button on the
  classic window's bottom bar. It has a dark sidebar layout, a live status bar with Start/Pause/Stop, and the **Gather**
  tab as three field cards (field, pattern shape/size/reps, shift-lock/invert/drift, camera rotation, gather-until
  minutes/pack%/return, sprinkler start/distance). The other tabs show a placeholder that opens the classic menu.
  (`ui/index.html`, `ui/style.css`, `ui/app.js`)
- **Added** `lib/ModernUI.ahk`, the window and the JSON bridge. Changes are written into the classic GUI's controls and
  saved by Natro's own handlers, so the classic GUI stays the source of truth and both menus stay in sync (state is
  pushed to the page every second when it changes). Only allow-listed Gather controls can be changed, and only while
  the classic GUI has them enabled.
- **Added** the third-party WebView2 wrapper `lib/WebView2/WebView2.ahk`, `lib/ComVar.ahk` and `lib/Promise.ahk`
  (thqby/ahk2_lib @ `06aed7a`, MIT) and Microsoft's signed `WebView2Loader.dll` (32-bit and 64-bit, SDK 1.0.3595.46).
  Sources are listed in `lib/WebView2/README.md`.
- **Changed** `submacros/natro_macro.ahk`: include `ModernUI.ahk` and add the `ModernUIButton` (`New Menu`) at x215 y260.
  Both edits are marked `; [fork]`.
- **Added** `tests/ModernUI.test.ahk`, an end-to-end test of the menu against a stand-in GUI (17 checks, all passing
  on 32-bit and 64-bit AHK), and git-ignored its output (`tests/.webview2/`, `tests/*.log`).
- Not yet tested with the real macro running in-game.

### Phase 1, part 2: name it Adaption (2026-12-04)
- **Changed** `ForkName` to `"Adaption"` (`lib/ForkInfo.ahk`).
- **Changed** the main window title, the "Loading %" title and the update dialog to use `ForkName`
  (`submacros/natro_macro.ahk`).
- **Changed** the Discord icon in the bottom bar to hidden, because it opened Natro's server and Adaption has none yet
  (`submacros/natro_macro.ahk`).
- **Removed** the Natro Discord invite from the Discord "Debug Log" message (`submacros/Status.ahk`).
- **Changed** the issue templates, README banner, `FORK_NOTICE.md` and `CLAUDE.md` to use the name Adaption.
- Checked that no script finds the main window by its title (they use `natro_macro ahk_class AutoHotkey`), so the
  rename doesn't break the helper scripts. `natro_macro.ahk` and `Status.ahk` pass `/validate`. Not yet tested in-game.

### Phase 1, part 1: point the macro at this fork (2026-12-04)
- **Added** `lib/ForkInfo.ahk` with `ForkName` (placeholder) and `ForkRepo`, so the fork's identity lives in one place.
  It's included from `submacros/natro_macro.ahk`.
- **Changed** auto-update to check **this fork's** GitHub releases instead of Natro's, so Update can no longer replace
  the fork with plain Natro. The path-diff requests in `nm_UpdateButton()` also use the fork's tags (`submacros/natro_macro.ahk`).
- **Fixed** `nm_AutoUpdateHandler()` erroring when the repo has no releases, or no release with a download.
  It now does nothing in that case (`submacros/natro_macro.ahk`).
- **Changed** the GitHub link buttons and the Report Bug / Make Suggestion buttons to open this fork's repo and issues
  (`submacros/natro_macro.ahk`).
- **Added** "Timmeyfn (fork)" to the Development list on the Credits tab, after Natro's developers, linking to this repo
  (`submacros/natro_macro.ahk`).
- **Removed** `.github/workflows/discord-release.yml` and `discord-star.yml`, which posted to Natro's Discord.
- **Changed** the issue templates to search this fork's issues and drop the "ask in Natro's Discord" step. Blank
  issues are now allowed (`.github/ISSUE_TEMPLATE/*`).
- Every edit in `natro_macro.ahk` is marked `; [fork]`. Checked with `AutoHotkey64.exe /validate` (passes).
  Not yet tested in-game.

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
