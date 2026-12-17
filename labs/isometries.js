/* Lab 6: isometries of the Lobachevsky plane as Möbius maps of the half-plane. */
import * as H from "./hyp-math.js";
import * as M from "./mobius.js";
import { makeView } from "./hview.js";

const $ = id => document.getElementById(id);
const DEG = 180 / Math.PI;
const fmt = (x, d = 3) => (x == null || !Number.isFinite(x)) ? (x === Infinity || x === -Infinity ? "∞" : "–") : (Math.abs(x) < 0.5 * 10 ** -d ? (0).toFixed(d) : x.toFixed(d)).replace(/^-/, "−");
const fdeg = (x, d = 1) => fmt(x * DEG, d) + "°";
const cz = z => !Number.isFinite(z[0]) ? "∞" : Math.abs(z[1]) < 5e-4 ? fmt(z[0], 3) : `${fmt(z[0], 3)} + ${fmt(z[1], 3)}i`;
const tex = (s, disp) => { try { return window.katex.renderToString(s, { throwOnError: false, displayMode: disp !== false }); } catch (e) { return s; } };

/* ideal points are kept as angles on the boundary of the disk; in the half-plane they are real numbers or ∞ */
const idealToReal = xi => { const w = H.diskToUHP([Math.cos(xi), Math.sin(xi)]); return Number.isFinite(w[0]) && Math.abs(w[0]) < 1e7 ? w[0] : Infinity; };
const realToIdeal = x => { if (!Number.isFinite(x)) return 0; const z = H.uhpToDisk([x, 0]); return Math.atan2(z[1], z[0]); };
const U = x => H.fromUHP(x);

const st = {
  mode: "rotation", t: 1, orbit: true, iter: true, grid: true,
  Q: U([-0.6, 1.1]),
  C: U([0.3, 1.2]), theta: 70,
  xi: realToIdeal(Infinity), s: 0.8,
  xa: realToIdeal(-1), xb: realToIdeal(1.5), L: 0.9,
  a: 2, b: 0, c: 0,
  r1a: realToIdeal(-1), r1b: realToIdeal(1), r2a: realToIdeal(0.2), r2b: realToIdeal(2.5)
};
const MODES = {
  rotation: { name: "Rotation", hint: "Drag the centre C, change the angle θ. Drag the flag F with its foot Q." },
  parabolic: { name: "Horocyclic translation", hint: "Drag the fixed point ξ along the boundary; the shift s moves the plane along the horocycles at ξ." },
  translation: { name: "Translation along a line", hint: "Drag the ends Ω₁, Ω₂ of the axis; the plane moves from Ω₁ towards Ω₂ by the length ℓ." },
  matrix: { name: "Matrix", hint: "Choose a, b, c; then d = (1 + bc)/a, so that ad − bc = 1." },
  reflections: { name: "Two reflections", hint: "Drag the ends of the two lines. F is reflected in l₁ (dashed), then in l₂." }
};

const view = makeView($("hv"), {
  model: "uhp",
  onDrag(id, v) { st[id] = v; update(); }
});

/* the current isometry as a matrix (and, for two reflections, the first reflection) */
function current() {
  const m = st.mode;
  if (m === "rotation") { const w = H.toUHP(st.C); return { T: M.rotation(w, st.theta / DEG) }; }
  if (m === "parabolic") return { T: M.parabolic(idealToReal(st.xi), st.s) };
  if (m === "translation") return { T: M.translation(idealToReal(st.xa), idealToReal(st.xb), st.L) };
  if (m === "matrix") { const a = st.a, b = st.b, c = st.c; return { T: [a, b, c, (1 + b * c) / a] }; }
  const R1 = M.reflection(idealToReal(st.r1a), idealToReal(st.r1b)), R2 = M.reflection(idealToReal(st.r2a), idealToReal(st.r2b));
  return { T: M.normalise(M.mul(R2, R1)), R1, R2 };
}
/* apply a matrix (or a reflection) to a point of L */
function act(T, X, refl) {
  const w = H.toUHP(X), v = refl ? M.applyRefl(T, w) : M.apply(T, w);
  if (!Number.isFinite(v[0]) || !Number.isFinite(v[1]) || v[1] <= 1e-9) return null;
  return U(v);
}
/* the flag F at Q: a stem and a small triangular flag, made of geodesic segments */
function flag() {
  const q = H.toUHP(st.Q), mv = z => U([q[1] * z[0] + q[0], q[1] * z[1]]);   // the isometry z -> y z + x sends i to Q
  const V = [[0, 0.62], [0, 1.45], [0.42, 1.26], [0, 1.08]].map(mv);
  return [H.segment(V[0], V[1], 30), H.segment(V[1], V[2], 30), H.segment(V[2], V[3], 30)];
}
const moveCurves = (curves, T, refl) => curves.map(c => c.map(X => act(T, X, refl)));

function orbitSeeds(cl) {
  const seeds = [];
  if (cl.type === "elliptic") {
    const F0 = U(cl.fixed[0]), u = H.tangentTo(F0, st.Q);
    for (const r of [0.4, 0.8, 1.2, 1.7]) seeds.push(H.expMap(F0, u, r));
  } else if (cl.type === "parabolic") {
    const xi = realToIdeal(cl.fixed[0][0]), u = H.tangentToIdeal(st.Q, xi);
    for (const s of [-1.6, -0.8, 0, 0.8, 1.6]) seeds.push(H.expMap(st.Q, u, s));
  } else if (cl.type === "hyperbolic") {
    const e1 = realToIdeal(cl.fixed[0][0]), e2 = realToIdeal(cl.fixed[1][0]);
    const N = (() => { const c = H.mcross([Math.cos(e1), Math.sin(e1), 1], [Math.cos(e2), Math.sin(e2), 1]); const n = Math.sqrt(Math.abs(H.mink(c, c))); return c.map(x => x / n); })();
    const { F } = H.foot(st.Q, N);
    const n = H.distL(F, st.Q) > 1e-6 ? H.tangentTo(F, st.Q) : H.rotateTangent(F, H.tangentToIdeal(F, e2), Math.PI / 2);
    for (const h of [-1.2, -0.6, 0, 0.6, 1.2]) seeds.push(H.expMap(F, n, h));
  }
  return seeds;
}
function orbit(T, cl, X) {
  const out = [];
  if (cl.type === "elliptic") {
    const turns = Math.abs(cl.angle) > 1e-6 ? 2 * Math.PI / Math.abs(cl.angle) : 1;
    for (let i = 0; i <= 240; i++) out.push(act(M.power(T, turns * i / 240), X));
  } else for (let i = 0; i <= 400; i++) out.push(act(M.power(T, -8 + 16 * i / 400), X));
  return out;
}

function scene() {
  const Cc = view.colours(), sc = { grid: st.grid, curves: [], points: [], ideals: [], marks: [] };
  const cur = current(), T = cur.T, cl = M.classify(T), F = flag();
  // the two lines of the reflections
  if (st.mode === "reflections") {
    [["r1a", "r1b", "l₁"], ["r2a", "r2b", "l₂"]].forEach(([a, b, name]) => {
      const c = H.mcross([Math.cos(st[a]), Math.sin(st[a]), 1], [Math.cos(st[b]), Math.sin(st[b]), 1]), n = Math.sqrt(Math.abs(H.mink(c, c)));
      const pts = H.lineFromNormal(c.map(x => x / n), 10, 500);
      sc.curves.push({ pts, color: Cc.ink, width: 2 });
      sc.marks.push({ draw: (ctx, V) => V.label(name, V.toS(pts[Math.floor(pts.length * 0.5)]), Cc.ink) });
      sc.ideals.push({ id: a, xi: st[a], drag: true, color: Cc.ink }, { id: b, xi: st[b], drag: true, color: Cc.ink });
    });
    moveCurves(F, cur.R1, true).forEach(c => sc.curves.push({ pts: c, color: Cc.muted, width: 2, dash: true }));
  }
  // fixed points, axis, orbits
  if (cl.type === "hyperbolic") {
    const e1 = realToIdeal(cl.fixed[0][0]), e2 = realToIdeal(cl.fixed[1][0]);
    const c = H.mcross([Math.cos(e1), Math.sin(e1), 1], [Math.cos(e2), Math.sin(e2), 1]), n = Math.sqrt(Math.abs(H.mink(c, c)));
    sc.curves.push({ pts: H.lineFromNormal(c.map(x => x / n), 10, 500), color: Cc.warm, width: 2.2 });
  }
  if (st.orbit && cl.type !== "identity") orbitSeeds(cl).forEach(X => sc.curves.push({ pts: orbit(T, cl, X), color: Cc.warm, width: 1.1, dash: [3, 4], alpha: 0.8 }));
  // the flag, its images under T^2, T^3, ... and T^-1, and the moving image T^t(F)
  if (st.iter && cl.type !== "identity") [-1, 2, 3, 4].forEach(k => { const P = M.power(T, k); moveCurves(F, P).forEach(c => sc.curves.push({ pts: c, color: Cc.accent, width: 1.4, alpha: 0.4 })); });
  F.forEach(c => sc.curves.push({ pts: c, color: Cc.ink, width: 2.6 }));
  moveCurves(F, M.power(T, st.t)).forEach(c => sc.curves.push({ pts: c, color: Cc.accent, width: 2.8 }));
  sc.points.push({ id: "Q", X: st.Q, name: "F", drag: true, r: 4 });
  const TQ = act(M.power(T, st.t), st.Q); if (TQ) sc.points.push({ X: TQ, name: st.t === 1 ? "T(F)" : "Tᵗ(F)", color: Cc.accent, r: 3.5 });
  // draggable geometry of each mode
  if (st.mode === "rotation") sc.points.push({ id: "C", X: st.C, name: "C", drag: true, color: Cc.warm, ring: true, r: 5 });
  if (st.mode === "parabolic") sc.ideals.push({ id: "xi", xi: st.xi, name: "ξ", drag: true, color: Cc.warm });
  if (st.mode === "translation") sc.ideals.push({ id: "xa", xi: st.xa, name: "Ω₁", drag: true, color: Cc.warm }, { id: "xb", xi: st.xb, name: "Ω₂", drag: true, color: Cc.warm });
  if (st.mode === "matrix" || st.mode === "reflections") {
    if (cl.type === "elliptic") sc.points.push({ X: U(cl.fixed[0]), name: "fixed", color: Cc.warm, ring: true, r: 5 });
    else (cl.fixed || []).forEach(z => sc.ideals.push({ xi: realToIdeal(z[0]), color: Cc.warm }));
  }
  return sc;
}

function readout() {
  const cur = current(), T = cur.T, cl = M.classify(T), [a, b, c, d] = T, tr = Math.abs(a + d);
  let h = `<div class="formula">${tex(String.raw`T=\begin{pmatrix}${fmt(a, 3)}&${fmt(b, 3)}\\${fmt(c, 3)}&${fmt(d, 3)}\end{pmatrix},\qquad ad-bc=${fmt(a * d - b * c, 4)}`)}${tex(String.raw`|\operatorname{tr}T| = |a+d| = ${fmt(tr, 4)}`)}</div>`;
  const names = { elliptic: "elliptic: a rotation", parabolic: "parabolic: a horocyclic translation", hyperbolic: "hyperbolic: a translation along a line", identity: "the identity" };
  const cmp = cl.type === "identity" ? "" : tr < 2 - 1e-9 ? "|a + d| < 2" : tr > 2 + 1e-9 ? "|a + d| > 2" : "|a + d| = 2";
  h += `<p class="says" style="margin-top:.6rem">${cmp ? cmp + ", so T is " : "T is "}<b>${names[cl.type]}</b>.</p><dl class="rows">`;
  if (cl.type === "elliptic") {
    h += `<dt>fixed point in ℍ</dt><dd>${cz(cl.fixed[0])}</dd><dt>rotation angle θ</dt><dd class="big">${fdeg(cl.angle)}</dd><dt>2 cos(θ/2)</dt><dd>${fmt(2 * Math.abs(Math.cos(cl.angle / 2)), 4)}</dd>`;
  } else if (cl.type === "parabolic") {
    h += `<dt>fixed point on the boundary</dt><dd>${cz(cl.fixed[0])}</dd>`;
  } else if (cl.type === "hyperbolic") {
    h += `<dt>fixed points (ends of the axis)</dt><dd>${cz(cl.fixed[0])} → ${cz(cl.fixed[1])}</dd><dt>translation length ℓ</dt><dd class="big">${fmt(cl.length, 4)}</dd><dt>2 cosh(ℓ/2)</dt><dd>${fmt(2 * Math.cosh(cl.length / 2), 4)}</dd>`;
  }
  const TQ = act(T, st.Q);
  if (TQ) h += `<dt>distance moved by the foot of F</dt><dd>${fmt(H.distL(st.Q, TQ), 4)}</dd>`;
  h += `</dl>`;
  if (cl.type === "hyperbolic") h += `<p style="color:var(--muted);font-size:.8rem;margin:.4rem 0 0">Points on the axis (orange line) move by exactly ℓ; every other point moves further. The dashed orbits off the axis are equidistant curves.</p>`;
  if (cl.type === "elliptic") h += `<p style="color:var(--muted);font-size:.8rem;margin:.4rem 0 0">The dashed orbits are hyperbolic circles about the fixed point.</p>`;
  if (cl.type === "parabolic") h += `<p style="color:var(--muted);font-size:.8rem;margin:.4rem 0 0">The dashed orbits are horocycles centred at the fixed point: horizontal lines when it is ∞.</p>`;
  if (st.mode === "reflections") {
    const nv = k => [Math.cos(st[k]), Math.sin(st[k]), 1];
    const N = (p, q) => { const c = H.mcross(nv(p), nv(q)), n = Math.sqrt(Math.abs(H.mink(c, c))); return c.map(x => x / n); };
    const rel = H.relation(N("r1a", "r1b"), N("r2a", "r2b"));
    h += `<p class="says" style="margin-top:.6rem">${rel.kind === "meet" ? `l₁ and l₂ meet at the angle φ = ${fdeg(rel.angle)}: two reflections give a rotation by 2φ = ${fdeg(2 * rel.angle)} about their common point.` :
      rel.kind === "limiting" ? "l₁ and l₂ are limiting parallel: two reflections give a horocyclic translation about their common end." :
      `l₁ and l₂ diverge, at distance δ = ${fmt(rel.dist, 4)}: two reflections give a translation by 2δ = ${fmt(2 * rel.dist, 4)} along their common perpendicular.`}</p>`;
  }
  $("readout").innerHTML = h;
}

/* ---------------- controls ---------------- */
function slider(id, label, min, max, step, value, unit) {
  return `<div class="slider"><label for="s-${id}">${label}</label><input id="s-${id}" data-p="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"><output>${fmt(+value, 2)}${unit || ""}</output></div>`;
}
function buildParams() {
  const m = st.mode; let h = "", x = "";
  if (m === "rotation") h = slider("theta", "angle θ", -180, 180, 1, st.theta, "°");
  if (m === "parabolic") h = slider("s", "shift s", -3, 3, 0.01, st.s);
  if (m === "translation") h = slider("L", "length ℓ", 0, 3, 0.01, st.L);
  if (m === "matrix") {
    h = slider("a", "a", 0.2, 3, 0.01, st.a) + slider("b", "b", -3, 3, 0.01, st.b) + slider("c", "c", -3, 3, 0.01, st.c);
    x = `<button class="btn" type="button" data-ex="T1">T₁(z) = 4z</button><button class="btn" type="button" data-ex="T2">T₂(z) = z + 1</button><button class="btn" type="button" data-ex="T3">T₃(z) = −1/z</button>`;
  }
  $("params").innerHTML = h; $("extra").innerHTML = x;
  $("params").querySelectorAll("input").forEach(inp => inp.addEventListener("input", () => {
    st[inp.dataset.p] = +inp.value; inp.nextElementSibling.textContent = fmt(+inp.value, 2) + (inp.dataset.p === "theta" ? "°" : ""); update();
  }));
  $("extra").querySelectorAll("[data-ex]").forEach(bt => bt.onclick = () => setExample(bt.dataset.ex));
}
function setExample(e) {
  // T3 = -1/z has a = 0: use the matrix of a rotation by 180° about i instead of the sliders
  if (e === "T1") { st.mode = "matrix"; st.a = 2; st.b = 0; st.c = 0; }
  if (e === "T2") { st.mode = "matrix"; st.a = 1; st.b = 1; st.c = 0; }
  if (e === "T3") { st.mode = "rotation"; st.C = U([0, 1]); st.theta = 180; }
  setMode(st.mode);
}
function setMode(m) {
  st.mode = m;
  document.querySelectorAll("#modes [data-mode]").forEach(b => b.setAttribute("aria-pressed", b.dataset.mode === m));
  $("hint").textContent = MODES[m].hint;
  buildParams(); update(true);
}
$("modes").innerHTML = Object.entries(MODES).map(([id, m]) => `<button type="button" class="chip" data-mode="${id}">${m.name}</button>`).join("");
$("modes").querySelectorAll("[data-mode]").forEach(b => b.onclick = () => setMode(b.dataset.mode));
function setModel(m) { document.querySelectorAll("#models [data-m]").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === m)); view.setModel(m); update(); }
document.querySelectorAll("#models [data-m]").forEach(b => b.onclick = () => setModel(b.dataset.m));
$("slT").oninput = e => { st.t = +e.target.value; $("outT").textContent = fmt(st.t, 2); update(); };
$("optOrbit").onchange = e => { st.orbit = e.target.checked; update(); };
$("optIter").onchange = e => { st.iter = e.target.checked; update(); };
$("optGrid").onchange = e => { st.grid = e.target.checked; update(); };
let playing = 0;
$("play").onclick = () => {
  cancelAnimationFrame(playing);
  const t0 = performance.now(), dur = 2500;
  const step = now => { st.t = Math.max(0, Math.min(1, (now - t0) / dur)); $("slT").value = st.t; $("outT").textContent = fmt(st.t, 2); update(); if (st.t < 1) playing = requestAnimationFrame(step); };
  playing = requestAnimationFrame(step);
};

let raf = 0;
let wantFit = false;
function update(fit) { wantFit = wantFit || !!fit; if (raf) return; raf = requestAnimationFrame(() => { raf = 0; view.draw(scene()); readout(); if (wantFit) { wantFit = false; view.refit(); } }); }

const EXPS = [
  { t: "A rotation about a point", d: "The orbits are circles about C; T²(F), T³(F), … go round it.",
    go() { st.C = U([0.3, 1.2]); st.theta = 70; st.Q = U([-0.6, 1.1]); setMode("rotation"); } },
  { t: "T₃(z) = −1/z", d: "The thesis example: trace 0, a half-turn about i.",
    go() { st.Q = U([0.5, 1.6]); setExample("T3"); } },
  { t: "T₁(z) = 4z", d: "Trace 5/2: a translation along the imaginary axis by ln 4.",
    go() { st.Q = U([0.4, 0.8]); setExample("T1"); } },
  { t: "T₂(z) = z + 1", d: "Trace 2: a horocyclic translation; the horocycles at ∞ are horizontal lines.",
    go() { st.Q = U([-1, 1.2]); setExample("T2"); } },
  { t: "Orbits of a translation are not lines", d: "Off the axis, points travel along equidistant curves, and they move further than ℓ.",
    go() { st.xa = realToIdeal(-1); st.xb = realToIdeal(2); st.L = 1; st.Q = U([0.2, 0.4]); setMode("translation"); } },
  { t: "The trace decides", d: "In the matrix mode move c slowly: when |a + d| crosses 2 the motion changes kind.",
    go() { st.a = 1; st.b = 1; st.c = -0.4; setMode("matrix"); } },
  { t: "Two reflections make a rotation", d: "Lines that meet at the angle φ: the composition turns by 2φ.",
    go() { st.r1a = realToIdeal(-1); st.r1b = realToIdeal(1); st.r2a = realToIdeal(0); st.r2b = realToIdeal(Infinity); st.Q = U([0.6, 1.5]); setMode("reflections"); } },
  { t: "Two reflections make a translation", d: "Diverging lines at distance δ: the composition translates by 2δ.",
    go() { st.r1a = realToIdeal(-0.8); st.r1b = realToIdeal(0.8); st.r2a = realToIdeal(-1.6); st.r2b = realToIdeal(1.6); st.Q = U([-0.3, 1]); setMode("reflections"); } }
];
$("exps").innerHTML = EXPS.map((e, i) => `<li><button type="button" data-e="${i}"><b>${e.t}</b><span>${e.d}</span></button></li>`).join("");
$("exps").querySelectorAll("button").forEach(b => b.onclick = () => { EXPS[+b.dataset.e].go(); st.t = 1; $("slT").value = 1; document.querySelector(".stage").scrollIntoView({ behavior: "smooth", block: "nearest" }); });

new MutationObserver(() => update()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
$("outT").textContent = fmt(st.t, 2);
setModel("uhp"); setMode("rotation");
if (window.renderMathInElement) window.renderMathInElement($("theory"), { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }] });
window.__lab6 = { st, EXPS, setMode, setModel, update, current };
