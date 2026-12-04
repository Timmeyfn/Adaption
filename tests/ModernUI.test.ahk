/*
This file is part of Adaption, a fork of Natro Macro. GPL-3.0. See LICENSE.md and FORK_NOTICE.md.

End-to-end test for lib/ModernUI.ahk (the WebView2 menu), without Roblox and without touching settings\nm_config.ini.
It builds a stand-in "MainGui" with the same control names as Natro's Gather tab, stubs the Natro handlers,
opens the real menu (ui\index.html in WebView2), clicks things inside the page with JavaScript, and checks the
results on the AHK side.

Run:   submacros\AutoHotkey32.exe /ErrorStdOut tests\ModernUI.test.ahk
       (and again with AutoHotkey64.exe). Results go to stdout and tests\ModernUI.test.log; exit code 0 = all passed.
A window opens for a few seconds while it runs. WebView2 data goes to tests\.webview2 (git-ignored).
*/
#Requires AutoHotkey v2.0
#SingleInstance Force
#Warn VarUnset, Off
SetWorkingDir A_ScriptDir "\.."

#Include "%A_ScriptDir%\..\lib"
#Include "JSON.ahk"
#Include "ModernUI.ahk"

ForkName := "Adaption", VersionID := "test"
global calls := [], results := [], failures := 0
log(s) => calls.Push(s)

; ---------- stand-in for Natro's MainGui ----------
MainGui := Gui(, "ModernUI test host")
MainGui.Add("Text", "vstate", "Startup: test")
MainGui.Add("Text", "vCurrentField", "Pine Tree")
MainGui.Add("Button", "vStartButton", "Start")
MainGui.Add("Button", "vPauseButton", "Pause")
MainGui.Add("Button", "vStopButton", "Stop")
fields := ["Pine Tree", "Rose", "Clover"], patterns := ["Snake", "Squares", "XSnake"]
loop 3 {
	i := A_Index
	MainGui.Add("DropDownList", "vFieldName" i, i = 1 ? fields : ["None", fields*]).Text := fields[i]
	MainGui.Add("DropDownList", "vFieldPattern" i, patterns).Text := "Snake"
	; -16 (no UDS_SETBUDDYINT) matches Natro: these UpDowns must not rewrite their label
	MainGui.Add("Text", "vFieldPatternSize" i, "M"), MainGui.Add("UpDown", "-16 Range1-5 vFieldPatternSize" i "UpDown", 3)
	MainGui.Add("Edit", "w40"), MainGui.Add("UpDown", "Range1-9 vFieldPatternReps" i, 2)
	for k in ["FieldPatternShift", "FieldPatternInvertFB", "FieldPatternInvertLR", "FieldDriftCheck"]
		MainGui.Add("CheckBox", "v" k i)
	MainGui.Add("Text", "vFieldRotateDirection" i, "None")
	MainGui.Add("Edit", "w40"), MainGui.Add("UpDown", "Range1-4 vFieldRotateTimes" i, 1)
	MainGui.Add("Edit", "number vFieldUntilMins" i, "15")
	MainGui.Add("Text", "vFieldUntilPack" i, "95"), MainGui.Add("UpDown", "-16 Range1-20 vFieldUntilPack" i "UpDown", 19)
	MainGui.Add("Text", "vFieldReturnType" i, "Walk")
	MainGui.Add("Text", "vFieldSprinklerLoc" i, "Center")
	MainGui.Add("Edit", "w40"), MainGui.Add("UpDown", "Range1-10 vFieldSprinklerDist" i, 8)
	for p in ["FRD", "FRT", "FSL"]
		for side in ["Left", "Right"]
			MainGui.Add("Button", "v" p i side, side)
}

; ---------- stubs for the Natro handlers ModernUI calls ----------
nm_FieldSelect1(c?, *) => log("FieldSelect1:" c.Text)
nm_FieldSelect2(c?, *) => log("FieldSelect2:" c.Text)
nm_FieldSelect3(c?, *) => log("FieldSelect3:" c.Text)
nm_saveConfig(c, *) => log("save:" c.Name "=" (c.Type = "DDL" ? c.Text : c.Value))
nm_FieldPatternSize(c, *) => (MainGui[StrReplace(c.Name, "UpDown")].Text := ["XS","S","M","L","XL"][c.Value], log("size:" c.Value))
nm_FieldUntilPack(c, *) => (MainGui[StrReplace(c.Name, "UpDown")].Text := c.Value * 5, log("pack:" c.Value * 5))
nm_FieldRotateDirection(c, *) => (t := MainGui["FieldRotateDirection" SubStr(c.Name, 4, 1)], t.Text := (t.Text = "None" ? "Left" : t.Text = "Left" ? "Right" : "None"), log("rotate:" c.Name))
nm_FieldReturnType(c, *) => log("return:" c.Name)
nm_FieldSprinklerLoc(c, *) => log("sprinkler:" c.Name)
start(*) => log("start")
stop(*) => log("stop")
nm_Pause(*) => log("pause")

; ---------- helpers ----------
check(name, ok) {
	global failures
	results.Push((ok ? "PASS  " : "FAIL  ") name)
	if !ok
		failures++
}
waitFor(fn, ms := 4000) {
	end := A_TickCount + ms
	while A_TickCount < end {
		if fn()
			return true
		Sleep 50
	}
	return false
}
js(code) => ModernUI.core.ExecuteScriptAsync(code).await()
called(s) => waitFor(() => hasCall(s))
hasCall(s) {
	for c in calls
		if (c = s)
			return true
	return false
}
finish() {
	out := ""
	for r in results
		out .= r "`n"
	out .= (failures ? failures " FAILED" : "ALL PASSED") " (" results.Length " checks)`n"
	if failures {
		out .= "handler calls since last reset:"
		for c in calls
			out .= " | " c
		out .= "`n"
	}
	try FileDelete A_ScriptDir "\ModernUI.test.log"
	FileAppend out, A_ScriptDir "\ModernUI.test.log", "UTF-8"
	try FileAppend out, "*"
	ExitApp failures ? 1 : 0
}

; ---------- run ----------
; keep test browser data out of settings\
ModernUI.DataDir := A_ScriptDir "\.webview2"
ModernUI.Open()
check("menu connects (page sends ready)", waitFor(() => ModernUI.ready, 20000))
if !ModernUI.ready
	finish()

check("page shows status from AHK", waitFor(() => js("document.getElementById('statusText').textContent") = '"Startup: test"'))
check("page shows field 2 name", js("document.querySelectorAll('.card-head select')[1].value") = '"Rose"')
check("A_PtrSize " A_PtrSize * 8 "-bit loader works", true)

js("document.querySelectorAll('.card')[0].querySelectorAll('.seg button')[3].click()")
check("size L -> UpDown 4 + handler", called("size:4") && MainGui["FieldPatternSize1"].Text = "L")

js("var s=document.querySelectorAll('.card')[0].querySelectorAll('select')[1]; s.value='XSnake'; s.dispatchEvent(new Event('change'))")
check("pattern dropdown -> DDL + nm_saveConfig", called("save:FieldPattern1=XSnake") && MainGui["FieldPattern1"].Text = "XSnake")

js("document.querySelectorAll('.card')[0].querySelector('.chip').click()")
check("shift-lock chip -> checkbox", called("save:FieldPatternShift1=1") && MainGui["FieldPatternShift1"].Value = 1)

js("document.querySelectorAll('.card')[0].querySelectorAll('.cycle')[0].querySelectorAll('button')[1].click()")
check("rotate > button -> FRD1Right handler", called("rotate:FRD1Right") && MainGui["FieldRotateDirection1"].Text = "Left")

js("var s=document.querySelectorAll('.card-head select')[1]; s.value='Clover'; s.dispatchEvent(new Event('change'))")
check("field 2 dropdown -> nm_FieldSelect2", called("FieldSelect2:Clover"))

js("var r=document.querySelectorAll('.card')[0].querySelector('input[type=range]'); r.value='50'; r.dispatchEvent(new Event('change'))")
check("pack slider 50% -> UpDown 10", called("pack:50") && MainGui["FieldUntilPack1"].Text = "50" && MainGui["FieldUntilPack1UpDown"].Value = 10)

js("var m=document.querySelectorAll('.card')[0].querySelector('input[type=number]'); m.value='42'; m.dispatchEvent(new Event('change'))")
check("minutes -> Edit + save", waitFor(() => MainGui["FieldUntilMins1"].Value = "42") && called("save:FieldUntilMins1=42"))

; locked controls must not change (Natro disables them while running)
MainGui["FieldPattern2"].Enabled := false
ModernUI.Push(true)
js("var s=document.querySelectorAll('.card')[1].querySelectorAll('select')[1]; s.disabled=false; s.value='Squares'; s.dispatchEvent(new Event('change'))")
Sleep 600
check("locked control is not changed", MainGui["FieldPattern2"].Text = "Snake" && !hasCall("save:FieldPattern2=Squares"))
check("page shows lock", waitFor(() => js("document.querySelectorAll('.card')[1].querySelectorAll('select')[1].disabled") = "true"))

; names outside the allow-list are ignored
calls.Length := 0
js("chrome.webview.postMessage({type:'set', name:'StartButton', value:1})")
Sleep 400
check("unknown control name ignored", calls.Length = 0)

js("document.getElementById('btnStart').click()")
check("Start button -> start()", called("start"))

; classic GUI edits flow back to the page within ~1s
MainGui["state"].Text := "Gathering: Rose"
check("status change pushed to page", waitFor(() => js("document.getElementById('statusText').textContent") = '"Gathering: Rose"'))

ModernUI.Close()
check("close cleans up", !ModernUI.gui && !ModernUI.core)
finish()
