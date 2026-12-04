# Roadmap

The goal is to grow this Natro Macro fork into a macro with Revolution-style features: a modern menu, AI detection
and smarter pathing. Everything is written from scratch. No code, models or assets from Revolution Macro are used,
because it's closed-source and unlicensed.

Status: ⬜ not started · 🟨 in progress · ✅ done

## Phase 0: Repo setup ✅
- Fork Natro Macro v1.1.2 with its full git history (`upstream` = NatroTeam/NatroMacro)
- Add the architecture doc, this roadmap, the changelog, `CLAUDE.md` and the fork notice

## Phase 1: Make the fork its own ✅
- [x] Name it **Adaption**: window title, update dialog, issue templates, README and fork notice
- [x] Rename the GitHub repo to `Timmeyfn/Adaption` and update `ForkRepo` in `lib/ForkInfo.ahk` (old links redirect)
- [x] Repoint auto-update to this fork's releases, and stop quietly when there are none (`lib/ForkInfo.ahk`)
- [x] Point the GitHub, Report Bug and Make Suggestion buttons at this fork
- [x] Remove `.github/workflows/discord-*.yml`, and point the issue templates at this fork
- [x] Add the fork maintainer to the Credits tab, keeping Natro's credits
- [x] Hide the Natro Discord icon and remove the invite from the debug-log message (bring it back once there's an Adaption Discord)

## Phase 2: Modern menu 🟨
- [x] WebView2-hosted HTML/CSS menu next to the classic GUI (`lib/ModernUI.ahk`, `ui/`), opened with the **New Menu** button
- [x] Two-way bridge: page → AHK (settings, cycle buttons, Start/Pause/Stop) and AHK → page (status, current field, every Gather control)
- [x] **Gather** tab moved, with the classic GUI kept as the single source of truth (changes go through Natro's own handlers)
- [x] End-to-end test (`tests/ModernUI.test.ahk`): 49 checks, passing on 32-bit and 64-bit AHK
- [x] Cleaner layout: compact light window (dark follows Windows), top tabs with icons, a left icon rail per tab with a
      round **+** to add a field, one-line field rows with an editor that folds open, and a bottom bar with Status,
      Field and Start/Pause/Stop showing the user's hotkeys. Adaption's own look, not a copy of Revolution's
- [ ] Test it in-game with the real macro running (locking while running, field defaults when changing fields)
- [x] Move **Collect** and **Kill** (collectibles, dispensers, Beesmas, Blender display, bug runs, stingers, bosses)
- [x] Move **Boost**
- [x] Move **Quests**
- [x] Move **Planters** (manual and automatic)
- [x] Move **Settings** (Misc: hotkeys only so far)
- [x] Layout like Revolution's: top tabs, page list, pill sub-pages, one card per setting, search
- [x] Remove any gather field (removing the last one turns gathering off)
- [ ] Replace the classic dialogs the new menu still opens (Auto Field Boost, hotkeys, planter timers)
- [ ] Move the Status tab (live stats and graphs)
- [x] Open the new menu on startup by default (the menu used last opens), with only one menu on screen at a time
- [ ] Remove the old AHK GUI once every tab has been moved

## Phase 2.5: One clean .exe 🟨
Ship Adaption as a single `Adaption.exe` with its own name, icon and version info (see ARCHITECTURE.md, "Single exe").
- [x] `build/build.ps1` builds `dist\Adaption.exe` with no downloads: the bundled interpreter, the launcher, every
      macro file, Adaption's icons (normal, paused and suspended) and version info
- [x] The launcher unpacks to `%LOCALAPPDATA%\Adaption` only when the build changed, and never touches `settings\`
- [x] The macro and every helper script run as `Adaption.exe` (no `AutoHotkey*.exe` process); the Heartbeat restart
      uses `/script`
- [x] Tested: first run unpacks and starts the macro, Heartbeat and Status; second run starts in ~0.1 s; a new build
      re-unpacks and keeps settings; the New Menu works from the exe
- [x] Update button opens the release page when running from the exe
- [x] Start menu shortcut, so Adaption shows up in Windows search
- [ ] Test a full run in-game from the exe (background, StatMonitor, PlanterTimers and walk scripts start on Start)
- [ ] GitHub release workflow that builds the exe and attaches it to the release
- [ ] In-place exe updater (download the new exe, swap it, restart)
- [ ] Check antivirus false positives (common for repacked interpreters) and look at code signing

## Revolution feature comparison
What Revolution Macro advertises, next to what Adaption (Natro) already has. Revolution's source isn't available, so
everything here is our own implementation of the idea, not a copy.

| Revolution feature | Adaption today | Plan |
|---|---|---|
| Clean menu: top tabs, left rail, Start/Pause/Stop bar | ✅ Gather, Collect, Kill moved | Phase 2: the remaining tabs |
| AI gathering: walks token to token, locks onto the best tokens | ❌ fixed patterns only | Phase 3 |
| Interactive planter scheduling | 🟨 planters work (manual and automatic) but are set up in lists | Phase 5: planter timeline in the Planters tab |
| Vicious Bee server hopping ("vic hop") | 🟨 stinger hunt in your own server only | Phase 5 |
| Robo Bear Challenge automation with alt accounts | 🟨 Robo Pass only | Phase 5 |
| Presets and account switcher in the bottom bar | ❌ one settings file | Phase 5 |
| Single exe | ✅ `Adaption.exe` | Phase 2.5 |
| Mac support | ❌ Windows only | Not planned (the engine is Windows-only) |

## Phase 3: AI detection ⬜
- [ ] Python helper process (`ai/`) using ONNX Runtime that captures the Roblox window and runs a detector
- [ ] IPC to `natro_macro.ahk` through a new message number (> `0x5560`) or a local socket
- [ ] Dataset tooling: capture screenshots while macroing, label them, and train a small YOLO model of our own
- [ ] First targets: tokens/boosts in fields, sprinklers, Vicious Bee and stingers
- [ ] AI-driven token collection while gathering (opt-in setting)

## Phase 5: Revolution-style extras ⬜
- [ ] Presets: save, load and switch whole settings sets from the bottom bar
- [ ] Accounts: several Roblox accounts with their own presets
- [ ] Planter timeline: drag-and-drop planter schedule in the Planters tab
- [ ] Vicious Bee server hopping: join public servers, check for Vicious Bee, fight or hop
- [ ] Robo Bear Challenge automation, including alt accounts

## Phase 4: Smarter pathing ⬜
- [ ] Estimate the player's position from vision (landmarks/minimap) instead of always resetting at the hive
- [ ] Route between tasks directly, using cannons and portals where they're faster
- [ ] Fall back to Natro's reset-at-hive paths when the position is uncertain
