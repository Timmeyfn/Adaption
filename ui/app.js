// Part of Adaption, a fork of Natro Macro. GPL-3.0. See LICENSE.md and FORK_NOTICE.md.
//
// The page never stores settings itself. Every change is sent to AutoHotkey (lib/ModernUI.ahk), which writes it into
// the matching classic-GUI control and runs Natro's own handler for it. AHK then sends a "state" snapshot
// ({controls: {Name: {value, enabled, options?}}, status, ...}) and the page redraws from that, so the page always
// shows what the macro actually saved. Every interactive element carries data-ctl / data-click with the
// classic control name; tests/ModernUI.test.ahk relies on those hooks.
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

// ---------- icons (24x24 stroke paths) ----------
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
const ctl = (name) => (state && state.controls[name]) || { value: "", enabled: 0 };
const on = (name) => !!+ctl(name).enabled;

// ---------- widgets: each returns {node, update()} ----------
// toggle switch, saved through its own control
function toggle(name, label, o = {}) {
  const sw = el("button", { class: "switch", "data-ctl": name, title: label,
    onclick: () => set(name, sw.classList.contains("on") ? 0 : 1) });
  const hint = el("span", { class: "hint" });
  const row = el("div", { class: "opt" }, el("span", { class: "label" }, label), hint, sw);
  return { node: row, update() {
    sw.classList.toggle("on", !!+ctl(name).value);
    sw.disabled = !on(name);
    row.classList.toggle("disabled", !on(name));
    hint.textContent = o.hint ? ctl(o.hint).value.trim() : "";
    row.classList.toggle("hidden", !!o.show && !o.show());
  } };
}
// "‹ value ›" for Natro's arrow-button settings; display = label control, prefix = button prefix (e.g. "MA")
function cycle(display, prefix, label, o = {}) {
  const span = el("span");
  const l = el("button", { "data-click": prefix + "Left", title: "Previous", onclick: () => click(prefix + "Left") }, "‹");
  const r = el("button", { "data-click": prefix + "Right", title: "Next", onclick: () => click(prefix + "Right") }, "›");
  const row = el("div", { class: "opt" }, el("span", { class: "label" }, label), el("div", { class: "cycle" }, l, span, r));
  return { node: row, update() {
    span.textContent = ctl(display).value;
    l.disabled = r.disabled = !on(display);
    row.classList.toggle("hidden", !!o.show && !o.show());
  } };
}
// numeric UpDown as "− n +"; o.display shows another control's text (e.g. "10m") instead of the raw value
function stepper(name, label, min, max, o = {}) {
  const span = el("span");
  const dec = el("button", { "data-step": "-1", onclick: () => set(name, Math.max(min, +ctl(name).value - 1)) }, "−");
  const inc = el("button", { "data-step": "1", onclick: () => set(name, Math.min(max, +ctl(name).value + 1)) }, "+");
  const row = el("div", { class: "opt" }, el("span", { class: "label" }, label),
    el("div", { class: "stepper", "data-ctl": name }, dec, span, inc));
  return { node: row, update() {
    span.textContent = o.display ? ctl(o.display).value : ctl(name).value;
    dec.disabled = inc.disabled = !on(name) || (o.lockIf && o.lockIf());
  } };
}
function number(name, label, o = {}) {
  const input = el("input", { type: "number", min: "0", max: o.max ?? "", "data-ctl": name });
  input.addEventListener("change", () => {
    let v = Math.max(0, Math.round(+input.value || 0));
    if (o.max !== undefined) v = Math.min(o.max, v);
    set(name, v);
  });
  const hint = el("span", { class: "hint" });
  const row = el("div", { class: "opt" }, el("span", { class: "label" }, label), hint, input);
  return { node: row, update() {
    if (document.activeElement !== input) input.value = ctl(name).value;
    input.disabled = !on(name);
    hint.textContent = o.hint ? ctl(o.hint).value : "";
    row.classList.toggle("hidden", !!o.show && !o.show());
  } };
}
function select(name, label) {
  const s = el("select", { "data-ctl": name, onchange: () => set(name, s.value) });
  const row = el("div", { class: "opt" }, el("span", { class: "label" }, label), s);
  return { node: row, update() {
    const c = ctl(name), opts = c.options || [], key = opts.join("\u0001");
    if (s.dataset.key !== key) {
      s.replaceChildren(...opts.map((x) => el("option", { value: x }, x)));
      s.dataset.key = key;
    }
    if (document.activeElement !== s) s.value = c.value;
    s.disabled = !on(name);
  } };
}
function button(name, label, text) {
  const b = el("button", { class: "btn", "data-click": name, onclick: () => click(name) }, text);
  return { node: el("div", { class: "opt" }, el("span", { class: "label" }, label), b), update() { b.disabled = !on(name); } };
}
// one label with two small switches (bug run: kill + loot)
function pair(label, a, b) {
  const mk = (n) => {
    const sw = el("button", { class: "switch", "data-ctl": n, onclick: () => set(n, sw.classList.contains("on") ? 0 : 1) });
    return sw;
  };
  const sa = mk(a), sb = mk(b);
  const row = el("div", { class: "opt" }, el("span", { class: "label" }, label),
    el("div", { class: "pair" }, el("small", {}, "Kill"), sa, el("small", {}, "Loot"), sb));
  return { node: row, update() {
    for (const [sw, n] of [[sa, a], [sb, b]]) { sw.classList.toggle("on", !!+ctl(n).value); sw.disabled = !on(n); }
    row.classList.toggle("disabled", !on(a));
  } };
}
function info(label, display, format) {
  const v = el("span", { class: "hint" });
  return { node: el("div", { class: "opt" }, el("span", { class: "label" }, label), v),
    update() { v.textContent = format(ctl(display).value); } };
}

// ---------- tab definitions ----------
const CHECKS = (list) => list.map(([n, l]) => toggle(n, l));
const isMondo = (v) => () => ctl("MondoAction").value === v;

const TABS = [
  { id: "gather", label: "Gather", icon: "gather", build: buildGather },
  { id: "collect", label: "Collect", icon: "collect", sections: () => [
    { id: "c-main", icon: "collect", title: "Collect", items: [
      toggle("ClockCheck", "Wealth Clock"),
      toggle("MondoBuffCheck", "Mondo Chick"),
      cycle("MondoAction", "MA", "Mondo action"),
      number("MondoSecs", "Stay for (seconds)", { show: isMondo("Buff") }),
      cycle("MondoLootDirection", "MLD", "Loot direction", { show: isMondo("Kill") }),
      toggle("AntPassCheck", "Ant pass"),
      cycle("AntPassAction", "APA", "Ant action"),
      toggle("AntPassBuyCheck", "Buy ant passes with tickets"),
      toggle("HoneystormCheck", "Honeystorm"),
    ] },
    { id: "c-memory", icon: "memory", title: "Memory Match", items: [
      ...CHECKS([["NormalMemoryMatchCheck", "Normal"], ["NightMemoryMatchCheck", "Night"],
        ["MegaMemoryMatchCheck", "Mega"], ["ExtremeMemoryMatchCheck", "Extreme"]]),
      button("MemoryMatchOptions", "Ignored items and gather interrupt", "Options…"),
    ] },
    { id: "c-disp", icon: "drop", title: "Dispensers", grid: true, items: CHECKS([
      ["HoneyDisCheck", "Honey"], ["TreatDisCheck", "Treat"], ["BlueberryDisCheck", "Blueberry"],
      ["StrawberryDisCheck", "Strawberry"], ["CoconutDisCheck", "Coconut"], ["RoyalJellyDisCheck", "Royal Jelly"],
      ["GlueDisCheck", "Glue"], ["RoboPassCheck", "Robo Pass"]]) },
    { id: "c-beesmas", icon: "snow", title: "Beesmas", titleFrom: "BeesmasGroupBox", grid: true, items: CHECKS([
      ["BeesmasGatherInterruptCheck", "Allow gather interrupt"], ["StockingsCheck", "Stockings"], ["WreathCheck", "Honey Wreath"],
      ["FeastCheck", "Feast"], ["RBPDelevelCheck", "Robo Party de-level"], ["GingerbreadCheck", "Gingerbread"],
      ["SnowMachineCheck", "Snow Machine"], ["CandlesCheck", "Candles"], ["WinterMemoryMatchCheck", "Winter Memory Match"],
      ["SamovarCheck", "Samovar"], ["LidArtCheck", "Lid Art"], ["GummyBeaconCheck", "Gummy Beacon"]]) },
    { id: "c-blender", icon: "blender", title: "Blender", sub: "edit items in the classic menu", items: [1, 2, 3].map((i) =>
      info("Slot " + i, "BlenderData" + i, (v) => {
        const m = /\((\d+)\)\s*\[(.+)\]/.exec(v || "");
        return m ? `amount ${m[1]} · repeat ${m[2]}` : v || "—";
      })) },
  ] },
  { id: "kill", label: "Kill", icon: "kill", sections: () => [
    { id: "k-bugs", icon: "bug", title: "Bug run", items: [
      toggle("BugRunCheck", "Select all"),
      number("MonsterRespawnTime", "Monster respawn reduction (%)", { max: 40 }),
      toggle("BugrunInterruptCheck", "Allow gather interrupt"),
      ...[["Ladybugs", "Ladybugs"], ["RhinoBeetles", "Rhino Beetles"], ["Spider", "Spider"], ["Mantis", "Mantis"],
        ["Scorpions", "Scorpions"], ["Werewolf", "Werewolf"]].map(([k, l]) => pair(l, `Bugrun${k}Check`, `Bugrun${k}Loot`)),
    ] },
    { id: "k-stingers", icon: "stinger", title: "Stingers", items: [
      toggle("StingerCheck", "Kill Vicious Bee"),
      toggle("StingerDailyBonusCheck", "Only daily bonus"),
      ...CHECKS([["StingerCloverCheck", "Clover"], ["StingerSpiderCheck", "Spider"], ["StingerCactusCheck", "Cactus"],
        ["StingerRoseCheck", "Rose"], ["StingerMountainTopCheck", "Mountain Top"], ["StingerPepperCheck", "Pepper"]]),
    ] },
    { id: "k-bosses", icon: "crown", title: "Bosses", items: [
      toggle("KingBeetleCheck", "King Beetle"),
      toggle("KingBeetleBabyCheck", "King Beetle: use Baby Love"),
      toggle("KingBeetleAmuletMode", "King Beetle amulet", { hint: "KingBeetleAmuletModeText" }),
      toggle("TunnelBearCheck", "Tunnel Bear"),
      toggle("TunnelBearBabyCheck", "Tunnel Bear: use Baby Love"),
      toggle("CocoCrabCheck", "Coconut Crab"),
      toggle("StumpSnailCheck", "Stump Snail"),
      number("SnailHealthEdit", "Stump Snail HP", { hint: "SnailHealthText" }),
      stepper("SnailTimeUpDown", "Stump Snail time", 1, 4, { display: "SnailTimeText" }),
      toggle("ShellAmuletMode", "Shell amulet", { hint: "ShellAmuletModeText" }),
      toggle("CommandoCheck", "Commando Chick"),
      stepper("ChickLevel", "Commando Chick level", 3, 25),
      number("ChickHealthEdit", "Commando Chick HP", { hint: "ChickHealthText" }),
      stepper("ChickTimeUpDown", "Commando Chick time", 1, 4, { display: "ChickTimeText" }),
    ] },
  ] },
  { id: "boost", label: "Boost", icon: "boost" },
  { id: "quests", label: "Quests", icon: "quests" },
  { id: "planters", label: "Planters", icon: "planters" },
  { id: "settings", label: "Settings", icon: "settings" },
];

// ---------- gather tab ----------
function buildGather() {
  const updaters = [], fields = el("div", { class: "fields" });
  for (const i of [1, 2, 3]) {
    const summary = el("div", { class: "summary" }), fname = el("div", { class: "fname" });
    const editBtn = el("button", { class: "icon-btn edit-btn", title: "Edit", "data-edit": i, html: icon("edit"),
      onclick: () => box.classList.toggle("open") });
    const removeBtn = i > 1 ? el("button", { class: "icon-btn", title: "Remove", "data-remove": i, html: icon("close"),
      onclick: () => set("FieldName" + i, "None") }) : null;
    const lock = el("span", { class: "lock" }, "locked while running");
    const row = el("div", { class: "field-row" }, el("div", { class: "ring" }, String(i)), summary, lock, fname, editBtn,
      ...(removeBtn ? [removeBtn] : []));

    const size = el("div", { class: "seg", "data-ctl": `FieldPatternSize${i}UpDown` },
      ...SIZES.map((s, n) => el("button", { "data-v": n + 1, onclick: () => set(`FieldPatternSize${i}UpDown`, n + 1) }, s)));
    const pack = el("input", { type: "range", min: "5", max: "100", step: "5", "data-ctl": `FieldUntilPack${i}UpDown` });
    const packOut = el("output");
    pack.addEventListener("input", () => (packOut.textContent = pack.value + "%"));
    pack.addEventListener("change", () => set(`FieldUntilPack${i}UpDown`, Math.round(+pack.value / 5)));

    const items = [
      select("FieldName" + i, "Field"),
      select("FieldPattern" + i, "Pattern"),
      { node: el("div", { class: "opt" }, el("span", { class: "label" }, "Size"), size), update() {
        size.querySelectorAll("button").forEach((b, n) => {
          b.classList.toggle("on", SIZES[n] === ctl("FieldPatternSize" + i).value);
          b.disabled = !on("FieldPatternSize" + i);
        });
      } },
      stepper("FieldPatternReps" + i, "Repeat", 1, 9),
      toggle("FieldPatternShift" + i, "Gather with shift-lock"),
      toggle("FieldPatternInvertFB" + i, "Invert forward/back"),
      toggle("FieldPatternInvertLR" + i, "Invert left/right"),
      toggle("FieldDriftCheck" + i, "Drift compensation"),
      cycle("FieldRotateDirection" + i, "FRD" + i, "Rotate camera"),
      stepper("FieldRotateTimes" + i, "Rotations", 1, 4, { lockIf: () => ctl("FieldRotateDirection" + i).value === "None" }),
      number("FieldUntilMins" + i, "Gather for (minutes)"),
      { node: el("div", { class: "opt" }, el("span", { class: "label" }, "Until pack is"), el("div", { class: "range" }, pack, packOut)),
        update() {
          if (document.activeElement !== pack) {
            pack.value = ctl("FieldUntilPack" + i).value;
            packOut.textContent = ctl("FieldUntilPack" + i).value + "%";
          }
          pack.disabled = !on("FieldUntilPack" + i);
        } },
      cycle("FieldReturnType" + i, "FRT" + i, "Then"),
      cycle("FieldSprinklerLoc" + i, "FSL" + i, "Sprinkler start"),
      stepper("FieldSprinklerDist" + i, "Sprinkler distance", 1, 10),
    ];
    const groups = { 0: "Field", 2: "Pattern", 8: "Camera", 10: "Gather until", 13: "Sprinkler" };
    const editor = el("div", { class: "editor" });
    items.forEach((it, n) => { if (groups[n]) editor.append(el("div", { class: "group" }, groups[n])); editor.append(it.node); });
    const box = el("div", { class: "field", "data-field": i }, row, editor);
    fields.append(box);

    updaters.push(() => {
      const name = ctl("FieldName" + i).value;
      box.classList.toggle("hidden", name === "None");
      box.classList.toggle("current", !!state && name === state.currentField);
      box.classList.toggle("locked", !on("FieldName" + i));
      fname.textContent = name;
      const mins = ctl("FieldUntilMins" + i).value, packV = ctl("FieldUntilPack" + i).value;
      summary.innerHTML = `<b>${esc(mins)} min</b> · ${esc(packV)}% · ${esc(ctl("FieldPattern" + i).value)} ${esc(ctl("FieldPatternSize" + i).value)}`;
      if (removeBtn) removeBtn.disabled = !on("FieldName" + i);
      items.forEach((it) => it.update());
    });
  }
  const section = el("div", { class: "section", id: "g-fields" },
    el("div", { class: "section-title" }, "Fields", el("span", { class: "sub" }, "gathered in rotation, top to bottom")), fields);
  return {
    nodes: [section],
    rail: [{ id: "g-fields", icon: "list", title: "Fields" }],
    add: {
      title: "Add a field",
      enabled: () => [2, 3].some((i) => ctl("FieldName" + i).value === "None" && on("FieldName" + i)),
      run() {
        const i = [2, 3].find((n) => ctl("FieldName" + n).value === "None");
        if (!i) return;
        const first = (ctl("FieldName" + i).options || []).find((o) => o !== "None");
        if (first) set("FieldName" + i, first);
        document.querySelector(`[data-field="${i}"]`).classList.add("open");
      },
    },
    update() { updaters.forEach((u) => u()); },
  };
}
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// ---------- generic section tabs ----------
function buildSections(tab) {
  const secs = tab.sections(), nodes = [], ups = [];
  for (const s of secs) {
    const titleText = el("span", {}, s.title);
    const panel = el("div", { class: "panel" + (s.grid ? " grid" : "") }, ...s.items.map((it) => it.node));
    nodes.push(el("div", { class: "section", id: s.id },
      el("div", { class: "section-title" }, titleText, ...(s.sub ? [el("span", { class: "sub" }, s.sub)] : [])), panel));
    ups.push(() => {
      if (s.titleFrom && ctl(s.titleFrom).value) titleText.textContent = ctl(s.titleFrom).value;
      s.items.forEach((it) => it.update());
    });
  }
  return { nodes, rail: secs.map((s) => ({ id: s.id, icon: s.icon, title: s.title })), update() { ups.forEach((u) => u()); } };
}

function buildPlaceholder(tab) {
  return { nodes: [el("div", { class: "panel empty" },
    el("p", {}, `${tab.label} hasn't been moved to the new menu yet.`),
    el("button", { class: "btn", onclick: () => send({ type: "classic" }) }, "Open classic menu"))], rail: [], update() {} };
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
    built[id] = tab.build ? tab.build() : tab.sections ? buildSections(tab) : buildPlaceholder(tab);
    $("content").append(...built[id].nodes);
  }
  // rail
  const rail = $("rail");
  rail.replaceChildren(...built[id].rail.map((r, n) => el("button", {
    class: "rail-btn" + (n === 0 ? " active" : ""), title: r.title, html: icon(r.icon),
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
$("openClassic").onclick = () => send({ type: "classic" });
$("btnStart").onclick = () => send({ type: "action", name: "start" });
$("btnPause").onclick = () => send({ type: "action", name: "pause" });
$("btnStop").onclick = () => send({ type: "action", name: "stop" });

function render() {
  if (!state) return;
  document.title = state.name || "Adaption";
  $("version").textContent = `${state.name} v${state.version}`;
  $("statusText").textContent = state.status || "—";
  $("currentField").textContent = state.currentField || "—";
  $("btnStart").disabled = !+state.canStart;
  $("btnPause").disabled = !+state.canPause;
  $("btnStop").disabled = !+state.canStop;
  const hk = state.hotkeys || {};
  $("hkStart").textContent = hk.start || ""; $("hkPause").textContent = hk.pause || ""; $("hkStop").textContent = hk.stop || "";
  const b = built[current];
  if (b) b.update();
  const add = $("railAdd");
  if (add && b.add) add.disabled = !b.add.enabled();
}

// ---------- connection ----------
if (host) {
  host.addEventListener("message", (e) => {
    if (e.data && e.data.type === "state") { state = e.data; render(); }
  });
  send({ type: "ready" });
}

// ---------- browser preview (demo data; never used inside the macro) ----------
const demo = (() => {
  if (host) return null;
  const fields = ["Sunflower", "Dandelion", "Mushroom", "Blue Flower", "Clover", "Strawberry", "Spider", "Bamboo",
    "Pineapple", "Stump", "Cactus", "Pumpkin", "Pine Tree", "Rose", "Mountain Top", "Pepper", "Coconut"];
  const patterns = ["Auryn", "CornerXSnake", "Diamonds", "Fork", "Lines", "Slimline", "Snake", "Squares", "Stationary", "SuperCat", "XSnake", "e_lol"];
  const c = {};
  const v = (value, extra = {}) => ({ value, enabled: 1, ...extra });
  [["Pine Tree", "Squares"], ["Rose", "XSnake"], ["None", "Snake"]].forEach(([f, p], n) => {
    const i = n + 1;
    Object.assign(c, {
      ["FieldName" + i]: v(f, { options: i === 1 ? fields : ["None", ...fields] }), ["FieldPattern" + i]: v(p, { options: patterns }),
      ["FieldPatternSize" + i]: v("M"), [`FieldPatternSize${i}UpDown`]: v(3), ["FieldPatternReps" + i]: v(2),
      ["FieldPatternShift" + i]: v(0), ["FieldPatternInvertFB" + i]: v(0), ["FieldPatternInvertLR" + i]: v(0), ["FieldDriftCheck" + i]: v(1),
      ["FieldRotateDirection" + i]: v("None"), ["FieldRotateTimes" + i]: v(1), ["FieldUntilMins" + i]: v("15"),
      ["FieldUntilPack" + i]: v("95"), [`FieldUntilPack${i}UpDown`]: v(19), ["FieldReturnType" + i]: v("Walk"),
      ["FieldSprinklerLoc" + i]: v("Center"), ["FieldSprinklerDist" + i]: v(8),
    });
  });
  for (const n of ["ClockCheck", "MondoBuffCheck", "HoneyDisCheck", "TreatDisCheck", "StingerCheck", "KingBeetleCheck", "BugrunLadybugsCheck", "BugrunLadybugsLoot"]) c[n] = v(1);
  const cycles = { MondoAction: ["Buff", "Kill"], MondoLootDirection: ["Left", "Right", "Random", "Ignore"], AntPassAction: ["Pass", "Challenge"],
    FieldRotateDirection: ["None", "Left", "Right"], FieldReturnType: ["Walk", "Reset"],
    FieldSprinklerLoc: ["Center", "Upper Left", "Upper", "Upper Right", "Right", "Lower Right", "Lower", "Lower Left", "Left"] };
  const prefix = { MA: "MondoAction", MLD: "MondoLootDirection", APA: "AntPassAction", FRD: "FieldRotateDirection", FRT: "FieldReturnType", FSL: "FieldSprinklerLoc" };
  Object.assign(c, { MondoAction: v("Buff"), MondoSecs: v("120"), MondoLootDirection: v("Random"), AntPassAction: v("Pass"),
    BeesmasGroupBox: v("Beesmas (Inactive)"), MonsterRespawnTime: v("0"), SnailHealthEdit: v("30000000"), SnailHealthText: v("100%"),
    SnailTimeUpDown: v(4), SnailTimeText: v("Kill"), ChickLevel: v(7), ChickHealthEdit: v("1500000"), ChickHealthText: v("100%"),
    ChickTimeUpDown: v(2), ChickTimeText: v("10m"), KingBeetleAmuletModeText: v("Do Nothing"), ShellAmuletModeText: v(" Keep Old"),
    BlenderData1: v("(5) [1]"), BlenderData2: v("(0) [∞]"), MemoryMatchOptions: v("") });
  for (const n of ["BeesmasGatherInterruptCheck", "StockingsCheck", "WreathCheck", "FeastCheck", "RBPDelevelCheck", "GingerbreadCheck",
    "SnowMachineCheck", "CandlesCheck", "WinterMemoryMatchCheck", "SamovarCheck", "LidArtCheck", "GummyBeaconCheck"]) c[n] = { value: 0, enabled: 0 };
  const proxy = new Proxy(c, { get: (t, k) => t[k] || (t[k] = v(0)) });
  const st = { type: "state", name: "Adaption", version: "1.1.2", status: "Ready (browser preview)", currentField: "Pine Tree",
    canStart: 1, canPause: 0, canStop: 1, hotkeys: { start: "F1", pause: "F2", stop: "F3" }, controls: proxy };
  function handle(msg) {
    if (msg.type === "set") {
      const n = msg.name;
      proxy[n].value = msg.value;
      let m;
      if ((m = /^FieldPatternSize(\d)UpDown$/.exec(n))) proxy["FieldPatternSize" + m[1]].value = SIZES[msg.value - 1];
      if ((m = /^FieldUntilPack(\d)UpDown$/.exec(n))) proxy["FieldUntilPack" + m[1]].value = String(msg.value * 5);
      if (n === "SnailTimeUpDown" || n === "ChickTimeUpDown") proxy[n.replace("UpDown", "Text")].value = [0, "5m", "10m", "15m", "Kill"][msg.value];
    } else if (msg.type === "click") {
      const m = /^([A-Z]+?)(\d?)(Left|Right)$/.exec(msg.name), key = prefix[m[1]] + m[2], list = cycles[prefix[m[1]]];
      const i = list.indexOf(proxy[key].value), d = m[3] === "Right" ? 1 : -1;
      proxy[key].value = list[(i + d + list.length) % list.length];
    } else if (msg.type === "action") {
      st.status = msg.name === "start" ? "Gathering: Pine Tree" : msg.name === "pause" ? "Paused" : "Ready";
      st.canStart = msg.name === "start" ? 0 : 1; st.canPause = msg.name === "start" ? 1 : 0;
      for (const k of Object.keys(c)) if (!/Beesmas|Stockings|Wreath|Feast|RBP|Ginger|Snow|Candles|Winter|Samovar|LidArt|Gummy/.test(k)) c[k].enabled = st.canStart;
    } else if (msg.type === "classic") {
      const t = $("toast"); t.textContent = "In the macro, this brings the classic menu to the front.";
      t.classList.remove("hidden"); setTimeout(() => t.classList.add("hidden"), 2200);
    }
    render();
  }
  setTimeout(() => { state = st; render(); }, 0);
  return { handle };
})();

showTab("gather");
