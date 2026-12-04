/*
This file is part of Adaption, a fork of Natro Macro. GPL-3.0. See LICENSE.md and FORK_NOTICE.md.

End-to-end test for lib/ModernUI.ahk (the WebView2 menu), without Roblox and without touching settings\nm_config.ini.
It builds a stand-in "MainGui" containing every control the menu can reach (taken from ModernUI.Handlers() and
ModernUI.Displays()), stubs the Natro handlers, opens the real page (ui\index.html) in WebView2, clicks things inside
it with JavaScript, and checks the results on the AHK side.

Run:   submacros\AutoHotkey32.exe /ErrorStdOut tests\ModernUI.test.ahk
       submacros\AutoHotkey64.exe /ErrorStdOut tests\ModernUI.test.ahk
Results go to stdout and tests\ModernUI.test.log; exit code 0 = all passed.
A window opens for a few seconds while it runs. WebView2 data goes to tests\.webview2 (git-ignored).
*/
#Requires AutoHotkey v2.0
#SingleInstance Force
#Warn VarUnset, Off
SetWorkingDir A_ScriptDir "\.."

#Include "%A_ScriptDir%\..\lib"
#Include "JSON.ahk"
#Include "ModernUI.ahk"

ForkName := "Adaption", VersionID := "test", StartHotkey := "F1", PauseHotkey := "F2", StopHotkey := "F3", HiveBees := 50
global calls := [], results := [], failures := 0
log(s) => calls.Push(s)

; ---------- stubs for every Natro handler ModernUI references ----------
nm_FieldSelect1(c?, *) => log("FieldSelect1:" c.Text)
nm_FieldSelect2(c?, *) => log("FieldSelect2:" c.Text)
nm_FieldSelect3(c?, *) => log("FieldSelect3:" c.Text)
nm_saveConfig(c, *) => log("save:" c.Name "=" (c.Type = "DDL" ? c.Text : c.Value))
nm_FieldPatternSize(c, *) => (MainGui[StrReplace(c.Name, "UpDown")].Text := ["XS","S","M","L","XL"][c.Value], log("size:" c.Value))
nm_FieldUntilPack(c, *) => (MainGui[StrReplace(c.Name, "UpDown")].Text := c.Value * 5, log("pack:" c.Value * 5))
nm_FieldRotateDirection(c, *) => (t := MainGui["FieldRotateDirection" SubStr(c.Name, 4, 1)], t.Text := (t.Text = "None" ? "Left" : t.Text = "Left" ? "Right" : "None"), log("rotate:" c.Name))
nm_FieldReturnType(c, *) => log("return:" c.Name)
nm_FieldSprinklerLoc(c, *) => log("sprinkler:" c.Name)
nm_MondoAction(c?, *) => (MainGui["MondoAction"].Text := (MainGui["MondoAction"].Text = "Buff" ? "Kill" : "Buff"), log("mondo:" c.Name))
nm_MondoLootDirection(c, *) => log("mondoloot:" c.Name)
nm_AntPassAction(c, *) => log("ant:" c.Name)
nm_AntPassBuyCheck(*) => log("antbuy:" MainGui["AntPassBuyCheck"].Value)
nm_NightMemoryMatchCheck(*) => log("nightmm:" MainGui["NightMemoryMatchCheck"].Value)
nm_MemoryMatchOptions(*) => log("mmoptions")
nm_BugrunCheck(*) => log("bugall:" MainGui["BugRunCheck"].Value)
nm_MonsterRespawnTime(c, *) => log("respawn:" c.Value)
nm_saveStingers(*) => log("stingers:" MainGui["StingerCheck"].Value)
lowBees(name, c, info) => log("lowbees:" name "=" c.Value)
nm_CocoCrabCheck(*) => log("coco")
nm_saveAmulet(c, *) => (MainGui[c.Name "Text"].Text := c.Value ? " Keep Old" : "Do Nothing", log("amulet:" c.Name "=" c.Value))
nm_setChickHealth(c, *) => log("chick:" c.Name "=" c.Value)
nm_setSnailHealth(c, *) => log("snail:" c.Value)
nm_SnailTime(*) => (MainGui["SnailTimeText"].Text := ["5m", "10m", "15m", "Kill"][MainGui["SnailTimeUpDown"].Value], log("snailtime:" MainGui["SnailTimeUpDown"].Value))
nm_ChickTime(*) => log("chicktime")
start(*) => log("start")
stop(*) => log("stop")
nm_Pause(*) => log("pause")

; ---------- stand-in for Natro's MainGui: one control per name ModernUI knows ----------
MainGui := Gui(, "ModernUI test host")
MainGui.Add("Text", "vstate", "Startup: test")
MainGui.Add("Text", "vCurrentField", "Pine Tree")
for n in ["StartButton", "PauseButton", "StopButton"]
	MainGui.Add("Button", "v" n, n)
fields := ["Pine Tree", "Rose", "Clover"], patterns := ["Snake", "Squares", "XSnake"]
texts := Map("MondoAction", "Buff", "MondoLootDirection", "Random", "AntPassAction", "Pass", "BeesmasGroupBox", "Beesmas (Inactive)"
	, "SnailTimeText", "Kill", "ChickTimeText", "10m", "KingBeetleAmuletModeText", "Do Nothing", "ShellAmuletModeText", "Do Nothing"
	, "SnailHealthText", "100%", "ChickHealthText", "100%", "BlenderData1", "(5) [1]", "BlenderData2", "(0) [1]", "BlenderData3", "(0) [1]")
loop 3 {
	i := A_Index
	texts["FieldPatternSize" i] := "M", texts["FieldUntilPack" i] := "95", texts["FieldRotateDirection" i] := "None"
	texts["FieldReturnType" i] := "Walk", texts["FieldSprinklerLoc" i] := "Center"
	MainGui.Add("DropDownList", "vFieldName" i, i = 1 ? fields : ["None", fields*]).Text := fields[i]
	MainGui.Add("DropDownList", "vFieldPattern" i, patterns).Text := "Snake"
}
for name, v in texts
	MainGui.Add("Text", "v" name, v)
for n in ["BlenderAdd1", "BlenderAdd2", "BlenderAdd3"]
	MainGui.Add("Button", "v" n, "Add")
updown := Map("FieldPatternSize", "1-5 ", "FieldPatternReps", "1-9", "FieldRotateTimes", "1-4", "FieldUntilPack", "1-20", "FieldSprinklerDist", "1-10"
	, "SnailTime", "1-4", "ChickTime", "1-4", "ChickLevel", "3-25")
for name in ModernUI.Handlers() {
	try {
		MainGui[name]
		continue ; already created above
	}
	if RegExMatch(name, "(Left|Right)$") || (name = "MemoryMatchOptions")
		MainGui.Add("Button", "v" name, name)
	else if RegExMatch(name, "^(FieldUntilMins\d|MondoSecs|MonsterRespawnTime|SnailHealthEdit|ChickHealthEdit)$")
		MainGui.Add("Edit", "number v" name, name = "MonsterRespawnTime" ? "0" : "15")
	else if RegExMatch(name, "^(\D+?)\d?(UpDown)?$", &m) && updown.Has(m[1]) {
		MainGui.Add("Edit", "w40")
		; -16 (no UDS_SETBUDDYINT) matches Natro for the UpDowns that sit next to a label
		MainGui.Add("UpDown", "-16 Range" updown[m[1]] " v" name, m[1] = "FieldPatternSize" ? 3 : m[1] = "FieldUntilPack" ? 19 : m[1] = "ChickLevel" ? 7 : 2)
	} else
		MainGui.Add("CheckBox", "v" name)
}
; Beesmas options are disabled while Beesmas is inactive, like in Natro
for n in ["BeesmasGatherInterruptCheck", "StockingsCheck", "WreathCheck", "FeastCheck", "RBPDelevelCheck", "GingerbreadCheck"
	, "SnowMachineCheck", "CandlesCheck", "WinterMemoryMatchCheck", "SamovarCheck", "LidArtCheck", "GummyBeaconCheck"]
	MainGui[n].Enabled := false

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
q(sel) => "document.querySelector('" sel "')"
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
ModernUI.DataDir := A_ScriptDir "\.webview2" ; keep test browser data out of settings\
ModernUI.Open()
check("menu connects (page sends ready)", waitFor(() => ModernUI.ready, 20000))
if !ModernUI.ready
	finish()

; --- shell ---
check("page shows status from AHK", waitFor(() => js("document.getElementById('statusText').textContent") = '"Startup: test"'))
check("page shows hotkeys (F1)", waitFor(() => js("document.getElementById('hkStart').textContent") = '"F1"'))
check("field 2 row shows Rose", js(q('[data-field=\"2\"] .fname') ".textContent") = '"Rose"')
check(A_PtrSize * 8 "-bit WebView2 loader works", true)

; --- Gather ---
js(q('[data-ctl=\"FieldPatternSize1UpDown\"] button[data-v=\"4\"]') ".click()")
check("gather: size L -> UpDown 4 + handler", called("size:4") && MainGui["FieldPatternSize1"].Text = "L")
js("var s=" q('select[data-ctl=\"FieldPattern1\"]') "; s.value='XSnake'; s.dispatchEvent(new Event('change'))")
check("gather: pattern dropdown -> DDL + nm_saveConfig", called("save:FieldPattern1=XSnake") && MainGui["FieldPattern1"].Text = "XSnake")
js(q('[data-ctl=\"FieldPatternShift1\"]') ".click()")
check("gather: shift-lock switch -> checkbox", called("save:FieldPatternShift1=1") && MainGui["FieldPatternShift1"].Value = 1)
js(q('[data-click=\"FRD1Right\"]') ".click()")
check("gather: rotate > -> FRD1Right handler", called("rotate:FRD1Right") && MainGui["FieldRotateDirection1"].Text = "Left")
js("var s=" q('select[data-ctl=\"FieldName2\"]') "; s.value='Clover'; s.dispatchEvent(new Event('change'))")
check("gather: field 2 dropdown -> nm_FieldSelect2", called("FieldSelect2:Clover"))
js("var r=" q('[data-ctl=\"FieldUntilPack1UpDown\"]') "; r.value='50'; r.dispatchEvent(new Event('change'))")
check("gather: pack slider 50% -> UpDown 10", called("pack:50") && MainGui["FieldUntilPack1"].Text = "50" && MainGui["FieldUntilPack1UpDown"].Value = 10)
js("var m=" q('[data-ctl=\"FieldUntilMins1\"]') "; m.value='42'; m.dispatchEvent(new Event('change'))")
check("gather: minutes -> Edit + save", waitFor(() => MainGui["FieldUntilMins1"].Value = "42") && called("save:FieldUntilMins1=42"))
js(q('[data-remove=\"2\"]') ".click()")
check("gather: remove field 2 -> None", called("FieldSelect2:None") && MainGui["FieldName2"].Text = "None")
check("gather: removed row is hidden", waitFor(() => js(q('[data-field=\"2\"]') ".classList.contains('hidden')") = "true"))

; --- Collect / Kill ---
js(q('[data-tab=\"collect\"]') ".click()")
js(q('[data-ctl=\"HoneyDisCheck\"]') ".click()")
check("collect: dispenser switch -> nm_saveConfig", called("save:HoneyDisCheck=1") && MainGui["HoneyDisCheck"].Value = 1)
check("collect: Mondo secs shown for Buff", js(q('[data-ctl=\"MondoSecs\"]') ".closest('.opt').classList.contains('hidden')") = "false")
js(q('[data-click=\"MARight\"]') ".click()")
check("collect: Mondo action > -> nm_MondoAction", called("mondo:MARight") && MainGui["MondoAction"].Text = "Kill")
check("collect: loot direction shown for Kill", waitFor(() => js(q('[data-click=\"MLDRight\"]') ".closest('.opt').classList.contains('hidden')") = "false"))
js(q('[data-ctl=\"NightMemoryMatchCheck\"]') ".click()")
check("collect: night memory match -> own handler", called("nightmm:1"))
js(q('[data-click=\"MemoryMatchOptions\"]') ".click()")
check("collect: Options button -> nm_MemoryMatchOptions", called("mmoptions"))
check("collect: Beesmas switches locked while inactive", js(q('[data-ctl=\"StockingsCheck\"]') ".disabled") = "true")
check("collect: Beesmas title from GUI", js(q('#c-beesmas .section-title span') ".textContent") = '"Beesmas (Inactive)"')
js(q('[data-tab=\"kill\"]') ".click()")
js(q('[data-ctl=\"StingerCloverCheck\"]') ".click()")
check("kill: stinger field -> lowBees(Clover)", called("lowbees:Clover=1"))
js(q('[data-ctl=\"BugrunSpiderLoot\"]') ".click()")
check("kill: bug loot switch -> save", called("save:BugrunSpiderLoot=1"))
js("var m=" q('[data-ctl=\"MonsterRespawnTime\"]') "; m.value='25'; m.dispatchEvent(new Event('change'))")
check("kill: respawn % -> nm_MonsterRespawnTime", called("respawn:25"))
js(q('[data-ctl=\"SnailTimeUpDown\"] [data-step=\"-1\"]') ".click()")
check("kill: snail time stepper -> nm_SnailTime + label", called("snailtime:1") && MainGui["SnailTimeText"].Text = "5m")
js(q('[data-ctl=\"KingBeetleAmuletMode\"]') ".click()")
check("kill: amulet switch -> nm_saveAmulet + label", called("amulet:KingBeetleAmuletMode=1")
	&& waitFor(() => InStr(js(q('[data-ctl=\"KingBeetleAmuletMode\"]') ".closest('.opt').querySelector('.hint').textContent"), "Keep Old")))

; --- safety ---
MainGui["FieldPattern3"].Enabled := false
ModernUI.Push(true)
js("var s=" q('select[data-ctl=\"FieldPattern3\"]') "; s.disabled=false; s.value='Squares'; s.dispatchEvent(new Event('change'))")
Sleep 600
check("locked control is not changed", MainGui["FieldPattern3"].Text = "Snake" && !hasCall("save:FieldPattern3=Squares"))
js(q('[data-ctl=\"StockingsCheck\"]') ".disabled=false;" q('[data-ctl=\"StockingsCheck\"]') ".click()")
Sleep 600
check("locked Beesmas switch is not changed", MainGui["StockingsCheck"].Value = 0)
mark := calls.Length
js("chrome.webview.postMessage({type:'set', name:'StartButton', value:1})")
Sleep 400
check("unknown control name ignored", calls.Length = mark)

js("document.getElementById('btnStart').click()")
check("Start button -> start()", called("start"))
MainGui["state"].Text := "Gathering: Rose"
check("status change pushed to page", waitFor(() => js("document.getElementById('statusText').textContent") = '"Gathering: Rose"'))

ModernUI.Close()
check("close cleans up", !ModernUI.gui && !ModernUI.core)
finish()
