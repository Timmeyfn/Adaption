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
- [ ] *(Optional, on GitHub)* Rename the repo to match, then update `ForkRepo` in `lib/ForkInfo.ahk`
- [x] Repoint auto-update to this fork's releases, and stop quietly when there are none (`lib/ForkInfo.ahk`)
- [x] Point the GitHub, Report Bug and Make Suggestion buttons at this fork
- [x] Remove `.github/workflows/discord-*.yml`, and point the issue templates at this fork
- [x] Add the fork maintainer to the Credits tab, keeping Natro's credits
- [x] Hide the Natro Discord icon and remove the invite from the debug-log message (bring it back once there's an Adaption Discord)

## Phase 2: Modern menu 🟨
- [x] WebView2-hosted HTML/CSS menu next to the classic GUI (`lib/ModernUI.ahk`, `ui/`), opened with the **New Menu** button
- [x] Two-way bridge: page → AHK (settings, cycle buttons, Start/Pause/Stop) and AHK → page (status, current field, every Gather control)
- [x] **Gather** tab moved, with the classic GUI kept as the single source of truth (changes go through Natro's own handlers)
- [x] End-to-end test (`tests/ModernUI.test.ahk`): 17 checks, passing on 32-bit and 64-bit AHK
- [ ] Test it in-game with the real macro running (locking while running, field defaults when changing fields)
- [ ] Move **Collect/Kill**
- [ ] Move **Boost**
- [ ] Move **Quests**
- [ ] Move **Planters**
- [ ] Move **Settings** and **Misc**
- [ ] Move the Status tab (live stats and graphs)
- [ ] Setting to open the new menu on startup, and eventually make it the default
- [ ] Remove the old AHK GUI once every tab has been moved

## Phase 3: AI detection ⬜
- [ ] Python helper process (`ai/`) using ONNX Runtime that captures the Roblox window and runs a detector
- [ ] IPC to `natro_macro.ahk` through a new message number (> `0x5560`) or a local socket
- [ ] Dataset tooling: capture screenshots while macroing, label them, and train a small YOLO model of our own
- [ ] First targets: tokens/boosts in fields, sprinklers, Vicious Bee and stingers
- [ ] AI-driven token collection while gathering (opt-in setting)

## Phase 4: Smarter pathing ⬜
- [ ] Estimate the player's position from vision (landmarks/minimap) instead of always resetting at the hive
- [ ] Route between tasks directly, using cannons and portals where they're faster
- [ ] Fall back to Natro's reset-at-hive paths when the position is uncertain
