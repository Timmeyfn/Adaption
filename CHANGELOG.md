# Changelog

Every change this fork makes on top of Natro Macro goes here, newest first.
Each entry says **what** changed, **why**, and **which files** it touched.
Changes that come in from upstream Natro are listed as "Upstream sync" with the Natro version.

## [Unreleased]

### Phase 2, part 5: new menu layout, removable fields, search (2026-12-04)
- **Changed** the new menu's layout to work like Revolution's (our own code and graphics, nothing copied):
  - Tabs are **Gather, Collect, Planters, Status, Tools, Settings**, with a search button on the right.
  - Gather has an icon rail (Fields, Boosts, Gather Settings) with a round **+** to add a field. The other tabs have a
    list of pages on the left.
  - Pages are split into pill sub-pages (for example Bug Run: Settings, Mobs, Vicious Bee, Bosses, Snail & Chick),
    with ‹ › to step through them.
  - Every setting is its own card with a switch on the right, and some have a **?** with a short explanation.
  - Planters shows Automatic / Manual cards while planters are off. Settings has round hive slot buttons (6 to 1).
  - The bottom bar has two rows: Status and Field, then Start/Pause/Stop and a button for the advanced window.
- **Added** search (button or Ctrl+F): it finds any setting by name and jumps to its tab, page and pill.
- **Added** removing any gather field, including field 1. The fields after it move up and keep their own settings
  (through Natro's Copy/Paste gather settings). Removing the last field turns gathering off (`settings\adaption.ini`,
  `[Gather] Off`), and **+** turns it back on. While it's off, `nm_GoGather` skips gathering, including quest and
  planter gathering (`submacros/natro_macro.ahk`, one `; [fork]` block; `lib/ModernUI.ahk`: `GatherOff`,
  `SetGatherOff`, `RemoveField`, and the `removeField` / `gatherOn` messages).
- **Tests:** 49 checks pass on 32-bit and 64-bit, including removing fields 2 and 1, gathering off/on, and search.
  Rebuilt `Adaption.exe` starts with only the new menu and closes cleanly.

### Phase 2, part 4: Boost, Quests, Planters and Settings in the new menu, and a new look (2026-12-04)
- **Added** the last four tabs to the new menu, so everyday setup no longer needs the classic window:
  - **Boost:** field booster order and spacing, Boost Chaser, Auto Field Boost, hotbar slots 2-7 (when, how often,
    limit), Wind Shrine donations (add and clear), Sticker Stack and Sticker Printer.
  - **Quests:** quest gathering options and every quest giver with its live progress text.
  - **Planters:** Off / Manual / Automatic. Automatic shows nectar goals, harvest options and allowed planters and
    fields. Manual shows each slot's cycles as a table (planter, field, glitter, harvest) with the current cycle.
  - **Settings:** hive, character, reconnect (private server link is hidden until you click into it), input,
    updates, and an About section with the GPL notice, credit to Natro Macro, and a button for the advanced window.
- **Changed** the menu's look to a plain desktop style: square-ish checkboxes on the left instead of pill switches,
  small uppercase section titles with a rule, tighter rows, a status dot in the bottom bar, and the logo in the tab
  bar. The "Classic menu" link is gone from the tab bar; the advanced window is under Settings, About.
- **Changed** `lib/ModernUI.ahk`: handlers for every new control, Natro script variables the page needs
  (`ModernUI.Globals`: Wind Shrine items, Beesmas), Slider and text Edit support, and `visible` in the snapshot so
  the page hides what the classic window hides.
- **Tests:** `tests/ModernUI.test.ahk` now builds every Boost/Quests/Planters/Settings control with its real Natro
  type and checks a few in each tab. 45 checks pass on 32-bit and 64-bit. Rebuilt `Adaption.exe` starts with only the
  new menu and closes cleanly.
- **Still opens a classic dialog:** Auto Field Boost settings, boosted-field picker, hotkeys, reset field defaults,
  planter timers and some warnings.

### Phase 2, part 3: the new menu opens by default (2026-12-04)
- **Changed** startup: the menu you used last opens, and that's the new menu by default. The classic window stays
  hidden while the new menu is open, so only one window is on screen. **New Menu** (classic) and **Classic menu**
  (new) switch between them and remember the choice in `settings\adaption.ini` (`[Menu] UseNewMenu`).
- **Changed** closing the new menu while the classic window is hidden: it now closes the macro, like closing the
  classic window does. If the new menu can't start (no WebView2), the classic window shows instead.
  (`lib/ModernUI.ahk`: `Preferred`, `Startup`, `ShowNew`, `ShowClassic`; `submacros/natro_macro.ahk`: three `; [fork]` lines)
- Tested with `Adaption.exe`: only the new menu appears at startup, and closing it ends the macro and its helpers.
  The menu test still passes (33 checks).

### Phase 2.5, part 2: find Adaption in Windows search (2026-12-04)
- **Added** a Start menu shortcut: each launch of `Adaption.exe` makes sure `Adaption.lnk` in the user's Start menu
  Programs folder points at the exe (and fixes it if the exe was moved), so Adaption shows up in Windows search and
  the Start menu (`build/launcher.ahk`). Checked with `Get-StartApps`.

### Phase 2.5, part 1: Adaption.exe and the new logo (2026-12-04)
- **Added** `build/build.ps1`, `build/BuildTool.cs` and `build/launcher.ahk`. They build `dist\Adaption.exe`, one file
  holding the whole macro: the bundled interpreter with the launcher embedded, every macro file packed inside, Adaption's
  icons and Adaption's version info. No downloads or extra tools are needed. `dist/` is git-ignored.
- **Added** the Adaption logo: `nm_image_assets/adaption.ico` and `adaption.png`, plus `ui/logo.png` in the new menu's
  tab bar.
- **Changed** the tray and window icon from `auryn.ico` to `adaption.ico` (`submacros/natro_macro.ahk`).
- **Changed** the Heartbeat restart command to pass `/script`, so it also works when the interpreter is
  `Adaption.exe` (`submacros/Heartbeat.ahk`).
- **Changed** the Update button to open the release page when running from `Adaption.exe`, because the zip updater
  doesn't fit the exe (`submacros/natro_macro.ahk`).
- **Added** a Revolution feature comparison and Phase 5 (presets, accounts, planter timeline, Vicious Bee hopping,
  Robo Bear Challenge alts) to the roadmap.
- Tested: the exe unpacks to `%LOCALAPPDATA%\Adaption`, starts the macro, Heartbeat and Status all as `Adaption.exe`,
  starts in about 0.1 s when nothing changed, re-unpacks a new build while keeping settings, and opens the New Menu.
  All edited scripts pass `/validate`, and the menu test still passes (33 checks). Not yet tested in-game.

### Phase 2, part 2: Collect/Kill tabs and a cleaner layout (2026-12-04)
- **Changed** the new menu to a compact light layout (dark mode follows Windows): top tabs with icons, a left icon
  rail that jumps between the sections of the current tab, and a round **+** that adds the next free gather field.
  Gather fields are one-line rows (`time · pack% · size`, field name, edit and remove buttons) with an editor that
  folds open. The bottom bar shows Status, the current field and Start/Pause/Stop with the user's real hotkeys.
  The window opens at 660×470. (`ui/index.html`, `ui/style.css`, `ui/app.js`, `lib/ModernUI.ahk`)
- **Added** the **Collect** tab (Wealth Clock, Mondo, Ant Pass, Honeystorm, Memory Match, dispensers, Beesmas,
  Blender status) and the **Kill** tab (bug runs with kill/loot per mob, stingers and their fields, King Beetle,
  Tunnel Bear, Coconut Crab, Stump Snail, Commando Chick). Every option goes through the same Natro handler as
  the classic menu (`nm_saveConfig`, `nm_MondoAction`, `lowBees`, `nm_saveAmulet`, `nm_SnailTime`, ...).
- **Changed** `lib/ModernUI.ahk` into a generic bridge: the allow-list (`Handlers()`) covers Gather, Collect and Kill,
  `Displays()` lists read-only labels and which control locks them, and the state message now carries a `controls`
  map plus the hotkeys instead of a Gather-only `fields` list. Page messages are handled on a timer, outside the
  WebView2 callback, because some Natro handlers open a MsgBox.
- **Changed** the page code to small declarative widgets (switch, cycle, stepper, number, select, button), so moving
  a tab is mostly a list of options.
- **Changed** `tests/ModernUI.test.ahk` to build its stand-in GUI from `ModernUI.Handlers()` and to cover Collect and
  Kill: 33 checks, all passing on 32-bit and 64-bit AHK. `natro_macro.ahk` passes `/validate`.
- **Added** Phase 2.5 to the roadmap: one clean `.exe`.
- Not yet tested with the real macro running in-game.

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
