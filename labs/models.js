/* Lab 2: one figure in four models (Poincaré disk, Klein disk, upper half-plane, hyperboloid). */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Line2 } from "three/addons/lines/Line2.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineGeometry } from "three/addons/lines/LineGeometry.js";
import * as H from "./hyp-math.js";

const $ = id => document.getElementById(id);
const DEG = 180 / Math.PI;
const fmt = (x, d = 3) => (x == null || !Number.isFinite(x)) ? "–" : (Math.abs(x) < 0.5 * 10 ** -d ? (0).toFixed(d) : x.toFixed(d)).replace(/^-/, "−");
const fdeg = (x, d = 1) => fmt(x * DEG, d) + "°";
const pair = (p, d = 3) => `(${fmt(p[0], d)}, ${fmt(p[1], d)})`;
const cplx = (p, d = 3) => `${fmt(p[0], d)} ${p[1] < 0 ? "−" : "+"} ${fmt(Math.abs(p[1]), d)}i`;

/* ---------------- state ---------------- */
const D = H.fromDisk;
const FIGS = {
  segment: { name: "Segment", pts: ["P", "Q"] },
  triangle: { name: "Triangle", pts: ["A", "B", "C"] },
  circle: { name: "Circle", pts: ["O", "R"] },
  horocycle: { name: "Horocycle", pts: ["P", "ξ"] },
  equidistant: { name: "Equidistant curve", pts: ["P", "Q"] }
};
const st = {
  fig: "triangle",
  pts: { P: D([-0.45, -0.1]), Q: D([0.5, 0.25]), A: D([-0.35, -0.3]), B: D([0.55, -0.15]), C: D([0.05, 0.55]), O: D([0.15, 0.1]), R: D([0.55, 0.3]) },
  xi: 0.6, h: 0.5, grid: true, rays: true, lines: false, move: false
};

/* ---------------- colours ---------------- */
let COL = {};
function readColours() {
  const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue(n).trim();
  COL = { scene: g("--scene"), ink: g("--ink"), muted: g("--muted"), accent: g("--accent"), warm: g("--warm"), rule: g("--rule"), sheet: g("--sheet"),
    dark: (window.neTheme ? window.neTheme.isDark() : matchMedia("(prefers-color-scheme: dark)").matches) };
}
readColours();

/* ---------------- the figure as curves on L ---------------- */
function figure() {
  const p = st.pts, out = { curves: [], points: [], marks: [] };   // curves: {pts, color, width, dash}
  const F = st.fig;
  if (F === "segment" || F === "equidistant") {
    if (st.lines || F === "equidistant") out.curves.push({ pts: H.line(p.P, p.Q), color: COL.accent, width: F === "equidistant" ? 2 : 1.2, dash: F !== "equidistant" });
    out.curves.push({ pts: H.segment(p.P, p.Q), color: COL.accent, width: 2.6 });
    if (F === "equidistant") {
      out.curves.push({ pts: H.equidistant(p.P, p.Q, st.h), color: COL.warm, width: 2.4 });
      out.curves.push({ pts: H.equidistant(p.P, p.Q, -st.h), color: COL.warm, width: 2.4 });
      // the perpendiculars from the line to the curve, every so often
      H.line(p.P, p.Q, 3, 6).forEach((G, i) => {
        const E = H.equidistant(p.P, p.Q, st.h, 3, 6)[i];
        out.curves.push({ pts: H.segment(G, E, 16), color: COL.muted, width: 1, dash: true });
      });
    }
    out.points.push(["P", p.P], ["Q", p.Q]);
  }
  if (F === "triangle") {
    if (st.lines) [[p.A, p.B], [p.B, p.C], [p.C, p.A]].forEach(([X, Y]) => out.curves.push({ pts: H.line(X, Y), color: COL.accent, width: 1.2, dash: true }));
    [[p.A, p.B], [p.B, p.C], [p.C, p.A]].forEach(([X, Y]) => out.curves.push({ pts: H.segment(X, Y), color: COL.accent, width: 2.6 }));
    out.points.push(["A", p.A], ["B", p.B], ["C", p.C]);
  }
  if (F === "circle") {
    const r = H.distL(p.O, p.R);
    out.curves.push({ pts: H.circle(p.O, r), color: COL.warm, width: 2.6 });
    out.curves.push({ pts: H.segment(p.O, p.R), color: COL.accent, width: 1.6, dash: true });
    out.points.push(["O", p.O], ["R", p.R]);
    out.eucCentre = true;
  }
  if (F === "horocycle") {
    const hc = H.horocycle(p.P, st.xi);
    out.curves.push({ pts: hc.pts, color: COL.warm, width: 2.6 });
    // some radii: geodesics from points of the horocycle to xi (in the disk: arcs orthogonal to the horocycle)
    for (let k = 1; k < 8; k++) {
      const X = hc.pts[Math.floor(k * hc.pts.length / 8)];
      out.curves.push({ pts: rayToIdeal(X, st.xi), color: COL.muted, width: 1, dash: true });
    }
    out.curves.push({ pts: rayToIdeal(p.P, st.xi), color: COL.accent, width: 1.8 });
    out.points.push(["P", p.P]);
    out.ideal = st.xi;
  }
  return out;
}
/* geodesic ray from X towards the ideal point at angle xi */
function rayToIdeal(X, xi) {
  // the ray is the limit of segments to points close to xi on the radius of the disk
  const far = D([0.999999 * Math.cos(xi), 0.999999 * Math.sin(xi)]);
  const V = H.tangentTo(X, far), out = [];
  for (let i = 0; i <= 80; i++) { const s = 9 * i / 80; out.push([X[0] * Math.cosh(s) + V[0] * Math.sinh(s), X[1] * Math.cosh(s) + V[1] * Math.sinh(s), X[2] * Math.cosh(s) + V[2] * Math.sinh(s)]); }
  return out;
}

/* ---------------- 2D views ---------------- */
const views = [...document.querySelectorAll("canvas[data-model]")].map(cv => ({ cv, ctx: cv.getContext("2d"), model: cv.dataset.model, w: 1, h: 1 }));
const MODEL = {
  disk: { to: H.toDisk, from: H.fromDisk },
  klein: { to: H.toKlein, from: H.fromKlein },
  uhp: { to: H.toUHP, from: H.fromUHP }
};
function layout(v) {
  const r = v.cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  v.w = r.width; v.h = r.height; v.cv.width = Math.round(r.width * dpr); v.cv.height = Math.round(r.height * dpr);
  v.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (v.model === "uhp") { v.span = v.span || 2.2; v.sx = Math.min(v.w / (2 * v.span), 0.86 * v.h / (1.5 * v.span)); v.ox = v.w / 2; v.oy = v.h - 0.07 * v.h; }
  else { v.R = 0.44 * Math.min(v.w, v.h); v.ox = v.w / 2; v.oy = v.h / 2 + 0.02 * v.h; }
}
function scr(v, q) {                       // model coordinates -> screen
  if (v.model === "uhp") return [v.ox + q[0] * v.sx, v.oy - q[1] * v.sx];
  return [v.ox + q[0] * v.R, v.oy - q[1] * v.R];
}
function unscr(v, s) {
  if (v.model === "uhp") return [(s[0] - v.ox) / v.sx, (v.oy - s[1]) / v.sx];
  return [(s[0] - v.ox) / v.R, (v.oy - s[1]) / v.R];
}
function drawPath(v, pts, color, width, dash, closed) {
  const c = v.ctx, to = MODEL[v.model].to;
  c.strokeStyle = color; c.lineWidth = width; c.setLineDash(dash ? [5, 4] : []); c.lineJoin = "round";
  c.beginPath();
  let pen = false, prev = null;
  const lim = 4 * Math.max(v.w, v.h);
  for (const X of pts) {
    const s = scr(v, to(X));
    const bad = !Number.isFinite(s[0]) || !Number.isFinite(s[1]) || Math.abs(s[0]) > lim || Math.abs(s[1]) > lim;
    if (bad || (prev && Math.hypot(s[0] - prev[0], s[1] - prev[1]) > 0.5 * Math.max(v.w, v.h))) { pen = false; prev = bad ? null : s; if (bad) continue; }
    if (!pen) { c.moveTo(s[0], s[1]); pen = true; } else c.lineTo(s[0], s[1]);
    prev = s;
  }
  if (closed) c.closePath();
  c.stroke(); c.setLineDash([]);
}
function gridCurves() {
  const out = [], O = [0, 0, 1];
  for (let k = 0; k < 6; k++) { const a = Math.PI * k / 6; out.push(H.line(O, D([0.5 * Math.cos(a), 0.5 * Math.sin(a)]), 9, 200)); }
  for (const r of [1, 2, 3]) out.push(H.circle(O, r, 160));
  return out;
}
const GRID = gridCurves();

function draw2D(v, fig) {
  const c = v.ctx; c.clearRect(0, 0, v.w, v.h);
  // boundary of the model
  c.fillStyle = COL.sheet; c.strokeStyle = COL.ink; c.lineWidth = 1.4;
  if (v.model === "uhp") {
    c.fillRect(0, 0, v.w, v.oy);
    c.beginPath(); c.moveTo(0, v.oy); c.lineTo(v.w, v.oy); c.stroke();
    axisArrows(c, [v.w - 4, v.oy], [v.ox, 22], v.ox, v.oy);
    c.fillStyle = COL.muted; c.font = "11px " + getComputedStyle(document.body).getPropertyValue("--f-ui");
    const stp = v.span > 12 ? 10 : v.span > 6 ? 5 : v.span > 3 ? 2 : 1;
    for (let x = -Math.floor(v.span / stp) * stp; x <= v.span; x += stp) { const s = scr(v, [x, 0]); c.fillText(String(x).replace("-", "−"), s[0] - 3, v.oy + 13); }
    const si = scr(v, [0, 1]); c.fillText("i", si[0] + 5, si[1] + 4);
  } else {
    c.beginPath(); c.arc(v.ox, v.oy, v.R, 0, 2 * Math.PI); c.fill(); c.stroke();
  }
  if (st.grid) GRID.forEach(g => drawPath(v, g, COL.rule, 1));
  fig.curves.forEach(cu => drawPath(v, cu.pts, cu.color, cu.width, cu.dash));
  // Euclidean centre of the drawn circle
  if (fig.eucCentre) {
    const cu = fig.curves[0].pts.map(X => scr(v, MODEL[v.model].to(X)));
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    cu.forEach(s => { x0 = Math.min(x0, s[0]); x1 = Math.max(x1, s[0]); y0 = Math.min(y0, s[1]); y1 = Math.max(y1, s[1]); });
    const m = [(x0 + x1) / 2, (y0 + y1) / 2];
    c.strokeStyle = COL.warm; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(m[0] - 5, m[1] - 5); c.lineTo(m[0] + 5, m[1] + 5); c.moveTo(m[0] + 5, m[1] - 5); c.lineTo(m[0] - 5, m[1] + 5); c.stroke();
  }
  // ideal point
  if (fig.ideal != null) {
    const z = [Math.cos(fig.ideal), Math.sin(fig.ideal)];
    let q;
    if (v.model === "uhp") { const w = H.diskToUHP(z); q = Math.abs(w[0]) < 1e4 ? [w[0], 0] : null; }
    else q = z;
    if (q) { const s = scr(v, q); dotAt(c, s, COL.warm, 6, true); label(c, "ξ", s, true); }
    else { c.fillStyle = COL.warm; c.fillText("ξ = ∞ (a horizontal horocycle)", 10, 34); }
  }
  fig.points.forEach(([n, X]) => { const s = scr(v, MODEL[v.model].to(X)); dotAt(c, s, COL.ink, 4.5); label(c, n, s); });
}
/* arrowheads and names x, y at the ends of the two axes of a 2D picture */
function axisArrows(c, xEnd, yEnd, ox, oy) {
  c.strokeStyle = COL.muted; c.fillStyle = COL.muted; c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(ox, oy); c.lineTo(yEnd[0], yEnd[1]); c.stroke();
  const head = (x, y, dx, dy) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x - 9 * dx - 4 * dy, y - 9 * dy + 4 * dx); c.lineTo(x - 9 * dx + 4 * dy, y - 9 * dy - 4 * dx); c.closePath(); c.fill(); };
  head(xEnd[0], xEnd[1], 1, 0); head(yEnd[0], yEnd[1], 0, -1);
  c.font = "italic 600 15px " + getComputedStyle(document.body).getPropertyValue("--f-body"); c.fillStyle = COL.ink;
  c.fillText("x", xEnd[0] - 10, xEnd[1] - 9); c.fillText("y", yEnd[0] + 9, yEnd[1] + 6);
}
function dotAt(c, s, color, r, ring) {
  c.beginPath(); c.arc(s[0], s[1], r, 0, 2 * Math.PI);
  if (ring) { c.fillStyle = COL.sheet; c.fill(); c.strokeStyle = color; c.lineWidth = 2.2; c.stroke(); }
  else { c.fillStyle = color; c.fill(); }
}
function label(c, n, s, warm) {
  c.font = "italic 600 15px " + getComputedStyle(document.body).getPropertyValue("--f-body");
  c.fillStyle = warm ? COL.warm : COL.ink; c.strokeStyle = COL.scene; c.lineWidth = 3;
  c.strokeText(n, s[0] + 7, s[1] - 7); c.fillText(n, s[0] + 7, s[1] - 7);
}

/* ---------------- dragging in the 2D views ---------------- */
let drag = null;
function hitPoint(v, s, fig) {
  let best = null, bd = 14;
  fig.points.forEach(([n]) => {
    const q = scr(v, MODEL[v.model].to(st.pts[n])), d = Math.hypot(q[0] - s[0], q[1] - s[1]);
    if (d < bd) { bd = d; best = n; }
  });
  if (fig.ideal != null) {
    const z = [Math.cos(fig.ideal), Math.sin(fig.ideal)];
    const q = v.model === "uhp" ? (() => { const w = H.diskToUHP(z); return scr(v, [w[0], 0]); })() : scr(v, z);
    const d = Math.hypot(q[0] - s[0], q[1] - s[1]); if (d < bd + 2) best = "ξ";
  }
  return best;
}
function pos(v, ev) { const r = v.cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }
function toDiskFromView(v, s) {
  const q = unscr(v, s);
  if (v.model === "disk") return q;
  if (v.model === "klein") return H.toDisk(H.fromKlein(q));
  return H.uhpToDisk([q[0], Math.max(1e-6, q[1])]);
}
views.forEach(v => {
  v.cv.addEventListener("pointerdown", ev => {
    const s = pos(v, ev), n = hitPoint(v, s, figure());
    if (n) drag = { v, n };
    else if (st.move) drag = { v, n: "move", last: toDiskFromView(v, s) };
    else return;
    v.cv.setPointerCapture(ev.pointerId); v.cv.classList.add("drag");
  });
  v.cv.addEventListener("pointermove", ev => {
    const s = pos(v, ev);
    if (!drag) { v.cv.classList.toggle("over", !!hitPoint(v, s, figure()) || st.move); return; }
    if (drag.v !== v) return;
    if (drag.n === "ξ") {
      if (v.model === "uhp") { const q = unscr(v, s), z = H.uhpToDisk([q[0], 0]); st.xi = Math.atan2(z[1], z[0]); }
      else { const q = unscr(v, s); st.xi = Math.atan2(q[1], q[0]); }
    } else if (drag.n === "move") {
      const now = toDiskFromView(v, s);
      if (Math.hypot(now[0], now[1]) < 0.995) {
        const T = H.diskMove(drag.last, now);
        Object.keys(st.pts).forEach(k => { st.pts[k] = H.fromDisk(T(H.toDisk(st.pts[k]))); });
        const zx = T([Math.cos(st.xi), Math.sin(st.xi)]); st.xi = Math.atan2(zx[1], zx[0]);
        drag.last = now;
      }
    } else {
      const q = unscr(v, s);
      if (v.model === "disk" && Math.hypot(q[0], q[1]) > 0.985) { const k = 0.985 / Math.hypot(q[0], q[1]); q[0] *= k; q[1] *= k; }
      if (v.model === "klein" && Math.hypot(q[0], q[1]) > 0.9995) { const k = 0.9995 / Math.hypot(q[0], q[1]); q[0] *= k; q[1] *= k; }
      if (v.model === "uhp") q[1] = Math.max(0.02, q[1]);
      st.pts[drag.n] = MODEL[v.model].from(q);
    }
    redraw();
  });
  const end = ev => { if (drag && drag.v === v) { drag = null; v.cv.classList.remove("drag"); redraw(true); } };
  v.cv.addEventListener("pointerup", end); v.cv.addEventListener("pointercancel", end);
});

/* ---------------- hyperboloid (3D) ---------------- */
const hypEl = $("hypview");
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
hypEl.prepend(renderer.domElement);
renderer.domElement.style.cssText = "width:100%;height:100%;display:block;touch-action:none";
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, 1, 0.01, 100);
camera.up.set(0, 0, 1); camera.position.set(5.6, -6.6, 3.4);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 0.75); controls.enableDamping = true; controls.update();
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f96, 1.2));
const sun = new THREE.DirectionalLight(0xffffff, 1.1); camera.add(sun); sun.position.set(2, 3, 1); scene.add(camera);
const TMAX = 2.6, RMAX = Math.sqrt(TMAX * TMAX - 1);
const fixed = new THREE.Group(), over = new THREE.Group(); scene.add(fixed); scene.add(over);
const mats = [];
function lmat(color, width, dashed, opacity) {
  const m = new LineMaterial({ color: new THREE.Color(color).getHex(), linewidth: width, dashed: !!dashed, transparent: opacity != null, opacity: opacity == null ? 1 : opacity });
  if (dashed) { m.dashSize = 0.08; m.gapSize = 0.06; }
  const r = renderer.getSize(new THREE.Vector2()); m.resolution.set(r.x, r.y); mats.push(m); return m;
}
function line3(group, pts, color, width, opts) {
  opts = opts || {};
  if (pts.length < 2) return;
  const flat = []; pts.forEach(p => flat.push(p[0], p[1], p[2]));
  const g = new LineGeometry(); g.setPositions(flat);
  const l = new Line2(g, lmat(color, width, opts.dashed, opts.opacity)); if (opts.dashed) l.computeLineDistances();
  group.add(l);
}
function buildFixed() {
  fixed.children.slice().forEach(o => { fixed.remove(o); o.traverse(x => { x.geometry && x.geometry.dispose(); x.material && x.material.dispose(); }); });
  scene.background = new THREE.Color(COL.scene);
  // the sheet t = sqrt(1 + r^2), r <= RMAX
  const nr = 40, nt = 96, pos = [], idx = [];
  for (let i = 0; i <= nr; i++) for (let j = 0; j <= nt; j++) {
    const r = RMAX * i / nr, a = 2 * Math.PI * j / nt; pos.push(r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 + r * r));
  }
  for (let i = 0; i < nr; i++) for (let j = 0; j < nt; j++) { const a = i * (nt + 1) + j, b = a + 1, c = a + nt + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(COL.accent).getHex(), transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, roughness: 0.8 });
  fixed.add(new THREE.Mesh(g, m));
  // the two disks: Poincaré at t = 0, Klein at t = 1
  [[0, COL.ink], [1, COL.ink]].forEach(([t, col]) => {
    const ring = []; for (let k = 0; k <= 128; k++) { const a = 2 * Math.PI * k / 128; ring.push([Math.cos(a), Math.sin(a), t]); }
    line3(fixed, ring, col, 1.4, { opacity: 0.7 });
    const disk = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(COL.ink).getHex(), transparent: true, opacity: COL.dark ? 0.08 : 0.05, side: THREE.DoubleSide, depthWrite: false }));
    disk.position.z = t; fixed.add(disk);
  });
  // axes x, y, t with arrows and names, and the point S = (0,0,-1)
  const axc = new THREE.Color(COL.muted).getHex();
  [["x", [1, 0, 0], 2.2, [0, 0, 0]], ["y", [0, 1, 0], 2.2, [0, 0, 0]], ["t", [0, 0, 1], TMAX + 1.3, [0, 0, -1.1]]].forEach(([n, d, len, o]) => {
    { const ah = new THREE.ArrowHelper(new THREE.Vector3(...d), new THREE.Vector3(...o), len, axc, 0.09, 0.035); [ah.line.material, ah.cone.material].forEach(mm => { mm.transparent = true; mm.opacity = 0.8; }); fixed.add(ah); }
    const tip = [o[0] + d[0] * (len + 0.18), o[1] + d[1] * (len + 0.18), o[2] + d[2] * (len + 0.18)];
    sprite(n, tip, COL.ink, fixed, 0.42, true);
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(COL.ink).getHex() }));
  s.position.set(0, 0, -1); fixed.add(s);
}
function sprite(text, p, color, group, size, boxed) {
  const cv = document.createElement("canvas"); cv.width = 64; cv.height = 64; const c = cv.getContext("2d");
  if (boxed) {
    c.beginPath(); c.roundRect ? c.roundRect(10, 10, 44, 44, 9) : c.rect(10, 10, 44, 44);
    c.fillStyle = COL.sheet; c.globalAlpha = 0.92; c.fill(); c.globalAlpha = 1; c.lineWidth = 2; c.strokeStyle = COL.rule; c.stroke();
  }
  c.font = boxed ? "italic 400 30px 'Literata', Georgia, serif" : "italic 600 40px Georgia, serif"; c.fillStyle = color; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, 32, 34);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, transparent: true }));
  sp.position.set(p[0], p[1], p[2]); sp.scale.set(size || 0.22, size || 0.22, 1);
  (group || over).add(sp);
}
function draw3D(fig) {
  over.children.slice().forEach(o => { over.remove(o); o.traverse(x => { x.geometry && x.geometry.dispose(); if (x.material) { if (x.material.map) x.material.map.dispose(); const i = mats.indexOf(x.material); if (i >= 0) mats.splice(i, 1); x.material.dispose(); } }); });
  const clip = pts => pts.filter(X => X[2] <= TMAX);
  fig.curves.forEach(cu => {
    const pts = cu.pts;
    // break the curve where it leaves the drawn part of the sheet
    let run = [];
    const flush = () => { if (run.length > 1) line3(over, run, cu.color, cu.width * 0.9, { dashed: cu.dash }); run = []; };
    pts.forEach(X => { if (X[2] <= TMAX) run.push(X); else flush(); }); flush();
    // its images in the two disks
    line3(over, pts.map(X => { const q = H.toDisk(X); return [q[0], q[1], 0]; }), cu.color, 1, { opacity: 0.75 });
    line3(over, pts.map(X => { const q = H.toKlein(X); return [q[0], q[1], 1]; }), cu.color, 1, { opacity: 0.75 });
  });
  fig.points.forEach(([n, X]) => {
    if (X[2] > TMAX + 1) return;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(COL.ink).getHex() }));
    b.position.set(X[0], X[1], X[2]); over.add(b);
    sprite(n, [X[0] + 0.12, X[1], X[2] + 0.14], COL.ink);
    const q = H.toDisk(X), k = H.toKlein(X);
    [[q[0], q[1], 0], [k[0], k[1], 1]].forEach(p => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(COL.ink).getHex() })); m.position.set(...p); over.add(m); });
    if (st.rays) {
      line3(over, [[0, 0, -1], [X[0], X[1], X[2]]], COL.warm, 1.2, { dashed: true });   // from S: through the Poincaré point
      line3(over, [[0, 0, 0], [X[0], X[1], X[2]]], COL.accent, 1.2, { dashed: true });  // from O: through the Klein point
    }
  });
}
function resize3D() {
  const w = hypEl.clientWidth, h = hypEl.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); mats.forEach(m => m.resolution.set(w, h));
}
new ResizeObserver(resize3D).observe(hypEl);
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });

/* ---------------- measurements ---------------- */
function eucAngle(v1, v2) { return Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2))))); }
/* angle at X between the drawn curves towards Y and Z, measured on the picture of a model */
function measuredAngle(model, X, Y, Z) {
  const to = MODEL[model].to, s1 = H.segment(X, Y, 400), s2 = H.segment(X, Z, 400);
  // second-order one-sided difference for the tangent of each drawn curve
  const tan = s => { const a = to(s[0]), b = to(s[1]), c = to(s[2]); return [-3 * a[0] + 4 * b[0] - c[0], -3 * a[1] + 4 * b[1] - c[1]]; };
  return eucAngle(tan(s1), tan(s2));
}
const eucLen = (pts, to) => { let L = 0; for (let i = 1; i < pts.length; i++) { const a = to(pts[i - 1]), b = to(pts[i]); L += Math.hypot(b[0] - a[0], b[1] - a[1]); } return L; };

function readout() {
  const p = st.pts, F = st.fig; let h = "";
  if (F === "segment" || F === "equidistant") {
    const dz = H.toDisk(p.P), wz = H.toDisk(p.Q), du = H.toUHP(p.P), wu = H.toUHP(p.Q), kp = H.toKlein(p.P), kq = H.toKlein(p.Q);
    const kl = H.distKlein(kp, kq), seg = H.segment(p.P, p.Q, 200);
    h += `<p class="says">PQ has length <b>${fmt(H.distL(p.P, p.Q), 4)}</b> in every model.</p>`;
    h += `<table class="tbl"><tr><th>model</th><th>P</th><th>Q</th><th>d(P,Q)</th><th>length drawn</th></tr>`;
    h += `<tr><td>Poincaré 𝔻</td><td>${pair(dz)}</td><td>${pair(wz)}</td><td>${fmt(H.distDisk(dz, wz), 4)}</td><td>${fmt(eucLen(seg, H.toDisk), 3)}</td></tr>`;
    h += `<tr><td>Klein</td><td>${pair(kp)}</td><td>${pair(kq)}</td><td>${fmt(kl.d, 4)}</td><td>${fmt(eucLen(seg, H.toKlein), 3)}</td></tr>`;
    h += `<tr><td>half-plane ℍ</td><td>${cplx(du, 2)}</td><td>${cplx(wu, 2)}</td><td>${fmt(H.distUHP(du, wu), 4)}</td><td>${fmt(eucLen(seg, H.toUHP), 3)}</td></tr>`;
    h += `<tr><td>hyperboloid ℒ</td><td colspan="2" style="text-align:left">t₁t₂ − x₁x₂ − y₁y₂ = ${fmt(p.P[2] * p.Q[2] - p.P[0] * p.Q[0] - p.P[1] * p.Q[1], 4)}</td><td>${fmt(H.distL(p.P, p.Q), 4)}</td><td></td></tr></table>`;
    h += `<p style="color:var(--muted);font-size:.8rem;margin:.5rem 0 0">“Length drawn” is the Euclidean length of the picture of PQ: it changes from model to model and shrinks near the boundary, while d(P,Q) stays the same.</p>`;
    h += `<div class="formula">${tex(String.raw`[A,P;Q,B]=\frac{AP\cdot QB}{AQ\cdot PB}=${fmt(kl.cr, 4)},\qquad d=\tfrac12\,\bigl|\ln[A,P;Q,B]\bigr|=${fmt(kl.d, 4)}`)}<span class="note">A and B are the ends of the chord PQ in the Klein disk: A = ${pair(kl.A)}, B = ${pair(kl.B)}.</span></div>`;
    if (F === "equidistant") h += `<p class="says" style="margin-top:.6rem">Every point of the orange curves is at distance h = ${fmt(st.h, 2)} from the line PQ, but the curves are not lines: in the Poincaré disk they are arcs through the ends of the line that meet the boundary at an angle different from 90°.</p>`;
  }
  if (F === "triangle") {
    const T = [[p.A, p.B, p.C, "α (at A)"], [p.B, p.C, p.A, "β (at B)"], [p.C, p.A, p.B, "γ (at C)"]];
    let sum = 0;
    h += `<table class="tbl"><tr><th>angle</th><th>true</th><th>on 𝔻</th><th>on Klein</th><th>on ℍ</th></tr>`;
    T.forEach(([X, Y, Z, n]) => {
      const a = H.angleAt(X, Y, Z); sum += a;
      h += `<tr><td>${n}</td><td><b>${fdeg(a)}</b></td><td>${fdeg(measuredAngle("disk", X, Y, Z))}</td><td>${fdeg(measuredAngle("klein", X, Y, Z))}</td><td>${fdeg(measuredAngle("uhp", X, Y, Z))}</td></tr>`;
    });
    h += `</table>`;
    h += `<dl class="rows" style="margin-top:.5rem"><dt>α + β + γ</dt><dd class="big">${fdeg(sum, 2)}</dd><dt>defect π − (α+β+γ)</dt><dd>${fmt(Math.PI - sum, 4)}</dd><dt>area = defect (K = −1)</dt><dd>${fmt(Math.PI - sum, 4)}</dd>`;
    h += `<dt>sides a, b, c</dt><dd>${fmt(H.distL(p.B, p.C), 3)}, ${fmt(H.distL(p.C, p.A), 3)}, ${fmt(H.distL(p.A, p.B), 3)}</dd></dl>`;
    h += `<p style="color:var(--muted);font-size:.8rem;margin:.5rem 0 0">“On 𝔻”, “on Klein”, “on ℍ”: the angle a protractor would measure on that picture. The Poincaré disk and the half-plane give the true angle; the Klein disk does not, except at its centre.</p>`;
  }
  if (F === "circle") {
    const r = H.distL(p.O, p.R);
    h += `<dl class="rows"><dt>radius r</dt><dd class="big">${fmt(r, 4)}</dd><dt>circumference 2π sinh r</dt><dd>${fmt(2 * Math.PI * Math.sinh(r), 4)}</dd><dt>flat circle 2πr</dt><dd>${fmt(2 * Math.PI * r, 4)}</dd>`;
    h += `<dt>area 2π(cosh r − 1)</dt><dd>${fmt(2 * Math.PI * (Math.cosh(r) - 1), 4)}</dd><dt>flat disc πr²</dt><dd>${fmt(Math.PI * r * r, 4)}</dd></dl>`;
    h += `<p class="says" style="margin-top:.6rem">The orange cross marks the Euclidean centre of each drawing. In the Poincaré disk and in the half-plane the circle is drawn as a Euclidean circle, but its centre O is closer to the boundary than the cross. In the Klein disk the circle is drawn as an ellipse.</p>`;
  }
  if (F === "horocycle") {
    h += `<p class="says">A horocycle is a circle with its centre ξ at infinity. All its radii (the dashed lines) are parallel, they meet at ξ, and each meets the horocycle at a right angle.</p>`;
    h += `<p style="color:var(--muted);font-size:.8rem;margin:.3rem 0 0">Drag ξ along the boundary. When ξ is the point 1 of the disk, it is ∞ in the half-plane, and the horocycle becomes a horizontal line. In the Poincaré disk it is a circle tangent to the boundary at ξ; in the Klein disk an ellipse tangent to the boundary.</p>`;
  }
  $("readout").innerHTML = h;
}
const tex = (s, d) => { try { return window.katex.renderToString(s, { throwOnError: false, displayMode: d !== false }); } catch (e) { return s; } };

/* ---------------- panel ---------------- */
function buildFigs() {
  $("figs").innerHTML = Object.entries(FIGS).map(([id, f]) => `<button type="button" class="chip" data-f="${id}">${f.name}</button>`).join("");
  $("figs").querySelectorAll("[data-f]").forEach(b => b.onclick = () => setFig(b.dataset.f));
}
function setFig(f) {
  st.fig = f;
  $("figs").querySelectorAll("[data-f]").forEach(b => b.setAttribute("aria-pressed", b.dataset.f === f));
  $("figParams").innerHTML = f === "equidistant" ? `<div class="slider"><label for="slH">distance h</label><input id="slH" type="range" min="0.05" max="2" step="0.01" value="${st.h}"><output>${fmt(st.h, 2)}</output></div>` : "";
  const sl = $("slH"); if (sl) sl.oninput = () => { st.h = +sl.value; sl.nextElementSibling.textContent = fmt(st.h, 2); redraw(); };
  const hints = {
    segment: "Drag P or Q in any picture. Near the boundary the drawing of PQ gets shorter, but its length does not.",
    triangle: "Drag the corners. The sides are arcs in the Poincaré disk and the half-plane, chords in the Klein disk.",
    circle: "Drag the centre O or the point R on the circle.",
    horocycle: "Drag P, or drag the ideal point ξ along the boundary.",
    equidistant: "Drag P or Q, and change the distance h in the panel."
  };
  $("hint").textContent = hints[f] + (st.move ? " Drag empty space to move the whole plane." : "");
  redraw(true);
}

/* ---------------- redraw ---------------- */
let raf = 0, wantFull = false;
function redraw(full) {
  wantFull = wantFull || full;
  if (raf) return;
  raf = requestAnimationFrame(() => {
    raf = 0;
    const fig = figure();
    if (!drag) views.forEach(v => {
      if (v.model !== "uhp") return;
      let span = 2.2;
      fig.points.forEach(([, X]) => { const w = H.toUHP(X); span = Math.max(span, 1.15 * Math.abs(w[0]), 1.15 * w[1] / 1.5); });
      span = Math.min(span, 60);
      if (Math.abs(span - (v.span || 2.2)) > 1e-6) { v.span = span; layout(v); }
    });
    views.forEach(v => draw2D(v, fig));
    draw3D(fig);
    readout();
    wantFull = false;
  });
}
function resizeAll() { views.forEach(layout); redraw(true); }
new ResizeObserver(resizeAll).observe($("views"));

/* ---------------- experiments ---------------- */
const EXPS = [
  { t: "The same segment, four drawings", d: "Drag Q towards the edge of the Poincaré disk: the drawing gets shorter, the length grows without limit.",
    go() { st.pts.P = D([-0.3, 0]); st.pts.Q = D([0.3, 0]); st.lines = true; $("optLines").checked = true; setFig("segment"); } },
  { t: "The Klein disk distorts angles", d: "A triangle near the edge: compare the true angles with those measured on the Klein disk.",
    go() { st.pts.A = D([0.45, -0.55]); st.pts.B = D([0.82, -0.12]); st.pts.C = D([0.3, 0.05]); setFig("triangle"); } },
  { t: "A triangle at the centre", d: "When a corner is at the centre of the disk, the Klein angle there is the true angle.",
    go() { st.pts.A = D([0, 0]); st.pts.B = D([0.6, 0]); st.pts.C = D([0.2, 0.55]); setFig("triangle"); } },
  { t: "Where is the centre?", d: "A circle near the boundary: its hyperbolic centre is far from the centre of its drawing.",
    go() { st.pts.O = D([0.55, 0.2]); st.pts.R = D([0.8, 0.2]); setFig("circle"); } },
  { t: "A circle with its centre at infinity", d: "Move ξ to the point 1 of the disk and the horocycle becomes a horizontal line in the half-plane.",
    go() { st.pts.P = D([0.2, -0.1]); st.xi = 0.05; setFig("horocycle"); } },
  { t: "Points at the same distance from a line", d: "Equidistant curves are not lines: they do not meet the boundary at right angles.",
    go() { st.pts.P = D([-0.4, -0.1]); st.pts.Q = D([0.4, -0.1]); st.h = 0.6; setFig("equidistant"); } },
  { t: "Every point is like every other", d: "Turn on “Move the plane” and drag an empty part of a picture: the figure moves, the numbers do not change.",
    go() { st.move = true; $("optMove").checked = true; setFig("triangle"); } }
];
function buildExps() {
  $("exps").innerHTML = EXPS.map((e, i) => `<li><button type="button" data-e="${i}"><b>${e.t}</b><span>${e.d}</span></button></li>`).join("");
  $("exps").querySelectorAll("button").forEach(b => b.onclick = () => { EXPS[+b.dataset.e].go(); $("views").scrollIntoView({ behavior: "smooth", block: "nearest" }); });
}

/* ---------------- start ---------------- */
$("optGrid").onchange = e => { st.grid = e.target.checked; redraw(); };
$("optRays").onchange = e => { st.rays = e.target.checked; redraw(); };
$("optLines").onchange = e => { st.lines = e.target.checked; redraw(); };
$("optMove").onchange = e => { st.move = e.target.checked; setFig(st.fig); };
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { readColours(); buildFixed(); redraw(true); });
readColours(); buildFixed(); buildFigs(); buildExps();
views.forEach(layout); resize3D();
setFig(st.fig);
if (window.renderMathInElement) window.renderMathInElement($("theory"), { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }] });
window.__lab2 = { st, EXPS, setFig, redraw };
new MutationObserver(() => { readColours(); buildFixed(); redraw(true); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
