/* Lab 8: the equivalents of the parallel postulate, side by side in Euclid's plane and the Lobachevsky plane. */
import * as H from "./hyp-math.js";
import { makeView, arcPts, rightMark } from "./hview.js";

const $ = id => document.getElementById(id);
const DEG = 180 / Math.PI;
const fmt = (x, d = 3) => (x == null || !Number.isFinite(x)) ? "–" : (Math.abs(x) < 0.5 * 10 ** -d ? (0).toFixed(d) : x.toFixed(d)).replace(/^-/, "−");
const fdeg = (x, d = 1) => fmt(x * DEG, d) + "°";
const O = [0, 0, 1], EX = [1, 0, 0], EY = [0, 1, 0];

const st = {
  stmt: "P1",
  d: 0.8, theta: 75,                                   // Playfair
  A: H.fromDisk([-0.42, -0.28]), B: H.fromDisk([0.48, -0.22]), C: H.fromDisk([0.0, 0.5]),   // angle sum
  al: 55, be: 50, L: 1.2,                              // Wallis
  a: 0.8, b: 0.9,                                      // rectangle
  ea: 70, eb: 80, ed: 1.6                              // Euclid's fifth
};
const STMTS = {
  P1: { name: "Playfair (P1)", text: "Through a point P not on a line ℓ there is exactly one parallel to ℓ.", hint: "The line m through P makes the angle θ with the perpendicular PF. For which θ does it meet ℓ?" },
  P2: { name: "Angle sum (P2)", text: "Every triangle has angle sum exactly 180°.", hint: "Drag A, B, C on the right. On the left: the Euclidean triangle with the same three sides." },
  P3: { name: "Wallis (P3)", text: "For any triangle and any segment there is a similar triangle with that segment as a side.", hint: "On a segment DE of length L, lay off the angles α at D and β at E. Do the two rays meet, and at what angle?" },
  P4: { name: "Rectangles (P4)", text: "There is a quadrilateral with four right angles.", hint: "Right angles at A, B and D, with AB = a and AD = b. What is the fourth angle?" },
  E5: { name: "Euclid's fifth", text: "If a transversal makes interior angles on one side with sum less than 180°, the two lines meet on that side.", hint: "Interior angles α at P and β at Q on the transversal PQ. Do the lines meet above PQ?" }
};

/* ---------------- Euclid's plane: a plain canvas ---------------- */
const ecv = $("ev"), ectx = ecv.getContext("2d");
const E = { w: 1, h: 1, s: 1, ox: 0, oy: 0 };
function elayout() {
  const r = ecv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  E.w = r.width; E.h = r.height; ecv.width = Math.round(E.w * dpr); ecv.height = Math.round(E.h * dpr); ectx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function edraw(sc) {
  const Cc = hview.colours(), c = ectx;
  // fit the figure into the canvas
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  (sc.fit || []).forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
  const span = Math.max(x1 - x0, y1 - y0, 0.5);
  E.s = 0.72 * Math.min(E.w, E.h) / span; E.ox = E.w / 2 - E.s * (x0 + x1) / 2; E.oy = E.h / 2 + E.s * (y0 + y1) / 2 + 10;
  const S = p => [E.ox + p[0] * E.s, E.oy - p[1] * E.s];
  c.clearRect(0, 0, E.w, E.h); c.fillStyle = Cc.sheet; c.fillRect(0, 0, E.w, E.h);
  const line = (a, b, color, width, dash, alpha) => { c.save(); c.globalAlpha = alpha == null ? 1 : alpha; c.strokeStyle = color; c.lineWidth = width; c.setLineDash(dash || []); c.beginPath(); const p = S(a), q = S(b); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); c.restore(); };
  const full = (a, dir, color, width, dash) => { const L = 50 * span; line([a[0] - L * dir[0], a[1] - L * dir[1]], [a[0] + L * dir[0], a[1] + L * dir[1]], color, width, dash); };
  const ray = (a, dir, color, width) => { const L = 50 * span; line(a, [a[0] + L * dir[0], a[1] + L * dir[1]], color, width); };
  (sc.fills || []).forEach(f => { c.save(); c.globalAlpha = 0.12; c.fillStyle = f.color; c.beginPath(); f.pts.forEach((p, i) => { const s = S(p); i ? c.lineTo(s[0], s[1]) : c.moveTo(s[0], s[1]); }); c.closePath(); c.fill(); c.restore(); });
  (sc.lines || []).forEach(l => full(l.p, l.dir, l.color, l.width, l.dash));
  (sc.rays || []).forEach(l => ray(l.p, l.dir, l.color, l.width));
  (sc.segs || []).forEach(l => line(l.a, l.b, l.color, l.width, l.dash));
  (sc.rights || []).forEach(rm => { const s = S(rm.p), u = rm.u, v = rm.v, k = 9; c.strokeStyle = Cc.ink; c.lineWidth = 1.1; c.beginPath(); c.moveTo(s[0] + k * u[0], s[1] - k * u[1]); c.lineTo(s[0] + k * (u[0] + v[0]), s[1] - k * (u[1] + v[1])); c.lineTo(s[0] + k * v[0], s[1] - k * v[1]); c.stroke(); });
  (sc.points || []).forEach(p => { const s = S(p.p); c.beginPath(); c.arc(s[0], s[1], p.r || 4, 0, 2 * Math.PI); c.fillStyle = p.color || Cc.ink; c.fill(); });
}

/* ---------------- Lobachevsky plane ---------------- */
const hview = makeView($("hv"), { model: "disk", onDrag(id, X) { st[id] = X; update(); } });
/* a label on the Euclidean canvas, in the same boxed style as the hyperbolic one */
function elabel(text, s, color) {
  const Cc = hview.colours(), c = ectx;
  c.font = `italic 400 14px ${Cc.body}`;
  const w = c.measureText(text).width + 10, h = 19, x = s[0] + 8, y = s[1] - 26;
  c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, 5); else c.rect(x, y, w, h);
  c.fillStyle = Cc.sheet; c.fill(); c.strokeStyle = Cc.rule; c.lineWidth = 1; c.stroke(); c.fillStyle = color || Cc.ink; c.fillText(text, x + 5, y + 14);
}

const unitN = c => { const n = Math.sqrt(Math.abs(H.mink(c, c))); return c.map(x => x / n); };
const lineThrough = (X, t, S) => { S = S || 9; const out = []; for (let i = 0; i <= 300; i++) out.push(H.expMap(X, t, -S + 2 * S * i / 300)); return out; };
const rayFrom = (X, t, S) => { S = S || 9; const out = []; for (let i = 0; i <= 200; i++) out.push(H.expMap(X, t, S * i / 200)); return out; };
const turnUp = (X, t, a, ref) => { const r1 = H.rotateTangent(X, t, a), r2 = H.rotateTangent(X, t, -a); return ref(H.expMap(X, r1, 0.05)) ? r1 : r2; };

/* two rays from the ends of a segment of length L, at angles al (at the left end) and be (at the right end), upwards */
function twoRaysH(L, al, be) {
  const Dp = H.expMap(O, [-1, 0, 0], L / 2), Ep = H.expMap(O, EX, L / 2);
  const tD = turnUp(Dp, H.tangentTo(Dp, Ep), al, X => X[1] > 0), tE = turnUp(Ep, H.tangentTo(Ep, Dp), be, X => X[1] > 0);
  const N1 = unitN(H.mcross(Dp, H.expMap(Dp, tD, 1))), N2 = unitN(H.mcross(Ep, H.expMap(Ep, tE, 1)));
  const rel = H.relation(N1, N2);
  let F = null;
  if (rel.kind === "meet") {
    // the lines meet once; it counts only if the point is ahead on both rays
    const X = rel.X, ahead = (P, t) => H.mink(H.tangentTo(P, X), t) > 0;
    if (ahead(Dp, tD) && ahead(Ep, tE)) F = X;
  }
  return { Dp, Ep, tD, tE, rel, F };
}
function twoRaysE(L, al, be) {
  const D = [-L / 2, 0], Ep = [L / 2, 0], u = [Math.cos(al), Math.sin(al)], v = [-Math.cos(be), Math.sin(be)];
  const s = al + be < Math.PI - 1e-9 ? L * Math.sin(be) / Math.sin(al + be) : null;
  return { D, E: Ep, u, v, F: s == null ? null : [D[0] + s * u[0], D[1] + s * u[1]] };
}

/* ---------------- statements ---------------- */
function compute() {
  const Cc = hview.colours(), hs = { grid: false, curves: [], points: [], ideals: [], marks: [] }, es = { fit: [], lines: [], rays: [], segs: [], points: [], arcs: [], rights: [], fills: [] };
  const lab = (text, X, color) => hs.marks.push({ draw: (ctx, V) => V.label(text, V.toS(X), color, 6, 4) });
  let rE = "", rH = "", holdsE = true, holdsH = false;
  const s = st.stmt;
  if (s === "P1") {
    const th = st.theta / DEG, d = st.d;
    // Euclid
    es.fit = [[-2.2, -0.3], [2.2, d + 0.5]];
    es.lines.push({ p: [0, 0], dir: [1, 0], color: Cc.ink, width: 2.4 }, { p: [0, d], dir: [1, 0], color: Cc.accent, width: 2 });
    es.segs.push({ a: [0, d], b: [0, 0], color: Cc.ink, width: 1.2, dash: [5, 4] });
    const dir = [Math.sin(th), -Math.cos(th)];
    es.lines.push({ p: [0, d], dir, color: Cc.warm, width: 2.2 });
    es.points.push({ p: [0, d], name: "P" }, { p: [0, 0], name: "F", r: 3 });
    const xE = th < Math.PI / 2 - 1e-9 ? d * Math.tan(th) : null;
    if (xE != null && Math.abs(xE) < 1e3) es.points.push({ p: [xE, 0], name: "X", color: Cc.warm, r: 3.5 });
    rE = th < Math.PI / 2 - 1e-9 ? `m meets ℓ at distance ${fmt(Math.hypot(xE, d), 2)} from P. Only θ = 90° gives a parallel: <b>exactly one</b>.` : th > Math.PI / 2 + 1e-9 ? "m meets ℓ on the other side of PF." : "θ = 90°: m is <b>the</b> parallel.";
    // Lobachevsky
    const Nl = unitN(H.mcross(H.fromDisk([-0.5, 0]), H.fromDisk([0.5, 0])));
    const P = H.expMap(O, EY, d), tF = H.tangentTo(P, O);
    const tm = turnUp(P, tF, th, X => X[0] > 0);
    const Nm = unitN(H.mcross(P, H.expMap(P, tm, 1))), rel = H.relation(Nm, Nl), Pi = H.Pi(d, 1);
    hs.curves.push({ pts: H.lineFromNormal(Nl), color: Cc.ink, width: 2.4 });
    hs.curves.push({ pts: lineThrough(P, H.tangentToIdeal(P, 0)), color: Cc.accent, width: 2 }, { pts: lineThrough(P, H.tangentToIdeal(P, Math.PI)), color: Cc.accent, width: 2 });
    hs.curves.push({ pts: H.segment(P, O), color: Cc.ink, width: 1.2, dash: true });
    hs.curves.push({ pts: lineThrough(P, tm), color: Cc.warm, width: 2.2 });
    hs.points.push({ X: P, name: "P" }, { X: O, name: "F", r: 3 });
    if (rel.kind === "meet" && st.theta < 90) hs.points.push({ X: rel.X, name: "X", color: Cc.warm, r: 3.5 });
    lab("ℓ", H.fromDisk([0.62, -0.05]), Cc.ink); lab("m", H.expMap(P, tm, 1), Cc.warm);
    rH = `Π(d) = ${fdeg(Pi)}: m meets ℓ only when θ &lt; Π(d). ${th < Pi - 1e-9 ? "Here it does." : "Here it <b>does not</b>."} Every θ between Π(d) and 180° − Π(d) gives a line through P that misses ℓ: <b>infinitely many</b> parallels.`;
    holdsH = false;
  }
  if (s === "P2") {
    const A = st.A, B = st.B, C = st.C, a = H.distL(B, C), b = H.distL(C, A), c = H.distL(A, B);
    const al = H.angleAt(A, B, C), be = H.angleAt(B, C, A), ga = H.angleAt(C, A, B), sum = al + be + ga;
    [[A, B], [B, C], [C, A]].forEach(([X, Y]) => hs.curves.push({ pts: H.segment(X, Y, 100), color: Cc.accent, width: 2.6 }));
    [["A", A], ["B", B], ["C", C]].forEach(([n, X]) => hs.points.push({ id: n, X, name: n, drag: true }));
    // the Euclidean triangle with the same sides
    const Ae = [0, 0], Be = [c, 0], cx = (b * b + c * c - a * a) / (2 * c), Ce = [cx, Math.sqrt(Math.max(0, b * b - cx * cx))];
    es.fit = [Ae, Be, Ce]; es.fills.push({ pts: [Ae, Be, Ce], color: Cc.accent });
    es.segs.push({ a: Ae, b: Be, color: Cc.accent, width: 2.6 }, { a: Be, b: Ce, color: Cc.accent, width: 2.6 }, { a: Ce, b: Ae, color: Cc.accent, width: 2.6 });
    es.points.push({ p: Ae, name: "A" }, { p: Be, name: "B" }, { p: Ce, name: "C" });
    const ea = Math.acos((b * b + c * c - a * a) / (2 * b * c)), eb = Math.acos((a * a + c * c - b * b) / (2 * a * c));
    rE = `Sides ${fmt(a, 2)}, ${fmt(b, 2)}, ${fmt(c, 2)}: angles ${fdeg(ea)}, ${fdeg(eb)}, ${fdeg(Math.PI - ea - eb)}, sum <b>180°</b>.`;
    rH = `The same sides: angles ${fdeg(al)}, ${fdeg(be)}, ${fdeg(ga)}, sum <b>${fdeg(sum, 2)}</b>, less than 180° by the defect ${fdeg(Math.PI - sum, 2)}.`;
  }
  if (s === "P3" || s === "E5") {
    const L = s === "P3" ? st.L : st.ed, al = (s === "P3" ? st.al : st.ea) / DEG, be = (s === "P3" ? st.be : st.eb) / DEG;
    const e = twoRaysE(L, al, be), h = twoRaysH(L, al, be);
    // Euclid
    es.fit = e.F ? [e.D, e.E, e.F] : [e.D, e.E, [0, L]];
    if (e.F) es.fills.push({ pts: [e.D, e.E, e.F], color: Cc.accent });
    es.segs.push({ a: e.D, b: e.E, color: Cc.ink, width: 2.4 });
    es.rays.push({ p: e.D, dir: e.u, color: Cc.warm, width: 2 }, { p: e.E, dir: e.v, color: Cc.warm, width: 2 });
    const n1 = s === "P3" ? ["D", "E"] : ["P", "Q"];
    es.points.push({ p: e.D, name: n1[0] }, { p: e.E, name: n1[1] });
    if (e.F) es.points.push({ p: e.F, name: "F", color: Cc.warm, r: 3.5 });
    // Lobachevsky
    hs.curves.push({ pts: H.segment(h.Dp, h.Ep), color: Cc.ink, width: 2.4 });
    hs.curves.push({ pts: rayFrom(h.Dp, h.tD), color: Cc.warm, width: 2 }, { pts: rayFrom(h.Ep, h.tE), color: Cc.warm, width: 2 });
    hs.curves.push({ pts: arcPts(h.Dp, H.tangentTo(h.Dp, h.Ep), h.tD, 0.18), color: Cc.warm, width: 1.4 }, { pts: arcPts(h.Ep, H.tangentTo(h.Ep, h.Dp), h.tE, 0.2), color: Cc.warm, width: 1.4 });
    hs.points.push({ X: h.Dp, name: n1[0] }, { X: h.Ep, name: n1[1] });
    if (h.F) { hs.points.push({ X: h.F, name: "F", color: Cc.warm, r: 3.5 }); hs.curves.push({ pts: [...H.segment(h.Dp, h.F), ...H.segment(h.F, h.Ep)], color: Cc.accent, width: 1 }); }
    if (s === "P3") {
      const gE = Math.PI - al - be;
      rE = e.F ? `The rays meet at F with angle ${fdeg(gE)}, whatever the length L: triangles DEF of every size are similar. Wallis's postulate <b>holds</b>.` : "α + β ≥ 180°: no triangle.";
      rH = h.F ? `The rays meet at F with angle <b>${fdeg(H.angleAt(h.F, h.Dp, h.Ep))}</b>, not ${fdeg(gE)}, and it depends on L: make L longer and it shrinks. A triangle with these angles exists for one size only, so similar triangles of different sizes do not exist.` :
        `<b>The rays do not meet</b> (${h.rel.kind === "limiting" ? "they are limiting parallel" : "they diverge"}): on a segment this long there is no triangle at all with the angles α and β at its ends.`;
    } else {
      const sum = (st.ea + st.eb);
      rE = sum < 180 ? `α + β = ${fmt(sum, 0)}° &lt; 180°: the lines meet above PQ, at F. Euclid's postulate <b>holds</b>.` : `α + β = ${fmt(sum, 0)}° ≥ 180°: they do not meet above PQ, as the postulate allows.`;
      rH = sum >= 180 ? `α + β ≥ 180°: the lines do not meet above PQ, as in Euclid's plane.` : h.F ? `α + β = ${fmt(sum, 0)}° &lt; 180° and the lines meet, at F. Make PQ longer or the angles larger: they stop meeting.` :
        `α + β = ${fmt(sum, 0)}° &lt; 180°, and still <b>the lines do not meet</b> on that side: Euclid's fifth postulate fails.`;
    }
  }
  if (s === "P4") {
    const a = st.a, b = st.b;
    // Euclid: a rectangle
    const R = [[0, 0], [a, 0], [a, b], [0, b]];
    es.fit = R; es.fills.push({ pts: R, color: Cc.accent });
    for (let i = 0; i < 4; i++) es.segs.push({ a: R[i], b: R[(i + 1) % 4], color: Cc.accent, width: 2.6 });
    [["A", 0], ["B", 1], ["C", 2], ["D", 3]].forEach(([n, i]) => es.points.push({ p: R[i], name: n }));
    es.rights.push({ p: R[0], u: [1, 0], v: [0, 1] }, { p: R[1], u: [-1, 0], v: [0, 1] }, { p: R[2], u: [-1, 0], v: [0, -1] }, { p: R[3], u: [1, 0], v: [0, -1] });
    rE = "The perpendiculars at B and D meet at C at a right angle: <b>a rectangle</b>.";
    // Lobachevsky: the Lambert quadrilateral
    const Bp = H.expMap(O, EX, a), Dp = H.expMap(O, EY, b);
    const uB = turnUp(Bp, H.tangentTo(Bp, O), Math.PI / 2, X => X[1] > 0), uD = turnUp(Dp, H.tangentTo(Dp, O), Math.PI / 2, X => X[0] > 0);
    const rel = H.relation(unitN(H.mcross(Bp, H.expMap(Bp, uB, 1))), unitN(H.mcross(Dp, H.expMap(Dp, uD, 1))));
    hs.curves.push({ pts: H.segment(O, Bp), color: Cc.accent, width: 2.6 }, { pts: H.segment(O, Dp), color: Cc.accent, width: 2.6 });
    hs.points.push({ X: O, name: "A" }, { X: Bp, name: "B" }, { X: Dp, name: "D" });
    if (rel.kind === "meet") {
      const Cp = rel.X, phi = H.angleAt(Cp, Bp, Dp);
      hs.curves.push({ pts: H.segment(Bp, Cp), color: Cc.accent, width: 2.6 }, { pts: H.segment(Dp, Cp), color: Cc.accent, width: 2.6 });
      hs.curves.push({ pts: arcPts(Cp, H.tangentTo(Cp, Bp), H.tangentTo(Cp, Dp), 0.15), color: Cc.warm, width: 1.6 });
      hs.points.push({ X: Cp, name: "C" });
      rH = `The fourth angle is <b>${fdeg(phi, 2)}</b>, acute (cos φ = sinh a · sinh b). No choice of a and b gives 90°: <b>no rectangle</b>.`;
    } else {
      hs.curves.push({ pts: rayFrom(Bp, uB), color: Cc.warm, width: 2 }, { pts: rayFrom(Dp, uD), color: Cc.warm, width: 2 });
      rH = "The perpendiculars at B and D <b>never meet</b>: there is not even a fourth vertex, let alone a fourth right angle.";
    }
    [[O, EX, EY], [Bp, H.tangentTo(Bp, O), uB], [Dp, H.tangentTo(Dp, O), uD]].forEach(([X, u, v]) => hs.curves.push({ pts: rightMark(X, u, v, 0.1), color: Cc.ink, width: 1.1 }));
  }
  return { hs, es, rE, rH };
}

function summary() {
  const rows = [["(P1) one parallel through a point", "exactly one", "infinitely many"], ["(P2) angle sum of a triangle", "180°", "less than 180°"], ["(P3) similar triangles of any size", "exist", "do not exist"], ["(P4) a rectangle", "exists", "does not exist"], ["Euclid's fifth postulate", "holds", "fails"]];
  $("summary").innerHTML = `<table class="tbl"><tr><th>statement</th><th>Euclid</th><th>Lobachevsky</th></tr>${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join("")}</table><p style="color:var(--muted);font-size:.8rem;margin:.5rem 0 0">In absolute geometry the five are equivalent, so they hold or fail together.</p>`;
}

let raf = 0;
function update() {
  if (raf) return;
  raf = requestAnimationFrame(() => {
    raf = 0; const r = compute();
    hview.draw(r.hs); edraw(r.es);
    // labels on the Euclidean canvas
    const S = p => [E.ox + p[0] * E.s, E.oy - p[1] * E.s];
    r.es.points.forEach(p => { if (p.name) elabel(p.name, S(p.p), p.color); });
    $("readout").innerHTML = `<p style="margin:0 0 .5rem"><b>Euclid's plane.</b> ${r.rE}</p><p style="margin:0"><b>Lobachevsky plane.</b> ${r.rH}</p>`;
  });
}

/* ---------------- controls ---------------- */
function slider(id, label, min, max, step, value, unit) {
  return `<div class="slider"><label for="s-${id}">${label}</label><input id="s-${id}" data-p="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"><output>${fmt(+value, unit ? 0 : 2)}${unit || ""}</output></div>`;
}
function buildParams() {
  const s = st.stmt; let h = "";
  if (s === "P1") h = slider("d", "distance d = PF", 0.05, 2.5, 0.01, st.d) + slider("theta", "angle θ of m with PF", 1, 179, 0.5, st.theta, "°");
  if (s === "P3") h = slider("al", "angle α at D", 5, 150, 1, st.al, "°") + slider("be", "angle β at E", 5, 150, 1, st.be, "°") + slider("L", "length L = DE", 0.05, 3, 0.01, st.L);
  if (s === "P4") h = slider("a", "AB = a", 0.05, 1.8, 0.01, st.a) + slider("b", "AD = b", 0.05, 1.8, 0.01, st.b);
  if (s === "E5") h = slider("ea", "angle α at P", 5, 175, 1, st.ea, "°") + slider("eb", "angle β at Q", 5, 175, 1, st.eb, "°") + slider("ed", "length PQ", 0.05, 3, 0.01, st.ed);
  $("params").innerHTML = h;
  $("params").querySelectorAll("input").forEach(inp => inp.addEventListener("input", () => {
    st[inp.dataset.p] = +inp.value; inp.nextElementSibling.textContent = fmt(+inp.value, inp.step >= 0.5 ? (inp.step >= 1 ? 0 : 1) : 2) + (inp.step >= 0.5 ? "°" : ""); update();
  }));
}
function setStmt(s) {
  st.stmt = s;
  document.querySelectorAll("#stmts [data-s]").forEach(b => b.setAttribute("aria-pressed", b.dataset.s === s));
  $("stmtText").textContent = STMTS[s].text; $("hint").textContent = STMTS[s].hint;
  buildParams(); update();
}
$("stmts").innerHTML = Object.entries(STMTS).map(([id, m]) => `<button type="button" class="chip" data-s="${id}">${m.name}</button>`).join("");
$("stmts").querySelectorAll("[data-s]").forEach(b => b.onclick = () => setStmt(b.dataset.s));
function setModel(m) { document.querySelectorAll("#models [data-m]").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === m)); hview.setModel(m); update(); }
document.querySelectorAll("#models [data-m]").forEach(b => b.onclick = () => setModel(b.dataset.m));

const EXPS = [
  { t: "Infinitely many parallels", d: "θ between Π(d) and 90°: on the left m meets ℓ, on the right it does not.", go() { st.d = 0.9; st.theta = 70; setStmt("P1"); } },
  { t: "Close to ℓ, almost Euclid", d: "A small distance d: Π(d) is close to 90° and the two pictures nearly agree.", go() { st.d = 0.08; st.theta = 84; setStmt("P1"); } },
  { t: "The same sides, different angles", d: "Drag the corners apart: the Euclidean triangle keeps 180°, the hyperbolic one loses more and more.", go() { st.A = H.fromDisk([-0.6, -0.4]); st.B = H.fromDisk([0.7, -0.3]); st.C = H.fromDisk([0.0, 0.72]); setStmt("P2"); } },
  { t: "Wallis: enlarge the triangle", d: "Keep α and β, make DE longer: on the left the third angle stays, on the right it shrinks and then the rays stop meeting.", go() { st.al = 55; st.be = 50; st.L = 2.2; setStmt("P3"); } },
  { t: "Look for a rectangle", d: "Try every a and b: the fourth angle is always acute, and for long sides there is no fourth vertex.", go() { st.a = 0.8; st.b = 0.9; setStmt("P4"); } },
  { t: "Euclid's fifth postulate fails", d: "α + β = 150° < 180° on a long transversal, and still the lines never meet above it.", go() { st.ea = 75; st.eb = 75; st.ed = 2.5; setStmt("E5"); } }
];
$("exps").innerHTML = EXPS.map((e, i) => `<li><button type="button" data-e="${i}"><b>${e.t}</b><span>${e.d}</span></button></li>`).join("");
$("exps").querySelectorAll("button").forEach(b => b.onclick = () => { EXPS[+b.dataset.e].go(); document.querySelector(".stage").scrollIntoView({ behavior: "smooth", block: "nearest" }); });

new ResizeObserver(() => { elayout(); update(); }).observe(ecv);
new MutationObserver(() => update()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
elayout(); summary(); setModel("disk"); setStmt("P1");
if (window.renderMathInElement) window.renderMathInElement($("theory"), { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }] });
window.__lab8 = { st, EXPS, setStmt, setModel, update, twoRaysH, twoRaysE };
