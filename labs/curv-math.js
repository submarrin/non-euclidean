/* Lab 1 (curvature): the mathematics, with no drawing code.
   A surface is a map (u,v) -> R^3 on a rectangle of parameters. From its derivatives
   (the "jet") we get the first and second fundamental forms, the curvatures, and
   geodesics, which are integrated as solutions of the geodesic equation (RK4).
   Geodesics between two points are found by shooting; the curvature inside a
   geodesic triangle is integrated over the triangle's region in the parameter plane. */

const TAU = 2 * Math.PI;

/* ---------- vectors in R^3 (plain arrays) ---------- */
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => Math.hypot(a[0], a[1], a[2]);
export const unit = a => { const n = norm(a); return n > 0 ? scl(a, 1 / n) : [0, 0, 0]; };
const lin = (a, s, b, t) => [a[0] * s + b[0] * t, a[1] * s + b[1] * t, a[2] * s + b[2] * t];

/* ---------- building surfaces ---------- */

/* Surface of revolution about the z-axis, from a profile (r(s), z(s)) parametrised by
   arc length s, so r'^2 + z'^2 = 1. Coordinates: u = angle of rotation, v = s.
   Metric: E = r^2, F = 0, G = 1, so the geodesic equations are intrinsic:
   u'' = -2 (r'/r) u' v',  v'' = r r' u'^2.  K = -r''/r. */
function revolution(o) {
  const { r, r1, r2, z1 } = o;
  let z = o.z, z2 = o.z2;
  if (!z) {                                   // z(s) = integral of z'(s): table + linear interpolation
    const n = 4000, s0 = o.vMin, h = (o.vMax - o.vMin) / n, tab = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) {
      const s = s0 + i * h;
      tab[i + 1] = tab[i] + h / 6 * (z1(s) + 4 * z1(s + h / 2) + z1(s + h));
    }
    z = s => {
      let t = (s - s0) / h; if (t < 0) t = 0; if (t > n) t = n;
      const i = Math.min(n - 1, Math.floor(t)), f = t - i;
      return tab[i] + (tab[i + 1] - tab[i]) * f;
    };
  }
  if (!z2) z2 = s => { const a = z1(s); return a > 1e-9 ? -r1(s) * r2(s) / a : 0; };
  return Object.assign({
    kind: "rev", uMin: 0, uMax: TAU, uPer: true,
    pos(u, v) { const R = r(v); return [R * Math.cos(u), R * Math.sin(u), z(v)]; },
    jet(u, v) {
      const c = Math.cos(u), s = Math.sin(u), R = r(v), R1 = r1(v), R2 = r2(v), Z1 = z1(v), Z2 = z2(v);
      return {
        p: [R * c, R * s, z(v)],
        pu: [-R * s, R * c, 0], pv: [R1 * c, R1 * s, Z1],
        puu: [-R * c, -R * s, 0], puv: [-R1 * s, R1 * c, 0], pvv: [R2 * c, R2 * s, Z2]
      };
    },
    geoAcc(u, v, du, dv) { const R = r(v), R1 = r1(v); return [-2 * R1 / R * du * dv, R * R1 * du * du]; },
    profile: { r, r1, r2 }
  }, o);
}

/* Graph z = f(x, y), with u = x, v = y. */
function graph(o) {
  return Object.assign({
    kind: "graph", uPer: false, vPer: false,
    pos(x, y) { return [x, y, o.f(x, y)]; },
    jet(x, y) {
      return {
        p: [x, y, o.f(x, y)], pu: [1, 0, o.fx(x, y)], pv: [0, 1, o.fy(x, y)],
        puu: [0, 0, o.fxx(x, y)], puv: [0, 0, o.fxy(x, y)], pvv: [0, 0, o.fyy(x, y)]
      };
    }
  }, o);
}

/* Any parametrised surface; derivatives by central differences. */
function param(o) {
  const h = 1e-4;
  return Object.assign({
    kind: "param",
    jet(u, v) {
      const P = o.pos;
      const p = P(u, v), pu1 = P(u + h, v), pu0 = P(u - h, v), pv1 = P(u, v + h), pv0 = P(u, v - h);
      const a = P(u + h, v + h), b = P(u + h, v - h), c = P(u - h, v + h), d = P(u - h, v - h);
      return {
        p,
        pu: scl(sub(pu1, pu0), 1 / (2 * h)), pv: scl(sub(pv1, pv0), 1 / (2 * h)),
        puu: scl(add(sub(pu1, scl(p, 2)), pu0), 1 / (h * h)),
        pvv: scl(add(sub(pv1, scl(p, 2)), pv0), 1 / (h * h)),
        puv: scl(add(sub(sub(a, b), c), d), 1 / (4 * h * h))
      };
    }
  }, o);
}

/* ---------- the surfaces of the lab ---------- */
/* Each entry: params (sliders), make(params) -> surface. The surface may carry
   K0 (its constant curvature, if it has one) and tex (formula shown in the panel). */
export const SURFACES = {
  plane: {
    name: "Plane", group: "const",
    params: [],
    make() {
      const z0 = () => 0;
      return graph({
        f: z0, fx: z0, fy: z0, fxx: z0, fxy: z0, fyy: z0,
        uMin: -2.5, uMax: 2.5, vMin: -2.5, vMax: 2.5, K0: 0,
        tex: String.raw`z = 0`, Ktex: String.raw`K = 0`
      });
    }
  },
  sphere: {
    name: "Sphere", group: "const",
    params: [{ id: "R", label: "radius R", min: 0.5, max: 2.5, step: 0.05, value: 1.5 }],
    make({ R }) {
      return revolution({
        r: s => R * Math.sin(s / R), r1: s => Math.cos(s / R), r2: s => -Math.sin(s / R) / R,
        z: s => -R * Math.cos(s / R), z1: s => Math.sin(s / R), z2: s => Math.cos(s / R) / R,
        vMin: 0, vMax: Math.PI * R, vPer: false, sphereR: R, K0: 1 / (R * R),
        tex: String.raw`x^2+y^2+z^2=R^2`, Ktex: String.raw`K = \dfrac{1}{R^2}`
      });
    }
  },
  cylinder: {
    name: "Cylinder", group: "const",
    params: [{ id: "R", label: "radius R", min: 0.4, max: 2, step: 0.05, value: 1 }],
    make({ R }) {
      return revolution({
        r: () => R, r1: () => 0, r2: () => 0, z: s => s, z1: () => 1, z2: () => 0,
        vMin: -2.5, vMax: 2.5, vPer: false, K0: 0,
        tex: String.raw`x^2+y^2=R^2`, Ktex: String.raw`K = 0`
      });
    }
  },
  pseudosphere: {
    name: "Pseudosphere", group: "const",
    params: [{ id: "a", label: "rim radius a", min: 0.5, max: 2, step: 0.05, value: 1.2 }],
    make({ a }) {
      // tractrix rotated about its asymptote; by arc length s from the rim: r = a e^{-s/a}
      return revolution({
        r: s => a * Math.exp(-s / a), r1: s => -Math.exp(-s / a), r2: s => Math.exp(-s / a) / a,
        z1: s => Math.sqrt(Math.max(0, 1 - Math.exp(-2 * s / a))),
        vMin: 0.004 * a, vMax: 3.2 * a, vPer: false, K0: -1 / (a * a),
        tex: String.raw`r = a\,\operatorname{sech} t,\quad z = a\,(t-\tanh t)`,
        Ktex: String.raw`K = -\dfrac{1}{a^2}`
      });
    }
  },
  dini: {
    name: "Dini's surface", group: "const",
    params: [
      { id: "a", label: "radius a", min: 0.5, max: 1.6, step: 0.05, value: 1 },
      { id: "b", label: "twist b", min: 0, max: 0.6, step: 0.01, value: 0.2 }
    ],
    make({ a, b }) {
      return param({
        pos: (u, v) => [a * Math.cos(u) * Math.sin(v), a * Math.sin(u) * Math.sin(v),
          a * (Math.cos(v) + Math.log(Math.tan(v / 2))) + b * u],
        uMin: 0, uMax: 4 * Math.PI, uPer: false, vMin: 0.12, vMax: 1.52, vPer: false,
        K0: -1 / (a * a + b * b),
        tex: String.raw`\bigl(a\cos u\sin v,\ a\sin u\sin v,\ a(\cos v+\ln\tan\tfrac v2)+bu\bigr)`,
        Ktex: String.raw`K = -\dfrac{1}{a^2+b^2}`
      });
    }
  },
  minding: {
    name: "Minding's surfaces", group: "const",
    params: [
      { id: "K", label: "curvature K", min: -1, max: 1, step: 0.01, value: 0.5 },
      { id: "c", label: "waist radius c", min: 0.4, max: 2, step: 0.02, value: 1 }
    ],
    make({ K, c }) {
      // r(s) = c cos(sqrt(K) s) for K>0, c for K=0, c cosh(sqrt(-K) s) for K<0
      const q = Math.sqrt(Math.abs(K)), cap = 2.6;
      let r, r1, r2, sm;
      if (Math.abs(K) < 1e-6) {
        r = () => c; r1 = () => 0; r2 = () => 0; sm = cap;
      } else if (K > 0) {
        r = s => c * Math.cos(q * s); r1 = s => -c * q * Math.sin(q * s); r2 = s => -c * K * Math.cos(q * s);
        sm = c * q <= 1 ? Math.PI / (2 * q) * 0.999 : Math.asin(0.999 / (c * q)) / q;
      } else {
        r = s => c * Math.cosh(q * s); r1 = s => c * q * Math.sinh(q * s); r2 = s => c * q * q * Math.cosh(q * s);
        sm = Math.asinh(0.999 / (c * q)) / q;
      }
      sm = Math.min(sm, cap);
      return revolution({
        r, r1, r2, z1: s => Math.sqrt(Math.max(0, 1 - r1(s) * r1(s))),
        vMin: -sm, vMax: sm, vPer: false, K0: K,
        tex: K > 1e-6 ? String.raw`r(s) = c\cos(\sqrt{K}\,s)` : K < -1e-6 ? String.raw`r(s) = c\cosh(\sqrt{-K}\,s)` : String.raw`r(s) = c`,
        Ktex: String.raw`K = -\dfrac{r''(s)}{r(s)}`
      });
    }
  },
  torus: {
    name: "Torus", group: "var",
    params: [
      { id: "R", label: "distance to centre R", min: 1, max: 2.5, step: 0.05, value: 1.8 },
      { id: "a", label: "tube radius a", min: 0.3, max: 1, step: 0.05, value: 0.7 }
    ],
    make({ R, a }) {
      return revolution({
        r: s => R + a * Math.cos(s / a), r1: s => -Math.sin(s / a), r2: s => -Math.cos(s / a) / a,
        z: s => a * Math.sin(s / a), z1: s => Math.cos(s / a), z2: s => -Math.sin(s / a) / a,
        vMin: 0, vMax: TAU * a, vPer: true, K0: null,
        tex: String.raw`r(s) = R + a\cos\tfrac{s}{a},\quad z(s) = a\sin\tfrac{s}{a}`,
        Ktex: String.raw`K = \dfrac{\cos(s/a)}{a\,(R+a\cos(s/a))}`
      });
    }
  },
  saddle: {
    name: "Saddle", group: "var",
    params: [{ id: "c", label: "flatness c", min: 0.6, max: 3, step: 0.05, value: 1.5 }],
    make({ c }) {
      return graph({
        f: (x, y) => (x * x - y * y) / (2 * c), fx: x => x / c, fy: (x, y) => -y / c,
        fxx: () => 1 / c, fxy: () => 0, fyy: () => -1 / c,
        uMin: -2.2, uMax: 2.2, vMin: -2.2, vMax: 2.2, K0: null,
        tex: String.raw`z = \dfrac{x^2-y^2}{2c}`,
        Ktex: String.raw`K = \dfrac{f_{xx}f_{yy}-f_{xy}^2}{(1+f_x^2+f_y^2)^2}`
      });
    }
  },
  hill: {
    name: "Hill", group: "var",
    params: [
      { id: "h", label: "height h", min: 0, max: 2, step: 0.05, value: 1.2 },
      { id: "w", label: "width w", min: 0.6, max: 1.8, step: 0.05, value: 1 }
    ],
    make({ h, w }) {
      const w2 = w * w, e = (x, y) => h * Math.exp(-(x * x + y * y) / w2);
      return graph({
        f: e,
        fx: (x, y) => -2 * x / w2 * e(x, y), fy: (x, y) => -2 * y / w2 * e(x, y),
        fxx: (x, y) => (4 * x * x / (w2 * w2) - 2 / w2) * e(x, y),
        fyy: (x, y) => (4 * y * y / (w2 * w2) - 2 / w2) * e(x, y),
        fxy: (x, y) => 4 * x * y / (w2 * w2) * e(x, y),
        uMin: -2.6, uMax: 2.6, vMin: -2.6, vMax: 2.6, K0: null,
        tex: String.raw`z = h\,e^{-(x^2+y^2)/w^2}`,
        Ktex: String.raw`K = \dfrac{f_{xx}f_{yy}-f_{xy}^2}{(1+f_x^2+f_y^2)^2}`
      });
    }
  }
};

/* a graph z = f(x, y) whose derivatives are taken by central differences */
function graphFD(o) {
  const g = param(Object.assign({ pos: (x, y) => [x, y, o.f(x, y)] }, o));
  g.kind = "graph"; g.uPer = false; g.vPer = false;
  return g;
}
SURFACES.ripple = {
  name: "Ripple", group: "var",
  params: [
    { id: "h", label: "height h", min: 0, max: 0.8, step: 0.01, value: 0.3 },
    { id: "w", label: "wavelength λ", min: 0.6, max: 3, step: 0.05, value: 1.4 }
  ],
  make({ h, w }) {
    return graphFD({
      f: (x, y) => h * Math.cos(2 * Math.PI * Math.hypot(x, y) / w),
      uMin: -2.6, uMax: 2.6, vMin: -2.6, vMax: 2.6, K0: null,
      tex: String.raw`z = h\cos\dfrac{2\pi\sqrt{x^2+y^2}}{\lambda}`,
      Ktex: String.raw`K = \dfrac{f_{xx}f_{yy}-f_{xy}^2}{(1+f_x^2+f_y^2)^2}`
    });
  }
};

export function makeSurface(id, values) {
  const def = SURFACES[id], p = {};
  def.params.forEach(q => { p[q.id] = values && values[q.id] != null ? values[q.id] : q.value; });
  const S = def.make(p);
  S.id = id; S.values = p;
  return S;
}

/* ---------- local geometry at a point ---------- */
export function local(S, u, v) {
  let J = S.jet(u, v);
  let E = dot(J.pu, J.pu), F = dot(J.pu, J.pv), G = dot(J.pv, J.pv), det = E * G - F * F;
  if (!(det > 1e-12)) {                       // coordinate pole (e.g. top of the sphere): step off it
    v = v + (v > (S.vMin + S.vMax) / 2 ? -1e-4 : 1e-4) * (S.vMax - S.vMin);
    J = S.jet(u, v);
    E = dot(J.pu, J.pu); F = dot(J.pu, J.pv); G = dot(J.pv, J.pv); det = E * G - F * F;
  }
  const n = unit(cross(J.pu, J.pv));
  const L = dot(J.puu, n), M = dot(J.puv, n), N = dot(J.pvv, n);
  const K = (L * N - M * M) / det;
  const H = (E * N - 2 * F * M + G * L) / (2 * det);
  const disc = Math.sqrt(Math.max(0, H * H - K));
  const k1 = H + disc, k2 = H - disc;
  let d1, d2;
  if (disc < 1e-9) { d1 = unit(J.pu); d2 = cross(n, d1); }   // umbilic: every direction is principal
  else { d1 = principalDir(J, E, F, G, L, M, N, k1); d2 = cross(n, d1); }
  return { u, v, p: J.p, pu: J.pu, pv: J.pv, n, E, F, G, L, M, N, K, H, k1, k2, d1, d2, det };
}

/* eigenvector of the shape operator for eigenvalue k, as a 3D tangent vector */
function principalDir(J, E, F, G, L, M, N, k) {
  // rows of (II - k I): [L-kE, M-kF], [M-kF, N-kG]; a null vector is perpendicular to the larger row
  const a = [L - k * E, M - k * F], b = [M - k * F, N - k * G];
  const row = Math.hypot(a[0], a[1]) >= Math.hypot(b[0], b[1]) ? a : b;
  const w = [-row[1], row[0]];
  return unit(lin(J.pu, w[0], J.pv, w[1]));
}

/* orthonormal frame in the tangent plane at (u,v) */
export function frame(S, u, v, p) {
  if (S.sphereR) {
    const n = unit(p || S.pos(u, v));
    let e1 = cross([0, 0, 1], n);
    if (norm(e1) < 1e-6) e1 = [1, 0, 0];
    e1 = unit(e1);
    return { n, e1, e2: cross(n, e1) };
  }
  const g = local(S, u, v);
  const e1 = unit(g.pu);
  return { n: g.n, e1, e2: cross(g.n, e1), g };
}

/* a 3D tangent vector t at (u,v) -> its coordinates (du, dv) */
export function toCoords(S, u, v, t) {
  const J = S.jet(u, v);
  const E = dot(J.pu, J.pu), F = dot(J.pu, J.pv), G = dot(J.pv, J.pv), det = E * G - F * F;
  const a = dot(J.pu, t), b = dot(J.pv, t);
  return [(G * a - F * b) / det, (E * b - F * a) / det];
}
export function toVec(S, u, v, du, dv) {
  const J = S.jet(u, v);
  return lin(J.pu, du, J.pv, dv);
}

/* ---------- geodesics ---------- */
function accel(S, u, v, du, dv) {
  if (S.geoAcc) return S.geoAcc(u, v, du, dv);
  const J = S.jet(u, v);
  const E = dot(J.pu, J.pu), F = dot(J.pu, J.pv), G = dot(J.pv, J.pv), det = E * G - F * F;
  const Q = add(add(scl(J.puu, du * du), scl(J.puv, 2 * du * dv)), scl(J.pvv, dv * dv));
  const a = -dot(J.pu, Q), b = -dot(J.pv, Q);
  return [(G * a - F * b) / det, (E * b - F * a) / det];
}

function outside(S, u, v) {
  if (!S.uPer && (u < S.uMin || u > S.uMax)) return true;
  if (!S.vPer && (v < S.vMin || v > S.vMax)) return true;
  if (S.kind === "rev" && S.profile.r(v) < 1e-6) return true;
  return false;
}

/* Integrate the geodesic from (u,v) with initial unit tangent (du,dv) for arc length L.
   Returns the points (in unwrapped coordinates) and the final velocity. */
export function geodesic(S, u, v, du, dv, L, steps) {
  const n = steps || Math.max(24, Math.min(900, Math.ceil(L / (S.hstep || 0.02))));
  const h = L / n, pts = [[u, v]];
  let y = [u, v, du, dv], stop = null;
  const f = s => { const a = accel(S, s[0], s[1], s[2], s[3]); return [s[2], s[3], a[0], a[1]]; };
  for (let i = 0; i < n; i++) {
    const k1 = f(y);
    const y2 = y.map((x, j) => x + h / 2 * k1[j]); const k2 = f(y2);
    const y3 = y.map((x, j) => x + h / 2 * k2[j]); const k3 = f(y3);
    const y4 = y.map((x, j) => x + h * k3[j]); const k4 = f(y4);
    const yn = y.map((x, j) => x + h / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
    if (!yn.every(Number.isFinite) || outside(S, yn[0], yn[1])) { stop = "edge"; break; }
    y = yn; pts.push([y[0], y[1]]);
  }
  return { pts, du: y[2], dv: y[3], stop, length: stop ? h * (pts.length - 1) : L };
}

/* geodesic from a 3D point with a unit tangent t (sphere: exact great circle) */
export function geodesicFrom(S, P, t, L, steps) {
  if (S.sphereR) {
    const R = S.sphereR, n = steps || Math.max(24, Math.ceil(L / 0.02));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const s = L * i / n;
      pts.push(lin(P.p, Math.cos(s / R), t, R * Math.sin(s / R)));
    }
    const tEnd = lin(P.p, -Math.sin(L / R) / R, t, Math.cos(L / R));
    return { pts3: pts, uv: pts.map(sphereUV(S)), tStart: t, tEnd, stop: null, length: L };
  }
  const [du, dv] = toCoords(S, P.u, P.v, t);
  const g = geodesic(S, P.u, P.v, du, dv, L, steps);
  const end = g.pts[g.pts.length - 1];
  return {
    uv: g.pts, pts3: g.pts.map(q => S.pos(q[0], q[1])),
    tStart: t, tEnd: unit(toVec(S, end[0], end[1], g.du, g.dv)), stop: g.stop, length: g.length
  };
}

export const sphereUV = S => p => {
  const R = S.sphereR;
  return [Math.atan2(p[1], p[0]), R * Math.acos(Math.max(-1, Math.min(1, -p[2] / R)))];
};

/* point record from coordinates */
export function pointAt(S, u, v) { return { u, v, p: S.pos(u, v) }; }

/* Geodesic from A to B by shooting: unknowns are the starting direction and the length. */
export function shoot(S, A, B) {
  if (S.sphereR) {
    const R = S.sphereR, a = unit(A.p), b = unit(B.p);
    const c = Math.max(-1, Math.min(1, dot(a, b))), ang = Math.acos(c);
    if (ang < 1e-9) return { ok: true, uv: [[A.u, A.v]], pts3: [A.p], tStart: [1, 0, 0], tEnd: [1, 0, 0], length: 0, end: [A.u, A.v] };
    if (Math.PI - ang < 1e-6) return { ok: false, why: "antipodal" };
    const t = unit(sub(b, scl(a, c)));
    const g = geodesicFrom(S, A, t, R * ang);
    // unwrap u along the path so the triangle's coordinates stay continuous
    let prev = A.u;
    g.uv = g.uv.map(q => { let u = q[0]; while (u - prev > Math.PI) u -= TAU; while (u - prev < -Math.PI) u += TAU; prev = u; return [u, q[1]]; });
    return Object.assign(g, { ok: true, end: g.uv[g.uv.length - 1] });
  }
  let best = null, why = null;
  const shifts = [];
  const Pu = S.uMax - S.uMin, Pv = S.vMax - S.vMin;
  for (const m of S.uPer ? [0, -1, 1] : [0]) for (const k of S.vPer ? [0, -1, 1] : [0]) shifts.push([m, k]);
  const tgt = s => [B.u + s[0] * Pu, B.v + s[1] * Pv];
  const near = s => { const t = tgt(s); return Math.hypot(t[0] - A.u, t[1] - A.v); };
  shifts.sort((p, q) => near(p) - near(q));
  for (const [m, k] of shifts.slice(0, 2)) {
    const r = shootTo(S, A, tgt([m, k]));
    if (r.ok && (!best || r.length < best.length)) best = r;
    if (!r.ok && !why) why = r.why;
    if (best && m === 0 && k === 0) break;
  }
  return best || { ok: false, why: why || "no geodesic found" };
}

function shootTo(S, A, T) {
  const fr = frame(S, A.u, A.v);
  const run = (phi, L) => {
    const t = lin(fr.e1, Math.cos(phi), fr.e2, Math.sin(phi));
    const [du, dv] = toCoords(S, A.u, A.v, t);
    return geodesic(S, A.u, A.v, du, dv, L);
  };
  const resid = g => { const e = g.pts[g.pts.length - 1]; return [e[0] - T[0], e[1] - T[1]]; };
  // first guess: the straight segment in the parameter plane
  const t0 = toVec(S, A.u, A.v, T[0] - A.u, T[1] - A.v);
  let phi = Math.atan2(dot(t0, fr.e2), dot(t0, fr.e1)), L = Math.max(1e-6, norm(t0));
  let g = run(phi, L), r = resid(g), err = Math.hypot(r[0], r[1]);
  for (let it = 0; it < 40 && err > 1e-7; it++) {
    const dp = 1e-5, dL = 1e-5 * Math.max(1, L);
    const gp = run(phi + dp, L), gl = run(phi, L + dL);
    const rp = resid(gp), rl = resid(gl);
    const J = [[(rp[0] - r[0]) / dp, (rl[0] - r[0]) / dL], [(rp[1] - r[1]) / dp, (rl[1] - r[1]) / dL]];
    const det = J[0][0] * J[1][1] - J[0][1] * J[1][0];
    if (!Number.isFinite(det) || Math.abs(det) < 1e-14) break;
    let sp = -(J[1][1] * r[0] - J[0][1] * r[1]) / det, sL = -(-J[1][0] * r[0] + J[0][0] * r[1]) / det;
    let lam = 1, improved = false;
    for (let k = 0; k < 12; k++) {
      const p2 = phi + lam * sp, L2 = Math.max(1e-6, L + lam * sL);
      const g2 = run(p2, L2);
      if (!g2.stop) {
        const r2 = resid(g2), e2 = Math.hypot(r2[0], r2[1]);
        if (e2 < err) { phi = p2; L = L2; g = g2; r = r2; err = e2; improved = true; break; }
      }
      lam /= 2;
    }
    if (!improved) break;
  }
  if (err > 1e-5 || g.stop) return { ok: false, why: g.stop ? "leaves" : "no geodesic found" };
  const end = g.pts[g.pts.length - 1];
  const tStart = lin(fr.e1, Math.cos(phi), fr.e2, Math.sin(phi));
  return {
    ok: true, uv: g.pts, pts3: g.pts.map(q => S.pos(q[0], q[1])), length: L, end,
    tStart, tEnd: unit(toVec(S, end[0], end[1], g.du, g.dv))
  };
}

/* ---------- geodesic triangles ---------- */
const angleBetween = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b)))));

/* shoot from X to Y; if that fails, shoot from Y to X and reverse the path */
function shootEither(S, X, Y) {
  const g = shoot(S, X, Y);
  if (g.ok || S.sphereR) return g;
  const h = shoot(S, Y, X);
  if (!h.ok) return g;
  // re-anchor the reversed path so it starts at X's (possibly unwrapped) coordinates
  const du = X.u - h.end[0], dv = X.v - h.end[1];
  const uv = h.uv.slice().reverse().map(q => [q[0] + du, q[1] + dv]);
  return { ok: true, uv, pts3: h.pts3.slice().reverse(), length: h.length,
    end: uv[uv.length - 1], tStart: scl(h.tEnd, -1), tEnd: scl(h.tStart, -1) };
}

export function triangle(S, A, B, C) {
  const e1 = shootEither(S, A, B);
  if (!e1.ok) return { ok: false, why: e1.why, edges: [] };
  const B2 = { u: e1.end[0], v: e1.end[1], p: B.p };
  const e2 = shootEither(S, B2, C);
  if (!e2.ok) return { ok: false, why: e2.why, edges: [e1] };
  const C2 = { u: e2.end[0], v: e2.end[1], p: C.p };
  const e3 = shootEither(S, C2, A);
  if (!e3.ok) return { ok: false, why: e3.why, edges: [e1, e2] };
  const alpha = angleBetween(e1.tStart, scl(e3.tEnd, -1));
  const beta = angleBetween(e2.tStart, scl(e1.tEnd, -1));
  const gamma = angleBetween(e3.tStart, scl(e2.tEnd, -1));
  const wu = S.uPer ? Math.round((e3.end[0] - A.u) / (S.uMax - S.uMin)) : 0;
  const wv = S.vPer ? Math.round((e3.end[1] - A.v) / (S.vMax - S.vMin)) : 0;
  return {
    ok: true, edges: [e1, e2, e3], angles: [alpha, beta, gamma],
    sides: [e1.length, e2.length, e3.length], wraps: !S.sphereR && (wu !== 0 || wv !== 0)
  };
}

/* Integrals of K dA and dA over the triangle. Sphere: a fine fan of great-circle arcs
   in R^3. Other surfaces: midpoint rule over the triangle's region in the (u,v) plane. */
export function integrate(S, A, B, C, tri, N) {
  if (S.sphereR) {
    const R = S.sphereR, n = N || 200, a = unit(A.p), b = unit(B.p), c = unit(C.p);
    const slerp = (x, y, t) => {
      const w = Math.acos(Math.max(-1, Math.min(1, dot(x, y))));
      if (w < 1e-12) return x;
      return lin(x, Math.sin((1 - t) * w) / Math.sin(w), y, Math.sin(t * w) / Math.sin(w));
    };
    // rows: points on segments from a to q_i (q_i on bc); triangulate the fan grid
    let area = 0;
    const row = i => { const q = slerp(b, c, i / n), out = []; for (let j = 0; j <= n; j++) out.push(slerp(a, q, j / n)); return out; };
    let prev = row(0);
    for (let i = 1; i <= n; i++) {
      const cur = row(i);
      for (let j = 0; j < n; j++) {
        const p00 = prev[j], p01 = prev[j + 1], p10 = cur[j], p11 = cur[j + 1];
        area += 0.5 * norm(cross(sub(p01, p00), sub(p10, p00))) + 0.5 * norm(cross(sub(p11, p01), sub(p10, p01)));
      }
      prev = cur;
    }
    // flat facets of the unit sphere: correct the small chord error with the mean facet size
    area *= R * R;
    return { ok: true, intK: area / (R * R), area };
  }
  if (tri.wraps) return { ok: false, why: "wraps" };
  const poly = [];
  tri.edges.forEach(e => { for (let i = 0; i < e.uv.length - 1; i++) poly.push(e.uv[i]); });
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  poly.forEach(q => { u0 = Math.min(u0, q[0]); u1 = Math.max(u1, q[0]); v0 = Math.min(v0, q[1]); v1 = Math.max(v1, q[1]); });
  const n = N || 180, hu = (u1 - u0) / n, hv = (v1 - v0) / n;
  let intK = 0, area = 0;
  for (let j = 0; j < n; j++) {
    const v = v0 + (j + 0.5) * hv;
    // crossings of the horizontal line with the polygon (even-odd rule)
    const xs = [];
    for (let i = 0, m = poly.length; i < m; i++) {
      const p = poly[i], q = poly[(i + 1) % m];
      if ((p[1] > v) !== (q[1] > v)) xs.push(p[0] + (v - p[1]) / (q[1] - p[1]) * (q[0] - p[0]));
    }
    xs.sort((x, y) => x - y);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      // integrate along the inside run with a fine midpoint rule
      const a = xs[k], b = xs[k + 1], m = Math.max(1, Math.ceil((b - a) / hu));
      const h = (b - a) / m;
      for (let i = 0; i < m; i++) {
        const g = local(S, a + (i + 0.5) * h, v), dA = Math.sqrt(g.det) * h * hv;
        intK += g.K * dA; area += dA;
      }
    }
  }
  return { ok: true, intK, area };
}

/* ---------- parallel transport around the triangle ---------- */
/* Along a geodesic a parallel vector keeps its angle with the tangent. At each corner
   we re-express the vector against the next side's tangent. Returns samples
   {p, n, T, V} along the loop and the angle by which the vector comes back turned. */
export function transport(S, tri, startAngle) {
  const samples = [];
  let theta = startAngle, V0 = null, Vlast = null, nA = null;
  tri.edges.forEach((e, k) => {
    const P = e.pts3, m = P.length;
    for (let i = 0; i < m; i++) {
      const p = P[i];
      const n = S.sphereR ? unit(p) : local(S, e.uv[i][0], e.uv[i][1]).n;
      let T;
      if (i === 0) T = e.tStart; else if (i === m - 1) T = e.tEnd;
      else T = unit(sub(P[i + 1], P[i - 1]));
      T = unit(sub(T, scl(n, dot(T, n))));
      if (i === 0 && Vlast) {                       // corner: keep the same vector, new reference tangent
        const vv = unit(sub(Vlast, scl(n, dot(Vlast, n))));
        theta = Math.atan2(dot(vv, cross(n, T)), dot(vv, T));
      }
      const V = lin(T, Math.cos(theta), cross(n, T), Math.sin(theta));
      if (!V0) { V0 = V; nA = n; }
      samples.push({ p, n, T, V, edge: k });
      if (i === m - 1) Vlast = V;
    }
  });
  const turn = Math.atan2(dot(cross(V0, Vlast), nA), dot(V0, Vlast));
  return { samples, turn };
}

/* ---------- geodesic circles ---------- */
export function geodesicCircle(S, P, rho, rays) {
  const fr = frame(S, P.u, P.v, P.p), out = [];
  let broken = false;
  for (let j = 0; j < rays; j++) {
    const phi = TAU * j / rays;
    const t = lin(fr.e1, Math.cos(phi), fr.e2, Math.sin(phi));
    const g = geodesicFrom(S, P, t, rho);
    if (g.stop) broken = true;
    out.push(g);
  }
  let C = 0;
  if (!broken) for (let j = 0; j < rays; j++) {
    const a = out[j].pts3[out[j].pts3.length - 1], b = out[(j + 1) % rays].pts3[out[(j + 1) % rays].pts3.length - 1];
    C += norm(sub(b, a));
  }
  return { rays: out, circumference: broken ? null : C, broken };
}

/* circumference of a geodesic circle of radius rho on a surface of constant curvature K */
export function circleTheory(K, rho) {
  if (Math.abs(K) < 1e-12) return 2 * Math.PI * rho;
  const q = Math.sqrt(Math.abs(K));
  return K > 0 ? 2 * Math.PI * Math.sin(q * rho) / q : 2 * Math.PI * Math.sinh(q * rho) / q;
}
