/* From the Klein disk to the Poincaré models: Greenberg's construction
   (Euclidean and Non-Euclidean Geometries, 3rd ed., pp. 236–238), cited in
   Section 2.4.4.

   A sphere of radius 1 rests on the plane z = 0 at the origin, so its centre
   is (0,0,1), its north pole N = (0,0,2), and E = (1,0,1) lies on the equator.
     1. The Klein disk (unit disk in z = 0) is projected straight up onto the
        lower hemisphere: (x,y) -> (x, y, 1 - sqrt(1 - x^2 - y^2)).
     2. Stereographic projection from N onto z = 0 gives the Poincaré disk
        of radius 2: (X,Y,Z) -> (2X, 2Y) / (2 - Z).
     3. Stereographic projection from E onto the plane x = -1 (tangent to the
        sphere at the point opposite E) gives a half-plane:
        t = 2/(1 - X), (X,Y,Z) -> (-1, tY, 1 + t(Z - 1)).
        The image lies below the line z = 1 (the image of the equator); the
        flat view reflects it in that line: u = tY, v = t(1 - Z).

   The 3D view uses three.js, loaded only when the view first scrolls into sight. */
(function(){
"use strict";

const THREE_SRC = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
const ORBIT_SRC = "https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js";
const COLORS = ["#B8434F","#2F7EA1","#C98A2E","#3D8A5A","#7A5FAE","#A85C2A","#2A8C80"];
const U0 = 3.2;                               // half-plane window in 3D: |y| <= U, 1-V <= z <= 1;
let U = U0, V = U0 + 1;                       // it grows when the camera moves away (see fitWall)
const RK = 0.016, RH = 0.016, RD = 0.018, RW = 0.018, RM = 0.024;   // tube radii

/* ---------------- geometry ---------------- */
const hemi = (x,y) => [x, y, 1 - Math.sqrt(Math.max(0, 1 - x*x - y*y))];
const toDisk = h => { const d = 2 - h[2]; return [2*h[0]/d, 2*h[1]/d, 0]; };
const toWall = h => { const den = 1 - h[0]; if(den < 1e-9) return null; const t = 2/den; return [-1, t*h[1], 1 + t*(h[2] - 1)]; };
const inWall = w => !!w && isFinite(w[1]) && isFinite(w[2]) && Math.abs(w[1]) <= U && w[2] >= 1 - V;
const wallUV = w => w ? [w[1], 1 - w[2]] : null;
function chordThrough(A,B){
  const dx = B[0]-A[0], dy = B[1]-A[1], a = dx*dx + dy*dy; if(a < 1e-12) return null;
  const b = 2*(A[0]*dx + A[1]*dy), c = A[0]*A[0] + A[1]*A[1] - 1, disc = b*b - 4*a*c; if(disc <= 0) return null;
  const r = Math.sqrt(disc), l1 = (-b - r)/(2*a), l2 = (-b + r)/(2*a);
  return [[A[0] + l1*dx, A[1] + l1*dy], [A[0] + l2*dx, A[1] + l2*dy]];
}
function samples(ends, n){   // denser near the ends, where the images run to the boundary
  n = n || 200; const A = ends[0], B = ends[1], out = [];
  for(let k = 0; k <= n; k++){ const s = (1 - Math.cos(Math.PI*k/n))/2; out.push([A[0] + (B[0]-A[0])*s, A[1] + (B[1]-A[1])*s]); }
  return out;
}
const deg = d => [Math.cos(d*Math.PI/180), Math.sin(d*Math.PI/180)];

function loadScript(src){
  return new Promise(function(res, rej){
    const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s);
  });
}

function mount(root){
  const box = root.querySelector("#sb-projections-tool"); if(!box) return;
  const $ = sel => box.querySelector(sel);
  const state = {chords:[], probe:[0,0.25], s:3, playing:false, preview:null, colorIdx:0};
  const nextColor = () => COLORS[state.colorIdx++ % COLORS.length];
  function addChord(A,B,color){ const e = chordThrough(A,B); if(e) state.chords.push({ends:e, color:color || nextColor()}); }

  const PRESETS = {
    parallels(){
      const P = [0,0.25], A = deg(215), B = deg(325);
      state.chords = [{ends:[A,B], color:COLORS[0]}];
      addChord(P, A, COLORS[1]); addChord(P, B, COLORS[3]); addChord(P, [1,0.25], COLORS[2]);
      state.probe = P; state.colorIdx = 4;
    },
    perpendiculars(){
      state.chords = [{ends:[[-1,0],[1,0]], color:COLORS[0]}];
      [-0.55, 0, 0.45, 0.8].forEach(function(x,i){ const y = Math.sqrt(1 - x*x); state.chords.push({ends:[[x,-y],[x,y]], color:COLORS[i+1]}); });
      state.probe = [0.45,0.3]; state.colorIdx = 5;
    },
    pencil(){
      state.chords = []; [95,140,180,220,265].forEach(function(d,i){ state.chords.push({ends:[[1,0], deg(d)], color:COLORS[i]}); });
      state.probe = [0.2,-0.1]; state.colorIdx = 5;
    }
  };

  /* ---------------- theme ---------------- */
  let T = {};
  function readTokens(){
    const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue(n).trim();
    T = {sheet:g("--sheet"), ink:g("--ink"), muted:g("--muted"), rule:g("--rule"), accent:g("--accent"), fill:g("--fig-fill"),
         scene:g("--proj-scene"), sKlein:g("--proj-klein"), sSphere:g("--proj-sphere"), sWall:g("--proj-wall"), sDisk:g("--proj-disk"), ray:g("--proj-ray")};
  }
  readTokens();

  /* ---------------- 3D view ---------------- */
  const host = $(".pj-scene");
  let THREE = null, renderer = null, scene, camera, controls;
  const groups = {}, mats = {}, matCache = {};
  function mat(color, strong){
    const k = color + (strong ? "s" : "");
    if(!matCache[k]){ const c = new THREE.Color(color); matCache[k] = new THREE.MeshLambertMaterial({color:c, emissive:c.clone().multiplyScalar(strong ? 0.5 : 0.28)}); }
    return matCache[k];
  }
  function clearGroup(g){ while(g.children.length){ const o = g.children.pop(); if(o.geometry) o.geometry.dispose(); if(o.userData.ownMat){ if(o.material.map) o.material.map.dispose(); o.material.dispose(); } } }
  function tubeRun(pts, r, m, g){
    if(pts.length < 2) return;
    const v = []; pts.forEach(function(p){ const q = new THREE.Vector3(p[0],p[1],p[2]); if(!v.length || v[v.length-1].distanceToSquared(q) > 1e-12) v.push(q); });
    if(v.length < 2) return;
    const curve = new THREE.CatmullRomCurve3(v, false, "centripetal");
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, Math.min(500, Math.max(8, v.length*2)), r, 6, false), m));
  }
  function tubeBroken(pts, ok, r, m, g){ let run = []; pts.forEach(function(p){ if(p && ok(p)) run.push(p); else { tubeRun(run, r, m, g); run = []; } }); tubeRun(run, r, m, g); }
  function circleTube(cx, cy, cz, rad, r, m, g){
    const v = []; for(let i = 0; i < 160; i++){ const a = i/160*Math.PI*2; v.push(new THREE.Vector3(cx + rad*Math.cos(a), cy + rad*Math.sin(a), cz)); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v, true), 320, r, 6, true), m));
  }
  function makeLabel(text, pos, color, size){
    const c = document.createElement("canvas"), ctx = c.getContext("2d"), fs = 56, font = '500 ' + fs + 'px "IBM Plex Sans", system-ui, sans-serif';
    ctx.font = font; const w = Math.ceil(ctx.measureText(text).width) + 20; c.width = w; c.height = 76;
    ctx.font = font; ctx.fillStyle = color; ctx.textBaseline = "middle"; ctx.fillText(text, 10, 40);
    const tex = new THREE.CanvasTexture(c); tex.minFilter = THREE.LinearFilter;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({map:tex, depthTest:false, transparent:true}));
    sp.scale.set(size*w/76, size, 1); sp.position.set(pos[0], pos[1], pos[2]); sp.renderOrder = 20; sp.userData.ownMat = true; return sp;
  }

  function init3D(){
    THREE = window.THREE;
    try { renderer = new THREE.WebGLRenderer({antialias:true}); }
    catch(e){ host.innerHTML = '<p class="pj-note">The 3D view needs WebGL, which this browser has turned off. The flat views still work.</p>'; return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.innerHTML = ""; host.appendChild(renderer.domElement);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(38, 1, 0.05, 100);
    camera.up.set(0,0,1); camera.position.set(5.4,-4.6,3.4);
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.target.set(-0.15,0,0.45);
    controls.enableDamping = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    controls.minDistance = 2; controls.maxDistance = 45; controls.update();
    const hl = new THREE.HemisphereLight(0xffffff, 0x6a7484, 0.95); hl.position.set(0,0,1); scene.add(hl);
    const dl = new THREE.DirectionalLight(0xffffff, 0.45); dl.position.set(3,-4,6); scene.add(dl);
    ["surf","rims","edge","eprime","klein","hemi","disk","wall","move","rays","labels"].forEach(function(n){ groups[n] = new THREE.Group(); scene.add(groups[n]); });

    const flat = () => new THREE.MeshBasicMaterial({transparent:true, side:THREE.DoubleSide, depthWrite:false});
    mats.klein = flat(); mats.klein.opacity = 0.55;
    mats.disk = flat(); mats.disk.opacity = 0.45;
    mats.wall = flat(); mats.wall.opacity = 0.32;
    mats.lower = new THREE.MeshLambertMaterial({transparent:true, opacity:0.3, side:THREE.DoubleSide, depthWrite:false});
    mats.upper = new THREE.MeshLambertMaterial({transparent:true, opacity:0.07, side:THREE.DoubleSide, depthWrite:false});
    ["rimInk","rimMuted","rimAccent","point","pole"].forEach(function(n){ mats[n] = new THREE.MeshBasicMaterial(); });

    const S = groups.surf;
    const kd = new THREE.Mesh(new THREE.CircleGeometry(1,128), mats.klein); kd.position.z = 0.001; kd.renderOrder = 2; S.add(kd);
    const pd = new THREE.Mesh(new THREE.CircleGeometry(2,160), mats.disk); pd.position.z = -0.002; pd.renderOrder = 1; S.add(pd);
    const lg = new THREE.SphereGeometry(1,96,48,0,Math.PI*2,Math.PI/2,Math.PI/2); lg.rotateX(Math.PI/2); lg.translate(0,0,1);
    const lo = new THREE.Mesh(lg, mats.lower); lo.renderOrder = 3; S.add(lo);
    const ug = new THREE.SphereGeometry(1,64,24,0,Math.PI*2,0,Math.PI/2); ug.rotateX(Math.PI/2); ug.translate(0,0,1);
    S.add(new THREE.Mesh(ug, mats.upper));
    wallGeom = new THREE.BufferGeometry();
    wallGeom.setAttribute("position", new THREE.Float32BufferAttribute(new Array(12).fill(0), 3)); wallGeom.setIndex([0,1,2, 0,2,3]);
    const wm = new THREE.Mesh(wallGeom, mats.wall); wm.renderOrder = 1; S.add(wm);

    const R = groups.rims;
    circleTube(0,0,0.003,1,0.009,mats.rimInk,R);
    circleTube(0,0,0.003,2,0.009,mats.rimMuted,R);
    circleTube(0,0,1,1,0.011,mats.rimAccent,R);
    [[0,0,2],[1,0,1]].forEach(function(p){ const m = new THREE.Mesh(new THREE.SphereGeometry(0.045,20,14), mats.pole); m.position.set(p[0],p[1],p[2]); R.add(m); });

    wallLevel = -1; fitWall();
    controls.addEventListener("change", fitWall);
    applyTheme3D(); buildStatic(); buildMove(); setVisibility();
    if("ResizeObserver" in window) new ResizeObserver(resize3D).observe(host);
    window.addEventListener("resize", resize3D); resize3D();
    requestAnimationFrame(loop);
  }
  /* The part of the plane x = -1 that is drawn: |y| <= U, 1 - V <= z <= 1. It grows with the
     camera distance (in steps of 15%), so that zooming out shows more of each semicircle. */
  let wallGeom = null, wallLevel = 0;
  function buildWallFrame(){
    const a = wallGeom.attributes.position;
    [[-1,-U,1-V],[-1,U,1-V],[-1,U,1],[-1,-U,1]].forEach(function(p,i){ a.setXYZ(i, p[0], p[1], p[2]); });
    a.needsUpdate = true; wallGeom.computeBoundingSphere();
    clearGroup(groups.edge);
    tubeRun([[-1+0.003,-U,1],[-1+0.003,U,1]], 0.011, mats.rimAccent, groups.edge);
  }
  function fitWall(){
    const d = camera.position.distanceTo(controls.target);
    const level = Math.max(0, Math.round(Math.log(0.65*d/U0)/Math.log(1.15)));
    if(level === wallLevel) return;
    wallLevel = level; U = U0*Math.pow(1.15, level); V = U + 1;
    buildWallFrame(); buildStatic(); buildRays(); buildMove();
  }
  function buildLabels(){
    if(!renderer) return; const g = groups.labels; clearGroup(g);
    g.add(makeLabel("N", [0.08,0,2.2], T.accent, 0.24));
    g.add(makeLabel("E", [1.12,0,1.14], T.accent, 0.24));
    g.add(makeLabel("E′", [1.14,0,0.1], T.accent, 0.22));
    g.add(makeLabel("Klein disk", [0.62,-1.02,0.05], T.ink, 0.16));
    g.add(makeLabel("Poincaré disk", [1.15,-1.95,0.05], T.ink, 0.16));
    g.add(makeLabel("half-plane (plane x = −1)", [-1.02,-2.0,1.22], T.ink, 0.16));
  }
  function applyTheme3D(){
    if(!renderer) return;
    renderer.setClearColor(new THREE.Color(T.scene), 1);
    mats.klein.color.set(T.sKlein); mats.disk.color.set(T.sDisk); mats.wall.color.set(T.sWall);
    mats.lower.color.set(T.sSphere); mats.upper.color.set(T.sSphere);
    mats.rimInk.color.set(T.ink); mats.rimMuted.color.set(T.muted); mats.rimAccent.color.set(T.accent);
    mats.point.color.set(T.ink); mats.pole.color.set(T.accent);
    buildLabels(); buildRays(); buildEPrime();
  }
  /* E' = (1,0,0): the point of the Klein disk that step 1 projects straight up to E; dashed segment E'E */
  function buildEPrime(){
    const g = groups.eprime; clearGroup(g);
    g.add(dashed([1,0,0], [1,0,1], T.accent));
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.035,16,12), mats.pole); m.position.set(1,0,0); g.add(m);
  }
  function resize3D(){
    const w = host.clientWidth, h = host.clientHeight; if(!w || !h) return;
    renderer.setSize(w, h); camera.aspect = w/h; camera.updateProjectionMatrix();
  }
  function buildStatic(){
    if(!renderer) return;
    ["klein","hemi","disk","wall"].forEach(function(n){ clearGroup(groups[n]); });
    state.chords.forEach(function(ch){
      const S = samples(ch.ends), m = mat(ch.color), H = S.map(p => hemi(p[0],p[1]));
      tubeRun(S.map(p => [p[0],p[1],RK]), RK, m, groups.klein);
      tubeRun(H, RH, m, groups.hemi);
      tubeRun(H.map(function(h){ const d = toDisk(h); return [d[0],d[1],RD]; }), RD, m, groups.disk);
      tubeBroken(H.map(function(h){ const w = toWall(h); return inWall(w) ? [-1+RW, w[1], w[2]] : null; }), () => true, RW, m, groups.wall);
    });
  }
  function movePoint(p, s){
    const h = hemi(p[0], p[1]);
    if(s <= 1) return [p[0], p[1], RK + (h[2] - RK)*s];
    if(s <= 2){ const d = toDisk(h), t = s - 1; return [h[0] + (d[0]-h[0])*t, h[1] + (d[1]-h[1])*t, h[2] + (RD-h[2])*t]; }
    const w = toWall(h); if(!w) return null; const t = s - 2;
    return [h[0] + (-1+RW-h[0])*t, h[1] + (w[1]-h[1])*t, h[2] + (w[2]-h[2])*t];
  }
  const inBox = p => Math.abs(p[0]) <= 4 && Math.abs(p[1]) <= U + 0.4 && p[2] >= 1 - V && p[2] <= 2.6 && isFinite(p[1]) && isFinite(p[2]);
  const isMoving = () => state.playing || (state.s > 0.0001 && state.s < 2.9999);
  function buildMove(){
    if(!renderer) return; clearGroup(groups.move);
    if(!isMoving()) return;
    state.chords.forEach(function(ch){ tubeBroken(samples(ch.ends,140).map(p => movePoint(p, state.s)), inBox, RM, mat(ch.color, true), groups.move); });
  }
  function dashed(a, b, color){
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a[0],a[1],a[2]), new THREE.Vector3(b[0],b[1],b[2])]);
    const l = new THREE.Line(g, new THREE.LineDashedMaterial({color:new THREE.Color(color), dashSize:0.06, gapSize:0.045}));
    l.computeLineDistances(); l.userData.ownMat = true; return l;
  }
  function dot(p){ const m = new THREE.Mesh(new THREE.SphereGeometry(0.032,16,12), mats.point); m.position.set(p[0],p[1],p[2]); return m; }
  function buildRays(){
    if(!renderer) return; const g = groups.rays; clearGroup(g);
    const K = [state.probe[0], state.probe[1], 0], H = hemi(K[0],K[1]), Pd = toDisk(H), W = toWall(H);
    g.add(dashed(K, H, T.ray));
    g.add(dashed([0,0,2], Pd, T.ray));
    if(inWall(W)) g.add(dashed([1,0,1], W, T.ray));
    else { const d = [H[0]-1, H[1], H[2]-1], L = Math.hypot(d[0],d[1],d[2]) || 1; g.add(dashed([1,0,1], [1+d[0]/L*6, d[1]/L*6, 1+d[2]/L*6], T.ray)); }
    g.add(dot([K[0],K[1],0.02])); g.add(dot(H)); g.add(dot([Pd[0],Pd[1],0.02]));
    if(inWall(W)) g.add(dot([-1+0.02, W[1], W[2]]));
  }
  const cb = name => $('[data-pj-layer="'+name+'"]').checked;
  function setVisibility(){
    if(!renderer) return;
    const mv = isMoving(), s = state.s;
    groups.klein.visible = cb("klein");
    groups.hemi.visible = cb("hemi") && (!mv || s >= 1);
    groups.disk.visible = cb("disk") && (!mv || s >= 2);
    groups.wall.visible = cb("wall") && (!mv || s >= 3);
    groups.rays.visible = cb("rays");
    groups.surf.visible = cb("surf");
    groups.labels.visible = cb("labels");
  }
  function loop(){
    if(state.playing) stepPlay(performance.now());
    if(!box.closest("[hidden]")){ controls.update(); renderer.render(scene, camera); }
    requestAnimationFrame(loop);
  }

  /* ---------------- play / stage ---------------- */
  const PH = 2600, PA = 600;
  let playT0 = 0;
  function sAt(t){ for(let i = 0; i < 3; i++){ if(t < PH) return i + t/PH; t -= PH; if(i < 2){ if(t < PA) return i + 1; t -= PA; } } return 3; }
  const tAt = s => { const i = Math.min(2, Math.floor(s)); return i*(PH+PA) + (s-i)*PH; };
  function stepPlay(now){ const s = sAt(now - playT0); if(s >= 3){ state.playing = false; state.s = 3; } else state.s = s; updateStage(); }
  const STEPS = [
    ["1","Every point of the Klein disk moves straight up onto the lower hemisphere. The chords become arcs of circles orthogonal to the equator."],
    ["2","Stereographic projection from the north pole N back onto the plane. The equator goes to the circle of radius 2, and the arcs become diameters and arcs orthogonal to it: the Poincaré disk."],
    ["3","Stereographic projection from E onto the plane that touches the sphere at the point opposite E. The equator becomes a line, and E goes to the point at infinity: the half-plane model."]
  ];
  const stepEl = $(".pj-step"), slider = $("#pj-stage"), playBtn = $('[data-pj="play"]');
  function updateStage(){
    slider.value = state.s;
    const mv = isMoving();
    if(!mv && state.s >= 2.9999) stepEl.innerHTML = '<span class="n">1–3</span>All three images are shown. Press Play to follow the projections step by step.';
    else if(!mv) stepEl.innerHTML = '<span class="n">0</span>The chords on the Klein disk, before any projection.';
    else { const i = Math.max(0, Math.min(2, Math.floor(state.s === 1 || state.s === 2 ? state.s - 1 : state.s))); stepEl.innerHTML = '<span class="n">'+STEPS[i][0]+'</span>'+STEPS[i][1]; }
    playBtn.textContent = state.playing ? "Pause" : (state.s > 0 && state.s < 3 ? "Resume" : "Play");
    setVisibility(); buildMove();
  }
  playBtn.addEventListener("click", function(){
    if(state.playing){ state.playing = false; updateStage(); return; }
    if(state.s >= 2.9999) state.s = 0;
    playT0 = performance.now() - tAt(state.s); state.playing = true; updateStage();
  });
  slider.addEventListener("input", function(){ state.playing = false; state.s = parseFloat(slider.value); updateStage(); });
  box.querySelectorAll("[data-pj-layer]").forEach(function(c){ c.addEventListener("change", setVisibility); });

  /* ---------------- flat views ---------------- */
  const kc = $(".pj-klein"), pc = $(".pj-pdisk"), hc = $(".pj-hplane");
  function prep(cv){
    const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    cv.width = Math.max(1, Math.round(r.width*dpr)); cv.height = Math.max(1, Math.round(r.height*dpr));
    const ctx = cv.getContext("2d"); ctx.setTransform(dpr,0,0,dpr,0,0); return {ctx:ctx, w:r.width, h:r.height};
  }
  function dotAt(ctx, x, y){ ctx.beginPath(); ctx.arc(x,y,5,0,Math.PI*2); ctx.fillStyle = T.ink; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = T.sheet; ctx.stroke(); }
  function polyline(ctx, pts, ok){ let on = false; ctx.beginPath(); pts.forEach(function(p){ if(p && ok(p)){ if(on) ctx.lineTo(p[0],p[1]); else { ctx.moveTo(p[0],p[1]); on = true; } } else on = false; }); ctx.stroke(); }
  const uiFont = (w, px) => w + ' ' + px + 'px "IBM Plex Sans", system-ui, sans-serif';
  let KG = {R:1, cx:0, cy:0};
  function drawKlein(){
    const o = prep(kc), ctx = o.ctx, w = o.w, h = o.h; if(w < 10) return;
    const R = Math.min(w,h)/2 - 16, cx = w/2, cy = h/2; KG = {R:R, cx:cx, cy:cy};
    const M = p => [cx + R*p[0], cy - R*p[1]];
    ctx.beginPath(); ctx.arc(cx,cy,R,0,Math.PI*2); ctx.fillStyle = T.fill; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = T.ink; ctx.stroke();
    ctx.lineCap = "round";
    state.chords.forEach(function(ch){ const a = M(ch.ends[0]), b = M(ch.ends[1]); ctx.strokeStyle = ch.color; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke(); });
    if(state.preview){ const a = M(state.preview[0]), b = M(state.preview[1]); ctx.setLineDash([6,5]); ctx.strokeStyle = T.muted; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke(); ctx.setLineDash([]); }
    const e = M([1,0]); ctx.beginPath(); ctx.arc(e[0],e[1],4.5,0,Math.PI*2); ctx.fillStyle = T.sheet; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = T.accent; ctx.stroke();
    ctx.fillStyle = T.accent; ctx.font = uiFont(600,12); ctx.textBaseline = "middle"; ctx.textAlign = "left";
    ctx.font = uiFont(600,13); ctx.fillText("E′", Math.min(e[0] + 6, w - 16), e[1] - 12);
    const p = M(state.probe); dotAt(ctx, p[0], p[1]);
  }
  function drawPDisk(){
    const o = prep(pc), ctx = o.ctx, w = o.w, h = o.h; if(w < 10) return;
    const R = Math.min(w,h)/2 - 12, cx = w/2, cy = h/2, M = p => [cx + R*p[0]/2, cy - R*p[1]/2];
    ctx.beginPath(); ctx.arc(cx,cy,R,0,Math.PI*2); ctx.fillStyle = T.fill; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = T.ink; ctx.stroke();
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    state.chords.forEach(function(ch){ ctx.strokeStyle = ch.color; ctx.lineWidth = 2.4; polyline(ctx, samples(ch.ends).map(q => M(toDisk(hemi(q[0],q[1])))), () => true); });
    const p = M(toDisk(hemi(state.probe[0], state.probe[1]))); dotAt(ctx, p[0], p[1]);
  }
  /* Flat half-plane view: shows -hpHalf <= u <= hpHalf. The buttons zoom out, zoom in, or fit
     all semicircles (the image of a chord through E' is a vertical ray, and
     chords ending near that point give very large semicircles, so "Fit" is capped). */
  const HP_DEFAULT = 4.75, HP_MIN = 1.5, HP_MAX = 400;
  let hpHalf = HP_DEFAULT;
  function hpFit(){
    let m = HP_DEFAULT/1.1;
    state.chords.forEach(function(ch){ ch.ends.forEach(function(e){
      const uv = wallUV(toWall(hemi(e[0], e[1]))); if(uv && isFinite(uv[0])) m = Math.max(m, Math.abs(uv[0]));
    }); });
    const pr = wallUV(toWall(hemi(state.probe[0], state.probe[1]))); if(pr) m = Math.max(m, Math.abs(pr[0]), pr[1]);
    return Math.min(HP_MAX, 1.1*m);
  }
  function tickStep(span){ const raw = span/8, p = Math.pow(10, Math.floor(Math.log10(raw))); return [1,2,5,10].map(f => f*p).find(st => st >= raw); }
  function drawHPlane(){
    const o = prep(hc), ctx = o.ctx, w = o.w, h = o.h; if(w < 10) return;
    const k = w/(2*hpHalf), ox = w/2, oy = h - 22, M = uv => [ox + k*uv[0], oy - k*uv[1]];
    ctx.fillStyle = T.fill; ctx.fillRect(0,0,w,oy);
    ctx.strokeStyle = T.rule; ctx.lineWidth = 1; ctx.fillStyle = T.muted; ctx.font = uiFont(400,11); ctx.textAlign = "center"; ctx.textBaseline = "top";
    const st = tickStep(2*hpHalf), dec = st < 1 ? 1 : 0;
    for(let u = Math.ceil(-hpHalf/st)*st; u <= hpHalf + 1e-9; u += st){
      const x = M([u,0])[0]; ctx.beginPath(); ctx.moveTo(x,oy); ctx.lineTo(x,oy+4); ctx.stroke();
      ctx.fillText((Math.abs(u) < 1e-9 ? "0" : u.toFixed(dec)).replace("-","−"), x, oy+6);
    }
    ctx.lineWidth = 1.5; ctx.strokeStyle = T.ink; ctx.beginPath(); ctx.moveTo(0,oy); ctx.lineTo(w,oy); ctx.stroke();
    ctx.textAlign = "right"; ctx.textBaseline = "top"; ctx.fillStyle = T.accent; ctx.font = uiFont(600,12); ctx.fillText("∞ (image of E) is above", w - 8, 6);
    ctx.save(); ctx.beginPath(); ctx.rect(0,0,w,oy+1); ctx.clip();
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    const ok = p => isFinite(p[0]) && isFinite(p[1]) && Math.abs(p[0]) < 5*w && Math.abs(p[1]) < 5*w;
    state.chords.forEach(function(ch){ ctx.strokeStyle = ch.color; ctx.lineWidth = 2.4; polyline(ctx, samples(ch.ends,400).map(function(q){ const uv = wallUV(toWall(hemi(q[0],q[1]))); return uv ? M(uv) : null; }), ok); });
    const uv = wallUV(toWall(hemi(state.probe[0], state.probe[1]))); if(uv){ const p = M(uv); if(ok(p)) dotAt(ctx, p[0], p[1]); }
    ctx.restore();
  }
  const f3 = x => (x < 0 ? "−" : " ") + Math.abs(x).toFixed(3);
  function readout(){
    const K = state.probe, H = hemi(K[0],K[1]), P = toDisk(H), W = wallUV(toWall(H));
    $('[data-pj-out="k"]').textContent = "(" + f3(K[0]) + ", " + f3(K[1]) + ")";
    $('[data-pj-out="h"]').textContent = "(" + f3(H[0]) + ", " + f3(H[1]) + ", " + f3(H[2]) + ")";
    $('[data-pj-out="p"]').textContent = "(" + f3(P[0]) + ", " + f3(P[1]) + ")";
    $('[data-pj-out="w"]').textContent = W ? "(" + f3(W[0]) + ", " + f3(W[1]) + ")" : "∞";
  }
  function drawFlat(){ drawKlein(); drawPDisk(); drawHPlane(); readout(); }
  $('[data-pj="hp-out"]').addEventListener("click", function(){ hpHalf = Math.min(HP_MAX, hpHalf*1.6); drawHPlane(); });
  $('[data-pj="hp-in"]').addEventListener("click", function(){ hpHalf = Math.max(HP_MIN, hpHalf/1.6); drawHPlane(); });
  $('[data-pj="hp-fit"]').addEventListener("click", function(){ hpHalf = hpFit(); drawHPlane(); });
  function refreshAll(){ buildStatic(); buildRays(); buildMove(); setVisibility(); drawFlat(); }

  /* ---------------- drawing on the Klein disk ---------------- */
  function toModel(e){ const r = kc.getBoundingClientRect(); return [(e.clientX - r.left - KG.cx)/KG.R, -(e.clientY - r.top - KG.cy)/KG.R]; }
  const clampIn = p => { const r = Math.hypot(p[0],p[1]); return r > 0.995 ? [p[0]*0.995/r, p[1]*0.995/r] : p; };
  let drag = null;
  kc.addEventListener("pointerdown", function(e){
    const p = toModel(e); if(Math.hypot(p[0],p[1]) > 1.03) return;
    const pp = clampIn(p), dpx = Math.hypot(p[0]-state.probe[0], p[1]-state.probe[1])*KG.R;
    drag = dpx < 14 ? {mode:"probe"} : {mode:"draw", start:pp, moved:false};
    kc.setPointerCapture(e.pointerId); e.preventDefault();
  });
  kc.addEventListener("pointermove", function(e){
    if(!drag) return; const p = clampIn(toModel(e));
    if(drag.mode === "probe"){ state.probe = p; buildRays(); drawFlat(); return; }
    if(Math.hypot(p[0]-drag.start[0], p[1]-drag.start[1])*KG.R > 8){ drag.moved = true; state.preview = chordThrough(drag.start, p); drawKlein(); }
  });
  kc.addEventListener("pointerup", function(){
    if(!drag) return;
    if(drag.mode === "draw"){
      if(drag.moved && state.preview){ if(state.chords.length >= 14) state.chords.shift(); state.chords.push({ends:state.preview, color:nextColor()}); }
      else if(!drag.moved) state.probe = drag.start;
      state.preview = null; refreshAll();
    }
    drag = null;
  });
  kc.addEventListener("pointercancel", function(){ drag = null; state.preview = null; drawKlein(); });
  $('[data-pj="undo"]').addEventListener("click", function(){ state.chords.pop(); refreshAll(); });
  $('[data-pj="clear"]').addEventListener("click", function(){ state.chords = []; refreshAll(); });
  box.querySelectorAll("[data-pj-preset]").forEach(function(b){ b.addEventListener("click", function(){ PRESETS[b.dataset.pjPreset](); refreshAll(); }); });

  /* ---------------- theme, size, start ---------------- */
  function refreshTheme(){ readTokens(); applyTheme3D(); drawFlat(); }
  try { window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", refreshTheme); } catch(e){}
  new MutationObserver(refreshTheme).observe(document.documentElement, {attributes:true, attributeFilter:["data-theme"]});
  if("ResizeObserver" in window) [kc,pc,hc].forEach(function(c){ new ResizeObserver(drawFlat).observe(c); });
  window.addEventListener("resize", drawFlat);
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ buildLabels(); drawFlat(); });

  PRESETS.parallels(); refreshAll(); updateStage();

  // load three.js the first time the 3D view comes into sight
  let started = false;
  function start3D(){
    if(started) return; started = true;
    const ready = window.THREE ? Promise.resolve() : loadScript(THREE_SRC);
    ready.then(function(){ return window.THREE.OrbitControls ? null : loadScript(ORBIT_SRC); })
      .then(init3D)
      .catch(function(){ host.innerHTML = '<p class="pj-note">The 3D view could not be loaded. The flat views still work.</p>'; });
  }
  if("IntersectionObserver" in window){
    const io = new IntersectionObserver(function(es){ if(es.some(e => e.isIntersecting)){ io.disconnect(); start3D(); } }, {rootMargin:"200px"});
    io.observe(host);
  } else start3D();
}

window.Projections = {mount:mount};
})();
