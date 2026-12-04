// Part of Adaption. GPL-3.0, see LICENSE.md.
//
// The page never stores settings itself. Every change goes to lib/ModernUI.ahk, which applies it to the macro's
// settings control of the same name and runs that control's save handler. AHK then sends back a "state" snapshot
// ({controls: {Name: {value, enabled, visible, options?}}, globals, gatherOff, status, ...}) and the page redraws
// from it, so the page always shows what was actually saved. Interactive elements carry data-ctl / data-click with
// that control name; tests/ModernUI.test.ahk relies on those hooks.
//
// Layout: tabs along the top. Gather uses an icon rail on the left; the other tabs use a list of pages. A page can
// have pill sub-pages (with ‹ › to step through them). Every setting is its own card.
"use strict";

const host = window.chrome && window.chrome.webview;
const $ = (id) => document.getElementById(id);
const SIZES = ["XS", "S", "M", "L", "XL"];
let state = null;

function send(msg) {
  if (host) host.postMessage(msg);
  else demo.handle(msg);
}
const set = (name, value) => send({ type: "set", name, value });
const click = (name) => send({ type: "click", name });

// ---------- icons (24x24 strokes) ----------
const ICONS = {
  gather: "M5 19 15 9M15 9l3-3 2 2-3 3zM9 15l-2 2",
  collect: "M4 8h16v10H4zM4 12h16M10 8v4M14 8v4",
  planters: "M7 12h10l-1.5 8h-7zM12 12V8M12 8c-3 0-4-2-4-4 3 0 4 2 4 4zM12 8c3 0 4-2 4-4-3 0-4 2-4 4z",
  status: "M3 12h4l2-5 4 10 2-5h6",
  tools: "M14 6a4 4 0 0 0 5 5l-9 9-3-3 9-9zM5 5l3 3",
  settings: "M12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2",
  sprout: "M12 21v-8M12 13c0-4 3-6 7-6 0 4-3 6-7 6zM12 13c0-3-2-5-6-5 0 3 2 5 6 5z",
  boost: "M12 4 6 11h4v8h4v-8h4z",
  gear: "M12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6zM19 12l2-1-1-3-2 .3-1.5-1.5L17 5l-3-1-1 2h-2L10 4 7 5l.5 1.8L6 8.3 4 8l-1 3 2 1v0l-2 1 1 3 2-.3 1.5 1.5L7 19l3 1 1-2h2l1 2 3-1-.5-1.8 1.5-1.5 2 .3 1-3z",
  edit: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  close: "M6 6l12 12M18 6 6 18",
  plus: "M12 5v14M5 12h14",
  auto: "M5 9h14v10H5zM12 5v4M9 13h.01M15 13h.01M9 16h6",
  hand: "M8 12V5.5a1.5 1.5 0 0 1 3 0V11M11 10V4.5a1.5 1.5 0 0 1 3 0V11M14 10.5V6a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6h-1a5 5 0 0 1-4-2l-3-4a1.5 1.5 0 0 1 2.3-2L8 14",
};
const icon = (n) => `<svg viewBox="0 0 24 24"><path d="${ICONS[n]}"/></svg>`;

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null) continue;
    if (k === "class") e.className = v;
    else if (k === "html") e.innerHTML = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const k of kids) e.append(k);
  return e;
}
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ctl = (name) => (state && state.controls[name]) || { value: "", enabled: 0, visible: 1 };
const glob = (name) => (state && state.globals && state.globals[name]) ?? "";
const on = (name) => !!+ctl(name).enabled;
const shown = (name) => ctl(name).visible === undefined || !!+ctl(name).visible;
const pretty = (s) => String(s || "").replace(/([a-z])([A-Z])/g, "$1 $2");
const gatherOff = () => !!(state && +state.gatherOff);
function label(text, help) {
  const l = el("span", { class: "label" }, text);
  if (help) l.append(el("span", { class: "help", title: help }, "?"));
  return l;
}
const row = (text, help, ...right) => el("div", { class: "opt" }, label(text, help), ...right);
function vis(node, o) { node.classList.toggle("hidden", !!o.show && !o.show()); }

// ---------- widgets: each returns {node, update()} ----------
// Label ........ hint [switch]
function toggle(name, text, o = {}) {
  const sw = el("button", { class: "sw", "data-ctl": name, title: text, onclick: () => set(name, sw.classList.contains("on") ? 0 : 1) });
  const l = label(text, o.help);
  l.classList.add("sw-label");
  l.addEventListener("click", (e) => { if (!e.target.classList.contains("help") && !sw.disabled) sw.click(); });
  const hint = el("span", { class: "hint" });
  const node = el("div", { class: "opt" }, l, hint, sw);
  return { node, update() {
    sw.classList.toggle("on", !!+ctl(name).value);
    sw.disabled = !on(name);
    node.classList.toggle("disabled", !on(name));
    hint.textContent = o.hint ? String(ctl(o.hint).value).trim() : "";
    vis(node, o);
  } };
}
// "‹ value ›" for arrow-button settings; display = label control (or o.text()), prefix = button prefix ("MA" -> MALeft/MARight)
function cycle(display, prefix, text, o = {}) {
  const span = el("span");
  const l = el("button", { "data-click": prefix + "Left", title: "Previous", onclick: () => click(prefix + "Left") }, "‹");
  const r = el("button", { "data-click": prefix + "Right", title: "Next", onclick: () => click(prefix + "Right") }, "›");
  const box = el("div", { class: "cycle" }, l, span, r);
  const node = row(text, o.help, box);
  return { node, box, update() {
    span.textContent = o.text ? o.text() : ctl(display).value;
    l.disabled = !on(prefix + "Left") && !on(display);
    r.disabled = !on(prefix + "Right") && !on(display);
    if (state && state.controls[prefix + "Left"]) { l.disabled = !on(prefix + "Left"); r.disabled = !on(prefix + "Right"); }
    vis(node, o);
  } };
}
// small UpDown range as a number box with ▲▼; o.display shows another control's text (e.g. "10m") instead of the raw value
function stepper(name, text, min, max, o = {}) {
  const span = el("span");
  const inc = el("button", { "data-step": "1", title: "Up", onclick: () => set(name, Math.min(max, +ctl(name).value + 1)) }, "▲");
  const dec = el("button", { "data-step": "-1", title: "Down", onclick: () => set(name, Math.max(min, +ctl(name).value - 1)) }, "▼");
  const box = el("div", { class: "stepper", "data-ctl": name }, span, el("div", { class: "ud" }, inc, dec));
  const node = row(text, o.help, box);
  return { node, box, update() {
    span.textContent = o.display ? (o.format || String)(ctl(o.display).value) : (o.format || String)(ctl(name).value);
    const locked = !on(name) || (o.lockIf && o.lockIf());
    inc.disabled = locked || +ctl(name).value >= max;
    dec.disabled = locked || +ctl(name).value <= min;
    vis(node, o);
  } };
}
// number box for an Edit or a wide UpDown
function number(name, text, o = {}) {
  const input = el("input", { type: "number", min: String(o.min ?? 0), max: o.max ?? "", "data-ctl": name });
  input.addEventListener("change", () => {
    let v = Math.max(o.min ?? 0, Math.round(+input.value || 0));
    if (o.max !== undefined) v = Math.min(o.max, v);
    set(name, v);
  });
  const hint = el("span", { class: "hint" });
  const node = row(text, o.help, hint, input);
  return { node, input, update() {
    if (document.activeElement !== input) input.value = ctl(name).value;
    input.disabled = !on(name);
    hint.textContent = o.hint ? (o.hintFormat || String)(ctl(o.hint).value) : o.unit || "";
    vis(node, o);
  } };
}
// free text (private server link etc.); o.secret hides it until focused
function text(name, label_, o = {}) {
  const input = el("input", { type: o.secret ? "password" : "text", "data-ctl": name, spellcheck: "false", placeholder: o.placeholder || "" });
  input.addEventListener("change", () => set(name, input.value.trim()));
  if (o.secret) { input.addEventListener("focus", () => (input.type = "text")); input.addEventListener("blur", () => (input.type = "password")); }
  const node = row(label_, o.help, input);
  return { node, update() {
    if (document.activeElement !== input) input.value = ctl(name).value;
    input.disabled = !on(name);
    vis(node, o);
  } };
}
function select(name, label_, o = {}) {
  const s = el("select", { "data-ctl": name, onchange: () => set(name, s.value) });
  const node = row(label_, o.help, s);
  return { node, s, update() {
    const c = ctl(name), opts = c.options || [], key = opts.join("\u0001");
    if (s.dataset.key !== key) {
      s.replaceChildren(...opts.map((x) => el("option", { value: x }, x)));
      s.dataset.key = key;
    }
    if (document.activeElement !== s) s.value = c.value;
    s.disabled = !on(name);
    vis(node, o);
  } };
}
// button that runs a macro action or opens one of its small windows; o.caption shows the button's own caption
function button(name, label_, caption, o = {}) {
  const b = el("button", { class: "btn" + (o.primary ? " primary" : ""), "data-click": name, onclick: () => click(name) }, caption);
  const node = row(label_, o.help, b);
  return { node, b, update() {
    b.disabled = !on(name);
    if (o.caption) b.textContent = o.caption(ctl(name).value);
    vis(node, o);
  } };
}
// one label with two small switches (bug run: kill + loot)
function pair(text, a, b) {
  const mk = (n, t) => {
    const sw = el("button", { class: "sw", "data-ctl": n, title: t, onclick: () => set(n, sw.classList.contains("on") ? 0 : 1) });
    return [sw, el("label", {}, t, sw)];
  };
  const [ba, la] = mk(a, "Kill"), [bb, lb] = mk(b, "Loot");
  const node = row(text, "", el("div", { class: "pair" }, la, lb));
  return { node, update() {
    for (const [sw, n] of [[ba, a], [bb, b]]) { sw.classList.toggle("on", !!+ctl(n).value); sw.disabled = !on(n); }
    node.classList.toggle("disabled", !on(a));
  } };
}
function info(text, value, o = {}) {
  const v = el("span", { class: "hint" });
  const node = row(text, o.help, v);
  return { node, update() { v.textContent = value(); vis(node, o); } };
}
// multi-line read-only text (quest progress)
function block(display) {
  const node = el("div", { class: "note", style: "white-space:pre-line" });
  return { node, update() { node.textContent = String(ctl(display).value || "").replace(/\|/g, "\n").trim() || "No quest yet"; } };
}
function note(textOrFn) {
  const node = el("div", { class: "note" });
  return { node, update() { node.textContent = typeof textOrFn === "function" ? textOrFn() : textOrFn; } };
}
const CHECKS = (list) => list.map(([n, l, h]) => toggle(n, l, { help: h }));
const custom = (node, update = () => {}) => ({ node, update });

// ---------- Gather: fields ----------
function buildFields() {
  const updaters = [], fields = el("div", { class: "fields" });
  const empty = el("div", { class: "empty-card" }, "Gathering is off. Press + to add a field.");
  for (const i of [1, 2, 3]) {
    const time = el("span", { class: "time" }), summary = el("span", { class: "summary" }), fname = el("span", { class: "fname" });
    const box = el("div", { class: "field", "data-field": i });
    const editBtn = el("button", { class: "icon-btn edit-btn", title: "Edit", "data-edit": i, html: icon("edit"),
      onclick: () => box.classList.toggle("open") });
    const removeBtn = el("button", { class: "icon-btn", title: "Remove", "data-remove": i, html: icon("close"),
      onclick: () => { box.classList.remove("open"); send({ type: "removeField", slot: i }); } });
    const lock = el("span", { class: "lock" }, "locked while running");
    box.append(el("div", { class: "field-row" }, time, summary, lock, fname, editBtn, removeBtn));

    const size = el("div", { class: "seg", "data-ctl": `FieldPatternSize${i}UpDown` },
      ...SIZES.map((s, n) => el("button", { "data-v": n + 1, onclick: () => set(`FieldPatternSize${i}UpDown`, n + 1) }, s)));
    const pack = el("input", { type: "range", min: "5", max: "100", step: "5", "data-ctl": `FieldUntilPack${i}UpDown` });
    const packOut = el("output");
    pack.addEventListener("input", () => (packOut.textContent = pack.value + "%"));
    pack.addEventListener("change", () => set(`FieldUntilPack${i}UpDown`, Math.round(+pack.value / 5)));

    const items = [
      select("FieldName" + i, "Field"),
      select("FieldPattern" + i, "Pattern"),
      custom(row("Size", "", size), () => size.querySelectorAll("button").forEach((b, n) => {
        b.classList.toggle("on", SIZES[n] === ctl("FieldPatternSize" + i).value);
        b.disabled = !on("FieldPatternSize" + i);
      })),
      stepper("FieldPatternReps" + i, "Repeat", 1, 9),
      toggle("FieldPatternShift" + i, "Shift-lock while gathering"),
      toggle("FieldPatternInvertFB" + i, "Flip forward/back"),
      toggle("FieldPatternInvertLR" + i, "Flip left/right"),
      toggle("FieldDriftCheck" + i, "Correct drift", { help: "Walks back to the middle of the field if the character drifts away from it." }),
      cycle("FieldRotateDirection" + i, "FRD" + i, "Turn camera"),
      stepper("FieldRotateTimes" + i, "Turns", 1, 4, { lockIf: () => ctl("FieldRotateDirection" + i).value === "None" }),
      number("FieldUntilMins" + i, "Minutes", { unit: "min" }),
      custom(row("Bag full at", "", el("div", { class: "range" }, pack, packOut)), () => {
        if (document.activeElement !== pack) {
          pack.value = ctl("FieldUntilPack" + i).value;
          packOut.textContent = ctl("FieldUntilPack" + i).value + "%";
        }
        pack.disabled = !on("FieldUntilPack" + i);
      }),
      cycle("FieldReturnType" + i, "FRT" + i, "Go home by"),
      cycle("FieldSprinklerLoc" + i, "FSL" + i, "Sprinkler spot"),
      stepper("FieldSprinklerDist" + i, "Sprinkler distance", 1, 10),
    ];
    const groups = { 0: "Where", 2: "Pattern", 8: "Camera", 10: "When to stop", 13: "Sprinkler" };
    const editor = el("div", { class: "editor" });
    items.forEach((it, n) => { if (groups[n]) editor.append(el("div", { class: "group" }, groups[n])); editor.append(it.node); });
    box.append(editor);
    fields.append(box);

    updaters.push(() => {
      const name = ctl("FieldName" + i).value;
      box.classList.toggle("hidden", name === "None" || gatherOff());
      box.classList.toggle("current", !!state && name === state.currentField);
      box.classList.toggle("locked", !on("FieldName" + i));
      time.textContent = String(ctl("FieldUntilMins" + i).value || 0).padStart(2, "0") + ":00 –";
      fname.textContent = name;
      summary.textContent = `${ctl("FieldPattern" + i).value} ${ctl("FieldPatternSize" + i).value} · ${ctl("FieldUntilPack" + i).value}%`;
      removeBtn.disabled = !on("FieldName" + i);
      items.forEach((it) => it.update());
    });
  }
  return custom(el("div", {}, empty, fields), () => {
    empty.classList.toggle("hidden", !gatherOff());
    updaters.forEach((u) => u());
  });
}
const addField = {
  title: "Add a field",
  enabled: () => gatherOff() || [2, 3].some((i) => ctl("FieldName" + i).value === "None" && on("FieldName" + i)),
  run() {
    if (gatherOff()) return send({ type: "gatherOn" });
    const i = [2, 3].find((n) => ctl("FieldName" + n).value === "None");
    if (!i) return;
    const first = (ctl("FieldName" + i).options || []).find((x) => x !== "None");
    if (first) set("FieldName" + i, first);
    document.querySelector(`[data-field="${i}"]`).classList.add("open");
  },
};

// ---------- Boosts ----------
const TIMED = ["Always", "At Hive", "Gathering", "Attacking", "GatherStart", "Snowflake"];
function hotbarSlot(i) {
  const s = select("HotbarWhile" + i, "Slot " + i);
  const secs = el("input", { type: "number", min: "1", max: "99999", "data-ctl": "HotbarTime" + i, title: "Seconds between uses" });
  secs.addEventListener("change", () => set("HotbarTime" + i, Math.min(99999, Math.max(1, Math.round(+secs.value || 1)))));
  const every = el("span", { class: "hint" });
  const max = el("input", { type: "number", min: "1", max: "100", "data-ctl": "HotbarMax" + i, title: "Stop at this snowflake %" });
  max.addEventListener("change", () => set("HotbarMax" + i, Math.min(100, Math.max(1, Math.round(+max.value || 1)))));
  const when = el("span", { class: "hint" });
  const node = el("div", { class: "opt" }, label("Slot " + i), when, every, secs, max, s.s);
  return custom(node, () => {
    s.update();
    const w = ctl("HotbarWhile" + i).value;
    const timed = shown("HotbarTime" + i) && TIMED.includes(w);
    secs.classList.toggle("hidden", !timed);
    every.classList.toggle("hidden", !timed);
    if (document.activeElement !== secs) secs.value = ctl("HotbarTime" + i).value;
    every.textContent = "every " + (ctl("HBTimeText" + i).value || "");
    secs.disabled = !on("HotbarTime" + i);
    const snow = shown("HotbarMax" + i) && w === "Snowflake";
    max.classList.toggle("hidden", !snow);
    if (document.activeElement !== max) max.value = ctl("HotbarMax" + i).value;
    max.disabled = !on("HotbarMax" + i);
    when.textContent = w === "Never" ? "off" : shown("HBText" + i) ? ctl("HBText" + i).value : snow ? "until %" : "";
  });
}
function shrine() {
  const slots = [1, 2].map((n) => {
    const b = button("ShrineAdd" + n, "", "", { caption: (v) => v || "Add" });
    const what = el("span", { class: "hint" });
    const node = el("div", { class: "opt" }, label("Slot " + n), what, b.b);
    return custom(node, () => {
      b.update();
      const item = glob("ShrineItem" + n);
      const m = /\((\d+)\)\s*\[(.+)\]/.exec(ctl("ShrineData" + n).value || "");
      what.textContent = !item || item === "None" ? "empty" : `${pretty(item)} × ${m ? m[1] : "?"}, ${m ? (m[2] === "∞" ? "repeat forever" : "repeat " + m[2]) : ""}`;
      node.classList.toggle("hidden", !shown("ShrineAdd" + n));
    });
  });
  const pick = cycle("", "Shrine", "Item", { text: () => pretty(glob("AddShrineItem")) });
  const amount = number("ShrineAmount", "Amount", { min: 1, max: 999 });
  const repeat = number("ShrineIndex", "Repeat", { min: 1, max: 999 });
  const forever = toggle("ShrineIndexOption", "Repeat forever");
  const add = button("ShrineAddSlot", "", "", { caption: (v) => v || "Add", primary: true });
  const editing = () => shown("ShrineAddSlot");
  const extras = [pick, amount, repeat, forever, add];
  return [...slots, ...extras.map((x) => custom(x.node, () => { x.update(); x.node.classList.toggle("hidden", !editing()); }))];
}
function blender() {
  return [1, 2, 3].map((n) => info("Slot " + n, () => {
    const m = /\((\d+)\)\s*\[(.+)\]/.exec(ctl("BlenderData" + n).value || "");
    return !m || m[1] === "0" ? "empty" : `amount ${m[1]}, repeat ${m[2] === "∞" ? "forever" : m[2]}`;
  }));
}

// ---------- Quests ----------
function quest(name, title, o = {}) {
  return { id: "q-" + name.toLowerCase(), label: title, items: [
    toggle(name + "QuestCheck", title + " enabled"),
    ...(o.interrupt ? [toggle(name + "QuestGatherInterruptCheck", "Gather interrupt", { help: "Lets this quest stop the current gather to work on itself." })] : []),
    block(name + "QuestProgress"),
  ] };
}

// ---------- Planters ----------
const mode = () => +ctl("PlanterMode").value;
function modeSwitch() {
  const names = ["Off", "Manual", "Automatic"];
  const seg = el("div", { class: "seg", "data-ctl": "PlanterMode" },
    ...names.map((n, v) => el("button", { "data-v": v, onclick: () => set("PlanterMode", v) }, n)));
  return custom(row("Planters", "", seg), () => seg.querySelectorAll("button").forEach((b, v) => {
    b.classList.toggle("on", mode() === v);
    b.disabled = !on("PlanterMode");
  }));
}
function modeChooser() {
  const mk = (v, ic, title, sub) => el("button", { class: "choice", onclick: () => set("PlanterMode", v), html: icon(ic) },
    el("b", {}, title), el("span", {}, sub));
  const node = el("div", { class: "chooser" },
    mk(2, "auto", "Automatic", "Adaption picks planters and fields from your nectar goals."),
    mk(1, "hand", "Manual", "You pick the planter and field for every cycle."));
  return custom(node, () => {
    node.classList.toggle("hidden", mode() !== 0);
    node.querySelectorAll("button").forEach((b) => (b.disabled = !on("PlanterMode")));
  });
}
function nectarRow(n) {
  const c = cycle("N" + n + "priority", "NP" + n, "");
  const s = stepper(`N${n}minPercentUpDown`, "", 1, 9, { display: `N${n}minPercent`, format: (v) => "min " + v + "%" });
  const node = el("div", { class: "opt" }, label(["1st", "2nd", "3rd", "4th", "5th"][n - 1]), c.box, s.box);
  return custom(node, () => { c.update(); s.update(); });
}
function manualSlot(s) {
  const tbody = el("tbody");
  const rows = [];
  for (let c = 1; c <= 9; c++) {
    const p = select(`MSlot${s}Cycle${c}Planter`, ""), f = select(`MSlot${s}Cycle${c}Field`, "");
    const g = toggle(`MSlot${s}Cycle${c}Glitter`, ""), a = select(`MSlot${s}Cycle${c}AutoFull`, "");
    const tr = el("tr", {}, el("td", { class: "num" }, String(c)), el("td", {}, p.s), el("td", {}, f.s),
      el("td", {}, g.node.querySelector(".sw")), el("td", {}, a.s));
    tbody.append(tr);
    rows.push(() => {
      [p, f, g, a].forEach((x) => x.update());
      const prevField = c === 1 ? "x" : ctl(`MSlot${s}Cycle${c - 1}Field`).value;
      tr.classList.toggle("hidden", !prevField && !ctl(`MSlot${s}Cycle${c}Planter`).value);
    });
  }
  const table = el("div", { class: "table-card" }, el("table", { class: "table" },
    el("thead", {}, el("tr", {}, el("th", {}, "#"), el("th", {}, "Planter"), el("th", {}, "Field"), el("th", {}, "Glitter"), el("th", {}, "Harvest"))), tbody));
  return [cycle("MSlot" + s + "CycleNo", "MSlot" + s, "Current cycle"), custom(table, () => rows.forEach((r) => r()))];
}
function slotChecks(prefix, text) {
  const all = toggle(prefix + "A", text);
  const boxes = [1, 2, 3].map((n) => toggle(prefix + n, "Slot " + n));
  return [all, ...boxes.map((b) => custom(b.node, () => { b.update(); b.node.classList.toggle("hidden", !+ctl(prefix + "A").value); }))];
}
const NECTAR = { COM: "Comforting", SAT: "Satisfying", MOT: "Motivating", REF: "Refreshing", INV: "Invigorating" };
const PLANTER_FIELDS = [["Dandelion", "COM"], ["Sunflower", "SAT"], ["Mushroom", "MOT"], ["BlueFlower", "REF"], ["Clover", "INV"],
  ["Spider", "MOT"], ["Strawberry", "REF"], ["Bamboo", "COM"], ["Pineapple", "SAT"], ["Stump", "MOT"], ["Cactus", "INV"],
  ["Pumpkin", "SAT"], ["PineTree", "COM"], ["Rose", "MOT"], ["MountainTop", "INV"], ["Coconut", "REF"], ["Pepper", "INV"]];

// ---------- Settings helpers ----------
function hiveSlots() {
  const box = el("div", { class: "circles", "data-ctl": "HiveSlot" },
    ...[6, 5, 4, 3, 2, 1].map((n) => el("button", { "data-v": n, onclick: () => set("HiveSlot", n) }, String(n))));
  return custom(row("Preferred hive slot", "Hive slot to claim, counted from the cannon side.", box), () =>
    box.querySelectorAll("button").forEach((b) => { b.classList.toggle("on", +b.dataset.v === +ctl("HiveSlot").value); b.disabled = !on("HiveSlot"); }));
}
function reconnectTime() {
  const mk = (n) => {
    const i = el("input", { type: "number", min: "0", max: n === "ReconnectHour" ? "23" : "59", "data-ctl": n, style: "width:52px" });
    i.addEventListener("change", () => set(n, Math.max(0, Math.round(+i.value || 0))));
    return i;
  };
  const h = mk("ReconnectHour"), m = mk("ReconnectMin");
  return custom(row("Starting at", "", h, el("span", {}, ":"), m, el("span", { class: "hint" }, "UTC")), () => {
    for (const [i, n] of [[h, "ReconnectHour"], [m, "ReconnectMin"]]) {
      if (document.activeElement !== i) i.value = String(ctl(n).value).padStart(2, "0");
      i.disabled = !on(n);
    }
  });
}
function hotkeyRows() {
  return [["start", "Start macro"], ["pause", "Pause macro"], ["stop", "Stop macro"]].map(([k, l]) =>
    info(l, () => (state && state.hotkeys && state.hotkeys[k]) || "—"));
}
function about() {
  const node = el("div", { class: "about" });
  return custom(node, () => {
    node.innerHTML = `<h2>${esc(state.name)}</h2><b>Version ${esc(state.version)}</b><br>` +
      "Free and open source under the GNU General Public License v3.<br>" +
      "Built on Natro Macro by the Natro Team (GPL-3.0). Thanks to everyone who worked on it.<br>" +
      "Source code: github.com/Timmeyfn/Adaption";
  });
}
const advanced = (text) => custom(row(text, "", el("button", { class: "btn", onclick: () => send({ type: "classic" }) }, "Open advanced window")));

// ---------- tab definitions ----------
// page: {id, label, icon?, show?, items? | pills?: [{id, label, items, two?, show?}], two?}
const isMondo = (v) => () => ctl("MondoAction").value === v;
const auto = () => mode() === 2, manual = () => mode() === 1;
const TABS = [
  { id: "gather", label: "Gather", icon: "gather", nav: "rail", add: addField, pages: [
    { id: "g-fields", label: "Fields", icon: "sprout", items: [buildFields()] },
    { id: "g-boosts", label: "Boosts", icon: "boost", pills: [
      { id: "g-hotbar", label: "Hotbar", items: [2, 3, 4, 5, 6, 7].map(hotbarSlot) },
      { id: "g-boosters", label: "Field Boosters", items: [
        ...[1, 2, 3].map((n) => cycle("FieldBooster" + n, "FB" + n, ["First booster", "Second booster", "Third booster"][n - 1])),
        stepper("FieldBoosterMinsUpDown", "Space them by", 0, 12, { display: "FieldBoosterMins", format: (v) => v + " min" }),
        toggle("BoostChaserCheck", "Boost chaser", { help: "Gathers in a field while it's boosted." }),
        button("BoostedFieldSelectButton", "Fields to chase", "Choose…"),
      ] },
    ] },
    { id: "g-settings", label: "Gather Settings", icon: "gear", pills: [
      { id: "g-general", label: "General", items: [
        cycle("SprinklerType", "ST", "Sprinkler type"),
        toggle("DisableToolUse", "Don't swing the tool"),
        number("QuestGatherMins", "Quest gather time", { min: 1, max: 999, unit: "min" }),
        cycle("QuestGatherReturnBy", "QGRB", "Quest gather: go home by"),
      ] },
      { id: "g-convert", label: "Conversion", items: [
        cycle("ConvertBalloon", "CB", "Convert balloon"),
        number("ConvertMins", "Every", { unit: "min", show: () => /every/i.test(ctl("ConvertBalloon").value) }),
      ] },
      { id: "g-defaults", label: "Field Defaults", items: [
        note("Each field remembers its own pattern, size and timings. Changing a field loads its defaults."),
        button("ResetFieldDefaultsButton", "Field defaults", "Reset…"),
      ] },
    ] },
  ] },
  { id: "collect", label: "Collect", icon: "collect", nav: "side", pages: [
    { id: "c-disp", label: "Dispensers", pills: [
      { id: "c-dispensers", label: "Dispensers", items: CHECKS([
        ["HoneyDisCheck", "Honey Dispenser"], ["TreatDisCheck", "Treat Dispenser"], ["BlueberryDisCheck", "Blueberry Dispenser"],
        ["StrawberryDisCheck", "Strawberry Dispenser"], ["CoconutDisCheck", "Coconut Dispenser"], ["RoyalJellyDisCheck", "Royal Jelly Dispenser"],
        ["GlueDisCheck", "Glue Dispenser"]]) },
      { id: "c-passes", label: "Passes", items: [
        toggle("AntPassCheck", "Ant Pass"),
        cycle("AntPassAction", "APA", "Use ant passes for"),
        toggle("AntPassBuyCheck", "Buy ant passes with tickets"),
        toggle("RoboPassCheck", "Robo Pass"),
      ] },
    ] },
    { id: "c-bugs", label: "Bug Run", pills: [
      { id: "c-bugsettings", label: "Settings", items: [
        toggle("BugRunCheck", "Kill all mobs"),
        number("MonsterRespawnTime", "Monster respawn reduction", { max: 40, unit: "%", help: "Your total respawn reduction from gear, so the macro knows when mobs come back." }),
        toggle("BugrunInterruptCheck", "Gather interrupt", { help: "Lets bug runs stop the current gather." }),
      ] },
      { id: "c-mobs", label: "Mobs", items: [["Ladybugs", "Ladybugs"], ["RhinoBeetles", "Rhino Beetles"], ["Spider", "Spider"],
        ["Mantis", "Mantis"], ["Scorpions", "Scorpions"], ["Werewolf", "Werewolf"]].map(([k, l]) => pair(l, `Bugrun${k}Check`, `Bugrun${k}Loot`)) },
      { id: "c-vicious", label: "Vicious Bee", items: [
        toggle("StingerCheck", "Hunt Vicious Bee"),
        toggle("StingerDailyBonusCheck", "Daily bonus only"),
        ...CHECKS([["StingerCloverCheck", "Clover"], ["StingerSpiderCheck", "Spider"], ["StingerCactusCheck", "Cactus"],
          ["StingerRoseCheck", "Rose"], ["StingerMountainTopCheck", "Mountain Top"], ["StingerPepperCheck", "Pepper"]]),
      ] },
      { id: "c-bosses", label: "Bosses", items: [
        toggle("KingBeetleCheck", "King Beetle"),
        toggle("KingBeetleBabyCheck", "King Beetle with Baby Love"),
        toggle("KingBeetleAmuletMode", "Keep King Beetle amulet", { hint: "KingBeetleAmuletModeText" }),
        toggle("TunnelBearCheck", "Tunnel Bear"),
        toggle("TunnelBearBabyCheck", "Tunnel Bear with Baby Love"),
        toggle("CocoCrabCheck", "Coconut Crab"),
      ] },
      { id: "c-snail", label: "Snail & Chick", items: [
        toggle("StumpSnailCheck", "Stump Snail"),
        number("SnailHealthEdit", "Stump Snail HP", { hint: "SnailHealthText" }),
        stepper("SnailTimeUpDown", "Stump Snail time", 1, 4, { display: "SnailTimeText" }),
        toggle("ShellAmuletMode", "Keep Shell amulet", { hint: "ShellAmuletModeText" }),
        toggle("CommandoCheck", "Commando Chick"),
        stepper("ChickLevel", "Commando Chick level", 3, 25),
        number("ChickHealthEdit", "Commando Chick HP", { hint: "ChickHealthText" }),
        stepper("ChickTimeUpDown", "Commando Chick time", 1, 4, { display: "ChickTimeText" }),
      ] },
    ] },
    { id: "c-quests", label: "Quests", pills: [
      quest("Polar", "Polar Bear", { interrupt: true }),
      quest("Black", "Black Bear"),
      quest("Brown", "Brown Bear"),
      quest("Honey", "Honey Bee"),
      quest("Bucko", "Bucko Bee", { interrupt: true }),
      quest("Riley", "Riley Bee", { interrupt: true }),
      { id: "q-settings", label: "Settings", items: [
        toggle("PolarQuestGatherInterruptCheck", "Polar Bear gather interrupt"),
        toggle("QuestBoostCheck", "Use boosts for quests", { help: "Uses the hotbar and field boosters while doing quests." }),
      ] },
    ] },
    { id: "c-buffs", label: "Buffs", pills: [
      { id: "c-stack", label: "Sticker Stack", items: [
        toggle("StickerStackCheck", "Enabled"),
        cycle("StickerStackItem", "SSI", "Use"),
        cycle("StickerStackModeText", "SSM", "When", { text: () => ctl("StickerStackModeText").value === "Detect" ? "When ready" : "Timer" }),
        number("StickerStackTimer", "Stack time", { min: 900, max: 86400, unit: "sec", show: () => shown("StickerStackTimer") }),
        ...CHECKS([["StickerStackHive", "Use hive skins"], ["StickerStackCub", "Use cub skins"], ["StickerStackVoucher", "Use vouchers"]]),
      ] },
      { id: "c-mondo", label: "Mondo Chick", items: [
        toggle("MondoBuffCheck", "Enabled"),
        cycle("MondoAction", "MA", "Action"),
        number("MondoSecs", "Stay for", { unit: "sec", show: isMondo("Buff") }),
        cycle("MondoLootDirection", "MLD", "Loot side", { show: isMondo("Kill") }),
      ] },
      { id: "c-shrine", label: "Wind Shrine", items: shrine() },
      { id: "c-printer", label: "Sticker Printer", items: [toggle("StickerPrinterCheck", "Enabled"), cycle("StickerPrinterEgg", "SPE", "Egg")] },
      { id: "c-blender", label: "Blender", items: [...blender(), note("Blender items are set up in the advanced window.")] },
    ] },
    { id: "c-memory", label: "Memory Match", pills: [
      { id: "c-mm", label: "General", items: [
        ...CHECKS([["NormalMemoryMatchCheck", "Memory Match"], ["MegaMemoryMatchCheck", "Mega Memory Match"],
          ["NightMemoryMatchCheck", "Night Memory Match"], ["ExtremeMemoryMatchCheck", "Extreme Memory Match"]]),
        button("MemoryMatchOptions", "Items to skip", "Choose…"),
      ] },
    ] },
    { id: "c-misc", label: "Miscellaneous", pills: [
      { id: "c-other", label: "General", items: [toggle("ClockCheck", "Wealth Clock"), toggle("HoneystormCheck", "Honeystorm")] },
      { id: "c-beesmas", label: "Beesmas", titleFrom: "BeesmasGroupBox", items: CHECKS([
        ["BeesmasGatherInterruptCheck", "Gather interrupt"], ["StockingsCheck", "Stockings"], ["WreathCheck", "Honey Wreath"],
        ["FeastCheck", "Feast"], ["RBPDelevelCheck", "Robo Party de-level"], ["GingerbreadCheck", "Gingerbread House"],
        ["SnowMachineCheck", "Snow Machine"], ["CandlesCheck", "Candles"], ["WinterMemoryMatchCheck", "Winter Memory Match"],
        ["SamovarCheck", "Samovar"], ["LidArtCheck", "Lid Art"], ["GummyBeaconCheck", "Gummy Beacon"]]) },
    ] },
  ] },
  { id: "planters", label: "Planters", icon: "planters", nav: "side", pages: [
    { id: "p-mode", label: "Mode", items: [
      modeSwitch(),
      modeChooser(),
      button("TimersButton", "Planter timers", "", { caption: () => "Show / hide" }),
    ] },
    { id: "p-nectar", label: "Nectar", show: auto, items: [cycle("NPreset", "NP", "Preset"), ...[1, 2, 3, 4, 5].map(nectarRow)] },
    { id: "p-harvest", label: "Harvest", show: auto, items: [
      stepper("MaxAllowedPlanters", "Planters at once", 0, 3),
      toggle("AutomaticHarvestInterval", "Pick the harvest time automatically"),
      toggle("HarvestFullGrown", "Wait until fully grown"),
      number("HarvestInterval", "Harvest every", { min: 1, max: 99, unit: "hours", show: () => shown("HarvestInterval") }),
      toggle("gotoPlanterField", "Only gather in planter fields"),
      toggle("gatherFieldSipping", "Gather in fields that need nectar"),
      toggle("ConvertFullBagHarvest", "Convert first if the bag is full"),
      toggle("GatherPlanterLoot", "Collect planter loot"),
    ] },
    { id: "p-allowed", label: "Planters", show: auto, two: true, items: CHECKS([
      ["PlasticPlanterCheck", "Plastic"], ["CandyPlanterCheck", "Candy"], ["BlueClayPlanterCheck", "Blue Clay"], ["RedClayPlanterCheck", "Red Clay"],
      ["TackyPlanterCheck", "Tacky"], ["PesticidePlanterCheck", "Pesticide"], ["HeatTreatedPlanterCheck", "Heat-Treated"],
      ["HydroponicPlanterCheck", "Hydroponic"], ["PetalPlanterCheck", "Petal"], ["PlanterOfPlentyCheck", "Plenty"],
      ["PaperPlanterCheck", "Paper"], ["TicketPlanterCheck", "Ticket"]]) },
    { id: "p-fields", label: "Fields", show: auto, two: true, items: PLANTER_FIELDS.map(([f, n]) =>
      toggle(f + "FieldCheck", pretty(f), { help: NECTAR[n] + " nectar" })) },
    { id: "p-slots", label: "Slots", show: manual, pills: [1, 2, 3].map((s) => ({ id: "p-slot" + s, label: "Slot " + s, items: manualSlot(s) })) },
    { id: "p-manual", label: "Options", show: manual, items: [
      cycle("MHarvestInterval", "MHI", "Harvest every"),
      ...slotChecks("MPuffMode", "Don't harvest automatically"),
      ...slotChecks("MPlanterGather", "Gather in planter fields"),
      toggle("MConvertFullBagHarvest", "Convert first if the bag is full"),
      toggle("MGatherPlanterLoot", "Collect planter loot"),
    ] },
  ] },
  { id: "status", label: "Status", icon: "status", nav: "side", pages: [
    { id: "st-now", label: "Overview", items: [
      info("Status", () => state.status || "—"),
      info("Current field", () => (gatherOff() ? "gathering off" : state.currentField || "—")),
      info("Planters", () => ["Off", "Manual", "Automatic"][mode()] || "—"),
      info("Polar Bear quest", () => String(ctl("PolarQuestProgress").value || "").split("|")[0] || "—"),
    ] },
    { id: "st-webhook", label: "Webhook & Stats", items: [
      note("Discord webhooks, live stats and graphs are still in the advanced window."),
      advanced("Webhook, stats and graphs"),
    ] },
  ] },
  { id: "tools", label: "Tools", icon: "tools", nav: "side", pages: [
    { id: "t-afb", label: "Auto Field Boost", items: [
      button("AutoFieldBoostButton", "Auto Field Boost", "", { caption: (v) => (/ON/.test(v) ? "On" : "Off") + " · Set up…",
        help: "Uses dice and glitter to keep your gathering field boosted." }),
    ] },
    { id: "t-roblox", label: "Roblox", items: [
      info("Detected app", () => ctl("DetectedApplicationText").value || "—"),
      button("RefreshDetectedApplication", "Find Roblox again", "Refresh"),
      button("TestReconnectButton", "Test reconnect", "Test", { help: "Closes Roblox and rejoins, to check your reconnect settings." }),
    ] },
  ] },
  { id: "settings", label: "Settings", icon: "settings", nav: "side", pages: [
    { id: "s-macro", label: "Macro", pills: [
      { id: "s-hotkeys", label: "Hotkeys", items: [...hotkeyRows(), button("HotkeyGUI", "Change hotkeys", "Change…")] },
      { id: "s-input", label: "Input", items: [number("KeyDelay", "Key delay", { min: 0, max: 9999, unit: "ms", help: "Extra delay between key presses. Raise it if inputs get missed." })] },
    ] },
    { id: "s-game", label: "Game", pills: [
      { id: "s-movement", label: "Movement", items: [
        text("MoveSpeedNum", "Player movespeed", { help: "Your movespeed without haste or other buffs." }),
        toggle("NewWalk", "Correct for speed changes", { help: "Measures haste and other speed buffs while walking." }),
        cycle("MoveMethod", "MM", "Travel by"),
      ] },
      { id: "s-join", label: "Join", items: [
        hiveSlots(),
        cycle("ClaimMethod", "CM", "Hive claim method"),
        number("HiveBees", "Bees in hive", { min: 0, max: 50 }),
        text("PrivServer", "Private server link", { secret: true, placeholder: "Joining public server" }),
        toggle("PublicFallback", "Fallback to public server"),
        cycle("ReconnectMethod", "RM", "Join with"),
      ] },
      { id: "s-reconnect", label: "Reconnect", items: [
        number("ReconnectInterval", "Rejoin every", { min: 0, max: 24, unit: "hours" }),
        reconnectTime(),
      ] },
    ] },
    { id: "s-updates", label: "Updates", items: [
      info("Version", () => state.version || "—"),
      cycle("ReleaseChannel", "RC", "Update channel"),
    ] },
    { id: "s-credits", label: "Credits", items: [about(), advanced("Advanced window")] },
  ] },
];

// ---------- building pages ----------
function rowsOf(items, two) {
  const node = el("div", { class: "rows" + (two ? " two" : "") }, ...items.map((it) => it.node));
  return { node, update() { items.forEach((it) => it.update()); } };
}
const pillState = {};
function buildPage(tab, p) {
  const node = el("div", { class: "page hidden", "data-page": p.id });
  const ups = [];
  if (p.pills) {
    const pills = el("div", { class: "pills" });
    const prev = el("button", { class: "arrow", title: "Previous", html: "‹" });
    const next = el("button", { class: "arrow", title: "Next", html: "›" });
    node.append(el("div", { class: "pillbar" }, pills, prev, next));
    const panes = p.pills.map((q) => {
      const r = rowsOf(q.items, q.two);
      const pane = el("div", { class: "pane hidden", "data-pill": q.id }, r.node);
      const b = el("button", { class: "pill", "data-pill": q.id, onclick: () => showPill(p.id, q.id) }, q.label);
      pills.append(b);
      node.append(pane);
      ups.push(() => {
        if (q.titleFrom && ctl(q.titleFrom).value) b.textContent = ctl(q.titleFrom).value.replace(/\s*\(.*\)/, "");
        b.classList.toggle("hidden", !!q.show && !q.show());
        r.update();
      });
      return q.id;
    });
    const step = (d) => {
      const vis_ = panes.filter((id) => !pills.querySelector(`[data-pill="${id}"]`).classList.contains("hidden"));
      const i = vis_.indexOf(pillState[p.id]);
      if (vis_[i + d]) showPill(p.id, vis_[i + d]);
    };
    prev.onclick = () => step(-1);
    next.onclick = () => step(1);
    ups.push(() => {
      const ids = panes.filter((id) => !pills.querySelector(`[data-pill="${id}"]`).classList.contains("hidden"));
      const i = ids.indexOf(pillState[p.id]);
      prev.disabled = i <= 0;
      next.disabled = i < 0 || i >= ids.length - 1;
    });
    pillState[p.id] = panes[0];
    applyPill(node, panes[0]);
  } else {
    const r = rowsOf(p.items, p.two);
    node.append(r.node);
    ups.push(r.update);
  }
  return { node, update() { ups.forEach((u) => u()); } };
}
function applyPill(pageNode, id) {
  pageNode.querySelectorAll(".pill").forEach((b) => b.classList.toggle("active", b.dataset.pill === id));
  pageNode.querySelectorAll(".pane").forEach((x) => x.classList.toggle("hidden", x.dataset.pill !== id));
}
function showPill(pageId, id) {
  pillState[pageId] = id;
  const pageNode = document.querySelector(`.page[data-page="${pageId}"]`);
  applyPill(pageNode, id);
  const b = pageNode.querySelector(`.pill[data-pill="${id}"]`);
  b.scrollIntoView({ block: "nearest", inline: "nearest" });
  render();
}

const views = {}, pageState = {};
let current = null;
function buildTab(tab) {
  const nav = el("div", { class: tab.nav });
  const main = el("main", { class: "main" });
  const view = el("div", { class: "view hidden", "data-view": tab.id }, nav, main);
  const pages = tab.pages.map((p) => {
    const built = buildPage(tab, p);
    main.append(built.node);
    const b = tab.nav === "rail"
      ? el("button", { class: "rail-btn", "data-page": p.id, "data-tip": p.label, title: "", html: icon(p.icon), onclick: () => showPage(tab.id, p.id) })
      : el("button", { class: "side-item", "data-page": p.id, onclick: () => showPage(tab.id, p.id) }, p.label);
    nav.append(b);
    return { p, built, b };
  });
  let add = null;
  if (tab.add) {
    add = el("button", { class: "rail-add", id: "railAdd", title: tab.add.title, html: icon("plus"), onclick: () => tab.add.run() });
    nav.append(el("div", { class: "grow" }), add);
  }
  $("body").append(view);
  views[tab.id] = { tab, view, main, pages, add, update() {
    for (const x of pages) {
      const hide = !!x.p.show && !x.p.show();
      x.b.classList.toggle("hidden", hide);
      x.built.update();
    }
    const cur = pages.find((x) => x.p.id === pageState[tab.id]);
    if (cur && cur.b.classList.contains("hidden")) showPage(tab.id, pages.find((x) => !x.b.classList.contains("hidden")).p.id, true);
    if (add) add.disabled = !tab.add.enabled();
  } };
  showPage(tab.id, tab.pages[0].id, true);
}
function showPage(tabId, pageId, quiet) {
  pageState[tabId] = pageId;
  const v = views[tabId];
  for (const x of v.pages) {
    x.built.node.classList.toggle("hidden", x.p.id !== pageId);
    x.b.classList.toggle("active", x.p.id === pageId);
  }
  v.main.scrollTop = 0;
  if (!quiet) render();
}
function showTab(id) {
  current = id;
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === id));
  for (const [k, v] of Object.entries(views)) v.view.classList.toggle("hidden", k !== id);
  render();
}

// ---------- shell ----------
const spacer = document.querySelector(".tabs .spacer");
for (const t of TABS) {
  spacer.before(el("button", { class: "tab", "data-tab": t.id, html: icon(t.icon) + esc(t.label), onclick: () => showTab(t.id) }));
  buildTab(t);
}
$("btnStart").onclick = () => send({ type: "action", name: "start" });
$("btnPause").onclick = () => send({ type: "action", name: "pause" });
$("btnStop").onclick = () => send({ type: "action", name: "stop" });
$("btnAdvanced").onclick = () => send({ type: "classic" });

function render() {
  if (!state) return;
  document.title = state.name || "Adaption";
  $("statusText").textContent = state.status || "—";
  $("statusDot").className = "dot" + (/pause/i.test(state.status) ? " pause" : !+state.canStart ? " run" : "");
  $("currentField").textContent = gatherOff() ? "Gathering off" : state.currentField || "—";
  $("appName").textContent = state.name || "Adaption";
  $("appVersion").textContent = state.version ? "v" + state.version : "";
  $("btnStart").disabled = !+state.canStart;
  $("btnPause").disabled = !+state.canPause;
  $("btnStop").disabled = !+state.canStop;
  const hk = state.hotkeys || {};
  $("hkStart").textContent = hk.start || ""; $("hkPause").textContent = hk.pause || ""; $("hkStop").textContent = hk.stop || "";
  if (views[current]) views[current].update();
}

// ---------- search ----------
function searchIndex() {
  const out = [];
  for (const t of TABS) for (const p of t.pages) {
    const pageNode = document.querySelector(`.page[data-page="${p.id}"]`);
    const panes = p.pills ? p.pills.map((q) => [q, pageNode.querySelector(`.pane[data-pill="${q.id}"]`)]) : [[null, pageNode]];
    for (const [q, pane] of panes) pane.querySelectorAll(".opt").forEach((opt) => {
      const l = opt.querySelector(".label");
      const text = l ? l.firstChild && l.firstChild.textContent : "";
      if (text && text.trim()) out.push({ text: text.trim(), where: [t.label, p.label, q && q.label].filter(Boolean).join(" › "), t, p, q, opt });
    });
  }
  return out;
}
let index = null, results = [], sel = 0;
function openSearch() {
  index = searchIndex();
  $("search").classList.remove("hidden");
  $("searchInput").value = "";
  drawResults();
  $("searchInput").focus();
}
function closeSearch() { $("search").classList.add("hidden"); }
function drawResults() {
  const q = $("searchInput").value.trim().toLowerCase();
  results = q ? index.filter((r) => (r.text + " " + r.where).toLowerCase().includes(q)).slice(0, 30) : [];
  sel = 0;
  $("searchResults").replaceChildren(...(q && !results.length ? [el("div", { class: "none" }, "Nothing found")] :
    results.map((r, n) => el("button", { class: "result" + (n === sel ? " sel" : ""), onclick: () => go(r) }, r.text, el("small", {}, r.where)))));
}
function go(r) {
  closeSearch();
  showTab(r.t.id);
  showPage(r.t.id, r.p.id);
  if (r.q) showPill(r.p.id, r.q.id);
  r.opt.scrollIntoView({ block: "center" });
  r.opt.classList.remove("flash"); void r.opt.offsetWidth; r.opt.classList.add("flash");
}
$("btnSearch").onclick = () => ($("search").classList.contains("hidden") ? openSearch() : closeSearch());
$("searchInput").addEventListener("input", drawResults);
$("searchInput").addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeSearch();
  else if (e.key === "Enter" && results[sel]) go(results[sel]);
  else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    sel = Math.max(0, Math.min(results.length - 1, sel + (e.key === "ArrowDown" ? 1 : -1)));
    $("searchResults").querySelectorAll(".result").forEach((b, n) => b.classList.toggle("sel", n === sel));
    e.preventDefault();
  }
});
document.addEventListener("keydown", (e) => { if (e.ctrlKey && e.key.toLowerCase() === "f") { e.preventDefault(); openSearch(); } });
document.addEventListener("mousedown", (e) => { if (!$("search").contains(e.target) && !$("btnSearch").contains(e.target)) closeSearch(); });

// ---------- connection ----------
if (host) {
  host.addEventListener("message", (e) => {
    if (e.data && e.data.type === "state") { state = e.data; render(); }
  });
}

// ---------- browser preview: made-up data so the page can be designed without the macro ----------
const demo = (() => {
  if (host) return null;
  const FIELDS = ["Sunflower", "Dandelion", "Mushroom", "Blue Flower", "Clover", "Strawberry", "Spider", "Bamboo", "Pineapple",
    "Stump", "Cactus", "Pumpkin", "Pine Tree", "Rose", "Mountain Top", "Pepper", "Coconut"];
  const PLANTERS = ["", "Plastic", "Candy", "Blue Clay", "Red Clay", "Tacky", "Pesticide", "Heat Treated", "Hydroponic", "Petal", "Planter of Plenty", "Paper", "Ticket"];
  const c = {};
  const v = (value, extra = {}) => ({ value, enabled: 1, visible: 1, ...extra });
  [["Pine Tree", "Squares", 15], ["Rose", "XSnake", 10], ["None", "Snake", 15]].forEach(([f, p, mins], n) => {
    const i = n + 1;
    Object.assign(c, { ["FieldName" + i]: v(f, { options: i === 1 ? FIELDS : ["None", ...FIELDS] }),
      ["FieldPattern" + i]: v(p, { options: ["Snake", "Squares", "XSnake", "Lines", "Diamonds", "Stationary"] }),
      ["FieldPatternSize" + i]: v("M"), ["FieldUntilMins" + i]: v(String(mins)), ["FieldUntilPack" + i]: v("95"),
      ["FieldRotateDirection" + i]: v("None"), ["FieldReturnType" + i]: v("Walk"), ["FieldSprinklerLoc" + i]: v("Center"),
      ["FieldPatternReps" + i]: v(2), ["FieldSprinklerDist" + i]: v(8) });
  });
  for (let i = 2; i <= 7; i++) Object.assign(c, { ["HotbarWhile" + i]: v(i === 2 ? "Always" : i === 3 ? "Microconverter" : "Never",
    { options: ["Never", "Always", "At Hive", "Gathering", "Attacking", "Microconverter", "Whirligig", "Enzymes", "GatherStart", "Snowflake"] }),
    ["HotbarTime" + i]: v(60), ["HBTimeText" + i]: v("1m 0s"), ["HBText" + i]: v("@ Full Pack", { visible: i === 3 ? 1 : 0 }) });
  for (let s = 1; s <= 3; s++) for (let k = 1; k <= 9; k++) Object.assign(c, {
    [`MSlot${s}Cycle${k}Planter`]: v(k === 1 ? "Petal" : "", { options: PLANTERS }),
    [`MSlot${s}Cycle${k}Field`]: v(k === 1 ? FIELDS[s] : "", { options: ["", ...FIELDS] }),
    [`MSlot${s}Cycle${k}AutoFull`]: v("Full", { options: ["Full", "Timed"] }) });
  Object.assign(c, { MondoAction: v("Buff"), FieldBooster1: v("Blue"), FieldBooster2: v("Red"), FieldBooster3: v("None"),
    FieldBoosterMins: v("15"), FieldBoosterMinsUpDown: v(3), AutoFieldBoostButton: v("Auto Field Boost\n[OFF]"),
    ShrineAdd1: v("Clear"), ShrineData1: v("(25) [∞]"), ShrineAdd2: v("Add"), ShrineAddSlot: v("Add to Slot 2", { visible: 0 }),
    StickerStackItem: v("Tickets"), StickerStackModeText: v("Detect"), StickerStackTimer: v(900, { visible: 0 }), StickerPrinterEgg: v("Basic"),
    QuestGatherMins: v(5), QuestGatherReturnBy: v("Walk"), PolarQuestProgress: v("Polar Bear Quest|Pumpkin: 40%|Kill 5 Mantis: 2/5"),
    PlanterMode: v(0), NPreset: v("Blue"), N1priority: v("Comforting"), N2priority: v("Motivating"), N3priority: v("Satisfying"),
    N4priority: v("Refreshing"), N5priority: v("Invigorating"), N1minPercent: v("70"), N2minPercent: v("80"), N3minPercent: v("80"),
    N4minPercent: v("80"), N5minPercent: v("40"), MaxAllowedPlanters: v(3), HarvestInterval: v("2"), MHarvestInterval: v("2 hours"),
    MSlot1CycleNo: v("1"), MSlot2CycleNo: v("1"), MSlot3CycleNo: v("1"),
    HiveSlot: v(1), HiveBees: v("50"), ClaimMethod: v("Detect"), MoveSpeedNum: v("28"), MoveMethod: v("Cannon"), SprinklerType: v("Supreme"),
    ConvertBalloon: v("Every"), ConvertMins: v("30"), ReconnectMethod: v("Deeplink"), ReconnectInterval: v("0"), ReconnectHour: v("0"),
    ReconnectMin: v("0"), DetectedApplicationText: v("Roblox Player"), KeyDelay: v(0), ReleaseChannel: v("Stable"),
    BeesmasGroupBox: v("Beesmas (Inactive)"), SnailTimeText: v("Kill"), ChickTimeText: v("10m"), ChickLevel: v(7), MonsterRespawnTime: v("0") });
  for (const n of ["ClockCheck", "HoneyDisCheck", "StingerCheck", "PolarQuestCheck", "StickerPrinterCheck", "PlasticPlanterCheck",
    "PetalPlanterCheck", "SunflowerFieldCheck", "PineTreeFieldCheck", "NewWalk", "PublicFallback"]) c[n] = v(1);
  const proxy = new Proxy(c, { get: (t, k) => t[k] || (t[k] = v(0)) });
  const st = { type: "state", name: "Adaption", version: "1.1.2", status: "Ready", currentField: "Pine Tree", gatherOff: 0,
    canStart: 1, canPause: 0, canStop: 1, hotkeys: { start: "F1", pause: "F2", stop: "F3" }, controls: proxy,
    globals: { ShrineItem1: "RedExtract", ShrineItem2: "None", AddShrineItem: "BlueExtract" } };
  const FIELD_KEYS = ["FieldName", "FieldPattern", "FieldPatternSize", "FieldUntilMins", "FieldUntilPack", "FieldPatternReps"];
  function handle(msg) {
    if (msg.type === "set") {
      proxy[msg.name].value = msg.value;
      const m = /^FieldPatternSize(\d)UpDown$/.exec(msg.name);
      if (m) proxy["FieldPatternSize" + m[1]].value = SIZES[msg.value - 1];
    } else if (msg.type === "removeField") {
      const last = [3, 2].find((i) => proxy["FieldName" + i].value !== "None") || 1;
      if (last === 1) st.gatherOff = 1;
      else {
        for (let j = msg.slot; j < last; j++) for (const k of FIELD_KEYS) proxy[k + j].value = proxy[k + (j + 1)].value;
        proxy["FieldName" + last].value = "None";
      }
      st.currentField = proxy.FieldName1.value;
    } else if (msg.type === "gatherOn") {
      st.gatherOff = 0;
    } else if (msg.type === "action") {
      st.status = msg.name === "start" ? "Gathering: Pine Tree" : msg.name === "pause" ? "Paused" : "Ready";
      st.canStart = msg.name === "start" ? 0 : 1; st.canPause = msg.name === "start" ? 1 : 0;
    } else if (msg.type === "click" || msg.type === "classic") {
      const t = $("toast"); t.textContent = "In the app this runs: " + (msg.name || "advanced window");
      t.classList.remove("hidden"); setTimeout(() => t.classList.add("hidden"), 1800);
    }
    render();
  }
  setTimeout(() => { state = st; render(); }, 0);
  return { handle };
})();

showTab("gather");
if (host) send({ type: "ready" });
