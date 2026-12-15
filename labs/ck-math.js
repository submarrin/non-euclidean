/* Lab 3: the Cayley–Klein plane of curvature K, drawn in one affine chart.
   A point p = (x, y) is the projective point (x : y : 1). The absolute is the conic
       K (x^2 + y^2) + z^2 = 0,
   real (a circle of radius 1/sqrt(-K)) for K < 0, imaginary for K > 0, and for K = 0 the line
   z = 0 at infinity counted twice. Bilinear form B(p, q) = 1 + K p.q. Lines of the geometry are
   the straight lines of the chart, for every K. K < 0: the Klein model of the hyperbolic plane of
   curvature K. K > 0: the gnomonic chart of a sphere of radius 1/sqrt(K) (elliptic plane). */

import { C } from "./hyp-math.js";
export { C };

const dot = (p, q) => p[0] * q[0] + p[1] * q[1];
const crs = (p, q) => p[0] * q[1] - p[1] * q[0];
export const w = (K, p) => 1 + K * dot(p, p);            // B(p, p)
export const B = (K, p, q) => 1 + K * dot(p, q);
export const inside = (K, p) => K >= 0 || w(K, p) > 1e-12;

/* distance, stable as K -> 0 (where it becomes |p - q|) */
export function dist(K, p, q) {
  const dx = p[0] - q[0], dy = p[1] - q[1], cr = crs(p, q);
  const N = dx * dx + dy * dy + K * cr * cr, ww = w(K, p) * w(K, q), b = B(K, p, q);
  if (Math.abs(K) < 1e-12) return Math.sqrt(dx * dx + dy * dy);
  const r = Math.sqrt(Math.abs(K));
  if (K > 0) return Math.atan2(r * Math.sqrt(Math.max(0, N)), b) / r;   // in [0, pi R)
  if (!(ww > 0)) return Infinity;
  return Math.asinh(Math.sqrt(Math.max(0, -K * N / ww))) / r;
}

/* the line through p and q meets the absolute at p + t (q - p) with t = t1, t2 (complex) */
export function absoluteMeet(K, p, q) {
  const d = [q[0] - p[0], q[1] - p[1]];
  const a = K * dot(d, d), b = 2 * K * dot(p, d), c = w(K, p);
  if (Math.abs(a) < 1e-14) return null;                    // K = 0: only at infinity
  const disc = b * b - 4 * a * c;
  if (disc >= 0) {                                         // A on the side of P (t1 < t2), B beyond Q
    const s = Math.sqrt(disc), u = (-b - s) / (2 * a), v = (-b + s) / (2 * a);
    return { real: true, t1: [Math.min(u, v), 0], t2: [Math.max(u, v), 0], disc };
  }
  const s = Math.sqrt(-disc);
  return { real: false, t1: [-b / (2 * a), -s / (2 * a)], t2: [-b / (2 * a), s / (2 * a)], disc };
}
/* cross-ratio (0, 1; t1, t2) = (0 - t1)(1 - t2) / ((0 - t2)(1 - t1)), and the distance from it */
export function crossRatioDist(K, p, q) {
  const m = absoluteMeet(K, p, q);
  if (!m) return null;
  const { t1, t2 } = m;
  const cr = C.div(C.mul([-t1[0], -t1[1]], [1 - t2[0], -t2[1]]), C.mul([-t2[0], -t2[1]], [1 - t1[0], -t1[1]]));
  const L = C.log(cr);
  return { meet: m, cr, d: C.abs(L) / (2 * Math.sqrt(Math.abs(K))) };
}

/* the Riemannian metric of the chart at a: g(u,v) = u.v / w - K (a.u)(a.v) / w^2 */
export function g(K, a, u, v) { const ww = w(K, a); return dot(u, v) / ww - K * dot(a, u) * dot(a, v) / (ww * ww); }
export function angle(K, a, b, c) {
  const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - a[0], c[1] - a[1]];
  const x = g(K, a, u, v) / Math.sqrt(g(K, a, u, u) * g(K, a, v, v));
  return Math.acos(Math.max(-1, Math.min(1, x)));
}
/* Laguerre: the two tangents from a to the absolute (isotropic directions, slopes m1, m2)
   and the angle between the lines ab, ac as (1/2)|ln cross-ratio| */
export function laguerre(K, a, b, c) {
  const ww = w(K, a);
  const A2 = ww - K * a[1] * a[1], A1 = -2 * K * a[0] * a[1], A0 = ww - K * a[0] * a[0];
  const disc = A1 * A1 - 4 * A2 * A0;
  const sq = disc >= 0 ? [Math.sqrt(disc), 0] : [0, Math.sqrt(-disc)];
  const m1 = C.div(C.add([-A1, 0], sq), [2 * A2, 0]), m2 = C.div(C.sub([-A1, 0], sq), [2 * A2, 0]);
  const slope = (x, y) => [(y[1] - x[1]) / (Math.abs(y[0] - x[0]) < 1e-12 ? 1e-12 : (y[0] - x[0])), 0];
  const mb = slope(a, b), mc = slope(a, c);
  const cr = C.div(C.mul(C.sub(mb, m1), C.sub(mc, m2)), C.mul(C.sub(mb, m2), C.sub(mc, m1)));
  return { m1, m2, cr, theta: C.abs(C.log(cr)) / 2, real: disc >= 0 };
}
export function area(K, A, Bp, Cp) {
  if (Math.abs(K) < 1e-9) return Math.abs(crs([Bp[0] - A[0], Bp[1] - A[1]], [Cp[0] - A[0], Cp[1] - A[1]])) / 2;
  const s = angle(K, A, Bp, Cp) + angle(K, Bp, Cp, A) + angle(K, Cp, A, Bp);
  return (s - Math.PI) / K;
}

/* circle of centre o and radius rho: along each ray from o, the point at distance rho */
export function circle(K, o, rho, n) {
  n = n || 240; const out = [];
  for (let i = 0; i <= n; i++) {
    const th = 2 * Math.PI * i / n, e = [Math.cos(th), Math.sin(th)];
    // largest s along the ray that stays in the plane (inside the absolute when K < 0)
    let smax = 1e4;
    if (K < 0) { const a = K, b = 2 * K * dot(o, e), c = w(K, o); smax = (-b - Math.sqrt(b * b - 4 * a * c)) / (2 * a); }
    const f = s => dist(K, o, [o[0] + s * e[0], o[1] + s * e[1]]) - rho;
    if (f(smax * 0.999999) < 0) { out.push(null); continue; }   // the circle goes beyond the chart here
    let lo = 0, hi = smax * 0.999999;
    for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; }
    out.push([o[0] + lo * e[0], o[1] + lo * e[1]]);
  }
  return out;
}
/* the conic of that circle: B(o,x)^2 - q B(o,o) B(x,x) = 0, q = cos^2 (K>0) or cosh^2 (K<0) of sqrt|K| rho.
   Returns coefficients of a x^2 + b xy + c y^2 + d x + e y + f = 0. */
export function circleConic(K, o, rho) {
  const r = Math.sqrt(Math.abs(K));
  const q = K > 0 ? Math.cos(r * rho) ** 2 : Math.cosh(r * rho) ** 2, wo = w(K, o);
  return { a: K * K * o[0] * o[0] - q * wo * K, b: 2 * K * K * o[0] * o[1], c: K * K * o[1] * o[1] - q * wo * K,
    d: 2 * K * o[0], e: 2 * K * o[1], f: 1 - q * wo };
}
/* polar of p: the line 1 + K p.x = 0, as {n, c} with n.x = c */
export const polar = (K, p) => ({ n: [K * p[0], K * p[1]], c: -1 });
