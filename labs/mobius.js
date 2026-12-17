/* Lab 6: isometries of the upper half-plane as real 2x2 matrices of determinant 1 (PSL(2,R)),
   reflections as real matrices of determinant -1 acting on the conjugate of z. */
import { C } from "./hyp-math.js";

export const INF = Infinity;
export const mul = (M, N) => [M[0] * N[0] + M[1] * N[2], M[0] * N[1] + M[1] * N[3], M[2] * N[0] + M[3] * N[2], M[2] * N[1] + M[3] * N[3]];
export const inv = M => [M[3], -M[1], -M[2], M[0]];               // for det 1
export const det = M => M[0] * M[3] - M[1] * M[2];
export const tr = M => M[0] + M[3];
export const scale = (M, s) => M.map(x => x * s);
export const normalise = M => { const d = det(M); return scale(M, 1 / Math.sqrt(Math.abs(d))); };

/* z -> (a z + b)/(c z + d) for complex z; z may be [Infinity, 0] for the point infinity */
export function apply(M, z) {
  const [a, b, c, d] = M;
  if (!Number.isFinite(z[0])) return Math.abs(c) < 1e-15 ? [INF, 0] : [a / c, 0];
  const num = [a * z[0] + b, a * z[1]], den = [c * z[0] + d, c * z[1]];
  if (Math.hypot(den[0], den[1]) < 1e-300) return [INF, 0];
  return C.div(num, den);
}
/* reflection (det -1): z -> (a conj(z) + b)/(c conj(z) + d) */
export const applyRefl = (M, z) => apply(M, [z[0], -z[1]]);

/* the one-parameter group through M: M^t (for t = 1 it is M, up to sign) */
export function power(M, t) {
  let T = tr(M), A = M;
  if (T < 0) { A = scale(M, -1); T = -T; }
  const I = [1, 0, 0, 1];
  if (T < 2 - 1e-12) {                       // elliptic: A = cos(p) I + sin(p) N with N^2 = -I
    const p = Math.acos(T / 2), s = Math.sin(p), N = [(A[0] - Math.cos(p)) / s, A[1] / s, A[2] / s, (A[3] - Math.cos(p)) / s];
    return I.map((x, i) => Math.cos(t * p) * x + Math.sin(t * p) * N[i]);
  }
  if (T > 2 + 1e-12) {                       // hyperbolic: A = cosh(p) I + sinh(p) N with N^2 = I
    const p = Math.acosh(T / 2), s = Math.sinh(p), N = [(A[0] - Math.cosh(p)) / s, A[1] / s, A[2] / s, (A[3] - Math.cosh(p)) / s];
    return I.map((x, i) => Math.cosh(t * p) * x + Math.sinh(t * p) * N[i]);
  }
  const N = [A[0] - 1, A[1], A[2], A[3] - 1];  // parabolic: A = I + N with N^2 = 0
  return I.map((x, i) => x + t * N[i]);
}

/* type, fixed points and the number that measures the motion */
export function classify(M) {
  const T = Math.abs(tr(M)), [a, b, c, d] = M;
  const isId = Math.abs(b) < 1e-12 && Math.abs(c) < 1e-12 && Math.abs(a - d) < 1e-12;
  if (isId) return { type: "identity", T };
  // fixed points: c z^2 + (d - a) z - b = 0
  let fixed = [];
  if (Math.abs(c) < 1e-14) {
    fixed.push([INF, 0]);
    if (Math.abs(d - a) > 1e-14) fixed.push([b / (d - a), 0]);
  } else {
    let disc = (d - a) * (d - a) + 4 * b * c;
    if (Math.abs(disc) < 1e-9 * Math.max(1, (d - a) * (d - a))) disc = 0;   // parabolic: a double root on the real line
    if (disc >= 0) { const s = Math.sqrt(disc); fixed.push([(a - d - s) / (2 * c), 0], [(a - d + s) / (2 * c), 0]); }
    else fixed.push([(a - d) / (2 * c), Math.abs(Math.sqrt(-disc) / (2 * c))]);
  }
  if (T < 2 - 1e-9) {
    const p = fixed.find(z => z[1] > 0) || fixed[0];
    // rotation angle from the derivative at the fixed point: T'(p) = 1/(cp + d)^2 = e^{i theta}
    const w = [c * p[0] + d, c * p[1]], theta = -2 * Math.atan2(w[1], w[0]);
    return { type: "elliptic", T, fixed: [p], angle: Math.atan2(Math.sin(theta), Math.cos(theta)) };
  }
  if (T > 2 + 1e-9) {
    // which end attracts: |T'(z)| < 1 there
    const der = z => { if (!Number.isFinite(z[0])) return Math.abs(c) < 1e-14 ? (a * a) : 0; const w = c * z[0] + d; return 1 / (w * w); };
    let [u, v] = fixed; if (der(v) > 1) [u, v] = [v, u];
    return { type: "hyperbolic", T, fixed: [u, v], length: 2 * Math.acosh(T / 2) };
  }
  return { type: "parabolic", T, fixed: [fixed[0]] };
}

/* ---- isometries built from their geometry ---- */
const sq = Math.sqrt;
/* rotation by angle theta about p = x + iy */
export function rotation(p, theta) {
  const [x, y] = p, A = [sq(y), x / sq(y), 0, 1 / sq(y)];
  const R = [Math.cos(theta / 2), Math.sin(theta / 2), -Math.sin(theta / 2), Math.cos(theta / 2)];
  return mul(mul(A, R), inv(A));
}
/* parabolic with fixed point xi (real or Infinity), shift s */
export function parabolic(xi, s) {
  const P = [1, s, 0, 1];
  if (!Number.isFinite(xi)) return P;
  const B = [xi, -1, 1, 0];
  return mul(mul(B, P), inv(B));
}
/* hyperbolic translation by length L along the line from u to v (each real or Infinity) */
export function translation(u, v, L) {
  if (!Number.isFinite(u)) return translation(v, u, -L);
  const D = [Math.exp(L / 2), 0, 0, Math.exp(-L / 2)];       // z -> e^L z: from 0 to infinity
  let Cm;
  if (!Number.isFinite(v)) Cm = [1, u, 0, 1];
  else Cm = v > u ? normalise([v, u, 1, 1]) : normalise([-v, u, -1, 1]);
  return mul(mul(Cm, D), inv(Cm));
}
/* reflection in the line with ends e1, e2 (real or Infinity), as a det -1 matrix acting on conj(z) */
export function reflection(e1, e2) {
  if (!Number.isFinite(e1)) [e1, e2] = [e2, e1];
  if (!Number.isFinite(e2)) return [-1, 2 * e1, 0, 1];
  const c = (e1 + e2) / 2, r = Math.abs(e1 - e2) / 2;
  return [c / r, (r * r - c * c) / r, 1 / r, -c / r];
}
