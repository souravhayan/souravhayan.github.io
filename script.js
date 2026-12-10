(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover:hover) and (pointer:fine)").matches;
  const lerp = (a, b, t) => a + (b - a) * t;

  $("#yr").textContent = new Date().getFullYear();

  /* ---------- Preloader ---------- */
  document.body.classList.add("loading");
  const loader = $("#loader"), num = $("#loadNum"), bar = $("#loadBar");
  let p = 0;
  const start = performance.now();
  const img = new Image(); img.src = "assets/sourav.webp";
  let imgReady = false; img.onload = img.onerror = () => (imgReady = true);
  (function tick(now) {
    const t = Math.min(1, (now - start) / 1400);
    const target = Math.min(1 - Math.pow(1 - t, 3), imgReady ? 1 : 0.92) * 100;
    p = Math.max(p, target);
    const v = Math.round(p);
    num.textContent = v; bar.style.width = v + "%";
    if (v >= 100) {
      loader.classList.add("done");
      document.body.classList.remove("loading");
      setTimeout(() => document.body.classList.add("ready"), 250);
      return;
    }
    requestAnimationFrame(tick);
  })(start);

  /* ---------- Split headings into words ---------- */
  $$(".split").forEach(el => {
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
            const w = document.createElement("span"); w.className = "w";
            const i = document.createElement("span"); i.textContent = part;
            w.appendChild(i); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) {
          const w = document.createElement("span"); w.className = "w";
          const i = document.createElement("span");
          n.replaceWith(w); i.appendChild(n); w.appendChild(i);
        }
      });
    };
    walk(el);
    $$(".w > span", el).forEach((s, i) => (s.style.transitionDelay = i * 0.05 + "s"));
  });

  /* ---------- Counters ---------- */
  const count = el => {
    const end = parseFloat(el.dataset.count), dec = +el.dataset.dec || 0, suf = el.dataset.suffix || "";
    const dur = 1800, t0 = performance.now();
    (function step(now) {
      const t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 4);
      el.textContent = (end * e).toFixed(dec) + suf;
      if (t < 1) requestAnimationFrame(step);
    })(t0);
  };

  /* ---------- Reveal on scroll ---------- */
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target;
    el.classList.add("in");
    $$("[data-count]", el).forEach(count);
    if (el.matches("[data-count]")) count(el);
    io.unobserve(el);
  }), { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
  $$(".reveal, .split").forEach(el => io.observe(el));
  // stagger siblings
  $$(".stats, .skills-grid, .cred-grid").forEach(g => $$(".reveal", g).forEach((el, i) => (el.style.transitionDelay = i * 0.08 + "s")));
  // hero stats count after load
  const heroCounters = () => $$(".hero [data-count]").forEach(count);
  const readyObs = new MutationObserver(() => { if (document.body.classList.contains("ready")) { setTimeout(heroCounters, 900); readyObs.disconnect(); } });
  readyObs.observe(document.body, { attributes: true, attributeFilter: ["class"] });

  /* ---------- Nav ---------- */
  const nav = $("#nav"), links = $("#navLinks"), burger = $("#burger");
  burger.addEventListener("click", () => { burger.classList.toggle("open"); links.classList.toggle("open"); });
  $$("a", links).forEach(a => a.addEventListener("click", () => { burger.classList.remove("open"); links.classList.remove("open"); }));

  /* ---------- Scroll-driven effects ---------- */
  const progress = $("#progress"), hero = $(".hero"), tlFill = $("#tlFill"), timeline = $(".timeline");
  const onScroll = () => {
    const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
    nav.classList.toggle("scrolled", y > 30);
    progress.style.transform = `scaleX(${h > 0 ? y / h : 0})`;
    if (!reduce && y < innerHeight * 1.2) {
      hero.style.setProperty("--sy", y * 0.35 + "px");
      hero.style.setProperty("--psy", y * 0.12 + "px");
    }
    if (timeline) {
      const r = timeline.getBoundingClientRect();
      const t = Math.min(1, Math.max(0, (innerHeight * 0.7 - r.top) / r.height));
      tlFill.style.height = t * 100 + "%";
    }
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Cursor, spotlight, hero parallax ---------- */
  const cursor = $("#cursor"), dot = $("#cursorDot"), spot = $("#spot");
  let mx = innerWidth / 2, my = innerHeight / 2, cx = mx, cy = my, hx = 0, hy = 0;
  addEventListener("pointermove", e => {
    mx = e.clientX; my = e.clientY;
    spot.style.setProperty("--x", mx + "px"); spot.style.setProperty("--y", my + "px");
  }, { passive: true });

  if (fine && !reduce) {
    $$("a, button, .tilt").forEach(el => {
      el.addEventListener("mouseenter", () => cursor.classList.add("hover"));
      el.addEventListener("mouseleave", () => cursor.classList.remove("hover"));
    });
  }
  (function loop() {
    cx = lerp(cx, mx, 0.16); cy = lerp(cy, my, 0.16);
    cursor.style.transform = `translate(${cx}px,${cy}px) translate(-50%,-50%)`;
    dot.style.transform = `translate(${mx}px,${my}px) translate(-50%,-50%)`;
    if (fine && !reduce) {
      const tx = (mx / innerWidth - 0.5), ty = (my / innerHeight - 0.5);
      hx = lerp(hx, tx, 0.06); hy = lerp(hy, ty, 0.06);
      hero.style.setProperty("--px", -hx * 40 + "px");
      hero.style.setProperty("--ppx", hx * 18 + "px");
    }
    requestAnimationFrame(loop);
  })();

  /* ---------- Magnetic buttons ---------- */
  if (fine && !reduce) {
    $$(".magnetic").forEach(el => {
      el.addEventListener("mousemove", e => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
        el.style.transform = `translate(${x * 0.3}px,${y * 0.4}px)`;
      });
      el.addEventListener("mouseleave", () => { el.style.transform = ""; });
      el.style.transition = (getComputedStyle(el).transition || "") + ", transform .5s cubic-bezier(.16,1,.3,1)";
    });

    /* ---------- Tilt cards ---------- */
    $$(".tilt").forEach(el => {
      el.addEventListener("mousemove", e => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.style.setProperty("--mx", px * 100 + "%"); el.style.setProperty("--my", py * 100 + "%");
        el.style.transform = `perspective(900px) rotateX(${(0.5 - py) * 6}deg) rotateY(${(px - 0.5) * 8}deg)`;
      });
      el.addEventListener("mouseleave", () => { el.style.transform = ""; });
    });
  }

  /* ---------- Ambient particle network ---------- */
  const cv = $("#bg"), ctx = cv.getContext("2d");
  let W, H, pts = [], dpr = Math.min(devicePixelRatio || 1, 2);
  const resize = () => {
    W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr;
    cv.style.width = innerWidth + "px"; cv.style.height = innerHeight + "px";
    const n = Math.round(Math.min(90, (innerWidth * innerHeight) / 18000));
    pts = Array.from({ length: n }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.25 * dpr, vy: (Math.random() - 0.5) * 0.25 * dpr,
      r: (Math.random() * 1.2 + 0.4) * dpr
    }));
  };
  resize(); addEventListener("resize", resize);
  const link = 130 * dpr;
  (function draw() {
    ctx.clearRect(0, 0, W, H);
    const mxd = mx * dpr, myd = my * dpr;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      if (!reduce) { a.x += a.vx; a.y += a.vy; }
      if (a.x < 0 || a.x > W) a.vx *= -1;
      if (a.y < 0 || a.y > H) a.vy *= -1;
      const dm = Math.hypot(a.x - mxd, a.y - myd);
      if (dm < 160 * dpr) { a.x += (a.x - mxd) * 0.006; a.y += (a.y - myd) * 0.006; }
      ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 6.283);
      ctx.fillStyle = dm < 220 * dpr ? "rgba(243,217,164,.9)" : "rgba(242,239,233,.35)"; ctx.fill();
      for (let j = i + 1; j < pts.length; j++) {
        const b = pts[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < link) {
          ctx.strokeStyle = `rgba(217,178,111,${(1 - d / link) * 0.18})`;
          ctx.lineWidth = dpr * 0.6;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
    }
    requestAnimationFrame(draw);
  })();
})();
