// Minji Park — "Soft Horizon" site script
// 1) Seoul clock  2) project card stack  3) scroll reveals
// 4) Three.js sky: floating voxel islands (LUMA REEF nod)
import * as THREE from "./vendor/three.module.min.js";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- 1. clock ----------
(function clock(){
  const el = document.getElementById("clock");
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
  if (!el) return;
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  const tick = () => { el.textContent = fmt.format(new Date()); };
  tick(); setInterval(tick, 1000);
})();

// ---------- 2. card stack (one open at a time) ----------
(function stack(){
  const cards = Array.from(document.querySelectorAll(".card"));
  cards.forEach((card) => {
    const head = card.querySelector(".card__head");
    head.addEventListener("click", () => {
      const wasOpen = card.classList.contains("is-open");
      cards.forEach((c) => {
        c.classList.remove("is-open");
        c.querySelector(".card__head").setAttribute("aria-expanded", "false");
      });
      if (!wasOpen) {
        card.classList.add("is-open");
        head.setAttribute("aria-expanded", "true");
      }
    });
  });
})();

// ---------- 2b. top bar colour: white over the sky, ink over paper ----------
(function barTone(){
  const bar = document.getElementById("bar");
  const hero = document.querySelector(".hero");
  const contact = document.querySelector(".contact");
  if (!bar) return;
  const probe = 40; // px from the top, about where the bar text sits
  function update(){
    const overHero = hero && hero.getBoundingClientRect().bottom > probe;
    const c = contact && contact.getBoundingClientRect();
    const overContact = c && c.top < probe && c.bottom > probe;
    bar.classList.toggle("bar--ink", !(overHero || overContact));
  }
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  update();
})();

// ---------- 3. reveals ----------
(function reveal(){
  const els = document.querySelectorAll(".reveal");
  if (reduceMotion || !("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("is-in")); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); } });
  }, { threshold: 0.12 });
  els.forEach((e) => io.observe(e));
})();

// ---------- 4. sky scene ----------
(function sky(){
  const canvas = document.getElementById("sky");
  if (!canvas) return;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (e) { return; } // no WebGL: the CSS sky still shows
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0.4, 14);

  scene.add(new THREE.HemisphereLight(0xe9e8ff, 0x8d8fcf, 1.6));
  const sun = new THREE.DirectionalLight(0xffe2cc, 2.2);
  sun.position.set(-4, 6, 8);
  scene.add(sun);

  const palette = [0xcfeee3, 0xbfe3d6, 0x9fd0c0, 0xe8e6ff, 0xf6d8c6];
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const islands = [];

  // small voxel "island": a flat base of cubes with a few stacked on top
  function makeIsland(size){
    const g = new THREE.Group();
    const n = size;
    for (let x = 0; x < n; x++) for (let z = 0; z < n; z++) {
      const h = 1 + (Math.random() < 0.25 ? 1 : 0) + (x === 1 && z === 1 && n > 2 ? 1 : 0);
      for (let y = 0; y < h; y++) {
        const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
          color: palette[(x + z + y) % palette.length], roughness: 0.85, metalness: 0,
        }));
        m.position.set(x - (n - 1) / 2, y, z - (n - 1) / 2);
        g.add(m);
      }
    }
    return g;
  }

  const layout = [
    { x: -6.2, y: 2.6, z: -4, s: 0.32, n: 3 },
    { x: 5.8, y: 2.1, z: -3, s: 0.38, n: 3 },
    { x: -7.4, y: 1.0, z: -1, s: 0.18, n: 1 },
    { x: 7.6, y: -1.2, z: 0, s: 0.22, n: 2 },
    { x: 0.4, y: 3.6, z: -6, s: 0.22, n: 2 },
    { x: -8.5, y: -0.4, z: -5, s: 0.2, n: 1 },
    { x: 8.8, y: 0.6, z: -6, s: 0.2, n: 1 },
  ];
  layout.forEach((l, i) => {
    const isl = makeIsland(l.n);
    isl.scale.setScalar(l.s * 2.2);
    isl.position.set(l.x, l.y, l.z);
    isl.rotation.set(0.5, 0.7 + i * 0.4, 0);
    isl.userData = { baseY: l.y, phase: i * 1.3, spin: 0.05 + (i % 3) * 0.02 };
    scene.add(isl);
    islands.push(isl);
  });

  function resize(){
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep islands framed on narrow screens
    camera.position.z = w < 700 ? 20 : 14;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();

  let mx = 0, my = 0;
  window.addEventListener("pointermove", (e) => {
    mx = (e.clientX / window.innerWidth - 0.5);
    my = (e.clientY / window.innerHeight - 0.5);
  });

  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(canvas);

  const clock = new THREE.Clock();
  function frame(){
    const t = clock.getElapsedTime();
    islands.forEach((isl) => {
      const d = isl.userData;
      isl.position.y = d.baseY + Math.sin(t * 0.6 + d.phase) * 0.18;
      isl.rotation.y += d.spin * 0.01;
    });
    camera.position.x += (mx * 1.2 - camera.position.x) * 0.04;
    camera.position.y += (0.4 - my * 0.8 - camera.position.y) * 0.04;
    camera.lookAt(0, 0.6, 0);
    renderer.render(scene, camera);
  }

  if (reduceMotion) { frame(); return; }
  renderer.setAnimationLoop(() => { if (visible) frame(); });
})();
