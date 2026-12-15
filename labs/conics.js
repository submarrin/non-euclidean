/* Lab 3: conics and the absolute (Cayley–Klein geometries in one chart). */
import * as M from "./ck-math.js";
const { C } = M;

const $ = id => document.getElementById(id);
const DEG = 180 / Math.PI;
const fmt = (x, d = 3) => (x == null || !Number.isFinite(x)) ? "–" : (Math.abs(x) < 0.5 * 10 ** -d ? (0).toFixed(d) : x.toFixed(d)).replace(/^-/, "−");
const fdeg = (x, d = 1) => fmt(x * DEG, d) + "°";
const cplx = (z, d = 3) => Math.abs(z[1]) < 0.5 * 10 ** -d ? fmt(z[0], d) : `${fmt(z[0], d)} ${z[1] < 0 ? "−" : "+"} ${fmt(Math.abs(z[1]), d)}i`;
const tex = (s, disp) => { try { return window.katex.renderToString(s, { throwOnError: false, displayMode: disp !== false }); } catch (e) { return s; } };

const st = {
  K: -1, fig: "triangle", lines: true, polars: false,
  pts: { P: [-0.45, -0.15], Q: [0.5, 0.2], A: [-0.5, -0.35], B: [0.55, -0.3], C: [0.05, 0.55], O: [0.1, 0.05], R: [0.55, 0.05] }
};
const FIGS = { segment: { name: "Segment", pts: ["P", "Q"] }, triangle: { name: "Triangle", pts: ["A", "B", "C"] }, circle: { name: "Circle", pts: ["O", "R"] } };

let COL = {};
function readColours() {
  const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue(n).trim();
  COL = { scene: g("--scene"), ink: g("--ink"), muted: g("--muted"), accent: g("--accent"), warm: g("--warm"), rule: g("--rule"), sheet: g("--sheet"), accentSoft: g("--accent-soft"), ui: g("--f-ui"), body: g("--f-body") };
}
readColours();

/* ---------------- main view ---------------- */
const cv = $("ck"), ctx = cv.getContext("2d");
const V = { w: 1, h: 1, s: 1, ox: 0, oy: 0 };
const HALF = 1.45;                                         // half of the shorter side, in chart units
function layout() {
  const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  V.w = r.width; V.h = r.height; cv.width = Math.round(V.w * dpr); cv.height = Math.round(V.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  V.s = Math.min(V.w, V.h) / (2 * HALF); V.ox = V.w / 2; V.oy = V.h / 2;
}
const scr = p => [V.ox + p[0] * V.s, V.oy - p[1] * V.s];
const unscr = s => [(s[0] - V.ox) / V.s, (V.oy - s[1]) / V.s];

function stroke(pts, color, width, dash) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash || []); ctx.beginPath();
  let pen = false;
  pts.forEach(p => { if (!p) { pen = false; return; } const s = scr(p); if (!pen) { ctx.moveTo(s[0], s[1]); pen = true; } else ctx.lineTo(s[0], s[1]); });
  ctx.stroke(); ctx.setLineDash([]);
}
/* a straight line given by n.x = c, clipped to the view */
function lineNC(n, c, color, width, dash) {
  const L = 3 * HALF * Math.max(1, V.w / V.h, V.h / V.w);
  if (Math.hypot(n[0], n[1]) < 1e-12) return;
  const nn = Math.hypot(n[0], n[1]), u = [n[0] / nn, n[1] / nn], p0 = [u[0] * c / nn, u[1] * c / nn], t = [-u[1], u[0]];
  stroke([[p0[0] - L * t[0], p0[1] - L * t[1]], [p0[0] + L * t[0], p0[1] + L * t[1]]], color, width, dash);
}
/* the part of the line through p and q that belongs to the plane: inside the circle for K < 0 */
function fullLine(p, q) {
  if (st.K < 0) {
    const m = M.absoluteMeet(st.K, p, q);
    if (!m || !m.real) return null;
    const d = [q[0] - p[0], q[1] - p[1]];
    return [[p[0] + m.t1[0] * d[0], p[1] + m.t1[0] * d[1]], [p[0] + m.t2[0] * d[0], p[1] + m.t2[0] * d[1]]];
  }
  const d = [q[0] - p[0], q[1] - p[1]], n = Math.hypot(...d), L = 4 * HALF;
  return [[p[0] - L * d[0] / n, p[1] - L * d[1] / n], [p[0] + L * d[0] / n, p[1] + L * d[1] / n]];
}
function dot(s, color, r, ring) {
  ctx.beginPath(); ctx.arc(s[0], s[1], r, 0, 2 * Math.PI);
  if (ring) { ctx.fillStyle = COL.sheet; ctx.fill(); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke(); } else { ctx.fillStyle = color; ctx.fill(); }
}
function label(n, s, color) {
  ctx.font = `italic 600 15px ${COL.body}`; ctx.fillStyle = color || COL.ink; ctx.strokeStyle = COL.sheet; ctx.lineWidth = 3;
  ctx.strokeText(n, s[0] + 7, s[1] - 7); ctx.fillText(n, s[0] + 7, s[1] - 7);
}

function draw() {
  const K = st.K;
  ctx.clearRect(0, 0, V.w, V.h);
  ctx.fillStyle = COL.sheet; ctx.fillRect(0, 0, V.w, V.h);
  // axes
  // the absolute
  if (K < -1e-9) {
    const r = 1 / Math.sqrt(-K), o = scr([0, 0]);
    // outside the absolute is not part of the plane: shade it
    ctx.save(); ctx.fillStyle = COL.scene; ctx.beginPath(); ctx.rect(0, 0, V.w, V.h); ctx.arc(o[0], o[1], r * V.s, 0, 2 * Math.PI, true); ctx.fill("evenodd"); ctx.restore();
    ctx.strokeStyle = COL.accent; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(o[0], o[1], r * V.s, 0, 2 * Math.PI); ctx.stroke();
  } else if (K > 1e-9) {
    const r = 1 / Math.sqrt(K), o = scr([0, 0]);
    ctx.strokeStyle = COL.accent; ctx.lineWidth = 1.6; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.arc(o[0], o[1], r * V.s, 0, 2 * Math.PI); ctx.stroke(); ctx.setLineDash([]);
  }
  stroke([[-10, 0], [10, 0]], COL.muted, 1); stroke([[0, -10], [0, 10]], COL.muted, 1);
  {
    const ox = scr([0, 0]), head = (x, y, dx, dy) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 9 * dx - 4 * dy, y - 9 * dy + 4 * dx); ctx.lineTo(x - 9 * dx + 4 * dy, y - 9 * dy - 4 * dx); ctx.closePath(); ctx.fill(); };
    ctx.fillStyle = COL.muted; head(V.w - 4, ox[1], 1, 0); head(ox[0], 4, 0, -1);
    ctx.font = `italic 600 15px ${COL.body}`; ctx.fillStyle = COL.ink;
    ctx.fillText("x", V.w - 14, ox[1] - 9); ctx.fillText("y", ox[0] + 9, 16);
  }
  const p = st.pts, F = st.fig, segs = F === "segment" ? [["P", "Q"]] : F === "triangle" ? [["A", "B"], ["B", "C"], ["C", "A"]] : [];
  if (st.lines) segs.forEach(([a, b]) => { const L = fullLine(p[a], p[b]); if (L) stroke(L, COL.accent, 1.2, [5, 4]); });
  segs.forEach(([a, b]) => stroke([p[a], p[b]], COL.accent, 2.8));
  if (F === "circle") {
    const rho = M.dist(K, p.O, p.R);
    if (Number.isFinite(rho)) stroke(M.circle(K, p.O, rho), COL.warm, 2.6);
    stroke([p.O, p.R], COL.accent, 1.4, [5, 4]);
  }
  // where the line PQ meets a real absolute
  if (F === "segment" && K < -1e-9) {
    const L = fullLine(p.P, p.Q);
    if (L) { const n = ["A", "B"]; L.forEach((q, i) => { dot(scr(q), COL.accent, 5, true); label(n[i], scr(q), COL.accent); }); }
  }
  if (st.polars && Math.abs(K) > 1e-9) FIGS[F].pts.forEach(n => { const pl = M.polar(K, p[n]); lineNC(pl.n, pl.c, COL.warm, 1.4, [2, 4]); });
  FIGS[F].pts.forEach(n => {
    const s = scr(p[n]), ok = M.inside(K, p[n]);
    dot(s, ok ? COL.ink : COL.warm, 4.5, !ok); label(n, s, ok ? COL.ink : COL.warm);
  });
  // caption
  $("ckcap").innerHTML = K < -1e-9 ? `<b>Absolute</b>: the real circle x² + y² = ${fmt(-1 / K, 2)} · shaded: outside the plane` :
    K > 1e-9 ? `<b>Absolute</b>: no real points · dashed: x² + y² = ${fmt(1 / K, 2)}` : `<b>Absolute</b>: the line at infinity (counted twice)`;
  drawInset();
}

/* ---------------- inset: where the line PQ meets the absolute, as values of t ---------------- */
const icv = $("inset"), ictx = icv.getContext("2d");
function drawInset() {
  const box = $("insetBox"); box.hidden = st.fig !== "segment";
  if (box.hidden) return;
  const r = icv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  icv.width = Math.round(r.width * dpr); icv.height = Math.round(r.height * dpr); ictx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = r.width, Hh = r.height, c = ictx;
  c.clearRect(0, 0, W, Hh);
  const m = M.absoluteMeet(st.K, st.pts.P, st.pts.Q);
  const pts = [[0, 0], [1, 0]]; if (m) pts.push(m.t1, m.t2);
  let span = 1.2; pts.forEach(z => { span = Math.max(span, Math.abs(z[0] - 0.5) * 1.15 + 0.2, Math.abs(z[1]) * 1.6 + 0.2); });
  span = Math.min(span, 40);
  const sc = Math.min(W / (2 * span), (Hh - 26) / (1.4 * span) * 1.4 / 1.4 / 1.0) * 0.9, cx = W / 2 - 0.5 * sc, cy = Hh / 2 + 8;
  const S = z => [cx + z[0] * sc, cy - z[1] * sc];
  c.strokeStyle = COL.rule; c.lineWidth = 1; c.beginPath(); c.moveTo(0, cy); c.lineTo(W, cy); c.moveTo(cx, 18); c.lineTo(cx, Hh); c.stroke();
  c.font = `11px ${COL.ui}`; c.fillStyle = COL.muted; c.fillText("real axis = the line PQ", 6, Hh - 6);
  const mark = (z, txt, color, ring) => { const s = S(z); c.beginPath(); c.arc(s[0], s[1], 4, 0, 2 * Math.PI); if (ring) { c.fillStyle = COL.sheet; c.fill(); c.strokeStyle = color; c.lineWidth = 2; c.stroke(); } else { c.fillStyle = color; c.fill(); } c.font = `italic 600 13px ${COL.body}`; c.fillStyle = color; c.fillText(txt, s[0] + 6, s[1] - 5); };
  mark([0, 0], "P", COL.ink); mark([1, 0], "Q", COL.ink);
  if (m) { mark(m.t1, "A", COL.accent, true); mark(m.t2, "B", COL.accent, true); }
  $("insetCap").textContent = !m ? "the line meets the absolute only at infinity" : m.real ? "A, B real: the line cuts the circle" : "A, B complex conjugate: imaginary points";
}

/* ---------------- readouts ---------------- */
function readout() {
  const K = st.K, p = st.pts, F = st.fig;
  $("outK").textContent = fmt(K, 2);
  $("geomName").textContent = K < -1e-9 ? "Hyperbolic plane" : K > 1e-9 ? "Elliptic plane" : "Euclidean plane";
  let eq;
  if (K < -1e-9) eq = tex(String.raw`${fmt(K, 2)}\,(x^2+y^2)+z^2=0`) + `<span class="note">A real circle of radius 1/√−K = ${fmt(1 / Math.sqrt(-K), 3)}. Lobachevsky's constant k = ${fmt(1 / Math.sqrt(-K), 3)}.</span>`;
  else if (K > 1e-9) eq = tex(String.raw`${fmt(K, 2)}\,(x^2+y^2)+z^2=0`) + `<span class="note">No real points: an imaginary conic. The lines are great circles of a sphere of radius R = 1/√K = ${fmt(1 / Math.sqrt(K), 3)}.${Math.abs(K - 1) < 1e-9 ? " This is Cayley's absolute x² + y² + z² = 0." : ""}</span>`;
  else eq = tex(String.raw`z^2 = 0`) + `<span class="note">The line at infinity, counted twice.</span>`;
  $("absEq").innerHTML = eq;

  const bad = FIGS[F].pts.filter(n => !M.inside(K, p[n]));
  let h = "";
  if (bad.length) h += `<p class="says" style="color:var(--warm)">${bad.join(", ")} ${bad.length > 1 ? "are" : "is"} outside the absolute: not ${bad.length > 1 ? "points" : "a point"} of the hyperbolic plane. Drag ${bad.length > 1 ? "them" : "it"} inside the circle.</p>`;
  if (F === "segment" && !bad.length) {
    const d = M.dist(K, p.P, p.Q), cr = M.crossRatioDist(K, p.P, p.Q);
    h += `<p class="says">PQ has length <b>${fmt(d, 4)}</b>${Math.abs(K) < 1e-9 ? ", the ordinary length |PQ|" : ""}.</p>`;
    if (cr) {
      const m = cr.meet;
      h += `<dl class="rows"><dt>A = P + t₁(Q − P)</dt><dd>t₁ = ${cplx(m.t1)}</dd><dt>B = P + t₂(Q − P)</dt><dd>t₂ = ${cplx(m.t2)}</dd>`;
      h += `<dt>cross-ratio (P, Q; A, B)</dt><dd>${cplx(cr.cr, 4)}</dd>${m.real ? "" : `<dt>|(P, Q; A, B)|</dt><dd>${fmt(C.abs(cr.cr), 4)}</dd>`}`;
      h += `<dt>|ln (P,Q;A,B)| / 2√|K|</dt><dd class="big">${fmt(cr.d, 4)}</dd></dl>`;
      h += m.real ? `<p style="color:var(--muted);font-size:.8rem;margin:.4rem 0 0">A and B are the ends of the chord. Drag Q towards B: the cross-ratio tends to 0 and the length grows without limit.</p>` :
        `<p style="color:var(--muted);font-size:.8rem;margin:.4rem 0 0">A and B are complex conjugate: the line meets the absolute in two imaginary points. The cross-ratio has modulus 1, its logarithm is iθ, and θ/(2√K) is a real length. The closed line has length πR = ${fmt(Math.PI / Math.sqrt(K), 3)}; the cross-ratio gives the shorter of the two arcs between P and Q${d > Math.PI / (2 * Math.sqrt(K)) ? `, here πR − |PQ| = ${fmt(Math.PI / Math.sqrt(K) - d, 4)}` : ""}.</p>`;
    } else h += `<p style="color:var(--muted);font-size:.8rem">For K = 0 the line meets the absolute only at its point at infinity, so the cross-ratio formula has nothing to work with; the length is the limit of the formula as K → 0.</p>`;
    h += `<div class="formula">${tex(Math.abs(K) < 1e-9 ? String.raw`d = |PQ|` : K < 0 ? String.raw`\cosh(\sqrt{-K}\,d)=\frac{B(P,Q)}{\sqrt{B(P,P)\,B(Q,Q)}},\quad B(p,q)=1+K\,p\cdot q` : String.raw`\cos(\sqrt{K}\,d)=\frac{B(P,Q)}{\sqrt{B(P,P)\,B(Q,Q)}},\quad B(p,q)=1+K\,p\cdot q`)}</div>`;
  }
  if (F === "triangle" && !bad.length) {
    const al = M.angle(K, p.A, p.B, p.C), be = M.angle(K, p.B, p.C, p.A), ga = M.angle(K, p.C, p.A, p.B), sum = al + be + ga;
    const word = Math.abs(sum - Math.PI) * DEG < 0.05 ? "exactly 180°" : sum > Math.PI ? "more than 180°" : "less than 180°";
    h += `<p class="says">The same straight triangle: its angles add up to <b>${fdeg(sum, 2)}</b>, ${word}.</p>`;
    h += `<dl class="rows"><dt>α (at A)</dt><dd>${fdeg(al, 2)}</dd><dt>β (at B)</dt><dd>${fdeg(be, 2)}</dd><dt>γ (at C)</dt><dd>${fdeg(ga, 2)}</dd><dt>α + β + γ</dt><dd class="big">${fdeg(sum, 2)}</dd>`;
    h += `<dt>sides a, b, c</dt><dd>${fmt(M.dist(K, p.B, p.C), 3)}, ${fmt(M.dist(K, p.C, p.A), 3)}, ${fmt(M.dist(K, p.A, p.B), 3)}</dd>`;
    h += `<dt>area</dt><dd>${fmt(M.area(K, p.A, p.B, p.C), 4)}</dd></dl>`;
    if (Math.abs(K) > 1e-9) h += `<p style="color:var(--muted);font-size:.8rem;margin:.3rem 0 0">Area = (α + β + γ − π)/K, as in Lab 1.</p>`;
    const lg = M.laguerre(K, p.A, p.B, p.C);
    h += `<div class="formula">${tex(String.raw`\alpha=\tfrac12\bigl|\ln(AB,AC;t_1,t_2)\bigr|`)}<span class="note">The tangents t₁, t₂ from A to the absolute have slopes ${cplx(lg.m1)} and ${cplx(lg.m2)}${lg.real ? "" : ": imaginary lines"}. Laguerre's formula gives ${fdeg(lg.theta, 2)}${Math.abs(lg.theta - al) > 1e-6 ? ` (= 180° − α: it measures the angle between the lines, not the rays)` : ""}.</span></div>`;
  }
  if (F === "circle" && !bad.length) {
    const rho = M.dist(K, p.O, p.R);
    h += `<p class="says">Every point of the orange curve is at distance <b>${fmt(rho, 3)}</b> from O, and the curve is a conic: ${Math.abs(K) < 1e-9 ? "an ordinary circle" : "an ellipse, whose centre in the picture is not O"}.</p>`;
    if (Math.abs(K) > 1e-9) {
      const c = M.circleConic(K, p.O, rho), sc = Math.max(...[c.a, c.b, c.c, c.d, c.e, c.f].map(Math.abs));
      const t = (v, s) => `${v / sc < 0 ? "-" : "+"}${fmt(Math.abs(v / sc), 3)}${s}`;
      h += `<div class="formula">${tex(String.raw`B(O,X)^2 = ${K > 0 ? String.raw`\cos^2(\sqrt K\rho)` : String.raw`\cosh^2(\sqrt{-K}\rho)`}\;B(O,O)\,B(X,X)`)}${tex((t(c.a, "x^2") + t(c.b, "xy") + t(c.c, "y^2") + t(c.d, "x") + t(c.e, "y") + t(c.f, "")).replace(/^\+/, "") + "=0")}</div>`;
      h += `<dl class="rows"><dt>circumference</dt><dd>${fmt(K > 0 ? 2 * Math.PI * Math.sin(Math.sqrt(K) * rho) / Math.sqrt(K) : 2 * Math.PI * Math.sinh(Math.sqrt(-K) * rho) / Math.sqrt(-K), 4)}</dd><dt>flat circle 2πρ</dt><dd>${fmt(2 * Math.PI * rho, 4)}</dd></dl>`;
    }
  }
  if (st.polars && Math.abs(K) > 1e-9) h += `<p style="color:var(--muted);font-size:.8rem;margin:.6rem 0 0">Dotted orange: the polar line B(P, X) = 0 of each point. ${K > 0 ? `For K > 0 it is the line of all points at distance πR/2 = ${fmt(Math.PI / (2 * Math.sqrt(K)), 3)} from the point.` : "For K < 0 the polar of a point inside the circle lies outside it: it is not a line of the hyperbolic plane, but the lines through the point that are perpendicular to a line meet at its pole."}</p>`;
  $("readout").innerHTML = h;
}

/* ---------------- dragging ---------------- */
let drag = null;
function hit(s) { let best = null, bd = 14; FIGS[st.fig].pts.forEach(n => { const q = scr(st.pts[n]), d = Math.hypot(q[0] - s[0], q[1] - s[1]); if (d < bd) { bd = d; best = n; } }); return best; }
const posOf = ev => { const r = cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
cv.addEventListener("pointerdown", ev => { const n = hit(posOf(ev)); if (!n) return; drag = n; cv.setPointerCapture(ev.pointerId); cv.classList.add("drag"); });
cv.addEventListener("pointermove", ev => {
  const s = posOf(ev);
  if (!drag) { cv.classList.toggle("over", !!hit(s)); return; }
  let q = unscr(s);
  if (st.K < 0) { const r = 0.999 / Math.sqrt(-st.K), n = Math.hypot(...q); if (n > r) q = [q[0] * r / n, q[1] * r / n]; }
  st.pts[drag] = q; update();
});
const end = () => { if (drag) { drag = null; cv.classList.remove("drag"); } };
cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);

/* ---------------- controls ---------------- */
let raf = 0;
function update() { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; draw(); readout(); }); }
function setK(k) { st.K = Math.abs(k) < 0.005 ? 0 : k; $("slK").value = st.K; update(); }
$("slK").addEventListener("input", e => { stopPlay(); setK(+e.target.value); });
document.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { stopPlay(); setK(+b.dataset.k); });
let playing = 0;
function stopPlay() { cancelAnimationFrame(playing); playing = 0; $("play").textContent = "Play K from −1 to 1"; }
$("play").onclick = () => {
  if (playing) { stopPlay(); return; }
  const t0 = performance.now(), dur = 7000; $("play").textContent = "Stop";
  // keep the points inside the smallest circle reached
  const step = now => {
    const t = Math.max(0, Math.min(1, (now - t0) / dur));
    setK(Math.round((-1 + 2 * t) * 100) / 100);
    if (t < 1) playing = requestAnimationFrame(step); else stopPlay();
  };
  playing = requestAnimationFrame(step);
};
function buildFigs() {
  $("figs").innerHTML = Object.entries(FIGS).map(([id, f]) => `<button type="button" class="chip" data-f="${id}">${f.name}</button>`).join("");
  $("figs").querySelectorAll("[data-f]").forEach(b => b.onclick = () => setFig(b.dataset.f));
}
function setFig(f) {
  st.fig = f;
  $("figs").querySelectorAll("[data-f]").forEach(b => b.setAttribute("aria-pressed", b.dataset.f === f));
  const hints = { segment: "Drag P and Q. The small window shows where the line PQ meets the absolute: real points or a pair of imaginary ones.",
    triangle: "Drag the corners, then move K: the triangle stays the same, its angles change.", circle: "Drag the centre O or the point R. The circle is always a conic." };
  $("hint").textContent = hints[f];
  update();
}
$("optLines").onchange = e => { st.lines = e.target.checked; update(); };
$("optPolars").onchange = e => { st.polars = e.target.checked; update(); };

const EXPS = [
  { t: "One triangle, three geometries", d: "Keep the triangle and play K from −1 to 1: the angle sum goes from below 180° to above it.", go() { setFig("triangle"); setK(-1); setTimeout(() => $("play").click(), 300); } },
  { t: "The absolute is infinitely far away", d: "Hyperbolic case: Q is close to the circle. Drag it closer and watch the cross-ratio and the length.", go() { st.pts.P = [-0.3, -0.1]; st.pts.Q = [0.9, 0.25]; setFig("segment"); setK(-1); } },
  { t: "Imaginary points, real distances", d: "Elliptic case: the line PQ meets the absolute in two complex conjugate points.", go() { st.pts.P = [-0.45, -0.15]; st.pts.Q = [0.5, 0.2]; setFig("segment"); setK(0.6); } },
  { t: "Cayley's absolute x² + y² + z² = 0", d: "K = 1: the geometry of a unit sphere, seen through its gnomonic projection.", go() { setFig("triangle"); setK(1); } },
  { t: "Circles are conics", d: "A circle near the hyperbolic absolute is a flat ellipse; move K and it stays a conic.", go() { st.pts.O = [0.45, 0.25]; st.pts.R = [0.75, 0.25]; setFig("circle"); setK(-1); } },
  { t: "The polar of a point", d: "Elliptic case: every point of the polar of A is at distance πR/2 from A.", go() { st.polars = true; $("optPolars").checked = true; setFig("triangle"); setK(1); } },
  { t: "Euclid as a limit", d: "Move K slowly towards 0 from either side: the absolute leaves the picture and the angle sum tends to 180°.", go() { setFig("triangle"); setK(-0.15); } }
];
function buildExps() {
  $("exps").innerHTML = EXPS.map((e, i) => `<li><button type="button" data-e="${i}"><b>${e.t}</b><span>${e.d}</span></button></li>`).join("");
  $("exps").querySelectorAll("button").forEach(b => b.onclick = () => { stopPlay(); EXPS[+b.dataset.e].go(); $("ckview").scrollIntoView({ behavior: "smooth", block: "nearest" }); });
}

matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { readColours(); update(); });
new ResizeObserver(() => { layout(); update(); }).observe($("ckview"));
buildFigs(); buildExps(); layout(); setFig(st.fig); setK(-1);
if (window.renderMathInElement) window.renderMathInElement($("theory"), { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }] });
window.__lab3 = { st, EXPS, setK, setFig };
new MutationObserver(() => { readColours(); update(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
