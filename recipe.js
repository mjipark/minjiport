// =============================================
// The recipe — scroll bakes the cookie.
// One sticky stage; scroll progress p (0→1) through the .recipe section places
// every render (bowl, egg, flour, sugar, chocolate, oven, cookie). Flour dust,
// sugar crystals and cookie crumbs are particles on #fx. The finished cookie
// is cut into two canvases along a jagged line and breaks open on touch.
// =============================================

const section = document.querySelector(".recipe");
const stage = document.getElementById("stage");
if (section && stage) {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (n) => stage.querySelector(`[data-obj="${n}"]`);
  const el = {
    bowlTop: $("bowlTop"), bowlSide: $("bowlSide"), bowlFront: $("bowlFront"), dough: $("dough"),
    egg: $("egg"), eggCracked: $("eggCracked"), flour: $("flour"), sugar: $("sugar"),
    choc: $("choc"), oven: $("oven"), cookie: $("cookie"),
  };
  const cards = [...stage.querySelectorAll(".rcard")];
  const railLinks = [...stage.querySelectorAll(".rail a")];
  const pctEl = document.getElementById("pct");
  // real 3D models load in the background; until then (or without WebGL) the renders show
  let S = null;
  const gl = document.getElementById("gl");
  let mouseX = 0.5;
  stage.addEventListener("pointermove", (e) => { mouseX = e.clientX / Math.max(W, 1); }, { passive: true });

  // ---- timeline (fractions of the section's scroll) ----
  const T = {
    turn: [0.06, 0.13], egg: [0.13, 0.27], flour: [0.27, 0.40], sugar: [0.40, 0.51],
    choc: [0.51, 0.62], mix: [0.62, 0.76], oven: [0.76, 0.88], cookie: [0.88, 0.97],
  };
  const STEPS = [
    ["hero", 0, 0.09], ["egg", 0.13, 0.27], ["flour", 0.27, 0.40], ["sugar", 0.40, 0.51],
    ["choc", 0.51, 0.62], ["mix", 0.62, 0.76], ["oven", 0.76, 0.88], ["cookie", 0.9, 1.01],
  ];
  // each step tints the room and the accents (background, accent)
  const TINTS = [
    [0.00, "#ececee", "#151617"], [0.10, "#ececee", "#151617"],
    [0.15, "#f5ebdf", "#b8612c"], [0.25, "#f5ebdf", "#b8612c"],
    [0.29, "#f2efe8", "#8c7a5c"], [0.38, "#f2efe8", "#8c7a5c"],
    [0.42, "#e9eef4", "#4f7393"], [0.49, "#e9eef4", "#4f7393"],
    [0.53, "#eee2d9", "#5a3324"], [0.60, "#eee2d9", "#5a3324"],
    [0.64, "#f1e4d0", "#a8722f"], [0.74, "#f1e4d0", "#a8722f"],
    [0.78, "#f6dcc3", "#c8551f"], [0.87, "#f6dcc3", "#c8551f"],
    [0.91, "#f3e6d3", "#7d4220"], [1.00, "#f3e6d3", "#7d4220"],
  ];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  function tintAt(q) {
    let k = 0;
    while (k < TINTS.length - 2 && q > TINTS[k + 1][0]) k++;
    const [a, b] = [TINTS[k], TINTS[k + 1]];
    const t = clamp((q - a[0]) / Math.max(b[0] - a[0], 1e-6));
    const mixc = (x, y) => hex(x).map((v, i) => Math.round(v + (hex(y)[i] - v) * t));
    return [mixc(a[1], b[1]), mixc(a[2], b[2])];
  }
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (p, [a, b]) => clamp((p - a) / (b - a));
  const sub = (t, a, b) => clamp((t - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  // height above the landing point (1 = released, 0 = resting): free fall, then two damped bounces
  const dropBounce = (t) => {
    if (t <= 0) return 1;
    if (t < 0.5) return 1 - (t / 0.5) ** 2;
    if (t < 0.78) { const u = (t - 0.5) / 0.28; return 0.16 * 4 * u * (1 - u); }
    if (t < 0.94) { const u = (t - 0.78) / 0.16; return 0.04 * 4 * u * (1 - u); }
    return 0;
  };
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // ---- sizing: U is one "recipe unit"; positions are U from the stage centre ----
  let W = 0, H = 0, U = 10, yOff = 0, small = false;
  const fx = document.getElementById("fx");
  const ctx = fx.getContext("2d");
  let dpr = 1;
  function resize() {
    W = stage.clientWidth; H = stage.clientHeight;
    small = W < 760;
    U = small ? Math.min(W * 1.6, H * 1.1) / 100 : Math.min(W, H * 1.3) / 100;
    yOff = small ? -H * 0.1 : 0;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    fx.width = W * dpr; fx.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (S) S.resize(W, H, U, yOff);
    sizeCookie();
  }
  const BY = () => (small ? 10 : 14);           // bowl centre, U below the stage centre

  function put(node, { x = 0, y = 0, w = 40, r = 0, s = 1, sy = 1, o = 1 }) {
    if (!node) return;
    node.style.width = `${w * U}px`;
    node.style.opacity = o;
    node.style.visibility = o <= 0.001 ? "hidden" : "visible";
    node.style.transform =
      `translate(-50%, -50%) translate(${(x * U).toFixed(1)}px, ${(y * U + yOff).toFixed(1)}px) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(3)}, ${(s * sy).toFixed(3)})`;
  }
  // stage px of a point given in U
  const px = (x, y) => [W / 2 + x * U, H / 2 + y * U + yOff];

  // ---- particles ----
  const parts = [];
  function spawn(kind, x, y, n) {
    if (reduceMotion) return;
    for (let i = 0; i < n; i++) {
      const base = { x, y, life: 1, kind };
      if (kind === "flour") Object.assign(base, { x: x + (Math.random() - 0.5) * 4 * U, vx: (Math.random() - 0.5) * 0.9, vy: -Math.random() * 0.9, r: 1.5 + Math.random() * 4, decay: 0.012 + Math.random() * 0.01 });
      if (kind === "sugar") Object.assign(base, { x: x + (Math.random() - 0.5) * 3 * U, vx: (Math.random() - 0.5) * 0.4, vy: Math.random() * 1.5, r: 0.8 + Math.random() * 1.6, decay: 0.006 });
      if (kind === "crumb") { const a = Math.random() * Math.PI * 2, sp = 1.5 + Math.random() * 4; Object.assign(base, { x: x + (Math.random() - 0.5) * 6 * U, y: y + (Math.random() - 0.5) * 20 * U, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, r: 1.2 + Math.random() * 3.2, decay: 0.008 + Math.random() * 0.006, hue: Math.random() }); }
      parts.push(base);
    }
  }
  function drawParts(rim) {
    ctx.clearRect(0, 0, W, H);
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i];
      if (q.kind === "sugar") { q.vy += 0.22; if (q.y > rim) q.life = 0; }
      if (q.kind === "crumb") { q.vy += 0.25; q.vx *= 0.99; }
      if (q.kind === "flour") { q.vx *= 0.98; q.vy *= 0.98; q.r += 0.08; }
      q.x += q.vx; q.y += q.vy; q.life -= q.decay;
      if (q.life <= 0 || q.y > H + 20) { parts.splice(i, 1); continue; }
      ctx.globalAlpha = clamp(q.life) * (q.kind === "flour" ? 0.35 : 1);
      ctx.fillStyle = q.kind === "flour" ? "#faf8f3" : q.kind === "sugar" ? (Math.random() < 0.15 ? "#ffffff" : "#e9e9ec") : (q.hue < 0.3 ? "#3b2416" : q.hue < 0.7 ? "#b07a43" : "#d8a868");
      ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---- the cookie, cut in two along a jagged crack ----
  const halfL = document.getElementById("halfL"), halfR = document.getElementById("halfR");
  const cookieImg = new Image();
  cookieImg.src = "images/recipe/cookie.webp";
  const crack = (() => { // points down the middle, as fractions of width/height
    const pts = []; let x = 0.5;
    for (let i = 0; i <= 12; i++) { x = clamp(x + (Math.random() - 0.5) * 0.12, 0.4, 0.6); pts.push([x, i / 12]); }
    pts[0][1] = -0.05; pts[pts.length - 1][1] = 1.05;
    return pts;
  })();
  function sizeCookie() {
    if (!cookieImg.complete || !cookieImg.naturalWidth) return;
    const cw = el.cookie.clientWidth || 300, ch = el.cookie.clientHeight || 280;
    for (const [cv, left] of [[halfL, true], [halfR, false]]) {
      cv.width = cw * dpr; cv.height = ch * dpr;
      const c = cv.getContext("2d");
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, cw, ch);
      c.save(); c.beginPath();
      c.moveTo(left ? -10 : cw + 10, -10);
      crack.forEach(([fx_, fy]) => c.lineTo(fx_ * cw, fy * ch));
      c.lineTo(left ? -10 : cw + 10, ch + 10); c.closePath(); c.clip();
      c.drawImage(cookieImg, 0, 0, cw, ch);
      c.restore();
    }
    // how far the halves travel: enough to clear the name in the middle
    const reveal = document.getElementById("reveal");
    if (S) {
      const nameW = reveal.querySelector(".cookie__name")?.scrollWidth || 0;
      const ax = small ? cw * 0.2 : Math.max(cw * 0.55, Math.min(Math.max(reveal.offsetWidth, nameW), W * 0.92) / 2 + 40);
      const ay = small ? reveal.offsetHeight / 2 + ch * 0.55 * 0.42 : 0;
      S.setOpen(el.cookie.classList.contains("is-open"), ax / U, ay / U, small ? 0.55 : 1);
    }
    if (small) {
      // phones: no room at the sides, so the halves part up and down around the name
      el.cookie.style.setProperty("--ax", `${cw * 0.2}px`);
      el.cookie.style.setProperty("--ay", `${reveal.offsetHeight / 2 + ch * 0.32}px`);
    } else {
      const textHalf = Math.min(reveal.offsetWidth, W * 0.92) / 2;
      el.cookie.style.setProperty("--ax", `${Math.max(cw * 0.55, textHalf + 24)}px`);
      el.cookie.style.setProperty("--ay", "0px");
    }
  }
  cookieImg.onload = sizeCookie;

  const breakBtn = document.getElementById("breakBtn");
  function setOpen(open) {
    if (el.cookie.classList.contains("is-open") === open) return;
    el.cookie.classList.toggle("is-open", open);
    breakBtn.setAttribute("aria-expanded", String(open));
    stage.classList.toggle("is-open", open);
    lastP = -1;                                 // re-run layout so the step card hides
    if (open) { const [cx, cy] = px(0, 0); spawn("crumb", cx, cy, 70); }
    if (S) sizeCookie();
  }
  breakBtn.addEventListener("click", () => setOpen(true));

  // ---- rail: jump to a step ----
  railLinks.forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    const step = STEPS.find(([n]) => n === a.dataset.goto);
    const top = section.offsetTop + (step[1] + 0.03) * (section.offsetHeight - window.innerHeight);
    window.scrollTo({ top, behavior: reduceMotion ? "auto" : "smooth" });
  }));

  // ---- frame ----
  let target = 0, p = 0, lastP = -1;
  const readScroll = () => {
    const r = section.getBoundingClientRect();
    target = clamp(-r.top / (section.offsetHeight - window.innerHeight));
  };
  window.addEventListener("scroll", readScroll, { passive: true });
  window.addEventListener("resize", () => { resize(); readScroll(); lastP = -1; });
  resize(); readScroll(); p = target;

  function layout() {
    const by = BY();
    // 0) hero bowl from above, tipping into the side view
    const tTurn = easeInOut(seg(p, T.turn));
    put(el.bowlTop, { y: lerp(0, by * 0.6, tTurn), w: small ? 64 : 56, sy: lerp(1, 0.55, tTurn), s: lerp(1, 0.9, tTurn), o: 1 - sub(tTurn, 0.35, 1) });
    if (S) el.bowlTop.style.transform = el.bowlTop.style.transform.replace(/scale\([^)]*\)/, `scale(${lerp(1, 0.9, tTurn)})`);

    // bowl from the side (and its front wall drawn over what falls in)
    const tMix = seg(p, T.mix), tOven = seg(p, T.oven);
    const sideIn = sub(tTurn, 0.25, 1);
    const bowl = { y: lerp(by * 0.6, by, easeOut(sideIn)), w: 50, o: sideIn * (1 - tMix) };
    put(el.bowlSide, bowl); put(el.bowlFront, bowl);
    // 3D: one real bowl that tips from the top view to the side view
    const mixed = tMix >= 1;      // the stirred bowl hands over to the dough bowl once mixing ends
    S?.set("Bowl", { y: lerp(0, by, easeInOut(tTurn)), w: lerp(small ? 64 : 56, 50, tTurn) * 0.93,
      rx: lerp(Math.PI / 2 - 0.02, 0.38, easeInOut(tTurn)), o: mixed ? 0 : 1 });
    // mixed dough replaces it, then drops away as the oven rises
    const drop = easeInOut(sub(tOven, 0, 0.55));
    const doughSt = { y: by - 3 + drop * 60, w: 50, r: Math.sin(tMix * Math.PI * 3) * 2 * (1 - tMix), o: tMix * (1 - sub(tOven, 0.3, 0.55)) };
    put(el.dough, doughSt);
    S?.set("DoughBowl", { y: by + drop * 60, w: 50 * 0.93, r: Math.sin(drop * 5) * 6 * drop, o: mixed ? 1 - sub(tOven, 0.3, 0.55) : 0 });

    // 1) egg drops, cracks on the rim, falls in
    const tEgg = seg(p, T.egg), fall = sub(tEgg, 0, 0.5), crackT = sub(tEgg, 0.5, 0.9);
    const eggSt = { x: 3, y: lerp(-75, by - 15, fall * fall), w: 15, r: lerp(-35, 8, fall), o: fall > 0 && crackT === 0 ? 1 : 0 };
    const crackedSt = { x: 3, y: lerp(by - 17, by - 1, easeInOut(crackT)), w: 25, s: lerp(1, 0.85, crackT), o: crackT > 0 && tEgg < 1 ? 1 - sub(crackT, 0.75, 1) : 0 };
    put(el.egg, eggSt); put(el.eggCracked, crackedSt);


    // 2) flour cup slides in, pours, slides out
    const tF = seg(p, T.flour);
    const fIn = easeOut(sub(tF, 0, 0.25)), fOut = easeInOut(sub(tF, 0.75, 1)), pour = sub(tF, 0.2, 0.55);
    put(el.flour, { x: lerp(45, 7, fIn) + fOut * 40, y: by - 27, w: 18, r: lerp(12, 0, fIn), o: tF > 0 && tF < 1 ? 1 - sub(fOut, 0, 0.6) : 0 });
    el.flour.style.setProperty("--pour", (pour * (1 - fOut)).toFixed(3));


    // 3) sugar spoon tips crystals in
    const tS = seg(p, T.sugar);
    const sIn = easeOut(sub(tS, 0, 0.3)), tip = easeInOut(sub(tS, 0.3, 0.55)), sOut = easeInOut(sub(tS, 0.72, 1));
    const sugarSt = { x: lerp(50, 12, sIn) + sOut * 45, y: by - 24 - tip * 2, w: 28, r: lerp(18, 0, sIn) - tip * 30, o: tS > 0 && tS < 1 ? 1 - sub(sOut, 0, 0.6) : 0 };
    put(el.sugar, sugarSt);


    // 4) chocolate falls in
    const tC = seg(p, T.choc), cf = sub(tC, 0, 0.85);
    const chocSt = { x: -2, y: lerp(-80, by - 4, cf * cf), w: lerp(30, 18, cf), r: 50 * cf, o: tC > 0 ? 1 - sub(cf, 0.8, 1) : 0 };
    put(el.choc, chocSt);
    // in 3D everything above happens inside the real bowl, with physics (kitchen.js)
    S?.kitchen({ egg: tEgg, flour: tF, sugar: tS, choc: tC, mix: tMix }, p);

    // 5) oven rises, then we zoom into it
    const tK = seg(p, T.cookie);
    const ovenUp = easeOut(sub(tOven, 0.25, 0.85));
    const ovenSt = { y: lerp(80, -2, ovenUp), w: small ? 62 : 46, s: 1 + easeInOut(tK) * 0.9, o: tOven > 0.25 ? 1 - sub(tK, 0.08, 0.32) : 0 };   // gone before the cookie arrives
    put(el.oven, ovenSt);
    // the oven glows warmer while it bakes, then the door swings open
    S?.set("Oven", { ...ovenSt, door: easeInOut(sub(tOven, 0.7, 1)) * (1 - sub(tK, 0.2, 0.32)), glow: sub(tOven, 0.4, 0.8), t: p * 60 });

    // 6) the cookie comes out
    // the cookie drops onto the counter under gravity and bounces twice before settling
    const land = small ? -4 : 0;
    const hop = dropBounce(sub(tK, 0.3, 1));
    const cookieSt = { y: land - hop * 45, w: small ? 74 : 44, s: 1, r: 0, o: sub(tK, 0.3, 0.45) };
    put(el.cookie, cookieSt);
    S?.set("Cookie", { ...cookieSt, rx: 0.95 + hop * 1.4, ry: lerp(-2.4, 0, easeOut(tK)) + (mouseX - 0.5) * 0.7 });
    if (p < T.cookie[0] + 0.02) setOpen(false);

    // ingredient particles
    if (!reduceMotion && p !== lastP && !S) {      // the 3D kitchen draws its own flour and sugar
      const moving = Math.abs(target - p) > 0.0005;
      const [rx, ry] = px(0, by - 7);
      if (moving && pour > 0.25 && fOut < 0.3) spawn("flour", rx + 4 * U, ry, 2);
      if (moving && tip > 0.6 && sOut < 0.4) { const [sx, sy] = px(12 - 11, by - 22); spawn("sugar", sx, sy, 3); }
      if (crackT > 0 && crackT < 0.3 && moving) spawn("flour", rx + 3 * U, ry, 1);
    }

    // cards + rail
    let on = "";
    for (const [n, a, b] of STEPS) if (p >= a && p < b) on = n;
    const open = el.cookie.classList.contains("is-open");
    cards.forEach((c) => c.classList.toggle("is-on", c.dataset.step === on && !(on === "cookie" && open)));
    const idx = STEPS.findIndex(([n]) => n === on);
    railLinks.forEach((a) => {
      const i = STEPS.findIndex(([n]) => n === a.dataset.goto);
      a.classList.toggle("is-on", i === idx);
      a.classList.toggle("is-done", idx > 0 && i < idx);
    });
    pctEl.textContent = Math.round(p * 100);
    const [bg, ac] = tintAt(p);
    stage.style.setProperty("--room", `rgb(${bg.join(",")})`);
    stage.style.setProperty("--accent", `rgb(${ac.join(",")})`);
  }

  function frame() {
    p = reduceMotion ? target : p + (target - p) * 0.14;
    if (Math.abs(target - p) < 0.0002) p = target;
    const r = section.getBoundingClientRect();
    const onScreen = r.bottom > 0 && r.top < window.innerHeight;
    if (p !== lastP || (S && onScreen)) layout();
    drawParts(px(0, BY() - 6)[1]);
    if (S && onScreen) S.render();          // no WebGL work once the recipe is scrolled past
    lastP = p;
    requestAnimationFrame(frame);
  }
  layout();
  requestAnimationFrame(frame);

  // upgrade to real 3D once the models are in
  const canWebGL = (() => { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } })();
  if (gl && canWebGL) {
    import("./three-stage.js")
      .then((m) => m.createStage(gl))
      .then((stage3d) => {
        S = stage3d;
        S.resize(W, H, U, yOff);
        sizeCookie();
        stage.classList.add("is-3d");
        lastP = -1;
      })
      .catch((err) => console.warn("3D stage unavailable, keeping the renders:", err));
  }
}
