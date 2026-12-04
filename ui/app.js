// Part of Adaption. GPL-3.0, see LICENSE.md.
//
// The page never stores settings itself. Every change goes to lib/ModernUI.ahk, which applies it to the macro's
// settings control of the same name and runs that control's save handler. AHK then sends back a "state" snapshot
// ({controls: {Name: {value, enabled, visible, options?}}, globals, status, ...}) and the page redraws from it, so the
// page always shows what was actually saved. Interactive elements carry data-ctl / data-click with that control
// name; tests/ModernUI.test.ahk relies on those hooks.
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
  gather: "M12 21v-8M12 13c0-4 3-6 7-6 0 4-3 6-7 6zM12 13c0-3-2-5-6-5 0 3 2 5 6 5z",
  collect: "M4 8h16l-1.5 11h-13zM8 8l4-4 4 4",
  kill: "M12 3v4M12 17v4M3 12h4M17 12h4M17 12a5 5 0 1 1-10 0a5 5 0 1 1 10 0",
  boost: "M13 3 5 14h6l-1 7 8-11h-6z",
  quests: "M6 4h12v16H6zM9 9h6M9 13h6M9 17h4",
  planters: "M6 11h12l-1.5 9h-9zM12 11V7M12 7c0-2 2-3 4-3 0 2-2 3-4 3z",
  settings: "M12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2",
  list: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  edit: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  close: "M6 6l12 12M18 6 6 18",
  plus: "M12 5v14M5 12h14",
  memory: "M5 5h14v14H5zM9 9h.01M15 15h.01M15 9h.01M9 15h.01",
  drop: "M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z",
  snow: "M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9",
  blender: "M7 4h10l-1 16H8zM7 9h10",
  bug: "M8 9h8v7a4 4 0 0 1-8 0zM9 9a3 3 0 0 1 6 0M4 12h4M16 12h4M5 17l3-1M19 17l-3-1",
  stinger: "M12 4 21 20H3zM12 10v4M12 17h.01",
  crown: "M4 18h16l-1-10-4 4-3-6-3 6-4-4z",
  hotbar: "M3 8h18v8H3zM9 8v8M15 8v8",
  wind: "M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3",
  sticker: "M5 5h14v9l-5 5H5zM14 19v-5h5",
  bear: "M7 7a2 2 0 1 1 0 .01M17 7a2 2 0 1 1 0 .01M12 8a6 6 0 0 1 6 6c0 3-3 5-6 5s-6-2-6-5a6 6 0 0 1 6-6z",
  bee: "M12 6a4 6 0 0 1 0 12a4 6 0 0 1 0-12zM8.5 10h7M8.5 14h7M9 6 6 3M15 6l3-3",
  sliders: "M4 7h10M18 7h2M4 17h4M12 17h8M14 5v4M8 15v4",
  clock: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0a9 9 0 0 1 18 0",
  plug: "M9 3v5M15 3v5M7 8h10v3a5 5 0 0 1-10 0zM12 16v5",
  keyboard: "M3 7h18v10H3zM7 11h.01M11 11h.01M15 11h.01M8 14h8",
  info: "M12 8h.01M11 12h1v5h1M21 12a9 9 0 1 1-18 0a9 9 0 0 1 18 0",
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
const row = (label, ...right) => el("div", { class: "opt" }, el("span", { class: "label" }, label), ...right);
function vis(node, o) { node.classList.toggle("hidden", !!o.show && !o.show()); }

// ---------- widgets: each returns {node, update()} ----------
// checkbox row: [x] Label ........ hint
function toggle(name, label, o = {}) {
  const box = el("button", { class: "chk", "data-ctl": name, title: label,
    onclick: () => set(name, box.classList.contains("on") ? 0 : 1) });
  const text = el("span", { class: "label chk-label", onclick: () => !box.disabled && box.click() }, label);
  const hint = el("span", { class: "hint" });
  const node = el("div", { class: "opt" }, box, text, hint);
  return { node, update() {
    box.classList.toggle("on", !!+ctl(name).value);
    box.disabled = !on(name);
    node.classList.toggle("disabled", !on(name));
    hint.textContent = o.hint ? String(ctl(o.hint).value).trim() : "";
    vis(node, o);
  } };
}
// "‹ value ›" for arrow-button settings; display = label control (or o.text()), prefix = button prefix ("MA" -> MALeft/MARight)
function cycle(display, prefix, label, o = {}) {
  const span = el("span");
  const l = el("button", { "data-click": prefix + "Left", title: "Previous", onclick: () => click(prefix + "Left") }, "‹");
  const r = el("button", { "data-click": prefix + "Right", title: "Next", onclick: () => click(prefix + "Right") }, "›");
  const node = row(label, el("div", { class: "cycle" }, l, span, r));
  return { node, update() {
    span.textContent = o.text ? o.text() : ctl(display).value;
    l.disabled = !on(prefix + "Left") && !on(display);
    r.disabled = !on(prefix + "Right") && !on(display);
    if (state && state.controls[prefix + "Left"]) { l.disabled = !on(prefix + "Left"); r.disabled = !on(prefix + "Right"); }
    vis(node, o);
  } };
}
// small UpDown range as "− n +"; o.display shows another control's text (e.g. "10m") instead of the raw value
function stepper(name, label, min, max, o = {}) {
  const span = el("span");
  const dec = el("button", { "data-step": "-1", onclick: () => set(name, Math.max(min, +ctl(name).value - 1)) }, "−");
  const inc = el("button", { "data-step": "1", onclick: () => set(name, Math.min(max, +ctl(name).value + 1)) }, "+");
  const node = row(label, el("div", { class: "stepper", "data-ctl": name }, dec, span, inc));
  return { node, update() {
    span.textContent = o.display ? (o.format || String)(ctl(o.display).value) : ctl(name).value;
    dec.disabled = inc.disabled = !on(name) || (o.lockIf && o.lockIf());
    vis(node, o);
  } };
}
// number box for an Edit or a wide UpDown
function number(name, label, o = {}) {
  const input = el("input", { type: "number", min: String(o.min ?? 0), max: o.max ?? "", "data-ctl": name });
  input.addEventListener("change", () => {
    let v = Math.max(o.min ?? 0, Math.round(+input.value || 0));
    if (o.max !== undefined) v = Math.min(o.max, v);
    set(name, v);
  });
  const hint = el("span", { class: "hint" });
  const node = row(label, hint, input);
  return { node, input, update() {
    if (document.activeElement !== input) input.value = ctl(name).value;
    input.disabled = !on(name);
    hint.textContent = o.hint ? (o.hintFormat || String)(ctl(o.hint).value) : o.unit || "";
    vis(node, o);
  } };
}
// free text (private server link etc.); o.secret hides it until focused
function text(name, label, o = {}) {
  const input = el("input", { type: o.secret ? "password" : "text", "data-ctl": name, spellcheck: "false", placeholder: o.placeholder || "" });
  input.addEventListener("change", () => set(name, input.value.trim()));
  if (o.secret) { input.addEventListener("focus", () => (input.type = "text")); input.addEventListener("blur", () => (input.type = "password")); }
  const node = row(label, input);
  return { node, update() {
    if (document.activeElement !== input) input.value = ctl(name).value;
    input.disabled = !on(name);
    vis(node, o);
  } };
}
function select(name, label, o = {}) {
  const s = el("select", { "data-ctl": name, onchange: () => set(name, s.value) });
  const node = row(label, s);
  return { node, update() {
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
function button(name, label, caption, o = {}) {
  const b = el("button", { class: "btn", "data-click": name, onclick: () => click(name) }, caption);
  const node = row(label, b);
  return { node, update() {
    b.disabled = !on(name);
    if (o.caption) b.textContent = o.caption(ctl(name).value);
    vis(node, o);
  } };
}
// one label with two small checkboxes (bug run: kill + loot)
function pair(label, a, b) {
  const mk = (n, t) => {
    const box = el("button", { class: "chk", "data-ctl": n, onclick: () => set(n, box.classList.contains("on") ? 0 : 1) });
    return [box, el("label", {}, box, t)];
  };
  const [ba, la] = mk(a, "Kill"), [bb, lb] = mk(b, "Loot");
  const node = row(label, el("div", { class: "pair" }, la, lb));
  return { node, update() {
    for (const [box, n] of [[ba, a], [bb, b]]) { box.classList.toggle("on", !!+ctl(n).value); box.disabled = !on(n); }
    node.classList.toggle("disabled", !on(a));
  } };
}
function info(label, value, o = {}) {
  const v = el("span", { class: "hint" });
  const node = row(label, v);
  return { node, update() { v.textContent = value(); vis(node, o); } };
}
// multi-line read-only text (quest progress)
function block(display) {
  const node = el("div", { class: "note" });
  return { node, update() { node.textContent = String(ctl(display).value || "").replace(/\|/g, "\n").trim() || "No quest yet"; node.style.whiteSpace = "pre-line"; } };
}
const CHECKS = (list) => list.map(([n, l]) => toggle(n, l));
const custom = (node, update) => ({ node, update });

// ---------- Gather ----------
function buildGather() {
  const updaters = [], fields = el("div", { class: "fields" });
  for (const i of [1, 2, 3]) {
    const time = el("span", { class: "time" }), fname = el("span", { class: "fname" }), summary = el("span", { class: "summary" });
    const box = el("div", { class: "field", "data-field": i });
    const editBtn = el("button", { class: "icon-btn edit-btn", title: "Edit", "data-edit": i, html: icon("edit"),
      onclick: () => box.classList.toggle("open") });
    const removeBtn = i > 1 ? el("button", { class: "icon-btn", title: "Remove", "data-remove": i, html: icon("close"),
      onclick: () => set("FieldName" + i, "None") }) : null;
    const lock = el("span", { class: "lock" }, "locked while running");
    box.append(el("div", { class: "field-row" }, time, el("span", {}, "–"), fname, summary, lock, editBtn, ...(removeBtn ? [removeBtn] : [])));

    const size = el("div", { class: "seg", "data-ctl": `FieldPatternSize${i}UpDown` },
      ...SIZES.map((s, n) => el("button", { "data-v": n + 1, onclick: () => set(`FieldPatternSize${i}UpDown`, n + 1) }, s)));
    const pack = el("input", { type: "range", min: "5", max: "100", step: "5", "data-ctl": `FieldUntilPack${i}UpDown` });
    const packOut = el("output");
    pack.addEventListener("input", () => (packOut.textContent = pack.value + "%"));
    pack.addEventListener("change", () => set(`FieldUntilPack${i}UpDown`, Math.round(+pack.value / 5)));

    const items = [
      select("FieldName" + i, "Field"),
      select("FieldPattern" + i, "Pattern"),
      custom(row("Size", size), () => size.querySelectorAll("button").forEach((b, n) => {
        b.classList.toggle("on", SIZES[n] === ctl("FieldPatternSize" + i).value);
        b.disabled = !on("FieldPatternSize" + i);
      })),
      stepper("FieldPatternReps" + i, "Repeat", 1, 9),
      toggle("FieldPatternShift" + i, "Shift-lock while gathering"),
      toggle("FieldPatternInvertFB" + i, "Flip forward/back"),
      toggle("FieldPatternInvertLR" + i, "Flip left/right"),
      toggle("FieldDriftCheck" + i, "Correct drift"),
      cycle("FieldRotateDirection" + i, "FRD" + i, "Turn camera"),
      stepper("FieldRotateTimes" + i, "Turns", 1, 4, { lockIf: () => ctl("FieldRotateDirection" + i).value === "None" }),
      number("FieldUntilMins" + i, "Minutes", { unit: "min" }),
      custom(row("Bag full at", el("div", { class: "range" }, pack, packOut)), () => {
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
      box.classList.toggle("hidden", name === "None");
      box.classList.toggle("current", !!state && name === state.currentField);
      box.classList.toggle("locked", !on("FieldName" + i));
      time.textContent = String(ctl("FieldUntilMins" + i).value || 0).padStart(2, "0") + ":00";
      fname.textContent = name;
      summary.textContent = `${ctl("FieldPattern" + i).value} ${ctl("FieldPatternSize" + i).value} · ${ctl("FieldUntilPack" + i).value}%`;
      if (removeBtn) removeBtn.disabled = !on("FieldName" + i);
      items.forEach((it) => it.update());
    });
  }
  const section = el("div", { class: "section", id: "g-fields" }, el("div", { class: "section-title" }, el("span", {}, "Fields")), fields);
  return {
    nodes: [section],
    rail: [{ id: "g-fields", icon: "list", title: "Fields" }],
    add: {
      title: "Add a field",
      enabled: () => [2, 3].some((i) => ctl("FieldName" + i).value === "None" && on("FieldName" + i)),
      run() {
        const i = [2, 3].find((n) => ctl("FieldName" + n).value === "None");
        if (!i) return;
        const first = (ctl("FieldName" + i).options || []).find((x) => x !== "None");
        if (first) set("FieldName" + i, first);
        document.querySelector(`[data-field="${i}"]`).classList.add("open");
      },
    },
    update() { updaters.forEach((u) => u()); },
  };
}

// ---------- Boost ----------
const TIMED = ["Always", "At Hive", "Gathering", "Attacking", "GatherStart", "Snowflake"];
function hotbarSlot(i) {
  const s = select("HotbarWhile" + i, "Slot " + i);
  const secs = el("input", { type: "number", min: "1", max: "99999", "data-ctl": "HotbarTime" + i, title: "Seconds between uses" });
  secs.addEventListener("change", () => set("HotbarTime" + i, Math.min(99999, Math.max(1, Math.round(+secs.value || 1)))));
  const every = el("span", { class: "hint" });
  const max = el("input", { type: "number", min: "1", max: "100", "data-ctl": "HotbarMax" + i, title: "Stop at this snowflake %" });
  max.addEventListener("change", () => set("HotbarMax" + i, Math.min(100, Math.max(1, Math.round(+max.value || 1)))));
  const when = el("span", { class: "hint" });
  const sel = s.node.querySelector("select");
  const node = el("div", { class: "opt" }, el("span", { class: "label" }, "Slot " + i), when, every, secs, max, sel);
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
    const node = el("div", { class: "opt" }, el("span", { class: "label" }, "Slot " + n), what, b.node.querySelector("button"));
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
  const add = button("ShrineAddSlot", "", "", { caption: (v) => v || "Add" });
  const editing = () => shown("ShrineAddSlot");
  const extras = [pick, amount, repeat, forever, add];
  extras.forEach((x) => (x.node.dataset.adding = "1"));
  return [...slots, ...extras.map((x) => custom(x.node, () => { x.update(); x.node.classList.toggle("hidden", !editing()); }))];
}

// ---------- Quests ----------
function quest(name, title, o = {}) {
  return { id: "q-" + name.toLowerCase(), icon: o.icon || "bear", title, items: [
    toggle(name + "QuestCheck", "Do " + title + " quests"),
    ...(o.interrupt ? [toggle(name + "QuestGatherInterruptCheck", "May interrupt gathering")] : []),
    block(name + "QuestProgress"),
  ] };
}

// ---------- tab definitions ----------
const isMondo = (v) => () => ctl("MondoAction").value === v;
const TABS = [
  { id: "gather", label: "Gather", icon: "gather", build: buildGather },
  { id: "collect", label: "Collect", icon: "collect", sections: () => [
    { id: "c-main", icon: "collect", title: "Collect", items: [
      toggle("ClockCheck", "Wealth Clock"),
      toggle("MondoBuffCheck", "Mondo Chick"),
      cycle("MondoAction", "MA", "Mondo"),
      number("MondoSecs", "Stay for", { unit: "sec", show: isMondo("Buff") }),
      cycle("MondoLootDirection", "MLD", "Loot side", { show: isMondo("Kill") }),
      toggle("AntPassCheck", "Ant Pass"),
      cycle("AntPassAction", "APA", "Ant Pass use"),
      toggle("AntPassBuyCheck", "Buy passes with tickets"),
      toggle("HoneystormCheck", "Honeystorm"),
    ] },
    { id: "c-memory", icon: "memory", title: "Memory Match", items: [
      ...CHECKS([["NormalMemoryMatchCheck", "Normal"], ["NightMemoryMatchCheck", "Night"],
        ["MegaMemoryMatchCheck", "Mega"], ["ExtremeMemoryMatchCheck", "Extreme"]]),
      button("MemoryMatchOptions", "Items to skip", "Choose…"),
    ] },
    { id: "c-disp", icon: "drop", title: "Dispensers", grid: true, items: CHECKS([
      ["HoneyDisCheck", "Honey"], ["TreatDisCheck", "Treat"], ["BlueberryDisCheck", "Blueberry"],
      ["StrawberryDisCheck", "Strawberry"], ["CoconutDisCheck", "Coconut"], ["RoyalJellyDisCheck", "Royal Jelly"],
      ["GlueDisCheck", "Glue"], ["RoboPassCheck", "Robo Pass"]]) },
    { id: "c-beesmas", icon: "snow", title: "Beesmas", titleFrom: "BeesmasGroupBox", grid: true, items: CHECKS([
      ["BeesmasGatherInterruptCheck", "May interrupt gathering"], ["StockingsCheck", "Stockings"], ["WreathCheck", "Honey Wreath"],
      ["FeastCheck", "Feast"], ["RBPDelevelCheck", "Robo Party de-level"], ["GingerbreadCheck", "Gingerbread"],
      ["SnowMachineCheck", "Snow Machine"], ["CandlesCheck", "Candles"], ["WinterMemoryMatchCheck", "Winter Memory Match"],
      ["SamovarCheck", "Samovar"], ["LidArtCheck", "Lid Art"], ["GummyBeaconCheck", "Gummy Beacon"]]) },
    { id: "c-blender", icon: "blender", title: "Blender", items: [1, 2, 3].map((n) =>
      info("Slot " + n, () => {
        const m = /\((\d+)\)\s*\[(.+)\]/.exec(ctl("BlenderData" + n).value || "");
        return !m || m[1] === "0" ? "empty" : `amount ${m[1]}, repeat ${m[2] === "∞" ? "forever" : m[2]}`;
      })) },
  ] },
  { id: "kill", label: "Kill", icon: "kill", sections: () => [
    { id: "k-bugs", icon: "bug", title: "Mobs", items: [
      toggle("BugRunCheck", "All mobs"),
      number("MonsterRespawnTime", "Respawn time reduction", { max: 40, unit: "%" }),
      toggle("BugrunInterruptCheck", "May interrupt gathering"),
      ...[["Ladybugs", "Ladybugs"], ["RhinoBeetles", "Rhino Beetles"], ["Spider", "Spider"], ["Mantis", "Mantis"],
        ["Scorpions", "Scorpions"], ["Werewolf", "Werewolf"]].map(([k, l]) => pair(l, `Bugrun${k}Check`, `Bugrun${k}Loot`)),
    ] },
    { id: "k-stingers", icon: "stinger", title: "Vicious Bee", items: [
      toggle("StingerCheck", "Hunt Vicious Bee"),
      toggle("StingerDailyBonusCheck", "Daily bonus only"),
      ...CHECKS([["StingerCloverCheck", "Clover"], ["StingerSpiderCheck", "Spider"], ["StingerCactusCheck", "Cactus"],
        ["StingerRoseCheck", "Rose"], ["StingerMountainTopCheck", "Mountain Top"], ["StingerPepperCheck", "Pepper"]]),
    ] },
    { id: "k-bosses", icon: "crown", title: "Bosses", items: [
      toggle("KingBeetleCheck", "King Beetle"),
      toggle("KingBeetleBabyCheck", "King Beetle with Baby Love"),
      toggle("KingBeetleAmuletMode", "Keep King Beetle amulet", { hint: "KingBeetleAmuletModeText" }),
      toggle("TunnelBearCheck", "Tunnel Bear"),
      toggle("TunnelBearBabyCheck", "Tunnel Bear with Baby Love"),
      toggle("CocoCrabCheck", "Coconut Crab"),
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
  { id: "boost", label: "Boost", icon: "boost", sections: () => [
    { id: "b-field", icon: "boost", title: "Field boosters", items: [
      ...[1, 2, 3].map((n) => cycle("FieldBooster" + n, "FB" + n, n === 1 ? "First" : n === 2 ? "Then" : "Then")),
      stepper("FieldBoosterMinsUpDown", "Space them by", 0, 12, { display: "FieldBoosterMins", format: (v) => v + " min" }),
      toggle("BoostChaserCheck", "Gather in the boosted field"),
      button("AutoFieldBoostButton", "Auto field boost", "", { caption: (v) => (/ON/.test(v) ? "On" : "Off") + " · Set up…" }),
      button("BoostedFieldSelectButton", "Fields to follow boosts into", "Choose…"),
    ] },
    { id: "b-hotbar", icon: "hotbar", title: "Hotbar", items: [2, 3, 4, 5, 6, 7].map(hotbarSlot) },
    { id: "b-shrine", icon: "wind", title: "Wind Shrine", items: shrine() },
    { id: "b-stickers", icon: "sticker", title: "Stickers", items: [
      toggle("StickerStackCheck", "Sticker Stack"),
      cycle("StickerStackItem", "SSI", "Put in"),
      cycle("StickerStackModeText", "SSM", "When", { text: () => ctl("StickerStackModeText").value === "Detect" ? "When ready" : "Timer" }),
      number("StickerStackTimer", "Every", { min: 900, max: 86400, hint: "StickerStackModeText", hintFormat: (v) => v, show: () => shown("StickerStackTimer") }),
      ...CHECKS([["StickerStackHive", "Use hive skins"], ["StickerStackCub", "Use cub skins"], ["StickerStackVoucher", "Use vouchers"]]),
      toggle("StickerPrinterCheck", "Sticker Printer"),
      cycle("StickerPrinterEgg", "SPE", "Egg"),
    ] },
  ] },
  { id: "quests", label: "Quests", icon: "quests", sections: () => [
    { id: "q-settings", icon: "sliders", title: "Quest gathering", items: [
      number("QuestGatherMins", "Gather at most", { min: 1, max: 999, unit: "min" }),
      cycle("QuestGatherReturnBy", "QGRB", "Go home by"),
      toggle("QuestBoostCheck", "Use the Boost tab for quests"),
    ] },
    quest("Polar", "Polar Bear", { interrupt: true }),
    quest("Black", "Black Bear"),
    quest("Brown", "Brown Bear"),
    quest("Honey", "Honey Bee", { icon: "bee" }),
    quest("Bucko", "Bucko Bee", { interrupt: true, icon: "bee" }),
    quest("Riley", "Riley Bee", { interrupt: true, icon: "bee" }),
  ] },
  { id: "planters", label: "Planters", icon: "planters", sections: () => buildPlanters() },
  { id: "settings", label: "Settings", icon: "settings", sections: () => buildSettings() },
];

// ---------- Planters ----------
const mode = () => +ctl("PlanterMode").value;
function modeSwitch() {
  const names = ["Off", "Manual", "Automatic"];
  const seg = el("div", { class: "seg", "data-ctl": "PlanterMode" },
    ...names.map((n, v) => el("button", { "data-v": v, onclick: () => set("PlanterMode", v) }, n)));
  return custom(row("Planters", seg), () => seg.querySelectorAll("button").forEach((b, v) => {
    b.classList.toggle("on", mode() === v);
    b.disabled = !on("PlanterMode");
  }));
}
function nectarRow(n) {
  const c = cycle("N" + n + "priority", "NP" + n, "");
  const s = stepper(`N${n}minPercentUpDown`, "", 1, 9, { display: `N${n}minPercent`, format: (v) => "min " + v + "%" });
  const node = el("div", { class: "opt" }, el("span", { class: "label" }, ["1st", "2nd", "3rd", "4th", "5th"][n - 1]),
    c.node.querySelector(".cycle"), s.node.querySelector(".stepper"));
  return custom(node, () => { c.update(); s.update(); });
}
function manualSlot(s) {
  const tbody = el("tbody");
  const rows = [];
  for (let c = 1; c <= 9; c++) {
    const p = select(`MSlot${s}Cycle${c}Planter`, ""), f = select(`MSlot${s}Cycle${c}Field`, "");
    const g = toggle(`MSlot${s}Cycle${c}Glitter`, ""), a = select(`MSlot${s}Cycle${c}AutoFull`, "");
    const tr = el("tr", {}, el("td", { class: "num" }, String(c)), el("td", {}, p.node.querySelector("select")),
      el("td", {}, f.node.querySelector("select")), el("td", {}, g.node.querySelector(".chk")), el("td", {}, a.node.querySelector("select")));
    tbody.append(tr);
    rows.push(() => {
      [p, f, g, a].forEach((x) => x.update());
      const prevField = c === 1 ? "x" : ctl(`MSlot${s}Cycle${c - 1}Field`).value;
      tr.classList.toggle("hidden", !prevField && !ctl(`MSlot${s}Cycle${c}Planter`).value);
    });
  }
  const table = el("table", { class: "table" },
    el("thead", {}, el("tr", {}, el("th", {}, "#"), el("th", {}, "Planter"), el("th", {}, "Field"), el("th", {}, "Glitter"), el("th", {}, "Harvest"))), tbody);
  const cur = cycle("MSlot" + s + "CycleNo", "MSlot" + s, "Current cycle");
  return [custom(table, () => rows.forEach((r) => r())), cur];
}
function slotChecks(prefix, label) {
  const all = toggle(prefix + "A", label);
  const boxes = [1, 2, 3].map((n) => toggle(prefix + n, "Slot " + n));
  const node = el("div", { class: "opt" }, ...Array.from(all.node.children),
    el("div", { class: "pair" }, ...boxes.map((b, n) => el("label", {}, b.node.querySelector(".chk"), "Slot " + (n + 1)))));
  return custom(node, () => { all.update(); boxes.forEach((b) => b.update()); node.classList.toggle("disabled", !on(prefix + "A")); });
}
const NECTAR = { COM: "Comforting", SAT: "Satisfying", MOT: "Motivating", REF: "Refreshing", INV: "Invigorating" };
function buildPlanters() {
  const auto = () => mode() === 2, manual = () => mode() === 1;
  const fields = [["Dandelion", "COM"], ["Sunflower", "SAT"], ["Mushroom", "MOT"], ["BlueFlower", "REF"], ["Clover", "INV"],
    ["Spider", "MOT"], ["Strawberry", "REF"], ["Bamboo", "COM"], ["Pineapple", "SAT"], ["Stump", "MOT"], ["Cactus", "INV"],
    ["Pumpkin", "SAT"], ["PineTree", "COM"], ["Rose", "MOT"], ["MountainTop", "INV"], ["Coconut", "REF"], ["Pepper", "INV"]];
  return [
    { id: "p-mode", icon: "planters", title: "Planters", items: [
      modeSwitch(),
      button("TimersButton", "Planter timers", "", { caption: () => "Show / hide" }),
      custom(el("div", { class: "note" }, "Manual: you pick the planter and field for each cycle. Automatic: Adaption picks them from your nectar goals."), () => {}),
    ] },
    // automatic
    { id: "p-nectar", icon: "drop", title: "Nectar goals", show: auto, items: [
      cycle("NPreset", "NP", "Preset"), ...[1, 2, 3, 4, 5].map(nectarRow)] },
    { id: "p-harvest", icon: "clock", title: "Harvest", show: auto, items: [
      stepper("MaxAllowedPlanters", "Planters at once", 0, 3),
      toggle("AutomaticHarvestInterval", "Pick the harvest time automatically"),
      toggle("HarvestFullGrown", "Wait until fully grown"),
      number("HarvestInterval", "Harvest every", { min: 1, max: 99, unit: "hours", show: () => shown("HarvestInterval") }),
      toggle("gotoPlanterField", "Only gather in planter fields"),
      toggle("gatherFieldSipping", "Gather in fields that need nectar"),
      toggle("ConvertFullBagHarvest", "Convert first if the bag is full"),
      toggle("GatherPlanterLoot", "Collect planter loot"),
    ] },
    { id: "p-allowed", icon: "planters", title: "Planters to use", show: auto, grid: true, items: CHECKS([
      ["PlasticPlanterCheck", "Plastic"], ["CandyPlanterCheck", "Candy"], ["BlueClayPlanterCheck", "Blue Clay"], ["RedClayPlanterCheck", "Red Clay"],
      ["TackyPlanterCheck", "Tacky"], ["PesticidePlanterCheck", "Pesticide"], ["HeatTreatedPlanterCheck", "Heat-Treated"],
      ["HydroponicPlanterCheck", "Hydroponic"], ["PetalPlanterCheck", "Petal"], ["PlanterOfPlentyCheck", "Plenty"],
      ["PaperPlanterCheck", "Paper"], ["TicketPlanterCheck", "Ticket"]]) },
    { id: "p-fields", icon: "gather", title: "Fields to use", show: auto, grid: true, items: fields.map(([f, n]) =>
      toggle(f + "FieldCheck", `${pretty(f)} · ${NECTAR[n]}`)) },
    // manual
    ...[1, 2, 3].map((s) => ({ id: "p-slot" + s, icon: "list", title: "Slot " + s, show: manual, items: manualSlot(s) })),
    { id: "p-manual", icon: "sliders", title: "Manual options", show: manual, items: [
      cycle("MHarvestInterval", "MHI", "Harvest every"),
      slotChecks("MPuffMode", "Don't harvest automatically"),
      slotChecks("MPlanterGather", "Gather in planter fields"),
      toggle("MConvertFullBagHarvest", "Convert first if the bag is full"),
      toggle("MGatherPlanterLoot", "Collect planter loot"),
    ] },
  ];
}

// ---------- Settings ----------
function reconnectTime() {
  const mk = (n) => {
    const i = el("input", { type: "number", min: "0", max: n === "ReconnectHour" ? "23" : "59", "data-ctl": n, style: "width:46px" });
    i.addEventListener("change", () => set(n, Math.max(0, Math.round(+i.value || 0))));
    return i;
  };
  const h = mk("ReconnectHour"), m = mk("ReconnectMin");
  const node = row("Starting at", h, el("span", {}, ":"), m, el("span", { class: "hint" }, "UTC"));
  return custom(node, () => {
    for (const [i, n] of [[h, "ReconnectHour"], [m, "ReconnectMin"]]) {
      if (document.activeElement !== i) i.value = String(ctl(n).value).padStart(2, "0");
      i.disabled = !on(n);
    }
  });
}
function buildSettings() {
  const about = el("div", { class: "about" });
  return [
    { id: "s-hive", icon: "bee", title: "Hive", items: [
      stepper("HiveSlot", "Hive slot", 1, 6),
      number("HiveBees", "Bees in hive", { min: 0, max: 50 }),
      cycle("ClaimMethod", "CM", "Claim hive by"),
    ] },
    { id: "s-char", icon: "gather", title: "Character", items: [
      text("MoveSpeedNum", "Walk speed (without haste)"),
      toggle("NewWalk", "Correct for speed changes"),
      cycle("MoveMethod", "MM", "Travel by"),
      cycle("SprinklerType", "ST", "Sprinkler"),
      cycle("ConvertBalloon", "CB", "Convert balloon"),
      number("ConvertMins", "Every", { unit: "min", show: () => /every/i.test(ctl("ConvertBalloon").value) }),
      toggle("DisableToolUse", "Don't swing the tool"),
    ] },
    { id: "s-reconnect", icon: "plug", title: "Reconnect", items: [
      text("PrivServer", "Private server link", { secret: true, placeholder: "roblox.com/share?code=…" }),
      cycle("ReconnectMethod", "RM", "Join with"),
      number("ReconnectInterval", "Rejoin every", { min: 0, max: 24, unit: "hours" }),
      reconnectTime(),
      toggle("PublicFallback", "Use a public server if that fails"),
      button("RefreshDetectedApplication", "Roblox app", "Check", { caption: () => "Check" }),
      info("Detected", () => ctl("DetectedApplicationText").value || "—"),
      button("TestReconnectButton", "Test reconnect (closes Roblox)", "Test"),
    ] },
    { id: "s-input", icon: "keyboard", title: "Input", items: [
      number("KeyDelay", "Extra key delay", { min: 0, max: 9999, unit: "ms" }),
      button("HotkeyGUI", "Hotkeys", "Change…"),
    ] },
    { id: "s-updates", icon: "info", title: "Updates", items: [
      cycle("ReleaseChannel", "RC", "Update channel"),
      button("ResetFieldDefaultsButton", "Field settings", "Reset to defaults…"),
    ] },
    { id: "s-about", icon: "info", title: "About", items: [custom(about, () => {
      about.innerHTML = `<b>${esc(state.name)} ${esc(state.version)}</b><br>` +
        "Free software under the GNU General Public License v3. Built on the open-source Natro Macro (Natro Team, GPL-3.0). " +
        "Source code: github.com/Timmeyfn/Adaption";
    }), custom(el("div", { class: "opt" }, el("span", { class: "label" }, "Webhooks, stats and tools"),
      el("button", { class: "btn", onclick: () => send({ type: "classic" }) }, "Open advanced window")), () => {})] },
  ];
}

// ---------- generic section tabs ----------
function buildSections(tab) {
  const secs = tab.sections(), nodes = [], ups = [];
  for (const s of secs) {
    const titleText = el("span", {}, s.title);
    const panel = el("div", { class: "panel" + (s.grid ? " grid" : "") }, ...s.items.map((it) => it.node));
    const node = el("div", { class: "section", id: s.id }, el("div", { class: "section-title" }, titleText), panel);
    nodes.push(node);
    ups.push(() => {
      if (s.titleFrom && ctl(s.titleFrom).value) titleText.textContent = ctl(s.titleFrom).value;
      s.items.forEach((it) => it.update());
      if (s.show) node.classList.toggle("hidden", !s.show());
    });
  }
  return { nodes, rail: secs.filter((s) => !s.noRail).map((s) => ({ id: s.id, icon: s.icon, title: s.title })), update() { ups.forEach((u) => u()); } };
}

// ---------- shell ----------
const built = {};
let current = null;

function showTab(id) {
  const tab = TABS.find((t) => t.id === id);
  current = id;
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === id));
  for (const [k, v] of Object.entries(built)) v.nodes.forEach((n) => n.classList.toggle("hidden", k !== id));
  if (!built[id]) {
    built[id] = tab.build ? tab.build() : buildSections(tab);
    $("content").append(...built[id].nodes);
  }
  const rail = $("rail");
  rail.replaceChildren(...built[id].rail.map((r, n) => el("button", {
    class: "rail-btn" + (n === 0 ? " active" : ""), title: r.title, html: icon(r.icon), "data-sec": r.id,
    onclick: (e) => {
      rail.querySelectorAll(".rail-btn").forEach((b) => b.classList.toggle("active", b === e.currentTarget));
      document.getElementById(r.id).scrollIntoView({ behavior: "smooth", block: "start" });
    } })));
  if (built[id].add) {
    const add = el("button", { class: "rail-add", id: "railAdd", title: built[id].add.title, html: icon("plus"),
      onclick: () => built[id].add.run() });
    rail.append(el("div", { class: "grow" }), add);
  }
  $("content").scrollTop = 0;
  render();
}

$("tabs").append(...TABS.map((t) => el("button", { class: "tab", "data-tab": t.id, html: icon(t.icon) + t.label,
  onclick: () => showTab(t.id) })));
$("btnStart").onclick = () => send({ type: "action", name: "start" });
$("btnPause").onclick = () => send({ type: "action", name: "pause" });
$("btnStop").onclick = () => send({ type: "action", name: "stop" });

function render() {
  if (!state) return;
  document.title = state.name || "Adaption";
  $("statusText").textContent = state.status || "—";
  $("statusDot").className = "dot" + (/pause/i.test(state.status) ? " pause" : !+state.canStart ? " run" : "");
  $("currentField").textContent = state.currentField || "—";
  $("btnStart").disabled = !+state.canStart;
  $("btnPause").disabled = !+state.canPause;
  $("btnStop").disabled = !+state.canStop;
  const hk = state.hotkeys || {};
  $("hkStart").textContent = hk.start || ""; $("hkPause").textContent = hk.pause || ""; $("hkStop").textContent = hk.stop || "";
  const b = built[current];
  if (b) b.update();
  document.querySelectorAll("#rail .rail-btn[data-sec]").forEach((btn) =>
    btn.classList.toggle("hidden", !!$(btn.dataset.sec) && $(btn.dataset.sec).classList.contains("hidden")));
  const add = $("railAdd");
  if (add && b.add) add.disabled = !b.add.enabled();
}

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
    PlanterMode: v(2), NPreset: v("Blue"), N1priority: v("Comforting"), N2priority: v("Motivating"), N3priority: v("Satisfying"),
    N4priority: v("Refreshing"), N5priority: v("Invigorating"), N1minPercent: v("70"), N2minPercent: v("80"), N3minPercent: v("80"),
    N4minPercent: v("80"), N5minPercent: v("40"), MaxAllowedPlanters: v(3), HarvestInterval: v("2"), MHarvestInterval: v("2 hours"),
    MSlot1CycleNo: v("1"), MSlot2CycleNo: v("1"), MSlot3CycleNo: v("1"),
    HiveSlot: v(6), HiveBees: v("50"), ClaimMethod: v("Detect"), MoveSpeedNum: v("28"), MoveMethod: v("Cannon"), SprinklerType: v("Supreme"),
    ConvertBalloon: v("Every"), ConvertMins: v("30"), ReconnectMethod: v("Deeplink"), ReconnectInterval: v("0"), ReconnectHour: v("0"),
    ReconnectMin: v("0"), DetectedApplicationText: v("Roblox Player"), KeyDelay: v(0), ReleaseChannel: v("Stable"),
    BeesmasGroupBox: v("Beesmas (Inactive)"), SnailTimeText: v("Kill"), ChickTimeText: v("10m"), ChickLevel: v(7) });
  for (const n of ["ClockCheck", "HoneyDisCheck", "StingerCheck", "PolarQuestCheck", "StickerPrinterCheck", "PlasticPlanterCheck",
    "PetalPlanterCheck", "SunflowerFieldCheck", "PineTreeFieldCheck", "NewWalk", "PublicFallback"]) c[n] = v(1);
  const proxy = new Proxy(c, { get: (t, k) => t[k] || (t[k] = v(0)) });
  const st = { type: "state", name: "Adaption", version: "1.1.2", status: "Ready", currentField: "Pine Tree",
    canStart: 1, canPause: 0, canStop: 1, hotkeys: { start: "F1", pause: "F2", stop: "F3" }, controls: proxy,
    globals: { ShrineItem1: "RedExtract", ShrineItem2: "None", AddShrineItem: "BlueExtract" } };
  function handle(msg) {
    if (msg.type === "set") {
      proxy[msg.name].value = msg.value;
      const m = /^FieldPatternSize(\d)UpDown$/.exec(msg.name);
      if (m) proxy["FieldPatternSize" + m[1]].value = SIZES[msg.value - 1];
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
