# Architecture

How the macro is put together, as of the Natro Macro **v1.1.2** base this fork starts from.
Update this file whenever a change moves, adds or removes a part described here.

## Runtime and launch

- **Language:** AutoHotkey **v2** (`#Requires AutoHotkey v2.0`). The interpreters ship in the repo as
  `submacros/AutoHotkey32.exe` and `submacros/AutoHotkey64.exe`, so no install is needed.
- **Entry point:** `START.bat` runs `submacros\AutoHotkey32.exe submacros\natro_macro.ahk`.
- **Working directory:** every script calls `SetWorkingDir A_ScriptDir "\.."`, so paths like
  `settings\nm_config.ini` and `patterns\*.ahk` are relative to the **repo root**.
- **Line endings:** `.gitattributes` forces CRLF for `.ahk`, `.bat` and `.ini`. Keep it that way, because AHK files with
  a BOM and CRLF are what upstream ships.

## Process model

The macro runs as several separate AutoHotkey processes that talk to each other through Windows messages.

| Process | File | Started by | Job |
|---|---|---|---|
| Main | `submacros/natro_macro.ahk` (~23k lines) | `START.bat` | GUI, settings, main loop, every game task |
| Heartbeat | `submacros/Heartbeat.ahk` | main, on startup (line ~96) | Watchdog: restarts the macro if it freezes |
| Status | `submacros/Status.ahk` | main, on startup (line ~2137) | Discord webhook/bot status reports and remote commands |
| Background | `submacros/background.ahk` | main, when the macro starts | Background checks (buffs, timers, etc.) sent back by message |
| StatMonitor | `submacros/StatMonitor.ahk` | main, when the macro starts | Honey/buff stat graphs for the Discord report |
| Planter Timers | `submacros/PlanterTimers.ahk` | main, from the GUI | Separate planter-timer window |
| Walk | *generated at runtime* | `nm_createWalk()` | Runs a single path or pattern, then exits (see below) |
| WebView2 | `msedgewebview2.exe` (Edge runtime) | main, when the **New Menu** is opened | Renders the new menu. The window itself belongs to the main AHK process (see "New menu") |

`CloseScripts()` near the top of `natro_macro.ahk` kills leftover macro processes on startup.

### Messages (IPC)

`natro_macro.ahk` registers its handlers at lines ~101–112:

| Message | Handler | Use |
|---|---|---|
| `0x004A` (WM_COPYDATA) | `nm_WM_COPYDATA` | Strings from other scripts |
| `0x5550` | `nm_ForceLabel` | Force a GUI/state label |
| `0x5551` | `nm_setShiftLock` | Toggle shift lock |
| `0x5552` / `0x5553` | `nm_setGlobalInt` / `nm_setGlobalStr` | Another script sets a global variable in main |
| `0x5555` | `nm_backgroundEvent` | Events from `background.ahk` |
| `0x5556` | `nm_sendHeartbeat` | Heartbeat ping |
| `0x5557` | `nm_ForceReconnect` | Reconnect request (e.g. from Discord) |
| `0x5558`–`0x5560` | amulet prompt, find item, copy debug log | Misc remote actions |

**For new features (like the AI helper planned in [ROADMAP.md](ROADMAP.md)),** reuse this pattern. Pick an
unused message number above `0x5560`, or send strings via `WM_COPYDATA`.

## `natro_macro.ahk` layout

The file is split into sections by banner comments (`; SECTION NAME` between lines of `;`).
The line numbers below are approximate and match upstream v1.1.2.

| Lines | Section | What's there |
|---|---|---|
| 1–127 | Header, includes, OnMessage | Library includes, IPC handlers, elevation check |
| 128 | Create settings folders | Makes `settings/` (which is git-ignored) |
| 148 | Import patterns and paths | Key scan codes (`FwdKey`, `RotLeft`…), `nm_importPatterns()` |
| 355 | Import globals from config | Default values for every setting, read from `settings\nm_config.ini` |
| 952 | Game data | Field, planter, nectar and quest tables |
| 1570 | Field default overrides | Per-field default pattern, size and sprinkler settings |
| 1910 | Manual planters | |
| 2054 | Declare globals / prepare GUI | Includes `priorityList` (line ~2061) |
| 2212–2556 | Roblox detection, settings checks, **auto-update** | `nm_AutoUpdateHandler()` (~2372) checks **this fork's** GitHub releases (see below) |
| 2557–3575 | **Create GUI** | `MainGui` (490×275 window) and tabs: Gather, Collect/Kill, Boost, Quests, Planters, Status, Settings, Misc, Credits |
| 3576–10563 | GUI functions | Event handlers for each tab, saving settings with `IniWrite` |
| 10564 | **Main loop** | `nm_Start()` |
| 10576–20350 | Functions | Interrupts, gathering, converting, collecting, killing, boosting, quests, planters, reconnects… |
| 20351 | Path functions | Running `paths/*.ahk` |
| 22327 | Timer functions | |
| 22358–end | Hotkeys | Start (F1), Pause, Stop, autoclicker, timers |

### Main loop

```ahk
nm_Start(){
    ActivateRoblox()
    global serverStart := nowUnix()
    Loop
        for i in priorityList
            (%"nm_" i%)()
}
```

`priorityList` defaults to `Night, Mondo, Planter, Bugrun, Collect, QuestRotate, Boost, GoGather` and can be reordered
in the GUI. Each entry is called by name (`nm_Night()`, `nm_Mondo()`…). The interrupt functions
(`nm_MondoInterrupt()`, `nm_BugrunInterrupt()`, `nm_BeesmasInterrupt()`…) decide whether gathering should stop early.

## Settings

- Stored in `settings\nm_config.ini` (sections such as `[Settings]`, `[Gather]`…). The `settings/` folder is git-ignored.
- GUI controls are named after their setting, and a generic handler does `IniWrite GuiCtrl.Value, ..., GuiCtrl.Section, GuiCtrl.Name` (line ~4400).
- Optional user code goes in `settings\personal.ahk`, which is `#include`d if it exists.

## Movement: paths, patterns and the walk script

- **Paths** (`paths/*.ahk`, 91 files) are routes from the hive to a location. Prefixes: `gtf-` go to field,
  `gtc-` go to collect, `gtb-` go to booster, `gtq-` go to quest giver, and so on.
- **Patterns** (`patterns/*.ahk`, 12 files) are gathering movements inside a field (Snake, Squares, XSnake…).
  `nm_importPatterns()` syntax-checks each one and asks before trusting a new or changed file, because patterns can run any AHK code.
- **`nm_createWalk(movement, name, vars)`** builds a small AHK script from the movement code, includes
  `lib/Walk.ahk`, and starts it as **its own process**. Coordination happens through virtual keys:
  - **F13:** main asks the walk to finish a cycle
  - **F14:** held by the walk while a cycle runs
  - **F16:** pause/unpause the walk
- **`lib/Walk.ahk`** corrects distance for move speed (`Walk(n)` uses the base move speed plus Haste and other buffs read from the
  buff bar), so `Walk(10)` covers roughly the same distance at any speed.

## Vision: how the macro "sees" the game

There's no AI yet. Everything is classic image matching:

- **`lib/Gdip_All.ahk`** handles screen capture and bitmaps (GDI+).
- **`lib/Gdip_ImageSearch.ahk`** finds a reference bitmap inside a screenshot, with color variation.
- **`nm_image_assets/`** holds about 250 reference PNGs (buff icons, menus, inventory items, planters, reconnect screens…).
  Many smaller ones are embedded as Base64 inside scripts (for example the buff digits in `lib/Walk.ahk`).
- **`lib/Roblox.ahk`** finds the Roblox window and its client area, so searches use window-relative coordinates.

Image matching is sensitive to resolution, UI scale and graphics settings. That's the main reason the roadmap
adds a learned detector.

## Libraries (`lib/`)

| File | Purpose |
|---|---|
| `Gdip_All.ahk`, `Gdip_ImageSearch.ahk` | Screen capture and image search |
| `Roblox.ahk` | Roblox window detection and activation |
| `Walk.ahk` | Movement with move-speed correction (used by walk scripts) |
| `HyperSleep.ahk` | High-precision sleep |
| `JSON.ahk` | JSON parse/stringify |
| `Discord.ahk` | Discord webhook and bot API |
| `HashFile.ahk` | File hashing (pattern trust check) |
| `ForkInfo.ahk` | **[fork]** The fork's name and GitHub repo (see below) |
| `ModernUI.ahk` | **[fork]** The new HTML menu window and its bridge to `MainGui` (see "New menu") |
| `WebView2/`, `ComVar.ahk`, `Promise.ahk` | **[fork, third-party MIT]** Edge WebView2 wrapper used by `ModernUI.ahk` |
| `nm_OpenMenu.ahk`, `nm_InventorySearch.ahk` | Open in-game menus, find inventory items |
| `enum/` | Enum helpers |
| `data/memorymatch.ahk` | Memory-match game data |

## New menu (`lib/ModernUI.ahk` + `ui/`)

The **New Menu** button on the classic window's bottom bar (`ModernUIButton`, next to Stop) opens a second window
that hosts an HTML/CSS page in **Microsoft Edge WebView2**.

```
ui/index.html, style.css, app.js        <- the page (served as https://adaption.example/ from the ui\ folder)
        |  chrome.webview.postMessage(JSON)          ^  PostWebMessageAsJson(snapshot)
        v                                            |
lib/ModernUI.ahk  ---- sets MainGui control ---->  Natro handler (nm_saveConfig, nm_FieldSelect1, ...)
                  <--- reads MainGui controls ---  (every 1 s, sent only if something changed)
```

- **The classic GUI is still the source of truth.** ModernUI never writes `nm_config.ini` itself. For each change it
  sets the matching `MainGui` control and then calls the **same handler** Natro attaches to that control, so saving
  and side effects (for example choosing a field loading that field's defaults) behave exactly as in the classic menu.
- **Allow-list:** only the controls in `ModernUI.Handlers()` can be changed, and only while `MainGui` has them enabled.
  Natro disables them while the macro runs, and the page shows them locked.
- **One menu at a time:** the menu used last opens at startup (`settings\adaption.ini`, `[Menu] UseNewMenu`,
  default 1). `MainGui` is created with `Show(... " Hide")` when the new menu is preferred, and
  `ModernUI.Startup()` runs once the classic GUI has loaded. **New Menu** / **Classic menu** call
  `ModernUI.ShowNew()` / `ShowClassic()`. Closing the new menu while `MainGui` is hidden calls `ExitApp`.
- **Start / Pause / Stop** call `start()`, `nm_Pause()` and `stop()`, but only when the matching classic button is enabled.
- **Protocol (JSON):**

  | Direction | Message |
  |---|---|
  | page → AHK | `{type:"ready"}` (page loaded, AHK starts sending state) |
  | page → AHK | `{type:"set", name:"<MainGui control name>", value}` (DropDownList / CheckBox / UpDown / Edit / Slider) |
  | page → AHK | `{type:"click", name:"FRD1Right"}` (classic Buttons: the `‹ ›` cycle buttons and buttons that open a classic dialog) |
  | page → AHK | `{type:"action", name:"start" \| "pause" \| "stop"}` and `{type:"classic"}` (show the classic window) |
  | page → AHK | `{type:"removeField", slot}` (later fields move up; removing the last one turns gathering off) and `{type:"gatherOn"}` |
  | AHK → page | `{type:"state", name, version, status, currentField, canStart, canPause, canStop, hotkeys:{start,pause,stop}, controls:{Name: {value, enabled, visible, options?}}, globals:{Name: value}, gatherOff}` |

  `controls` holds every allow-listed control plus the read-only labels from `ModernUI.Displays()` (for example
  `MondoAction`, `SnailTimeText`, `BlenderData1`). A label's `enabled` comes from the control that drives it, so the
  page can lock it together with its buttons. `visible` lets the page hide what the classic window hides (for
  example hotbar options that don't apply). `globals` holds the few Natro script variables in `ModernUI.Globals`
  (Wind Shrine items, Beesmas). Edits with the `number` style are sent as numbers, other Edits as text.
- **Page messages are handled on a timer** (`SetTimer(..., -1)`), not inside the WebView2 callback, because some
  Natro handlers open a MsgBox.
- **Layout:** top tabs (Gather, Collect, Planters, Status, Tools, Settings) and a search button. Gather has an icon
  rail with a round **+**; the other tabs have a list of pages. A page can have pill sub-pages. Every setting is its
  own card. The bottom bar shows Status and Field, then Start/Pause/Stop and the advanced-window button.
  `ui/app.js` builds each tab from small widgets (`toggle`, `cycle`, `stepper`, `number`, `text`, `select`, `button`), each
  tied to a `MainGui` control name through `data-ctl` / `data-click`.
- **Moved so far:** Gather, Collect, Kill, Boost, Quests, Planters and Settings. Status/stats, webhooks and a few
  dialogs are still in the classic window (Settings, About, **Open advanced window**).
- **WebView2 profile data** lives in `settings\webview2` (git-ignored). DevTools and the right-click menu are off.
- **Browser preview:** opening `ui/index.html` in a normal browser, served over http (for example
  `python -m http.server --directory ui`), shows demo data so the page can be designed without running the macro.
- **Library:** `lib/WebView2/WebView2.ahk` with `lib/ComVar.ahk` and `lib/Promise.ahk` from thqby/ahk2_lib (MIT), plus
  Microsoft's signed `WebView2Loader.dll` for 32-bit and 64-bit. Versions and sources are in `lib/WebView2/README.md`.
  `WebView2.ahk` includes `..\ComVar.ahk` relative to the current `#Include` directory, which is why `ModernUI.ahk`
  switches the include directory to `lib\WebView2` around that include.
- **Requires** the Edge WebView2 Runtime, which is built into Windows 11 and most Windows 10 installs. If it's missing,
  the new menu shows an error and the classic menu keeps working.

### Tests

`tests/ModernUI.test.ahk` is an end-to-end test of the menu. It needs no Roblox and doesn't touch settings. It builds a
stand-in `MainGui` from the names in `ModernUI.Handlers()`, stubs the Natro handlers, opens the real page in WebView2, clicks
inside it with JavaScript, and checks the AHK side (33 checks across Gather, Collect and Kill, including the lock and the allow-list).

```
submacros\AutoHotkey32.exe /ErrorStdOut tests\ModernUI.test.ahk
submacros\AutoHotkey64.exe /ErrorStdOut tests\ModernUI.test.ahk
```

The exit code is 0 when everything passes. Results are written to `tests\ModernUI.test.log`.

## Single exe (`build/`)

`powershell -ExecutionPolicy Bypass -File build\build.ps1` builds `dist\Adaption.exe` (about 63 MB):

1. **Pack:** every tracked file except dev-only ones (`docs/`, `tests/`, `build/`, `.github/`, `START.bat`, the stock
   `AutoHotkey32/64.exe`) goes into one blob: `"ADPK"`, format 1, a 32-character build id (part of a SHA-256 of the
   contents), a file count, then `{u16 path length, UTF-8 path, u32 size, bytes}` for each file.
2. **Exe:** `submacros\AutoHotkey32.exe` is copied to `dist\Adaption.exe`, and `build/BuildTool.cs` (Win32
   `UpdateResource`) writes into it:
   - the launcher as RCDATA `#1`, which is where the AHK v2 interpreter looks for a compiled script
   - the blob as RCDATA `ADAPTION_DATA`
   - Adaption's icon in every icon group (the main icon plus the paused and suspended tray icons)
   - new version info (name, description, version from `VersionID`, and the license line)
3. **Run:** the launcher (`build/launcher.ahk`) unpacks the blob to `%LOCALAPPDATA%\Adaption` when `.build` there
   differs from the exe's build id, then runs `Adaption.exe /script "<app>\submacros\natro_macro.ahk"`. Inside the
   macro `A_AhkPath` is `Adaption.exe`, so `exe_path32` / `exe_path64` and every helper script (Heartbeat, Status,
   background, PlanterTimers, walk and validation scripts) run through the same exe.
4. **Start menu:** the launcher keeps `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Adaption.lnk` pointing at
   the exe, so Windows search finds Adaption. Delete that shortcut to remove it from search.
5. **Settings** live in `%LOCALAPPDATA%\Adaption\settings` and are never overwritten. The Update button opens the
   release page in exe mode (`.build` exists in the working folder).

Running from the source folder with `START.bat` still works as before.

## Fork identity (`lib/ForkInfo.ahk`)

`lib/ForkInfo.ahk` is included right after the other libraries at the top of `natro_macro.ahk`. It defines:

| Variable | Used by |
|---|---|
| `ForkName` (`"Adaption"`) | Main window title (including the "Loading %" title) and the update dialog |
| `ForkRepo` (`"Timmeyfn/Adaption"`) | Auto-update, the GitHub buttons, Report Bug / Make Suggestion, and the fork entry in Credits |

Changes made for the fork are marked with a `; [fork]` comment in `natro_macro.ahk`. Search for it to find them all.

## Auto-update and releasing

1. On startup, `natro_macro.ahk` requests `api.github.com/repos/<ForkRepo>/releases`.
2. `nm_AutoUpdateHandler()` takes the newest release that has at least one asset (stable releases only, or prereleases too
   on the Beta channel). If there's none, it does nothing. This fork added that guard because upstream would error on a
   repo with no releases.
3. If the release tag (minus the `v`) is newer than `VersionID` (line ~116), the update dialog appears.
   **Update** runs `submacros/update.bat`, which downloads the **first asset** (a zip), extracts it next to the current
   folder, and optionally copies settings, patterns and paths across.

**To publish a fork release:** bump `VersionID`, commit, tag `vX.Y.Z` (higher than the previous one), and create a
GitHub release with a zip of the macro folder as its first asset.

## Remaining upstream links

- The Discord icon (`ImageDiscordLink`) is **hidden**, and the Natro invite was removed from the debug-log message in
  `Status.ahk`. `DiscordLink()` still holds Natro's invite code. To use your own server, replace that code and remove
  `Hidden` from the `ImageDiscordLink` picture.
- The Credits tab loads Natro's contributors from `NatroTeam/.github`, and Beesmas data comes from the same place. Both are kept on purpose.
- The pattern-import warning recommends `NatroTeam/Paths-Patterns`. Kept, because it's a trusted pattern source.
- Message boxes and Discord help texts in the helper scripts (for example "This script needs to be run by Natro Macro!"
  in `Status.ahk` and `background.ahk`) still say "Natro Macro". That's cosmetic and gets changed when those files are next touched.
