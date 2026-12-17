/* One 2D picture of the hyperbolic plane (K = -1) in a chosen model: Poincaré disk, Klein disk or
   upper half-plane. Used by Labs 4 and 5. The scene is given as curves and points of the
   hyperboloid L (see hyp-math.js); the view maps them to the model and draws them.
   Dragging: points marked drag:true and ideal points (angles on the boundary) call onDrag. */
import * as H from "./hyp-math.js";

export function makeView(canvas, opts) {
  const ctx = canvas.getContext("2d");
  const V = { model: opts.model || "disk", w: 1, h: 1, span: 2.2, scene: null, onDrag: opts.onDrag || (() => {}), onEnd: opts.onEnd || (() => {}) };
  let COL = {};
  const readColours = () => {
    const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue(n).trim();
    COL = { scene: g("--scene"), ink: g("--ink"), muted: g("--muted"), accent: g("--accent"), warm: g("--warm"), rule: g("--rule"), sheet: g("--sheet"), body: g("--f-body"), ui: g("--f-ui") };
  };
  readColours();
  V.colours = () => COL;

  const MODEL = {
    disk: { to: H.toDisk, from: H.fromDisk },
    klein: { to: H.toKlein, from: H.fromKlein },
    uhp: { to: H.toUHP, from: H.fromUHP }
  };
  function layout() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    V.w = r.width; V.h = r.height; canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (V.model === "uhp") { V.sx = Math.min(V.w / (2 * V.span), 0.86 * V.h / (1.5 * V.span)); V.ox = V.w / 2; V.oy = V.h - 0.07 * V.h; }
    else { V.R = 0.45 * Math.min(V.w, V.h); V.ox = V.w / 2; V.oy = V.h / 2; }
  }
  const scr = q => V.model === "uhp" ? [V.ox + q[0] * V.sx, V.oy - q[1] * V.sx] : [V.ox + q[0] * V.R, V.oy - q[1] * V.R];
  const unscr = s => V.model === "uhp" ? [(s[0] - V.ox) / V.sx, (V.oy - s[1]) / V.sx] : [(s[0] - V.ox) / V.R, (V.oy - s[1]) / V.R];
  const toS = X => scr(MODEL[V.model].to(X));
  /* an ideal point (angle on the disk boundary) on the screen; null if it is infinity of the half-plane */
  function idealS(xi) {
    const z = [Math.cos(xi), Math.sin(xi)];
    if (V.model !== "uhp") return scr(z);
    const w = H.diskToUHP(z); return Math.abs(w[0]) < 1e4 && Number.isFinite(w[0]) ? scr([w[0], 0]) : null;
  }
  V.toS = toS; V.idealS = idealS;

  function path(pts, color, width, dash, alpha) {
    ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash ? (Array.isArray(dash) ? dash : [5, 4]) : []); ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.beginPath(); let pen = false, prev = null;
    const lim = 4 * Math.max(V.w, V.h);
    for (const X of pts) {
      if (!X) { pen = false; continue; }
      const s = toS(X), bad = !Number.isFinite(s[0]) || !Number.isFinite(s[1]) || Math.abs(s[0]) > lim || Math.abs(s[1]) > lim;
      if (bad || (prev && Math.hypot(s[0] - prev[0], s[1] - prev[1]) > 0.5 * Math.max(V.w, V.h))) { pen = false; prev = bad ? null : s; if (bad) continue; }
      if (!pen) { ctx.moveTo(s[0], s[1]); pen = true; } else ctx.lineTo(s[0], s[1]);
      prev = s;
    }
    ctx.stroke(); ctx.restore();
  }
  function fill(pts, color, alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.beginPath();
    pts.forEach((X, i) => { const s = toS(X); if (i === 0) ctx.moveTo(s[0], s[1]); else ctx.lineTo(s[0], s[1]); });
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function dot(s, color, r, ring) {
    ctx.beginPath(); ctx.arc(s[0], s[1], r, 0, 2 * Math.PI);
    if (ring) { ctx.fillStyle = COL.sheet; ctx.fill(); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke(); } else { ctx.fillStyle = color; ctx.fill(); }
  }
  /* a label in a small rounded box (as in Lab 1) */
  function label(text, s, color, dx, dy) {
    ctx.font = `italic 400 14px ${COL.body}`;
    const w = ctx.measureText(text).width + 10, h = 19, x = s[0] + (dx == null ? 8 : dx), y = s[1] + (dy == null ? -26 : dy);
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, 5); else ctx.rect(x, y, w, h);
    ctx.fillStyle = COL.sheet; ctx.globalAlpha = 0.94; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = COL.rule; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = color || COL.ink; ctx.fillText(text, x + 5, y + 14);
  }
  function axes() {
    // the half-plane: the real axis (boundary) and the imaginary axis, with arrows and names
    ctx.strokeStyle = COL.muted; ctx.fillStyle = COL.muted; ctx.lineWidth = 1;
    const head = (x, y, dx, dy) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 8 * dx - 3.5 * dy, y - 8 * dy + 3.5 * dx); ctx.lineTo(x - 8 * dx + 3.5 * dy, y - 8 * dy - 3.5 * dx); ctx.closePath(); ctx.fill(); };
    ctx.beginPath(); ctx.moveTo(V.ox, V.oy); ctx.lineTo(V.ox, 18); ctx.stroke();
    head(V.w - 4, V.oy, 1, 0); head(V.ox, 14, 0, -1);
    ctx.font = `italic 400 14px ${COL.body}`; ctx.fillStyle = COL.ink;
    ctx.fillText("x", V.w - 14, V.oy - 8); ctx.fillText("y", V.ox + 8, 20);
    ctx.font = `11px ${COL.ui}`; ctx.fillStyle = COL.muted;
    const stp = V.span > 12 ? 10 : V.span > 6 ? 5 : V.span > 3 ? 2 : 1;
    for (let x = -Math.floor(V.span / stp) * stp; x <= V.span; x += stp) { if (x === 0) continue; const s = scr([x, 0]); ctx.fillText(String(x).replace("-", "−"), s[0] - 3, V.oy + 13); }
  }
  const GRID = (() => { const out = [], O = [0, 0, 1]; for (let k = 0; k < 6; k++) { const a = Math.PI * k / 6; out.push(H.line(O, H.fromDisk([0.5 * Math.cos(a), 0.5 * Math.sin(a)]), 9, 200)); } for (const r of [1, 2, 3]) out.push(H.circle(O, r, 160)); return out; })();

  V.draw = function (scene) {
    if (scene) V.scene = scene; scene = V.scene; if (!scene) return;
    ctx.clearRect(0, 0, V.w, V.h);
    ctx.fillStyle = COL.sheet; ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.4;
    if (V.model === "uhp") { ctx.fillRect(0, 0, V.w, V.oy); ctx.beginPath(); ctx.moveTo(0, V.oy); ctx.lineTo(V.w, V.oy); ctx.stroke(); axes(); }
    else { ctx.beginPath(); ctx.arc(V.ox, V.oy, V.R, 0, 2 * Math.PI); ctx.fill(); ctx.stroke(); }
    if (scene.grid) GRID.forEach(g => path(g, COL.rule, 1));
    (scene.fills || []).forEach(f => fill(f.pts, f.color || COL.accent, f.alpha == null ? 0.12 : f.alpha));
    (scene.curves || []).forEach(c => path(c.pts, c.color || COL.accent, c.width || 2, c.dash, c.alpha));
    (scene.marks || []).forEach(m => m.draw && m.draw(ctx, V));
    (scene.ideals || []).forEach(p => { const s = idealS(p.xi); if (!s) { if (p.name) label(p.name + " = ∞", [V.w - 70, 30], p.color || COL.warm); return; } dot(s, p.color || COL.warm, 5, true); if (p.name) label(p.name, s, p.color || COL.warm); });
    (scene.points || []).forEach(p => { const s = toS(p.X); dot(s, p.color || COL.ink, p.r || 4.5, p.ring); if (p.name) label(p.name, s, p.color || COL.ink, p.dx, p.dy); });
  };
  V.setModel = function (m) { V.model = m; fit(); layout(); V.draw(); };
  /* in the half-plane, zoom out so that all points of the scene are visible */
  function fit() {
    if (V.model !== "uhp" || !V.scene) return;
    let span = 2.2;
    (V.scene.points || []).forEach(p => { const w = H.toUHP(p.X); span = Math.max(span, 1.15 * Math.abs(w[0]), 1.15 * w[1] / 1.5); });
    V.span = Math.min(span, 40);
  }
  V.refit = () => { const old = V.span; fit(); if (Math.abs(old - V.span) > 1e-9) layout(); V.draw(); };

  /* ---- dragging ---- */
  let drag = null;
  function hit(s) {
    const sc = V.scene; if (!sc) return null;
    let best = null, bd = 14;
    (sc.points || []).forEach(p => { if (!p.drag) return; const q = toS(p.X), d = Math.hypot(q[0] - s[0], q[1] - s[1]); if (d < bd) { bd = d; best = { kind: "pt", id: p.id }; } });
    (sc.ideals || []).forEach(p => { if (!p.drag) return; const q = idealS(p.xi); if (!q) return; const d = Math.hypot(q[0] - s[0], q[1] - s[1]); if (d < bd + 2) { bd = d; best = { kind: "ideal", id: p.id }; } });
    return best;
  }
  const pos = ev => { const r = canvas.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  canvas.addEventListener("pointerdown", ev => { const h = hit(pos(ev)); if (!h) return; drag = h; canvas.setPointerCapture(ev.pointerId); canvas.classList.add("drag"); });
  canvas.addEventListener("pointermove", ev => {
    const s = pos(ev);
    if (!drag) { canvas.classList.toggle("over", !!hit(s)); return; }
    const q = unscr(s);
    if (drag.kind === "ideal") {
      const z = V.model === "uhp" ? H.uhpToDisk([q[0], 0]) : q;
      V.onDrag(drag.id, Math.atan2(z[1], z[0]));
    } else {
      if (V.model === "disk") { const n = Math.hypot(q[0], q[1]); if (n > 0.985) { q[0] *= 0.985 / n; q[1] *= 0.985 / n; } }
      if (V.model === "klein") { const n = Math.hypot(q[0], q[1]); if (n > 0.9995) { q[0] *= 0.9995 / n; q[1] *= 0.9995 / n; } }
      if (V.model === "uhp") q[1] = Math.max(0.02, q[1]);
      V.onDrag(drag.id, MODEL[V.model].from(q));
    }
  });
  const end = () => { if (drag) { drag = null; canvas.classList.remove("drag"); V.onEnd(); V.refit(); } };
  canvas.addEventListener("pointerup", end); canvas.addEventListener("pointercancel", end);

  new ResizeObserver(() => { layout(); V.draw(); }).observe(canvas);
  const retheme = () => { readColours(); V.draw(); };
  new MutationObserver(retheme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", retheme); } catch (e) {}
  layout();
  V.label = label; V.dot = dot; V.path = path;
  return V;
}

/* angle arc at X between unit tangents u and v (drawn as points of L at distance r) */
export function arcPts(X, u, v, r, n) {
  n = n || 24;
  const c = Math.max(-1, Math.min(1, H.mink(u, v))), ang = Math.acos(c);
  const w = [v[0] - c * u[0], v[1] - c * u[1], v[2] - c * u[2]], wn = Math.sqrt(Math.max(1e-300, H.mink(w, w))), e = [w[0] / wn, w[1] / wn, w[2] / wn];
  const out = [];
  for (let i = 0; i <= n; i++) { const t = ang * i / n; out.push(H.expMap(X, [u[0] * Math.cos(t) + e[0] * Math.sin(t), u[1] * Math.cos(t) + e[1] * Math.sin(t), u[2] * Math.cos(t) + e[2] * Math.sin(t)], r)); }
  return out;
}
/* right-angle mark at X between unit tangents u and v */
export function rightMark(X, u, v, r) {
  const a = H.expMap(X, u, r), b = H.expMap(X, v, r);
  const w = [u[0] + v[0], u[1] + v[1], u[2] + v[2]], wn = Math.sqrt(H.mink(w, w));
  const m = H.expMap(X, [w[0] / wn, w[1] / wn, w[2] / wn], r * Math.SQRT2);
  return [a, m, b];
}
