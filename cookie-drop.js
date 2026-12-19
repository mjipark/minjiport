// =============================================
// cookie-drop.js: the homepage hero.
// One photoreal cookie (models/Cookie.glb, real scale: 9 cm across) drops onto the
// page and lands with physics: gravity, a tumbling fall, bounces off the "table",
// then rocks flat like a coin before it settles, casting a real soft shadow.
// Touch it and it breaks in two with a spray of crumbs; touch again for a fresh one.
// =============================================
import * as THREE from "./vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "./vendor/addons/environments/RoomEnvironment.js";

const stage = document.getElementById("dropStage");
const canvas = document.getElementById("dropGl");
const fx = document.getElementById("dropFx");
const hint = document.getElementById("dropHint");
const hit = document.getElementById("breakBtn");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

function webglOK() {
  try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; }
}

// ---------- 2D crumbs on top of the 3D view ----------
const ctx = fx.getContext("2d");
const crumbs = [];
function burst(x, y, n, power = 1) {
  if (reduceMotion) return;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4, sp = (1.5 + Math.random() * 5) * power;
    crumbs.push({ x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 12, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      r: 1 + Math.random() * 3.2, life: 1, hue: Math.random(), floor: y + 20 + Math.random() * 40 });
  }
}
function drawCrumbs(W, H) {
  ctx.clearRect(0, 0, W, H);
  for (let i = crumbs.length - 1; i >= 0; i--) {
    const c = crumbs[i];
    c.vy += 0.32; c.x += c.vx; c.y += c.vy; c.vx *= 0.985;
    if (c.y > c.floor) { c.y = c.floor; c.vy *= -0.3; c.vx *= 0.6; c.life -= 0.02; }
    c.life -= 0.004;
    if (c.life <= 0) { crumbs.splice(i, 1); continue; }
    ctx.globalAlpha = clamp(c.life * 1.5);
    ctx.fillStyle = c.hue < 0.3 ? "#3b2416" : c.hue < 0.7 ? "#b07a43" : "#d8a868";
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------- the drop: a small rigid-body integrator for a disc ----------
// state: centre height y, vertical speed vy, tilt (tx, tz) with angular speeds, spin about the axis.
function newDrop() {
  return {
    x: 0, y: 0.34, vy: -0.3, vx: (Math.random() - 0.5) * 0.05,
    tx: 0.95, tz: -0.55, wx: -2.6, wz: 2.1, spin: 0, ws: 5 + Math.random() * 2,
    contact: false, landed: false, impacts: 0, rest: 0,
  };
}
const G = 9.81;
function step(s, dt, R, h, onImpact) {
  s.vy -= G * dt;
  s.y += s.vy * dt;
  s.x += s.vx * dt;
  s.spin += s.ws * dt;
  // lowest point of a tilted disc above the table
  const tilt = Math.hypot(s.tx, s.tz);
  const low = s.y - (R * Math.sin(Math.min(tilt, Math.PI / 2)) + (h / 2) * Math.cos(Math.min(tilt, Math.PI / 2)));
  s.contact = low <= 0;
  if (s.contact) {
    s.y -= low;                                  // no sinking into the table
    if (s.vy < 0) {
      const impact = -s.vy;
      s.vy = impact > 0.25 ? impact * 0.34 : 0;  // restitution, then rest
      // landing on the low edge flips the disc toward flat
      const k = impact * 2.4 / R * 0.04;
      s.wx += -Math.sign(s.tx) * k * Math.abs(s.tx) * 4;
      s.wz += -Math.sign(s.tz) * k * Math.abs(s.tz) * 4;
      if (impact > 0.25) { s.impacts++; onImpact(impact); }
    }
    // gravity torque while touching: rocks like a coin and settles flat (damped spring)
    s.wx += (-140 * s.tx - 5.5 * s.wx) * dt;
    s.wz += (-140 * s.tz - 5.5 * s.wz) * dt;
    s.ws *= Math.pow(0.08, dt);                   // table friction stops the spin
    s.vx *= Math.pow(0.02, dt);
  }
  s.tx += s.wx * dt;
  s.tz += s.wz * dt;
  if (s.contact && Math.abs(s.vy) < 1e-3 && Math.hypot(s.tx, s.tz) < 0.004 && Math.hypot(s.wx, s.wz) < 0.02) {
    s.rest += dt;
    if (s.rest > 0.3) s.landed = true;
  } else s.rest = 0;
}

// ---------- fallback: no WebGL -> a flat render drops with CSS ----------
if (!webglOK()) {
  stage.classList.add("is-flat");
} else {
  start().catch((err) => {
    console.warn("3D cookie unavailable, showing the photo:", err);
    stage.classList.add("is-flat");
  });
}

async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping ?? THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;           // soft, blurred contact shadow
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;

  // soft studio key from the top left, casting the contact shadow
  const key = new THREE.DirectionalLight(0xfff6ea, 2.6);
  key.position.set(-0.22, 1.2, 0.3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -0.3;
  key.shadow.camera.right = key.shadow.camera.top = 0.3;
  key.shadow.camera.near = 0.1;
  key.shadow.camera.far = 3;
  key.shadow.radius = 14;
  key.shadow.blurSamples = 16;
  key.shadow.bias = -0.0006;
  scene.add(key, new THREE.HemisphereLight(0xfffaf2, 0xc9b9a6, 0.7));
  const rim = new THREE.DirectionalLight(0xffffff, 0.8);
  rim.position.set(0.4, 0.3, -0.6);
  scene.add(rim);

  // the "table": invisible except for the shadow it catches
  const table = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.ShadowMaterial({ opacity: 0.16 }));
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;
  scene.add(table);

  const gltf = await new GLTFLoader().loadAsync("models/Cookie.glb");
  const cookie = gltf.scene;
  const box = new THREE.Box3().setFromObject(cookie);
  const size = box.getSize(new THREE.Vector3());
  const R = Math.max(size.x, size.z) / 2, h = size.y;
  // pivot at the centre of mass so it tumbles naturally
  const com = box.getCenter(new THREE.Vector3());
  cookie.position.sub(com);
  cookie.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const body = new THREE.Group();
  body.add(cookie);
  scene.add(body);

  // two clipped copies for the break
  const halves = [-1, 1].map((side) => {
    const m = cookie.clone(true);
    const local = new THREE.Plane(new THREE.Vector3(side, 0, 0), 0), world = new THREE.Plane();
    m.traverse((o) => {
      if (o.isMesh) {
        o.material = o.material.clone();
        o.material.side = THREE.DoubleSide;
        o.material.clippingPlanes = [world];
        o.castShadow = true;
      }
    });
    const g = new THREE.Group();
    g.add(m);
    g.visible = false;
    scene.add(g);
    return { side, g, m, local, world };
  });

  const camera = new THREE.PerspectiveCamera(28, 1, 0.01, 10);
  let W = 1, H = 1, small = false;
  function resize() {
    W = stage.clientWidth; H = stage.clientHeight; small = W < 760;
    renderer.setSize(W, H, false);
    fx.width = W * devicePixelRatio; fx.height = H * devicePixelRatio;
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    camera.aspect = W / H;
    // frame so the cookie spans ~34% of the shorter side; looking down at the table at ~38°
    const fovV = THREE.MathUtils.degToRad(camera.fov);
    const span = (2 * R) / (small ? 0.68 : 0.42) / Math.min(1, camera.aspect);
    const dist = span / 2 / Math.tan(fovV / 2);
    const el = THREE.MathUtils.degToRad(38);
    camera.position.set(0, Math.sin(el) * dist, Math.cos(el) * dist);
    camera.lookAt(0, h / 2, 0);
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();

  // ---- interaction ----
  let s = newDrop();
  if (reduceMotion) Object.assign(s, { y: h / 2, vy: 0, tx: 0, tz: 0, wx: 0, wz: 0, ws: 0, landed: true });
  let open = 0, openTarget = 0, mx = 0, my = 0;
  stage.addEventListener("pointermove", (e) => {
    const r = stage.getBoundingClientRect();
    mx = (e.clientX - r.left) / r.width - 0.5;
    my = (e.clientY - r.top) / r.height - 0.5;
  }, { passive: true });
  const toScreen = (v) => {
    const p = v.clone().project(camera);
    return [(p.x * 0.5 + 0.5) * W, (-p.y * 0.5 + 0.5) * H];
  };
  function setOpen(v) {
    openTarget = v ? 1 : 0;
    stage.classList.toggle("is-open", v);
    hit.setAttribute("aria-pressed", String(v));
    if (hint) hint.textContent = v ? "Tap again for a fresh one" : "Tap the cookie";
    if (v) {
      const [cx, cy] = toScreen(new THREE.Vector3(s.x, s.y, 0));
      burst(cx, cy, 90, 1.2);
    }
  }
  const apart = R * 0.38, lift = 0;          // the halves just part a little, crumbs everywhere
  hit.addEventListener("click", () => {
    if (!stage.classList.contains("is-open")) { setOpen(true); return; }
    setOpen(false);                          // a fresh cookie drops in
    open = 0;
    s = newDrop();
    stage.classList.remove("is-landed");
  });

  // ---- frame loop: fixed-step physics, then draw ----
  const clock = new THREE.Clock();
  let acc = 0;
  const DT = 1 / 240;
  function onImpact(v) {
    const [cx, cy] = toScreen(new THREE.Vector3(s.x, 0, 0));
    burst(cx, cy, Math.round(10 + v * 22), 0.5 + v * 0.5);
    stage.style.setProperty("--thud", `${Math.min(6, v * 5)}px`);
    stage.classList.remove("thud");
    void stage.offsetWidth;
    stage.classList.add("thud");
  }
  const tmpQ = new THREE.Quaternion(), qTilt = new THREE.Quaternion(), qSpin = new THREE.Quaternion();
  const AX = new THREE.Vector3(1, 0, 0), AZ = new THREE.Vector3(0, 0, 1), AY = new THREE.Vector3(0, 1, 0);

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!s.landed) {
      acc += dt;
      while (acc >= DT) { step(s, DT, R, h, onImpact); acc -= DT; }
      if (s.landed) stage.classList.add("is-landed");
    }
    // pose: tilt about x and z, spin about the cookie's own axis
    qTilt.setFromAxisAngle(AX, s.tx).multiply(tmpQ.setFromAxisAngle(AZ, s.tz));
    qSpin.setFromAxisAngle(AY, s.spin);
    body.quaternion.copy(qTilt).multiply(qSpin);
    body.position.set(s.x, s.y, 0);
    // a gentle look-around once it rests
    if (s.landed && !reduceMotion) {
      camera.position.x += ((mx * 0.06) - camera.position.x) * 0.05;
      camera.lookAt(0, h / 2, 0);
    }
    // break: the whole cookie hides, two clipped halves part and tip up
    open += (openTarget - open) * Math.min(1, dt * 5);
    const e = easeOut(clamp(open));
    body.visible = open < 0.01;
    for (const hv of halves) {
      hv.g.visible = !body.visible;
      if (!hv.g.visible) continue;
      hv.g.position.set(s.x + hv.side * apart * e, s.y + 0.012 * Math.sin(e * Math.PI) + 0.004 * e, -hv.side * lift * e);
      hv.g.quaternion.copy(body.quaternion);
      hv.g.rotateZ(hv.side * -0.28 * e);
      hv.g.rotateY(hv.side * 0.25 * e);
      hv.g.updateMatrixWorld(true);
      hv.world.copy(hv.local).applyMatrix4(hv.m.matrixWorld);
    }
    // the hit area follows the cookie on screen
    const [cx, cy] = toScreen(new THREE.Vector3(s.x, s.y, 0));
    const [ex] = toScreen(new THREE.Vector3(s.x + R, s.y, 0));
    const rad = Math.max(40, Math.abs(ex - cx));
    hit.style.transform = `translate(${cx - rad}px, ${cy - rad * 0.8}px)`;
    hit.style.width = `${rad * 2}px`;
    hit.style.height = `${rad * 1.6}px`;
    renderer.render(scene, camera);
    drawCrumbs(W, H);
    requestAnimationFrame(frame);
  }
  stage.classList.add("is-3d");
  frame();
}
