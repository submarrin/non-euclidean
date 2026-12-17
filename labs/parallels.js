/* Lab 4: parallels and the angle of parallelism. */
import * as H from "./hyp-math.js";
import { makeView, arcPts, rightMark } from "./hview.js";

const $ = id => document.getElementById(id);
const DEG = 180 / Math.PI;
const fmt = (x, d = 3) => (x == null || !Number.isFinite(x)) ? "–" : (Math.abs(x) < 0.5 * 10 ** -d ? (0).toFixed(d) : x.toFixed(d)).replace(/^-/, "−");
const fdeg = (x, d = 2) => fmt(x * DEG, d) + "°";
const tex = (s, disp) => { try { return window.katex.renderToString(s, { throwOnError: false, displayMode: disp !== false }); } catch (e) { return s; } };

const st = { xi1: Math.PI, xi2: 0, P: H.fromDisk([0.12, 0.42]), theta: 60 / DEG, k: 1, fan: false, gap: false, grid: true };

const view = makeView($("hv"), {
  model: "disk",
  onDrag(id, v) { if (id === "P") st.P = v; else st[id] = v; update(); }
});

const nullv = xi => [Math.cos(xi), Math.sin(xi), 1];
function geometry() {
  const N = (() => { const c = H.mcross(nullv(st.xi1), nullv(st.xi2)); const n = Math.sqrt(Math.abs(H.mink(c, c))); return [c[0] / n, c[1] / n, c[2] / n]; })();
  const { F, d } = H.foot(st.P, N);
  const tF = H.tangentTo(st.P, F);
  const t1 = H.tangentToIdeal(st.P, st.xi1), t2 = H.tangentToIdeal(st.P, st.xi2);
  const Pi1 = Math.acos(Math.max(-1, Math.min(1, H.mink(tF, t1)))), Pi2 = Math.acos(Math.max(-1, Math.min(1, H.mink(tF, t2))));
  // the line m makes the angle theta with PF, on the side of the end xi1
  const nP = H.mcross(st.P, tF), sgn = H.mink(t1, nP) >= 0 ? 1 : -1;
  const tm = H.rotateTangent(st.P, tF, sgn * st.theta);
  const Nm = (() => { const c = H.mcross(st.P, tm); const n = Math.sqrt(Math.abs(H.mink(c, c))); return [c[0] / n, c[1] / n, c[2] / n]; })();
  let rel = H.relation(Nm, N);
  if (Math.abs(st.theta - Pi1) < 2e-4) rel = { kind: "limiting" };
  // the meeting point must be on the side of PF where m goes forward (it always is, the lines meet once)
  return { N, F, d, tF, t1, t2, Pi1, Pi2, tm, Nm, rel, sgn };
}
const lineThrough = (X, t, S) => { S = S || 9; const out = []; for (let i = 0; i <= 360; i++) out.push(H.expMap(X, t, -S + 2 * S * i / 360)); return out; };
const ray = (X, t, S) => { S = S || 9; const out = []; for (let i = 0; i <= 200; i++) out.push(H.expMap(X, t, S * i / 200)); return out; };

function scene(g) {
  const C = view.colours(), sc = { grid: st.grid, curves: [], points: [], ideals: [], marks: [] };
  const lab = (text, X, color) => sc.marks.push({ draw: (ctx, V) => V.label(text, V.toS(X), color, 6, 4) });
  // the fan of lines through P that miss l
  if (st.fan) for (let i = 1; i < 12; i++) {
    const a = g.Pi1 + (Math.PI - g.Pi1 - g.Pi2) * i / 12;
    sc.curves.push({ pts: lineThrough(st.P, H.rotateTangent(st.P, g.tF, g.sgn * a)), color: C.muted, width: 1, alpha: 0.6 });
  }
  sc.curves.push({ pts: H.lineFromNormal(g.N), color: C.ink, width: 2.6 });
  lab("ℓ", H.expMap(g.F, H.tangentToIdeal(g.F, st.xi2), 1.4), C.ink);
  sc.curves.push({ pts: H.segment(st.P, g.F), color: C.ink, width: 1.4, dash: true });
  sc.curves.push({ pts: rightMark(g.F, H.tangentTo(g.F, st.P), H.tangentToIdeal(g.F, st.xi1), 0.12), color: C.ink, width: 1.2 });
  // limiting parallels
  sc.curves.push({ pts: lineThrough(st.P, g.t1), color: C.accent, width: 2.4 });
  sc.curves.push({ pts: lineThrough(st.P, g.t2), color: C.accent, width: 2.4 });
  lab("p", H.expMap(st.P, g.t1, 0.9), C.accent); lab("p′", H.expMap(st.P, g.t2, 0.9), C.accent);
  sc.curves.push({ pts: arcPts(st.P, g.tF, g.t1, 0.22), color: C.accent, width: 1.6 });
  sc.curves.push({ pts: arcPts(st.P, g.tF, g.t2, 0.26), color: C.accent, width: 1.6 });
  // the gap between p and l: perpendiculars from points of p to l
  if (st.gap) for (const s of [-1.6, -0.8, 0.8, 1.6, 2.4, 3.2]) {
    const X = H.expMap(st.P, g.t1, s), f = H.foot(X, g.N);
    sc.curves.push({ pts: H.segment(X, f.F), color: C.accent, width: 1.2, dash: [2, 3] });
  }
  // the line m
  sc.curves.push({ pts: lineThrough(st.P, g.tm), color: C.warm, width: 2.4 });
  lab("m", H.expMap(st.P, g.tm, 1.3), C.warm);
  sc.curves.push({ pts: arcPts(st.P, g.tF, g.tm, 0.4), color: C.warm, width: 1.4 });
  if (g.rel.kind === "meet") sc.points.push({ X: g.rel.X, name: "X", color: C.warm, r: 4 });
  if (g.rel.kind === "ultra") {
    sc.curves.push({ pts: H.segment(g.rel.F1, g.rel.F2), color: C.warm, width: 2, dash: [3, 3] });
    sc.curves.push({ pts: rightMark(g.rel.F2, H.tangentTo(g.rel.F2, g.rel.F1), H.tangentToIdeal(g.rel.F2, st.xi1), 0.1), color: C.warm, width: 1.1 });
    sc.curves.push({ pts: rightMark(g.rel.F1, H.tangentTo(g.rel.F1, g.rel.F2), H.tangentTo(g.rel.F1, st.P), 0.1), color: C.warm, width: 1.1 });
  }
  sc.points.push({ id: "P", X: st.P, name: "P", drag: true }, { X: g.F, name: "F", r: 3.5 });
  sc.ideals.push({ id: "xi1", xi: st.xi1, name: "Ω₁", drag: true, color: C.ink }, { id: "xi2", xi: st.xi2, name: "Ω₂", drag: true, color: C.ink });
  return sc;
}

function readout(g) {
  const k = st.k, d = k * g.d, Pi = H.Pi(g.d, 1), th = st.theta;
  let h = `<p class="says">P is at distance <b>d = ${fmt(d, 3)}</b> from ℓ. Each limiting parallel makes the angle <b>Π(d) = ${fdeg(Pi)}</b> with PF.</p>`;
  h += `<dl class="rows"><dt>Π measured towards Ω₁</dt><dd>${fdeg(g.Pi1)}</dd><dt>Π measured towards Ω₂</dt><dd>${fdeg(g.Pi2)}</dd>`;
  h += `<dt>2 arctan e<sup>−d/k</sup></dt><dd>${fdeg(Pi)}</dd><dt>cosh(d/k) · sin Π(d)</dt><dd>${fmt(Math.cosh(g.d) * Math.sin(Pi), 6)}</dd>`;
  h += `<dt>angle θ of m with PF</dt><dd>${fdeg(th, 1)}</dd></dl>`;
  let m;
  if (g.rel.kind === "meet") m = `θ &lt; Π(d): <b>m meets ℓ</b> at X, at distance ${fmt(k * H.distL(st.P, g.rel.X), 3)} from P, at an angle of ${fdeg(g.rel.angle, 1)}.`;
  else if (g.rel.kind === "limiting") m = `θ = Π(d): <b>m is the limiting parallel p</b>; it meets ℓ only at the ideal point Ω₁.`;
  else m = `θ &gt; Π(d): <b>m misses ℓ</b>. It is a diverging line: the dashed orange segment is the common perpendicular of m and ℓ, of length ${fmt(k * g.rel.dist, 3)}, the shortest distance between them.`;
  h += `<p class="says" style="margin-top:.6rem">${m}</p>`;
  if (g.rel.kind !== "meet" && th < Math.PI / 2 - 1e-6) h += `<p style="margin:.3rem 0 0">Euclid's fifth postulate fails here: the interior angles on the side of Ω₁ are 90° and ${fdeg(th, 1)}, together less than 180°, yet m does not meet ℓ on that side.</p>`;
  if (st.gap) {
    const ds = [-1.6, 0.8, 2.4, 3.2].map(s => fmt(k * H.foot(H.expMap(st.P, g.t1, s), g.N).d, 3));
    h += `<p style="color:var(--muted);font-size:.8rem;margin:.5rem 0 0">Distance from points of p to ℓ, walking towards Ω₁: ${ds.join(", ")}. It tends to 0 at Ω₁ and grows without limit the other way.</p>`;
  }
  $("readout").innerHTML = h;
  $("pform").innerHTML = tex(String.raw`\tan\frac{\Pi(d)}{2}=e^{-d/k}:\quad \tan\frac{${fmt(Pi * DEG, 2)}^\circ}{2}=${fmt(Math.tan(Pi / 2), 4)}=e^{-${fmt(g.d, 3)}}`);
}

/* the graph of Pi(d) */
const gcv = $("graph"), gctx = gcv.getContext("2d");
function graph(g) {
  const r = gcv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  gcv.width = Math.round(r.width * dpr); gcv.height = Math.round(r.height * dpr); gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const C = view.colours(), W = r.width, Hh = r.height, c = gctx, L = 34, B = Hh - 22, T = 10, R = W - 10;
  const dmax = 4 * st.k, X = d => L + (R - L) * d / dmax, Y = a => B - (B - T) * a / (Math.PI / 2);
  c.clearRect(0, 0, W, Hh);
  c.strokeStyle = C.rule; c.lineWidth = 1; c.beginPath(); c.moveTo(L, T); c.lineTo(L, B); c.lineTo(R, B); c.stroke();
  c.font = `11px ${C.ui}`; c.fillStyle = C.muted;
  [0, 30, 60, 90].forEach(a => { const y = Y(a / DEG); c.fillText(a + "°", 4, y + 4); });
  for (let i = 0; i <= 4; i++) { const x = X(i * st.k); c.fillText(i === 0 ? "0" : (i === 1 ? "k" : i + "k"), x - 4, B + 15); }
  c.setLineDash([4, 4]); c.strokeStyle = C.muted; c.beginPath(); c.moveTo(L, Y(Math.PI / 2)); c.lineTo(R, Y(Math.PI / 2)); c.stroke(); c.setLineDash([]);
  c.fillText("Euclid: 90°", R - 62, Y(Math.PI / 2) - 4);
  c.strokeStyle = C.accent; c.lineWidth = 2; c.beginPath();
  for (let i = 0; i <= 200; i++) { const d = dmax * i / 200, x = X(d), y = Y(H.Pi(d, st.k)); if (i === 0) c.moveTo(x, y); else c.lineTo(x, y); }
  c.stroke();
  const d = st.k * g.d; if (d <= dmax) { c.fillStyle = C.warm; c.beginPath(); c.arc(X(d), Y(H.Pi(g.d, 1)), 4.5, 0, 2 * Math.PI); c.fill(); }
}

let raf = 0;
function update() {
  if (raf) return;
  raf = requestAnimationFrame(() => {
    raf = 0; const g = geometry();
    view.draw(scene(g)); readout(g); graph(g);
    $("outT").textContent = fmt(st.theta * DEG, 1) + "°"; $("outK").textContent = fmt(st.k, 2);
  });
}

/* controls */
$("slT").oninput = e => { st.theta = +e.target.value / DEG; update(); };
$("slK").oninput = e => { st.k = +e.target.value; update(); };
$("optFan").onchange = e => { st.fan = e.target.checked; update(); };
$("optGap").onchange = e => { st.gap = e.target.checked; update(); };
$("optGrid").onchange = e => { st.grid = e.target.checked; update(); };
function setModel(m) { document.querySelectorAll("#models [data-m]").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === m)); view.setModel(m); update(); }
document.querySelectorAll("#models [data-m]").forEach(b => b.onclick = () => setModel(b.dataset.m));
const setTheta = t => { st.theta = t; $("slT").value = t * DEG; };
const reset = () => { st.xi1 = Math.PI; st.xi2 = 0; st.fan = false; st.gap = false; $("optFan").checked = false; $("optGap").checked = false; };

const EXPS = [
  { t: "Close to ℓ: almost Euclid", d: "P very close to ℓ: the two limiting parallels almost coincide and Π(d) is almost 90°.",
    go() { reset(); st.P = H.fromDisk([0, 0.04]); setTheta(80 / DEG); setModel("disk"); } },
  { t: "Far from ℓ", d: "Move P towards the boundary: Π(d) tends to 0 and the two parallels open up.",
    go() { reset(); st.P = H.fromDisk([0, 0.85]); setTheta(30 / DEG); setModel("disk"); } },
  { t: "Infinitely many lines miss ℓ", d: "All the lines through P between the two limiting parallels, on the far side, never meet ℓ.",
    go() { reset(); st.P = H.fromDisk([0.05, 0.4]); st.fan = true; $("optFan").checked = true; setTheta(70 / DEG); setModel("disk"); } },
  { t: "A limiting parallel comes close to ℓ", d: "The dotted perpendiculars from p to ℓ get shorter towards Ω₁ and longer the other way.",
    go() { reset(); st.P = H.fromDisk([0, 0.5]); st.gap = true; $("optGap").checked = true; setTheta(60 / DEG); setModel("disk"); } },
  { t: "Diverging lines have a common perpendicular", d: "Make θ larger than Π(d): m misses ℓ, and the shortest path between them appears.",
    go() { reset(); st.P = H.fromDisk([0.1, 0.45]); setTheta(75 / DEG); setModel("disk"); } },
  { t: "Euclid's fifth postulate fails", d: "θ between Π(d) and 90°: the interior angles add up to less than 180°, and m still misses ℓ.",
    go() { reset(); st.P = H.fromDisk([0, 0.55]); const g = geometry(); setTheta((g.Pi1 + Math.PI / 2) / 2); setModel("disk"); } },
  { t: "The same figure with Ω₁ at infinity", d: "In the half-plane, put the end Ω₁ of ℓ at ∞: ℓ and p become vertical lines.",
    go() { reset(); st.xi1 = 0; st.xi2 = Math.PI; st.P = H.fromDisk([-0.2, 0.4]); setTheta(50 / DEG); setModel("uhp"); } }
];
$("exps").innerHTML = EXPS.map((e, i) => `<li><button type="button" data-e="${i}"><b>${e.t}</b><span>${e.d}</span></button></li>`).join("");
$("exps").querySelectorAll("button").forEach(b => b.onclick = () => { EXPS[+b.dataset.e].go(); update(); view.refit(); document.querySelector(".stage").scrollIntoView({ behavior: "smooth", block: "nearest" }); });

new MutationObserver(() => update()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
new ResizeObserver(() => update()).observe(gcv);
setModel("disk"); setTheta(st.theta); update();
if (window.renderMathInElement) window.renderMathInElement($("theory"), { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }] });
window.__lab4 = { st, EXPS, geometry, update, setModel };
