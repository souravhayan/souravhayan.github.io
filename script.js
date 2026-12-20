/* Sourav Halder — portfolio interactions
   GSAP + ScrollTrigger + SplitText + Lenis (vendored in /vendor) */
(() => {
  // Register a failsafe before touching optional libraries or initializing
  // animations. If any later startup code throws, reveal the page anyway.
  const forcePortfolioReveal = reason => {
    console.error("[Portfolio] Revealing page without animations:", reason || "startup failed");
    document.body.classList.remove("loading");

    const loaderElement = document.getElementById("loader");
    if (loaderElement) loaderElement.style.display = "none";

    if (window.__portfolioLenis && typeof window.__portfolioLenis.start === "function") {
      window.__portfolioLenis.start();
    }

    if (window.gsap) {
      try { window.gsap.killTweensOf("*"); } catch (_) {}
    }

    const revealSelectors = [
      "#nav", "#heroPhoto", "[data-hero]",
      ".hero-word", ".hero-word *",
      "[data-anim]", "[data-anim] *",
      ".foot-name", ".foot-name *"
    ].join(",");

    document.querySelectorAll(revealSelectors).forEach(element => {
      ["opacity", "visibility", "transform", "clip-path", "filter"].forEach(property => {
        element.style.removeProperty(property);
      });
    });

    const heroWords = document.querySelectorAll(".hero-word .hw");
    if (heroWords[0]) {
      heroWords[0].style.opacity = "1";
      heroWords[0].style.visibility = "visible";
    }
    if (heroWords[1]) heroWords[1].style.opacity = "0";

    document.querySelectorAll("[data-count]").forEach(element => {
      const value = Number(element.dataset.count);
      if (!Number.isFinite(value)) return;
      const decimals = Number(element.dataset.dec) || 0;
      let display = value.toFixed(decimals);
      if (element.dataset.sep) {
        display = value.toLocaleString("en-US", {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals
        });
      }
      element.textContent = display + (element.dataset.suffix || "");
    });
  };

  // Inspect the real page state, not only body.loading: intro() removes
  // that class before all reveal tweens have necessarily completed.
  const portfolioNeedsReveal = () => {
    if (document.body.classList.contains("loading")) return true;
    const criticalElements = ["#nav", ".hero-left", ".hero-right", ".hero-photo"];
    return criticalElements.some(selector => {
      const element = document.querySelector(selector);
      if (!element) return false;
      const style = getComputedStyle(element);
      return style.display === "none" || style.visibility === "hidden" || Number(style.opacity) < .15;
    });
  };

  // Catch a stalled or partially completed intro, even after the loader
  // has auto-hidden and the loading class has already been removed.
  const earlyStartupFailsafe = setTimeout(() => {
    if (portfolioNeedsReveal()) forcePortfolioReveal("initial content remained hidden");
  }, 9000);

  window.addEventListener("error", event => {
    if (portfolioNeedsReveal()) {
      forcePortfolioReveal(event.message || "uncaught startup error");
    }
  });
  window.addEventListener("unhandledrejection", event => {
    if (portfolioNeedsReveal()) {
      forcePortfolioReveal(event.reason || "unhandled startup rejection");
    }
  });

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover:hover) and (pointer:fine)").matches;
  const hasGSAP = !!(window.gsap && window.ScrollTrigger);

  $("#yr").textContent = new Date().getFullYear();

  /* ---------- Shared UI (works without GSAP) ---------- */
  const nav = $("#nav"), links = $("#navLinks"), burger = $("#burger");
  let lenis = null;
  const closeMenu = () => { burger.classList.remove("open"); links.classList.remove("open"); lenis && lenis.start(); };
  burger.addEventListener("click", () => {
    const open = !links.classList.contains("open");
    burger.classList.toggle("open", open); links.classList.toggle("open", open);
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    lenis && (open ? lenis.stop() : lenis.start());
  });

  // Copy email
  const toast = $("#toast");
  $("#copyMail").addEventListener("click", async e => {
    const email = e.currentTarget.dataset.email;
    try { await navigator.clipboard.writeText(email); toast.textContent = "Email copied"; }
    catch { toast.textContent = email; }
    toast.classList.add("show"); clearTimeout(toast._t);
    toast._t = setTimeout(() => toast.classList.remove("show"), 2200);
  });

  // Spotlight follows pointer
  const spot = $("#spot");
  let mx = innerWidth / 2, my = innerHeight / 2;
  addEventListener("pointermove", e => {
    mx = e.clientX; my = e.clientY;
    spot.style.setProperty("--x", mx + "px"); spot.style.setProperty("--y", my + "px");
  }, { passive: true });

  /* ---------- Ambient particle network ---------- */
  (() => {
    const cv = $("#bg"), ctx = cv.getContext("2d");
    let W, H, pts = [];
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const resize = () => {
      W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr;
      cv.style.width = innerWidth + "px"; cv.style.height = innerHeight + "px";
      const n = Math.round(Math.min(80, (innerWidth * innerHeight) / 20000));
      pts = Array.from({ length: n }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        vx: (Math.random() - .5) * .22 * dpr, vy: (Math.random() - .5) * .22 * dpr,
        r: (Math.random() * 1.1 + .4) * dpr
      }));
    };
    resize(); addEventListener("resize", resize);
    const link = 130 * dpr;
    let visible = true;
    document.addEventListener("visibilitychange", () => (visible = !document.hidden));
    const BUCKETS = 4;
    (function draw() {
      requestAnimationFrame(draw);
      if (!visible) return;
      ctx.clearRect(0, 0, W, H);
      const px = mx * dpr, py = my * dpr;
      const linkSq = link * link;
      // One path per alpha bucket: 4 stroke() calls per frame instead of one per line.
      const paths = Array.from({ length: BUCKETS }, () => new Path2D());
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        if (!reduce) { a.x += a.vx; a.y += a.vy; }
        if (a.x < 0 || a.x > W) a.vx *= -1;
        if (a.y < 0 || a.y > H) a.vy *= -1;
        const dm = Math.hypot(a.x - px, a.y - py);
        if (dm < 160 * dpr) { a.x += (a.x - px) * .006; a.y += (a.y - py) * .006; }
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 6.283);
        ctx.fillStyle = dm < 220 * dpr ? "rgba(243,217,164,.85)" : "rgba(242,239,233,.3)"; ctx.fill();
        for (let j = i + 1; j < pts.length; j++) {
          const b = pts[j], dx = a.x - b.x, dy = a.y - b.y, dsq = dx * dx + dy * dy;
          if (dsq < linkSq) {
            const t = 1 - Math.sqrt(dsq) / link;
            const path = paths[Math.min(BUCKETS - 1, (t * BUCKETS) | 0)];
            path.moveTo(a.x, a.y); path.lineTo(b.x, b.y);
          }
        }
      }
      ctx.lineWidth = dpr * .6;
      for (let k = 0; k < BUCKETS; k++) {
        ctx.strokeStyle = `rgba(217,178,111,${((k + .5) / BUCKETS) * .16})`;
        ctx.stroke(paths[k]);
      }
    })();
  })();

  /* ---------- No GSAP / reduced motion fallback ---------- */
  if (!hasGSAP || reduce) {
    $("#loader").style.display = "none";
    document.body.classList.remove("loading");
    $$("a", links).forEach(a => a.addEventListener("click", closeMenu));
    addEventListener("scroll", () => nav.classList.toggle("scrolled", scrollY > 30), { passive: true });
    return;
  }

  /* =========================================================
     GSAP
     ========================================================= */
  gsap.registerPlugin(ScrollTrigger, ...(window.SplitText ? [SplitText] : []));
  gsap.defaults({ ease: "expo.out" });
  document.body.classList.add("loading");

  // Smooth scroll
  if (window.Lenis) {
    lenis = new Lenis({ lerp: .085, wheelMultiplier: 1, smoothWheel: true });
    window.__portfolioLenis = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }
  let wipeBusy = false;
  const scrollToTarget = hash => {
    const el = hash === "#top" ? 0 : $(hash);
    if (el === null) return;
    const wipe = $("#wipe");
    const dist = el === 0 ? scrollY : Math.abs(el.getBoundingClientRect().top);
    // Long jumps get a gold curtain wipe; short ones keep the smooth glide.
    if (lenis && wipe && window.gsap && !reduce && dist > innerHeight * 1.6) {
      if (wipeBusy) return;
      wipeBusy = true;
      const off = hash === "#top" ? 0 : -70;
      gsap.set(wipe, { visibility: "visible", yPercent: 0 });
      gsap.timeline({ onComplete: () => { gsap.set(wipe, { visibility: "hidden" }); wipeBusy = false; } })
        .fromTo(wipe, { yPercent: 101 }, { yPercent: 0, duration: .45, ease: "power3.inOut" })
        .add(() => { lenis.scrollTo(el, { offset: off, immediate: true, force: true }); })
        .to(wipe, { yPercent: -101, duration: .6, ease: "power3.inOut" }, "+=.08");
      return;
    }
    lenis ? lenis.scrollTo(el, { offset: hash === "#top" ? 0 : -70, duration: 1.6, easing: t => 1 - Math.pow(1 - t, 4) })
          : (el === 0 ? scrollTo({ top: 0, behavior: "smooth" }) : el.scrollIntoView({ behavior: "smooth" }));
  };
  $$('a[href^="#"]').forEach(a => a.addEventListener("click", e => {
    const h = a.getAttribute("href"); if (h.length < 2) return;
    e.preventDefault(); closeMenu(); scrollToTarget(h);
  }));

  /* ---------- Hero word: split into masked chars ---------- */
  const words = $$(".hw");
  words.forEach(w => {
    const text = w.dataset.word; w.textContent = "";
    [...text].forEach(ch => {
      const m = document.createElement("span"); m.className = "hw-mask";
      const c = document.createElement("span"); c.className = "char";
      c.textContent = ch === " " ? " " : ch;
      m.appendChild(c); w.appendChild(m);
    });
  });
  const wordChars = words.map(w => $$(".char", w));
  const heroWord = $("#heroWord"), photo = $("#heroPhoto"), photoImg = $("#heroPhoto img");
  gsap.set(heroWord, { y: 0, yPercent: -50 });
  gsap.set(photo, { x: 0, xPercent: -50 });
  gsap.set(".scroll-hint", { x: 0, xPercent: -50 });

  /* ---------- Initial states (only once GSAP is confirmed) ---------- */
  gsap.set(wordChars[0], { yPercent: 115 });
  gsap.set(words[1], { opacity: 1 });
  gsap.set(wordChars[1], { yPercent: 115 });
  gsap.set(photo, { y: 140, opacity: 0, scale: 1.06, filter: "blur(14px)" });
  gsap.set("[data-hero]", { y: 36, opacity: 0 });
  gsap.set(nav, { y: -40, opacity: 0 });

  /* ---------- Counters ---------- */
  const fmt = (v, el) => {
    const dec = +el.dataset.dec || 0, sep = el.dataset.sep, suf = el.dataset.suffix || "";
    let s = v.toFixed(dec);
    if (sep) s = Number(s).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
    return s + suf;
  };
  const counters = $$("[data-count]");
  counters.forEach(el => (el.textContent = fmt(0, el)));
  const runCount = el => {
    const o = { v: 0 }, end = parseFloat(el.dataset.count);
    gsap.to(o, { v: end, duration: 2.2, ease: "power3.out", onUpdate: () => (el.textContent = fmt(o.v, el)) });
  };

  /* ---------- Preloader ---------- */
  const loader = $("#loader"), num = $("#loadNum"), bar = $("#loadBar");
  // A startup guard prevents a failed optional animation from keeping
  // the portfolio hidden behind the preloader.
  const emergencyReveal = reason => forcePortfolioReveal(reason);
  const imgReady = new Promise(resolve => {
    const image = new Image();
    let settled = false;
    let imageTimeout;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(imageTimeout);
      resolve();
    };
    imageTimeout = setTimeout(finish, 4500);
    image.onload = image.onerror = finish;
    image.src = "assets/sourav.webp";
  });
  const fontsReady = Promise.race([
    document.fonts ? document.fonts.ready : Promise.resolve(),
    new Promise(resolve => setTimeout(resolve, 2500))
  ]);
  const prog = { v: 0 };
  gsap.from(".loader-name, .loader-foot", { y: 30, opacity: 0, duration: 1, stagger: .1 });
  const loadTween = gsap.to(prog, {
    v: 86, duration: 1.4, ease: "power2.inOut",
    onUpdate: () => {
      if (num) num.textContent = Math.round(prog.v);
      if (bar) bar.style.width = prog.v + "%";
    }
  });
  const loadTweenReady = new Promise(resolve => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    loadTween.eventCallback("onComplete", finish);
    setTimeout(finish, 2500);
  });

  Promise.all([imgReady, fontsReady, loadTweenReady]).then(() => {
    gsap.to(prog, {
      v: 100, duration: .5, ease: "power2.out",
      onUpdate: () => {
        if (num) num.textContent = Math.round(prog.v);
        if (bar) bar.style.width = prog.v + "%";
      },
      onComplete: () => {
        // Scroll effects are progressive enhancement; a failure must not
        // prevent intro() from revealing the actual page content.
        try {
          setupScroll();
        } catch (error) {
          console.error("[Portfolio] Scroll setup failed; continuing without it:", error);
        }
        try {
          intro();
        } catch (error) {
          console.error("[Portfolio] Intro animation failed:", error);
          emergencyReveal("intro animation failed");
        }
      }
    });
  }).catch(error => {
    console.error("[Portfolio] Startup sequence failed:", error);
    emergencyReveal("startup sequence failed");
  });

  function intro() {
    const tl = gsap.timeline();
    tl.to(".loader-name, .loader-foot, .loader-bar", { y: -30, opacity: 0, duration: .6, ease: "power3.in", stagger: .05 })
      .to(loader, { clipPath: "inset(0 0 100% 0)", duration: 1.2, ease: "expo.inOut" }, "-=.15")
      .set(loader, { display: "none" })
      .add(() => { document.body.classList.remove("loading"); lenis && lenis.start(); }, "-=.5")
      .to(wordChars[0], { yPercent: 0, duration: 1.6, stagger: .045 }, "-=.75")
      .to(photo, { y: 0, opacity: 1, scale: 1, filter: "blur(0px)", duration: 2, ease: "expo.out" }, "<+.15")
      .to(nav, { y: 0, opacity: 1, duration: 1.2 }, "<+.4")
      .to("[data-hero]", { y: 0, opacity: 1, duration: 1.2, stagger: .12 }, "<+.1")
      .add(() => { $$(".hero [data-count]").forEach(runCount); startScan(); cycleWords(); }, "<");
  }

  /* ---------- Scanline (QA "scan") ---------- */
  function startScan() {
    if (innerWidth <= 860) return;
    gsap.timeline({ repeat: -1, repeatDelay: 3.5, delay: 1 })
      .fromTo(".scanline", { top: "26%", opacity: 0 }, { opacity: .9, duration: .3, ease: "none" })
      .to(".scanline", { top: "66%", duration: 2.2, ease: "power2.inOut" }, "<")
      .to(".scanline", { opacity: 0, duration: .4, ease: "none" }, "-=.35");
  }

  /* ---------- Hero word cycle: QA ENGINEER <-> RESEARCHER ---------- */
  function cycleWords() {
    let i = 0;
    const swap = () => {
      const out = wordChars[i], next = (i + 1) % words.length, inn = wordChars[next];
      gsap.timeline()
        .to(out, { yPercent: -115, duration: .9, ease: "expo.in", stagger: .03 })
        .fromTo(inn, { yPercent: 115 }, { yPercent: 0, duration: 1.4, ease: "expo.out", stagger: .04 }, "-=.35");
      i = next;
      gsap.delayedCall(4.6, swap);
    };
    gsap.delayedCall(3.8, swap);
  }

  /* ---------- Scroll-driven animation ---------- */
  function setupScroll() {
    // hero parallax out
    gsap.to(heroWord, { y: () => innerHeight * .28, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
    gsap.to(photoImg, { yPercent: 8, scale: .94, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
    gsap.to(".hero-grid-lines", { opacity: 0, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "60% top", scrub: true } });

    // progress bar
    gsap.to("#progress", { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: .3 } });

    // nav state: solid after scroll, hide on scroll down
    ScrollTrigger.create({
      start: 0, end: "max",
      onUpdate: self => {
        const y = self.scroll();
        nav.classList.toggle("scrolled", y > 30);
        if (!links.classList.contains("open")) nav.classList.toggle("hide", self.direction === 1 && y > innerHeight * .9);
      }
    });

    // active nav link
    $$("main section[id]").forEach(sec => {
      const a = $(`.nav-links a[href="#${sec.id}"]`); if (!a) return;
      ScrollTrigger.create({ trigger: sec, start: "top 50%", end: "bottom 50%", onToggle: s => a.classList.toggle("active", s.isActive) });
    });

    // split headings
    if (window.SplitText) {
      $$('[data-anim="words"]').forEach(el => {
        SplitText.create(el, {
          type: "lines,words", mask: "lines", linesClass: "line", wordsClass: "w", autoSplit: true,
          onSplit: self => gsap.from(self.words, {
            yPercent: 115, rotate: 4, duration: 1.4, stagger: .06,
            scrollTrigger: { trigger: el, start: "top 85%", once: true }
          })
        });
      });
      $$('[data-anim="lines"]').forEach(el => {
        SplitText.create(el, {
          type: "lines", mask: "lines", autoSplit: true,
          onSplit: self => gsap.from(self.lines, {
            yPercent: 105, duration: 1.4, stagger: .1,
            scrollTrigger: { trigger: el, start: "top 85%", once: true }
          })
        });
      });
      // footer name: chars rise as you reach the end
      const fn = SplitText.create(".foot-name", { type: "chars", mask: "chars" });
      gsap.from(fn.chars, { yPercent: 100, ease: "power2.out", stagger: .04, scrollTrigger: { trigger: ".footer", start: "top 95%", end: "bottom bottom", scrub: 1 } });

      // footer name: letters light up gold near the cursor
      if (fine) {
        const foot = $(".footer"); let raf = 0, cx = 0;
        const paint = () => {
          raf = 0;
          fn.chars.forEach(c => {
            const r = c.getBoundingClientRect();
            const k = Math.max(0, 1 - Math.abs(r.left + r.width / 2 - cx) / 190);
            c.style.color = k ? `rgba(217,178,111,${(k * .4).toFixed(3)})` : "";
            c.style.webkitTextStrokeColor = k ? `rgba(243,217,164,${(.35 + k * .65).toFixed(3)})` : "";
          });
        };
        foot.addEventListener("pointermove", e => { if (e.pointerType && e.pointerType !== "mouse") return; cx = e.clientX; if (!raf) raf = requestAnimationFrame(paint); }, { passive: true });
        foot.addEventListener("pointerleave", () => { cx = -9999; paint(); });
      }

      // about copy: words brighten one by one as you scroll through the paragraph
      $$(".about-copy p").forEach(p => {
        const sp = SplitText.create(p, { type: "words", aria: "none" });
        gsap.fromTo(sp.words, { opacity: .22 }, { opacity: 1, ease: "none", stagger: .12,
          scrollTrigger: { trigger: p, start: "top 82%", end: "bottom 58%", scrub: true } });
      });
    }

    // skill chips ripple in
    gsap.from(".skill-card .chips span", { opacity: 0, y: 12, duration: .6, ease: "power2.out", stagger: .02,
      clearProps: "opacity,transform", scrollTrigger: { trigger: ".skills-grid", start: "top 80%", once: true } });

    // fades
    $$('[data-anim="fade"]').forEach(el => gsap.from(el, { y: 40, opacity: 0, duration: 1.3, scrollTrigger: { trigger: el, start: "top 88%", once: true } }));
    // Staggered groups reveal in place. Vertical translation made cards
    // appear at different heights while the reveal animation was running.
    $$('[data-anim="stagger"]').forEach(g => gsap.from(g.children, {
      opacity: 0,
      duration: .85,
      stagger: .07,
      scrollTrigger: { trigger: g, start: "top 86%", once: true }
    }));
    // cards reveal with clip
    $$('[data-anim="card"]').forEach(el => gsap.fromTo(el,
      { y: 80, opacity: 0, clipPath: "inset(12% 0% 0% 0% round 28px)" },
      { y: 0, opacity: 1, clipPath: "inset(0% 0% 0% 0% round 28px)", duration: 1.5, clearProps: "clipPath",
        scrollTrigger: { trigger: el, start: "top 88%", once: true } }));
    // Project rows reveal in place so their content never shifts layout.
    $$('[data-anim="row"]').forEach(el => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top 85%", once: true } });
      tl.from(el.querySelector(".proj-index"), { opacity: 0, duration: .7 })
        .from(el.querySelectorAll(".proj-main > *"), { opacity: 0, duration: .8, stagger: .07 }, "<+.05")
        .from(el.querySelectorAll(".proj-links > *"), { opacity: 0, duration: .7, stagger: .08 }, "<+.1");
    });

    // counters outside hero
    counters.filter(el => !el.closest(".hero")).forEach(el =>
      ScrollTrigger.create({ trigger: el, start: "top 90%", once: true, onEnter: () => runCount(el) }));

    // timeline line draw
    gsap.to("#tlFill", { scaleY: 1, ease: "none", scrollTrigger: { trigger: ".timeline", start: "top 70%", end: "bottom 55%", scrub: true } });
    $$(".tl-dot").forEach(d => gsap.from(d, { scale: 0, duration: .8, ease: "back.out(3)", scrollTrigger: { trigger: d, start: "top 75%", once: true } }));

    // publication year parallax
    gsap.fromTo(".pub-year", { y: 30 }, { y: -30, ease: "none", scrollTrigger: { trigger: ".pub", start: "top bottom", end: "bottom top", scrub: true } });

    // marquee with scroll velocity
    const track = $("#marquee");
    const mq = gsap.to(track, { xPercent: -50, duration: 38, ease: "none", repeat: -1 });
    const skewTo = gsap.quickTo(".marquee span", "skewX", { duration: .6, ease: "power3.out" });
    ScrollTrigger.create({
      start: 0, end: "max",
      onUpdate: self => {
        const v = self.getVelocity();
        gsap.to(mq, { timeScale: (self.direction === 1 ? 1 : -1) * (1 + Math.min(Math.abs(v) / 400, 5)), duration: .3, overwrite: true,
          onComplete: () => gsap.to(mq, { timeScale: self.direction === 1 ? 1 : -1, duration: 1.2 }) });
        skewTo(gsap.utils.clamp(-12, 12, v / -180));
      }
    });
    ScrollTrigger.addEventListener("scrollEnd", () => skewTo(0));

    ScrollTrigger.refresh();
  }

  /* ---------- Premium pointer interaction ---------- */
  if (fine) {
    const cursor = $("#cursor");
    const dot = $("#cursorDot");

    if (cursor && dot) {
      document.body.classList.add("custom-cursor-active");

      // The small dot is locked to the pointer; the thin ring follows with
      // only a short, deliberate easing so it feels polished, not delayed.
      const ringX = gsap.quickTo(cursor, "x", { duration: .14, ease: "power2.out" });
      const ringY = gsap.quickTo(cursor, "y", { duration: .14, ease: "power2.out" });
      const dotX = gsap.quickSetter(dot, "x", "px");
      const dotY = gsap.quickSetter(dot, "y", "px");

      addEventListener("pointermove", event => {
        if (event.pointerType && event.pointerType !== "mouse") return;
        const x = event.clientX;
        const y = event.clientY;
        dotX(x);
        dotY(y);
        ringX(x);
        ringY(y);
        cursor.classList.add("is-visible");
        dot.classList.add("is-visible");
      }, { passive: true });

      // A restrained expansion replaces the old magnifying lens.
      $$("a, button, [role='button']").forEach(element => {
        element.addEventListener("pointerenter", () => cursor.classList.add("is-hovering"));
        element.addEventListener("pointerleave", () => cursor.classList.remove("is-hovering"));
      });

      addEventListener("pointerdown", () => cursor.classList.add("is-pressed"));
      addEventListener("pointerup", () => cursor.classList.remove("is-pressed"));
      addEventListener("blur", () => {
        cursor.classList.remove("is-visible", "is-hovering", "is-pressed");
        dot.classList.remove("is-visible");
      });
      document.addEventListener("mouseleave", () => {
        cursor.classList.remove("is-visible", "is-hovering", "is-pressed");
        dot.classList.remove("is-visible");
      });
      document.addEventListener("mouseenter", () => {
        cursor.classList.remove("is-visible");
        dot.classList.remove("is-visible");
      });
    }

    // Hero parallax remains independent from the cursor effect.
    const wx = gsap.quickTo(heroWord, "x", { duration: 1.4, ease: "power3.out" });
    const px = gsap.quickTo(photoImg, "x", { duration: 1.6, ease: "power3.out" });
    addEventListener("pointermove", event => {
      if (event.pointerType && event.pointerType !== "mouse") return;
      const t = event.clientX / innerWidth - .5;
      wx(-t * 46);
      px(t * 18);
    }, { passive: true });

    // Interactive controls stay physically still to preserve accurate hit areas.
    $$(".magnetic").forEach(element => {
      if (element.matches("a, button") || element.closest("a, button")) return;
      const xTo = gsap.quickTo(element, "x", { duration: .6, ease: "power3.out" });
      const yTo = gsap.quickTo(element, "y", { duration: .6, ease: "power3.out" });
      element.addEventListener("mousemove", event => {
        const rect = element.getBoundingClientRect();
        xTo((event.clientX - rect.left - rect.width / 2) * .08);
        yTo((event.clientY - rect.top - rect.height / 2) * .08);
      });
      element.addEventListener("mouseleave", () => {
        gsap.to(element, { x: 0, y: 0, duration: .45, ease: "power3.out" });
      });
    });

    // Tilt cards retain their subtle light-follow effect.
    $$(".tilt").forEach(element => {
      gsap.set(element, { transformPerspective: 1000 });
      const rx = gsap.quickTo(element, "rotationX", { duration: .7, ease: "power3.out" });
      const ry = gsap.quickTo(element, "rotationY", { duration: .7, ease: "power3.out" });
      element.addEventListener("mousemove", event => {
        const rect = element.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;
        element.style.setProperty("--mx", x * 100 + "%");
        element.style.setProperty("--my", y * 100 + "%");
        rx((.5 - y) * 6);
        ry((x - .5) * 8);
      });
      element.addEventListener("mouseleave", () => { rx(0); ry(0); });
    });
  }})();

/* ---------- Extra effects: card cursor-glow + animated section lines ---------- */
(() => {
  const fine = matchMedia("(hover:hover) and (pointer:fine)").matches;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Gold light that follows the cursor inside cards (one delegated listener, rAF-throttled)
  if (fine && !reduce) {
    let ticking = false, ev = null;
    document.addEventListener("pointermove", e => {
      ev = e;
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const el = ev.target.closest && ev.target.closest(".glow");
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", ev.clientX - r.left + "px");
        el.style.setProperty("--my", ev.clientY - r.top + "px");
      });
    }, { passive: true });
  }

  // Floating back-to-top button
  const fab = document.getElementById("toTop");
  if (fab) {
    const upd = () => fab.classList.toggle("show", scrollY > 900 && scrollY + innerHeight < document.documentElement.scrollHeight - 180);
    addEventListener("scroll", upd, { passive: true }); upd();
    fab.addEventListener("click", () => {
      const l = window.__portfolioLenis;
      l ? l.scrollTo(0, { duration: 1.6, easing: t => 1 - Math.pow(1 - t, 4) }) : scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    });
  }

  // Section header lines draw themselves when they scroll into view
  if (!reduce && "IntersectionObserver" in window) {
    const heads = document.querySelectorAll(".sec-head");
    document.documentElement.classList.add("line-anim");
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: .6 });
    heads.forEach(h => io.observe(h));
    // Failsafe: never leave a line hidden
    setTimeout(() => heads.forEach(h => h.classList.add("in")), 8000);
  }
})();
