/* Lab 7: regular {p,q} tessellations. */
import * as H from "./hyp-math.js";
import * as T from "./tiling.js";
import { makeView } from "./hview.js";

const $ = id => document.getElementById(id);
const DEG = 180 / Math.PI;
const fmt = (x, d = 3) => (x == null || !Number.isFinite(x)) ? "–" : (Math.abs(x) < 0.5 * 10 ** -d ? (0).toFixed(d) : x.toFixed(d)).replace(/^-/, "−");
const tex = (s, disp) => { try { return window.katex.renderToString(s, { throwOnError: false, displayMode: disp !== false }); } catch (e) { return s; } };

const st = { p: 7, q: 3, turn: 0, maxD: 6.5, O: [0, 0, 1], colour: "two", tri: false, grid: false };
const view = makeView($("hv"), { model: "disk", onDrag(id, X) { if (id === "O") { st.O = X; update(); } } });

const PLATONIC = { "3,3": "the tetrahedron", "4,3": "the cube", "3,4": "the octahedron", "5,3": "the dodecahedron", "3,5": "the icosahedron" };
const EUCLID = { "4,4": "squares, four at each vertex", "3,6": "equilateral triangles, six at each vertex", "6,3": "regular hexagons, three at each vertex" };

let lastTiles = [];
function build() {
  if (T.kind(st.p, st.q) !== "hyperbolic") return [];
  const o = H.toDisk(st.O), rot = st.turn / DEG;
  const move = H.diskMove([0, 0], o);
  const base = T.moveTile(T.baseTile(st.p, st.q, Math.PI / 2 - Math.PI / st.p + rot), move);
  return T.tiles(base, st.maxD, 3500);
}

function scene(tiles) {
  const C = view.colours(), sc = { grid: st.grid, curves: [], points: [], fills: [], marks: [] };
  if (!tiles.length) return sc;
  const p = st.p, seg = (A, B) => H.segment(A, B, 8);
  const outline = t => t.V.map((v, i) => seg(v, t.V[(i + 1) % p])).flat();
  // fills
  const qEven = st.q % 2 === 0;
  tiles.forEach(t => {
    if (st.colour === "two" && qEven) sc.fills.push({ pts: outline(t), color: t.depth % 2 ? C.warm : C.accent, alpha: t.depth % 2 ? 0.28 : 0.2 });
    if (st.colour === "two" && !qEven) sc.fills.push({ pts: outline(t), color: C.accent, alpha: t.depth === 0 ? 0.3 : 0.12 });
    if (st.colour === "rings") sc.fills.push({ pts: outline(t), color: t.depth % 3 === 0 ? C.accent : t.depth % 3 === 1 ? C.warm : C.muted, alpha: 0.22 });
  });
  // the triangles OMV inside the nearer tiles
  if (st.tri) tiles.filter(t => t.depth <= 3).forEach(t => {
    for (let i = 0; i < p; i++) {
      const A = t.V[i], B = t.V[(i + 1) % p], M = T.midpoint(A, B);
      // every reflection reverses orientation: tiles at odd depth shade the other triangle of each pair,
      // so that triangles on the two sides of every line have different colours
      const W = t.depth % 2 ? B : A;
      sc.fills.push({ pts: [...seg(t.C, W), ...seg(W, M), ...seg(M, t.C)], color: C.ink, alpha: 0.16 });
      sc.curves.push({ pts: seg(t.C, A), color: C.ink, width: 0.6, alpha: 0.45 }, { pts: seg(t.C, M), color: C.ink, width: 0.6, alpha: 0.45 });
    }
  });
  // edges (thinner far away)
  tiles.forEach(t => sc.curves.push({ pts: outline(t), color: C.ink, width: t.depth < 3 ? 1.4 : t.depth < 6 ? 1 : 0.7, alpha: 0.9 }));
  // the first tile, its triangle OMV, and the handle O
  const t0 = tiles[0], V = t0.V[0], M = T.midpoint(t0.V[0], t0.V[1]);
  sc.curves.push({ pts: outline(t0), color: C.accent, width: 2.6 });
  sc.curves.push({ pts: [...seg(t0.C, V), ...seg(V, M), ...seg(M, t0.C)], color: C.warm, width: 2 });
  sc.points.push({ id: "O", X: st.O, name: "O", drag: true, r: 5 }, { X: M, name: "M", r: 3, color: C.warm }, { X: V, name: "V", r: 3, color: C.warm });
  return sc;
}

function readout(n) {
  const p = st.p, q = st.q, kd = T.kind(p, q), s = (p - 2) * (q - 2), key = p + "," + q;
  let h = `<p class="says">{${p}, ${q}}: (p − 2)(q − 2) = ${s} ${s > 4 ? "&gt;" : s === 4 ? "=" : "&lt;"} 4, so 1/p + 1/q ${s > 4 ? "&lt;" : s === 4 ? "=" : "&gt;"} 1/2.</p>`;
  const warn = $("warn");
  if (kd !== "hyperbolic") {
    const what = kd === "euclidean" ? `This is a Euclidean tiling, by ${EUCLID[key]}. A regular ${p}-gon with angle ${fmt(360 / q, 1)}° has area 0 by Gauss–Bonnet: it does not exist in the Lobachevsky plane, where every polygon has angle sum less than the Euclidean one.` :
      `This tiling lives on the sphere: it is ${PLATONIC[key]}, drawn on its circumscribed sphere. Its tiles would have negative area in the Lobachevsky plane.`;
    h += `<p class="says" style="color:var(--warm)">${what}</p>`;
    warn.textContent = kd === "euclidean" ? `{${p},${q}} is Euclidean (${EUCLID[key]}). Increase p or q.` : `{${p},${q}} is spherical: ${PLATONIC[key]}. Increase p or q.`;
    warn.hidden = false;
    $("readout").innerHTML = h; return;
  }
  warn.hidden = true;
  const z = T.sizes(p, q), tri = Math.PI / 2 - Math.PI / p - Math.PI / q;
  h += `<dl class="rows"><dt>interior angle 2π/q</dt><dd>${fmt(360 / q, 2)}°</dd>`;
  h += `<dt>area of a tile (p − 2)π − 2πp/q</dt><dd class="big">${fmt(z.area, 4)}</dd>`;
  h += `<dt>side a</dt><dd>${fmt(z.a, 4)}</dd><dt>circumradius R = OV</dt><dd>${fmt(z.R, 4)}</dd><dt>inradius r = OM</dt><dd>${fmt(z.r, 4)}</dd>`;
  h += `<dt>triangle OMV: angles</dt><dd>${fmt(180 / p, 2)}°, 90°, ${fmt(180 / q, 2)}°</dd><dt>area of OMV (defect)</dt><dd>${fmt(tri, 4)}</dd>`;
  h += `<dt>2p · area of OMV</dt><dd>${fmt(2 * p * tri, 4)}</dd><dt>tiles drawn</dt><dd>${n}</dd></dl>`;
  h += `<div class="formula">${tex(String.raw`\cosh R=\cot\tfrac{\pi}{${p}}\cot\tfrac{\pi}{${q}}=${fmt(Math.cosh(z.R), 4)},\qquad \cosh\tfrac a2=\frac{\cos(\pi/${p})}{\sin(\pi/${q})}=${fmt(Math.cosh(z.a / 2), 4)}`)}</div>`;
  if (st.colour === "two" && q % 2) h += `<p style="color:var(--muted);font-size:.8rem;margin:.4rem 0 0">q is odd: around a vertex the tiles cannot alternate between two colours, so only the first tile is coloured. Choose an even q, or “Rings”.</p>`;
  $("readout").innerHTML = h;
}

let raf = 0;
function update() {
  if (raf) return;
  raf = requestAnimationFrame(() => {
    raf = 0; lastTiles = build();
    view.draw(scene(lastTiles)); readout(lastTiles.length);
    $("outP").textContent = st.p; $("outQ").textContent = st.q; $("outR").textContent = st.turn + "°"; $("outD").textContent = fmt(st.maxD, 1);
  });
}
const setPQ = (p, q) => { st.p = p; st.q = q; $("slP").value = p; $("slQ").value = q; };
$("slP").oninput = e => { st.p = +e.target.value; update(); };
$("slQ").oninput = e => { st.q = +e.target.value; update(); };
$("slR").oninput = e => { st.turn = +e.target.value; update(); };
$("slD").oninput = e => { st.maxD = +e.target.value; update(); };
$("optTri").onchange = e => { st.tri = e.target.checked; update(); };
$("optGrid").onchange = e => { st.grid = e.target.checked; update(); };
function setColour(c) { st.colour = c; document.querySelectorAll("#cols [data-c]").forEach(b => b.setAttribute("aria-pressed", b.dataset.c === c)); update(); }
document.querySelectorAll("#cols [data-c]").forEach(b => b.onclick = () => setColour(b.dataset.c));
function setModel(m) { document.querySelectorAll("#models [data-m]").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === m)); view.setModel(m); update(); }
document.querySelectorAll("#models [data-m]").forEach(b => b.onclick = () => setModel(b.dataset.m));
const reset = () => { st.O = [0, 0, 1]; st.turn = 0; $("slR").value = 0; st.tri = false; $("optTri").checked = false; };

const EXPS = [
  { t: "Heptagons, three at a vertex", d: "{7,3}: in Euclid's plane three regular heptagons would overlap; here their angles are exactly 120°.",
    go() { reset(); setPQ(7, 3); setColour("rings"); setModel("disk"); } },
  { t: "Pentagons with right angles", d: "{5,4}: regular pentagons with four right angles each meeting at every vertex. Every {n,4} with n ≥ 5 works.",
    go() { reset(); setPQ(5, 4); setColour("two"); setModel("disk"); } },
  { t: "Squares no longer fit", d: "{4,4} is Euclid's tiling: in the Lobachevsky plane a square has angles less than 90°. Then try {4,5}.",
    go() { reset(); setPQ(4, 4); setColour("two"); setModel("disk"); } },
  { t: "The tiling of Escher's Circle Limit IV", d: "{6,4}, the tiling of the Trajectory 3 exercise: regular hexagons with right angles, each of area π.",
    go() { reset(); setPQ(6, 4); setColour("two"); setModel("disk"); } },
  { t: "One triangle makes the whole tiling", d: "Turn on the triangles OMV: each tile is made of 2p mirror images of the triangle with angles π/p, π/2, π/q.",
    go() { reset(); setPQ(5, 4); st.tri = true; $("optTri").checked = true; setColour("none"); setModel("disk"); } },
  { t: "All the tiles are the same size", d: "The first tile is dragged towards the edge: it looks small there, and the tiles near the centre look large. The tiling has not changed.",
    go() { reset(); setPQ(7, 3); st.O = H.fromDisk([0.55, -0.35]); setColour("rings"); setModel("disk"); } },
  { t: "The same tiling in the half-plane", d: "{4,5} in the upper half-plane: the tiles crowd towards the real axis.",
    go() { reset(); setPQ(4, 5); setColour("two"); setModel("uhp"); } }
];
$("exps").innerHTML = EXPS.map((e, i) => `<li><button type="button" data-e="${i}"><b>${e.t}</b><span>${e.d}</span></button></li>`).join("");
$("exps").querySelectorAll("button").forEach(b => b.onclick = () => { EXPS[+b.dataset.e].go(); update(); document.querySelector(".stage").scrollIntoView({ behavior: "smooth", block: "nearest" }); });

new MutationObserver(() => update()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
setModel("disk"); setColour("rings"); update();
if (window.renderMathInElement) window.renderMathInElement($("theory"), { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }] });
window.__lab7 = { st, EXPS, update, setModel, setPQ };
