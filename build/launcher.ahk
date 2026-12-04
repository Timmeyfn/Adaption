/*
Part of Adaption, a fork of Natro Macro (https://github.com/NatroTeam/NatroMacro). GPL-3.0. See LICENSE.md and FORK_NOTICE.md.

The launcher embedded in Adaption.exe (build/build.ps1 puts it in the exe, it is never run on its own).
1. Unpacks the macro's files, which are embedded in the exe as "ADAPTION_DATA", to %LOCALAPPDATA%\Adaption.
   This only happens when the build changed, so later starts are instant. settings\ is never touched.
2. Starts the macro with the same exe: Adaption.exe /script "<app>\submacros\natro_macro.ahk".
   The macro then starts all of its helper scripts through Adaption.exe as well.
3. Keeps a Start menu shortcut (Adaption.lnk) pointing at this exe, so Windows search finds Adaption.
*/
#Requires AutoHotkey v2.0
#NoTrayIcon
#SingleInstance Off

appDir := EnvGet("LOCALAPPDATA") "\Adaption"
args := ""
for a in A_Args
	args .= ' "' a '"'

try
	Unpack(appDir)
catch as e {
	MsgBox "Adaption couldn't unpack its files to:`n" appDir "`n`n" e.Message "`n`nIf Adaption is already running, close it and try again.", "Adaption", 0x10
	ExitApp 1
}
AddStartMenuShortcut()
Run '"' A_ScriptFullPath '" /script "' appDir '\submacros\natro_macro.ahk"' args, appDir
ExitApp

; Start menu shortcut, so Adaption shows up in Windows search. Re-pointed if the exe was moved.
AddStartMenuShortcut() {
	lnk := A_Programs "\Adaption.lnk"
	try {
		if FileExist(lnk) {
			FileGetShortcut lnk, &target
			if (target = A_ScriptFullPath)
				return
		}
		FileCreateShortcut A_ScriptFullPath, lnk, A_ScriptDir, , "Adaption, a Bee Swarm Simulator macro", A_ScriptFullPath, , 1
	}
}

Unpack(dir) {
	if !(hRes := DllCall("FindResource", "ptr", 0, "str", "ADAPTION_DATA", "ptr", 10, "ptr"))
		throw Error("The embedded files are missing from this exe.")
	p := DllCall("LockResource", "ptr", DllCall("LoadResource", "ptr", 0, "ptr", hRes, "ptr"), "ptr")
	if (StrGet(p, 4, "CP0") != "ADPK") || (NumGet(p, 4, "uint") != 1)
		throw Error("The embedded files are damaged.")
	build := StrGet(p + 8, 32, "CP0")
	marker := dir "\.build"
	if FileExist(marker) && (Trim(FileRead(marker)) = build) && FileExist(dir "\submacros\natro_macro.ahk")
		return

	splash := Gui("-Caption +AlwaysOnTop +ToolWindow +Border")
	splash.BackColor := "FFFFFF"
	splash.SetFont("s10", "Segoe UI")
	splash.Add("Text", "x20 y16 w220 Center", "Setting up Adaption...")
	splash.Show("w260 h50 NoActivate")

	count := NumGet(p, 40, "uint"), off := 44
	loop count {
		len := NumGet(p, off, "ushort"), rel := StrGet(p + off + 2, len, "UTF-8"), off += 2 + len
		size := NumGet(p, off, "uint"), off += 4
		if InStr(rel, "..") || (SubStr(rel, 1, 1) = "\") || InStr(rel, ":")
			throw Error("Bad file name in the embedded files: " rel)
		path := dir "\" rel
		SplitPath path, , &parent
		DirCreate parent
		f := FileOpen(path, "w")
		f.RawWrite(p + off, size)
		f.Close()
		off += size
	}
	DirCreate dir "\settings"
	f := FileOpen(marker, "w"), f.Write(build), f.Close()
	splash.Destroy()
}
