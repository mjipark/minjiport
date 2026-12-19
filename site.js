// Minji Park — "Soft Horizon" site script
// 1) Seoul clock  2) project card stack  3) scroll reveals
// 4) Three.js sky: floating voxel islands (LUMA REEF nod)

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
  const hero = document.querySelector(".hero, .recipe, .drop");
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

// ---------- 5. magnetic hover ----------
// Any [data-magnetic] element is pulled toward the cursor while it is nearby
// and springs back when the cursor leaves. The attribute value is the strength
// (0–1, default 0.3); the reach is the element size plus a margin.
(function magnetic(){
  if (reduceMotion || window.matchMedia("(hover: none)").matches) return;
  const els = Array.from(document.querySelectorAll("[data-magnetic]")).map((el) => ({
    el, k: parseFloat(el.dataset.magnetic) || 0.3, x: 0, y: 0, tx: 0, ty: 0,
  }));
  if (!els.length) return;
  let mx = -1e4, my = -1e4;
  window.addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
  document.addEventListener("pointerleave", () => { mx = my = -1e4; });

  (function tick(){
    els.forEach((m) => {
      const r = m.el.getBoundingClientRect();
      // undo our own offset so the hit area stays where the element really is
      const cx = r.left + r.width / 2 - m.x, cy = r.top + r.height / 2 - m.y;
      const dx = mx - cx, dy = my - cy;
      const reach = Math.max(r.width, r.height) / 2 + (m.k > 0.4 ? 90 : 36);
      const inside = Math.hypot(dx, dy) < reach;
      m.tx = inside ? dx * m.k : 0;
      m.ty = inside ? dy * m.k : 0;
      m.x += (m.tx - m.x) * 0.16;
      m.y += (m.ty - m.y) * 0.16;
      m.el.style.transform = (Math.abs(m.x) + Math.abs(m.y) < 0.05) ? "" : `translate(${m.x.toFixed(2)}px, ${m.y.toFixed(2)}px)`;
    });
    requestAnimationFrame(tick);
  })();
})();
