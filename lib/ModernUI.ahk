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
	static Handlers() {
		static m := ""
		if m
			return m
		m := Map()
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
		return m
	}

	; Controls included in the snapshot sent to the page (per field slot 1-3).
	static SnapshotNames := ["FieldName", "FieldPattern", "FieldPatternSize", "FieldPatternReps", "FieldPatternShift"
		, "FieldPatternInvertFB", "FieldPatternInvertLR", "FieldDriftCheck", "FieldRotateDirection", "FieldRotateTimes"
		, "FieldUntilMins", "FieldUntilPack", "FieldReturnType", "FieldSprinklerLoc", "FieldSprinklerDist"]

	static Open(*) {
		if this.gui {
			this.gui.Show()
			return
		}
		if !FileExist(A_WorkingDir "\ui\index.html") {
			MsgBox "The new menu's files are missing (ui\index.html).`nRe-download " ForkName " and try again.", ForkName, 0x40010
			return
		}
		g := Gui("+Resize +MinSize760x520", ForkName)
		g.BackColor := "0F1218"
		g.OnEvent("Close", (*) => this.Close())
		g.OnEvent("Size", (gui, minMax, *) => (minMax != -1 && this.ctrl) && this.ctrl.Fill())
		g.Show("w1040 h680")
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

	static _OnError(e) {
		msg := (e is Error) ? e.Message : String(e)
		this.Close()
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
				MainGui.Show()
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
				if !IsNumber(value)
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

	static Snapshot() {
		fields := []
		loop 3 {
			i := A_Index, f := Map()
			for k in this.SnapshotNames {
				c := MainGui[k i]
				o := Map("value", (c.Type = "CheckBox" || c.Type = "UpDown") ? c.Value : c.Text)
				; the editable part of a "text + arrows/updown" setting decides whether it's locked
				o["enabled"] := (this.Handlers().Has(k i) ? c.Enabled
					: k = "FieldPatternSize" ? MainGui[k i "UpDown"].Enabled
					: k = "FieldUntilPack" ? MainGui[k i "UpDown"].Enabled
					: k = "FieldRotateDirection" ? MainGui["FRD" i "Left"].Enabled
					: k = "FieldReturnType" ? MainGui["FRT" i "Left"].Enabled
					: k = "FieldSprinklerLoc" ? MainGui["FSL" i "Left"].Enabled
					: c.Enabled) ? 1 : 0
				if (c.Type = "DDL")
					o["options"] := ControlGetItems(c)
				f[k] := o
			}
			fields.Push(f)
		}
		return Map("type", "state", "name", ForkName, "version", VersionID
			, "status", MainGui["state"].Text, "currentField", MainGui["CurrentField"].Text
			, "canStart", MainGui["StartButton"].Enabled ? 1 : 0
			, "canPause", MainGui["PauseButton"].Enabled ? 1 : 0
			, "canStop", MainGui["StopButton"].Enabled ? 1 : 0
			, "fields", fields)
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
