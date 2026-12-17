/* Lab 5: triangles and quadrilaterals of the Lobachevsky plane. Lengths are computed with k = 1
   and shown multiplied by k; areas by k^2. */
import * as H from "./hyp-math.js";
import { makeView, arcPts, rightMark } from "./hview.js";

const $ = id => document.getElementById(id);
const DEG = 180 / Math.PI;
const fmt = (x, d = 3) => (x == null || !Number.isFinite(x)) ? "–" : (Math.abs(x) < 0.5 * 10 ** -d ? (0).toFixed(d) : x.toFixed(d)).replace(/^-/, "−");
const fdeg = (x, d = 2) => fmt(x * DEG, d) + "°";
const tex = (s, disp) => { try { return window.katex.renderToString(s, { throwOnError: false, displayMode: disp !== false }); } catch (e) { return s; } };
const O = [0, 0, 1], EX = [1, 0, 0], EY = [0, 1, 0];
const D = H.fromDisk;

const st = {
  mode: "free", k: 1, grid: true,
  A: D([-0.42, -0.3]), B: D([0.5, -0.25]), C: D([0.02, 0.5]), split: false, tD: 0.45,
  a: 0.9, b: 0.7,                                  // right triangle legs
  al: 50, be: 40, ga: 60,                          // angles (degrees)
  xi: [Math.PI * 0.55, Math.PI * 1.25, Math.PI * 1.9],  // ideal triangle
  sb: 1.0, sh: 1.1,                                // Saccheri base and legs
  la: 0.6, lb: 0.7                                 // Lambert sides
};
const MODES = {
  free: { name: "Triangle", hint: "Drag A, B, C. The size slider grows or shrinks the triangle about its centre." },
  right: { name: "Right triangle", hint: "The legs a = BC and b = CA meet at a right angle at C." },
  angles: { name: "From its angles", hint: "Choose the three angles: there is exactly one triangle with them, of one size only." },
  ideal: { name: "Ideal triangle", hint: "Drag the three vertices along the boundary: the area does not change." },
  saccheri: { name: "Saccheri quadrilateral", hint: "Right angles at A and B, equal legs AD = BC; DC is the summit." },
  lambert: { name: "Lambert quadrilateral", hint: "Right angles at A, B and D; the fourth angle φ at C." }
};

const view = makeView($("hv"), {
  model: "disk",
  onDrag(id, v) {
    if (id.startsWith("xi")) st.xi[+id.slice(2)] = v; else st[id] = v;
    update();
  }
});

const up = (X, t, ref) => { const r1 = H.rotateTangent(X, t, Math.PI / 2), r2 = H.rotateTangent(X, t, -Math.PI / 2); return ref(H.expMap(X, r1, 0.1)) ? r1 : r2; };

/* vertices of the current figure, as [name, point] with an id when draggable */
function figure() {
  const m = st.mode;
  if (m === "free") return { verts: [["A", st.A, "A"], ["B", st.B, "B"], ["C", st.C, "C"]] };
  if (m === "right") {
    const C = O, B = H.expMap(O, EX, st.a), A = H.expMap(O, EY, st.b);
    return { verts: [["A", A], ["B", B], ["C", C]] };
  }
  if (m === "angles") {
    const al = st.al / DEG, be = st.be / DEG, ga = st.ga / DEG;
    if (al + be + ga >= Math.PI - 1e-9) return { verts: null, why: "sum" };
    const ch = (x, y, z) => (Math.cos(x) + Math.cos(y) * Math.cos(z)) / (Math.sin(y) * Math.sin(z));
    const a = Math.acosh(ch(al, be, ga)), b = Math.acosh(ch(be, ga, al));
    // centre the triangle: build it at C = O, then move its centroid to the centre of the disk
    let C = O, B = H.expMap(O, EX, a), A = H.expMap(O, [Math.cos(ga), Math.sin(ga), 0], b);
    const G = H.centroid([A, B, C]), T = H.diskMove(H.toDisk(G), [0, 0]);
    [A, B, C] = [A, B, C].map(X => D(T(H.toDisk(X))));
    return { verts: [["A", A], ["B", B], ["C", C]] };
  }
  if (m === "saccheri") {
    const A = H.expMap(O, [-1, 0, 0], st.sb / 2), B = H.expMap(O, EX, st.sb / 2);
    const Dp = H.expMap(A, up(A, H.tangentTo(A, B), X => X[1] > 0), st.sh), Cp = H.expMap(B, up(B, H.tangentTo(B, A), X => X[1] > 0), st.sh);
    // move the figure down so that it is centred
    const G = H.centroid([A, B, Cp, Dp]), T = H.diskMove(H.toDisk(G), [0, 0]);
    const mv = X => D(T(H.toDisk(X)));
    return { verts: [["A", mv(A)], ["B", mv(B)], ["C", mv(Cp)], ["D", mv(Dp)]], quad: true };
  }
  if (m === "lambert") {
    const A = H.expMap(O, [-0.7071, -0.7071, 0], 0.0001), A0 = O;
    const B = H.expMap(A0, EX, st.la), Dp = H.expMap(A0, EY, st.lb);
    const uB = up(B, H.tangentTo(B, A0), X => X[1] > 0), uD = up(Dp, H.tangentTo(Dp, A0), X => X[0] > 0);
    const rel = H.relation(H.lineNormal(B, H.expMap(B, uB, 1)), H.lineNormal(Dp, H.expMap(Dp, uD, 1)));
    if (rel.kind !== "meet") return { verts: null, why: "lambert", B, Dp, uB, uD, A0 };
    return { verts: [["A", A0], ["B", B], ["C", rel.X], ["D", Dp]], quad: true };
  }
  return { verts: null };
}

function angleAt(V, i) {
  const n = V.length, X = V[i][1], Y = V[(i + 1) % n][1], Z = V[(i + n - 1) % n][1];
  return H.angleAt(X, Y, Z);
}

function scene() {
  const C = view.colours(), sc = { grid: st.grid, curves: [], points: [], ideals: [], marks: [], fills: [] };
  const lab = (text, X, color, dx, dy) => sc.marks.push({ draw: (ctx, V) => V.label(text, V.toS(X), color, dx, dy) });
  if (st.mode === "ideal") {
    const nv = st.xi.map(x => [Math.cos(x), Math.sin(x), 1]);
    for (let i = 0; i < 3; i++) { const c = H.mcross(nv[i], nv[(i + 1) % 3]), n = Math.sqrt(Math.abs(H.mink(c, c))); sc.curves.push({ pts: H.lineFromNormal([c[0] / n, c[1] / n, c[2] / n], 10, 500), color: C.accent, width: 2.6 }); }
    st.xi.forEach((x, i) => sc.ideals.push({ id: "xi" + i, xi: x, name: "ABC"[i], drag: true, color: C.ink }));
    return sc;
  }
  const f = figure();
  if (!f.verts) {
    if (f.why === "lambert") {
      sc.curves.push({ pts: H.segment(f.A0, f.B), color: C.accent, width: 2.6 }, { pts: H.segment(f.A0, f.Dp), color: C.accent, width: 2.6 });
      const ray = (X, u) => { const o = []; for (let i = 0; i <= 200; i++) o.push(H.expMap(X, u, 9 * i / 200)); return o; };
      sc.curves.push({ pts: ray(f.B, f.uB), color: C.warm, width: 2 }, { pts: ray(f.Dp, f.uD), color: C.warm, width: 2 });
      sc.points.push({ X: f.A0, name: "A" }, { X: f.B, name: "B" }, { X: f.Dp, name: "D" });
    }
    return sc;
  }
  const V = f.verts, n = V.length;
  sc.fills.push({ pts: V.map((v, i) => H.segment(v[1], V[(i + 1) % n][1], 40)).flat(), color: C.accent, alpha: 0.1 });
  for (let i = 0; i < n; i++) sc.curves.push({ pts: H.segment(V[i][1], V[(i + 1) % n][1], 120), color: C.accent, width: 2.6 });
  // angles: arcs, or a square for right angles
  const greek = n === 3 ? ["α", "β", "γ"] : [null, null, "φ", null];
  const size = Math.min(0.22, 0.3 * Math.min(...V.map((v, i) => H.distL(v[1], V[(i + 1) % n][1]))));
  for (let i = 0; i < n; i++) {
    const X = V[i][1], u = H.tangentTo(X, V[(i + 1) % n][1]), w = H.tangentTo(X, V[(i + n - 1) % n][1]);
    const a = Math.acos(Math.max(-1, Math.min(1, H.mink(u, w))));
    if (Math.abs(a - Math.PI / 2) < 1e-4) sc.curves.push({ pts: rightMark(X, u, w, size * 0.6), color: C.ink, width: 1.2 });
    else sc.curves.push({ pts: arcPts(X, u, w, size), color: C.warm, width: 1.8 });
  }
  // splitting the triangle at D on BC
  if (st.mode === "free" && st.split) {
    const Dp = H.expMap(st.B, H.tangentTo(st.B, st.C), st.tD * H.distL(st.B, st.C));
    sc.curves.push({ pts: H.segment(st.A, Dp), color: C.warm, width: 1.8, dash: true });
    sc.points.push({ X: Dp, name: "D", r: 3.5, color: C.warm });
  }
  V.forEach(([name, X, id]) => sc.points.push({ X, name, id, drag: !!id }));
  return sc;
}

function readout() {
  const k = st.k, f = st.mode === "ideal" ? null : figure();
  let h = "";
  if (st.mode === "ideal") {
    h = `<p class="says">All three angles are 0: the sides meet only at the boundary. The area is <b>πk² = ${fmt(Math.PI * k * k, 4)}</b>, the largest area a triangle can have, whatever the positions of A, B, C.</p>`;
    $("readout").innerHTML = h; return;
  }
  if (!f.verts) {
    h = f.why === "sum" ? `<p class="says" style="color:var(--warm)">α + β + γ = ${fmt(st.al + st.be + st.ga, 1)}° is not less than 180°: there is no triangle with these angles in the Lobachevsky plane.</p>` :
      `<p class="says" style="color:var(--warm)">sinh(a/k)·sinh(b/k) = ${fmt(Math.sinh(st.la) * Math.sinh(st.lb), 3)} ≥ 1: the two perpendiculars at B and D never meet, so there is no Lambert quadrilateral with these sides.</p>`;
    $("readout").innerHTML = h; return;
  }
  const V = f.verts, n = V.length, ang = V.map((_, i) => angleAt(V, i)), sum = ang.reduce((s, x) => s + x, 0);
  const sides = V.map((v, i) => H.distL(v[1], V[(i + 1) % n][1]));
  if (n === 3) {
    const [A, B, C] = ang, c = sides[0], a = sides[1], b = sides[2], def = Math.PI - sum;
    h += `<p class="says">The angles add up to <b>${fdeg(sum)}</b>; the defect is ${fdeg(def)}.</p>`;
    h += `<dl class="rows"><dt>α, β, γ</dt><dd>${fdeg(A, 1)}, ${fdeg(B, 1)}, ${fdeg(C, 1)}</dd><dt>sides a = BC, b = CA, c = AB</dt><dd>${fmt(k * a, 3)}, ${fmt(k * b, 3)}, ${fmt(k * c, 3)}</dd>`;
    h += `<dt>defect δ = π − (α+β+γ)</dt><dd>${fmt(def, 4)}</dd><dt>area = k²δ</dt><dd class="big">${fmt(k * k * def, 4)}</dd><dt>largest possible area πk²</dt><dd>${fmt(Math.PI * k * k, 4)}</dd></dl>`;
    if (st.mode === "right") {
      const lhs = Math.cosh(c), rhs = Math.cosh(a) * Math.cosh(b);
      h += `<div class="formula">${tex(String.raw`\cosh\tfrac{c}{k} = ${fmt(lhs, 5)},\qquad \cosh\tfrac{a}{k}\,\cosh\tfrac{b}{k} = ${fmt(rhs, 5)}`)}${tex(String.raw`a^2+b^2 = ${fmt(k * k * (a * a + b * b), 4)},\qquad c^2 = ${fmt(k * k * c * c, 4)}`)}<span class="note">Pythagoras in Euclid's form is ${fmt((c * c - a * a - b * b) / (c * c) * 100, 2)}% off: in the Lobachevsky plane c² < a² + b². The error disappears for small triangles.</span></div>`;
    } else {
      const lc = Math.cosh(b) * Math.cosh(c) - Math.sinh(b) * Math.sinh(c) * Math.cos(A);
      const la = (Math.cos(A) + Math.cos(B) * Math.cos(C)) / (Math.sin(B) * Math.sin(C));
      h += `<div class="formula">${tex(String.raw`\cosh a = ${fmt(Math.cosh(a), 5)},\quad \cosh b\cosh c-\sinh b\sinh c\cos\alpha = ${fmt(lc, 5)}`)}${tex(String.raw`\frac{\cos\alpha+\cos\beta\cos\gamma}{\sin\beta\sin\gamma} = ${fmt(la, 5)}`)}<span class="note">The second line computes cosh a from the angles alone (k = 1 here).</span></div>`;
      // the Euclidean triangle with the same sides
      const ea = Math.acos((b * b + c * c - a * a) / (2 * b * c)), eb = Math.acos((a * a + c * c - b * b) / (2 * a * c));
      if (st.mode === "free") h += `<p style="color:var(--muted);font-size:.8rem;margin:.4rem 0 0">A triangle in Euclid's plane with the same three sides would have the angles ${fdeg(ea, 1)}, ${fdeg(eb, 1)}, ${fdeg(Math.PI - ea - eb, 1)}.</p>`;
    }
    if (st.mode === "free" && st.split) {
      const Dp = H.expMap(st.B, H.tangentTo(st.B, st.C), st.tD * H.distL(st.B, st.C));
      const dft = (X, Y, Z) => Math.PI - H.angleAt(X, Y, Z) - H.angleAt(Y, Z, X) - H.angleAt(Z, X, Y);
      const d1 = dft(st.A, st.B, Dp), d2 = dft(st.A, Dp, st.C);
      h += `<p class="says" style="margin-top:.6rem">δ(ABD) + δ(ADC) = ${fmt(d1, 4)} + ${fmt(d2, 4)} = <b>${fmt(d1 + d2, 4)}</b> = δ(ABC). The defect adds up, like an area.</p>`;
    }
    if (st.mode === "angles") h += `<p class="says" style="margin-top:.6rem">The angles fix the sides: there is no larger or smaller triangle with the same angles. In the Lobachevsky plane, similar triangles are congruent.</p>`;
  } else {
    const names = V.map(v => v[0]);
    h += `<dl class="rows">${ang.map((a, i) => `<dt>angle at ${names[i]}</dt><dd>${fdeg(a, 2)}</dd>`).join("")}<dt>sum of the angles</dt><dd class="big">${fdeg(sum)}</dd><dt>area = k²(2π − sum)</dt><dd>${fmt(k * k * (2 * Math.PI - sum), 4)}</dd>`;
    if (st.mode === "saccheri") h += `<dt>base AB</dt><dd>${fmt(k * sides[0], 3)}</dd><dt>summit DC</dt><dd>${fmt(k * sides[2], 3)}</dd><dt>legs AD = BC</dt><dd>${fmt(k * sides[3], 3)} = ${fmt(k * sides[1], 3)}</dd></dl>`;
    else h += `<dt>sides AB, AD</dt><dd>${fmt(k * st.la, 3)}, ${fmt(k * st.lb, 3)}</dd></dl>`;
    if (st.mode === "saccheri") h += `<p class="says" style="margin-top:.6rem">The summit angles at C and D are equal and <b>acute</b>: Saccheri's “hypothesis of the acute angle”. The summit DC is longer than the base AB.</p>`;
    else h += `<div class="formula">${tex(String.raw`\cos\varphi = \sinh\tfrac{a}{k}\sinh\tfrac{b}{k} = ${fmt(Math.sinh(st.la) * Math.sinh(st.lb), 4)},\qquad \varphi = ${fmt(Math.acos(Math.sinh(st.la) * Math.sinh(st.lb)) * DEG, 2)}^\circ`)}<span class="note">The fourth angle measured in the picture is ${fdeg(ang[2])}.</span></div>`;
  }
  $("readout").innerHTML = h;
}

/* controls for each figure */
function slider(id, label, min, max, step, value, unit) {
  return `<div class="slider"><label for="s-${id}">${label}</label><input id="s-${id}" data-p="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"><output>${fmt(+value, unit === "°" ? 0 : 2)}${unit || ""}</output></div>`;
}
let sizeBase = null;
function buildParams() {
  const m = st.mode, P = $("params"); let h = "";
  if (m === "free") h = slider("size", "size", 0.1, 3, 0.01, 1) + `<div class="checks" style="margin-top:.2rem"><label><input type="checkbox" id="optSplit" ${st.split ? "checked" : ""}> Split at D on BC</label></div>` + (st.split ? slider("tD", "position of D", 0.05, 0.95, 0.01, st.tD) : "");
  if (m === "right") h = slider("a", "leg a", 0.02, 3, 0.01, st.a) + slider("b", "leg b", 0.02, 3, 0.01, st.b);
  if (m === "angles") h = slider("al", "α", 1, 170, 1, st.al, "°") + slider("be", "β", 1, 170, 1, st.be, "°") + slider("ga", "γ", 1, 170, 1, st.ga, "°");
  if (m === "saccheri") h = slider("sb", "base AB", 0.1, 3, 0.01, st.sb) + slider("sh", "legs AD = BC", 0.1, 2.5, 0.01, st.sh);
  if (m === "lambert") h = slider("la", "side AB = a", 0.05, 2, 0.01, st.la) + slider("lb", "side AD = b", 0.05, 2, 0.01, st.lb);
  P.innerHTML = h;
  P.querySelectorAll("input[type=range]").forEach(inp => {
    const id = inp.dataset.p, out = inp.nextElementSibling;
    if (id === "size") {
      inp.addEventListener("pointerdown", () => { sizeBase = [st.A, st.B, st.C]; });
      inp.addEventListener("focus", () => { sizeBase = [st.A, st.B, st.C]; });
      inp.addEventListener("input", () => {
        if (!sizeBase) sizeBase = [st.A, st.B, st.C];
        const G = H.centroid(sizeBase), f = +inp.value;
        [st.A, st.B, st.C] = sizeBase.map(X => H.scaleFrom(G, X, f)); out.textContent = "×" + fmt(f, 2); update();
      });
      inp.addEventListener("change", () => { sizeBase = null; inp.value = 1; out.textContent = "×1.00"; view.refit(); });
      out.textContent = "×1.00";
      return;
    }
    inp.addEventListener("input", () => { st[id] = +inp.value; out.textContent = fmt(+inp.value, inp.step >= 1 ? 0 : 2) + (inp.step >= 1 ? "°" : ""); update(); });
    inp.addEventListener("change", () => view.refit());
  });
  const sp = $("optSplit"); if (sp) sp.onchange = e => { st.split = e.target.checked; buildParams(); update(); };
}
function setMode(m) {
  st.mode = m;
  document.querySelectorAll("#modes [data-mode]").forEach(b => b.setAttribute("aria-pressed", b.dataset.mode === m));
  $("hint").textContent = MODES[m].hint;
  buildParams(); update(); view.refit();
}
$("modes").innerHTML = Object.entries(MODES).map(([id, m]) => `<button type="button" class="chip" data-mode="${id}">${m.name}</button>`).join("");
$("modes").querySelectorAll("[data-mode]").forEach(b => b.onclick = () => setMode(b.dataset.mode));
function setModel(m) { document.querySelectorAll("#models [data-m]").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === m)); view.setModel(m); update(); }
document.querySelectorAll("#models [data-m]").forEach(b => b.onclick = () => setModel(b.dataset.m));
$("slK").oninput = e => { st.k = +e.target.value; $("outK").textContent = fmt(st.k, 2); update(); };
$("optGrid").onchange = e => { st.grid = e.target.checked; update(); };

let raf = 0;
function update() { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; view.draw(scene()); readout(); }); }

const EXPS = [
  { t: "Grow a triangle", d: "Drag the size slider to the right: the sides grow, the angles shrink, and the area approaches πk².",
    go() { st.A = D([-0.15, -0.1]); st.B = D([0.17, -0.08]); st.C = D([0.01, 0.17]); st.split = false; setMode("free"); } },
  { t: "Small triangles are almost Euclidean", d: "Legs of length 0.1: the angle sum is almost 180° and a² + b² is almost c².",
    go() { st.a = 0.1; st.b = 0.1; setMode("right"); } },
  { t: "Pythagoras for a large triangle", d: "Legs of length 2: c² is far from a² + b², but cosh c = cosh a · cosh b holds exactly.",
    go() { st.a = 2; st.b = 2; setMode("right"); } },
  { t: "The angles decide everything", d: "Choose α, β, γ: the triangle is unique. Try to make the same angles with a bigger triangle: impossible.",
    go() { st.al = 50; st.be = 40; st.ga = 60; setMode("angles"); } },
  { t: "The ideal triangle", d: "Three vertices at infinity, three angles of 0, and area exactly π.",
    go() { setMode("ideal"); } },
  { t: "The defect adds up", d: "Cut the triangle at D on BC: the two defects add up to the defect of ABC.",
    go() { st.A = D([-0.42, -0.3]); st.B = D([0.5, -0.25]); st.C = D([0.02, 0.5]); st.split = true; setMode("free"); } },
  { t: "Saccheri's acute angles", d: "Right angles at the base, equal legs: the summit angles are acute and the summit is longer than the base.",
    go() { st.sb = 1; st.sh = 1.2; setMode("saccheri"); } },
  { t: "Lambert's fourth angle", d: "Three right angles force the fourth to be acute, with cos φ = sinh a · sinh b.",
    go() { st.la = 0.6; st.lb = 0.7; setMode("lambert"); } },
  { t: "When the perpendiculars never meet", d: "Make the sides of the Lambert quadrilateral longer: when sinh a · sinh b reaches 1, the fourth corner goes to infinity.",
    go() { st.la = 0.95; st.lb = 0.95; setMode("lambert"); } }
];
$("exps").innerHTML = EXPS.map((e, i) => `<li><button type="button" data-e="${i}"><b>${e.t}</b><span>${e.d}</span></button></li>`).join("");
$("exps").querySelectorAll("button").forEach(b => b.onclick = () => { EXPS[+b.dataset.e].go(); document.querySelector(".stage").scrollIntoView({ behavior: "smooth", block: "nearest" }); });

new MutationObserver(() => update()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
$("outK").textContent = fmt(st.k, 2);
setModel("disk"); setMode("free");
if (window.renderMathInElement) window.renderMathInElement($("theory"), { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }] });
window.__lab5 = { st, EXPS, setMode, setModel, update, figure };
