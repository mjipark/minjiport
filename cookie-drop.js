// =============================================
// cookie-drop.js: the homepage hero.
// A photoreal cookie (models/Cookie.glb, 9 cm across) drops onto the page with physics:
// it tumbles, bounces, rocks flat like a coin and settles on a soft shadow.
// Scrolling pours milk up from the bottom of the screen. The cookie lifts off and floats
// (buoyancy + drag), bobbing on a rippling surface. Moving the pointer over the milk
// makes ripples, tapping the milk splashes, tapping the cookie breaks it in two.
// =============================================
import * as THREE from "./vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "./vendor/addons/environments/RoomEnvironment.js";

const section = document.querySelector(".drop");
const stage = document.getElementById("dropStage");
const canvas = document.getElementById("dropGl");
const fx = document.getElementById("dropFx");
const hint = document.getElementById("dropHint");
const hit = document.getElementById("breakBtn");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// scroll progress through the hero (0 = top, 1 = milk at its fullest)
function scrollProgress() {
  const r = section.getBoundingClientRect();
  return clamp(-r.top / Math.max(section.offsetHeight - window.innerHeight, 1));
}

function webglOK() {
  try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; }
}

// ---------- 2D bits drawn over the 3D view: crumbs and milk droplets ----------
const ctx = fx.getContext("2d");
const bits = [];
function burst(x, y, n, power = 1, kind = "crumb") {
  if (reduceMotion) return;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * (kind === "milk" ? 0.9 : 1.4);
    const sp = (1.5 + Math.random() * 5) * power;
    bits.push({ x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      r: kind === "milk" ? 1.5 + Math.random() * 3.5 : 1 + Math.random() * 3.2, life: 1, hue: Math.random(), kind,
      floor: y + (kind === "milk" ? 2 : 20 + Math.random() * 40) });
  }
}
function drawBits(W, H, wash = false) {
  ctx.clearRect(0, 0, W, H);
  for (let i = bits.length - 1; i >= 0; i--) {
    const c = bits[i];
    if (wash && c.kind === "crumb") c.life -= 0.035;     // the milk washes the crumbs away
    c.vy += 0.32; c.x += c.vx; c.y += c.vy; c.vx *= 0.985;
    if (c.y > c.floor && c.vy > 0) {
      if (c.kind === "milk") { c.life = 0; } else { c.y = c.floor; c.vy *= -0.3; c.vx *= 0.6; c.life -= 0.02; }
    }
    c.life -= 0.004;
    if (c.life <= 0) { bits.splice(i, 1); continue; }
    ctx.globalAlpha = clamp(c.life * 1.5);
    if (c.kind === "milk") {
      ctx.fillStyle = "#fbfaf6";
      ctx.strokeStyle = "rgba(160,150,135,.35)";
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = c.hue < 0.3 ? "#3b2416" : c.hue < 0.7 ? "#b07a43" : "#d8a868";
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- fallback: no WebGL -> the photo drops, and a flat milk layer rises with scroll ----------
if (!webglOK()) flat();
else start().catch((err) => { console.warn("3D cookie unavailable, showing the photo:", err); flat(); });

function flat() {
  stage.classList.add("is-flat");
  const onScroll = () => stage.style.setProperty("--milk", (scrollProgress() * 72).toFixed(1) + "%");
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

// =============================================
async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping ?? THREE.AgXToneMapping;   // keeps milk white, food true to colour
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  // softbox key from the top left (casts the shadow), sky fill, a little rim
  const key = new THREE.DirectionalLight(0xffffff, 2.7);
  key.position.set(-0.25, 1.1, 0.45);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -0.3, right: 0.3, top: 0.3, bottom: -0.3, near: 0.1, far: 3 });
  key.shadow.radius = 10;
  key.shadow.blurSamples = 16;
  key.shadow.bias = -0.0006;
  scene.add(key, key.target, new THREE.HemisphereLight(0xffffff, 0xbdbdc2, 0.75));
  const rim = new THREE.DirectionalLight(0xffffff, 0.9);
  rim.position.set(0.4, 0.35, -0.6);
  scene.add(rim);

  // the table: painted exactly the page's grey, so it is invisible but still hides the milk below it,
  // with a separate sheet on top that only catches the shadow
  const bg = getComputedStyle(stage).backgroundColor || "#ececee";
  const table = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(bg), toneMapped: false }));
  table.rotation.x = -Math.PI / 2;
  scene.add(table);
  const shadowSheet = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.42 }));
  shadowSheet.rotation.x = -Math.PI / 2;
  shadowSheet.position.y = 0.0003;
  shadowSheet.receiveShadow = true;
  scene.add(shadowSheet);

  // ---------- the cookie ----------
  const gltf = await new GLTFLoader().loadAsync("models/Cookie.glb");
  const cookie = gltf.scene;
  const box = new THREE.Box3().setFromObject(cookie);
  const size = box.getSize(new THREE.Vector3());
  const R = Math.max(size.x, size.z) / 2, h = size.y;
  cookie.position.sub(box.getCenter(new THREE.Vector3()));   // pivot at the centre of mass
  cookie.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const body = new THREE.Group();
  body.add(cookie);
  scene.add(body);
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

  // ---------- the milk: a rippling surface and the front face of the "glass" ----------
  // the milk's front face sits just in front of the camera, like the wall of a glass,
  // so as the level rises it climbs up the screen from the bottom edge
  const MX = 1.4, MZ0 = -0.7, MZ1 = 0.36;                  // metres: width, back and front edge
  const NX = 141, NZ = 107;                                // ~1 cm cells
  const dx = MX / (NX - 1), dz = (MZ1 - MZ0) / (NZ - 1);
  let h0 = new Float32Array(NX * NZ), h1 = new Float32Array(NX * NZ), h2 = new Float32Array(NX * NZ);
  const surfGeo = new THREE.PlaneGeometry(MX, MZ1 - MZ0, NX - 1, NZ - 1);
  surfGeo.rotateX(-Math.PI / 2);
  surfGeo.translate(0, 0, (MZ0 + MZ1) / 2);
  // milk scatters light inside it, so it reads bright: a soft self-glow stands in for subsurface scattering
  const milkMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f1ea, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.06,
    emissive: 0xf7f4ed, emissiveIntensity: 0.3, envMapIntensity: 0.4,
  });
  // while pouring, the milk floods in from the front (bottom of the screen) toward the back
  const floodPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  milkMat.clippingPlanes = [floodPlane];
  const milkSurf = new THREE.Mesh(surfGeo, milkMat);
  milkSurf.receiveShadow = true;
  // a wide flat sheet carries the milk out to the horizon beyond the rippling patch
  const milkFar = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), milkMat);
  milkFar.rotation.x = -Math.PI / 2;
  milkFar.position.z = MZ1 - 6;
  milkFar.receiveShadow = true;
  const frontGeo = new THREE.PlaneGeometry(MX, 1, NX - 1, 1);
  {
    const col = [];
    for (let j = 0; j < 2; j++) for (let i = 0; i < NX; i++) {
      const c = new THREE.Color(j === 0 ? 0xfffefb : 0xf3f0ea);   // milk is brighter just under the surface
      col.push(c.r, c.g, c.b);
    }
    frontGeo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  }
  const milkFront = new THREE.Mesh(frontGeo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  const frontWide = new THREE.PlaneGeometry(12, 0.4);   // the front face beyond the rippling patch
  const frontL = new THREE.Mesh(frontWide, milkFront.material), frontR = new THREE.Mesh(frontWide, milkFront.material);
  const milk = new THREE.Group();
  milk.add(milkSurf, milkFar, milkFront, frontL, frontR);
  scene.add(milk);
  const idx = (i, k) => k * NX + i;
  const cellOf = (x, z) => [Math.round((x + MX / 2) / dx), Math.round((z - MZ0) / dz)];
  function poke(x, z, amount, radius = 2) {
    const [ci, ck] = cellOf(x, z);
    for (let k = ck - radius; k <= ck + radius; k++) for (let i = ci - radius; i <= ci + radius; i++) {
      if (i < 1 || k < 1 || i >= NX - 1 || k >= NZ - 1) continue;
      const d = Math.hypot(i - ci, k - ck) / (radius + 0.5);
      if (d < 1) h1[idx(i, k)] += amount * (1 - d * d);
    }
  }
  function ripple() {                                      // wave equation on the grid
    for (let k = 1; k < NZ - 1; k++) for (let i = 1; i < NX - 1; i++) {
      const n = idx(i, k);
      h2[n] = ((h1[n - 1] + h1[n + 1] + h1[n - NX] + h1[n + NX]) * 0.5 - h0[n]) * 0.988;
    }
    [h0, h1, h2] = [h1, h2, h0];
  }
  function heightAt(x, z) {
    const [i, k] = cellOf(x, z);
    return (i > 0 && k > 0 && i < NX - 1 && k < NZ - 1) ? h1[idx(i, k)] : 0;
  }
  function placeMilk(level) {
    if (!milk.visible) return;
    const p = surfGeo.attributes.position;
    for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) p.setY(k * NX + i, level + h1[idx(i, k)]);
    p.needsUpdate = true;
    surfGeo.computeVertexNormals();
    const f = frontGeo.attributes.position;
    for (let i = 0; i < NX; i++) {
      f.setXYZ(i, -MX / 2 + i * dx, level + h1[idx(i, NZ - 1)], MZ1);
      f.setXYZ(NX + i, -MX / 2 + i * dx, level - 0.4, MZ1);
    }
    f.needsUpdate = true;
    frontGeo.computeVertexNormals();
    milkFar.position.y = level - 0.0008;
    frontL.position.set(-MX / 2 - 6 + 0.001, level - 0.2, MZ1);
    frontR.position.set(MX / 2 + 6 - 0.001, level - 0.2, MZ1);
  }

  // ---------- camera ----------
  const camera = new THREE.PerspectiveCamera(28, 1, 0.01, 10);
  let W = 1, H = 1, small = false, dist = 0.5;
  const EL = THREE.MathUtils.degToRad(24);
  function resize() {
    W = stage.clientWidth; H = stage.clientHeight; small = W < 760;
    renderer.setSize(W, H, false);
    fx.width = W * devicePixelRatio; fx.height = H * devicePixelRatio;
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    camera.aspect = W / H;
    const fovV = THREE.MathUtils.degToRad(camera.fov);
    const span = (2 * R) / (small ? 0.66 : 0.4) / Math.min(1, camera.aspect);
    dist = span / 2 / Math.tan(fovV / 2);
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();
  const look = new THREE.Vector3();
  function aimCamera(level, mxOff) {
    // the camera rises a little with the cookie; the milk's front wall climbs the screen
    look.set(0, h / 2 + Math.max(0, level) * 0.45, 0);
    camera.position.set(mxOff, look.y + Math.sin(EL) * dist, Math.cos(EL) * dist);
    camera.lookAt(look);
  }

  // ---------- physics: a disc that falls, bounces, rocks, and floats ----------
  const G = 9.81;
  const newDrop = () => ({
    x: (Math.random() - 0.5) * 0.01, y: 0.34, vy: -0.3, vx: (Math.random() - 0.5) * 0.05,
    tx: 0.95, tz: -0.55, wx: -2.6, wz: 2.1, spin: 0, ws: 5 + Math.random() * 2, wet: false, landed: false,
  });
  let s = newDrop();
  if (reduceMotion) Object.assign(s, { y: h / 2, vy: 0, tx: 0, tz: 0, wx: 0, wz: 0, ws: 0, landed: true });
  let level = 0.0015, floodZ = MZ1 + 0.02;
  function step(dt) {
    s.vy -= G * dt;
    const bottom = s.y - h / 2;
    const sub = level - bottom;                                  // how deep the cookie sits in the milk
    if (sub > 0 && floodZ < -R * 0.5) {                  // (only once the flood has reached it)
      if (!s.wet && s.vy < -0.15) splash(s.x, 0, -s.vy);        // hits the milk
      s.wet = true;
      s.vy += G * Math.min(3, sub / (h * 0.45)) * dt;            // buoyancy: floats ~45% submerged
      s.vy *= Math.pow(0.02, dt);                                // milk drag
      s.ws *= Math.pow(0.15, dt);
      s.vx *= Math.pow(0.1, dt);
      s.vx += -s.x * 3 * dt;                                     // drifts back toward the middle of the view
      // the surface slope under the cookie tilts it; bobbing pushes the milk back down
      const e = 0.012;
      const sx = (heightAt(s.x + e, 0) - heightAt(s.x - e, 0)) / (2 * e);
      const sz = (heightAt(s.x, e) - heightAt(s.x, -e)) / (2 * e);
      s.wx += (-60 * (s.tx + sz * 1.5) - 4 * s.wx) * dt;
      s.wz += (-60 * (s.tz - sx * 1.5) - 4 * s.wz) * dt;
      poke(s.x, 0, -s.vy * dt * 0.6, 3);
    } else {
      s.wet = false;
    }
    s.y += s.vy * dt;
    s.x += s.vx * dt;
    s.spin += s.ws * dt;
    // the table (only while it is above the milk)
    const tilt = Math.min(Math.hypot(s.tx, s.tz), Math.PI / 2);
    const low = s.y - (R * Math.sin(tilt) + (h / 2) * Math.cos(tilt));
    if (low <= 0) {
      s.y -= low;
      if (s.vy < 0) {
        const impact = -s.vy;
        s.vy = impact > 0.25 ? impact * 0.34 : 0;
        s.wx += -Math.sign(s.tx) * impact * 3.8 * Math.abs(s.tx);
        s.wz += -Math.sign(s.tz) * impact * 3.8 * Math.abs(s.tz);
        if (impact > 0.25) thud(impact);
      }
      s.wx += (-140 * s.tx - 5.5 * s.wx) * dt;                   // rocks like a coin, settles flat
      s.wz += (-140 * s.tz - 5.5 * s.wz) * dt;
      s.ws *= Math.pow(0.08, dt);
      s.vx *= Math.pow(0.02, dt);
    }
    s.tx += s.wx * dt;
    s.tz += s.wz * dt;
    if (!s.landed && Math.abs(s.vy) < 0.01 && Math.hypot(s.tx, s.tz) < 0.01 && (low <= 0.0005 || s.wet)) {
      s.landed = true;
      stage.classList.add("is-landed");
    }
  }

  const toScreen = (v) => {
    const p = v.clone().project(camera);
    return [(p.x * 0.5 + 0.5) * W, (-p.y * 0.5 + 0.5) * H];
  };
  function thud(v) {
    const [cx, cy] = toScreen(new THREE.Vector3(s.x, 0, 0));
    burst(cx, cy, Math.round(10 + v * 22), 0.5 + v * 0.5);
    stage.style.setProperty("--thud", `${Math.min(6, v * 5)}px`);
    stage.classList.remove("thud");
    void stage.offsetWidth;
    stage.classList.add("thud");
  }
  function splash(x, z, v) {
    poke(x, z, -Math.min(0.02, v * 0.012), 5);
    const [cx, cy] = toScreen(new THREE.Vector3(x, level, z));
    burst(cx, cy, Math.round(18 + v * 30), 0.7 + v * 0.6, "milk");
  }

  // ---------- interaction ----------
  let open = 0, openTarget = 0, mx = 0;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3();
  let lastPoke = 0;
  function milkPoint(e) {
    const r = stage.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    pl.constant = -level;
    return milk.visible && ray.ray.intersectPlane(pl, hitP) && hitP.z < MZ1 ? hitP : null;
  }
  stage.addEventListener("pointermove", (e) => {
    const r = stage.getBoundingClientRect();
    mx = (e.clientX - r.left) / r.width - 0.5;
    const p = milkPoint(e);
    const now = performance.now();
    if (p && now - lastPoke > 30) { poke(p.x, p.z, -0.0011, 2); lastPoke = now; }   // the pointer stirs the milk
  }, { passive: true });
  stage.addEventListener("click", (e) => {
    if (e.target === hit) return;
    const p = milkPoint(e);
    if (p) splash(p.x, p.z, 0.8);                                                 // tap the milk: splash
  });
  function setOpen(v) {
    openTarget = v ? 1 : 0;
    stage.classList.toggle("is-open", v);
    hit.setAttribute("aria-pressed", String(v));
    if (hint) hint.textContent = v ? "Tap again for a fresh one" : "Tap the cookie";
    if (v) {
      const [cx, cy] = toScreen(new THREE.Vector3(s.x, s.y, 0));
      burst(cx, cy, 90, 1.2);
      if (s.wet) poke(s.x, 0, -0.01, 5);
    }
  }
  const apart = R * 0.38;
  hit.addEventListener("click", () => {
    if (!stage.classList.contains("is-open")) { setOpen(true); return; }
    setOpen(false);                                     // a fresh cookie drops in (into the milk, if poured)
    open = 0;
    s = newDrop();
    s.y = Math.max(s.y, level + 0.3);
    stage.classList.remove("is-landed");
  });

  // ---------- frame loop ----------
  const clock = new THREE.Clock();
  let acc = 0, ripAcc = 0;
  const DT = 1 / 240;
  const qTilt = new THREE.Quaternion(), qTmp = new THREE.Quaternion(), qSpin = new THREE.Quaternion();
  const AX = new THREE.Vector3(1, 0, 0), AZ = new THREE.Vector3(0, 0, 1), AY = new THREE.Vector3(0, 1, 0);
  let camX = 0;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    // milk level follows scroll (smoothly), from below the screen to well above the table
    const q = scrollProgress();
    // 1) the milk floods in from the bottom edge of the screen to the horizon, 2) then the level rises
    const flood = clamp((q - 0.03) / 0.32);
    const target = lerp(0.0015, 0.15, Math.pow(clamp((q - 0.32) / 0.68), 1.5));
    level += (target - level) * Math.min(1, dt * (reduceMotion ? 60 : 4));
    // the visible stretch of table is only ~0.25 m to -0.7 m deep, so the front crosses it slowly, then races off
    const zGoal = flood < 0.9 ? lerp(MZ1 + 0.02, -0.7, flood / 0.9) : lerp(-0.7, -11, (flood - 0.9) / 0.1);
    floodZ += (zGoal - floodZ) * Math.min(1, dt * (reduceMotion ? 60 : 5));
    floodPlane.constant = -floodZ;                        // keep z >= floodZ
    milk.visible = q > 0.03 || floodZ < MZ1;
    // a frothy wave rides on the flood front
    if (milk.visible && floodZ > MZ0 && floodZ < MZ1) {
      const k = Math.round((floodZ - MZ0) / dz);
      for (let i = 2; i < NX - 2; i += 3) h1[idx(i, k)] += -0.0007 * (0.6 + Math.random() * 0.8);
    }
    acc += dt;
    while (acc >= DT) { step(DT); acc -= DT; }
    ripAcc += dt;
    while (ripAcc >= 1 / 60) { ripple(); ripAcc -= 1 / 60; }
    placeMilk(level);
    // pose
    qTilt.setFromAxisAngle(AX, s.tx).multiply(qTmp.setFromAxisAngle(AZ, s.tz));
    qSpin.setFromAxisAngle(AY, s.spin);
    body.quaternion.copy(qTilt).multiply(qSpin);
    body.position.set(s.x, s.y, 0);
    camX += ((reduceMotion ? 0 : mx * 0.05) - camX) * 0.05;
    aimCamera(level, camX);
    key.target.position.set(0, look.y, 0);
    key.position.set(-0.25, look.y + 1.1, 0.45);
    // break: two clipped halves part a little and tip up
    open += (openTarget - open) * Math.min(1, dt * 5);
    const e = easeOut(clamp(open));
    body.visible = open < 0.01;
    for (const hv of halves) {
      hv.g.visible = !body.visible;
      if (!hv.g.visible) continue;
      hv.g.position.set(s.x + hv.side * apart * e, s.y + 0.012 * Math.sin(e * Math.PI) + 0.004 * e, 0);
      hv.g.quaternion.copy(body.quaternion);
      hv.g.rotateZ(hv.side * -0.28 * e);
      hv.g.rotateY(hv.side * 0.25 * e);
      hv.g.updateMatrixWorld(true);
      hv.world.copy(hv.local).applyMatrix4(hv.m.matrixWorld);
    }
    // the tap target follows the cookie on screen
    const [cx, cy] = toScreen(new THREE.Vector3(s.x, s.y, 0));
    const [ex] = toScreen(new THREE.Vector3(s.x + R, s.y, 0));
    const rad = Math.max(40, Math.abs(ex - cx));
    hit.style.transform = `translate(${cx - rad}px, ${cy - rad * 0.8}px)`;
    hit.style.width = `${rad * 2}px`;
    hit.style.height = `${rad * 1.6}px`;
    stage.classList.toggle("is-milky", level > 0.01);
    renderer.render(scene, camera);
    drawBits(W, H, level > 0.003);
    requestAnimationFrame(frame);
  }
  stage.classList.add("is-3d");
  frame();
}
