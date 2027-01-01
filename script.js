const INFO = {
  project: "Memory Management Simulator",
  exercise: "Final Project",
  members: [
    "Eldridge Shean M. Camaya",
    "Luis Carlo F. Deduyo",
    "Kim Andrei N. Manal",
    "Gabriel James O. Tagnipez",
  ],
  course: [
    "ITS150P - Operating Systems (CM12)",
    "BS Information Technology, 3rd Year",
    "Mapúa University",
  ],
};

const ALGOS = ["First Fit", "Best Fit", "Worst Fit"];
const $ = (id) => document.getElementById(id);
let config = null,
  state = null,
  log = [],
  stopped = false;

/* ---------- Core Logic ---------- */
const fresh = (parts) =>
  ALGOS.map(() => ({
    parts: parts.map((s) => ({ size: s, pid: null, used: 0 })),
    ok: 0,
    fail: 0,
    extFail: 0,
  }));
const positiveInt = (v) => Number.isInteger(Number(v)) && Number(v) > 0;

function pick(parts, size, algo) {
  const fits = parts
    .map((p, i) => ({ ...p, i }))
    .filter((p) => p.pid === null && p.size >= size);
  if (!fits.length) return -1;
  if (algo === 1) fits.sort((a, b) => a.size - b.size || a.i - b.i); // Best Fit: smallest hole
  if (algo === 2) fits.sort((a, b) => b.size - a.size || a.i - b.i); // Worst Fit: largest hole
  return fits[0].i; // First Fit: first hole
}
function allocate(st, pid, size) {
  return st.map((m, a) => {
    const i = pick(m.parts, size, a);
    if (i >= 0) {
      Object.assign(m.parts[i], { pid, used: size });
      m.ok++;
      return {
        ok: true,
        msg: `Placed in partition ${i + 1} (${m.parts[i].size} KB). Internal fragmentation: ${m.parts[i].size - size} KB.`,
      };
    }
    m.fail++;
    const s = stats(m),
      biggest = Math.max(...m.parts.map((p) => p.size));
    let why;
    if (size > biggest)
      why = `${size} KB is larger than the biggest partition (${biggest} KB).`;
    else if (!s.available) why = "Every partition is occupied.";
    else
      why = `No free partition can hold ${size} KB. The largest free one is ${s.largest} KB.`;
    if (s.available >= size) {
      m.extFail++;
      why += ` ${s.available} KB is free in total, but a process can’t span partitions.`;
    }
    return { ok: false, msg: why };
  });
}
function deallocate(st, pid) {
  return st.map((m) => {
    const i = m.parts.findIndex((p) => p.pid === pid);
    if (i < 0) return { ok: false, msg: `P${pid} isn’t in this memory.` };
    Object.assign(m.parts[i], { pid: null, used: 0 });
    return {
      ok: true,
      msg: `P${pid} removed. Partition ${i + 1} is available again.`,
    };
  });
}
function stats(m) {
  const free = m.parts.filter((p) => p.pid === null),
    busy = m.parts.filter((p) => p.pid !== null);
  const available = free.reduce((t, p) => t + p.size, 0),
    largest = Math.max(0, ...free.map((p) => p.size));
  return {
    ok: m.ok,
    fail: m.fail,
    available,
    largest,
    allocated: busy.reduce((t, p) => t + p.used, 0),
    internal: busy.reduce((t, p) => t + p.size - p.used, 0),
    external: available - largest,
    extFail: m.extFail,
  };
}

/* ---------- Styles/CSS ---------- */
const CSS = `
:root {
  color-scheme: light;
  --bg: #eef1f6;
  --surface: #fff;
  --ink: #14213d;
  --mute: #56627a;
  --line: #d3d9e4;
  --accent: #5b3fd4;
  --on: #fff;
  --free: #bfe8d4;
  --used: #5b3fd4;
  --frag: #ffb454;
  --good: #08734a;
  --bad: #b3261e;
}
:root[data-theme="dark"] {
  color-scheme: dark;
  --bg: #17132a;
  --surface: #221d3b;
  --ink: #f1effa;
  --mute: #aca6c6;
  --line: #3a3359;
  --accent: #a996ff;
  --on: #17132a;
  --free: #245c49;
  --used: #a996ff;
  --frag: #f0a13c;
  --good: #6fe0ac;
  --bad: #ff9a92;
}
* {
  box-sizing: border-box;
}
body {
  margin: 0;
  background: var(--bg);
  color: var(--ink);
  font:
    15px/1.55 "Figtree",
    system-ui,
    sans-serif;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}
.wrap {
  width: min(1080px, 100% - 32px);
  margin: auto;
}
header {
  background: var(--surface);
  border-bottom: 1px solid var(--line);
  position: sticky;
  top: 0;
  z-index: 2;
}
header .wrap {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 0;
}
.brand {
  font:
    700 20px "Bricolage Grotesque",
    system-ui,
    sans-serif;
  margin-right: auto;
}
nav {
  display: flex;
  gap: 4px;
  overflow-x: auto;
  max-width: 100%;
}
main {
  flex: 1;
  padding: 32px 0;
}
h1 {
  font:
    800 clamp(32px, 6vw, 56px)/1.05 "Bricolage Grotesque",
    system-ui,
    sans-serif;
  margin: 0 0 10px;
  letter-spacing: -0.02em;
}
h2,
h3 {
  font-family: "Bricolage Grotesque", system-ui, sans-serif;
  margin: 0 0 12px;
}
p {
  color: var(--mute);
  max-width: 68ch;
}
button,
input,
select {
  font: inherit;
  color: var(--ink);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 9px 15px;
}
button {
  cursor: pointer;
  font-weight: 600;
}
button:hover {
  border-color: var(--accent);
}
button:disabled {
  opacity: 0.4;
  cursor: default;
}
input,
select {
  width: 100%;
}
nav button {
  border-radius: 99px;
  border-color: transparent;
  white-space: nowrap;
}
nav button[aria-selected="true"],
.primary {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--on);
}
.danger {
  color: var(--bad);
}
:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}
.panel {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 22px;
  margin-bottom: 18px;
}
.row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  align-items: end;
}
label {
  display: grid;
  gap: 4px;
  flex: 1;
  min-width: 130px;
  color: var(--mute);
}
.grid {
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
}
.legend {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  margin: 0 0 14px;
}
.legend i {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 3px;
  margin-right: 6px;
  background: var(--c);
}
.scroll {
  overflow-x: auto;
}
.mem {
  display: flex;
  gap: 3px;
  height: 74px;
  min-width: 560px;
}
.block {
  display: flex;
  padding: 0;
  border: 0;
  border-radius: 8px;
  overflow: hidden;
  min-width: 10px;
  background: none;
}
.block span,
.unused {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  overflow: hidden;
  white-space: nowrap;
  font-size: 12px;
}
.free {
  background: var(--free);
}
.used {
  background: var(--used);
  color: var(--on);
}
.frag {
  background: var(--frag);
  color: #231500;
}
.unused {
  background: repeating-linear-gradient(
    45deg,
    var(--line) 0 5px,
    transparent 5px 10px
  );
  border-radius: 8px;
}
.stats {
  display: flex;
  gap: 28px;
  flex-wrap: wrap;
  margin: 14px 0 0;
}
.stats dt {
  color: var(--mute);
  font-size: 13px;
}
.stats dd {
  margin: 0;
  font:
    700 20px "Bricolage Grotesque",
    system-ui;
}
table {
  width: 100%;
  border-collapse: collapse;
}
th,
td {
  padding: 10px;
  border-bottom: 1px solid var(--line);
  text-align: left;
}
.best {
  color: var(--good);
  font-weight: 700;
}
.bar {
  height: 10px;
  border-radius: 9px;
  background: var(--frag);
  min-width: 2px;
  margin: 4px 0 12px;
}
dialog {
  background: var(--surface);
  color: var(--ink);
  border: 1px solid var(--line);
  border-radius: 18px;
  width: min(460px, 92vw);
  padding: 22px;
}
dialog::backdrop {
  background: #0a0718aa;
}
.card {
  border-left: 5px solid var(--c);
  background: var(--bg);
  border-radius: 10px;
  padding: 10px 12px;
  margin-bottom: 8px;
}
footer {
  background: var(--surface);
  border-top: 4px solid var(--accent);
  padding: 28px 0;
}
footer .wrap {
  display: grid;
  gap: 24px;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
}
footer h3 {
  font-size: 14px;
  color: var(--accent);
  margin: 0 0 6px;
}
footer div div {
  overflow-wrap: anywhere;
}
[hidden] {
  display: none !important;
}`;

/* ---------- Page Layout ---------- */
function build() {
  document.title = INFO.project;
  const font = document.createElement("link");
  font.rel = "stylesheet";
  font.href =
    "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@700;800&family=Figtree:wght@400;600&display=swap";
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.append(font, style);
  const field = (id, text, value, extra = "") =>
    `<label id="${id}Box">${text}<input id="${id}" type="number" value="${value}" ${extra}></label>`;
  const key = (c, text) =>
    `<span><i style="--c:var(--${c})"></i>${text}</span>`;
  const column = (title, lines) =>
    `<div><h3>${title}</h3>${lines.map((l) => `<div>${l}</div>`).join("")}</div>`;
  document.body.innerHTML = `
<header><div class="wrap"><span class="brand">Memory Simulator</span>
<nav role="tablist" id="tabs">${[
    ["setup", "Setup"],
    ["sim", "Simulator"],
    ["compare", "Comparison"],
    ["tests", "Test cases"],
  ]
    .map(([t, n]) => `<button role="tab" data-tab="${t}">${n}</button>`)
    .join("")}</nav>
<button id="theme"></button></div></header>
<main class="wrap">
<h1>Three fits, one memory</h1>
<p>See how First Fit, Best Fit and Worst Fit place the same processes into fixed partitions.</p>
<section id="setup" class="panel"><h2>Configure memory</h2>
<div class="row">${field("total", "Total memory (KB)", 1000)}${field("count", "Number of partitions (1–20)", 4)}</div>
<h3 style="margin-top:20px">Partition sizes (KB)</h3><div id="sizes" class="grid"></div><p id="sum"></p>
<button class="primary" id="init">Initialize memory</button></section>
<section id="sim">
<div id="empty" class="panel"><h2>Memory isn’t set up yet</h2><p>Enter your sizes in Setup, then choose Initialize memory.</p></div>
<div id="live"><form class="panel row" id="op" novalidate>
<label>Operation<select id="mode"><option value="a">Allocate</option><option value="d">Deallocate</option></select></label>
${field("pid", "Process number", 1)}${field("size", "Process size (KB)", "", 'placeholder="100"')}
<button class="primary" id="run">Allocate</button><button type="button" id="reset">Reset</button><button type="button" class="danger" id="stop">Stop simulation</button></form>
<div class="legend">${key("free", "Available")}${key("used", "Allocated")}${key("frag", "Internal fragmentation")}${key("line", "Unpartitioned")}</div>
<div id="maps"></div></div></section>
<section id="compare"></section>
<section id="tests" class="panel"><h2>Test cases</h2><p>These run on a separate copy of 400, 50, 250 and 300 KB, so your simulation isn’t changed.</p>
<button class="primary" id="test">Run all tests</button><div class="scroll" id="results"></div></section>
</main>
<footer><div class="wrap">${column("Project", [`<b>${INFO.project}</b>`, INFO.exercise])}${column("Group members", INFO.members)}${column("Course", INFO.course)}</div></footer>
<dialog id="pop"><h2 id="popTitle"></h2><div id="popBody"></div><form method="dialog" class="row" id="popBtns"></form></dialog>`;
}
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  $("theme").textContent = t === "dark" ? "Light theme" : "Dark theme";
}
build();

/* ---------- Interface ---------- */
function popup(title, html, buttons = [["Close"]]) {
  $("popTitle").textContent = title;
  $("popBody").innerHTML = html;
  $("popBtns").innerHTML = "";
  buttons.forEach(([text, fn, cls]) => {
    const b = document.createElement("button");
    b.textContent = text;
    b.className = cls || "";
    if (fn) b.addEventListener("click", fn);
    $("popBtns").append(b);
  });
  if (!$("pop").open) $("pop").showModal();
}
const card = (title, msg, color) =>
  `<div class="card" style="--c:var(--${color})"><b>${title}</b><br>${msg}</div>`;

function show(tab) {
  ["setup", "sim", "compare", "tests"].forEach(
    (t) => ($(t).hidden = t !== tab),
  );
  document
    .querySelectorAll("[data-tab]")
    .forEach((b) => b.setAttribute("aria-selected", b.dataset.tab === tab));
}
function sizeInputs() {
  const n = Number($("count").value);
  if (!positiveInt(n) || n > 20) {
    $("sizes").innerHTML = "";
    $("sum").textContent = "Enter 1 to 20 partitions.";
    return;
  }
  const old = [...$("sizes").querySelectorAll("input")].map((i) => i.value),
    def = [400, 50, 250, 300];
  $("sizes").innerHTML = Array.from(
    { length: n },
    (_, i) =>
      `<label>Partition ${i + 1}<input type="number" value="${old[i] ?? def[i] ?? 100}"></label>`,
  ).join("");
  updateSum();
}
function updateSum() {
  const t = [...$("sizes").querySelectorAll("input")].reduce(
    (a, i) => a + Number(i.value),
    0,
  );
  $("sum").textContent =
    `Partitions use ${t} of ${Number($("total").value)} KB.`;
}
function initialize() {
  const total = Number($("total").value),
    parts = [...$("sizes").querySelectorAll("input")].map((i) =>
      Number(i.value),
    );
  const used = parts.reduce((a, b) => a + b, 0);
  let err = "";
  if (!positiveInt(total)) err = "Total memory must be a whole number above 0.";
  else if (!parts.length) err = "Enter 1 to 20 partitions.";
  else if (!parts.every(positiveInt))
    err = "Every partition size must be a whole number above 0.";
  else if (used > total)
    err = `Partitions add up to ${used} KB, which exceeds ${total} KB of memory.`;
  if (err)
    return popup("Check your setup", card("Not initialized", err, "frag"));
  config = { total, parts };
  restart();
  show("sim");
}
function restart() {
  state = fresh(config.parts);
  log = [];
  stopped = false;
  $("pid").value = 1;
  $("size").value = "";
  render();
}

function mapHTML(m, a) {
  const seg = (cls, share, text) =>
    share
      ? `<span class="${cls}" style="width:${share * 100}%">${text}</span>`
      : "";
  const blocks = m.parts
    .map(
      (p, i) =>
        `<button type="button" class="block" style="flex:${p.size} 1 0" data-a="${a}" data-i="${i}" title="Partition ${i + 1}: ${p.size} KB" aria-label="Partition ${i + 1}, ${p.size} KB, ${p.pid === null ? "available" : "process " + p.pid}">${
          p.pid === null
            ? seg("free", 1, `${p.size} KB`)
            : seg("used", p.used / p.size, `P${p.pid} · ${p.used}`) +
              seg("frag", 1 - p.used / p.size, p.size - p.used)
        }</button>`,
    )
    .join("");
  const rest = config.total - config.parts.reduce((x, y) => x + y, 0),
    s = stats(m);
  return `<div class="panel"><h3>${ALGOS[a]}</h3><div class="scroll"><div class="mem">${blocks}${rest ? `<div class="unused" style="flex:${rest} 1 0" title="Unpartitioned: ${rest} KB"></div>` : ""}</div></div>
  <dl class="stats">${[
    ["Allocated", s.allocated],
    ["Available", s.available],
    ["Internal fragmentation", s.internal],
    ["External indicator", s.external],
  ]
    .map(([n, v]) => `<div><dt>${n}</dt><dd>${v} KB</dd></div>`)
    .join("")}</dl></div>`;
}
function render() {
  $("empty").hidden = !!state;
  $("live").hidden = !state;
  if (!state) {
    $("compare").innerHTML =
      '<div class="panel"><h2>Nothing to compare yet</h2><p>Initialize memory in the Setup tab first.</p></div>';
    return;
  }
  $("maps").innerHTML = state.map(mapHTML).join("");
  ["run", "stop", "mode", "pid", "size"].forEach(
    (id) => ($(id).disabled = stopped),
  );
  $("compare").innerHTML = compareHTML();
}
function compareHTML() {
  const s = state.map(stats);
  const rows = [
    ["Successful allocations", "ok", 1],
    ["Failed allocations", "fail", -1],
    ["Total allocated memory (KB)", "allocated", 1],
    ["Total available memory (KB)", "available", 0],
    ["Internal fragmentation (KB)", "internal", -1],
    ["External fragmentation indicator (KB)", "external", -1],
    ["Failures despite enough total free memory", "extFail", -1],
  ];
  const table = rows
    .map(([name, k, dir]) => {
      const v = s.map((x) => x[k]),
        best = dir > 0 ? Math.max(...v) : Math.min(...v),
        differ = new Set(v).size > 1;
      return `<tr><th>${name}</th>${v.map((x) => `<td class="${dir && differ && x === best ? "best" : ""}">${x}</td>`).join("")}</tr>`;
    })
    .join("");

  const score = (x) => [x.ok, x.allocated, -x.internal];
  const cmp = (a, b) =>
    score(b)
      .map((v, i) => v - score(a)[i])
      .find((d) => d) || 0;
  const top = [...s].sort(cmp)[0],
    win = ALGOS.filter((_, i) => !cmp(s[i], top));
  const verdict = !log.length
    ? "Allocate some processes to see how the algorithms differ."
    : win.length === 3
      ? "All three algorithms are tied so far."
      : `${win.join(" and ")} ${win.length > 1 ? "are" : "is"} ahead, ranked by successful allocations, then memory in use, then least internal fragmentation.`;
  const max = Math.max(1, ...s.map((x) => x.internal));
  return `<div class="panel"><h2>Algorithm comparison</h2><p>${verdict}</p><div class="scroll"><table><tr><th>Metric</th>${ALGOS.map((a) => `<th>${a}</th>`).join("")}</tr>${table}</table></div>
  <p>The external indicator is free memory outside the largest free partition. It shows how scattered free space is.</p></div>
  <div class="panel"><h3>Internal fragmentation</h3>${s.map((x, i) => `${ALGOS[i]}: ${x.internal} KB<div class="bar" style="width:${(x.internal / max) * 100}%"></div>`).join("")}</div>
  <div class="panel scroll"><h3>Operation history</h3>${log.length ? `<table><tr><th>Operation</th>${ALGOS.map((a) => `<th>${a}</th>`).join("")}</tr>${log.map((l) => `<tr><td>${l.op}</td>${l.res.map((r) => `<td>${r.ok ? "Done" : "Not done"}</td>`).join("")}</tr>`).join("")}</table>` : "<p>No operations yet.</p>"}</div>`;
}

function operate(e) {
  e.preventDefault();
  if (stopped) return;
  const isAlloc = $("mode").value === "a",
    pid = Number($("pid").value),
    size = Number($("size").value);
  const reject = (m) =>
    popup("Input rejected", card("Nothing changed", m, "frag"));
  if (!positiveInt(pid))
    return reject("Process number must be a whole number above 0.");
  if (isAlloc && !positiveInt(size))
    return reject("Process size must be a whole number above 0 KB.");
  const exists = state.some((m) => m.parts.some((p) => p.pid === pid));
  if (isAlloc && exists)
    return reject(
      `P${pid} is already in memory. Deallocate it first or use another number.`,
    );
  if (!isAlloc && !exists)
    return reject(`P${pid} isn’t allocated in any memory.`);
  const res = isAlloc ? allocate(state, pid, size) : deallocate(state, pid);
  const op = isAlloc ? `Allocate P${pid} (${size} KB)` : `Deallocate P${pid}`;
  log.push({ op, res });
  render();
  popup(
    op,
    res.map((r, i) => card(ALGOS[i], r.msg, r.ok ? "free" : "frag")).join(""),
  );
  if (isAlloc) {
    $("pid").value = pid + 1;
    $("size").value = "";
  }
}

function runTests() {
  const base = () => fresh([400, 50, 250, 300]);
  const tests = [
    [
      "TC01",
      "Process smaller than available memory",
      "Successful allocation",
      () => allocate(base(), 1, 100).every((r) => r.ok),
    ],
    [
      "TC02",
      "Process larger than any block",
      "Allocation fails",
      () => allocate(base(), 1, 500).every((r) => !r.ok),
    ],
    [
      "TC03",
      "Process equal to partition size",
      "Successful allocation",
      () => {
        const s = base();
        return (
          allocate(s, 1, 250).every((r) => r.ok) && stats(s[1]).internal === 0
        );
      },
    ],
    [
      "TC04",
      "Zero or negative size",
      "Input rejected",
      () => !positiveInt(0) && !positiveInt(-5),
    ],
    [
      "TC05",
      "Deallocate a process",
      "Memory becomes available",
      () => {
        const s = base();
        allocate(s, 1, 100);
        deallocate(s, 1);
        return s.every((m) => stats(m).available === 1000);
      },
    ],
    [
      "TC06",
      "Reset simulation",
      "Initial configuration returns",
      () => {
        const s = base();
        allocate(s, 1, 100);
        return (
          JSON.stringify(base()) !== JSON.stringify(s) &&
          base().every((m) => m.parts.every((p) => p.pid === null) && !m.ok)
        );
      },
    ],
  ];
  $("results").innerHTML =
    `<table><tr><th>Test</th><th>Description</th><th>Expected</th><th>Result</th></tr>${tests
      .map(([id, d, x, f]) => {
        const ok = f();
        return `<tr><td>${id}</td><td>${d}</td><td>${x}</td><td class="${ok ? "best" : ""}">${ok ? "Passed" : "Failed"}</td></tr>`;
      })
      .join("")}</table>`;
}

/* ---------- Events ---------- */
$("tabs").addEventListener(
  "click",
  (e) => e.target.dataset.tab && show(e.target.dataset.tab),
);
$("count").addEventListener("input", sizeInputs);
$("setup").addEventListener(
  "input",
  (e) => e.target.id !== "count" && updateSum(),
);
$("init").addEventListener("click", initialize);
$("op").addEventListener("submit", operate);
$("mode").addEventListener("change", () => {
  const a = $("mode").value === "a";
  $("sizeBox").hidden = !a;
  $("run").textContent = a ? "Allocate" : "Deallocate";
});
$("reset").addEventListener("click", () =>
  popup(
    "Reset simulation?",
    "<p>All processes, counts and history will be cleared. Your partition sizes stay.</p>",
    [["Cancel"], ["Reset", restart, "danger"]],
  ),
);
$("stop").addEventListener("click", () =>
  popup(
    "Stop simulation?",
    "<p>You can review the results afterwards. Reset starts again.</p>",
    [
      ["Keep going"],
      [
        "Stop",
        () => {
          stopped = true;
          render();
          show("compare");
        },
        "danger",
      ],
    ],
  ),
);
$("maps").addEventListener("click", (e) => {
  const b = e.target.closest(".block");
  if (!b) return;
  const p = state[b.dataset.a].parts[b.dataset.i];
  popup(
    `${ALGOS[b.dataset.a]}, partition ${+b.dataset.i + 1}`,
    p.pid === null
      ? card("Available", `${p.size} KB free`, "free")
      : card(
          `Process P${p.pid}`,
          `Partition: ${p.size} KB<br>Process: ${p.used} KB<br>Internal fragmentation: ${p.size - p.used} KB`,
          "used",
        ),
  );
});
$("test").addEventListener("click", runTests);
$("theme").addEventListener("click", () =>
  setTheme(
    document.documentElement.dataset.theme === "dark" ? "light" : "dark",
  ),
);
setTheme(matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
sizeInputs();
render();
show("setup");
