// Objects on the page, all in grey tones:
// 1) Hero: low-poly koi drifting through the space (after the projection-mapping
//    reference); they scatter away from the cursor.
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

/* ---------------- 1. koi in the hero ---------------- */
(function koi(){
  const canvas = document.getElementById("fish");
  if (!canvas) return;
  const renderer = makeRenderer(canvas);
  if (!renderer) return;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 0, 14);
  lights(scene);

  const shades = [0xf7f7f8, 0xdedfe2, 0xb9bbc0, 0x8e9095, 0x3d3e42];
  function fish(color, scale){
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.7, flatShading: true });
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), mat);
    body.scale.set(1.0, 0.36, 0.3);
    g.add(body);
    const tailGeo = new THREE.BufferGeometry();
    tailGeo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, -0.9, 0.42, 0, -0.9, -0.42, 0], 3));
    tailGeo.computeVertexNormals();
    const tail = new THREE.Mesh(tailGeo, new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide, flatShading: true }));
    tail.position.x = -0.85;
    g.add(tail);
    const finGeo = new THREE.BufferGeometry();
    finGeo.setAttribute("position", new THREE.Float32BufferAttribute([0.2, 0, 0, -0.25, 0, 0, -0.1, 0, 0.45], 3));
    finGeo.computeVertexNormals();
    const finMat = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, flatShading: true });
    const f1 = new THREE.Mesh(finGeo, finMat); f1.position.set(0.2, -0.12, 0.18); g.add(f1);
    const f2 = f1.clone(); f2.scale.z = -1; f2.position.z = -0.18; g.add(f2);
    g.scale.setScalar(scale);
    g.userData.tail = tail;
    return g;
  }

  const school = [];
  const N = window.innerWidth < 760 ? 6 : 11;
  for (let i = 0; i < N; i++) {
    const f = fish(shades[i % shades.length], 0.22 + Math.random() * 0.2);
    f.userData.path = {
      rx: 6 + Math.random() * 6, ry: 1.2 + Math.random() * 2.2, cy: (i % 2 ? 1 : -1) * (2.2 + Math.random() * 1.6),
      z: -6 + Math.random() * 4, speed: (0.06 + Math.random() * 0.08) * (Math.random() < 0.5 ? 1 : -1),
      phase: Math.random() * Math.PI * 2,
    };
    f.userData.push = new THREE.Vector3();
    scene.add(f);
    school.push(f);
  }

  const mouse = new THREE.Vector3(99, 99, 0);
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hero = canvas.parentElement;
  hero.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    ray.ray.intersectPlane(plane, mouse);
  });
  hero.addEventListener("pointerleave", () => mouse.set(99, 99, 0));

  function resize(){
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize); resize();
  const visible = onVisible(canvas, () => {});

  const clock = new THREE.Clock();
  let t = 0;
  const prev = new THREE.Vector3(), tmp = new THREE.Vector3();
  function frame(){
    const dt = Math.min(clock.getDelta(), 0.05);
    t += reduceMotion ? 0 : dt;
    school.forEach((f) => {
      const p = f.userData.path;
      const a = p.phase + t * p.speed * 6;
      prev.copy(f.position);
      tmp.set(Math.cos(a) * p.rx, p.cy + Math.sin(a * 2) * p.ry * 0.5, p.z + Math.sin(a) * 1.5);
      // scatter: push away from the cursor, then ease back onto the path
      const d = tmp.x - mouse.x, e = tmp.y - mouse.y, dist = Math.hypot(d, e);
      if (dist < 2.4) f.userData.push.add(new THREE.Vector3(d / (dist + 0.01), e / (dist + 0.01), 0).multiplyScalar((2.4 - dist) * 0.06));
      f.userData.push.multiplyScalar(0.94);
      f.position.copy(tmp).add(f.userData.push);
      // face the direction of travel
      const vx = f.position.x - prev.x, vy = f.position.y - prev.y;
      if (Math.abs(vx) + Math.abs(vy) > 1e-4) {
        f.rotation.z = Math.atan2(vy, Math.abs(vx)) * 0.8;
        f.rotation.y = vx < 0 ? Math.PI : 0;
      }
      f.userData.tail.rotation.y = Math.sin(t * 9 + p.phase) * 0.45;
    });
    renderer.render(scene, camera);
  }
  if (reduceMotion) { frame(); return; }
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
