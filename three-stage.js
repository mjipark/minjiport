// =============================================
// three-stage.js: the recipe's real 3D layer.
// Loads the Blender-built models (models/*.glb), keeps them in one WebGL canvas
// behind the page's text, and places each one from the same scroll states that
// recipe.js computes (x, y, w in "recipe units" from the stage centre).
// The finished cookie is split into two clipped halves when it breaks open.
// =============================================
import * as THREE from "./vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "./vendor/addons/environments/RoomEnvironment.js";

const MODELS = ["Bowl", "DoughBowl", "Egg", "EggCracked", "MeasuringCup", "Spoon", "Chocolate", "Oven", "Cookie"];
const FOV = 18;

function blobTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grd.addColorStop(0, "rgba(20,20,24,0.55)");
  grd.addColorStop(1, "rgba(20,20,24,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export async function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping ?? THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(-4, 6, 7);
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0xb9b9bd, 0.9));

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 2000);
  const blob = blobTexture();

  // ---- load and wrap every model: holder (screen x/y, roll, scale) > tilt (rx, ry) > centred model ----
  const loader = new GLTFLoader();
  const gltfs = await Promise.all(MODELS.map((n) => loader.loadAsync(`models/${n}.glb`)));
  const items = {};
  gltfs.forEach((g, i) => {
    const name = MODELS[i];
    const model = g.scene;
    // size and centre from the bowl body where there is one, so Bowl and DoughBowl line up exactly
    let ref = model;
    model.traverse((o) => { if (o.name === `${name}.Body` && name.includes("Bowl")) ref = o; });
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(ref);
    const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
    model.position.sub(centre);
    const tilt = new THREE.Group(), holder = new THREE.Group();
    tilt.add(model);
    holder.add(tilt);
    // soft contact shadow under the model, on its own floor
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(size.x * 1.25, size.z * 1.25 || size.x, 1);
    shadow.position.y = -size.y / 2 + 0.002;
    shadow.renderOrder = -1;
    if (!["EggCracked", "MeasuringCup", "Spoon", "Chocolate"].includes(name)) tilt.add(shadow);
    const mats = [];
    model.traverse((o) => {
      if (o.isMesh) {
        o.material = o.material.clone();
        if (o.material.transmission > 0) {     // glass and egg white: see-through without a transmission pass
          o.material.transmission = 0;
          o.material.transparent = true;
          o.material.opacity = o.name.includes("Glass") ? 0.42 : 0.55;
          o.material.roughness = 0.05;
        }
        mats.push(o.material);
      }
    });
    mats.push(shadow.material);
    mats.forEach((m) => { m.userData.baseOpacity = m.opacity; });
    holder.visible = false;
    scene.add(holder);
    items[name] = { holder, tilt, model, width: size.x, mats, parts: {} };
    model.traverse((o) => { if (o.name) items[name].parts[o.name] = o; });
  });

  // stream pour: clip the flour stream from the top down
  const cup = items.MeasuringCup;
  const stream = cup.parts["MeasuringCup.Stream"], dust = cup.parts["MeasuringCup.Dust"];
  const pourPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  stream?.traverse((o) => { if (o.isMesh) o.material.clippingPlanes = [pourPlane]; });

  // cookie halves: two clones clipped at x = 0 (in the cookie's own space)
  const cookie = items.Cookie;
  const halves = [-1, 1].map((side) => {
    const tilt = new THREE.Group(), holder = new THREE.Group();
    const model = cookie.model.clone(true);
    const local = new THREE.Plane(new THREE.Vector3(side, 0, 0), 0);   // keep this side of x = 0
    const world = new THREE.Plane();
    const mats = [];
    model.traverse((o) => {
      if (o.isMesh) {
        o.material = o.material.clone();
        o.material.side = THREE.DoubleSide;      // the broken face shows the crumb inside
        o.material.clippingPlanes = [world];
        mats.push(o.material);
      }
    });
    tilt.add(model);
    holder.add(tilt);
    holder.visible = false;
    scene.add(holder);
    return { side, holder, tilt, model, local, world, mats };
  });

  let W = 1, H = 1, U = 10, yOff = 0;
  function resize(w, h, u, yo) {
    W = w; H = h; U = u; yOff = yo;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const viewH = H / U;                                  // world units = recipe units
    camera.position.set(0, 0, viewH / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    camera.near = camera.position.z * 0.2;
    camera.far = camera.position.z * 3;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }

  function setOpacity(mats, o) {
    for (const m of mats) {
      const base = m.userData.baseOpacity ?? 1;
      const solid = o >= 0.999 && base >= 0.999 && !m.map?.isCanvasTexture;
      m.transparent = !solid;
      m.opacity = base * o;
      m.depthWrite = solid;
    }
  }

  function place(it, st, rxDefault = 0.3) {
    const { holder, tilt } = it;
    holder.visible = (st.o ?? 1) > 0.002;
    if (!holder.visible) return;
    holder.position.set(st.x || 0, -((st.y || 0) + yOff / U), st.z || 0);
    holder.rotation.z = -THREE.MathUtils.degToRad(st.r || 0);
    const k = (st.w || 40) / it.width * (st.s ?? 1);
    holder.scale.set(k, k * (st.sy ?? 1), k);
    tilt.rotation.set(st.rx ?? rxDefault, st.ry || 0, 0);
    setOpacity(it.mats, st.o ?? 1);
  }

  const DEFAULT_RX = { Bowl: 0.38, DoughBowl: 0.38, Egg: 0.12, EggCracked: 0.15, MeasuringCup: 0.05, Spoon: 0.35,
    Chocolate: 0.2, Oven: 0.1, Cookie: 0.95 };
  let open = 0, openTarget = 0, cookieState = null, apartX = 20, apartY = 0, shrink = 1;

  function set(name, st) {
    if (name === "Cookie") { cookieState = st; return; }
    const it = items[name];
    if (!it) return;
    place(it, st, DEFAULT_RX[name]);
    if (name === "MeasuringCup" && stream) {
      it.holder.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(stream);
      const pour = st.pour ?? 1;
      const cut = b.max.y - pour * (b.max.y - b.min.y);
      pourPlane.set(new THREE.Vector3(0, 1, 0), -cut);
      if (dust) dust.visible = pour > 0.85;
    }
  }

  function setOpen(v, ax, ay, sh = 1) { openTarget = v ? 1 : 0; if (ax != null) { apartX = ax; apartY = ay || 0; shrink = sh; } }

  const clock = new THREE.Clock();
  function render() {
    const dt = Math.min(clock.getDelta(), 0.05);
    open += (openTarget - open) * Math.min(1, dt * 5);
    if (cookieState) {
      const st = cookieState;
      const whole = open < 0.01;
      place(cookie, { ...st, o: whole ? st.o : 0 }, DEFAULT_RX.Cookie);
      for (const h of halves) {
        const e = 1 - Math.pow(1 - open, 3);
        const hs = { ...st, x: (st.x || 0) + h.side * apartX * e, y: (st.y || 0) + h.side * (apartY + 1.5) * e,
          s: (st.s ?? 1) * (1 - (1 - shrink) * e), r: (st.r || 0) + h.side * 12 * e, rx: DEFAULT_RX.Cookie - 0.35 * e, o: whole ? 0 : st.o };
        place({ ...h, width: cookie.width }, hs, DEFAULT_RX.Cookie);
        h.tilt.rotation.y = h.side * 0.35 * e;
        h.holder.updateMatrixWorld(true);
        h.world.copy(h.local).applyMatrix4(h.model.matrixWorld);
      }
    }
    renderer.render(scene, camera);
  }

  return { resize, set, setOpen, render, renderer };
}
