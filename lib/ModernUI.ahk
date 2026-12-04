/*
This file is part of Adaption, a fork of Natro Macro (https://github.com/NatroTeam/NatroMacro).
Licensed under the GNU General Public License v3.0. See LICENSE.md and FORK_NOTICE.md.

ModernUI: the new HTML/CSS menu, hosted in a Microsoft Edge WebView2 window.

How it works
- The classic Natro GUI (MainGui) stays the single source of truth. This window is a remote control for it:
  every change from the web page is written into the matching MainGui control, and then that control's own
  Natro handler is called (nm_saveConfig, nm_FieldSelect1, ...). Saving, side effects and validation all stay
  exactly as in Natro.
- The page is served from the ui\ folder through a WebView2 virtual host (https://adaption.example/).
- Messages are JSON in both directions:
    page -> AHK  {type:"ready"} | {type:"set", name, value} | {type:"click", name} | {type:"action", name} | {type:"classic"}
                 | {type:"removeField", slot} | {type:"gatherOn"}
    AHK -> page  {type:"state", ...snapshot of the controls...}
  AHK re-sends the snapshot every second (only when something changed), so edits made in the classic GUI show up too.
- Only controls listed in ModernUI.Handlers() can be changed, and only while MainGui has them enabled
  (Natro disables them while the macro runs).
- Only one menu is on screen at a time. The menu used last opens at startup (settings\adaption.ini, [Menu]
  UseNewMenu, default 1 = new menu). While the new menu is open the classic window is hidden, and closing the
  new menu then closes the macro, like closing the classic window does.
*/

; WebView2.ahk includes "..\ComVar.ahk" and "..\Promise.ahk" relative to the current #Include directory,
; so switch to lib\WebView2 while including it and switch back afterwards.
#Include "%A_ScriptDir%\..\lib\WebView2"
#Include "WebView2.ahk"
#Include "%A_ScriptDir%\..\lib"

class ModernUI {
	static Host := "adaption.example"
	static DataDir := "" ; WebView2 profile folder; empty = settings\webview2 (git-ignored)
	static gui := "", ctrl := "", core := "", ready := false, last := "", timer := ""

	; Control names the page is allowed to change, mapped to the Natro handler that saves them.
	; (Same handler Natro attaches to that control with OnEvent in natro_macro.ahk.)
	static Handlers() {
		static m := ""
		if m
			return m
		m := Map()
		; --- Gather tab ---
		loop 3 {
			i := A_Index
			m["FieldName" i] := %"nm_FieldSelect" i%
			for k in ["FieldPattern", "FieldPatternReps", "FieldPatternShift", "FieldPatternInvertFB", "FieldPatternInvertLR"
				, "FieldDriftCheck", "FieldRotateTimes", "FieldUntilMins", "FieldSprinklerDist"]
				m[k i] := nm_saveConfig
			m["FieldPatternSize" i "UpDown"] := nm_FieldPatternSize
			m["FieldUntilPack" i "UpDown"] := nm_FieldUntilPack
			for side in ["Left", "Right"] {
				m["FRD" i side] := nm_FieldRotateDirection
				m["FRT" i side] := nm_FieldReturnType
				m["FSL" i side] := nm_FieldSprinklerLoc
			}
		}
		; --- Collect/Kill tab: plain checkboxes and edits saved by nm_saveConfig ---
		for k in ["ClockCheck", "MondoBuffCheck", "MondoSecs", "AntPassCheck", "HoneystormCheck"
			, "NormalMemoryMatchCheck", "MegaMemoryMatchCheck", "ExtremeMemoryMatchCheck"
			, "HoneyDisCheck", "TreatDisCheck", "BlueberryDisCheck", "StrawberryDisCheck", "CoconutDisCheck"
			, "RoyalJellyDisCheck", "GlueDisCheck", "RoboPassCheck"
			, "BeesmasGatherInterruptCheck", "StockingsCheck", "WreathCheck", "FeastCheck", "RBPDelevelCheck", "GingerbreadCheck"
			, "SnowMachineCheck", "CandlesCheck", "WinterMemoryMatchCheck", "SamovarCheck", "LidArtCheck", "GummyBeaconCheck"
			, "BugrunInterruptCheck", "StingerDailyBonusCheck"
			, "KingBeetleCheck", "TunnelBearCheck", "StumpSnailCheck", "CommandoCheck", "KingBeetleBabyCheck", "TunnelBearBabyCheck"]
			m[k] := nm_saveConfig
		for bug in ["Ladybugs", "RhinoBeetles", "Spider", "Mantis", "Scorpions", "Werewolf"]
			m["Bugrun" bug "Check"] := m["Bugrun" bug "Loot"] := nm_saveConfig
		; --- Collect/Kill tab: controls with their own handlers ---
		m["MALeft"] := m["MARight"] := nm_MondoAction
		m["MLDLeft"] := m["MLDRight"] := nm_MondoLootDirection
		m["APALeft"] := m["APARight"] := nm_AntPassAction
		m["AntPassBuyCheck"] := nm_AntPassBuyCheck
		m["NightMemoryMatchCheck"] := nm_NightMemoryMatchCheck
		m["MemoryMatchOptions"] := nm_MemoryMatchOptions
		m["BugRunCheck"] := nm_BugrunCheck
		m["MonsterRespawnTime"] := nm_MonsterRespawnTime
		m["StingerCheck"] := nm_saveStingers
		for field, name in Map("Clover", "Clover", "Spider", "Spider", "Cactus", "Cactus", "Rose", "Rose"
			, "MountainTop", "Mountain Top", "Pepper", "Pepper")
			m["Stinger" field "Check"] := LowBeesHandler.Bind(name)
		m["CocoCrabCheck"] := nm_CocoCrabCheck
		m["KingBeetleAmuletMode"] := m["ShellAmuletMode"] := nm_saveAmulet
		m["ChickLevel"] := m["ChickHealthEdit"] := nm_setChickHealth
		m["SnailHealthEdit"] := nm_setSnailHealth
		m["SnailTimeUpDown"] := nm_SnailTime
		m["ChickTimeUpDown"] := nm_ChickTime
		; --- Boost tab ---
		loop 3
			m["FB" A_Index "Left"] := m["FB" A_Index "Right"] := nm_FieldBooster
		m["FieldBoosterMinsUpDown"] := nm_FieldBoosterMins
		m["BoostChaserCheck"] := nm_BoostChaserCheck
		m["AutoFieldBoostButton"] := nm_autoFieldBoostGui
		m["BoostedFieldSelectButton"] := nm_BoostedFieldSelectButton
		loop 6 {
			i := A_Index + 1
			m["HotbarWhile" i] := nm_HotbarWhile
			m["HotbarTime" i] := nm_HotbarTimeUpDown
			m["HotbarMax" i] := nm_hotbarMaxUpDown
		}
		m["ShrineAdd1"] := m["ShrineAdd2"] := ba_setShrineData
		m["ShrineLeft"] := m["ShrineRight"] := ba_AddShrineItemButton
		m["ShrineAddSlot"] := ba_AddShrineItem
		m["ShrineIndexOption"] := nm_ShrineIndexOption
		m["ShrineAmount"] := m["ShrineIndex"] := NoHandler ; read when the item is added
		m["StickerStackCheck"] := nm_StickerStackCheck
		m["SSMLeft"] := m["SSMRight"] := nm_StickerStackMode
		m["StickerStackTimer"] := nm_StickerStackTimer
		m["SSILeft"] := m["SSIRight"] := nm_StickerStackItem
		m["StickerStackHive"] := m["StickerStackCub"] := m["StickerStackVoucher"] := nm_StickerStackSkins
		m["StickerStackModeHelp"] := nm_StickerStackModeHelp
		m["StickerStackItemHelp"] := nm_StickerStackItemHelp
		m["StickerStackSkinsHelp"] := nm_StickerStackSkinsHelp
		m["StickerPrinterCheck"] := nm_StickerPrinterCheck
		m["SPELeft"] := m["SPERight"] := nm_StickerPrinterEgg
		; --- Quests tab ---
		for k in ["PolarQuestGatherInterruptCheck", "HoneyQuestCheck", "BrownQuestCheck", "QuestBoostCheck", "QuestGatherMins"]
			m[k] := nm_saveConfig
		m["PolarQuestCheck"] := nm_PolarQuestCheck
		m["BlackQuestCheck"] := nm_BlackQuestCheck
		m["BuckoQuestCheck"] := m["BuckoQuestGatherInterruptCheck"] := nm_BuckoQuestCheck
		m["RileyQuestCheck"] := m["RileyQuestGatherInterruptCheck"] := nm_RileyQuestCheck
		m["QGRBLeft"] := m["QGRBRight"] := nm_QuestGatherReturnBy
		; --- Settings tab (the classic window's theme/transparency/always-on-top and "Reset All" are left out) ---
		for k in ["HiveSlot", "PublicFallback", "NewWalk", "ConvertMins", "DisableToolUse"]
			m[k] := nm_saveConfig
		m["HiveBees"] := nm_HiveBees
		m["CMLeft"] := m["CMRight"] := nm_ClaimMethod
		m["ResetFieldDefaultsButton"] := nm_ResetFieldDefaultGUI
		m["KeyDelay"] := nm_saveKeyDelay
		m["TestReconnectButton"] := nm_testReconnect
		m["PrivServer"] := nm_ServerLink
		m["RMLeft"] := m["RMRight"] := nm_ReconnectMethod
		m["ReconnectInterval"] := nm_setReconnectInterval
		m["ReconnectHour"] := nm_setReconnectHour
		m["ReconnectMin"] := nm_setReconnectMin
		m["RefreshDetectedApplication"] := nm_UpdateDetectedApplication
		m["MoveSpeedNum"] := nm_moveSpeed
		m["MMLeft"] := m["MMRight"] := nm_MoveMethod
		m["STLeft"] := m["STRight"] := nm_SprinklerType
		m["CBLeft"] := m["CBRight"] := nm_ConvertBalloon
		m["RCLeft"] := m["RCRight"] := nm_ReleaseChannel
		m["HotkeyGUI"] := nm_HotkeyGUI ; Misc tab: opens the hotkey window
		; --- Planters tab: mode ---
		m["PlanterMode"] := ba_planterSwitch
		m["TimersButton"] := ba_showPlanterTimers
		; automatic mode
		m["NPLeft"] := m["NPRight"] := nm_NectarPreset
		loop 5 {
			m["NP" A_Index "Left"] := m["NP" A_Index "Right"] := nm_NectarPriority
			m["N" A_Index "minPercentUpDown"] := nm_NectarMinPercent
		}
		m["AutomaticHarvestInterval"] := ba_AutoHarvestSwitch_
		m["HarvestFullGrown"] := ba_HarvestFullGrownSwitch_
		m["gotoPlanterField"] := ba_gotoPlanterFieldSwitch_
		m["gatherFieldSipping"] := ba_gatherFieldSippingSwitch_
		m["HarvestInterval"] := ba_harvestInterval
		m["MaxAllowedPlanters"] := ba_maxAllowedPlantersSwitch
		for k in ["PlasticPlanterCheck", "CandyPlanterCheck", "BlueClayPlanterCheck", "RedClayPlanterCheck", "TackyPlanterCheck"
			, "PesticidePlanterCheck", "HeatTreatedPlanterCheck", "HydroponicPlanterCheck", "PetalPlanterCheck", "PlanterOfPlentyCheck"
			, "PaperPlanterCheck", "TicketPlanterCheck"
			, "DandelionFieldCheck", "SunflowerFieldCheck", "MushroomFieldCheck", "BlueFlowerFieldCheck", "CloverFieldCheck"
			, "SpiderFieldCheck", "StrawberryFieldCheck", "BambooFieldCheck", "PineappleFieldCheck", "StumpFieldCheck"
			, "CactusFieldCheck", "PumpkinFieldCheck", "PineTreeFieldCheck", "RoseFieldCheck", "MountainTopFieldCheck"
			, "CoconutFieldCheck", "PepperFieldCheck", "ConvertFullBagHarvest", "GatherPlanterLoot"]
			m[k] := nm_saveConfig
		; manual mode: 3 slots x 9 cycles
		loop 3 {
			s := A_Index
			loop 9
				for k in ["Planter", "Field", "Glitter", "AutoFull"]
					m["MSlot" s "Cycle" A_Index k] := mp_SaveConfig
			m["MSlot" s "Left"] := %"mp_Slot" s "ChangeLeft"%
			m["MSlot" s "Right"] := %"mp_Slot" s "ChangeRight"%
			m["MPuffMode" s] := m["MPlanterGather" s] := mp_SaveConfig
		}
		m["MPuffModeA"] := mp_MPuffMode
		m["MPlanterGatherA"] := mp_MPlanterGatherSwitch_
		m["MConvertFullBagHarvest"] := m["MGatherPlanterLoot"] := mp_SaveConfig
		m["MHILeft"] := m["MHIRight"] := nm_MHarvestInterval
		return m
		LowBeesHandler(name, c) => lowBees(name, c, "")
		NoHandler(*) => 0
	}

	; Script variables (not controls) the page needs to show, e.g. which item a Wind Shrine slot holds.
	static Globals := ["ShrineItem1", "ShrineItem2", "AddShrineItem", "beesmasActive"]

	; Read-only labels sent to the page, mapped to the control whose Enabled state locks them.
	static Displays() {
		static m := ""
		if m
			return m
		m := Map()
		loop 3 {
			i := A_Index
			m["FieldPatternSize" i] := "FieldPatternSize" i "UpDown"
			m["FieldUntilPack" i] := "FieldUntilPack" i "UpDown"
			m["FieldRotateDirection" i] := "FRD" i "Left"
			m["FieldReturnType" i] := "FRT" i "Left"
			m["FieldSprinklerLoc" i] := "FSL" i "Left"
		}
		for k, v in Map("MondoAction", "MALeft", "MondoLootDirection", "MLDLeft", "AntPassAction", "APALeft"
			, "BeesmasGroupBox", "BeesmasGatherInterruptCheck", "SnailTimeText", "SnailTimeUpDown", "ChickTimeText", "ChickTimeUpDown"
			, "KingBeetleAmuletModeText", "KingBeetleAmuletMode", "ShellAmuletModeText", "ShellAmuletMode"
			, "SnailHealthText", "SnailHealthEdit", "ChickHealthText", "ChickHealthEdit"
			, "BlenderData1", "BlenderAdd1", "BlenderData2", "BlenderAdd2", "BlenderData3", "BlenderAdd3"
			; Boost
			, "FieldBooster1", "FB1Left", "FieldBooster2", "FB2Left", "FieldBooster3", "FB3Left", "FieldBoosterMins", "FieldBoosterMinsUpDown"
			, "ShrineData1", "ShrineAdd1", "ShrineData2", "ShrineAdd2"
			, "StickerStackModeText", "SSMLeft", "StickerStackItem", "SSILeft", "StickerPrinterEgg", "SPELeft"
			; Quests
			, "QuestGatherReturnBy", "QGRBLeft", "PolarQuestProgress", "PolarQuestCheck", "HoneyQuestProgress", "HoneyQuestCheck"
			, "BlackQuestProgress", "BlackQuestCheck", "BrownQuestProgress", "BrownQuestCheck"
			, "BuckoQuestProgress", "BuckoQuestCheck", "RileyQuestProgress", "RileyQuestCheck"
			; Settings
			, "ClaimMethod", "CMLeft", "ReconnectMethod", "RMLeft", "DetectedApplicationText", "RefreshDetectedApplication"
			, "MoveMethod", "MMLeft", "SprinklerType", "STLeft", "ConvertBalloon", "CBLeft", "ReleaseChannel", "RCLeft"
			; Planters
			, "NPreset", "NPLeft", "MHarvestInterval", "MHILeft"
			, "MSlot1CycleNo", "MSlot1Left", "MSlot2CycleNo", "MSlot2Left", "MSlot3CycleNo", "MSlot3Left")
			m[k] := v
		loop 5
			m["N" A_Index "priority"] := "NP" A_Index "Left", m["N" A_Index "minPercent"] := "N" A_Index "minPercentUpDown"
		loop 6 {
			i := A_Index + 1
			m["HBText" i] := "HotbarWhile" i, m["HBTimeText" i] := "HotbarTime" i, m["HBConditionText" i] := "HotbarMax" i
		}
		return m
	}

	static Open(*) {
		if this.gui {
			this.gui.Show()
			return
		}
		if !FileExist(A_WorkingDir "\ui\index.html") {
			MsgBox "The new menu's files are missing (ui\index.html).`nRe-download " ForkName " and try again.", ForkName, 0x40010
			return
		}
		g := Gui("+Resize +MinSize560x400", ForkName)
		g.BackColor := "EEF0F3"
		g.OnEvent("Close", (*) => this._UserClosed())
		g.OnEvent("Size", (gui, minMax, *) => (minMax != -1 && this.ctrl) && this.ctrl.Fill())
		g.Show("w660 h470")
		this.gui := g
		try WebView2.CreateControllerAsync(g.Hwnd, , this.DataDir || A_WorkingDir "\settings\webview2")
			.then(c => this._OnCreated(c), e => this._OnError(e))
		catch as e ; e.g. WebView2Loader.dll or the runtime is missing
			this._OnError(e)
	}

	static Close() {
		if this.timer
			SetTimer this.timer, 0
		try this.ctrl.Close()
		try this.gui.Destroy()
		this.gui := this.ctrl := this.core := this.timer := "", this.ready := false, this.last := ""
	}

	; ---- which menu is on screen ----
	static IniFile => A_WorkingDir "\settings\adaption.ini"

	; true if the new menu should open at startup (the menu used last; new menu by default)
	static Preferred() {
		try return IniRead(this.IniFile, "Menu", "UseNewMenu", 1) = 1
		return true
	}

	; Called once the classic GUI has finished loading (natro_macro.ahk).
	static Startup() {
		if this.Preferred() {
			this.Open()
			if this.gui
				return
		}
		MainGui.Show()
	}

	; "New Menu" button on the classic window
	static ShowNew(*) {
		try IniWrite 1, this.IniFile, "Menu", "UseNewMenu"
		this.Open()
		if this.gui
			MainGui.Hide()
	}

	; "Classic menu" link in the new menu
	static ShowClassic() {
		try IniWrite 0, this.IniFile, "Menu", "UseNewMenu"
		MainGui.Show()
		this.Close()
	}

	static _UserClosed() {
		if !DllCall("IsWindowVisible", "ptr", MainGui.Hwnd) ; new menu was the only window: close the macro
			ExitApp
		this.Close()
	}

	static _OnError(e) {
		msg := (e is Error) ? e.Message : String(e)
		this.Close()
		try MainGui.Show() ; fall back to the classic menu
		MsgBox "The new menu couldn't start.`n`n" msg "`n`nIt needs the Microsoft Edge WebView2 Runtime (built into Windows 11)."
			. "`nThe classic menu still works.", ForkName, 0x40010
	}

	static _OnCreated(ctrl) {
		if !this.gui ; window was closed while WebView2 was starting
			return ctrl.Close()
		try {
			this.ctrl := ctrl
			ctrl.Fill()
			core := this.core := ctrl.CoreWebView2
			s := core.Settings
			s.AreDevToolsEnabled := false
			s.AreDefaultContextMenusEnabled := false
			s.IsStatusBarEnabled := false
			core.SetVirtualHostNameToFolderMapping(this.Host, A_WorkingDir "\ui", WebView2.HOST_RESOURCE_ACCESS_KIND.DENY_CORS)
			core.add_WebMessageReceived((sender, args) => this._OnMessage(args))
			core.Navigate("https://" this.Host "/index.html")
		} catch as e
			this._OnError(e)
	}

	static _OnMessage(args) {
		try msg := JSON.parse(args.WebMessageAsJson)
		catch
			return
		if !(msg is Map) || !msg.Has("type")
			return
		; Run outside the WebView2 callback: some Natro handlers open a MsgBox, which must not block the event.
		SetTimer(() => this._Handle(msg), -1)
	}

	static _Handle(msg) {
		switch msg["type"] {
			case "ready":
				this.ready := true
				this.Push(true)
				if !this.timer
					SetTimer(this.timer := ObjBindMethod(this, "Push"), 1000)
			case "set":
				this._Set(msg.Get("name", ""), msg.Get("value", ""))
			case "click":
				this._Click(msg.Get("name", ""))
			case "action":
				this._Action(msg.Get("name", ""))
			case "classic":
				this.ShowClassic()
			case "removeField":
				this.RemoveField(msg.Get("slot", 0))
			case "gatherOn":
				this.SetGatherOff(false)
				this.Push(true)
		}
	}

	; ---- gathering on/off and removing fields ----
	; Natro always gathers in field 1. Removing the last field turns gathering off instead (settings\adaption.ini,
	; [Gather] Off); nm_GoGather skips gathering while it's off. Adding a field turns it back on.
	static _gatherOff := ""
	static GatherOff() {
		if (this._gatherOff = "")
			try this._gatherOff := IniRead(this.IniFile, "Gather", "Off", 0) = 1
			catch
				this._gatherOff := false
		return this._gatherOff
	}
	static SetGatherOff(off) {
		this._gatherOff := off ? true : false
		try IniWrite off ? 1 : 0, this.IniFile, "Gather", "Off"
	}

	; Removes gather field n. The fields after it move up one place and keep their own settings
	; (through Natro's Copy/Paste gather settings), and the last one becomes None.
	static RemoveField(n) {
		if !IsInteger(n) || (n < 1) || (n > 3) || !MainGui["FieldName" n].Enabled
			return this.Push(true)
		last := 1
		loop 2
			if (MainGui["FieldName" (A_Index + 1)].Text != "None")
				last := A_Index + 1
		if (n > last)
			return this.Push(true)
		if (last = 1) {
			this.SetGatherOff(true)
			return this.Push(true)
		}
		saved := ClipboardAll()
		try loop last - n {
			j := n + A_Index - 1
			nm_CopyGatherSettings(MainGui["CopyGather" (j + 1)])
			nm_PasteGatherSettings(MainGui["PasteGather" j])
		}
		A_Clipboard := saved
		MainGui["FieldName" last].Text := "None"
		%"nm_FieldSelect" last%(MainGui["FieldName" last])
		if (n = 1)
			nm_FieldSelect1() ; refresh the current field label
		this.Push(true)
	}

	static _Control(name) {
		if !this.Handlers().Has(name)
			return 0
		try return MainGui[name]
		return 0
	}

	static _Set(name, value) {
		if !(c := this._Control(name)) || !c.Enabled
			return this.Push(true)
		switch c.Type {
			case "DDL":
				for i, item in ControlGetItems(c)
					if (item = value) {
						c.Choose(i)
						break
					}
			case "CheckBox":
				c.Value := value ? 1 : 0
			case "UpDown", "Slider":
				if !IsNumber(value) || (value < 0)
					return this.Push(true)
				c.Value := Integer(value)
			case "Edit":
				if ControlGetStyle(c) & 0x2000 { ; ES_NUMBER
					if !IsNumber(value) || (value < 0)
						return this.Push(true)
					c.Value := Integer(value)
				} else
					c.Value := SubStr(String(value), 1, 2000)
			default:
				return this.Push(true)
		}
		this.Handlers()[name](c)
		this.Push(true)
	}

	static _Click(name) {
		if (c := this._Control(name)) && c.Enabled && (c.Type = "Button")
			this.Handlers()[name](c)
		this.Push(true)
	}

	static _Action(name) {
		switch name {
			case "start":
				if MainGui["StartButton"].Enabled
					SetTimer start, -50
			case "pause":
				if MainGui["PauseButton"].Enabled
					nm_Pause()
			case "stop":
				if MainGui["StopButton"].Enabled
					stop()
		}
	}

	; Every allow-listed control and display label, as {name: {value, enabled, options?}}.
	static Snapshot() {
		controls := Map()
		for name in this.Handlers() {
			try c := MainGui[name]
			catch
				continue
			o := Map("enabled", c.Enabled ? 1 : 0, "visible", c.Visible ? 1 : 0)
			switch c.Type {
				case "CheckBox", "UpDown", "Slider": o["value"] := c.Value
				default: o["value"] := c.Text ; Buttons send their caption (e.g. "Auto Field Boost [ON]")
			}
			if (c.Type = "DDL")
				o["options"] := ControlGetItems(c)
			controls[name] := o
		}
		for name, driver in this.Displays() {
			try controls[name] := Map("value", MainGui[name].Text, "enabled", MainGui[driver].Enabled ? 1 : 0
				, "visible", MainGui[name].Visible ? 1 : 0)
		}
		hk(n) {
			try return %n%
			return ""
		}
		globals := Map()
		for n in this.Globals
			globals[n] := hk(n)
		return Map("type", "state", "name", ForkName, "version", VersionID
			, "status", MainGui["state"].Text, "currentField", MainGui["CurrentField"].Text
			, "canStart", MainGui["StartButton"].Enabled ? 1 : 0
			, "canPause", MainGui["PauseButton"].Enabled ? 1 : 0
			, "canStop", MainGui["StopButton"].Enabled ? 1 : 0
			, "hotkeys", Map("start", hk("StartHotkey"), "pause", hk("PauseHotkey"), "stop", hk("StopHotkey"))
			, "controls", controls, "globals", globals, "gatherOff", this.GatherOff() ? 1 : 0)
	}

	static Push(force := false) {
		if !this.ready || !this.core
			return
		try s := JSON.stringify(this.Snapshot(), 0)
		catch
			return
		if !force && (s == this.last)
			return
		this.last := s
		try this.core.PostWebMessageAsJson(s)
	}
}
