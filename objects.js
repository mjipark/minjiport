// Objects on the page, all in grey tones:
// 1) Hero: things Minji likes as 3D objects on white plates around her portrait;
//    hovering one pulls it toward the cursor, lifts it and spins it.
// 2) Anatomy: a floating rock island with a small tree (after "Reality, by design."),
//    annotated with callout lines that stay pinned to the object as it turns.
import * as THREE from "./vendor/three.module.min.js";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function makeRenderer(canvas){
  try {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    return r;
  } catch (e) { return null; }
}
function lights(scene){
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8c91, 1.9));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(-3, 6, 5);
  scene.add(key);
}
function onVisible(el, cb){
  let vis = true;
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; cb(vis); }).observe(el);
  return () => vis;
}

/* ---------------- 1. things Minji likes, around her ---------------- */
(function things(){
  const canvas = document.getElementById("things");
  if (!canvas) return;
  const renderer = makeRenderer(canvas);
  if (!renderer) return;
  renderer.shadowMap.enabled = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 100);
  camera.position.set(0, 0, 22);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9ca1, 2.0));
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(-4, 6, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 0.8); rim.position.set(5, -2, -4); scene.add(rim);

  const M = (c, r = 0.55, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0, ...extra });
  const W = 0xf4f4f5, L = 0xd6d7da, G = 0xa3a5aa, D = 0x5b5d62, K = 0x2b2c2f;

  function rounded(w, h, d, r){
    const sh = new THREE.Shape();
    const x = -w / 2, y = -h / 2;
    sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r);
    sh.lineTo(x + w, y + h - r); sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    sh.lineTo(x + r, y + h); sh.quadraticCurveTo(x, y + h, x, y + h - r);
    sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y);
    const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: Math.min(r, d) * 0.4, bevelThickness: Math.min(r, d) * 0.4, bevelSegments: 3, curveSegments: 8 });
    g.translate(0, 0, -d / 2);
    return g;
  }

  // 01 running shoe
  function shoe(){
    const g = new THREE.Group();
    const p = new THREE.Shape();
    p.moveTo(-1.15, 0); p.lineTo(1.05, 0); p.quadraticCurveTo(1.4, 0.02, 1.32, 0.22);
    p.quadraticCurveTo(1.15, 0.42, 0.55, 0.5); p.lineTo(-0.15, 0.82); p.lineTo(-0.35, 0.86);
    p.quadraticCurveTo(-0.55, 0.62, -0.8, 0.64); p.lineTo(-1.08, 0.82); p.quadraticCurveTo(-1.25, 0.5, -1.15, 0);
    const upper = new THREE.ExtrudeGeometry(p, { depth: 0.7, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 4, curveSegments: 16 });
    upper.translate(0, 0.18, -0.35);
    g.add(new THREE.Mesh(upper, M(W, 0.7)));
    const sole = new THREE.Mesh(rounded(2.7, 0.26, 0.9, 0.12), M(K, 0.8));
    sole.position.set(0.08, 0.1, 0); g.add(sole);
    const swoosh = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 6, 20, Math.PI * 0.8), M(G));
    swoosh.position.set(0.1, 0.45, 0.48); swoosh.rotation.z = Math.PI * 1.1; g.add(swoosh);
    for (let i = 0; i < 4; i++) {
      const lace = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 6), M(D));
      lace.rotation.x = Math.PI / 2; lace.position.set(0.05 + i * 0.16, 0.78 - i * 0.07, 0); g.add(lace);
    }
    g.scale.setScalar(0.62);
    return g;
  }
  // 02 iced coffee
  function coffee(){
    const g = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 1.5, 32, 1, true),
      M(W, 0.15, { transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    g.add(cup);
    const drink = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.4, 1.1, 32), M(D, 0.4));
    drink.position.y = -0.18; g.add(drink);
    const milk = new THREE.Mesh(new THREE.CylinderGeometry(0.51, 0.47, 0.28, 32), M(L, 0.5));
    milk.position.y = 0.3; g.add(milk);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 32), M(W, 0.3));
    lid.position.y = 0.78; g.add(lid);
    const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 10), M(K, 0.5));
    straw.position.set(0.15, 1.2, 0); straw.rotation.z = -0.18; g.add(straw);
    g.scale.setScalar(0.72);
    return g;
  }
  // 03 drawing: sketchbook + pencils
  function drawing(){
    const g = new THREE.Group();
    const book = new THREE.Mesh(rounded(1.5, 1.9, 0.14, 0.06), M(W, 0.8));
    g.add(book);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.95, 0.2), M(K));
    band.position.x = 0.55; g.add(band);
    [[G, -0.2], [D, 0.05], [L, 0.3]].forEach(([c, x], i) => {
      const pg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.6, 6), M(c, 0.6));
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 6), M(0xe8d9c4, 0.8));
      tip.position.y = 0.91;
      const lead = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 6), M(K));
      lead.position.y = 1.0;
      pg.add(body, tip, lead);
      pg.position.set(x - 0.1, -0.1 + i * 0.05, 0.2);
      pg.rotation.z = -0.5 + i * 0.12;
      g.add(pg);
    });
    g.rotation.x = -0.25;
    g.scale.setScalar(0.72);
    return g;
  }
  // 04 film camera
  function camera35(){
    const g = new THREE.Group();
    g.add(new THREE.Mesh(rounded(2.0, 1.15, 0.6, 0.12), M(K, 0.5)));
    const top = new THREE.Mesh(rounded(1.9, 0.35, 0.5, 0.08), M(L, 0.35));
    top.position.y = 0.72; g.add(top);
    const prism = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 0.35, 4), M(L, 0.35));
    prism.rotation.y = Math.PI / 4; prism.position.y = 1.0; g.add(prism);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.55, 32), M(D, 0.4));
    lens.rotation.x = Math.PI / 2; lens.position.z = 0.5; g.add(lens);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 32), M(0x1c1d20, 0.05, { metalness: 0.3 }));
    glass.rotation.x = Math.PI / 2; glass.position.z = 0.79; g.add(glass);
    const button = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 16), M(G));
    button.position.set(0.7, 0.95, 0); g.add(button);
    g.scale.setScalar(0.6);
    return g;
  }
  // 05 laptop
  function laptop(){
    const g = new THREE.Group();
    const base = new THREE.Mesh(rounded(2.4, 1.6, 0.08, 0.1), M(L, 0.35));
    base.rotation.x = -Math.PI / 2; g.add(base);
    const keys = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.02, 0.8), M(G, 0.6));
    keys.position.set(0, 0.06, -0.15); g.add(keys);
    const lid = new THREE.Group();
    const screen = new THREE.Mesh(rounded(2.4, 1.55, 0.06, 0.1), M(L, 0.35));
    screen.position.y = 0.78; lid.add(screen);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 1.3), M(K, 0.2));
    panel.position.set(0, 0.8, 0.05); lid.add(panel);
    const glyph = new THREE.Mesh(new THREE.CircleGeometry(0.16, 24), M(W, 0.4));
    glyph.position.set(0, 0.8, 0.06); lid.add(glyph);
    lid.position.set(0, 0.02, -0.78); lid.rotation.x = -0.3;
    g.add(lid);
    g.rotation.x = 0.35;
    g.scale.setScalar(0.55);
    return g;
  }
  // 06 paper plane (Korea <-> Thailand)
  function plane(){
    const g = new THREE.Group();
    const v = [0, 0, 1.4,  -0.9, 0.1, -0.9,  0, -0.25, -0.8,   0, 0, 1.4,  0, -0.25, -0.8,  0.9, 0.1, -0.9,
               0, 0, 1.4,  0, -0.25, -0.8,  0.05, -0.45, -0.75];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, M(G, 0.6, { side: THREE.DoubleSide, flatShading: true })));
    g.rotation.set(0.5, -0.6, 0.2);
    g.scale.setScalar(1.05);
    return g;
  }

  const builders = [shoe, coffee, drawing, camera35, laptop, plane];
  const tags = Array.from(document.querySelectorAll("#thingTags .tag"));
  // positions around the portrait (world units at z=0); left column, right column
  const wide = [[-4.6, 1.8], [4.5, 2.0], [-5.3, -0.6], [5.2, -0.4], [-3.4, -2.3], [3.5, -2.35]];
  const narrow = [[-1.42, 1.85], [1.42, 1.85], [-1.42, -2.05], [1.42, -2.05], [0, 99], [0, 99]];
  const items = builders.map((build, i) => {
    const holder = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.CircleGeometry(1.05, 48), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    plate.position.z = -0.6;
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.08, 64), new THREE.MeshBasicMaterial({ color: 0x2a2b2e, transparent: true, opacity: 0.15 }));
    ring.position.z = -0.59;
    const obj = build();
    holder.add(plate, ring, obj);
    holder.userData = { obj, i, hover: 0, home: new THREE.Vector3(), pull: new THREE.Vector3(), spin: 0.25 + Math.random() * 0.25, phase: Math.random() * 6 };
    scene.add(holder);
    return holder;
  });
  function layout(){
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    const small = w < 760;
    const pts = small ? narrow : wide;
    const sx = small ? Math.min(1, (w / h) / 0.46) : Math.min(1, (w / h) / 1.6);
    items.forEach((it, i) => {
      it.userData.home.set(pts[i][0] * sx, pts[i][1], 0);
      it.scale.setScalar(small ? 0.36 : 0.78);
      const show = !small || i < 4;            // phones: four objects at the corners
      it.visible = show;
      if (tags[i]) tags[i].hidden = !show;
    });
  }
  window.addEventListener("resize", layout); layout();

  // pointer: raycast against the plates for hover, and remember the world point for the magnetic pull
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(9, 9), plane0 = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const mouse = new THREE.Vector3(99, 99, 0);
  let hovered = null;
  const hero = canvas.parentElement;
  hero.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    ray.ray.intersectPlane(plane0, mouse);
  });
  hero.addEventListener("pointerleave", () => { ndc.set(9, 9); mouse.set(99, 99, 0); });
  hero.addEventListener("click", (e) => {
    if (hovered && !e.target.closest("a")) window.location.href = "hobbies.html";
  });

  const visible = onVisible(canvas, () => {});
  const clock = new THREE.Clock();
  const sp = new THREE.Vector3();
  let t = 0;
  function frame(){
    const dt = Math.min(clock.getDelta(), 0.05);
    t += reduceMotion ? 0 : dt;
    // which plate is under the cursor? (distance in world units to each home)
    let best = null, bestD = 1.25;
    items.forEach((it) => {
      if (!it.visible) return;
      const d = Math.hypot(mouse.x - it.position.x, mouse.y - it.position.y) / it.scale.x;
      if (d < bestD) { bestD = d; best = it; }
    });
    if (best !== hovered) { hovered = best; hero.style.cursor = hovered ? "pointer" : ""; }

    items.forEach((it, i) => {
      const u = it.userData;
      u.hover += ((it === hovered ? 1 : 0) - u.hover) * 0.12;
      // magnetic pull toward the cursor while hovered, spring back otherwise
      const tx = it === hovered ? (mouse.x - u.home.x) * 0.35 : 0;
      const ty = it === hovered ? (mouse.y - u.home.y) * 0.35 : 0;
      u.pull.x += (tx - u.pull.x) * 0.12; u.pull.y += (ty - u.pull.y) * 0.12;
      it.position.set(u.home.x + u.pull.x, u.home.y + u.pull.y + Math.sin(t * 0.9 + u.phase) * 0.08, u.hover * 1.2);
      u.obj.rotation.y += (u.spin + u.hover * 2.2) * (reduceMotion ? 0 : dt);
      u.obj.position.y = u.hover * 0.15;
      // tag under each plate
      const tag = tags[i];
      if (tag) {
        sp.set(it.position.x, it.position.y - 1.12 * it.scale.x, it.position.z - 0.6).project(camera);
        const half = tag.offsetWidth / 2 + 8, cw = canvas.clientWidth;
        const tx = Math.min(cw - half, Math.max(half, (sp.x * 0.5 + 0.5) * cw));   // keep the tag on screen
        tag.style.transform = `translate(${tx}px, ${(-sp.y * 0.5 + 0.5) * canvas.clientHeight}px) translate(-50%, 0)`;
        tag.classList.add("is-placed");
        tag.classList.toggle("is-hot", it === hovered);
      }
    });
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(() => { if (visible()) frame(); });
})();

/* ---------------- 2. annotated floating island ---------------- */
(function island(){
  const canvas = document.getElementById("island");
  const svg = document.getElementById("anatomyLines");
  const stage = document.getElementById("anatomyStage");
  if (!canvas || !stage) return;
  const renderer = makeRenderer(canvas);
  if (!renderer) return;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0.4, 13.5);
  camera.lookAt(0, -0.2, 0);
  lights(scene);

  const root = new THREE.Group();
  scene.add(root);

  // rock: an icosphere, flattened on top and pulled into a point underneath
  const geo = new THREE.IcosahedronGeometry(1.7, 3);
  const pos = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = Math.sin(v.x * 3.1) * Math.cos(v.z * 2.7) * 0.12 + Math.sin(v.y * 5.3 + v.x * 2) * 0.06;
    v.multiplyScalar(1 + n);
    if (v.y > 0.35) v.y = 0.35 + (v.y - 0.35) * 0.12;
    else v.y *= 1.55 + (-v.y) * 0.25;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x9c9ea3, roughness: 0.95, flatShading: true }));
  root.add(rock);

  // moss cap
  const capGeo = new THREE.CylinderGeometry(1.55, 1.62, 0.12, 18, 1);
  const cap = new THREE.Mesh(capGeo, new THREE.MeshStandardMaterial({ color: 0x6f7176, roughness: 1, flatShading: true }));
  cap.position.y = 0.42; root.add(cap);

  // a small tree
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.9, 6), new THREE.MeshStandardMaterial({ color: 0x4a4b4f, flatShading: true }));
  trunk.position.set(0.35, 0.9, -0.2); root.add(trunk);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xe4e5e8, roughness: 0.8, flatShading: true });
  [[0.35, 1.45, -0.2, 0.42], [0.05, 1.3, -0.1, 0.3], [0.62, 1.32, -0.05, 0.28]].forEach(([x, y, z, r]) => {
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), leafMat);
    c.position.set(x, y, z); root.add(c);
  });
  // a few pebbles and shrubs on the cap
  [[-0.8, 0.55, 0.4, 0.14], [-0.4, 0.52, 0.8, 0.1], [0.9, 0.52, 0.6, 0.12], [-1.0, 0.55, -0.5, 0.18]].forEach(([x, y, z, r], i) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xd4d5d8 : 0x55575c, flatShading: true }));
    m.position.set(x, y, z); root.add(m);
  });
  // hanging roots
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const root1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.03, 0.9 + Math.random() * 0.6, 4), new THREE.MeshStandardMaterial({ color: 0x55575c }));
    root1.position.set(Math.cos(a) * 0.5, -2.3 - Math.random() * 0.3, Math.sin(a) * 0.5);
    root.add(root1);
  }

  // anchor points for the callouts (in the island's local space)
  const anchors = [
    new THREE.Vector3(0.35, 1.7, -0.2),   // 01 story   -> tree top
    new THREE.Vector3(1.3, 0.2, 0.7),     // 02 visual  -> rock face
    new THREE.Vector3(-1.0, 0.62, -0.5),  // 03 people  -> boulder on the cap
    new THREE.Vector3(0.1, -2.6, 0.2),    // 04 data/AI -> roots
  ].map((p) => { const o = new THREE.Object3D(); o.position.copy(p); root.add(o); return o; });

  const callouts = Array.from(stage.querySelectorAll(".callout"));
  const ns = "http://www.w3.org/2000/svg";
  const lines = callouts.map(() => {
    const pl = document.createElementNS(ns, "polyline");
    const dot = document.createElementNS(ns, "circle"); dot.setAttribute("r", "4");
    svg?.append(pl, dot);
    return { pl, dot };
  });

  function resize(){
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize); resize();

  // drag to turn, with inertia; slow idle spin otherwise
  let rotY = 0.6, vel = 0, dragging = false, lastX = 0;
  canvas.addEventListener("pointerdown", (e) => { dragging = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX; lastX = e.clientX;
    vel = dx * 0.008; rotY += vel;
  });
  const end = () => { dragging = false; };
  canvas.addEventListener("pointerup", end); canvas.addEventListener("pointercancel", end);

  const visible = onVisible(canvas, () => {});
  const clock = new THREE.Clock();
  const sp = new THREE.Vector3();
  function frame(){
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    if (!dragging) { vel *= 0.95; rotY += vel + (reduceMotion ? 0 : dt * 0.12); }
    root.rotation.y = rotY;
    root.position.y = reduceMotion ? 0 : Math.sin(t * 0.8) * 0.12;
    renderer.render(scene, camera);

    // pin callout lines: anchor dot -> elbow -> nearest edge of the label
    if (!svg || window.innerWidth < 760) return;
    const sr = stage.getBoundingClientRect();
    callouts.forEach((c, i) => {
      anchors[i].getWorldPosition(sp); sp.project(camera);
      const ax = (sp.x * 0.5 + 0.5) * sr.width, ay = (-sp.y * 0.5 + 0.5) * sr.height;
      const cr = c.getBoundingClientRect();
      const left = cr.left - sr.left, top = cr.top - sr.top;
      const onLeft = left + cr.width / 2 < sr.width / 2;
      const ex = onLeft ? left + cr.width : left;
      const ey = top + cr.height / 2;
      const mx = onLeft ? ex + 28 : ex - 28;
      lines[i].pl.setAttribute("points", `${ex},${ey} ${mx},${ey} ${ax},${ay}`);
      lines[i].dot.setAttribute("cx", ax); lines[i].dot.setAttribute("cy", ay);
    });
  }
  renderer.setAnimationLoop(() => { if (visible()) frame(); });
})();
