// =============================================
// kitchen.js: what happens *inside* the bowl, in real metres.
// Everything here lives in the bowl model's own space (y up, bowl floor at y = 0),
// so it tilts, scales and wobbles with the bowl. Scroll phases (0..1 each) drive it:
//   egg    cracks on the rim, shells split, yolk falls, lands and jiggles, white spreads
//   flour  the cup swings in around its lip, pours (the stream grows and its tail falls), a heap grows
//   sugar  the spoon tips, crystals fall under gravity onto the heap
//   choc   pieces drop one by one: a small rigid-body simulation (gravity, bounce, friction,
//          rolling, piece-to-piece contacts) pre-computed at load and scrubbed by scroll
//   mix    a spatula stirs, the loose ingredients swirl and fade into dough
// =============================================
import * as THREE from "./vendor/three.module.min.js";

// inner wall of the bowl (height, radius) in metres, from the Blender build
const INNER = [[0.0155, 0.0], [0.0158, 0.0124], [0.0164, 0.0297], [0.0175, 0.0445], [0.0192, 0.0537],
  [0.0216, 0.0604], [0.025, 0.0665], [0.0294, 0.0725], [0.0348, 0.0779], [0.042, 0.0825], [0.0527, 0.0862],
  [0.0651, 0.0892], [0.0754, 0.0915], [0.082, 0.0931], [0.0864, 0.0939], [0.0892, 0.0945]];
const RIM_Y = 0.092, G = 9.81;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sub = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

// height of the bowl's inner surface at radius r (and the radius of the wall at height y)
function floorY(r) {
  for (let i = 0; i < INNER.length - 1; i++) {
    const [y0, r0] = INNER[i], [y1, r1] = INNER[i + 1];
    if (r <= r1) return lerp(y0, y1, (r - r0) / Math.max(r1 - r0, 1e-9));
  }
  return RIM_Y + 0.02;
}
function wallR(y) {
  if (y <= INNER[0][0]) return 0;
  for (let i = 0; i < INNER.length - 1; i++) {
    const [y0, r0] = INNER[i], [y1, r1] = INNER[i + 1];
    if (y <= y1) return lerp(r0, r1, (y - y0) / Math.max(y1 - y0, 1e-9));
  }
  return INNER[INNER.length - 1][1];
}

// seeded random, so every visitor sees the same physics
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function noiseTexture(size = 256, seed = 1) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  const img = g.createImageData(size, size);
  const r = rng(seed);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 110 + r() * 145;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}

// heap surfaces (flour, then sugar on top) that follow the bowl's curve
const HEAPS = {
  flour: { R: 0.075, h: 0.042, cx: -0.004, cz: 0.004 },
  sugar: { R: 0.042, h: 0.014, cx: 0.012, cz: 0.006 },
};
function heapTop(kind, x, z, grow) {
  const H = HEAPS[kind];
  const d = Math.hypot(x - H.cx, z - H.cz) / H.R;
  return d >= 1 ? 0 : grow * H.h * Math.pow(1 - d * d, 1.3) * (1 + 0.08 * Math.sin(x * 400) * Math.cos(z * 350));
}
function surfaceY(x, z, gF = 1, gS = 1) {
  const r = Math.hypot(x, z);
  const base = floorY(r);
  const f = heapTop("flour", x, z, gF);
  const s = f > 0 ? heapTop("sugar", x, z, gS) : 0;
  return base + f + s;
}

function heapMesh(kind, mat) {
  const H = HEAPS[kind];
  const geo = new THREE.CircleGeometry(H.R, 56, 0, Math.PI * 2);
  geo.rotateX(-Math.PI / 2);
  // densify: rebuild as a polar grid so the surface can bulge
  const rings = 22, segs = 72, pos = [], idx = [], uv = [];
  for (let i = 0; i <= rings; i++) {
    for (let j = 0; j <= segs; j++) {
      const r = (i / rings) * H.R, a = (j / segs) * Math.PI * 2;
      pos.push(H.cx + Math.cos(a) * r, 0, H.cz + Math.sin(a) * r);
      uv.push(0.5 + Math.cos(a) * i / rings / 2, 0.5 + Math.sin(a) * i / rings / 2);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = i * (segs + 1) + j, b = a + segs + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  geo.dispose();
  const g2 = new THREE.BufferGeometry();
  g2.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g2.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g2.setIndex(idx);
  const mesh = new THREE.Mesh(g2, mat);
  mesh.userData.base = pos.slice();
  return mesh;
}
function shapeHeap(mesh, kind, gF, gS) {
  const p = mesh.geometry.attributes.position, base = mesh.userData.base;
  for (let i = 0; i < p.count; i++) {
    const x = base[i * 3], z = base[i * 3 + 2];
    const r = Math.hypot(x, z);
    const y = kind === "flour"
      ? floorY(r) + heapTop("flour", x, z, gF) + 0.0004
      : floorY(r) + heapTop("flour", x, z, gF) + heapTop("sugar", x, z, gS) + 0.0006;
    p.setY(i, y);
  }
  p.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

// ---- chocolate: geometry for chunks and chips ----
function chunkGeo(r, rand) {
  const g = new THREE.IcosahedronGeometry(r, 0);
  const p = g.attributes.position;
  const sx = 0.8 + rand() * 0.5, sy = 0.55 + rand() * 0.3, sz = 0.8 + rand() * 0.4;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * sx * (0.9 + rand() * 0.2), p.getY(i) * sy, p.getZ(i) * sz * (0.9 + rand() * 0.2));
  g.computeVertexNormals();
  return g;
}
function chipGeo(r) {
  const pts = [[0, 0], [0.5, 0], [0.56, 0.08], [0.45, 0.3], [0.22, 0.56], [0.06, 0.82], [0, 0.9]]
    .map(([x, y]) => new THREE.Vector2(x * r * 2, y * r * 2));
  const g = new THREE.LatheGeometry(pts, 18);
  g.translate(0, -r * 0.6, 0);
  return g;
}

// ---- the rigid-body pass for falling chocolate (run once) ----
function simulateChocolate(pieces, rand) {
  const DT = 1 / 240, T = 2.6, REC = 1 / 60;
  const n = pieces.length;
  const st = pieces.map((pc, i) => ({
    p: new THREE.Vector3((rand() - 0.5) * 0.08, 0.34 + rand() * 0.06, (rand() - 0.5) * 0.06),
    v: new THREE.Vector3((rand() - 0.5) * 0.15, -0.2, (rand() - 0.5) * 0.15),
    q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 6, rand() * 6, rand() * 6)),
    w: new THREE.Vector3((rand() - 0.5) * 18, (rand() - 0.5) * 18, (rand() - 0.5) * 18),
    start: i * 0.055 + rand() * 0.03, r: pc.r, live: false, landed: -1,
  }));
  const frames = [];
  const tmpN = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), axis = new THREE.Vector3();
  let rec = 0;
  for (let t = 0; t <= T + 1e-9; t += DT) {
    for (const s of st) {
      if (t < s.start) continue;
      s.live = true;
      s.v.y -= G * DT;
      s.p.addScaledVector(s.v, DT);
      // surface contact (bowl floor + flour + sugar heap)
      const yS = surfaceY(s.p.x, s.p.z);
      if (s.p.y - s.r * 0.6 < yS) {
        const e = 0.004;  // slope normal from the surface height field
        const dx = (surfaceY(s.p.x + e, s.p.z) - surfaceY(s.p.x - e, s.p.z)) / (2 * e);
        const dz = (surfaceY(s.p.x, s.p.z + e) - surfaceY(s.p.x, s.p.z - e)) / (2 * e);
        tmpN.set(-dx, 1, -dz).normalize();
        s.p.y = yS + s.r * 0.6;
        const vn = s.v.dot(tmpN);
        if (vn < 0) {
          s.v.addScaledVector(tmpN, -(1 + 0.28) * vn);                 // restitution
          const vt = s.v.clone().addScaledVector(tmpN, -s.v.dot(tmpN));
          s.v.addScaledVector(vt, -0.35);                               // friction
          if (s.landed < 0 && -vn > 0.3) s.landed = t;
        }
        s.v.multiplyScalar(0.985);
        // rolling: spin follows the slide
        axis.crossVectors(tmpN, s.v);
        s.w.lerp(axis.multiplyScalar(1 / Math.max(s.r, 1e-3)), 0.2);
      }
      // wall
      const rr = Math.hypot(s.p.x, s.p.z), lim = wallR(s.p.y) - s.r * 0.7;
      if (s.p.y < RIM_Y && rr > lim && lim > 0) {
        const nx = s.p.x / rr, nz = s.p.z / rr;
        s.p.x = nx * lim; s.p.z = nz * lim;
        const vr = s.v.x * nx + s.v.z * nz;
        if (vr > 0) { s.v.x -= 1.3 * vr * nx; s.v.z -= 1.3 * vr * nz; }
      }
      s.w.multiplyScalar(0.992);
      const wl = s.w.length();
      if (wl > 1e-6) {
        tmpQ.setFromAxisAngle(axis.copy(s.w).divideScalar(wl), wl * DT);
        s.q.premultiply(tmpQ);
      }
    }
    // piece-to-piece contacts (equal masses)
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = st[i], b = st[j];
      if (!a.live || !b.live) continue;
      const d = tmpN.subVectors(b.p, a.p), L = d.length(), m = (a.r + b.r) * 0.75;
      if (L > 1e-6 && L < m) {
        d.divideScalar(L);
        const push = (m - L) / 2;
        a.p.addScaledVector(d, -push);
        b.p.addScaledVector(d, push);
        const rel = b.v.dot(d) - a.v.dot(d);
        if (rel < 0) { a.v.addScaledVector(d, rel * 0.6); b.v.addScaledVector(d, -rel * 0.6); }
      }
    }
    if (t >= rec - 1e-9) {
      frames.push(st.map((s) => [s.live ? 1 : 0, s.p.x, s.p.y, s.p.z, s.q.x, s.q.y, s.q.z, s.q.w]));
      rec += REC;
    }
  }
  return { frames, duration: T, landings: st.map((s) => s.landed) };
}

// =============================================
export function setupKitchen(items) {
  const bowl = items.Bowl, dough = items.DoughBowl;
  const space = new THREE.Group();          // bowl space (metres, y up, floor at 0)
  bowl.model.add(space);
  const rand = rng(20261218);
  const bump = noiseTexture(256, 7);

  const M = {
    flour: new THREE.MeshStandardMaterial({ color: 0xf4f0e7, roughness: 0.95, bumpMap: bump, bumpScale: 1.2, side: THREE.DoubleSide }),
    sugar: new THREE.MeshPhysicalMaterial({ color: 0xf6f6f8, roughness: 0.28, bumpMap: bump, bumpScale: 2, clearcoat: 0.4, side: THREE.DoubleSide }),
    choc: new THREE.MeshPhysicalMaterial({ color: 0x3a2118, roughness: 0.4, clearcoat: 0.3, clearcoatRoughness: 0.35, bumpMap: bump, bumpScale: 0.6 }),
    // point sizes are in screen-space world units (the page's "recipe units"), not metres
    dust: new THREE.PointsMaterial({ color: 0xf7f4ee, size: 0.45, transparent: true, opacity: 0.8, depthWrite: false }),
    crystal: new THREE.PointsMaterial({ color: 0xffffff, size: 0.28, transparent: true, opacity: 0.95, depthWrite: false }),
  };
  const fadeables = [];   // materials of loose ingredients, faded while mixing
  const track = (mat) => { mat.userData.baseOpacity = mat.opacity; fadeables.push(mat); return mat; };

  // ---- an actor: a loaded model moved into bowl space, rotating about a chosen pivot ----
  function actor(item, pivotOf) {
    const pivot = new THREE.Group(), body = item.model;
    body.parent?.remove(body);
    body.position.set(0, 0, 0);
    body.updateMatrixWorld(true);
    const p = pivotOf(body);
    body.position.copy(p).negate();
    pivot.add(body);
    pivot.visible = false;
    space.add(pivot);
    return { pivot, body, mats: item.mats.filter((m) => !m.map?.isCanvasTexture), parts: item.parts };
  }
  const centreOf = (o) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
  const setOp = (mats, o) => mats.forEach((m) => {
    const b = m.userData.baseOpacity ?? 1;
    m.transparent = o < 0.999 || b < 0.999;
    m.opacity = b * o;
    m.depthWrite = o >= 0.999 && b >= 0.999;
  });

  const egg = actor(items.Egg, centreOf);
  const cracked = actor(items.EggCracked, centreOf);
  cracked.parts["EggCracked.Yolk"].visible = false;
  cracked.parts["EggCracked.White"].visible = false;
  const shellL = cracked.parts["EggCracked.ShellLeft"], shellR = cracked.parts["EggCracked.ShellRight"];
  const shellL0 = shellL.position.clone(), shellR0 = shellR.position.clone();

  // yolk + white: copies of the cracked-egg parts, re-centred so they can fall and jiggle
  const mk = (src, opacityScale = 1) => {
    const g = src.geometry.clone();
    g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new THREE.Vector3());
    g.translate(-c.x, -c.y, -c.z);
    const m = track(src.material.clone());
    m.opacity *= opacityScale;
    m.userData.baseOpacity = m.opacity;
    const mesh = new THREE.Mesh(g, m);
    mesh.visible = false;
    space.add(mesh);
    return mesh;
  };
  const yolk = mk(items.EggCracked.parts["EggCracked.Yolk"]);
  const white = mk(items.EggCracked.parts["EggCracked.White"], 0.9);

  // flour cup: pivots about its lip (top of the stream) so it tips like a real pour
  const stream = items.MeasuringCup.parts["MeasuringCup.Stream"];
  const cupDust = items.MeasuringCup.parts["MeasuringCup.Dust"];
  let streamLen = 0.16;
  const cup = actor(items.MeasuringCup, () => {
    const b = new THREE.Box3().setFromObject(stream);
    streamLen = b.max.y - b.min.y;
    return new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2);
  });
  const CUP_SCALE = 0.62;                 // a quarter-cup measure, so the pour fits the frame
  cup.pivot.scale.setScalar(CUP_SCALE);
  const clipLow = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), clipHigh = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  stream.traverse((o) => { if (o.isMesh) o.material.clippingPlanes = [clipLow, clipHigh]; });
  if (cupDust) cupDust.visible = false;
  const flourHeap = heapMesh("flour", track(M.flour));
  flourHeap.visible = false;
  space.add(flourHeap);

  // sugar spoon: pivots about the middle of its bowl
  const spoon = actor(items.Spoon, () => centreOf(items.Spoon.parts["Spoon.Bowl"]));
  const spoonSugar = items.Spoon.parts["Spoon.Sugar"], spoonCrystals = items.Spoon.parts["Spoon.Crystals"];
  if (spoonCrystals) spoonCrystals.visible = false;
  const sugarHeap = heapMesh("sugar", track(M.sugar));
  sugarHeap.visible = false;
  space.add(sugarHeap);

  // falling particles: flour dust and sugar crystals
  function particles(n, mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    pts.visible = false;
    space.add(pts);
    pts.userData.seed = Array.from({ length: n }, () => [rand(), rand(), rand(), rand()]);
    return pts;
  }
  const dustPts = particles(260, track(M.dust));
  const sugarPts = particles(420, track(M.crystal));

  // chocolate pieces + their simulation
  const pieces = [];
  for (let i = 0; i < 16; i++) {
    const isChip = i % 3 !== 0;
    const r = isChip ? 0.0055 + rand() * 0.0015 : 0.008 + rand() * 0.004;
    const mesh = new THREE.Mesh(isChip ? chipGeo(r) : chunkGeo(r, rand), track(M.choc));
    mesh.visible = false;
    space.add(mesh);
    pieces.push({ mesh, r });
  }
  const sim = simulateChocolate(pieces, rand);

  // mixing: a copy of the dough (and its chips) rises, the spatula stirs
  const mixDough = new THREE.Group();
  for (const n of ["DoughBowl.Dough", "DoughBowl.Chips"]) {
    const src = dough.parts[n];
    if (src) { const c = src.clone(); c.material = src.material.clone(); mixDough.add(c); }
  }
  mixDough.visible = false;
  space.add(mixDough);
  const doughMats = [];
  mixDough.traverse((o) => { if (o.isMesh) { o.material.userData.baseOpacity = 1; doughMats.push(o.material); } });
  const spatula = new THREE.Group();
  for (const n of ["DoughBowl.SpatulaBlade", "DoughBowl.SpatulaHandle"]) {
    const src = dough.parts[n];
    if (src) { const c = src.clone(); c.material = src.material.clone(); spatula.add(c); }
  }
  spatula.visible = false;
  space.add(spatula);

  // bowl wobble: damped springs kicked by impacts (in phase time)
  const kicks = [];
  const wobble = (now) => {
    let z = 0;
    for (const [t0, amp] of kicks) {
      const dt = now - t0;
      if (dt > 0 && dt < 0.25) z += amp * Math.exp(-dt * 22) * Math.sin(dt * 260);
    }
    return z;
  };

  const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
  const SPOON_AXIS = new THREE.Vector3(0.87, 0, 0.5).normalize();

  // ----------------------------------------------------------------
  // update(phases): phases are 0..1 progress values for each step; `p` is overall scroll (0..1)
  // ----------------------------------------------------------------
  function update(ph, p) {
    kicks.length = 0;
    const { egg: e = 0, flour: f = 0, sugar: s = 0, choc: c = 0, mix: m = 0 } = ph;
    const before = m < 1;

    // ---- egg ----
    const impact = new THREE.Vector3(0.07, RIM_Y + 0.03, 0.01);
    const fall = sub(e, 0, 0.42);
    egg.pivot.visible = e > 0 && e < 0.42;
    if (egg.pivot.visible) {
      egg.pivot.position.set(impact.x, lerp(0.5, impact.y, fall * fall), impact.z);
      egg.pivot.rotation.set(0.2, fall * 5, lerp(0.6, 0.15, fall));
    }
    const ck = sub(e, 0.42, 0.95);
    cracked.pivot.visible = e >= 0.42 && ck < 1;
    if (cracked.pivot.visible) {
      cracked.pivot.position.copy(impact);
      cracked.pivot.rotation.set(0, 0.4, 0);
      const k = easeOut(ck);
      shellL.position.set(shellL0.x - 0.022 * k, shellL0.y + 0.012 * Math.sin(k * 3) - 0.02 * k * k, shellL0.z);
      shellR.position.set(shellR0.x + 0.022 * k, shellR0.y + 0.012 * Math.sin(k * 3) - 0.02 * k * k, shellR0.z);
      shellL.rotation.set(0, 0, 0.9 * k);
      shellR.rotation.set(0, 0, -0.9 * k);
      setOp(cracked.mats, 1 - sub(ck, 0.55, 1));
    }
    if (e >= 0.42) kicks.push([0.42, 0.035]);
    // yolk falls from the crack, lands, jiggles; the white spreads beneath it
    const yd = sub(e, 0.46, 0.7), jig = sub(e, 0.7, 1);
    const land = new THREE.Vector3(0.028, 0, -0.004);
    const yR = 0.0115 * 0.88;
    yolk.visible = white.visible = e > 0.46 && before;
    if (yolk.visible) {
      const gF = sub(f, 0.3, 0.75), gS = sub(s, 0.45, 0.8);
      const floorAt = surfaceY(land.x, land.z, 0, 0);
      const x = lerp(impact.x - 0.01, land.x, easeOut(yd)), z = lerp(impact.z, land.z, yd);
      const y = jig > 0 || yd >= 1 ? floorAt + yR * 0.85 : lerp(impact.y - 0.01, floorAt + yR * 0.85, yd * yd);
      // flour later heaps around the yolk; keep it peeking out of the heap
      const rise = Math.max(0, heapTop("flour", land.x, land.z, gF) * 0.55 + heapTop("sugar", land.x, land.z, gS) * 0.3);
      yolk.position.set(x, y + rise, z);
      const sq = jig > 0 ? 1 - 0.24 * Math.exp(-jig * 5) * Math.cos(jig * 26) : 1 + 0.15 * yd;
      yolk.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      const spread = easeOut(sub(e, 0.66, 1));
      white.position.set(x, floorAt + 0.0025 + rise * 0.9, z);
      white.scale.set(lerp(0.7, 2.1, spread), lerp(0.9, 0.16, spread), lerp(0.7, 1.9, spread));
      if (yd >= 1) kicks.push([0.7, 0.012]);
    }

    // ---- flour: swing in around the lip, pour, tip back ----
    const fin = easeOut(sub(f, 0, 0.22)), pour = sub(f, 0.18, 0.55), stop = sub(f, 0.66, 0.82), fout = ease(sub(f, 0.78, 1));
    cup.pivot.visible = f > 0 && f < 1;
    const gF = ease(sub(f, 0.28, 0.8));
    if (cup.pivot.visible) {
      const target = new THREE.Vector3(-0.004, 0.046 + streamLen * CUP_SCALE, 0.004);   // stream lands on the heap
      cup.pivot.position.set(target.x + (1 - fin) * 0.32 + fout * 0.3, target.y + (1 - fin) * 0.12 + fout * 0.1, target.z);
      const upright = 0.87;                                   // the model is stored mid-pour
      cup.pivot.rotation.set(0, 0, lerp(upright, 0, ease(sub(f, 0.1, 0.3))) + upright * ease(sub(f, 0.7, 0.9)));
      cup.pivot.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(stream);
      // the stream grows down from the lip, then its tail falls away after the cup tips back
      clipLow.set(new THREE.Vector3(0, 1, 0), -(b.max.y - pour * (b.max.y - b.min.y)));
      clipHigh.set(new THREE.Vector3(0, -1, 0), b.max.y - stop * (b.max.y - b.min.y) + 1e-4);
      stream.visible = pour > 0 && stop < 1;
    }
    flourHeap.visible = gF > 0 && before;
    if (flourHeap.visible) shapeHeap(flourHeap, "flour", gF, 0);
    // dust puffs where the stream lands
    dustPts.visible = pour > 0.2 && f < 0.9 && before;
    if (dustPts.visible) {
      const pa = dustPts.geometry.attributes.position, seed = dustPts.userData.seed;
      const t = f * 6;
      seed.forEach(([a, b, cc, d], i) => {
        const life = (t + a) % 1, ang = b * Math.PI * 2, rr = 0.012 + life * 0.05 * cc;
        pa.setXYZ(i, -0.004 + Math.cos(ang) * rr, 0.034 + life * 0.03 * d + 0.004, 0.004 + Math.sin(ang) * rr);
      });
      pa.needsUpdate = true;
      M.dust.opacity = 0.7 * (1 - sub(f, 0.7, 0.9)) * M.dust.userData.baseOpacity;
    }

    // ---- sugar: the spoon swoops in, tips about its long axis, crystals fall ----
    const sin_ = easeOut(sub(s, 0, 0.25)), tip = ease(sub(s, 0.28, 0.5)), sback = ease(sub(s, 0.7, 0.85)), sout = ease(sub(s, 0.8, 1));
    spoon.pivot.visible = s > 0 && s < 1;
    const gS = ease(sub(s, 0.4, 0.8));
    if (spoon.pivot.visible) {
      spoon.pivot.position.set(0.012 + (1 - sin_) * 0.3 + sout * 0.32, RIM_Y + 0.055 + (1 - sin_) * 0.1 + sout * 0.12, 0.006);
      spoon.pivot.quaternion.setFromAxisAngle(SPOON_AXIS, 1.15 * tip * (1 - sback));
      if (spoonSugar) spoonSugar.scale.set(1, Math.max(0.05, 1 - sub(s, 0.32, 0.62)), 1);
    }
    sugarHeap.visible = gS > 0 && before;
    if (sugarHeap.visible) shapeHeap(sugarHeap, "sugar", gF, gS);
    sugarPts.visible = s > 0.3 && s < 0.85 && before;
    if (sugarPts.visible) {
      const pa = sugarPts.geometry.attributes.position, seed = sugarPts.userData.seed;
      const from = new THREE.Vector3(0.006, RIM_Y + 0.05, 0.006);
      seed.forEach(([a, b, cc, d], i) => {
        const t0 = 0.32 + a * 0.38, dt = (s - t0) * 1.6;      // phase -> seconds
        if (dt < 0) { pa.setXYZ(i, 0, -1, 0); return; }
        const x = from.x + (b - 0.5) * 0.02 + (cc - 0.5) * 0.04 * dt, z = from.z + (d - 0.5) * 0.02;
        const y = from.y - 0.5 * G * dt * dt;
        const ground = surfaceY(x, z, gF, gS);
        pa.setXYZ(i, x, Math.max(y, ground + 0.0008), z);
      });
      pa.needsUpdate = true;
    }

    // ---- chocolate: scrub the simulation ----
    const simT = c * sim.duration;
    const fi = Math.min(sim.frames.length - 1, Math.floor(simT * 60));
    const fr = sim.frames[fi];
    pieces.forEach((pc, i) => {
      const [live, x, y, z, qx, qy, qz, qw] = fr[i];
      pc.mesh.visible = c > 0 && live > 0 && before;
      if (pc.mesh.visible) {
        pc.mesh.position.set(x, y, z);
        pc.mesh.quaternion.set(qx, qy, qz, qw);
      }
      const L = sim.landings[i];
      if (L > 0) kicks.push([L / sim.duration, 0.006]);
    });

    // ---- mixing: the spatula stirs, the loose ingredients swirl into dough ----
    const enter = easeOut(sub(m, 0, 0.12)), stirT = sub(m, 0.1, 0.92);
    const turns = 3, theta = ease(stirT) * Math.PI * 2 * turns;
    spatula.visible = m > 0 && before;
    if (spatula.visible) {
      const env = Math.sin(Math.PI * stirT);
      spatula.position.set(Math.cos(theta) * 0.026 * env, (1 - enter) * 0.14 + 0.004 * Math.sin(theta * 2) * env, Math.sin(theta) * 0.026 * env);
      spatula.rotation.set(0.05 * Math.sin(theta) * env, -theta, 0.05 * Math.cos(theta * 2) * env);
    }
    const swirl = ease(stirT) * Math.PI * 1.6;
    const fade = 1 - sub(m, 0.25, 0.85);
    const looseGroupRot = swirl;
    [yolk, white, ...pieces.map((pc) => pc.mesh)].forEach((o) => {
      if (!o.visible || m <= 0) return;
      const r = Math.hypot(o.position.x, o.position.z), a = Math.atan2(o.position.z, o.position.x) + looseGroupRot;
      const rr = r * (1 - 0.5 * sub(m, 0.2, 0.9));
      o.position.x = Math.cos(a) * rr;
      o.position.z = Math.sin(a) * rr;
      o.position.y -= 0.012 * sub(m, 0.3, 0.9);
    });
    flourHeap.rotation.y = sugarHeap.rotation.y = m > 0 ? looseGroupRot : 0;
    for (const mat of fadeables) {
      if (mat === M.dust) continue;
      const b = mat.userData.baseOpacity ?? 1;
      mat.transparent = fade < 0.999 || b < 0.999;
      mat.opacity = b * fade;
      mat.depthWrite = fade >= 0.999 && b >= 0.999;
    }
    mixDough.visible = m > 0.12 && before;
    if (mixDough.visible) {
      const g = ease(sub(m, 0.12, 0.95));
      // rises from the floor of the bowl, narrower while low so it never pokes through the wall
      const sy = lerp(0.3, 1, g), sxz = lerp(0.8, 1, g), floor = INNER[0][0];
      mixDough.scale.set(sxz, sy, sxz);
      mixDough.position.y = floor * (1 - sy);
      mixDough.rotation.y = (1 - g) * Math.PI * 1.2;      // settles at the same pose as the dough bowl
      setOp(doughMats, Math.min(1, sub(m, 0.12, 0.4)));
    }

    // wobble: impacts kick, stirring rocks the bowl gently
    const now = e > 0 && f === 0 ? e : -1;
    let wz = 0;
    if (now >= 0) wz += wobble(now);
    if (c > 0 && m === 0) for (const [t0, amp] of kicks) { const dt = c - t0; if (t0 > 0 && dt > 0 && dt < 0.2) wz += amp * Math.exp(-dt * 30) * Math.sin(dt * 300); }
    if (m > 0 && m < 1) wz += 0.02 * Math.sin(theta * 2) * Math.sin(Math.PI * stirT);
    return { wobble: wz };
  }

  return { update };
}
