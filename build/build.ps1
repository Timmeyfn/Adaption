# Part of Adaption, a fork of Natro Macro. GPL-3.0. See LICENSE.md and FORK_NOTICE.md.
#
# Builds dist\Adaption.exe: one file that holds the whole macro.
#   powershell -ExecutionPolicy Bypass -File build\build.ps1
#
# How it works (details in docs/ARCHITECTURE.md, "Single exe"):
#   1. Packs every file the macro needs (tracked files, minus dev-only folders and the stock interpreter exes)
#      into one data blob.
#   2. Copies the bundled 32-bit interpreter (submacros\AutoHotkey32.exe) to dist\Adaption.exe and, with the Win32
#      resource API (build\BuildTool.cs), embeds build\launcher.ahk + the data blob, swaps in Adaption's icons
#      (nm_image_assets\adaption.ico) and writes Adaption's version info.
# Needs only Windows PowerShell 5.1 and git. No downloads.
param(
	[string]$OutDir = "$PSScriptRoot\..\dist"
)
$ErrorActionPreference = "Stop"
$root = (Resolve-Path "$PSScriptRoot\..").Path
New-Item -ItemType Directory -Force $OutDir | Out-Null
$OutDir = (Resolve-Path $OutDir).Path

$version = [regex]::Match((Get-Content "$root\submacros\natro_macro.ahk" -Raw), 'VersionID := "([\d.]+)"').Groups[1].Value
if (-not $version) { throw "Couldn't read VersionID from natro_macro.ahk" }

# Files that go into the exe: everything tracked (or new and not ignored), minus dev-only files.
$exclude = '^(\.github/|\.git|docs/|tests/|build/|dist/|START\.bat$|CLAUDE\.md$|CHANGELOG\.md$|submacros/AutoHotkey(32|64)\.exe$)'
$files = @(git -C $root -c core.quotepath=off ls-files --cached --others --exclude-standard |
	Where-Object { $_ -notmatch $exclude -and (Test-Path -LiteralPath (Join-Path $root $_) -PathType Leaf) } |
	Sort-Object -Unique)
if ($files.Count -lt 50) { throw "Only found $($files.Count) files to pack. Is git installed and is this the repo?" }

Add-Type -Path "$PSScriptRoot\BuildTool.cs"

$payload = Join-Path $env:TEMP "adaption-payload.bin"
$build = [AdaptionBuild]::Pack($root, [string[]]$files, $payload)

$exe = Join-Path $OutDir "Adaption.exe"
Copy-Item "$root\submacros\AutoHotkey32.exe" $exe -Force
[AdaptionBuild]::Make($exe, "$PSScriptRoot\launcher.ahk", $payload, "$root\nm_image_assets\adaption.ico",
	$version, "Adaption", "Adaption", "GPL-3.0. Based on Natro Macro and AutoHotkey; see LICENSE.md and FORK_NOTICE.md.")
Remove-Item $payload

$mb = [math]::Round((Get-Item $exe).Length / 1MB, 1)
"Built $exe ($mb MB, version $version, $($files.Count) files, build $build)"
