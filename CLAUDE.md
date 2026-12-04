# CLAUDE.md

Working rules for this repo: **Adaption**, a GPL-3.0 fork of Natro Macro (a Bee Swarm Simulator macro in AutoHotkey v2).

## Read first
- `docs/ARCHITECTURE.md` covers how everything fits together. Update it when you move, add or remove a part it describes.
- `docs/ROADMAP.md` lists the phases and their status. Tick items off as they land.
- `CHANGELOG.md` gets an entry under `[Unreleased]` for **every** change: what, why and which files.

## Code rules
- AutoHotkey **v2** syntax only. Run scripts with `submacros\AutoHotkey64.exe` or `AutoHotkey32.exe` from this repo.
- Keep `.ahk` files in **UTF-8 with BOM** and **CRLF** line endings (see `.gitattributes`).
- Scripts use the repo root as their working directory (`SetWorkingDir A_ScriptDir "\.."`), so keep paths relative to it.
- `submacros/natro_macro.ahk` is about 23k lines. Find things with the section banners (`; MAIN LOOP`, `; CREATE GUI`…)
  and search for function names. Don't read it top to bottom.
- Put new features in **new files** (`lib/` or a new folder such as `ai/` or `ui/`) and hook them into `natro_macro.ahk`
  with as few lines as possible. That keeps merges from upstream Natro manageable.
- Mark every edit to upstream files with a `; [fork]` comment so fork changes are easy to find and merge.
- The fork's name and GitHub repo live in `lib/ForkInfo.ahk` (`ForkName`, `ForkRepo`). Use those, never a hard-coded URL.
- After editing AHK, syntax-check it: `submacros\AutoHotkey64.exe /ErrorStdOut /validate submacros\natro_macro.ahk` (exit code 0 means OK).
- New IPC message numbers go above `0x5560`.
- **New menu** (`lib/ModernUI.ahk`, `ui/`): never save settings from the page directly. Route every change through the
  matching `MainGui` control and its Natro handler, and add the control to `ModernUI.Handlers()`. When you move a tab,
  extend `tests/ModernUI.test.ahk` and run it with both `AutoHotkey32.exe` and `AutoHotkey64.exe` (exit code 0 = pass).
- Third-party code goes in `lib/` with its license and source commit recorded (see `lib/WebView2/README.md`). Add them to the IPC table in `docs/ARCHITECTURE.md`.
- Settings live in `settings\nm_config.ini` (git-ignored). Never commit `settings/`.
- **Exe build:** `powershell -ExecutionPolicy Bypass -File build\build.ps1` makes `dist\Adaption.exe` (git-ignored).
  Helper scripts must be started as `"<A_AhkPath>" /script <file>`; without `/script` the exe runs its launcher instead.
- Run AHK commands from PowerShell, not Git Bash: Git Bash turns `/ErrorStdOut` and `/script` into file paths.

## Licensing
- Keep every existing Natro copyright header. New files get a header saying they're part of this fork, under GPL-3.0.
- Never add code, models or assets from Revolution Macro (closed-source, no license), and don't use its name or branding.
- Train AI models on our own captured and labeled data.

## Git
- `origin` = Timmeyfn/revolution-macro, `upstream` = NatroTeam/NatroMacro.
- One logical change per commit. Mention the CHANGELOG entry in the commit message.
- To pull upstream fixes: `git fetch upstream` and then `git merge upstream/main`. Log it in the CHANGELOG as "Upstream sync".
