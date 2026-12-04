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
nm_FieldSelect1(c?, *) => log("FieldSelect1:" (IsSet(c) ? c.Text : "refresh"))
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
; Natro's Copy/Paste gather settings, used to move fields up when one is removed
copied := Map("field", "")
nm_CopyGatherSettings(c, *) => (copied["field"] := MainGui["FieldName" SubStr(c.Name, -1)].Text, log("copy:" SubStr(c.Name, -1)))
nm_PasteGatherSettings(c, *) => (MainGui["FieldName" SubStr(c.Name, -1)].Text := copied["field"], log("paste:" SubStr(c.Name, -1) "=" copied["field"]))
; Boost, Quests, Settings and Planters handlers just record "function:control"
hit(f, c) => log(f ":" (IsObject(c) ? c.Name : ""))
nm_FieldBooster(c := "", *) => hit(A_ThisFunc, c)
nm_FieldBoosterMins(c := "", *) => hit(A_ThisFunc, c)
nm_BoostChaserCheck(c := "", *) => hit(A_ThisFunc, c)
nm_autoFieldBoostGui(c := "", *) => hit(A_ThisFunc, c)
nm_BoostedFieldSelectButton(c := "", *) => hit(A_ThisFunc, c)
nm_HotbarWhile(c := "", *) => hit(A_ThisFunc, c)
nm_HotbarTimeUpDown(c := "", *) => hit(A_ThisFunc, c)
nm_hotbarMaxUpDown(c := "", *) => hit(A_ThisFunc, c)
ba_setShrineData(c := "", *) => hit(A_ThisFunc, c)
ba_AddShrineItemButton(c := "", *) => hit(A_ThisFunc, c)
ba_AddShrineItem(c := "", *) => hit(A_ThisFunc, c)
nm_ShrineIndexOption(c := "", *) => hit(A_ThisFunc, c)
nm_StickerStackCheck(c := "", *) => hit(A_ThisFunc, c)
nm_StickerStackMode(c := "", *) => hit(A_ThisFunc, c)
nm_StickerStackTimer(c := "", *) => hit(A_ThisFunc, c)
nm_StickerStackItem(c := "", *) => hit(A_ThisFunc, c)
nm_StickerStackSkins(c := "", *) => hit(A_ThisFunc, c)
nm_StickerStackModeHelp(c := "", *) => hit(A_ThisFunc, c)
nm_StickerStackItemHelp(c := "", *) => hit(A_ThisFunc, c)
nm_StickerStackSkinsHelp(c := "", *) => hit(A_ThisFunc, c)
nm_StickerPrinterCheck(c := "", *) => hit(A_ThisFunc, c)
nm_StickerPrinterEgg(c := "", *) => hit(A_ThisFunc, c)
nm_PolarQuestCheck(c := "", *) => hit(A_ThisFunc, c)
nm_BlackQuestCheck(c := "", *) => hit(A_ThisFunc, c)
nm_BuckoQuestCheck(c := "", *) => hit(A_ThisFunc, c)
nm_RileyQuestCheck(c := "", *) => hit(A_ThisFunc, c)
nm_QuestGatherReturnBy(c := "", *) => hit(A_ThisFunc, c)
nm_HiveBees(c := "", *) => hit(A_ThisFunc, c)
nm_ClaimMethod(c := "", *) => hit(A_ThisFunc, c)
nm_ResetFieldDefaultGUI(c := "", *) => hit(A_ThisFunc, c)
nm_saveKeyDelay(c := "", *) => hit(A_ThisFunc, c)
nm_testReconnect(c := "", *) => hit(A_ThisFunc, c)
nm_ServerLink(c := "", *) => hit(A_ThisFunc, c)
nm_ReconnectMethod(c := "", *) => hit(A_ThisFunc, c)
nm_setReconnectInterval(c := "", *) => hit(A_ThisFunc, c)
nm_setReconnectHour(c := "", *) => hit(A_ThisFunc, c)
nm_setReconnectMin(c := "", *) => hit(A_ThisFunc, c)
nm_UpdateDetectedApplication(c := "", *) => hit(A_ThisFunc, c)
nm_moveSpeed(c := "", *) => hit(A_ThisFunc, c)
nm_MoveMethod(c := "", *) => hit(A_ThisFunc, c)
nm_SprinklerType(c := "", *) => hit(A_ThisFunc, c)
nm_ConvertBalloon(c := "", *) => hit(A_ThisFunc, c)
nm_ReleaseChannel(c := "", *) => hit(A_ThisFunc, c)
nm_HotkeyGUI(c := "", *) => hit(A_ThisFunc, c)
ba_planterSwitch(c := "", *) => hit(A_ThisFunc, c)
ba_showPlanterTimers(c := "", *) => hit(A_ThisFunc, c)
nm_NectarPreset(c := "", *) => hit(A_ThisFunc, c)
nm_NectarPriority(c := "", *) => hit(A_ThisFunc, c)
nm_NectarMinPercent(c := "", *) => hit(A_ThisFunc, c)
ba_AutoHarvestSwitch_(c := "", *) => hit(A_ThisFunc, c)
ba_HarvestFullGrownSwitch_(c := "", *) => hit(A_ThisFunc, c)
ba_gotoPlanterFieldSwitch_(c := "", *) => hit(A_ThisFunc, c)
ba_gatherFieldSippingSwitch_(c := "", *) => hit(A_ThisFunc, c)
ba_harvestInterval(c := "", *) => hit(A_ThisFunc, c)
ba_maxAllowedPlantersSwitch(c := "", *) => hit(A_ThisFunc, c)
mp_SaveConfig(c := "", *) => hit(A_ThisFunc, c)
mp_Slot1ChangeLeft(c := "", *) => hit(A_ThisFunc, c)
mp_Slot1ChangeRight(c := "", *) => hit(A_ThisFunc, c)
mp_Slot2ChangeLeft(c := "", *) => hit(A_ThisFunc, c)
mp_Slot2ChangeRight(c := "", *) => hit(A_ThisFunc, c)
mp_Slot3ChangeLeft(c := "", *) => hit(A_ThisFunc, c)
mp_Slot3ChangeRight(c := "", *) => hit(A_ThisFunc, c)
mp_MPuffMode(c := "", *) => hit(A_ThisFunc, c)
mp_MPlanterGatherSwitch_(c := "", *) => hit(A_ThisFunc, c)
nm_MHarvestInterval(c := "", *) => hit(A_ThisFunc, c)
ShrineItem1 := "Blueberry", ShrineItem2 := "None", AddShrineItem := 0, beesmasActive := 0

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
for n in ["BlenderAdd1", "BlenderAdd2", "BlenderAdd3", "CopyGather1", "CopyGather2", "CopyGather3", "PasteGather1", "PasteGather2", "PasteGather3"]
	MainGui.Add("Button", "v" n, "Add")
updown := Map("FieldPatternSize", "1-5 ", "FieldPatternReps", "1-9", "FieldRotateTimes", "1-4", "FieldUntilPack", "1-20", "FieldSprinklerDist", "1-10"
	, "SnailTime", "1-4", "ChickTime", "1-4", "ChickLevel", "3-25", "FieldBoosterMins", "0-12", "HotbarTime", "1-99999", "HotbarMax", "1-100"
	, "ShrineAmount", "1-999", "ShrineIndex", "1-999", "StickerStackTimer", "900-86400", "QuestGatherMins", "1-999", "HiveSlot", "1-6"
	, "KeyDelay", "0-9999", "NminPercent", "1-9", "MaxAllowedPlanters", "0-3")
start_values := Map("FieldPatternSize", 3, "FieldUntilPack", 19, "ChickLevel", 7, "FieldBoosterMins", 3, "HotbarTime", 60, "HotbarMax", 50
	, "ShrineAmount", 25, "ShrineIndex", 1, "StickerStackTimer", 900, "QuestGatherMins", 5, "HiveSlot", 6, "KeyDelay", 0, "NminPercent", 7)
ddl := Map("HotbarWhile", ["Never", "Always", "Microconverter"], "MSlotCyclePlanter", ["", "Petal", "Paper"]
	, "MSlotCycleField", ["", "Rose", "Clover"], "MSlotCycleAutoFull", ["Full", "Timed"])
for name in ModernUI.Handlers() {
	try {
		MainGui[name]
		continue ; already created above
	}
	key := RegExReplace(RegExReplace(name, "\d"), "UpDown$")
	if RegExMatch(name, "(Left|Right|Button|Help)$|^(MemoryMatchOptions|ShrineAdd\d|ShrineAddSlot|HotkeyGUI|RefreshDetectedApplication)$")
		MainGui.Add("Button", "v" name, name)
	else if RegExMatch(name, "^(FieldUntilMins\d|MondoSecs|MonsterRespawnTime|SnailHealthEdit|ChickHealthEdit|ConvertMins|HiveBees|Reconnect(Interval|Hour|Min)|HarvestInterval)$")
		MainGui.Add("Edit", "number v" name, name = "MonsterRespawnTime" ? "0" : "15")
	else if RegExMatch(name, "^(PrivServer|MoveSpeedNum)$")
		MainGui.Add("Edit", "v" name, name = "MoveSpeedNum" ? "28" : "")
	else if (name = "PlanterMode")
		MainGui.Add("Slider", "Range0-2 v" name, 2)
	else if ddl.Has(key)
		MainGui.Add("DropDownList", "v" name, ddl[key]).Text := ddl[key][1]
	else if updown.Has(key) {
		MainGui.Add("Edit", "w40")
		; -16 (no UDS_SETBUDDYINT) matches Natro for the UpDowns that sit next to a label
		MainGui.Add("UpDown", "-16 Range" updown[key] " v" name, start_values.Has(key) ? start_values[key] : 2)
	} else
		MainGui.Add("CheckBox", "v" name)
}
; every read-only label the menu shows
for name in ModernUI.Displays() {
	try {
		MainGui[name]
		continue
	}
	MainGui.Add("Text", "v" name, name = "FieldBoosterMins" ? "15" : name = "FieldBooster1" ? "Blue" : "-")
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
MainGui["FieldName3"].Text := "Rose"
ModernUI.Push(true)
js(q('[data-remove=\"2\"]') ".click()")
check("gather: remove field 2 -> field 3 moves up", called("FieldSelect3:None") && MainGui["FieldName2"].Text = "Rose" && MainGui["FieldName3"].Text = "None")
check("gather: emptied row is hidden", waitFor(() => js(q('[data-field=\"3\"]') ".classList.contains('hidden')") = "true"))
js(q('[data-remove=\"1\"]') ".click()")
check("gather: remove field 1 -> field 2 moves up", called("FieldSelect2:None") && MainGui["FieldName1"].Text = "Rose" && hasCall("FieldSelect1:refresh"))
js(q('[data-remove=\"1\"]') ".click()")
check("gather: removing the last field turns gathering off", waitFor(() => ModernUI.GatherOff())
	&& waitFor(() => js(q('.empty-card') ".classList.contains('hidden')") = "false"))
js("document.getElementById('railAdd').click()")
check("gather: + turns gathering back on", waitFor(() => !ModernUI.GatherOff()) && waitFor(() => js(q('[data-field=\"1\"]') ".classList.contains('hidden')") = "false"))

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
check("collect: Beesmas pill named from GUI", js(q('.pill[data-pill=\"c-beesmas\"]') ".textContent") = '"Beesmas"')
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

; --- Boost ---
js(q('[data-click=\"FB1Right\"]') ".click()")
check("boost: field booster > -> nm_FieldBooster", called("nm_FieldBooster:FB1Right"))
js(q('[data-ctl=\"FieldBoosterMinsUpDown\"] [data-step=\"1\"]') ".click()")
check("boost: spacing stepper -> UpDown + handler", called("nm_FieldBoosterMins:FieldBoosterMinsUpDown") && MainGui["FieldBoosterMinsUpDown"].Value = 4)
js("var s=" q('select[data-ctl=\"HotbarWhile2\"]') "; s.value='Always'; s.dispatchEvent(new Event('change'))")
check("boost: hotbar slot 2 -> DDL + nm_HotbarWhile", called("nm_HotbarWhile:HotbarWhile2") && MainGui["HotbarWhile2"].Text = "Always")

; --- Quests ---
js(q('[data-ctl=\"PolarQuestCheck\"]') ".click()")
check("quests: polar quest -> nm_PolarQuestCheck", called("nm_PolarQuestCheck:PolarQuestCheck") && MainGui["PolarQuestCheck"].Value = 1)
js(q('[data-ctl=\"HoneyQuestCheck\"]') ".click()")
check("quests: honey quest -> nm_saveConfig", called("save:HoneyQuestCheck=1"))

; --- Planters ---
js(q('[data-tab=\"planters\"]') ".click()")
js(q('[data-ctl=\"PlanterMode\"] [data-v=\"1\"]') ".click()")
check("planters: Manual -> Slider 1 + ba_planterSwitch", called("ba_planterSwitch:PlanterMode") && MainGui["PlanterMode"].Value = 1)
js("var s=" q('select[data-ctl=\"MSlot1Cycle1Planter\"]') "; s.value='Paper'; s.dispatchEvent(new Event('change'))")
check("planters: slot 1 planter -> DDL + mp_SaveConfig", called("mp_SaveConfig:MSlot1Cycle1Planter") && MainGui["MSlot1Cycle1Planter"].Text = "Paper")
js(q('[data-ctl=\"PlanterMode\"] [data-v=\"2\"]') ".click()")
check("planters: Automatic -> Slider 2", waitFor(() => MainGui["PlanterMode"].Value = 2))
js(q('[data-ctl=\"N1minPercentUpDown\"] [data-step=\"-1\"]') ".click()")
check("planters: nectar min % -> nm_NectarMinPercent", called("nm_NectarMinPercent:N1minPercentUpDown") && MainGui["N1minPercentUpDown"].Value = 6)

; --- Settings ---
js(q('[data-tab=\"settings\"]') ".click()")
js(q('[data-ctl=\"HiveSlot\"] [data-v=\"5\"]') ".click()")
check("settings: hive slot -> UpDown + save", called("save:HiveSlot=5") && MainGui["HiveSlot"].Value = 5)
js("var p=" q('[data-ctl=\"PrivServer\"]') "; p.value='https://www.roblox.com/share?code=abc&type=Server'; p.dispatchEvent(new Event('change'))")
check("settings: private server text -> Edit + nm_ServerLink", called("nm_ServerLink:PrivServer") && InStr(MainGui["PrivServer"].Text, "code=abc"))
js(q('[data-click=\"MMRight\"]') ".click()")
check("settings: move method > -> nm_MoveMethod", called("nm_MoveMethod:MMRight"))

; --- search ---
js("document.getElementById('btnSearch').click(); var i=document.getElementById('searchInput'); i.value='hive slot'; i.dispatchEvent(new Event('input')); document.querySelector('.result').click()")
check("search: finds a setting and opens its page", waitFor(() => js(q('.page[data-page=\"s-game\"]') ".classList.contains('hidden')") = "false"
	&& js(q('.pane[data-pill=\"s-join\"]') ".classList.contains('hidden')") = "false"))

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
