// Minji Park — "Aquarium" site script
// A particle aquarium in the spirit of LUMA REEF: every jellyfish is a project
// (hover = labelled hotspot, click = open it), corals sway along the floor,
// clicking the water releases bubbles and the cursor stirs the current.
import * as THREE from "./vendor/three.module.min.js";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isTouch = window.matchMedia("(hover: none)").matches;
const $ = (s) => document.querySelector(s);

/* ---------------- small UI ---------------- */
(function clock(){
  const el = $("#clock"), year = $("#year");
  if (year) year.textContent = new Date().getFullYear();
  if (!el) return;
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false });
  const tick = () => { el.textContent = fmt.format(new Date()); };
  tick(); setInterval(tick, 10000);
})();

function toggle(btn, panel, force){
  const open = force ?? panel.hidden;
  panel.hidden = !open;
  btn.setAttribute("aria-expanded", String(open));
}
(function panels(){
  const help = $("#helpBtn"), helpCard = $("#helpCard");
  const menu = $("#menuBtn"), menuPanel = $("#menuPanel");
  help?.addEventListener("click", (e) => { e.stopPropagation(); toggle(help, helpCard); });
  menu?.addEventListener("click", (e) => { e.stopPropagation(); toggle(menu, menuPanel); });
  menuPanel?.addEventListener("click", () => toggle(menu, menuPanel, false));
  document.addEventListener("click", (e) => {
    if (helpCard && !helpCard.hidden && !helpCard.contains(e.target)) toggle(help, helpCard, false);
    if (menuPanel && !menuPanel.hidden && !menuPanel.contains(e.target) && e.target !== menu) toggle(menu, menuPanel, false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { helpCard && toggle(help, helpCard, false); menuPanel && toggle(menu, menuPanel, false); }
  });
})();

/* dock label follows the section in view; orb jumps to the next one */
(function dock(){
  const label = $("#dockSection"), next = $("#dockNext");
  const sections = Array.from(document.querySelectorAll("[data-section]"));
  function update(){
    const mid = window.innerHeight * 0.45;
    let idx = 0;
    sections.forEach((s, i) => { if (s.getBoundingClientRect().top < mid) idx = i; });
    if (label) label.textContent = sections[idx].dataset.section;
    const n = sections[Math.min(idx + 1, sections.length - 1)];
    if (next) next.setAttribute("href", idx === sections.length - 1 ? "#top" : "#" + n.id);
    document.body.classList.toggle("is-scrolled", window.scrollY > window.innerHeight * 0.6);
  }
  window.addEventListener("scroll", update, { passive: true });
  update();
})();

/* project cards: one open at a time */
const cards = Array.from(document.querySelectorAll(".card"));
function openCard(card, scroll){
  cards.forEach((c) => { c.classList.remove("is-open"); c.querySelector(".card__head").setAttribute("aria-expanded", "false"); });
  card.classList.add("is-open");
  card.querySelector(".card__head").setAttribute("aria-expanded", "true");
  if (scroll){
    card.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    card.classList.remove("is-flash"); void card.offsetWidth; card.classList.add("is-flash");
  }
}
cards.forEach((card) => {
  card.querySelector(".card__head").addEventListener("click", () => {
    if (card.classList.contains("is-open")) {
      card.classList.remove("is-open");
      card.querySelector(".card__head").setAttribute("aria-expanded", "false");
    } else openCard(card, false);
  });
});

/* reveals */
(function reveal(){
  const els = document.querySelectorAll(".reveal");
  if (reduceMotion || !("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("is-in")); return; }
  const io = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting) { x.target.classList.add("is-in"); io.unobserve(x.target); } }), { threshold: 0.12 });
  els.forEach((e) => io.observe(e));
})();

/* custom cursor (desktop) */
const cursor = $("#cursor");
let cursorHot = false;
if (!isTouch && cursor){
  let cx = -100, cy = -100, tx = -100, ty = -100;
  window.addEventListener("pointermove", (e) => { tx = e.clientX; ty = e.clientY; cursor.classList.add("is-on"); });
  document.addEventListener("pointerleave", () => cursor.classList.remove("is-on"));
  document.querySelectorAll("a, button").forEach((el) => {
    el.addEventListener("pointerenter", () => cursor.classList.add("is-hot"));
    el.addEventListener("pointerleave", () => { if (!cursorHot) cursor.classList.remove("is-hot"); });
  });
  (function loop(){
    cx += (tx - cx) * 0.22; cy += (ty - cy) * 0.22;
    cursor.style.transform = `translate(${cx}px, ${cy}px)`;
    requestAnimationFrame(loop);
  })();
}

/* ---------------- the aquarium ---------------- */
(function aquarium(){
  const canvas = $("#sea");
  if (!canvas) return;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch (e) { return; }
  const DPR = Math.min(window.devicePixelRatio, 2);
  renderer.setPixelRatio(DPR);
  const small = window.innerWidth < 760;
  const DENSITY = small ? 0.55 : 1;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0.2, 13);

  const COLORS = {
    sage: new THREE.Color("#7fa9a3"), teal: new THREE.Color("#6f9e9b"), rose: new THREE.Color("#c99aa4"),
    lilac: new THREE.Color("#9d97c9"), sand: new THREE.Color("#c8b48a"), mint: new THREE.Color("#9cc7bc"),
  };

  const uniforms = {
    uTime: { value: 0 },
    uMouse: { value: new THREE.Vector2(99, 99) },
    uStir: { value: 0 },
    uSize: { value: small ? 2.4 : 2.7 },
    uPixel: { value: DPR },
  };

  // kind: 0 dust, 1 bell, 2 tentacle, 3 coral
  const vert = /* glsl */`
    uniform float uTime; uniform vec2 uMouse; uniform float uStir; uniform float uSize; uniform float uPixel;
    uniform float uPhase;
    attribute vec3 color; attribute float aSeed; attribute float aKind;
    varying vec3 vColor; varying float vAlpha;
    void main(){
      vec3 p = position;
      if (aKind < 0.5) {
        p.y = mod(p.y + uTime * (0.05 + aSeed * 0.08) + 6.0, 12.0) - 6.0;
        p.x += sin(uTime * 0.3 + aSeed * 20.0) * 0.15;
      } else if (aKind < 1.5) {
        float pulse = sin(uTime * 1.5 + uPhase) * 0.09;
        p.xz *= 1.0 + pulse; p.y *= 1.0 - pulse * 0.7;
      } else if (aKind < 2.5) {
        float t = max(0.0, -p.y);
        p.x += sin(uTime * 1.2 + t * 1.6 + aSeed * 6.0 + uPhase) * 0.10 * t;
        p.z += cos(uTime * 1.0 + t * 1.3 + aSeed * 4.0) * 0.07 * t;
      } else {
        float h = max(0.0, p.y + 4.6);
        p.x += sin(uTime * 0.7 + aSeed * 6.0 + p.y) * 0.035 * h;
      }
      vec4 world = modelMatrix * vec4(p, 1.0);
      vec2 d = world.xy - uMouse;
      float r = length(d);
      float push = smoothstep(1.6, 0.0, r) * (0.35 + uStir * 0.6);
      world.xy += (d / max(r, 0.001)) * push;
      vec4 mv = viewMatrix * world;
      gl_Position = projectionMatrix * mv;
      gl_PointSize = uSize * (0.55 + aSeed * 0.9) * uPixel * (11.0 / -mv.z);
      vColor = color;
      vAlpha = aKind < 0.5 ? 0.35 : 0.75;
    }`;
  const frag = /* glsl */`
    varying vec3 vColor; varying float vAlpha;
    void main(){
      vec2 c = gl_PointCoord - 0.5;
      float d = length(c);
      if (d > 0.5) discard;
      float a = smoothstep(0.5, 0.15, d) * vAlpha;
      gl_FragColor = vec4(vColor, a);
    }`;

  function material(phase = 0){
    return new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uPhase: { value: phase } },
      vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false,
    });
  }
  function points(arr, phase){
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(arr.pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(arr.col, 3));
    g.setAttribute("aSeed", new THREE.Float32BufferAttribute(arr.seed, 1));
    g.setAttribute("aKind", new THREE.Float32BufferAttribute(arr.kind, 1));
    const p = new THREE.Points(g, material(phase));
    p.frustumCulled = false; // vertices move in the shader
    return p;
  }
  function bucket(){ return { pos: [], col: [], seed: [], kind: [] }; }
  function push(b, x, y, z, c, kind, jitter = 0){
    b.pos.push(x, y, z);
    const k = 1 + (Math.random() - 0.5) * jitter;
    b.col.push(c.r * k, c.g * k, c.b * k);
    b.seed.push(Math.random()); b.kind.push(kind);
  }

  // ---- jellyfish (one per project) ----
  function jellyfish(color, size){
    const b = bucket();
    const n = Math.floor(900 * DENSITY * size);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * Math.PI * 2;
      const v = Math.acos(Math.random());
      const shell = Math.random() < 0.8 ? 1 : Math.random();
      const r = size * shell;
      push(b, Math.sin(v) * Math.cos(u) * r, Math.cos(v) * r * 0.75, Math.sin(v) * Math.sin(u) * r, color, 1, 0.25);
    }
    const tentacles = 7;
    for (let t = 0; t < tentacles; t++) {
      const a = (t / tentacles) * Math.PI * 2 + Math.random() * 0.4;
      const rr = size * (0.35 + Math.random() * 0.55);
      const len = size * (2.2 + Math.random() * 1.6);
      const m = Math.floor(140 * DENSITY * size);
      for (let i = 0; i < m; i++) {
        const s = i / m;
        push(b, Math.cos(a) * rr * (1 - s * 0.4) + (Math.random() - 0.5) * 0.05, -s * len,
                Math.sin(a) * rr * (1 - s * 0.4) + (Math.random() - 0.5) * 0.05, color, 2, 0.3);
      }
    }
    return b;
  }

  const projects = [
    { id: "p-ohm",     name: "Ohm",                cat: "Team lead · Exhibition", color: COLORS.sage,  x: -5.6, y: 1.6,  s: 0.62 },
    { id: "p-hug",     name: "H.U.G — Fall 2025",  cat: "Social · Print · Merch", color: COLORS.rose,  x: -1.6, y: 2.4,  s: 0.55 },
    { id: "p-carrot",  name: "Carrot UX Research", cat: "Research · Interviews",  color: COLORS.sand,  x: 2.4,  y: 1.3,  s: 0.48 },
    { id: "p-eligere", name: "ELIGERE",            cat: "Story · Stage · AI",     color: COLORS.lilac, x: 5.8,  y: 2.6,  s: 0.52 },
    { id: "p-luma",    name: "LUMA REEF",          cat: "AI · 3D · Web",          color: COLORS.teal,  x: 0.6,  y: -0.2, s: 0.42 },
  ];
  if (small) projects.forEach((p, i) => { p.x = [-1.6, 1.4, -1.2, 1.6, 0][i]; p.y = [3.4, 2.4, 1.2, 0.6, -0.6][i]; p.s *= 0.85; });

  const jellies = projects.map((p, i) => {
    const obj = points(jellyfish(p.color, p.s), i * 1.7);
    obj.position.set(p.x, p.y, (i % 2) * -1.2);
    obj.userData = { ...p, baseY: p.y, phase: i * 1.7, hover: 0 };
    scene.add(obj);
    return obj;
  });

  // ---- coral reef along the floor ----
  (function corals(){
    const b = bucket();
    const palette = [COLORS.sage, COLORS.rose, COLORS.lilac, COLORS.mint, COLORS.sand, COLORS.teal];
    const count = small ? 7 : 13;
    function branch(x, y, z, dx, dy, len, depth, col){
      const m = Math.floor(len * 40 * DENSITY);
      for (let i = 0; i < m; i++) {
        const s = i / m;
        push(b, x + dx * len * s + (Math.random() - 0.5) * 0.09, y + dy * len * s + (Math.random() - 0.5) * 0.09,
             z + (Math.random() - 0.5) * 0.25, col, 3, 0.35);
      }
      const ex = x + dx * len, ey = y + dy * len;
      if (depth >= 3) {
        const k = Math.floor(45 * DENSITY);
        for (let i = 0; i < k; i++) {
          const a = Math.random() * Math.PI * 2, r = Math.random() ** 0.6 * 0.26;
          push(b, ex + Math.cos(a) * r, ey + Math.sin(a) * r * 0.7, z + (Math.random() - 0.5) * 0.3, col, 3, 0.4);
        }
        return;
      }
      const kids = 2 + (Math.random() < 0.4 ? 1 : 0);
      for (let k = 0; k < kids; k++) {
        const ang = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.3;
        branch(ex, ey, z, Math.cos(ang), Math.sin(ang), len * (0.62 + Math.random() * 0.2), depth + 1, col);
      }
    }
    for (let c = 0; c < count; c++) {
      const span = small ? 7 : 19;
      const x = -span / 2 + (c + Math.random() * 0.6) * (span / count);
      branch(x, -4.6, -1 - Math.random() * 1.5, (Math.random() - 0.5) * 0.3, 1, 0.55 + Math.random() * 0.35, 0, palette[c % palette.length]);
    }
    scene.add(points(b, 0));
  })();

  // ---- drifting dust ----
  (function dust(){
    const b = bucket();
    const n = Math.floor(1800 * DENSITY);
    for (let i = 0; i < n; i++) {
      push(b, (Math.random() - 0.5) * 26, (Math.random() - 0.5) * 12, -2 - Math.random() * 6,
           Math.random() < 0.5 ? COLORS.lilac : COLORS.sage, 0, 0.3);
    }
    scene.add(points(b, 0));
  })();

  // ---- bubbles (CPU-driven pool) ----
  const MAXB = 500;
  const bPos = new Float32Array(MAXB * 3).fill(999);
  const bVel = new Float32Array(MAXB * 3);
  const bLife = new Float32Array(MAXB);
  const bGeo = new THREE.BufferGeometry();
  bGeo.setAttribute("position", new THREE.BufferAttribute(bPos, 3));
  const bSeedArr = new Float32Array(MAXB); for (let i = 0; i < MAXB; i++) bSeedArr[i] = 0.4 + Math.random() * 0.8;
  bGeo.setAttribute("aSeed", new THREE.BufferAttribute(bSeedArr, 1));
  const bubbleMat = new THREE.ShaderMaterial({
    uniforms: { uSize: { value: 7.5 }, uPixel: { value: DPR } },
    vertexShader: `uniform float uSize; uniform float uPixel; attribute float aSeed;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
      gl_PointSize = uSize * aSeed * uPixel * (11.0 / -mv.z); }`,
    fragmentShader: `void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c);
      if (d > 0.5) discard; float ring = smoothstep(0.5, 0.42, d) - smoothstep(0.36, 0.28, d);
      float hi = smoothstep(0.16, 0.0, length(c - vec2(-0.14, 0.14)));
      vec3 rim = vec3(0.55, 0.58, 0.82);
      vec3 col = mix(rim, vec3(1.0), hi);
      gl_FragColor = vec4(col, ring * 0.7 + hi * 0.95 + 0.08); }`,
    transparent: true, depthWrite: false,
  });
  const bubbles = new THREE.Points(bGeo, bubbleMat);
  bubbles.frustumCulled = false;
  scene.add(bubbles);
  let bCursor = 0;
  function release(x, y, n = 18){
    for (let i = 0; i < n; i++) {
      const j = bCursor; bCursor = (bCursor + 1) % MAXB;
      bPos[j * 3] = x + (Math.random() - 0.5) * 0.3;
      bPos[j * 3 + 1] = y + (Math.random() - 0.5) * 0.3;
      bPos[j * 3 + 2] = (Math.random() - 0.5) * 0.6;
      bVel[j * 3] = (Math.random() - 0.5) * 0.4;
      bVel[j * 3 + 1] = 0.8 + Math.random() * 1.4;
      bLife[j] = 4 + Math.random() * 3;
    }
  }

  // ---- interaction ----
  const tip = $("#tip"), tipName = $("#tipName"), tipCat = $("#tipCat"), hint = $("#hint");
  if (isTouch && hint) hint.textContent = "Tap the water for bubbles · tap a jellyfish to open a project";
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const ndc = new THREE.Vector2();
  const mouseWorld = new THREE.Vector3(99, 99, 0);
  let pointerPx = { x: -999, y: -999 };
  let hovered = null;
  let prev = { x: 0, y: 0 };

  function toWorld(clientX, clientY){
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    ray.ray.intersectPlane(plane, mouseWorld);
  }
  canvas.addEventListener("pointermove", (e) => {
    toWorld(e.clientX, e.clientY);
    const r = canvas.getBoundingClientRect();
    pointerPx = { x: e.clientX - r.left, y: e.clientY - r.top };
    const sp = Math.hypot(e.clientX - prev.x, e.clientY - prev.y);
    uniforms.uStir.value = Math.min(1, uniforms.uStir.value + sp * 0.004);
    prev = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener("pointerleave", () => { mouseWorld.set(99, 99, 0); pointerPx = { x: -999, y: -999 }; });
  canvas.addEventListener("click", (e) => {
    // check for a jellyfish at the click point itself (hover state can lag a frame)
    const r = canvas.getBoundingClientRect();
    pointerPx = { x: e.clientX - r.left, y: e.clientY - r.top };
    const hit = nearest(isTouch ? 70 : 80);
    if (hit) {
      const card = document.getElementById(hit.userData.id);
      if (card) openCard(card, true);
      return;
    }
    toWorld(e.clientX, e.clientY);
    release(mouseWorld.x, mouseWorld.y, 22);
    if (hint) hint.style.opacity = "0";
  });

  const v = new THREE.Vector3();
  function screenOf(obj){
    v.copy(obj.position); v.y += obj.userData.s * 0.2; v.project(camera);
    return { x: (v.x * 0.5 + 0.5) * canvas.clientWidth, y: (-v.y * 0.5 + 0.5) * canvas.clientHeight };
  }
  function nearest(maxPx){
    let best = null, bestD = maxPx;
    jellies.forEach((j) => {
      const sp = screenOf(j);
      const d = Math.hypot(sp.x - pointerPx.x, sp.y - pointerPx.y);
      if (d < bestD) { bestD = d; best = j; }
    });
    return best;
  }

  function resize(){
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();

  let visible = true, paused = reduceMotion;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(canvas);
  const motionBtn = $("#motionBtn");
  if (motionBtn){
    motionBtn.setAttribute("aria-pressed", String(paused));
    motionBtn.addEventListener("click", () => { paused = !paused; motionBtn.setAttribute("aria-pressed", String(paused)); });
  }

  const clock = new THREE.Clock();
  let t = 0;
  function frame(){
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!paused) t += dt;
    uniforms.uTime.value = t;
    uniforms.uMouse.value.set(mouseWorld.x, mouseWorld.y);
    uniforms.uStir.value *= 0.94;

    jellies.forEach((j) => {
      const d = j.userData;
      j.position.y = d.baseY + Math.sin(t * 0.45 + d.phase) * 0.35;
      j.position.x = d.x + Math.sin(t * 0.2 + d.phase) * 0.25;
      j.rotation.z = Math.sin(t * 0.4 + d.phase) * 0.08;
    });
    const best = isTouch ? null : nearest(80);
    jellies.forEach((j) => {
      const d = j.userData;
      d.hover += ((best === j ? 1 : 0) - d.hover) * 0.15;
      j.scale.setScalar(1 + d.hover * 0.12);
    });
    if (best !== hovered && !isTouch) {
      hovered = best;
      if (cursor) { cursorHot = !!hovered; cursor.classList.toggle("is-hot", !!hovered); }
      if (tip) {
        tip.classList.toggle("is-on", !!hovered);
        if (hovered) { tipName.textContent = hovered.userData.name; tipCat.textContent = hovered.userData.cat; }
      }
    }
    if (hovered && tip && !isTouch) {
      const sp = screenOf(hovered);
      const r = canvas.getBoundingClientRect();
      tip.style.left = r.left + sp.x + "px";
      tip.style.top = r.top + sp.y - hovered.userData.s * 40 + "px";
    }

    for (let i = 0; i < MAXB; i++) {
      if (bLife[i] <= 0) continue;
      bLife[i] -= dt;
      bVel[i * 3] += Math.sin(t * 3 + i) * 0.02;
      bPos[i * 3] += bVel[i * 3] * dt;
      bPos[i * 3 + 1] += bVel[i * 3 + 1] * dt;
      if (bLife[i] <= 0 || bPos[i * 3 + 1] > 7) { bPos[i * 3 + 1] = 999; bLife[i] = 0; }
    }
    bGeo.attributes.position.needsUpdate = true;

    const targetX = mouseWorld.x > 50 ? 0 : mouseWorld.x * 0.08;
    camera.position.x += (targetX - camera.position.x) * 0.03;
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(() => { if (visible) frame(); });
})();
