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
		return m
		LowBeesHandler(name, c) => lowBees(name, c, "")
	}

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
			, "BlenderData1", "BlenderAdd1", "BlenderData2", "BlenderAdd2", "BlenderData3", "BlenderAdd3")
			m[k] := v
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
		}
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
			case "UpDown", "Edit":
				if !IsNumber(value) || (value < 0)
					return this.Push(true)
				c.Value := Integer(value)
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
			o := Map("enabled", c.Enabled ? 1 : 0)
			switch c.Type {
				case "CheckBox", "UpDown": o["value"] := c.Value
				case "Button": o["value"] := ""
				default: o["value"] := c.Text
			}
			if (c.Type = "DDL")
				o["options"] := ControlGetItems(c)
			controls[name] := o
		}
		for name, driver in this.Displays() {
			try controls[name] := Map("value", MainGui[name].Text, "enabled", MainGui[driver].Enabled ? 1 : 0)
		}
		hk(n) {
			try return %n%
			return ""
		}
		return Map("type", "state", "name", ForkName, "version", VersionID
			, "status", MainGui["state"].Text, "currentField", MainGui["CurrentField"].Text
			, "canStart", MainGui["StartButton"].Enabled ? 1 : 0
			, "canPause", MainGui["PauseButton"].Enabled ? 1 : 0
			, "canStop", MainGui["StopButton"].Enabled ? 1 : 0
			, "hotkeys", Map("start", hk("StartHotkey"), "pause", hk("PauseHotkey"), "stop", hk("StopHotkey"))
			, "controls", controls)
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
