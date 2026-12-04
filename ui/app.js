// Part of Adaption, a fork of Natro Macro. GPL-3.0. See LICENSE.md and FORK_NOTICE.md.
//
// The page never stores settings itself. It sends every change to AutoHotkey (lib/ModernUI.ahk), which writes
// it into Natro's classic GUI control and calls Natro's own save handler. AHK then sends a fresh "state"
// snapshot and the page redraws from that, so the page always shows what the macro has actually saved.
"use strict";

const host = window.chrome && window.chrome.webview;
const SIZES = ["XS", "S", "M", "L", "XL"];
const $ = (id) => document.getElementById(id);

function send(msg) {
  if (host) host.postMessage(msg);
  else demo.handle(msg);
}
const set = (name, value) => send({ type: "set", name, value });
const click = (name) => send({ type: "click", name });

// ---------- navigation ----------
document.querySelectorAll(".nav-item").forEach((b) => {
  b.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach((x) => x.classList.toggle("active", x === b));
    const gather = b.dataset.tab === "gather";
    $("view-gather").classList.toggle("hidden", !gather);
    $("view-placeholder").classList.toggle("hidden", gather);
    if (!gather) $("placeholderTitle").textContent = b.textContent;
  });
});
$("openClassic").onclick = $("placeholderClassic").onclick = () => send({ type: "classic" });
$("btnStart").onclick = () => send({ type: "action", name: "start" });
$("btnPause").onclick = () => send({ type: "action", name: "pause" });
$("btnStop").onclick = () => send({ type: "action", name: "stop" });

// ---------- field cards ----------
function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const k of kids) e.append(k);
  return e;
}

function cycle(left, right) {
  const span = el("span");
  const l = el("button", { title: "Previous", onclick: () => click(left) }, "‹");
  const r = el("button", { title: "Next", onclick: () => click(right) }, "›");
  return { root: el("div", { class: "cycle" }, l, span, r), span, buttons: [l, r] };
}

function stepper(name, min, max) {
  const span = el("span");
  const dec = el("button", { title: "Less", onclick: () => set(name, Math.max(min, +span.textContent - 1)) }, "−");
  const inc = el("button", { title: "More", onclick: () => set(name, Math.min(max, +span.textContent + 1)) }, "+");
  return { root: el("div", { class: "stepper" }, dec, span, inc), span, buttons: [dec, inc] };
}

function buildCard(i) {
  const ui = {};
  ui.name = el("select", { onchange: (e) => set("FieldName" + i, e.target.value) });
  ui.lock = el("span", { class: "lock", title: "Settings are locked while the macro is running" }, "🔒 running");
  ui.pattern = el("select", { onchange: (e) => set("FieldPattern" + i, e.target.value) });

  ui.size = el("div", { class: "seg" });
  ui.sizeButtons = SIZES.map((s, n) => {
    const b = el("button", { onclick: () => set(`FieldPatternSize${i}UpDown`, n + 1) }, s);
    ui.size.append(b);
    return b;
  });
  ui.reps = stepper("FieldPatternReps" + i, 1, 9);

  ui.chips = {};
  const chips = el("div", { class: "chips" });
  for (const [key, label] of [["FieldPatternShift", "Shift-lock"], ["FieldPatternInvertFB", "Invert F/B"],
                              ["FieldPatternInvertLR", "Invert L/R"], ["FieldDriftCheck", "Drift comp"]]) {
    const c = el("button", { class: "chip", onclick: () => set(key + i, c.classList.contains("on") ? 0 : 1) }, label);
    ui.chips[key] = c;
    chips.append(c);
  }

  ui.rotDir = cycle(`FRD${i}Left`, `FRD${i}Right`);
  ui.rotTimes = stepper("FieldRotateTimes" + i, 1, 4);

  ui.mins = el("input", { type: "number", min: "0", max: "9999" });
  ui.mins.addEventListener("change", () => set("FieldUntilMins" + i, Math.max(0, Math.round(+ui.mins.value || 0))));
  ui.pack = el("input", { type: "range", min: "5", max: "100", step: "5" });
  ui.packOut = el("output");
  ui.pack.addEventListener("input", () => (ui.packOut.textContent = ui.pack.value + "%"));
  ui.pack.addEventListener("change", () => set(`FieldUntilPack${i}UpDown`, Math.round(+ui.pack.value / 5)));
  ui.ret = cycle(`FRT${i}Left`, `FRT${i}Right`);

  ui.sprLoc = cycle(`FSL${i}Left`, `FSL${i}Right`);
  ui.sprDist = stepper("FieldSprinklerDist" + i, 1, 10);

  const group = (title, ...rows) => el("div", {}, el("div", { class: "group-title" }, title), ...rows);
  const row = (label, ...kids) => el("div", { class: "row" }, ...(label ? [el("label", { class: "k" }, label)] : []), ...kids);

  ui.card = el("article", { class: "card" },
    el("div", { class: "card-head" }, el("div", { class: "slot" }, String(i)), ui.name, ui.lock),
    el("div", { class: "card-body" },
      group("Pattern",
        row("Shape", ui.pattern),
        row("Size", ui.size),
        row("Reps", ui.reps.root),
        row("", chips)),
      group("Rotate camera",
        row("Direction", ui.rotDir.root, ui.rotTimes.root)),
      group("Gather until",
        row("Minutes", ui.mins),
        row("Pack", el("div", { class: "range" }, ui.pack, ui.packOut)),
        row("Then", ui.ret.root)),
      group("Sprinkler",
        row("Start", ui.sprLoc.root),
        row("Distance", ui.sprDist.root))));
  return ui;
}

const cards = [1, 2, 3].map((i) => {
  const ui = buildCard(i);
  $("fieldCards").append(ui.card);
  return ui;
});

function fillSelect(sel, options, value) {
  const key = options.join("\u0001");
  if (sel.dataset.key !== key) {
    sel.replaceChildren(...options.map((o) => el("option", { value: o }, o)));
    sel.dataset.key = key;
  }
  if (document.activeElement !== sel) sel.value = value;
}

function render(state) {
  $("brandName").textContent = state.name || "Adaption";
  document.title = state.name || "Adaption";
  $("brandVersion").textContent = "v" + state.version;
  $("statusText").textContent = state.status || "—";
  $("currentField").textContent = state.currentField || "—";
  $("btnStart").disabled = !+state.canStart;
  $("btnPause").disabled = !+state.canPause;
  $("btnStop").disabled = !+state.canStop;
  const s = String(state.status || "").toLowerCase();
  $("statusDot").className = "status-dot" + (s.startsWith("paused") ? " paused" : +state.canStart ? "" : " running");

  state.fields.forEach((f, n) => {
    const ui = cards[n];
    const on = (k) => !!+f[k].enabled;
    fillSelect(ui.name, f.FieldName.options, f.FieldName.value);
    ui.name.disabled = !on("FieldName");
    ui.card.classList.toggle("off", f.FieldName.value === "None");
    ui.card.classList.toggle("locked", !on("FieldName"));

    fillSelect(ui.pattern, f.FieldPattern.options, f.FieldPattern.value);
    ui.pattern.disabled = !on("FieldPattern");

    ui.sizeButtons.forEach((b, k) => {
      b.classList.toggle("on", SIZES[k] === f.FieldPatternSize.value);
      b.disabled = !on("FieldPatternSize");
    });
    ui.reps.span.textContent = f.FieldPatternReps.value;
    ui.reps.buttons.forEach((b) => (b.disabled = !on("FieldPatternReps")));

    for (const [k, c] of Object.entries(ui.chips)) {
      c.classList.toggle("on", !!+f[k].value);
      c.disabled = !on(k);
    }

    ui.rotDir.span.textContent = f.FieldRotateDirection.value;
    ui.rotDir.buttons.forEach((b) => (b.disabled = !on("FieldRotateDirection")));
    ui.rotTimes.span.textContent = f.FieldRotateTimes.value;
    ui.rotTimes.buttons.forEach((b) => (b.disabled = !on("FieldRotateTimes") || f.FieldRotateDirection.value === "None"));

    if (document.activeElement !== ui.mins) ui.mins.value = f.FieldUntilMins.value;
    ui.mins.disabled = !on("FieldUntilMins");
    if (document.activeElement !== ui.pack) {
      ui.pack.value = f.FieldUntilPack.value;
      ui.packOut.textContent = f.FieldUntilPack.value + "%";
    }
    ui.pack.disabled = !on("FieldUntilPack");
    ui.ret.span.textContent = f.FieldReturnType.value;
    ui.ret.buttons.forEach((b) => (b.disabled = !on("FieldReturnType")));

    ui.sprLoc.span.textContent = f.FieldSprinklerLoc.value;
    ui.sprLoc.buttons.forEach((b) => (b.disabled = !on("FieldSprinklerLoc")));
    ui.sprDist.span.textContent = f.FieldSprinklerDist.value;
    ui.sprDist.buttons.forEach((b) => (b.disabled = !on("FieldSprinklerDist")));
  });
}

// ---------- connection ----------
if (host) {
  host.addEventListener("message", (e) => {
    const msg = e.data;
    if (msg && msg.type === "state") render(msg);
  });
  send({ type: "ready" });
}

// ---------- browser preview ----------
// Opening ui/index.html in a normal browser (outside the macro) shows demo data, so the page can be
// designed and checked without running AutoHotkey. Nothing here runs inside the macro.
const demo = (() => {
  if (host) return null;
  const fields = ["Sunflower", "Dandelion", "Mushroom", "Blue Flower", "Clover", "Strawberry", "Spider", "Bamboo",
    "Pineapple", "Stump", "Cactus", "Pumpkin", "Pine Tree", "Rose", "Mountain Top", "Pepper", "Coconut"];
  const patterns = ["Auryn", "CornerXSnake", "Diamonds", "Fork", "Lines", "Slimline", "Snake", "Squares", "Stationary",
    "SuperCat", "XSnake", "e_lol"];
  const cycles = {
    FRD: ["None", "Left", "Right"], FRT: ["Walk", "Reset"],
    FSL: ["Center", "Upper Left", "Upper", "Upper Right", "Right", "Lower Right", "Lower", "Lower Left", "Left"],
  };
  const cycleKey = { FRD: "FieldRotateDirection", FRT: "FieldReturnType", FSL: "FieldSprinklerLoc" };
  const v = (value, extra = {}) => ({ value, enabled: 1, ...extra });
  const mk = (name, pattern, opts) => ({
    FieldName: v(name, { options: opts }), FieldPattern: v(pattern, { options: patterns }),
    FieldPatternSize: v("M"), FieldPatternReps: v(2), FieldPatternShift: v(0), FieldPatternInvertFB: v(0),
    FieldPatternInvertLR: v(0), FieldDriftCheck: v(1), FieldRotateDirection: v("None"), FieldRotateTimes: v(1),
    FieldUntilMins: v("15"), FieldUntilPack: v(95), FieldReturnType: v("Walk"), FieldSprinklerLoc: v("Center"),
    FieldSprinklerDist: v(8),
  });
  const state = {
    type: "state", name: "Adaption", version: "1.1.2", status: "Startup: UI (browser preview)", currentField: "Pine Tree",
    canStart: 1, canPause: 0, canStop: 1,
    fields: [mk("Pine Tree", "Squares", fields), mk("Rose", "XSnake", ["None", ...fields]), mk("None", "Snake", ["None", ...fields])],
  };
  function handle(msg) {
    if (msg.type === "set") {
      const m = msg.name.match(/^(Field[A-Za-z]+?)(\d)(UpDown)?$/);
      if (!m) return;
      const f = state.fields[+m[2] - 1];
      if (m[1] === "FieldPatternSize") f.FieldPatternSize.value = SIZES[msg.value - 1];
      else if (m[1] === "FieldUntilPack") f.FieldUntilPack.value = msg.value * 5;
      else f[m[1]].value = msg.value;
    } else if (msg.type === "click") {
      const m = msg.name.match(/^(FRD|FRT|FSL)(\d)(Left|Right)$/);
      const f = state.fields[+m[2] - 1], list = cycles[m[1]], key = cycleKey[m[1]];
      const i = list.indexOf(f[key].value), d = m[3] === "Right" ? 1 : -1;
      f[key].value = list[(i + d + list.length) % list.length];
    } else if (msg.type === "action") {
      state.status = msg.name === "start" ? "Gathering: Pine Tree" : msg.name === "pause" ? "Paused" : "Stopped";
      state.canStart = msg.name === "start" ? 0 : 1;
      state.canPause = msg.name === "start" ? 1 : 0;
      state.fields.forEach((f) => Object.values(f).forEach((c) => (c.enabled = state.canStart)));
    } else if (msg.type === "classic") {
      const t = $("toast");
      t.textContent = "In the macro, this brings the classic menu to the front.";
      t.classList.remove("hidden");
      setTimeout(() => t.classList.add("hidden"), 2200);
    }
    render(state);
  }
  setTimeout(() => render(state), 0);
  return { handle };
})();
