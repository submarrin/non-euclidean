/* Lab 7: regular {p,q} tessellations of the hyperbolic plane (K = -1), built as in the thesis:
   the regular p-gon about O is made of 2p copies of the triangle OMV (angles pi/p at O, pi/2 at M,
   pi/q at V); reflecting a tile in its sides gives its neighbours. Points live on the hyperboloid L
   (see hyp-math.js); a reflection in the line with unit normal N is X -> X - 2 <X,N> N, which is exact
   and does not lose accuracy far from the centre. */
import * as H from "./hyp-math.js";

export const kind = (p, q) => { const s = (p - 2) * (q - 2); return s > 4 ? "hyperbolic" : s === 4 ? "euclidean" : "spherical"; };

/* circumradius R (centre to vertex), inradius r (centre to the midpoint of a side), side length a */
export function sizes(p, q) {
  const R = Math.acosh(1 / (Math.tan(Math.PI / p) * Math.tan(Math.PI / q)));
  const r = Math.acosh(Math.cos(Math.PI / q) / Math.sin(Math.PI / p));
  const a = 2 * Math.acosh(Math.cos(Math.PI / p) / Math.sin(Math.PI / q));
  return { R, r, a, angle: 2 * Math.PI / q, area: (p - 2) * Math.PI - p * 2 * Math.PI / q };
}
const reflect = (X, N) => { const m = 2 * H.mink(X, N); return [X[0] - m * N[0], X[1] - m * N[1], X[2] - m * N[2]]; };

/* the first tile: centred at the origin, vertices at distance R, the first vertex at angle phase */
export function baseTile(p, q, phase) {
  const { R } = sizes(p, q), O = [0, 0, 1], V = [];
  for (let i = 0; i < p; i++) { const a = phase + 2 * Math.PI * i / p; V.push(H.expMap(O, [Math.cos(a), Math.sin(a), 0], R)); }
  return { C: O, V };
}
/* apply an isometry given on the disk (a function of complex numbers) to a tile */
export function moveTile(tile, f) {
  const g = X => H.fromDisk(f(H.toDisk(X)));
  return { C: g(tile.C), V: tile.V.map(g) };
}
/* all tiles whose centres are within distance maxD of the centre of the disk, up to maxTiles */
export function tiles(start, maxD, maxTiles) {
  const out = [], seen = new Set(), key = X => { const z = H.toDisk(X); return Math.round(z[0] * 1e7) + "," + Math.round(z[1] * 1e7); };
  const coshMax = Math.cosh(maxD);
  start.depth = 0; out.push(start); seen.add(key(start.C));
  for (let i = 0; i < out.length && out.length < maxTiles; i++) {
    const T = out[i], p = T.V.length;
    for (let j = 0; j < p; j++) {
      const N = H.lineNormal(T.V[j], T.V[(j + 1) % p]);
      const C = reflect(T.C, N);
      if (C[2] > coshMax) continue;                       // the distance of C from the centre is acosh(t)
      const k = key(C); if (seen.has(k)) continue;
      seen.add(k);
      // reflected vertices: reverse their order to keep the orientation of the list
      const V = T.V.map(X => reflect(X, N)).reverse();
      out.push({ C, V, depth: T.depth + 1 });
      if (out.length >= maxTiles) break;
    }
  }
  return out;
}
/* midpoint of the segment AB */
export const midpoint = (A, B) => H.toL([A[0] + B[0], A[1] + B[1], A[2] + B[2]]);
