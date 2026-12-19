// =============================================
// cookie-drop.js: the homepage hero.
// A photoreal cookie (models/Cookie.glb, 9 cm across) drops onto the page with physics:
// it tumbles, bounces, rocks flat like a coin and settles on a soft shadow.
// Scrolling rains ice cubes (one instanced batch of clear, refracting cubes) that tumble down,
// bounce, skid and pile up until they fill the screen; scrolling back up melts them away again.
// Tapping the pile makes the cubes there hop; tapping the big cookie breaks it in two.
// =============================================
import * as THREE from "./vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "./vendor/addons/environments/RoomEnvironment.js";
import { mergeVertices } from "./vendor/addons/utils/BufferGeometryUtils.js";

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

// scroll progress through the hero (0 = top, 1 = the screen is full of ice)
function scrollProgress() {
  const r = section.getBoundingClientRect();
  return clamp(-r.top / Math.max(section.offsetHeight - window.innerHeight, 1));
}

function webglOK() {
  try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; }
}

// ---------- 2D crumbs and water drops drawn over the 3D view ----------
const ctx = fx.getContext("2d");
const bits = [];
function burst(x, y, n, power = 1, kind = "crumb") {
  if (reduceMotion) return;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4;
    const sp = (1.5 + Math.random() * 5) * power;
    bits.push({ x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      r: kind === "drop" ? 1 + Math.random() * 2 : 1 + Math.random() * 3.2, life: 1, hue: Math.random(), kind,
      floor: y + (kind === "drop" ? 4 + Math.random() * 10 : 20 + Math.random() * 40) });
  }
}
function drawBits(W, H) {
  ctx.clearRect(0, 0, W, H);
  for (let i = bits.length - 1; i >= 0; i--) {
    const c = bits[i];
    c.vy += 0.32; c.x += c.vx; c.y += c.vy; c.vx *= 0.985;
    if (c.y > c.floor && c.vy > 0) {
      if (c.kind === "drop") c.life = 0;
      else { c.y = c.floor; c.vy *= -0.3; c.vx *= 0.6; c.life -= 0.02; }
    }
    c.life -= 0.004;
    if (c.life <= 0) { bits.splice(i, 1); continue; }
    ctx.globalAlpha = clamp(c.life * 1.5);
    if (c.kind === "drop") {
      ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.strokeStyle = "rgba(120,150,175,.45)";
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      continue;
    }
    ctx.fillStyle = c.hue < 0.3 ? "#3b2416" : c.hue < 0.7 ? "#b07a43" : "#d8a868";
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------- fallback: no WebGL -> the photo drops, and flat ice cubes rain in with scroll ----------
if (!webglOK()) flat();
else start().catch((err) => { console.warn("3D cookie unavailable, showing the photo:", err); flat(); });

function flat() {
  stage.classList.add("is-flat");
  const minis = [];
  const onScroll = () => {
    const want = Math.round(60 * clamp((scrollProgress() - 0.02) / 0.9));
    while (minis.length < want) {
      const im = document.createElement("span");
      im.className = "drop__mini";
      im.style.left = `${Math.random() * 100}%`;
      im.style.top = `${30 + Math.random() * 70}%`;
      im.style.setProperty("--r", `${Math.random() * 360}deg`);
      stage.insertBefore(im, stage.querySelector(".drop__hit"));
      minis.push(im);
    }
    while (minis.length > want) minis.pop().remove();
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

// =============================================
async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping ?? THREE.AgXToneMapping;   // keeps the food true to colour
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.localClippingEnabled = true;                     // for the broken halves

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  // softbox key from the top left (casts the shadow), sky fill, a little rim
  const key = new THREE.DirectionalLight(0xffffff, 2.7);
  key.position.set(-0.25, 1.1, 0.45);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -0.36, right: 0.36, top: 0.36, bottom: -0.36, near: 0.1, far: 3 });
  key.shadow.radius = 10;
  key.shadow.blurSamples = 16;
  key.shadow.bias = -0.0006;
  scene.add(key, key.target, new THREE.HemisphereLight(0xffffff, 0xbdbdc2, 0.75));
  const rim = new THREE.DirectionalLight(0xffffff, 0.9);
  rim.position.set(0.4, 0.35, -0.6);
  scene.add(rim);

  // the table: painted exactly the page's grey (so it is invisible) and darkened only where shadows fall.
  // It is opaque, so the clear ice refracts the shadows and the cookie behind it.
  const bg = new THREE.Color(getComputedStyle(stage).backgroundColor || "#ececee");
  const tableMat = new THREE.ShadowMaterial({ color: 0x3c4148, opacity: 0.3, transparent: false, toneMapped: false });
  tableMat.onBeforeCompile = (sh) => {
    sh.uniforms.bg = { value: bg };
    sh.fragmentShader = "uniform vec3 bg;\n" + sh.fragmentShader.replace(
      /gl_FragColor = vec4\( color, opacity \* \( 1\.0 - getShadowMask\(\) \) \);/,
      "gl_FragColor = vec4( mix( bg, color, opacity * ( 1.0 - getShadowMask() ) ), 1.0 );");
  };
  const table = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), tableMat);
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;
  scene.add(table);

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

  const G = 9.81, G_MINI = 9.81 * 0.4;                     // the ice falls slower than life, so you can watch it
  // ---------- ice cubes: one rounded, slightly melted cube, drawn as one instanced batch ----------
  const A = 0.011;                                          // half-size: a 2.2 cm cube
  const rm = A * 1.2, hm = A * 1.9;                         // footprint and height used by the pile
  const MAX = window.innerWidth < 760 ? 130 : 220;
  function iceGeometry() {
    const r = A * 0.32, seg = 10, inner = A - r;
    let g = new THREE.BoxGeometry(2 * A, 2 * A, 2 * A, seg, seg, seg);
    g.deleteAttribute("normal"); g.deleteAttribute("uv");
    g = mergeVertices(g);
    const p = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
    const ph = Array.from({ length: 6 }, () => Math.random() * 6.28);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      c.set(clamp(v.x, -inner, inner), clamp(v.y, -inner, inner), clamp(v.z, -inner, inner));
      v.sub(c).normalize();
      // melted: a soft, uneven skin over a rounded cube
      const k = 1 + 0.07 * Math.sin(v.x * 3 + c.y * 300 + ph[0]) * Math.sin(v.z * 3 + c.x * 260 + ph[1])
                  + 0.05 * Math.sin(c.z * 420 + ph[2]) * Math.cos(c.y * 380 + ph[3]);
      v.multiplyScalar(r * k).add(c);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }
  // clear ice: refracts what is behind it, a faint blue in the thick parts, crisp highlights
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, transmission: 1, thickness: 0.03, ior: 1.31, roughness: 0.02, dispersion: 0.4,
    attenuationColor: new THREE.Color(0xd3e5f1), attenuationDistance: 0.14,
    specularIntensity: 1, envMapIntensity: 0.7,
  });
  // against a plain background clear ice is read by its edges: light bends away there,
  // so the rim goes darker and cooler, with a thin bright line right at the silhouette
  iceMat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace("#include <opaque_fragment>", `#include <opaque_fragment>
      {
        float f = 1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
        gl_FragColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.70, 0.78), pow(f, 1.7));
        gl_FragColor.rgb += vec3(0.85, 0.93, 1.0) * 0.35 * pow(f, 7.0);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.97, 0.985, 1.0), 0.16 * pow(1.0 - f, 3.0));   // a cloudy core
      }`);
  };
  const iceIM = new THREE.InstancedMesh(iceGeometry(), iceMat, MAX);
  iceIM.castShadow = true; iceIM.receiveShadow = true;
  iceIM.count = 0;
  iceIM.frustumCulled = false;
  scene.add(iceIM);

  // the pile is a height map of the table, 4 mm cells: each landed mini stamps its top into it,
  // and the next mini lands on whatever is highest under it
  const GX0 = -0.45, GZ0 = -0.6, CELL = 0.004, GW = 226, GD = 251;
  const pile = new Float32Array(GW * GD);                  // minis on the table and on each other
  const onTop = new Float32Array(GW * GD);                 // minis resting on the big cookie
  const gi = (x, z) => {
    const i = Math.round((x - GX0) / CELL), k = Math.round((z - GZ0) / CELL);
    return i < 0 || k < 0 || i >= GW || k >= GD ? -1 : k * GW + i;
  };
  // 13 points across a mini's underside
  const SX = [0], SZ = [0];
  for (let j = 0; j < 6; j++) { const a = (j / 6) * Math.PI * 2; SX.push(Math.cos(a) * 0.5, Math.cos(a + 0.5) * 1.05); SZ.push(Math.sin(a) * 0.5, Math.sin(a + 0.5) * 1.05); }
  let SXX = 0; for (const v of SX) SXX += v * v;
  const bigReady = () => s.landed && open < 0.02 && openTarget === 0;
  const fit = { rest: 0, gx: 0, gz: 0, steep: 0, big: false };
  function surface(x, z) {
    // the resting plane a mini would settle on at (x, z)
    const ready = bigReady();
    let gx = 0, gz = 0, bigs = 0;
    const hs = surface.hs || (surface.hs = new Float32Array(SX.length));
    for (let j = 0; j < SX.length; j++) {
      const px = x + SX[j] * rm, pz = z + SZ[j] * rm, n = gi(px, pz);
      let y = n < 0 ? 0 : pile[n];
      if (ready) {
        const d = Math.hypot(px - s.x, pz);
        if (d < R * 1.02) {
          const top = Math.max(s.y + h / 2 - (d / R) ** 4 * h * 0.35, n < 0 ? 0 : onTop[n]);
          if (top > y) { y = top; bigs++; }
        }
      }
      hs[j] = y; gx += y * SX[j]; gz += y * SZ[j];
    }
    gx /= SXX * rm; gz /= SXX * rm;
    fit.steep = Math.hypot(gx, gz);
    const m = Math.min(1, 0.55 / Math.max(fit.steep, 1e-6));
    gx *= m; gz *= m;
    let rest = 0;
    for (let j = 0; j < SX.length; j++) rest = Math.max(rest, hs[j] - (gx * SX[j] + gz * SZ[j]) * rm);
    fit.rest = rest + hm / 2; fit.gx = gx; fit.gz = gz; fit.big = bigs > 3;
    return fit;
  }
  function stamp(m) {
    const map = m.big ? onTop : pile, r = Math.ceil(rm / CELL);
    const ci = Math.round((m.x - GX0) / CELL), ck = Math.round((m.z - GZ0) / CELL);
    for (let k = ck - r; k <= ck + r; k++) for (let i = ci - r; i <= ci + r; i++) {
      if (i < 0 || k < 0 || i >= GW || k >= GD) continue;
      const dx = GX0 + i * CELL - m.x, dz = GZ0 + k * CELL - m.z;
      if (dx * dx + dz * dz > rm * rm) continue;
      const top = m.y + hm / 2 + m.gx * dx + m.gz * dz, n = k * GW + i;
      if (top > map[n]) map[n] = top;
    }
  }
  // after minis leave the pile, rebuild it from the bottom up; anything left hanging falls
  function rebuild() {
    pile.fill(0); onTop.fill(0);
    const rest = minis.filter((m) => m.landed).sort((a, b) => a.y - b.y);
    for (const m of rest) {
      const f = surface(m.x, m.z);
      if (m.y - f.rest > 0.003 || (m.big && !f.big)) { m.landed = false; m.vy = 0; m.settle = 0; continue; }
      stamp(m);
    }
  }

  const minis = [];
  const GM = G_MINI;
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function spawn() {
    // pick a random spot on screen and drop a mini onto whatever is under it
    for (let tries = 0; tries < 8; tries++) {
      ndc.set(Math.random() * 2.1 - 1.05, Math.random() * 2 - 1.08);
      ray.setFromCamera(ndc, camera);
      pl.constant = -pileLevel;
      if (!ray.ray.intersectPlane(pl, hitP)) continue;
      if (hitP.x < GX0 + rm || hitP.x > GX0 + (GW - 1) * CELL - rm || hitP.z < GZ0 + rm || hitP.z > GZ0 + (GD - 1) * CELL - rm) continue;
      const m = {
        x: hitP.x, z: hitP.z, y: camera.position.y + 0.03 + Math.random() * 0.12,
        vx: 0, vz: 0, vy: -0.15 - Math.random() * 0.3, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)),
        w: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14),
        landed: false, bounced: false, slides: 0, gx: 0, gz: 0, big: false, yaw: Math.random() * Math.PI * 2,
        rest: new THREE.Quaternion(), settle: 0, scale: 1, dying: false,
        sx: 0.88 + Math.random() * 0.14, sy: 0.84 + Math.random() * 0.12, sz: 0.88 + Math.random() * 0.14,
        fy: 0, fgx: 0, fgz: 0,
      };
      if (reduceMotion) { const f = surface(m.x, m.z); land(m, f, 0); }
      minis.push(m);
      return;
    }
  }
  function land(m, f, impact) {
    m.landed = true; m.y = f.rest; m.gx = f.gx; m.gz = f.gz; m.big = f.big; m.vy = 0; m.settle = reduceMotion ? 1 : 0;
    // lie in the plane of whatever is underneath, at a random turn
    va.set(-f.gx, 1, -f.gz).normalize();
    m.rest.setFromUnitVectors(UP, va).multiply(qb.setFromAxisAngle(UP, m.yaw));
    if (reduceMotion) m.q.copy(m.rest);
    stamp(m);
    if (impact > 0.3 && !m.bounced) clink(m, impact);
  }
  // a few glints of water fly off where a cube hits
  function clink(m, impact) {
    if (Math.random() > 0.5) return;
    const [cx, cy] = toScreen(va.set(m.x, m.y, m.z));
    burst(cx, cy, 3 + Math.round(impact * 3), 0.4, "drop");
  }
  function stepMinis(dt) {
    for (const m of minis) {
      if (m.landed) { if (m.settle < 1) m.settle = Math.min(1, m.settle + dt * 9); continue; }
      m.vy -= GM * dt;
      m.y += m.vy * dt; m.x += m.vx * dt; m.z += m.vz * dt;
      m.vx *= Math.pow(0.3, dt); m.vz *= Math.pow(0.3, dt);
      qa.setFromAxisAngle(va.copy(m.w).normalize(), m.w.length() * dt);
      m.q.premultiply(qa);
      const f = surface(m.x, m.z);
      m.fy = f.rest - hm / 2; m.fgx = f.gx; m.fgz = f.gz;
      if (m.vy > 0) continue;
      if (m.y > f.rest) continue;
      // too steep to stay: it slides off downhill and keeps falling
      if (f.steep > 0.95 && m.slides < 5) { m.slides++; m.x -= f.gx / f.steep * rm * 0.5; m.z -= f.gz / f.steep * rm * 0.5; continue; }
      const impact = -m.vy;
      if (!m.bounced && impact > 0.45) {
        m.bounced = true; m.y = f.rest; m.vy = impact * 0.32; m.w.multiplyScalar(0.6);
        m.vx += (Math.random() - 0.5) * 0.25 - f.gx * 0.4; m.vz += (Math.random() - 0.5) * 0.25 - f.gz * 0.4;   // skids on landing
        clink(m, impact);
        continue;
      }
      land(m, f, impact);
    }
  }

  // ---------- camera ----------
  const camera = new THREE.PerspectiveCamera(28, 1, 0.01, 10);
  let W = 1, H = 1, small = false, dist = 0.5;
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
  function aimCamera(q, mxOff) {
    // as the cookies pile up the camera tips over to look down into the pile, and rises with it
    const el = THREE.MathUtils.degToRad(lerp(24, 54, easeInOut(q)));
    look.set(0, h / 2 + pileLevel * 0.8, 0);
    const d = dist * lerp(1, 1.12, q);
    camera.position.set(mxOff, look.y + Math.sin(el) * d, Math.cos(el) * d);
    camera.lookAt(look);
  }

  // ---------- physics: the big cookie falls, bounces and rocks flat like a coin ----------
  const newDrop = () => ({
    x: (Math.random() - 0.5) * 0.01, y: 0.34, vy: -0.3, vx: (Math.random() - 0.5) * 0.05,
    tx: 0.95, tz: -0.55, wx: -2.6, wz: 2.1, spin: 0, ws: 5 + Math.random() * 2, landed: false, ground: 0,
  });
  let s = newDrop();
  if (reduceMotion) Object.assign(s, { y: h / 2, vy: 0, tx: 0, tz: 0, wx: 0, wz: 0, ws: 0, landed: true });
  let pileLevel = 0;                                       // roughly how high the pile has grown
  function groundUnderBig() {
    // a fresh cookie dropped later lands on top of the pile
    let g = 0;
    const r = Math.ceil((R * 0.8) / CELL), ci = Math.round((s.x - GX0) / CELL), ck = Math.round(-GZ0 / CELL);
    for (let k = ck - r; k <= ck + r; k += 2) for (let i = ci - r; i <= ci + r; i += 2) {
      if (i < 0 || k < 0 || i >= GW || k >= GD) continue;
      if ((i - ci) ** 2 + (k - ck) ** 2 > r * r) continue;
      g = Math.max(g, pile[k * GW + i]);
    }
    return g;
  }
  function step(dt) {
    s.vy -= G * dt;
    s.y += s.vy * dt;
    s.x += s.vx * dt;
    s.spin += s.ws * dt;
    if (!s.landed) s.ground = groundUnderBig();
    const tilt = Math.min(Math.hypot(s.tx, s.tz), Math.PI / 2);
    const low = s.y - (R * Math.sin(tilt) + (h / 2) * Math.cos(tilt)) - s.ground;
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
    if (!s.landed && Math.abs(s.vy) < 0.01 && Math.hypot(s.tx, s.tz) < 0.01 && low <= 0.0005) {
      s.landed = true;
      stage.classList.add("is-landed");
    }
  }

  const toScreen = (v) => {
    const p = v.clone().project(camera);
    return [(p.x * 0.5 + 0.5) * W, (-p.y * 0.5 + 0.5) * H];
  };
  function thud(v) {
    const [cx, cy] = toScreen(new THREE.Vector3(s.x, s.ground, 0));
    burst(cx, cy, Math.round(10 + v * 22), 0.5 + v * 0.5);
    stage.style.setProperty("--thud", `${Math.min(6, v * 5)}px`);
    stage.classList.remove("thud");
    void stage.offsetWidth;
    stage.classList.add("thud");
  }

  // ---------- interaction ----------
  let open = 0, openTarget = 0, mx = 0;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3();
  stage.addEventListener("pointermove", (e) => {
    const r = stage.getBoundingClientRect();
    mx = (e.clientX - r.left) / r.width - 0.5;
  }, { passive: true });
  // tap the pile: the minis there hop up and tumble back down
  stage.addEventListener("click", (e) => {
    if (e.target === hit || reduceMotion || !minis.length) return;
    const r = stage.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObject(iceIM, false);
    if (!hits.length) return;
    const p = hits[0].point;
    let n = 0;
    for (const m of minis) {
      const d = Math.hypot(m.x - p.x, m.z - p.z);
      if (d > 0.045 || m.dying) continue;
      const k = 1 - d / 0.045;
      m.landed = false; m.bounced = false; m.slides = 0;
      m.vy = 0.35 + k * 0.75 + Math.random() * 0.15;
      m.vx = (m.x - p.x) * 6 + (Math.random() - 0.5) * 0.1;
      m.vz = (m.z - p.z) * 6 + (Math.random() - 0.5) * 0.1;
      m.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(16 * k + 4);
      n++;
    }
    if (n) { rebuild(); burst(e.clientX - r.left, e.clientY - r.top, 8 + n, 0.7); }
  });
  function setOpen(v) {
    openTarget = v ? 1 : 0;
    stage.classList.toggle("is-open", v);
    hit.setAttribute("aria-pressed", String(v));
    if (hint) hint.textContent = v ? "Tap again for a fresh one" : "Tap the cookie";
    if (v) {
      const [cx, cy] = toScreen(new THREE.Vector3(s.x, s.y, 0));
      burst(cx, cy, 90, 1.2);
      rebuild();                                         // minis sitting on it tumble off
    }
  }
  const apart = R * 0.38;
  hit.addEventListener("click", () => {
    if (!stage.classList.contains("is-open")) { setOpen(true); return; }
    setOpen(false);                                     // a fresh cookie drops in, onto the pile
    open = 0;
    s = newDrop();
    s.y = Math.max(s.y, camera.position.y + 0.1);
    stage.classList.remove("is-landed");
  });

  // ---------- frame loop ----------
  const clock = new THREE.Clock();
  let acc = 0, accM = 0, qs = 0;
  const DT = 1 / 240;
  const qTilt = new THREE.Quaternion(), qTmp = new THREE.Quaternion(), qSpin = new THREE.Quaternion();
  const AX = new THREE.Vector3(1, 0, 0), AZ = new THREE.Vector3(0, 0, 1), AY = new THREE.Vector3(0, 1, 0);
  const mM = new THREE.Matrix4(), mP = new THREE.Matrix4(), vP = new THREE.Vector3(), vS = new THREE.Vector3(), qQ = new THREE.Quaternion();
  let camX = 0;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const q = scrollProgress();
    qs += (q - qs) * Math.min(1, dt * (reduceMotion ? 60 : 4));
    // the further you scroll, the more minis: scrolling back up pops the newest ones away
    const want = Math.round(MAX * clamp((q - 0.02) / 0.9) ** 1.2);
    const alive = minis.reduce((n, m) => n + (m.dying ? 0 : 1), 0);
    if (alive < want) for (let i = 0; i < Math.min(reduceMotion ? 999 : 5, want - alive); i++) spawn();
    else if (alive > want) {
      let k = alive - want;
      for (let i = minis.length - 1; i >= 0 && k > 0; i--) if (!minis[i].dying) { minis[i].dying = true; k--; }
    }
    let removed = false;
    for (let i = minis.length - 1; i >= 0; i--) {
      const m = minis[i];
      if (!m.dying) continue;
      m.scale -= dt * (reduceMotion ? 99 : 5);
      if (m.scale <= 0) { minis.splice(i, 1); removed = true; }
    }
    if (removed) rebuild();
    acc += dt;
    while (acc >= DT) { step(DT); acc -= DT; }
    accM += dt;
    while (accM >= 1 / 120) { stepMinis(1 / 120); accM -= 1 / 120; }
    // the pile's height: the mean of the landed minis, lagging a little
    let sum = 0, nl = 0;
    for (const m of minis) if (m.landed) { sum += m.y; nl++; }
    pileLevel += ((nl ? Math.max(0, sum / nl - hm) : 0) - pileLevel) * Math.min(1, dt * 1.5);
    // big cookie pose
    qTilt.setFromAxisAngle(AX, s.tx).multiply(qTmp.setFromAxisAngle(AZ, s.tz));
    qSpin.setFromAxisAngle(AY, s.spin);
    body.quaternion.copy(qTilt).multiply(qSpin);
    body.position.set(s.x, s.y, 0);
    camX += ((reduceMotion ? 0 : mx * 0.05) - camX) * 0.05;
    aimCamera(qs, camX);
    key.target.position.set(0, look.y, 0);
    key.position.set(-0.25, look.y + 1.1, 0.45);
    // ice cubes: each a little different in size and proportion
    for (let i = 0; i < minis.length; i++) {
      const m = minis[i];
      if (m.landed && m.settle < 1) m.q.slerp(m.rest, Math.min(1, m.settle * 0.6 + 0.15));
      const sc = Math.max(0.001, easeOut(clamp(m.scale)));
      mM.compose(vP.set(m.x, m.y, m.z), m.q, vS.set(m.sx * sc, m.sy * sc, m.sz * sc));
      iceIM.setMatrixAt(i, mM);
    }
    iceIM.count = minis.length;
    iceIM.instanceMatrix.needsUpdate = true;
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
    stage.classList.toggle("is-full", minis.length > 40);    // the pile covers the words
    renderer.render(scene, camera);
    drawBits(W, H);
    requestAnimationFrame(frame);
  }
  stage.classList.add("is-3d");
  frame();
}
