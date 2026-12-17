/* Hyperbolic plane with K = -1, stored on the hyperboloid L: x^2 + y^2 - t^2 = -1, t > 0.
   A point is an array [x, y, t]. Conversions to the Poincaré disk, the Klein disk and the
   upper half-plane, and the four distance formulas, each from its own model's coordinates. */

export const mink = (a, b) => a[0] * b[0] + a[1] * b[1] - a[2] * b[2];
const lc = (a, s, b, r) => [a[0] * s + b[0] * r, a[1] * s + b[1] * r, a[2] * s + b[2] * r];

/* ---- complex numbers as [re, im] ---- */
export const C = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1]],
  mul: (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]],
  div: (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; },
  conj: a => [a[0], -a[1]],
  abs: a => Math.hypot(a[0], a[1]),
  log: a => [Math.log(Math.hypot(a[0], a[1])), Math.atan2(a[1], a[0])],
  sqrt: a => { const r = Math.hypot(a[0], a[1]); const re = Math.sqrt((r + a[0]) / 2), im = Math.sign(a[1] || 1) * Math.sqrt(Math.max(0, (r - a[0]) / 2)); return [re, im]; }
};

/* ---- models ---- */
export function fromDisk(p) {
  let r2 = p[0] * p[0] + p[1] * p[1];
  if (r2 > 0.99999) { const s = Math.sqrt(0.99999 / r2); p = [p[0] * s, p[1] * s]; r2 = 0.99999; }
  const d = 1 - r2;
  return [2 * p[0] / d, 2 * p[1] / d, (1 + r2) / d];
}
export const toDisk = X => [X[0] / (1 + X[2]), X[1] / (1 + X[2])];
export const toKlein = X => [X[0] / X[2], X[1] / X[2]];
export function fromKlein(u) {
  let r2 = u[0] * u[0] + u[1] * u[1];
  if (r2 > 0.999999) { const s = Math.sqrt(0.999999 / r2); u = [u[0] * s, u[1] * s]; r2 = 0.999999; }
  const t = 1 / Math.sqrt(1 - r2);
  return [u[0] * t, u[1] * t, t];
}
/* Cayley map: disk -> half-plane, w = i (1+z)/(1-z); centre 0 -> i */
export const diskToUHP = z => C.mul([0, 1], C.div([1 + z[0], z[1]], [1 - z[0], -z[1]]));
export const uhpToDisk = w => C.div([w[0], w[1] - 1], [w[0], w[1] + 1]);
export const toUHP = X => diskToUHP(toDisk(X));
export const fromUHP = w => fromDisk(uhpToDisk([w[0], Math.max(1e-6, w[1])]));

/* ---- distances, one per model ---- */
export const distL = (X, Y) => Math.acosh(Math.max(1, X[2] * Y[2] - X[0] * Y[0] - X[1] * Y[1]));
export function distDisk(z, w) {
  const q = C.abs(C.sub(z, w)) / C.abs(C.sub([1, 0], C.mul(C.conj(z), w)));
  return 2 * Math.atanh(Math.min(q, 1 - 1e-16));
}
export function distUHP(z, w) {
  const d2 = (z[0] - w[0]) ** 2 + (z[1] - w[1]) ** 2;
  return Math.acosh(1 + d2 / (2 * z[1] * w[1]));
}
/* Klein: ends A, B of the chord through P, Q (order A, P, Q, B) and the cross-ratio */
export function kleinEnds(P, Q) {
  const d = [Q[0] - P[0], Q[1] - P[1]];
  const a = d[0] * d[0] + d[1] * d[1], b = 2 * (P[0] * d[0] + P[1] * d[1]), c = P[0] * P[0] + P[1] * P[1] - 1;
  const s = Math.sqrt(Math.max(0, b * b - 4 * a * c));
  const t1 = (-b - s) / (2 * a), t2 = (-b + s) / (2 * a);
  return [[P[0] + t1 * d[0], P[1] + t1 * d[1]], [P[0] + t2 * d[0], P[1] + t2 * d[1]]];
}
const e2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function distKlein(P, Q) {
  if (e2(P, Q) < 1e-14) return { d: 0, A: P, B: Q, cr: 1 };
  const [A, B] = kleinEnds(P, Q);
  const cr = (e2(A, P) * e2(Q, B)) / (e2(A, Q) * e2(P, B));
  return { d: 0.5 * Math.abs(Math.log(cr)), A, B, cr };
}

/* ---- geodesics, circles, curves (all as arrays of points of L) ---- */
export function tangentTo(X, Y) {          // unit tangent at X towards Y
  const v = lc(Y, 1, X, mink(X, Y));
  const n = Math.sqrt(Math.max(1e-300, mink(v, v)));
  return [v[0] / n, v[1] / n, v[2] / n];
}
export function segment(X, Y, n) {
  const d = distL(X, Y); n = n || 64;
  if (d < 1e-12) return [X];
  const V = tangentTo(X, Y), out = [];
  for (let i = 0; i <= n; i++) { const s = d * i / n; out.push(lc(X, Math.cosh(s), V, Math.sinh(s))); }
  return out;
}
export function line(X, Y, S, n) {         // the whole line through X and Y, arc length -S..S from X
  S = S || 9; n = n || 360;
  const V = tangentTo(X, Y), out = [];
  for (let i = 0; i <= n; i++) { const s = -S + 2 * S * i / n; out.push(lc(X, Math.cosh(s), V, Math.sinh(s))); }
  return out;
}
export function frame(X) {                  // orthonormal tangent basis at X
  const p = v => lc(v, 1, X, mink(X, v));
  const nz = v => { const n = Math.sqrt(mink(v, v)); return [v[0] / n, v[1] / n, v[2] / n]; };
  const e1 = nz(p([1, 0, 0]));
  let v = p([0, 1, 0]); v = lc(v, 1, e1, -mink(v, e1));
  return [e1, nz(v)];
}
export function circle(Cn, r, n) {
  n = n || 160; const [e1, e2v] = frame(Cn), out = [];
  for (let i = 0; i <= n; i++) {
    const th = 2 * Math.PI * i / n;
    out.push(lc(Cn, Math.cosh(r), lc(e1, Math.cos(th), e2v, Math.sin(th)), Math.sinh(r)));
  }
  return out;
}
/* horocycle through X with ideal centre xi (angle on the boundary of the disk) */
export function horocycle(X, xi, n) {
  n = n || 240;
  const P = toDisk(X), e = [Math.cos(xi), Math.sin(xi)], pe = P[0] * e[0] + P[1] * e[1];
  const rho = (1 + P[0] * P[0] + P[1] * P[1] - 2 * pe) / (2 * (1 - pe));
  const c = [(1 - rho) * e[0], (1 - rho) * e[1]], out = [];
  for (let i = 1; i < n; i++) {             // leave out the point of tangency itself
    const th = xi + 2 * Math.PI * i / n;
    out.push(fromDisk([c[0] + rho * Math.cos(th), c[1] + rho * Math.sin(th)]));
  }
  return { pts: out, rho, c };
}
/* equidistant curve at signed distance h from the line through X, Y */
export function equidistant(X, Y, h, S, n) {
  // normal to the plane through O, X, Y in the Minkowski sense
  const cr = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], -(X[0] * Y[1] - X[1] * Y[0])];
  const nn = Math.sqrt(Math.max(1e-300, mink(cr, cr))), N = [cr[0] / nn, cr[1] / nn, cr[2] / nn];
  return line(X, Y, S, n).map(G => lc(G, Math.cosh(h), N, Math.sinh(h)));
}
/* angle at A of the triangle ABC (true hyperbolic angle) */
export function angleAt(A, B, Cc) {
  const u = tangentTo(A, B), v = tangentTo(A, Cc);
  return Math.acos(Math.max(-1, Math.min(1, mink(u, v))));
}

/* isometry of the disk sending a to b: z -> M_b(M_a^{-1}(z)), M_c(z) = (z + c)/(1 + conj(c) z) */
export function diskMove(a, b) {
  const Minv = z => C.div(C.sub(z, a), C.sub([1, 0], C.mul(C.conj(a), z)));
  const M = z => C.div(C.add(z, b), C.add([1, 0], C.mul(C.conj(b), z)));
  return z => M(Minv(z));
}

/* ---------- lines as planes through the origin (Labs 4 and 5) ---------- */
/* Minkowski cross product: orthogonal (in the Minkowski sense) to a and b */
export function mcross(a, b) {
  const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  return [c[0], c[1], -c[2]];
}
const mnorm = v => Math.sqrt(Math.abs(mink(v, v)));
const scale3 = (v, s) => [v[0] * s, v[1] * s, v[2] * s];
/* unit spacelike normal of the line through X and Y */
export const lineNormal = (X, Y) => scale3(mcross(X, Y), 1 / mnorm(mcross(X, Y)));
/* normal of the line through X towards the ideal point at angle xi */
export const lineNormalIdeal = (X, xi) => { const N = mcross(X, [Math.cos(xi), Math.sin(xi), 1]); return scale3(N, 1 / mnorm(N)); };
/* the point of the hyperboloid on a timelike vector */
export const toL = v => { const n = mnorm(v), s = v[2] < 0 ? -1 : 1; return [s * v[0] / n, s * v[1] / n, s * v[2] / n]; };
/* foot of the perpendicular from P to the line with normal N, and the distance */
export function foot(P, N) {
  const m = mink(P, N);
  return { F: toL([P[0] - m * N[0], P[1] - m * N[1], P[2] - m * N[2]]), d: Math.asinh(Math.abs(m)), side: Math.sign(m) };
}
/* the two ideal ends of the line with normal N, as angles on the boundary of the disk */
export function idealEnds(N) {
  // null vectors v with mink(v, N) = 0: v = (cos a, sin a, 1) with N0 cos a + N1 sin a = N2
  const r = Math.hypot(N[0], N[1]), phi = Math.atan2(N[1], N[0]), c = Math.max(-1, Math.min(1, N[2] / r));
  return [phi + Math.acos(c), phi - Math.acos(c)];
}
/* the line with normal N as points, centred at its point closest to the origin */
export function lineFromNormal(N, S, n) {
  const O = [0, 0, 1], { F } = foot(O, N);
  const V = mcross(N, F), Vn = scale3(V, 1 / mnorm(V));
  S = S || 9; n = n || 360; const out = [];
  for (let i = 0; i <= n; i++) { const s = -S + 2 * S * i / n; out.push(lc(F, Math.cosh(s), Vn, Math.sinh(s))); }
  return out;
}
/* exponential map: the point at distance r from X in the unit tangent direction u */
export const expMap = (X, u, r) => lc(X, Math.cosh(r), u, Math.sinh(r));
/* unit tangent at X towards the ideal point at angle xi */
export function tangentToIdeal(X, xi) {
  const Nn = [Math.cos(xi), Math.sin(xi), 1], v = lc(Nn, 1, X, mink(X, Nn));
  return scale3(v, 1 / mnorm(v));
}
/* rotate the unit tangent u at X by angle a (positive towards n = mcross(X, u)) */
export function rotateTangent(X, u, a) {
  const n = mcross(X, u), nn = scale3(n, 1 / mnorm(n));
  return lc(u, Math.cos(a), nn, Math.sin(a));
}
/* how two lines (normals N1, N2) lie: crossing at an angle, limiting parallel, or ultraparallel at a distance */
export function relation(N1, N2) {
  const c = Math.abs(mink(N1, N2));
  if (c < 1 - 1e-9) return { kind: "meet", angle: Math.acos(c), X: toL(mcross(N1, N2)) };
  if (c <= 1 + 1e-9) return { kind: "limiting" };
  const M = mcross(N1, N2), Mn = scale3(M, 1 / mnorm(M));            // normal of the common perpendicular
  const F1 = toL(mcross(Mn, N1)), F2 = toL(mcross(Mn, N2));
  return { kind: "ultra", dist: Math.acosh(c), F1, F2 };
}
/* centroid of points of L (normalised sum) */
export const centroid = pts => toL(pts.reduce((s, X) => [s[0] + X[0], s[1] + X[1], s[2] + X[2]], [0, 0, 0]));
/* move X along the geodesic from G so that its distance from G is multiplied by f */
export function scaleFrom(G, X, f) {
  const d = distL(G, X); if (d < 1e-12) return X;
  return expMap(G, tangentTo(G, X), d * f);
}
/* angle of parallelism for distance d with Lobachevsky constant k */
export const Pi = (d, k) => 2 * Math.atan(Math.exp(-d / (k || 1)));
