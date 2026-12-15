/* Lab 1: curvature and surfaces. Drawing and interaction; the mathematics is in curv-math.js. */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Line2 } from "three/addons/lines/Line2.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineGeometry } from "three/addons/lines/LineGeometry.js";
import * as M from "./curv-math.js";

const $ = id => document.getElementById(id);
const TAU = 2 * Math.PI, DEG = 180 / Math.PI;
const fmt = (x, d = 3) => {
  if (x == null || !Number.isFinite(x)) return "–";
  const s = Math.abs(x) < 0.5 * Math.pow(10, -d) ? (0).toFixed(d) : x.toFixed(d);
  return s.replace(/^-/, "−");
};
const fdeg = (x, d = 1) => fmt(x * DEG, d) + "°";
const tex = (s, display) => { try { return window.katex.renderToString(s, { throwOnError: false, displayMode: !!display }); } catch (e) { return s; } };

/* ---------------- state ---------------- */
// points are stored in normalised coordinates (s,t) in [0,1]^2 of the parameter rectangle,
// so they survive a change of the surface's sliders
const DEFAULTS = {
  plane: { P: [0.55, 0.5], tri: [[0.35, 0.38], [0.65, 0.42], [0.5, 0.68]], rho: 1.2 },
  sphere: { P: [0.05, 0.62], tri: [[0.02, 0.62], [0.2, 0.68], [0.1, 0.84]], rho: 1 },
  cylinder: { P: [0.1, 0.5], tri: [[0, 0.3], [0.32, 0.5], [0.08, 0.8]], rho: 1 },
  pseudosphere: { P: [0.06, 0.3], tri: [[0, 0.25], [0.25, 0.25], [0.12, 0.55]], rho: 0.8 },
  dini: { P: [0.318, 0.557], tri: [[0.2387, 0.4143], [0.3024, 0.4857], [0.2706, 0.7714]], rho: 0.2 },
  minding: { P: [0.05, 0.5], tri: [[0, 0.38], [0.22, 0.5], [0.07, 0.66]], rho: 0.6 },
  torus: { P: [0.05, 0.02], tri: [[0, 0], [0.16, 0.11], [0.06, 0.34]], rho: 0.8 },
  saddle: { P: [0.6, 0.55], tri: [[0.3, 0.3], [0.72, 0.38], [0.5, 0.72]], rho: 0.8 },
  hill: { P: [0.58, 0.56], tri: [[0.35, 0.385], [0.65, 0.385], [0.5, 0.67]], rho: 0.7 },
  ripple: { P: [0.62, 0.55], tri: [[0.42, 0.42], [0.6, 0.45], [0.5, 0.6]], rho: 0.4 }
};
const st = {
  surf: "pseudosphere", values: {}, color: "K", tool: "triangle",
  P: null, tri: [null, null, null], next: 0, rho: 0.8,
  grid: true, axes: true
};

let S = null;              // the current surface (from curv-math)
let triRes = null, intRes = null, circRes = null, transRes = null;

/* ---------------- colours from the page's CSS ---------------- */
let COL = {};
function readColours() {
  const cs = getComputedStyle(document.documentElement);
  const g = n => cs.getPropertyValue(n).trim();
  COL = {
    scene: g("--scene"), ink: g("--ink"), muted: g("--muted"), accent: g("--accent"), sheet: g("--sheet"),
    warm: g("--warm"), surf0: g("--surf0"), rule: g("--rule"),
    dark: (window.neTheme ? window.neTheme.isDark() : matchMedia("(prefers-color-scheme: dark)").matches)
  };
}
readColours();

/* ---------------- three.js scene ---------------- */
const view = $("view");
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
view.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 200);
camera.up.set(0, 0, 1);
camera.position.set(6, -7, 4.5);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.12;
function dolly(f) {
  const off = camera.position.clone().sub(controls.target);
  off.setLength(THREE.MathUtils.clamp(off.length() * f, 0.08 * SIZE, 12 * SIZE));
  camera.position.copy(controls.target).add(off);
}
// our own wheel zoom, proportional to the scroll amount; runs before OrbitControls (capture) and stops it
document.getElementById("view").addEventListener("wheel", e => {
  e.preventDefault(); e.stopPropagation();
  const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
  dolly(Math.exp(dy * (e.ctrlKey ? 0.008 : 0.002)));
}, { passive: false, capture: true });
let gScale = 1;
document.getElementById("view").addEventListener("gesturestart", e => { e.preventDefault(); gScale = 1; });
document.getElementById("view").addEventListener("gesturechange", e => { e.preventDefault(); dolly(gScale / e.scale); gScale = e.scale; });
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f96, 1.1));
const sun = new THREE.DirectionalLight(0xffffff, 1.4);
camera.add(sun); sun.position.set(2, 3, 1); scene.add(camera);

const world = new THREE.Group(); scene.add(world);        // surface coordinates live here
let surfMesh = null, gridLines = null, axes = null;
const overlay = new THREE.Group(); world.add(overlay);     // geodesics, markers, arrows
let SIZE = 3;                                              // size of the current surface
const lineMats = [];

function lineMat(color, width, dashed, opacity) {
  const m = new LineMaterial({ color: new THREE.Color(color).getHex(), linewidth: width, dashed: !!dashed, transparent: opacity != null, opacity: opacity == null ? 1 : opacity });
  if (dashed) { m.dashSize = 0.06 * SIZE; m.gapSize = 0.04 * SIZE; m.dashScale = 1; }
  const r = renderer.getSize(new THREE.Vector2()); m.resolution.set(r.x, r.y);
  lineMats.push(m); return m;
}
function polyline(pts, color, width, opts) {
  opts = opts || {};
  const flat = []; pts.forEach(p => flat.push(p[0], p[1], p[2]));
  if (opts.closed && pts.length) flat.push(pts[0][0], pts[0][1], pts[0][2]);
  const g = new LineGeometry(); g.setPositions(flat);
  const l = new Line2(g, lineMat(color, width, opts.dashed, opts.opacity));
  if (opts.dashed) l.computeLineDistances();
  l.renderOrder = opts.top ? 3 : 1;
  if (opts.top) { l.material.depthTest = false; }
  overlay.add(l); return l;
}
/* markers keep the same size on screen (radius in pixels), however far the camera is */
const unitBall = new THREE.SphereGeometry(1, 20, 14);
function dot3(p, color) {
  const m = new THREE.Mesh(unitBall, new THREE.MeshBasicMaterial({ color }));
  m.userData.px = 5.5; m.userData.shared = true;
  m.position.set(p[0], p[1], p[2]); overlay.add(m); sizeDot(m); return m;
}
const _w = new THREE.Vector3();
function sizeDot(m) {
  m.getWorldPosition(_w);
  const d = camera.position.distanceTo(_w), h = view.clientHeight || 600;
  m.scale.setScalar(d * 2 * Math.tan(camera.fov * Math.PI / 360) / h * m.userData.px);
}
function arrow(p, d, len, color, opts) {
  const hl = Math.min(0.2 * len, 0.04 * SIZE);
  const a = new THREE.ArrowHelper(new THREE.Vector3(...M.unit(d)), new THREE.Vector3(...p), len, new THREE.Color(color).getHex(), hl, 0.42 * hl);
  if (opts && opts.opacity != null) { [a.line.material, a.cone.material].forEach(m => { m.transparent = true; m.opacity = opts.opacity; }); }
  overlay.add(a); return a;
}
function clearOverlay() {
  overlay.children.slice().forEach(o => {
    overlay.remove(o);
    o.traverse(x => { if (x.geometry && !(x.userData && x.userData.shared)) x.geometry.dispose(); if (x.material) { const i = lineMats.indexOf(x.material); if (i >= 0) lineMats.splice(i, 1); x.material.dispose(); } });
  });
  labelsEl.innerHTML = ""; labels.length = 0;
}

/* a letter drawn in 3D (for the axes) */
function textSprite(text, p, color, size) {
  // a small rounded box with a thin border and an italic letter
  const cv = document.createElement("canvas"); cv.width = 96; cv.height = 96; const c = cv.getContext("2d");
  const r = 14, x0 = 16, y0 = 16, w = 64;
  c.beginPath(); c.moveTo(x0 + r, y0); c.arcTo(x0 + w, y0, x0 + w, y0 + w, r); c.arcTo(x0 + w, y0 + w, x0, y0 + w, r); c.arcTo(x0, y0 + w, x0, y0, r); c.arcTo(x0, y0, x0 + w, y0, r); c.closePath();
  c.fillStyle = COL.sheet || "#fff"; c.globalAlpha = 0.92; c.fill(); c.globalAlpha = 1; c.lineWidth = 2.5; c.strokeStyle = COL.rule; c.stroke();
  c.font = "italic 400 44px 'Literata', Georgia, 'Times New Roman', serif"; c.fillStyle = color; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, 48, 50);
  // fixed size on screen, whatever the zoom
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, transparent: true, sizeAttenuation: false }));
  sp.position.set(p[0], p[1], p[2]); sp.scale.set(0.042, 0.042, 1); sp.renderOrder = 5; return sp;
}

/* HTML labels that follow 3D points */
const labelsEl = $("labels"), labels = [];
function label(text, p) { const d = document.createElement("div"); d.className = "lbl"; d.textContent = text; labelsEl.appendChild(d); labels.push({ d, p }); }
function placeLabels() {
  const w = view.clientWidth, h = view.clientHeight, v = new THREE.Vector3();
  labels.forEach(L => {
    v.set(L.p[0], L.p[1], L.p[2]); world.localToWorld(v); v.project(camera);
    L.d.style.left = ((v.x + 1) / 2 * w) + "px"; L.d.style.top = ((1 - v.y) / 2 * h) + "px";
    L.d.style.display = v.z < 1 ? "" : "none";
  });
}

/* ---------------- colour map ---------------- */
const lerp = (a, b, t) => a + (b - a) * t;
function mix(c1, c2, t) { return [lerp(c1.r, c2.r, t), lerp(c1.g, c2.g, t), lerp(c1.b, c2.b, t)]; }
function cmap(x, range) {
  const zero = new THREE.Color(COL.surf0), neg = new THREE.Color(COL.accent), pos = new THREE.Color(COL.warm);
  if (st.color === "none" || !(range > 0)) return [zero.r, zero.g, zero.b];
  let t = Math.max(-1, Math.min(1, x / range));
  const s = Math.pow(Math.abs(t), 0.75);
  return t < 0 ? mix(zero, neg, s) : mix(zero, pos, s);
}
let cRange = 1, surfVals = null, surfGrid = null, cutLines = null;
/* height of each vertex above the tangent plane at P: (X - P).n */
function tangentValues(pos, vals) {
  if (!st.P) { vals.fill(0); return; }
  const P = pt(st.P), n = M.local(S, P.u, P.v).n;
  for (let k = 0; k < vals.length; k++) vals[k] = (pos[3 * k] - P.p[0]) * n[0] + (pos[3 * k + 1] - P.p[1]) * n[1] + (pos[3 * k + 2] - P.p[2]) * n[2];
}
/* recolour for a new P without rebuilding the mesh, and draw the curve where the plane cuts the surface */
function recolourTangent() {
  if (!surfMesh || st.color !== "T") { if (cutLines) cutLines.visible = false; return; }
  const geo = surfMesh.geometry, pos = geo.attributes.position.array, col = geo.attributes.color.array, vals = surfVals;
  tangentValues(pos, vals);
  const abs = Array.from(vals, Math.abs).sort((a, b) => a - b);
  cRange = Math.max(abs[Math.floor(0.9 * (abs.length - 1))] || 0, 1e-3);
  for (let k = 0; k < vals.length; k++) col.set(cmap(vals[k], cRange), 3 * k);
  geo.attributes.color.needsUpdate = true;
  // marching squares on the parameter grid: segments where (X - P).n changes sign
  const [nu, nv] = surfGrid, seg = [];
  const at = (a, b) => { const t = vals[a] / (vals[a] - vals[b]); return [pos[3 * a] + t * (pos[3 * b] - pos[3 * a]), pos[3 * a + 1] + t * (pos[3 * b + 1] - pos[3 * a + 1]), pos[3 * a + 2] + t * (pos[3 * b + 2] - pos[3 * a + 2])]; };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 2, c = a + nu + 1;
    const pts = [];
    [[a, b], [b, d], [d, c], [c, a]].forEach(([x, y]) => { if ((vals[x] > 0) !== (vals[y] > 0)) pts.push(at(x, y)); });
    if (pts.length >= 2) seg.push(...pts[0], ...pts[1]);
    if (pts.length === 4) seg.push(...pts[2], ...pts[3]);
  }
  if (cutLines) { world.remove(cutLines); cutLines.geometry.dispose(); cutLines.material.dispose(); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(seg, 3));
  cutLines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: new THREE.Color(COL.ink).getHex() }));
  world.add(cutLines);
  updateLegend();
}

/* ---------------- building the surface mesh ---------------- */
function gridSize() {
  if (S.kind === "graph") return [120, 120];
  if (S.id === "dini") return [260, 70];
  if (S.id === "torus") return [150, 70];
  return [150, 90];
}
function buildSurface() {
  if (surfMesh) { world.remove(surfMesh); surfMesh.geometry.dispose(); surfMesh.material.dispose(); }
  if (gridLines) { world.remove(gridLines); gridLines.geometry.dispose(); gridLines.material.dispose(); }
  const [nu, nv] = gridSize(), N = (nu + 1) * (nv + 1);
  const pos = new Float32Array(3 * N), nor = new Float32Array(3 * N), col = new Float32Array(3 * N), uv = new Float32Array(2 * N);
  const vals = new Float64Array(N);
  let box = new THREE.Box3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const k = j * (nu + 1) + i, s = i / nu, t = j / nv;
    const u = S.uMin + s * (S.uMax - S.uMin), v = S.vMin + t * (S.vMax - S.vMin);
    const g = M.local(S, u, v);
    pos.set(g.p, 3 * k); nor.set(g.n, 3 * k); uv[2 * k] = s; uv[2 * k + 1] = t;
    vals[k] = st.color === "H" ? g.H : g.K;
    if (st.color === "T") vals[k] = 0;
    box.expandByPoint(new THREE.Vector3(...g.p));
  }
  surfVals = vals; surfGrid = [nu, nv];
  if (st.color === "T") tangentValues(pos, vals);
  // colour range: the constant value if K is constant, else a high percentile of |value|
  const abs = Array.from(vals, Math.abs).filter(Number.isFinite).sort((a, b) => a - b);
  const p95 = abs[Math.floor(0.95 * (abs.length - 1))] || 0, mx = abs[abs.length - 1] || 0;
  cRange = (mx - abs[0] < 1e-6 * Math.max(1, mx)) ? Math.max(mx * 1.25, 0.1) : Math.max(p95, 1e-3);
  if (st.color === "K" && S.K0 != null) cRange = Math.max(Math.abs(S.K0) * 1.25, 0.25);
  for (let k = 0; k < N; k++) col.set(cmap(vals[k], cRange), 3 * k);
  const idx = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, b, d, a, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.78, metalness: 0, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });
  surfMesh = new THREE.Mesh(geo, mat); world.add(surfMesh);

  // coordinate lines
  const lp = [], every = [Math.max(1, Math.round(nu / 24)), Math.max(1, Math.round(nv / 12))];
  for (let i = 0; i <= nu; i += every[0]) for (let j = 0; j < nv; j++) {
    const a = j * (nu + 1) + i, b = a + nu + 1; lp.push(...pos.slice(3 * a, 3 * a + 3), ...pos.slice(3 * b, 3 * b + 3));
  }
  for (let j = 0; j <= nv; j += every[1]) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1; lp.push(...pos.slice(3 * a, 3 * a + 3), ...pos.slice(3 * b, 3 * b + 3));
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(lp, 3));
  gridLines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: new THREE.Color(COL.ink).getHex(), transparent: true, opacity: COL.dark ? 0.22 : 0.2 }));
  gridLines.visible = st.grid; world.add(gridLines);

  // centre the surface and fit the camera
  const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  world.position.copy(c).multiplyScalar(-1);
  SIZE = Math.max(sz.x, sz.y, sz.z);
  if (axes) { world.remove(axes); axes.traverse(x => { x.geometry && x.geometry.dispose(); if (x.material) { x.material.map && x.material.map.dispose(); x.material.dispose(); } }); }
  axes = new THREE.Group(); axes.visible = st.axes; world.add(axes);
  const AL = 0.62 * SIZE, axCol = new THREE.Color(COL.muted).getHex();
  [["x", [1, 0, 0]], ["y", [0, 1, 0]], ["z", [0, 0, 1]]].forEach(([n, d]) => {
    const a = new THREE.ArrowHelper(new THREE.Vector3(...d), new THREE.Vector3(0, 0, 0), AL, axCol, 0.03 * SIZE, 0.012 * SIZE);
    [a.line.material, a.cone.material].forEach(m => { m.transparent = true; m.opacity = 0.8; });
    axes.add(a);
    axes.add(textSprite(n, [d[0] * AL * 1.12, d[1] * AL * 1.12, d[2] * AL * 1.12], COL.ink, 0.06 * SIZE));
  });
  updateLegend();
}

function fitCamera(kind) {
  const d = 2.1 * SIZE + 1;
  let dir;
  if (kind === "top") dir = [0, -0.001, 1];
  else if (kind === "side") dir = [0, -1, 0.08];
  else if (kind === "high") dir = [0.8, 0.6, 0.95];
  else dir = S.kind === "graph" ? [0.55, -0.8, 0.55] : [0.95, 0.55, 0.42];
  const target = new THREE.Vector3(0, 0, 0);
  if (kind === "focus" && st.P) {
    const P = pt(st.P); const v = new THREE.Vector3(...P.p); world.localToWorld(v); target.copy(v);
    const n = M.local(S, P.u, P.v).n;
    dir = [n[0] + 0.3, n[1] - 0.3, n[2] + 0.3];
    controls.target.copy(target);
    const L = Math.hypot(...dir);
    camera.position.set(target.x + dir[0] / L * SIZE * 0.9, target.y + dir[1] / L * SIZE * 0.9, target.z + dir[2] / L * SIZE * 0.9);
    controls.update(); return;
  }
  const L = Math.hypot(...dir);
  controls.target.copy(target);
  camera.position.set(dir[0] / L * d, dir[1] / L * d, dir[2] / L * d);
  controls.update();
}

/* ---------------- points ---------------- */
function pt(n) {         // normalised (s,t) -> point record
  const u = S.uMin + n[0] * (S.uMax - S.uMin), v = S.vMin + n[1] * (S.vMax - S.vMin);
  return M.pointAt(S, u, v);
}
function norm2(u, v) { return [(u - S.uMin) / (S.uMax - S.uMin), (v - S.vMin) / (S.vMax - S.vMin)]; }

/* ray from the mouse -> point on the surface (normalised coordinates) */
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
function pick(ev, objs) {
  const r = renderer.domElement.getBoundingClientRect();
  mouse.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  return ray.intersectObjects(objs, false)[0] || null;
}
function hitToPoint(hit) {
  let s = hit.uv.x, t = hit.uv.y;
  let u = S.uMin + s * (S.uMax - S.uMin), v = S.vMin + t * (S.vMax - S.vMin);
  const X = world.worldToLocal(hit.point.clone()), x = [X.x, X.y, X.z];
  if (!S.sphereR) for (let it = 0; it < 4; it++) {        // a few Gauss–Newton steps onto the exact surface
    const J = S.jet(u, v), r = M.sub(J.p, x);
    const E = M.dot(J.pu, J.pu), F = M.dot(J.pu, J.pv), G = M.dot(J.pv, J.pv), det = E * G - F * F;
    if (!(det > 1e-12)) break;
    const a = M.dot(J.pu, r), b = M.dot(J.pv, r);
    u -= (G * a - F * b) / det; v -= (E * b - F * a) / det;
    v = Math.min(S.vMax, Math.max(S.vMin, v)); if (!S.uPer) u = Math.min(S.uMax, Math.max(S.uMin, u));
  } else {
    const q = M.sphereUV(S)(M.scl(M.unit(x), S.sphereR)); u = q[0]; v = q[1];
  }
  return norm2(u, v);
}

/* ---------------- computing and drawing ---------------- */
let dragging = null, fullTimer = 0;
function compute(full) {
  clearOverlay(); setWarn("");
  recolourTangent();
  triRes = null; intRes = null; circRes = null;
  if (st.tool === "inspect" && st.P) drawPoint();
  if (st.tool === "triangle") drawTriangle(full);
  if (st.tool === "circle" && st.P) drawCircle();
  updateReadout();
  updateHint();
  syncPBox();
}

function drawPoint() {
  const P = pt(st.P), g = M.local(S, P.u, P.v), L = 0.2 * SIZE;
  dot3(P.p, COL.ink).userData.handle = "P";
  label("P", P.p);
  arrow(P.p, g.n, L, COL.ink);
  // tangent plane at P, a square along the principal directions, with a grid
  const hw = 0.2 * SIZE, c = (x, y) => M.add(P.p, M.add(M.scl(g.d1, x), M.scl(g.d2, y)));
  const corners = [c(-hw, -hw), c(hw, -hw), c(hw, hw), c(-hw, hw)];
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.Float32BufferAttribute([...corners[0], ...corners[1], ...corners[2], ...corners[0], ...corners[2], ...corners[3]], 3));
  overlay.add(new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: new THREE.Color(COL.accent).getHex(), transparent: true, opacity: COL.dark ? 0.26 : 0.2, side: THREE.DoubleSide, depthWrite: false })));
  const gl = [];
  for (let i = -5; i <= 5; i++) { const t = hw * i / 5; gl.push(...c(t, -hw), ...c(t, hw), ...c(-hw, t), ...c(hw, t)); }
  const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(gl, 3));
  overlay.add(new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: new THREE.Color(COL.accent).getHex(), transparent: true, opacity: 0.45 })));
  polyline([...corners, corners[0]], COL.accent, 1.8);
  // Dupin indicatrix: k1 x^2 + k2 y^2 = +-eps in the tangent plane (normal curvature kn = k1 cos^2 + k2 sin^2)
  const km = Math.max(Math.abs(g.k1), Math.abs(g.k2));
  if (km > 1e-6) {
    const r0 = 0.08 * SIZE, eps = r0 * r0 * km, lift = M.scl(g.n, 0.004 * SIZE);
    [1, -1].forEach(sg => {
      let run = [];
      const flush = () => { if (run.length > 1) polyline(run, sg > 0 ? COL.warm : COL.accent, 2, { top: true }); run = []; };
      for (let i = 0; i <= 360; i++) {
        const f = 2 * Math.PI * i / 360, kn = g.k1 * Math.cos(f) ** 2 + g.k2 * Math.sin(f) ** 2;
        if (sg * kn <= 1e-9) { flush(); continue; }
        const r = Math.sqrt(eps / Math.abs(kn));
        if (r > hw) { flush(); continue; }
        run.push(M.add(c(r * Math.cos(f), r * Math.sin(f)), lift));
      }
      flush();
    });
  }
  {
    const a = 0.17 * SIZE;
    polyline([M.add(P.p, M.scl(g.d1, -a)), M.add(P.p, M.scl(g.d1, a))], COL.accent, 2.4);
    polyline([M.add(P.p, M.scl(g.d2, -a)), M.add(P.p, M.scl(g.d2, a))], COL.warm, 2.4, { dashed: true });
  }
}

function drawTriangle(full) {
  const n = st.tri.filter(Boolean).length, colsV = [COL.ink, COL.ink, COL.ink];
  st.tri.forEach((q, i) => { if (!q) return; const P = pt(q); const m = dot3(P.p, colsV[i]); m.userData.handle = i; label("ABC"[i], P.p); });
  if (n < 3) return;
  const [A, B, C] = st.tri.map(pt);
  triRes = M.triangle(S, A, B, C);
  triRes.edges.forEach(e => polyline(e.pts3, COL.accent, 3.2));
  if (!triRes.ok) {
    setWarn(triRes.why === "leaves" ? "One side would leave the surface (over the rim or the edge), so this triangle cannot be drawn here. Move the corners." :
      triRes.why === "antipodal" ? "Two corners are opposite each other: there are infinitely many shortest paths between them." :
      "No geodesic was found between two of the corners. Move them closer together.");
    return;
  }
  // angle arcs at the corners
  const corners = [[A, triRes.edges[0].tStart, M.scl(triRes.edges[2].tEnd, -1)], [B, triRes.edges[1].tStart, M.scl(triRes.edges[0].tEnd, -1)], [C, triRes.edges[2].tStart, M.scl(triRes.edges[1].tEnd, -1)]];
  // each arc point is the end of a short geodesic from the corner, so the arc lies on the surface
  const rr = Math.min(0.07 * SIZE, 0.22 * Math.min(...triRes.sides));
  corners.forEach(([P, a, b]) => {
    a = M.unit(a); const bb = M.unit(M.sub(b, M.scl(a, M.dot(a, b)))), ang = Math.acos(Math.max(-1, Math.min(1, M.dot(a, M.unit(b)))));
    const arc = [];
    for (let i = 0; i <= 18; i++) {
      const t = ang * i / 18, g = M.geodesicFrom(S, P, M.add(M.scl(a, Math.cos(t)), M.scl(bb, Math.sin(t))), rr, 8);
      if (!g.stop) arc.push(g.pts3[g.pts3.length - 1]);
    }
    if (arc.length > 1) polyline(arc, COL.warm, 1.8);
  });
  if (full) {
    intRes = M.integrate(S, A, B, C, triRes);
    if (!intRes.ok && intRes.why === "wraps") setWarn("This triangle goes round the surface, so it does not enclose a disc: Gauss–Bonnet in this form does not apply.");
  }
  if (transRes && transRes.shown) drawTransport();
}

let transT = 1, transTimer = 0;
function drawTransport() {
  if (!triRes || !triRes.ok) return;
  if (!transRes || !transRes.res) transRes = { res: M.transport(S, triRes, 1.1), shown: true };
  const sm = transRes.res.samples, n = sm.length;
  if (!n) return;
  const i = Math.max(0, Math.min(n - 1, Math.round(transT * (n - 1))));
  const L = 0.22 * SIZE;
  arrow(sm[0].p, sm[0].V, L, COL.ink, { opacity: 0.35 });
  arrow(sm[i].p, sm[i].V, L, COL.warm);
  // trail of the vector every few steps
  const step = Math.max(1, Math.floor(n / 40));
  for (let k = step; k < i; k += step) arrow(sm[k].p, sm[k].V, L * 0.55, COL.warm, { opacity: 0.35 });
}

function drawCircle() {
  const P = pt(st.P);
  dot3(P.p, COL.ink).userData.handle = "P";
  label("P", P.p);
  const rays = 180;
  circRes = M.geodesicCircle(S, P, st.rho, rays);
  circRes.rays.forEach((g, j) => { if (j % 15 === 0) polyline(g.pts3, COL.ink, 2, { opacity: 0.55 }); });
  if (!circRes.broken) polyline(circRes.rays.map(g => g.pts3[g.pts3.length - 1]), COL.warm, 3.4, { closed: true });
  else setWarn("Some geodesics from P reach the edge of the surface before length ρ: make ρ smaller or move P.");
}

/* ---------------- readouts ---------------- */
function setWarn(t) { const w = $("warn"); w.textContent = t; w.hidden = !t; }
function bendWords(K, k1, k2) {
  if (Math.abs(K) < 1e-6) return Math.abs(k1) + Math.abs(k2) < 1e-6 ? "flat: it does not bend at all" : "bent in one direction only, like a cylinder";
  return K > 0 ? "curved the same way in every direction, like a ball" : "curved up in one direction and down in the other, like a saddle";
}

function updateReadout() {
  const R = $("readout");
  if (st.tool === "inspect") {
    if (!st.P) { R.innerHTML = '<p class="says">Click the surface to choose a point P.</p>'; return; }
    const P = pt(st.P), g = M.local(S, P.u, P.v);
    let h = `<p class="says">At P the surface is ${bendWords(g.K, g.k1, g.k2)}.</p>`;
    h += `<dl class="rows"><dt>Gaussian curvature K</dt><dd class="big">${fmt(g.K, 4)}</dd>`;
    h += `<dt>mean curvature H</dt><dd>${fmt(g.H, 4)}</dd>`;
    h += `<dt>principal curvatures k₁, k₂</dt><dd>${fmt(g.k1, 3)}, ${fmt(g.k2, 3)}</dd>`;
    h += `<dt>check k₁·k₂</dt><dd>${fmt(g.k1 * g.k2, 4)}</dd>`;
    h += `<dt>normal n</dt><dd>(${fmt(g.n[0], 2)}, ${fmt(g.n[1], 2)}, ${fmt(g.n[2], 2)})</dd>`;
    if (S.K0 != null) h += `<dt>K of the surface</dt><dd>${fmt(S.K0, 4)} everywhere</dd>`;
    h += `</dl>`;
    const dupin = Math.abs(g.K) < 1e-6 * Math.max(1, g.k1 * g.k1 + g.k2 * g.k2) ? (Math.abs(g.k1) + Math.abs(g.k2) < 1e-6 ? "none: the surface is flat to second order at P" : "two parallel lines (K = 0)") : g.K > 0 ? "an ellipse (K > 0)" : "two hyperbolas with common asymptotes (K < 0)";
    h += `<p style="color:var(--muted);font-size:.8rem;margin:.5rem 0 0">Blue square: the tangent plane at P, with its grid along the principal directions (k₁ solid, k₂ dashed). Arrow: the normal. The sign of H depends on which side the normal points to; K does not.</p>`;
    h += `<p style="margin:.5rem 0 0"><b>Dupin indicatrix</b>: ${dupin}. It is the conic k₁x² + k₂y² = ±ε in the tangent plane: the shape of the cut by a plane parallel to the tangent plane and very close to it (orange above, blue below).</p>`;
    h += `<p style="color:var(--muted);font-size:.8rem;margin:.3rem 0 0">Colour by “Above / below the tangent plane” to see the whole surface against the plane at P; the black curve is where the plane cuts the surface. Near P it is a single point when K > 0 and two crossing curves when K < 0.</p>`;
    h += `<div class="formula">${tex(String.raw`\mathrm{I}=\begin{pmatrix}E&F\\F&G\end{pmatrix}=\begin{pmatrix}${fmt(g.E)}&${fmt(g.F)}\\${fmt(g.F)}&${fmt(g.G)}\end{pmatrix},\quad \mathrm{II}=\begin{pmatrix}L&M\\M&N\end{pmatrix}=\begin{pmatrix}${fmt(g.L)}&${fmt(g.M)}\\${fmt(g.M)}&${fmt(g.N)}\end{pmatrix}`, true)}
      ${tex(String.raw`K=\frac{LN-M^2}{EG-F^2}=\frac{${fmt(g.L * g.N - g.M * g.M, 4)}}{${fmt(g.det, 4)}}=${fmt(g.K, 4)}`, true)}
      <span class="note">k₁ and k₂ are the eigenvalues of the shape operator I⁻¹·II.</span></div>`;
    R.innerHTML = h;
    setLegendMark(st.color === "H" ? g.H : st.color === "T" ? 0 : g.K);
    return;
  }
  setLegendMark(null);
  if (st.tool === "triangle") {
    const n = st.tri.filter(Boolean).length;
    if (n < 3) { R.innerHTML = `<p class="says">Click the surface to place corner ${"ABC"[st.next]}.</p>`; return; }
    if (!triRes || !triRes.ok) { R.innerHTML = '<p class="says">Move the corners to get a triangle.</p>' + clearBtn(); bindBtns(); return; }
    const [a, b, c] = triRes.angles, sum = a + b + c, ex = sum - Math.PI;
    const word = Math.abs(ex) * DEG < 0.05 ? "exactly 180°, as on a sheet of paper" : ex > 0 ? `more than 180°` : `less than 180°`;
    let h = `<p class="says">The angles add up to <b>${fdeg(sum, 2)}</b>: ${word}.</p>`;
    h += `<dl class="rows"><dt>α (at A)</dt><dd>${fdeg(a, 2)}</dd><dt>β (at B)</dt><dd>${fdeg(b, 2)}</dd><dt>γ (at C)</dt><dd>${fdeg(c, 2)}</dd>`;
    h += `<dt>α + β + γ</dt><dd class="big">${fdeg(sum, 2)}</dd>`;
    h += `<dt>${ex >= 0 ? "excess" : "defect"} ${ex >= 0 ? "α+β+γ−180°" : "180°−(α+β+γ)"}</dt><dd>${fdeg(Math.abs(ex), 3)}</dd>`;
    if (intRes && intRes.ok) {
      h += `<dt>∬ K dA over the triangle</dt><dd>${fdeg(intRes.intK, 3)}</dd>`;
      h += `<dt>area</dt><dd>${fmt(intRes.area, 4)}</dd>`;
    } else if (!intRes) h += `<dt>∬ K dA</dt><dd>…</dd>`;
    h += `<dt>sides AB, BC, CA</dt><dd>${triRes.sides.map(x => fmt(x, 3)).join(", ")}</dd></dl>`;
    if (intRes && intRes.ok) {
      const diff = Math.abs(ex - intRes.intK) * DEG;
      h += `<p style="margin:.5rem 0 0">Gauss–Bonnet: α+β+γ−180° = ∬K dA <span class="ok">${diff < 0.05 ? "✓" : ""}</span> <span style="color:var(--muted)">(difference ${fmt(diff, 3)}°, from the numerical integration)</span></p>`;
      let f = String.raw`\alpha+\beta+\gamma-\pi=\iint_T K\,dA:\quad ${fmt(ex, 4)}\approx${fmt(intRes.intK, 4)}`;
      h += `<div class="formula">${tex(f, true)}`;
      if (S.K0 != null && Math.abs(S.K0) > 1e-9) {
        h += tex(String.raw`K\cdot\text{area}=${fmt(S.K0, 4)}\times${fmt(intRes.area, 4)}=${fmt(S.K0 * intRes.area, 4)}`, true);
        if (S.K0 < 0) h += `<span class="note">With K = −1/k², the area is k² times the defect: the area formula of the Lobachevsky plane.</span>`;
      }
      h += `</div>`;
    }
    h += `<div class="btns"><button class="btn primary" type="button" id="btnTrans">Carry a vector around</button>${clearBtn(true)}</div>`;
    h += `<div id="transBox"></div>`;
    R.innerHTML = h; bindBtns(); updateTransBox();
    return;
  }
  if (st.tool === "circle") {
    if (!st.P) { R.innerHTML = '<p class="says">Click the surface to choose the centre P.</p>'; return; }
    const sl = sliderHTML({ id: "rho", label: "radius ρ", min: 0.05, max: Math.max(0.5, +(1.4 * SIZE / 2).toFixed(1)), step: 0.01, value: st.rho });
    let h = `<div class="sliders" style="margin-top:0">${sl}</div>`;
    if (circRes && !circRes.broken) {
      const C = circRes.circumference, flat = TAU * st.rho, r = C / flat;
      const word = Math.abs(r - 1) < 5e-4 ? "the same as on a plane" : r < 1 ? `${fmt((1 - r) * 100, 1)}% shorter than on a plane` : `${fmt((r - 1) * 100, 1)}% longer than on a plane`;
      h += `<p class="says" style="margin-top:.6rem">The circle is ${word}.</p>`;
      h += `<dl class="rows"><dt>circumference C</dt><dd class="big">${fmt(C, 4)}</dd><dt>flat circle 2πρ</dt><dd>${fmt(flat, 4)}</dd><dt>C / 2πρ</dt><dd>${fmt(r, 4)}</dd>`;
      if (S.K0 != null) h += `<dt>formula for K = ${fmt(S.K0, 3)}</dt><dd>${fmt(M.circleTheory(S.K0, st.rho), 4)}</dd>`;
      const P = pt(st.P), Kp = M.local(S, P.u, P.v).K, est = 3 / Math.PI * (flat - C) / Math.pow(st.rho, 3);
      h += `<dt>K estimated from C</dt><dd>${fmt(est, 3)}</dd><dt>K at P</dt><dd>${fmt(Kp, 3)}</dd></dl>`;
      h += `<p style="color:var(--muted);font-size:.8rem;margin:.4rem 0 0">The estimate 3(2πρ − C)/(πρ³) tends to K(P) as ρ gets small.</p>`;
      if (S.K0 != null) {
        const f = S.K0 > 1e-9 ? String.raw`C=\frac{2\pi}{\sqrt K}\sin(\sqrt K\rho)` : S.K0 < -1e-9 ? String.raw`C=2\pi k\sinh\frac{\rho}{k},\quad k=\frac{1}{\sqrt{-K}}=${fmt(1 / Math.sqrt(-S.K0), 3)}` : String.raw`C = 2\pi\rho`;
        h += `<div class="formula">${tex(f, true)}</div>`;
      }
    }
    R.innerHTML = h;
    const inp = R.querySelector("input");
    inp.addEventListener("input", () => { st.rho = +inp.value; R.querySelector("output").textContent = fmt(st.rho, 2); schedule(false); });
    inp.addEventListener("change", () => schedule(true));
  }
}
function clearBtn(inline) { return `<button class="btn" type="button" id="btnClear">Start again</button>`; }
function bindBtns() {
  const c = $("btnClear"); if (c) c.onclick = () => { st.tri = [null, null, null]; st.next = 0; transRes = null; compute(true); };
  const t = $("btnTrans"); if (t) t.onclick = () => playTransport();
}
function playTransport() {
  transRes = { res: null, shown: true }; transT = 0;
  cancelAnimationFrame(transTimer);
  const t0 = performance.now(), dur = 4500;
  const step = now => {
    if (!triRes || !triRes.ok || st.tool !== "triangle") return;
    transT = Math.max(0, Math.min(1, (now - t0) / dur));
    redrawTransportOnly();
    if (transT < 1) transTimer = requestAnimationFrame(step); else updateTransBox();
  };
  transTimer = requestAnimationFrame(step);
}
function redrawTransportOnly() {
  // remove arrows only, then draw the transport again
  overlay.children.filter(o => o.type === "ArrowHelper" || o.isArrowHelper).forEach(o => { overlay.remove(o); });
  drawTransport();
}
function updateTransBox() {
  const box = $("transBox"); if (!box) return;
  if (!transRes || !transRes.res || transT < 1) { box.innerHTML = ""; return; }
  const turn = transRes.res.turn;
  let h = `<p class="says" style="margin-top:.6rem">Back at A, the arrow has turned by <b>${fdeg(Math.abs(turn), 2)}</b>.</p>`;
  if (intRes && intRes.ok) h += `<p style="margin:0">That is |∬K dA| = ${fdeg(Math.abs(intRes.intK), 2)}, the ${intRes.intK >= 0 ? "excess" : "defect"} of the triangle.</p>`;
  h += `<div class="sliders"><div class="slider"><label for="transT">position</label><input id="transT" type="range" min="0" max="1" step="0.001" value="1"><output></output></div></div>`;
  box.innerHTML = h;
  const s = $("transT"); s.oninput = () => { transT = +s.value; redrawTransportOnly(); };
}

/* ---------------- sliders for the coordinates of P ---------------- */
function pNames() {
  if (S.kind === "graph") return [["x₀", false], ["y₀", false]];
  if (S.kind === "rev") return [["angle φ", true], ["s (along the profile)", false]];
  return [["u", false], ["v", false]];
}
function pValue(i) { const n = st.P[i]; return i === 0 ? S.uMin + n * (S.uMax - S.uMin) : S.vMin + n * (S.vMax - S.vMin); }
function pText(i) { const [, ang] = pNames()[i], v = pValue(i); return ang ? fmt(v * DEG, 1) + "°" : fmt(v, 2); }
function buildPBox() {
  const box = $("pbox");
  if (!(st.tool === "inspect" || st.tool === "circle") || !st.P) { box.innerHTML = ""; box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = `<div style="font-size:.7rem;letter-spacing:.13em;text-transform:uppercase;color:var(--muted);font-weight:600">Point P <span style="letter-spacing:0;text-transform:none;font-weight:400">· click the surface or move the sliders</span></div>` +
    pNames().map(([n], i) => `<div class="slider"><label for="pc${i}">${n}</label><input id="pc${i}" type="range" min="0" max="1" step="0.001" value="${st.P[i]}"><output id="pco${i}">${pText(i)}</output></div>`).join("") +
    `<div style="font-size:.8rem;color:var(--muted);font-variant-numeric:tabular-nums" id="pxyz"></div>`;
  [0, 1].forEach(i => {
    const inp = $("pc" + i);
    inp.addEventListener("input", () => { st.P = st.P.slice(); st.P[i] = +inp.value; $("pco" + i).textContent = pText(i); schedule(false); });
    inp.addEventListener("change", () => schedule(true));
  });
  syncPBox();
}
function syncPBox() {
  if ($("pbox").hidden || !st.P || !$("pc0")) return;
  [0, 1].forEach(i => { const inp = $("pc" + i); if (document.activeElement !== inp) inp.value = st.P[i]; $("pco" + i).textContent = pText(i); });
  const P = pt(st.P); $("pxyz").textContent = `P = (${fmt(P.p[0], 2)}, ${fmt(P.p[1], 2)}, ${fmt(P.p[2], 2)})`;
}

/* ---------------- legend ---------------- */
function updateLegend() {
  const bar = $("legbar");
  if (st.color === "none") { $("legend").hidden = true; return; }
  $("legend").hidden = false;
  const stops = [];
  for (let i = 0; i <= 20; i++) { const x = -cRange + 2 * cRange * i / 20, c = cmap(x, cRange); stops.push(`rgb(${c.map(v => Math.round(255 * new THREE.Color(v, 0, 0).convertLinearToSRGB().r)).join(",")}) ${i * 5}%`); }
  bar.style.background = `linear-gradient(90deg, ${stops.join(",")})`;
  const sym = st.color === "H" ? "H" : "K";
  if (st.color === "T") { $("legmin").textContent = "below the plane"; $("legmax").textContent = "above the plane"; $("legmid").textContent = "on it"; return; }
  $("legmid").textContent = "0";
  $("legmin").textContent = `${sym} ≤ ${fmt(-cRange, 2)}`; $("legmax").textContent = `${sym} ≥ ${fmt(cRange, 2)}`;
}
function setLegendMark(x) {
  const m = $("legmark");
  if (x == null || st.color === "none") { m.hidden = true; return; }
  m.hidden = false; m.style.left = `calc(${(Math.max(-1, Math.min(1, x / cRange)) + 1) * 50}% - 1px)`;
}

/* ---------------- panel: surfaces, sliders, formula ---------------- */
function sliderHTML(q, val) {
  const v = val != null ? val : q.value;
  return `<div class="slider"><label for="sl-${q.id}">${q.label}</label><input id="sl-${q.id}" data-p="${q.id}" type="range" min="${q.min}" max="${q.max}" step="${q.step}" value="${v}"><output>${fmt(+v, 2)}</output></div>`;
}
function buildSurfaceChips() {
  const box = $("surfaces"); let h = '<span class="sub">Constant curvature</span>';
  let grp = "const";
  Object.entries(M.SURFACES).forEach(([id, d]) => {
    if (d.group !== grp) { h += '<span class="sub">Curvature changes from point to point</span>'; grp = d.group; }
    h += `<button type="button" class="chip" data-s="${id}">${d.name}</button>`;
  });
  box.innerHTML = h;
  box.querySelectorAll("[data-s]").forEach(b => b.onclick = () => setSurface(b.dataset.s));
}
function buildParams() {
  const d = M.SURFACES[st.surf];
  $("params").innerHTML = d.params.map(q => sliderHTML(q, st.values[q.id])).join("");
  $("params").querySelectorAll("input").forEach(inp => {
    inp.addEventListener("input", () => {
      st.values[inp.dataset.p] = +inp.value; inp.nextElementSibling.textContent = fmt(+inp.value, 2);
      rebuild(false);
    });
    inp.addEventListener("change", () => rebuild(true));
  });
}
function updateFormula() {
  let h = `<div>${tex(S.tex)}</div>`;
  if (S.K0 != null) {
    const k = S.K0;
    h += `<div>${tex(S.Ktex)}${S.id === "minding" ? "" : tex(String.raw`\;=${fmt(k, 4)}`)}${S.id === "minding" ? tex(String.raw`\;=${fmt(k, 3)}`) : ""}${k < -1e-9 ? tex(String.raw`,\quad k=\tfrac{1}{\sqrt{-K}}=${fmt(1 / Math.sqrt(-k), 3)}`) : ""}</div>`;
  } else {
    h += `<div>${tex(S.Ktex)}</div>`;
  }
  $("formula").innerHTML = h;
}

/* ---------------- updates ---------------- */
let rafPending = false, wantFull = false;
function schedule(full) {
  wantFull = wantFull || full;
  if (rafPending) return; rafPending = true;
  requestAnimationFrame(() => {
    rafPending = false; const f = wantFull; wantFull = false;
    compute(f);
    clearTimeout(fullTimer);
    if (!f) fullTimer = setTimeout(() => compute(true), 220);
  });
}
function rebuild(full) {
  S = M.makeSurface(st.surf, st.values);
  if (transRes) transRes.res = null;
  buildSurface(); updateFormula(); schedule(full);
}
function stopTransport() { cancelAnimationFrame(transTimer); transT = 1; }
function setSurface(id, keep) {
  stopTransport();
  st.surf = id;
  if (!keep) {
    st.values = {};
    const d = DEFAULTS[id]; st.P = d.P.slice(); st.tri = d.tri.map(x => x.slice()); st.next = 0; st.rho = d.rho;
  }
  transRes = null;
  document.querySelectorAll("#surfaces [data-s]").forEach(b => b.setAttribute("aria-pressed", b.dataset.s === id));
  M.SURFACES[id].params.forEach(q => { if (st.values[q.id] == null) st.values[q.id] = q.value; });
  buildParams();
  S = M.makeSurface(st.surf, st.values);
  buildSurface(); updateFormula(); fitCamera("persp"); buildPBox(); compute(true);
}
function setTool(t) {
  stopTransport();
  st.tool = t; transRes = null;
  document.querySelectorAll("#tools [data-tool]").forEach(b => b.setAttribute("aria-pressed", b.dataset.tool === t));
  if ((t === "inspect" || t === "circle") && !st.P) st.P = DEFAULTS[st.surf].P.slice();
  buildPBox(); compute(true);
}
function setColour(c) {
  st.color = c;
  document.querySelectorAll("#cmap [data-c]").forEach(b => b.setAttribute("aria-pressed", b.dataset.c === c));
  buildSurface(); compute(true);
}
function updateHint() {
  const t = { inspect: "Click or drag on the surface to move P. Drag the background to turn the surface; scroll to zoom.",
    triangle: "Click to place the corners, then drag them. The sides are geodesics: the straightest paths on the surface.",
    circle: "Click to move the centre P; change the radius ρ in the panel. Grey: geodesics from P. Orange: the geodesic circle." };
  $("hint").textContent = t[st.tool];
}

/* ---------------- mouse ---------------- */
let downAt = null;
const cv = renderer.domElement;
function handles() { return overlay.children.filter(o => o.userData && o.userData.handle != null); }
cv.addEventListener("pointerdown", ev => {
  downAt = [ev.clientX, ev.clientY];
  const h = pick(ev, handles());
  if (h) {
    dragging = h.object.userData.handle; controls.enabled = false; cv.setPointerCapture(ev.pointerId); cv.classList.add("drag");
  }
});
cv.addEventListener("pointermove", ev => {
  if (dragging == null) {
    cv.classList.toggle("pick", !!pick(ev, handles()));
    return;
  }
  const hit = pick(ev, [surfMesh]); if (!hit) return;
  const q = hitToPoint(hit);
  if (dragging === "P") st.P = q; else { st.tri[dragging] = q; if (transRes) transRes.res = null; }
  schedule(false);
});
cv.addEventListener("pointerup", ev => {
  if (dragging != null) {
    dragging = null; controls.enabled = true; cv.classList.remove("drag"); schedule(true); return;
  }
  if (!downAt || Math.hypot(ev.clientX - downAt[0], ev.clientY - downAt[1]) > 5) return;
  const hit = pick(ev, [surfMesh]); if (!hit) return;
  const q = hitToPoint(hit);
  if (st.tool === "triangle") { st.tri[st.next] = q; st.next = (st.next + 1) % 3; transRes = null; }
  else st.P = q;
  schedule(true);
});

/* ---------------- experiments ---------------- */
const R0 = 1.5;
const EXPS = [
  { t: "Three right angles", d: "On a sphere: the north pole and two points of the equator a quarter-turn apart.",
    go() { st.values = { R: R0 }; setSurface("sphere", true); st.tri = [[0.1, 1], [0, 0.5], [0.25, 0.5]]; setTool("triangle"); fitCamera("high"); } },
  { t: "Angle sum below 180°", d: "A triangle on the pseudosphere, the surface of constant negative curvature.",
    go() { st.values = { a: 1.2 }; setSurface("pseudosphere"); setTool("triangle"); } },
  { t: "Is the rule the same everywhere?", d: "On a hill: a triangle round the top. Then drag it down onto the slope and compare the angle sum with ∬K dA.",
    go() { st.values = { h: 1.2, w: 1 }; setSurface("hill"); st.color = "K"; setColour("K"); setTool("triangle"); } },
  { t: "Carry a vector around", d: "Keep an arrow parallel while walking round the sphere’s right-angled triangle.",
    go() { EXPS[0].go(); setTimeout(playTransport, 400); } },
  { t: "Circles that are too short or too long", d: "Compare a geodesic circle on the sphere with one on the pseudosphere.",
    go() { st.values = { a: 1.2 }; setSurface("pseudosphere"); st.P = [0.05, 0.35]; st.rho = 0.9; setTool("circle"); } },
  { t: "Same curvature, different shapes", d: "Minding’s surfaces: move c and watch the shape change while every number stays the same.",
    go() { st.values = { K: -0.5, c: 1 }; setSurface("minding", true); st.P = [0.05, 0.5]; st.tri = DEFAULTS.minding.tri.map(x => x.slice()); setTool("triangle"); } },
  { t: "Bend a sheet", d: "The cylinder is a rolled-up plane: its triangles still add up to 180°.",
    go() { st.values = { R: 1 }; setSurface("cylinder"); setTool("triangle"); } }
];
function buildExps() {
  $("exps").innerHTML = EXPS.map((e, i) => `<li><button type="button" data-e="${i}"><b>${e.t}</b><span>${e.d}</span></button></li>`).join("");
  $("exps").querySelectorAll("button").forEach(b => b.onclick = () => { EXPS[+b.dataset.e].go(); view.scrollIntoView({ behavior: "smooth", block: "nearest" }); });
}

/* ---------------- resize and render loop ---------------- */
function resize() {
  const w = view.clientWidth, h = view.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  lineMats.forEach(m => m.resolution.set(w, h));
}
new ResizeObserver(resize).observe(view);
renderer.setAnimationLoop(() => {
  controls.update();
  overlay.children.forEach(o => { if (o.userData && o.userData.px) sizeDot(o); });
  renderer.render(scene, camera);
  placeLabels();
});

matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  readColours(); scene.background = new THREE.Color(COL.scene); buildSurface(); compute(true);
});

/* ---------------- start ---------------- */
scene.background = new THREE.Color(COL.scene);
document.querySelectorAll("#tools [data-tool]").forEach(b => b.onclick = () => setTool(b.dataset.tool));
document.querySelectorAll("#cmap [data-c]").forEach(b => b.onclick = () => setColour(b.dataset.c));
document.querySelectorAll("[data-cam]").forEach(b => b.onclick = () => fitCamera(b.dataset.cam));
$("lyGrid").onchange = e => { st.grid = e.target.checked; if (gridLines) gridLines.visible = st.grid; };
$("lyAxes").onchange = e => { st.axes = e.target.checked; if (axes) axes.visible = st.axes; };
document.querySelectorAll("#cmap [data-c]").forEach(b => b.setAttribute("aria-pressed", b.dataset.c === st.color));
document.querySelectorAll("#tools [data-tool]").forEach(b => b.setAttribute("aria-pressed", b.dataset.tool === st.tool));
buildSurfaceChips(); buildExps();
resize();
setSurface(st.surf);
if (window.renderMathInElement) window.renderMathInElement($("theory"), { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }] });

// for checking from the console
window.__lab = { st, M, get S() { return S; }, get tri() { return triRes; }, get int() { return intRes; }, get circ() { return circRes; }, compute, setSurface, setTool, fitCamera, EXPS, render: () => renderer.render(scene, camera) };
new MutationObserver(() => { readColours(); scene.background = new THREE.Color(COL.scene); buildSurface(); compute(true); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
