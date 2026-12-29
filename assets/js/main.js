/* =========================================================
   Threadline Wholesale - main.js
   Load order: GSAP, ScrollTrigger, AOS, Lenis, then this file.
   ========================================================= */

(function () {
  'use strict';

  /* ---------- Environment checks ---------- */
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const desktopFx = window.matchMedia('(hover:hover) and (min-width:992px)').matches;
  const hasGSAP = typeof window.gsap !== 'undefined';
  const hasST = typeof window.ScrollTrigger !== 'undefined';
  const hasAOS = typeof window.AOS !== 'undefined';
  const hasLenis = typeof window.Lenis !== 'undefined';

  if (hasGSAP && hasST) gsap.registerPlugin(ScrollTrigger);

  /* ---------- Helpers ---------- */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const safeGet = (key) => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  const safeSet = (key, val) => { try { localStorage.setItem(key, val); } catch (e) { /* ignore */ } };

  /* Counts a number from one value to another. Without GSAP the new value is shown at once. */
  function tweenNumber(from, to, onUpdate) {
    if (!hasGSAP) { onUpdate(to); return; }
    const tw = { v: from };
    gsap.to(tw, { v: to, duration: 0.8, ease: 'power2.out', onUpdate: () => onUpdate(tw.v) });
  }

  /* ---------- Page loader ---------- */
  const loader = $('#pageLoader');
  let lenis = null;

  function hideLoader() {
    if (!loader) return;
    loader.classList.add('hide');
    setTimeout(() => loader.remove(), 700);
  }

  /* ---------- Premium loader: progress runs, then the curtain panels part ---------- */
  const LOAD_MS = 2600;

  function runLoader() {
    return new Promise((resolve) => {
      const bar = $('#plBar');
      const pct = $('#cutPercent');
      if (!loader || !bar || !pct || reduceMotion) { resolve(); return; }

      const t0 = performance.now();
      let lastPct = -1;

      const frame = (now) => {
        // Ease the counter so it does not feel mechanical
        const raw = Math.min((now - t0) / LOAD_MS, 1);
        const p = raw < 1 ? 1 - Math.pow(1 - raw, 2.2) : 1;
        bar.style.width = (p * 100).toFixed(2) + '%';

        const percent = Math.round(p * 100);
        if (percent !== lastPct) { lastPct = percent; pct.textContent = String(percent); }

        if (p < 1) {
          requestAnimationFrame(frame);
        } else {
          setTimeout(() => {
            loader.classList.add('split');
            setTimeout(resolve, 900);
          }, 250);
        }
      };

      requestAnimationFrame(frame);
    });
  }

  /* ---------- Smooth scroll (Lenis) ---------- */
  function initLenis() {
    if (!hasLenis || reduceMotion) return;

    lenis = new Lenis({
      duration: 1.15,
      prevent: node => node.closest('[data-lenis-prevent]')
    });

    if (hasST) lenis.on('scroll', ScrollTrigger.update);

    if (hasGSAP) {
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }

    // Stop smooth scrolling while the loader is visible
    lenis.stop();
  }

  /* ---------- AOS ---------- */
  function initAOS() {
    if (!hasAOS) return;
    AOS.init({
      duration: 900,
      once: true,
      offset: 60,
      easing: 'ease-out-cubic',
      disable: reduceMotion
    });
  }

  /* ---------- Header: .scrolled state + progress bar ---------- */
  const header = $('#siteHeader');
  function onScrollHeader() {
    if (!header) return;
    const y = window.scrollY || window.pageYOffset;
    header.classList.toggle('scrolled', y > 40);
  }

  function initProgressBar() {
    const bar = $('.progress-bar');
    if (!bar || !hasGSAP || !hasST || reduceMotion) return;
    gsap.to(bar, {
      scaleX: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: document.body,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.2
      }
    });
  }

  /* ---------- [data-reveal] via IntersectionObserver ---------- */
  function initReveal() {
    const items = $$('[data-reveal]');
    if (!items.length) return;

    if (reduceMotion || !('IntersectionObserver' in window)) {
      items.forEach(el => el.classList.add('is-revealed'));
      return;
    }

    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.2 });

    items.forEach(el => io.observe(el));
  }

  /* ---------- Scrubbed parallax (desktop only) ---------- */
  function initParallax() {
    if (!hasGSAP || !hasST || reduceMotion || !desktopFx) return;
    $$('[data-parallax]').forEach(el => {
      const speed = parseFloat(el.dataset.speed || '10');
      gsap.fromTo(el,
        { yPercent: -speed },
        {
          yPercent: speed,
          ease: 'none',
          scrollTrigger: {
            trigger: el,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true
          }
        }
      );
    });
  }

  /* ---------- Image zoom: scale 1.3 -> 1 (desktop only) ---------- */
  function initImageZoom() {
    if (!hasGSAP || !hasST || reduceMotion || !desktopFx) return;
    $$('[data-zoom]').forEach(img => {
      const trigger = img.closest('[data-zoom-wrap]') || img.parentElement;
      gsap.fromTo(img,
        { scale: 1.3 },
        {
          scale: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: trigger,
            start: 'top bottom',
            end: 'center center',
            scrub: true
          }
        }
      );
    });
  }

  /* ---------- Stacked cards: scale 0.92 + opacity 0.7 (desktop only) ---------- */
  /* ---------- Bulk collections: reveal each pack once it enters view ---------- */
  function initPacks() {
    const packs = $$('[data-pack]');
    if (!packs.length) return;
    if (reduceMotion || !('IntersectionObserver' in window)) {
      packs.forEach((p) => p.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.2, rootMargin: '0px 0px -8% 0px' });
    packs.forEach((p) => io.observe(p));
  }

  /* ---------- Three scroll experiences: pinned journey, horizontal gallery, kinetic words ---------- */
  function initExperiences() {
    const journey = $('#journey');
    const gallery = $('#fabricGallery');
    const kinetic = $('#kinetic');
    const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
    const reduced = reduceMotion;

    const steps = $$('.js-step');
    const fill = $('#journeyFill');
    const track = $('#fgTrack');
    const fgBar = $('#fgBar');
    const fgCur = $('#fgCur');
    const fgCards = $$('.fg-card');
    const kinLines = $$('.kin-line > span:first-child');
    const isDesktop = () => window.matchMedia('(min-width: 768px)').matches;

    const render = () => {
      const vh = window.innerHeight;

      if (journey) {
        const range = journey.offsetHeight - vh;
        const p = reduced ? 1 : clamp01(-journey.getBoundingClientRect().top / range);
        if (fill) fill.style.height = (p * 100).toFixed(1) + '%';
        steps.forEach((s, i) => s.classList.toggle('is-on', reduced || p >= i / steps.length));
      }

      if (gallery && track) {
        if (isDesktop()) {
          const range = gallery.offsetHeight - vh;
          const p = reduced ? 1 : clamp01(-gallery.getBoundingClientRect().top / range);
          const maxX = Math.max(0, track.scrollWidth - document.documentElement.clientWidth);
          track.style.transform = 'translate3d(' + (-p * maxX).toFixed(1) + 'px, 0, 0)';
          if (fgBar) fgBar.style.width = (p * 100).toFixed(1) + '%';
          if (fgCur) fgCur.textContent = String(Math.min(fgCards.length, Math.round(p * (fgCards.length - 1)) + 1)).padStart(2, '0');
        } else {
          track.style.transform = '';
        }
      }

      if (kinetic) {
        kinLines.forEach((span, i) => {
          const line = span.parentElement;
          const rect = line.getBoundingClientRect();
          const f = reduced ? 1 : clamp01((vh * 0.85 - rect.top) / (vh * 0.55) - i * 0.12);
          line.style.setProperty('--f', (f * 100).toFixed(1) + '%');
        });
      }
    };

    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { ticking = false; render(); });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    render();

    // Count-up figures in the kinetic band
    const counts = $$('[data-kin-count]');
    if (counts.length && 'IntersectionObserver' in window && !reduced) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          const end = Number(el.dataset.kinCount);
          const t0 = performance.now();
          const dur = 1600;
          const step = (now) => {
            const t = clamp01((now - t0) / dur);
            el.textContent = Math.round(end * (1 - Math.pow(1 - t, 3))).toLocaleString();
            if (t < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
          io.unobserve(el);
        });
      }, { threshold: 0.6 });
      counts.forEach((el) => io.observe(el));
    } else {
      counts.forEach((el) => { el.textContent = Number(el.dataset.kinCount).toLocaleString(); });
    }
  }

  function initStackedCards() {
    if (!hasGSAP || !hasST || reduceMotion || !desktopFx) return;
    $$('.stack-card').forEach(card => {
      gsap.fromTo(card,
        { scale: 1, opacity: 1 },
        {
          scale: 0.92,
          opacity: 0.7,
          ease: 'none',
          scrollTrigger: {
            trigger: card,
            start: 'top 75%',
            end: 'top 25%',
            scrub: true
          }
        }
      );
    });
  }

  /* ---------- Marquee with scroll-velocity speed ---------- */
  function initMarquee() {
    const track = $('#marqueeTrack');
    if (!track || !hasGSAP || reduceMotion) return;

    const tween = gsap.to(track, {
      xPercent: -50,
      ease: 'none',
      duration: 22,
      repeat: -1
    });

    let target = 1;
    let lastY = window.scrollY;
    let lastT = performance.now();

    window.addEventListener('scroll', () => {
      const now = performance.now();
      const dt = Math.max(now - lastT, 1);
      const v = (window.scrollY - lastY) / dt * 16.67; // normalised to ~60fps
      lastY = window.scrollY;
      lastT = now;
      target = 1 + Math.min(Math.abs(v), 25) * 0.35;
    }, { passive: true });

    gsap.ticker.add(() => {
      // Ease back toward base speed by 6% per tick
      target += (1 - target) * 0.06;
      tween.timeScale(target);
    });
  }

  /* ---------- Counters: fire once at 'top 90%' ---------- */
  function initCounters() {
    const counters = $$('[data-count]');
    if (!counters.length) return;

    const run = (el) => {
      const end = parseInt(el.dataset.count, 10) || 0;
      if (reduceMotion) { el.textContent = end.toLocaleString(); return; }
      const duration = 1600;
      const start = performance.now();
      const step = (now) => {
        const p = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(end * eased).toLocaleString();
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };

    if (hasST && hasGSAP) {
      counters.forEach(el => {
        ScrollTrigger.create({
          trigger: el,
          start: 'top 90%',
          once: true,
          onEnter: () => run(el)
        });
      });
    } else {
      const io = new IntersectionObserver((entries, obs) => {
        entries.forEach(e => {
          if (e.isIntersecting) { run(e.target); obs.unobserve(e.target); }
        });
      }, { threshold: 0.1 });
      counters.forEach(el => io.observe(el));
    }
  }

  /* ---------- Back to top (appears after hero) ---------- */
  function initBackToTop() {
    const btn = $('#backToTop');
    const hero = $('.hero');
    if (!btn) return;

    btn.addEventListener('click', () => {
      if (lenis) lenis.scrollTo(0, { duration: 1.2 });
      else window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });

    const update = () => {
      const threshold = hero ? hero.offsetHeight : 600;
      btn.classList.toggle('show', window.scrollY > threshold);
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
  }

  /* ---------- Mobile menu ---------- */
  function initMenu() {
    const toggle = $('#menuToggle');
    const nav = $('#mainNav');
    if (!toggle || !nav) return;

    // Pin the page behind the open menu: stop native and smooth scrolling; the header stays where it is
    let pageLocked = false;
    const lockPage = (on) => {
      if (on === pageLocked) return;
      pageLocked = on;
      document.documentElement.classList.toggle('menu-lock', on);
      if (lenis) { if (on) lenis.stop(); else lenis.start(); }
    };

    const setOpen = (open) => {
      nav.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      toggle.innerHTML = open ? '<i class="fa-solid fa-xmark"></i>' : '<i class="fa-solid fa-bars"></i>';
      lockPage(open && window.matchMedia('(max-width: 1024px)').matches);
    };

    toggle.addEventListener('click', () => setOpen(!nav.classList.contains('open')));
    $$('a', nav).forEach(a => a.addEventListener('click', () => setOpen(false)));

    // Catalog dropdown: a click opens it (tap on touch); an outside click or Escape closes it
    const setDrop = (drop, open) => {
      drop.classList.toggle('open', open);
      const btn = $('.nav-drop-btn', drop);
      if (btn) btn.setAttribute('aria-expanded', String(open));
    };
    $$('.nav-drop-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const drop = btn.closest('.nav-drop');
        setDrop(drop, !drop.classList.contains('open'));
      });
    });
    document.addEventListener('click', (e) => {
      $$('.nav-drop.open').forEach((drop) => { if (!drop.contains(e.target)) setDrop(drop, false); });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') $$('.nav-drop.open').forEach((drop) => setDrop(drop, false));
    });
  }

  /* ---------- Theme toggle (dark mode) ---------- */
  function initTheme() {
    const btn = $('#themeToggle');
    const root = document.documentElement;
    const saved = safeGet('threadline-theme');
    if (saved === 'dark' || saved === 'light') root.setAttribute('data-theme', saved);
    const sync = () => {
      const dark = root.getAttribute('data-theme') === 'dark';
      if (btn) btn.innerHTML = dark ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
    };
    sync();
    if (!btn) return;
    btn.addEventListener('click', () => {
      const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      safeSet('threadline-theme', next);
      sync();
    });
  }

  /* ---------- RTL toggle ---------- */
  function initDirection() {
    const btn = $('#dirToggle');
    const root = document.documentElement;
    const saved = safeGet('threadline-dir');
    if (saved === 'rtl' || saved === 'ltr') {
      root.setAttribute('dir', saved);
      root.setAttribute('lang', saved === 'rtl' ? 'ar' : 'en');
    }
    if (!btn) return;
    const label = $('span', btn);
    const sync = () => {
      const rtl = root.getAttribute('dir') === 'rtl';
      // Label shows the layout the button will switch to: RTL while LTR, LTR while RTL
      if (label) label.textContent = rtl ? 'LTR' : 'RTL';
      btn.setAttribute('aria-label', rtl ? 'Switch to left-to-right layout' : 'Switch to right-to-left layout');
      btn.setAttribute('aria-pressed', rtl ? 'true' : 'false');
    };
    sync();
    btn.addEventListener('click', () => {
      const next = root.getAttribute('dir') === 'rtl' ? 'ltr' : 'rtl';
      root.setAttribute('dir', next);
      root.setAttribute('lang', next === 'rtl' ? 'ar' : 'en');
      safeSet('threadline-dir', next);
      sync();
      if (hasAOS) AOS.refreshHard();
    });
  }

  /* ---------- Wishlist toggle ---------- */
  function initWishlist() {
    $$('.wish-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const active = btn.classList.toggle('active');
        const icon = $('i', btn);
        if (icon) icon.className = active ? 'fa-solid fa-heart' : 'fa-regular fa-heart';
      });
    });
  }

  /* ---------- Custom validation ---------- */
  const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
  const PHONE_RE = /^[+]?[0-9\s()-]{7,20}$/;

  function setFieldState(input, message) {
    const group = input.closest('.form-group') || input.parentElement;
    const errorEl = document.querySelector('[data-error-for="' + input.id + '"]');
    if (message) {
      group.classList.add('invalid');
      group.classList.remove('valid');
      if (errorEl) errorEl.textContent = message;
      input.setAttribute('aria-invalid', 'true');
    } else {
      group.classList.remove('invalid');
      group.classList.add('valid');
      if (errorEl) errorEl.textContent = '';
      input.setAttribute('aria-invalid', 'false');
    }
    return !message;
  }

  function validateField(input) {
    const val = input.value.trim();
    const id = input.id;

    if (id === 'fullName') return setFieldState(input, val.length < 2 ? 'Please enter your full name.' : '');
    if (id === 'company') return setFieldState(input, val.length < 2 ? 'Please enter your business name.' : '');
    if (id === 'email' || id === 'newsletterEmail') {
      if (!val) return setFieldState(input, 'Please enter your email address.');
      return setFieldState(input, EMAIL_RE.test(val) ? '' : 'Enter a valid email, for example name@company.com.');
    }
    if (id === 'phone') {
      if (!val) return setFieldState(input, '');
      return setFieldState(input, PHONE_RE.test(val) ? '' : 'Enter a valid phone number.');
    }
    if (id === 'category') return setFieldState(input, val ? '' : 'Please choose a product category.');
    if (id === 'quantity') {
      const n = parseInt(val, 10);
      if (!val) return setFieldState(input, 'Please enter an estimated quantity.');
      if (isNaN(n) || n < 12) return setFieldState(input, 'Minimum order is 12 pieces per style.');
      return setFieldState(input, '');
    }
    return true;
  }

  function initForms() {
    const enquiry = $('#enquiryForm');
    const newsletter = $('#newsletterForm');
    const status = $('#formStatus');

    if (enquiry) {
      const fields = $$('input, select, textarea', enquiry).filter(f => f.name !== 'message');

      fields.forEach(f => {
        f.addEventListener('blur', () => validateField(f));
        f.addEventListener('input', () => { if (f.closest('.form-group').classList.contains('invalid')) validateField(f); });
      });

      enquiry.addEventListener('submit', (e) => {
        e.preventDefault();
        const results = fields.map(f => validateField(f));
        const ok = results.every(Boolean);
        if (status) {
          status.className = 'form-status ' + (ok ? 'success' : 'error');
          status.textContent = ok
            ? 'Thank you. Our trade team will be in touch within one business day.'
            : 'Please correct the highlighted fields and try again.';
        }
        if (ok) enquiry.reset();
        const firstInvalid = enquiry.querySelector('.form-group.invalid input, .form-group.invalid select');
        if (!ok && firstInvalid) firstInvalid.focus();
      });
    }

    if (newsletter) {
      const input = $('#newsletterEmail', newsletter);
      input.addEventListener('blur', () => validateField(input));
      input.addEventListener('input', () => { if (input.closest('.form-group, .newsletter').querySelector('.error-msg').textContent) validateField(input); });
      newsletter.addEventListener('submit', (e) => {
        e.preventDefault();
        if (validateField(input)) {
          input.value = '';
          const errorEl = document.querySelector('[data-error-for="newsletterEmail"]');
          if (errorEl) { errorEl.textContent = ''; errorEl.style.color = 'var(--success)'; errorEl.textContent = 'Subscribed. Watch your inbox for trade updates.'; }
        }
      });
    }
  }

  /* ---------- Catalog download (placeholder, prevents empty link) ---------- */
  function initCatalog() {
    const link = $('#catalogDownload');
    if (!link) return;
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const enquiry = $('#enquiry');
      if (enquiry) enquiry.scrollIntoView({ behavior: 'smooth' });
    });
  }

  /* ---------- Window load: refresh triggers ---------- */
  function refreshAll() {
    if (hasST) ScrollTrigger.refresh();
    if (hasAOS && AOS.refresh) AOS.refresh();
  }

  /* ---------- Season showcase: timed slide, liquid flood and hold progress ---------- */
  // Timeline: cards slide 900ms, plate floods 1000ms, each look holds for --hold-ms (CSS, 4800ms).
  const SIESTA_FLOOD_MS = 1000;
  const SIESTA_EASE_FLOOD = 'cubic-bezier(.7, 0, .2, 1)';

  function initSiesta() {
    const siesta = $('#siesta');
    if (!siesta) return;
    const plates = $$('.siesta-plate', siesta);
    const cards = $$('.siesta-card', siesta);
    const dots = $$('.siesta-dot', siesta);
    const caption = $('#siestaCaption');
    const bar = $('#siestaBar');
    const n = plates.length;
    if (!n) return;

    let active = 0;
    let retireTimer = null;
    const wrap = (x) => ((x % n) + n) % n;

    // Side cards slide past behind the phone; distance from the active look sets scale, opacity and depth.
    // A card that wraps from one edge to the other is placed off-screen first, so it never crosses the deck.
    const lastD = new Array(n).fill(null);
    const place = (card, d) => {
      const abs = Math.abs(d);
      card.style.transform = 'translate(-50%, -50%) translateX(' + (d * step()) + 'px) scale(' + (1 - abs * 0.1).toFixed(3) + ') rotateY(' + (-d * 14) + 'deg)';
      card.style.opacity = abs > 2 ? '0' : (1 - abs * 0.25).toFixed(2);
      card.style.zIndex = String(10 - abs);
    };
    const step = () => (window.matchMedia('(max-width: 767px)').matches ? 118 : 170);
    const layoutCards = () => {
      cards.forEach((card, i) => {
        let d = wrap(i - active);
        if (d > n / 2) d -= n;
        const prev = lastD[i];
        if (prev !== null && Math.abs(d - prev) > 2) {
          card.style.transition = 'none';
          place(card, d + (d > 0 ? 3 : -3));
          void card.offsetWidth;
          card.style.transition = '';
        }
        place(card, d);
        lastD[i] = d;
      });
    };

    // Restart the hold bar; its animationend is what advances to the next look
    const restartHold = () => {
      if (!bar || reduceMotion) return;
      bar.classList.remove('run');
      void bar.offsetWidth;
      bar.classList.add('run');
    };

    const show = (next, dir) => {
      const prev = active;
      active = wrap(next);
      if (active === prev) return;
      const incoming = plates[active];
      const origin = dir >= 0 ? '100%' : '0%';

      // Liquid flood: the new plate grows as a disc from the side it arrives from, with a small overshoot
      incoming.style.transition = 'none';
      incoming.style.clipPath = 'circle(0% at ' + origin + ' 50%)';
      incoming.style.transform = 'scale(1.12)';
      incoming.style.zIndex = '3';
      void incoming.offsetWidth;
      incoming.style.transition = 'clip-path ' + SIESTA_FLOOD_MS + 'ms ' + SIESTA_EASE_FLOOD + ', transform ' + SIESTA_FLOOD_MS + 'ms ' + SIESTA_EASE_FLOOD;
      incoming.style.clipPath = 'circle(150% at ' + origin + ' 50%)';
      incoming.style.transform = 'scale(1)';

      clearTimeout(retireTimer);
      retireTimer = setTimeout(() => {
        plates.forEach((pl, i) => {
          if (i !== active) {
            pl.style.transition = 'none';
            pl.style.clipPath = 'circle(0% at 50% 50%)';
            pl.style.transform = 'scale(1)';
            pl.style.zIndex = '1';
          }
        });
      }, SIESTA_FLOOD_MS + 50);

      siesta.style.setProperty('--tint', incoming.dataset.tint);
      caption.textContent = '0' + (active + 1) + ' · ' + incoming.dataset.title;
      caption.classList.remove('swap');
      void caption.offsetWidth;
      caption.classList.add('swap');
      dots.forEach((d, i) => {
        d.classList.toggle('is-active', i === active);
        d.setAttribute('aria-current', i === active ? 'true' : 'false');
      });
      layoutCards();
      restartHold();
    };

    // Initial state: the first look waits off-screen and floods in when the section scrolls into view
    plates.forEach((pl, i) => {
      pl.style.clipPath = 'circle(0% at 50% 50%)';
      pl.style.zIndex = i === 0 ? '3' : '1';
    });
    siesta.style.setProperty('--tint', plates[0].dataset.tint);
    caption.textContent = '01 · ' + plates[0].dataset.title;
    dots.forEach((d, i) => d.classList.toggle('is-active', i === 0));
    layoutCards();

    // Autoplay runs only while the showcase is on screen, so the looks change where the reader can see them
    let started = false;
    const startShowcase = () => {
      if (started) return;
      started = true;
      if (reduceMotion) {
        plates[0].style.transition = 'none';
        plates[0].style.clipPath = 'circle(150% at 50% 50%)';
        return;
      }
      plates[0].style.transition = 'clip-path ' + SIESTA_FLOOD_MS + 'ms ' + SIESTA_EASE_FLOOD;
      plates[0].style.clipPath = 'circle(150% at 50% 50%)';
      restartHold();
    };
    if (reduceMotion) {
      startShowcase();
    } else if ('IntersectionObserver' in window) {
      siesta.classList.add('is-offscreen');
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            startShowcase();
            siesta.classList.remove('is-offscreen');
          } else if (started) {
            siesta.classList.add('is-offscreen');
          }
        });
      }, { threshold: 0.35 });
      io.observe(siesta);
    } else {
      startShowcase();
    }

    // Autoplay: when the hold bar finishes, move to the next look (pausing on hover/focus pauses the bar)
    if (bar && !reduceMotion) {
      bar.addEventListener('animationend', (e) => {
        if (e.animationName === 'siestaHold') show(active + 1, 1);
      });
    }

    $('.siesta-prev', siesta).addEventListener('click', () => show(active - 1, -1));
    $('.siesta-next', siesta).addEventListener('click', () => show(active + 1, 1));
    dots.forEach((d, i) => d.addEventListener('click', () => show(i, i >= active ? 1 : -1)));
    window.addEventListener('resize', layoutCards, { passive: true });
  }

  /* ---------- Team roster: rolling letters, wipe portrait, role filter ---------- */
  function initTeam() {
    const list = $('#teamList');
    if (!list) return;
    const rows = $$('.team-row', list);
    const imgs = $$('.team-portrait img');
    const caption = $('#teamCaption');
    const chips = $$('.chip');

    // Split each name into letters; each letter has a second copy that rolls up into view
    rows.forEach((row) => {
      const nameEl = $('.t-name', row);
      const text = nameEl.dataset.name || nameEl.textContent;
      nameEl.textContent = '';
      nameEl.setAttribute('aria-label', text);
      Array.from(text).forEach((ch, i) => {
        const wrap = document.createElement('span');
        wrap.className = 'ch';
        wrap.style.setProperty('--i', String(i));
        wrap.setAttribute('aria-hidden', 'true');
        const top = document.createElement('span');
        const bottom = document.createElement('span');
        top.textContent = ch === ' ' ? ' ' : ch;
        bottom.textContent = top.textContent;
        wrap.append(top, bottom);
        nameEl.appendChild(wrap);
      });
    });

    const setActive = (row) => {
      const idx = row.dataset.index;
      rows.forEach((r) => r.classList.toggle('is-active', r === row));
      imgs.forEach((im) => im.classList.toggle('is-active', im.dataset.index === idx));
      const label = $('.t-idx', row).textContent;
      const name = $('.t-name', row).getAttribute('aria-label');
      caption.textContent = label + ' · ' + name;
    };

    rows.forEach((row) => {
      row.addEventListener('mouseenter', () => setActive(row));
      row.addEventListener('focus', () => setActive(row));
      row.addEventListener('click', () => setActive(row));
    });

    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const filter = chip.dataset.filter;
        chips.forEach((c) => {
          c.classList.toggle('active', c === chip);
          c.setAttribute('aria-pressed', c === chip ? 'true' : 'false');
        });
        let first = null;
        rows.forEach((row) => {
          const show = filter === 'all' || row.dataset.role === filter;
          const wasHidden = row.hidden;
          row.hidden = !show;
          if (show) {
            if (!first) first = row;
            if (wasHidden && row.animate && !reduceMotion) {
              row.animate(
                [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
                { duration: 450, easing: 'cubic-bezier(.2, .8, .2, 1)' }
              );
            }
          }
        });
        if (first) setActive(first);
      });
    });

    if (rows[0]) setActive(rows[0]);
  }

  /* ---------- Our Story page (about.html): ten animated sections ---------- */
  // Splits text into words and letters so each letter can rise on its own. Only runs with JS, so no text is hidden without it.
  function splitLetters(root) {
    let i = 0;
    const walk = (node, accent) => {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const word = document.createElement('span');
            word.className = 'ab-word-wrap';
            Array.from(part).forEach((ch) => {
              const span = document.createElement('span');
              span.className = 'ab-ch' + (accent ? ' is-accent' : '');
              span.style.setProperty('--i', String(i++));
              span.textContent = ch;
              word.appendChild(span);
            });
            frag.appendChild(word);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1 && child.tagName === 'EM') {
          walk(child, true);
        }
      });
    };
    walk(root, false);
    root.classList.add('ab-split-ready');
  }

  function initAbout() {
    const page = $('#aboutPage');
    if (!page) return;

    if (!hasGSAP || !hasST || reduceMotion) return;

    // 1. HERO: collage tiles drift at different speeds
    $$('.ab-tile[data-speed]').forEach((tile) => {
      const speed = parseFloat(tile.dataset.speed) || 0;
      gsap.to(tile, {
        y: () => speed * -260, ease: 'none',
        scrollTrigger: { trigger: '.ab-hero', start: 'top top', end: 'bottom top', scrub: true }
      });
    });

    // 2. MANIFESTO: the photograph drifts as the reader scrolls past it
    const notePhoto = $('.ab-note-photo img');
    if (notePhoto) {
      gsap.fromTo(notePhoto, { yPercent: -5 }, {
        yPercent: 5, ease: 'none',
        scrollTrigger: { trigger: '.ab-note-sec', start: 'top bottom', end: 'bottom top', scrub: true }
      });
    }
    const noteRule = $('.ab-note-rule');
    if (noteRule) {
      gsap.fromTo(noteRule, { scaleX: 0 }, {
        scaleX: 1, duration: 1.1, ease: 'expo.out',
        scrollTrigger: { trigger: noteRule, start: 'top 88%', once: true }
      });
    }
    const manifesto = $('[data-words]');
    if (manifesto) {
      manifesto.innerHTML = manifesto.textContent.trim().split(/\s+/)
        .map((w) => '<span class="ab-word">' + w + '</span>').join(' ');
      gsap.fromTo($$('.ab-word', manifesto), { opacity: 0.22 }, {
        opacity: 1, stagger: 0.12, ease: 'none',
        scrollTrigger: { trigger: manifesto, start: 'top 80%', end: 'bottom 55%', scrub: true }
      });
    }

    // 3. CHAPTERS: the track slides sideways while pinned (desktop); the thread draws along the bottom
    gsap.matchMedia().add('(min-width: 992px)', () => {
      const pin = $('.ab-chapters-pin');
      const track = $('#chaptersTrack');
      const path = $('#chaptersPath');
      if (!pin || !track) return;
      const rtl = document.documentElement.dir === 'rtl';
      const distance = () => Math.max(0, track.scrollWidth - window.innerWidth + 120);
      gsap.to(track, {
        x: () => (rtl ? 1 : -1) * distance(), ease: 'none',
        scrollTrigger: { trigger: pin, start: 'top top', end: () => '+=' + distance(), pin: true, scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1 }
      });
      if (path) {
        const len = path.getTotalLength();
        gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(path, {
          strokeDashoffset: 0, ease: 'none',
          scrollTrigger: { trigger: pin, start: 'top top', end: () => '+=' + distance(), scrub: 0.6, invalidateOnRefresh: true }
        });
      }
    });
    $$('.ab-chapter-media img').forEach((img) => {
      gsap.fromTo(img, { scale: 1.2 }, {
        scale: 1.02, ease: 'none',
        scrollTrigger: { trigger: img, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });

    // 4. LEDGER: each rule draws across as its row arrives
    $$('.ab-ledger-row').forEach((row) => {
      gsap.fromTo(row, { '--draw': 0 }, {
        '--draw': 1, ease: 'power2.out', duration: 1,
        scrollTrigger: { trigger: row, start: 'top 88%', once: true }
      });
    });
    const ledgerImg = $('.ab-ledger-photo img');
    if (ledgerImg) {
      gsap.fromTo(ledgerImg, { yPercent: -7 }, {
        yPercent: 7, ease: 'none',
        scrollTrigger: { trigger: '.ab-ledger-photo', start: 'top bottom', end: 'bottom top', scrub: true }
      });
    }

    // 5. PRINCIPLES (unchanged): each card folds up into place
    $$('.ab-principle').forEach((card) => {
      gsap.fromTo(card, { rotateX: -62, opacity: 0, y: 40 }, {
        rotateX: 0, opacity: 1, y: 0, ease: 'none',
        scrollTrigger: { trigger: card, start: 'top 92%', end: 'top 55%', scrub: true }
      });
    });

    // 6. THREAD: the line draws, each node lights up, and the stage photographs wipe open in turn
    const thread = $('#threadPath');
    if (thread) {
      const len = thread.getTotalLength();
      gsap.set(thread, { strokeDasharray: len, strokeDashoffset: len });
      const stages = $$('.ab-stage-media');
      stages.forEach((m) => gsap.set(m, { clipPath: 'inset(100% 0% 0% 0% round 20px)' }));
      const tl = gsap.timeline({
        scrollTrigger: { trigger: '#thread', start: 'top 60%', end: 'bottom 45%', scrub: true }
      });
      tl.to(thread, { strokeDashoffset: 0, ease: 'none', duration: 1 }, 0);
      $$('.ab-node').forEach((node, i) => {
        tl.fromTo(node, { opacity: 0, scale: 0.4, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, ease: 'none', duration: 0.1 }, 0.18 + i * 0.3);
        if (stages[i]) tl.to(stages[i], { clipPath: 'inset(0% 0% 0% 0% round 20px)', ease: 'none', duration: 0.22 }, 0.2 + i * 0.3);
      });
    }

    // 7. STORY: the sticky photograph changes as each step reaches the middle of the screen
    const images = $$('.ab-story-img');
    const steps = $$('.ab-story-step');
    const showStory = (idx) => {
      const desktop = window.matchMedia('(min-width: 992px)').matches;
      images.forEach((img, k) => {
        img.classList.toggle('is-on', k === idx);
        if (desktop) {
          gsap.to(img, {
            clipPath: k === idx ? 'inset(0% 0% 0% 0%)' : 'inset(0% 0% 100% 0%)',
            duration: 0.9, ease: 'expo.inOut', overwrite: true
          });
        }
      });
      steps.forEach((st, k) => st.classList.toggle('is-active', k === idx));
    };
    steps.forEach((step, i) => {
      ScrollTrigger.create({
        trigger: step, start: 'top 55%', end: 'bottom 55%',
        onToggle: (self) => { if (self.isActive) showStory(i); }
      });
    });
    // Start with the first photograph visible on desktop
    if (window.matchMedia('(min-width: 992px)').matches) {
      images.forEach((img, k) => { if (k > 0) gsap.set(img, { clipPath: 'inset(0% 0% 100% 0%)' }); });
    }

    // 8. VISION: the line draws down the page; each milestone's photograph wipes open and its node fills in
    if (hasGSAP && hasST) {
      const vision = $('#vision');
      const line = $('.ab-vision-line');
      if (vision && line) {
        gsap.fromTo(line, { scaleY: 0 }, {
          scaleY: 1, ease: 'none',
          scrollTrigger: { trigger: vision, start: 'top 70%', end: 'bottom 60%', scrub: true }
        });
      }
      $$('[data-vision]').forEach((item) => {
        const media = $('.ab-vision-media', item);
        const body = $$('.ab-vision-body > *', item);
        ScrollTrigger.create({
          trigger: item, start: 'top 62%',
          onEnter: () => item.classList.add('is-on'),
          onLeaveBack: () => item.classList.remove('is-on')
        });
        if (media) {
          const from = item.classList.contains('is-flip') ? 'inset(0% 0% 0% 100% round 20px)' : 'inset(0% 100% 0% 0% round 20px)';
          gsap.fromTo(media, { clipPath: from }, {
            clipPath: 'inset(0% 0% 0% 0% round 20px)', duration: 1.3, ease: 'expo.out',
            scrollTrigger: { trigger: item, start: 'top 78%', once: true }
          });
        }
        gsap.fromTo(body, { y: 28, opacity: 0 }, {
          y: 0, opacity: 1, duration: 0.9, stagger: 0.12, ease: 'power3.out',
          scrollTrigger: { trigger: item, start: 'top 75%', once: true }
        });
      });
    }

    // 10. CLOSING: the photograph drifts behind the type; buttons follow the cursor (desktop)
    const ctaBg = $('.ab-cta-bg');
    if (ctaBg) {
      gsap.fromTo(ctaBg, { yPercent: -5 }, {
        yPercent: 5, ease: 'none',
        scrollTrigger: { trigger: '.ab-cta-sec', start: 'top bottom', end: 'bottom top', scrub: true }
      });
    }
    if (desktopFx) {
      $$('.ab-magnetic').forEach((btn) => {
        btn.addEventListener('pointermove', (e) => {
          const r = btn.getBoundingClientRect();
          const dx = e.clientX - (r.left + r.width / 2);
          const dy = e.clientY - (r.top + r.height / 2);
          gsap.to(btn, { x: dx * 0.22, y: dy * 0.32, duration: 0.4, ease: 'power2.out' });
        });
        btn.addEventListener('pointerleave', () => {
          gsap.to(btn, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.4)' });
        });
      });
    }
  }

  /* ---------- Shared letter-rise titles (any [data-split]) ---------- */
  function initSplitTitles() {
    if (reduceMotion) return;
    const items = $$('[data-split]');
    items.forEach(splitLetters);
    items.forEach((el) => {
      if (el.closest('.hero')) {
        setTimeout(() => el.classList.add('is-in'), 3300);
      } else if (hasST) {
        ScrollTrigger.create({ trigger: el, start: 'top 85%', once: true, onEnter: () => el.classList.add('is-in') });
      } else {
        el.classList.add('is-in');
      }
    });
  }

  /* ---------- Minimum Order & Pricing page (minimum-order.html) ---------- */
  function initMinOrder() {
    if (!$('#moPage')) return;

    // 1. HERO: the price-break cards reshuffle, front card to the back
    const tiers = $$('.mo-tier');
    const n = tiers.length;
    let active = 0;
    const placeTiers = (animate) => {
      tiers.forEach((t, k) => {
        const d = (k - active + n) % n;
        const opacity = d === 0 ? 1 : (d === 1 ? 0.72 : 0.42);
        // Cards behind the front one fade as a plain shell; their text is hidden via CSS
        t.classList.toggle('is-back', d > 0);
        if (hasGSAP) {
          gsap.to(t, {
            yPercent: -50, y: d * -34, scale: 1 - d * 0.06, opacity,
            zIndex: 3 - d, duration: animate && !reduceMotion ? 0.9 : 0, ease: 'power3.inOut'
          });
        } else {
          // Without GSAP the cards still stack correctly; they just change without the tween
          t.style.transform = 'translateY(-50%) translateY(' + (d * -34) + 'px) scale(' + (1 - d * 0.06) + ')';
          t.style.opacity = String(opacity);
          t.style.zIndex = String(3 - d);
        }
      });
    };
    if (n) {
      placeTiers(false);
      const next = () => { active = (active + 1) % n; placeTiers(true); };
      tiers.forEach((t, k) => t.addEventListener('click', () => { active = k; placeTiers(true); }));
      if (!reduceMotion) setInterval(next, 2800);
    }

    if (!hasGSAP || !hasST || reduceMotion) return;

    // 2. MINIMUMS: the stamps press onto the page
    gsap.fromTo($$('[data-stamp]'), { scale: 2.1, rotation: -22, opacity: 0 }, {
      scale: 1, rotation: 0, opacity: 1, duration: 0.85, ease: 'back.out(1.7)', stagger: 0.15,
      scrollTrigger: { trigger: '.mo-stamp-grid', start: 'top 80%', once: true }
    });

    // 3. PRICE BREAKS: steps rise in order, the connector draws between them
    const rects = $$('.mo-step rect');
    gsap.set(rects, { transformOrigin: '50% 100%' });
    gsap.fromTo(rects, { scaleY: 0 }, {
      scaleY: 1, duration: 1, stagger: 0.18, ease: 'power3.out',
      scrollTrigger: { trigger: '.mo-stairs', start: 'top 75%', once: true }
    });
    gsap.fromTo($$('.mo-step text'), { opacity: 0, y: -8 }, {
      opacity: 1, y: 0, duration: 0.6, stagger: 0.18, delay: 0.5,
      scrollTrigger: { trigger: '.mo-stairs', start: 'top 75%', once: true }
    });
    const conn = $('.mo-connector');
    if (conn) {
      const len = conn.getTotalLength();
      gsap.set(conn, { strokeDasharray: len, strokeDashoffset: len });
      gsap.to(conn, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.out', scrollTrigger: { trigger: '.mo-stairs', start: 'top 70%', once: true } });
    }

    // 5. RECEIPT: each line prints as the reader scrolls, then the totals appear
    const receipt = $('#receipt');
    if (receipt) {
      const tl = gsap.timeline({ scrollTrigger: { trigger: receipt, start: 'top 72%', end: 'bottom 55%', scrub: true } });
      tl.fromTo($$('.mo-receipt-lines li'), { opacity: 0, x: -14 }, { opacity: 1, x: 0, ease: 'none', stagger: 0.4 }, 0);
      tl.fromTo($$('.mo-receipt-sum p'), { opacity: 0 }, { opacity: 1, ease: 'none', stagger: 0.3 }, 1.8);
    }

    // 6. FREE SHIPPING TRACK: product tokens drop onto the line, which fills toward $1,500
    const track = $('#moTrack');
    if (track) {
      const tl = gsap.timeline({ scrollTrigger: { trigger: track, start: 'top 78%', end: 'bottom 50%', scrub: true } });
      tl.fromTo($('#trackFill'), { scaleX: 0 }, { scaleX: 1, ease: 'none', duration: 1 }, 0);
      $$('.mo-token', track).forEach((t, i) => {
        tl.fromTo(t, { y: -150, opacity: 0 }, { y: 0, opacity: 1, ease: 'none', duration: 0.22 }, 0.08 + i * 0.16);
      });
    }

    // 7. MIX & MATCH: three circles travel in from different sides and merge where the rules overlap
    const circles = $$('.mo-circle');
    const offs = [{ x: -170, y: -90 }, { x: 170, y: -90 }, { x: 0, y: 200 }];
    if (circles.length) {
      gsap.fromTo(circles, { x: (i) => offs[i].x, y: (i) => offs[i].y, opacity: 0, scale: 0.6 }, {
        x: 0, y: 0, opacity: 1, scale: 1, ease: 'none', stagger: 0.08,
        scrollTrigger: { trigger: '.mo-mix-stage', start: 'top 85%', end: 'center 45%', scrub: true }
      });
      gsap.fromTo('.mo-mix-centre', { opacity: 0, scale: 0.6 }, {
        opacity: 1, scale: 1, ease: 'none',
        scrollTrigger: { trigger: '.mo-mix-stage', start: 'center 60%', end: 'center 40%', scrub: true }
      });
    }

    // 8. LEAD TIMES: the photograph drifts; each week bar grows across the plan
    const planImg = $('.mo-plan-band > img');
    if (planImg) {
      gsap.fromTo(planImg, { yPercent: -5 }, {
        yPercent: 5, ease: 'none', scrollTrigger: { trigger: '.mo-plan-band', start: 'top bottom', end: 'bottom top', scrub: true }
      });
    }
    gsap.fromTo($$('.mo-bar'), { scaleX: 0 }, {
      scaleX: 1, duration: 1.1, stagger: 0.25, ease: 'power3.out',
      scrollTrigger: { trigger: '#gantt', start: 'top 80%', once: true }
    });

    // 9. TERMS: the photograph settles; answers open and close smoothly
    const termsImg = $('.mo-terms-photo img');
    if (termsImg) {
      gsap.fromTo(termsImg, { scale: 1.16 }, {
        scale: 1.02, ease: 'none', scrollTrigger: { trigger: '.mo-terms', start: 'top bottom', end: 'bottom top', scrub: true }
      });
    }

    // 10. QUOTE: fields rise in turn; the button follows the cursor on desktop
    gsap.fromTo($$('#quoteForm .form-group, #quoteForm .form-row'), { y: 26, opacity: 0 }, {
      y: 0, opacity: 1, duration: 0.8, stagger: 0.09, ease: 'power3.out',
      scrollTrigger: { trigger: '#quoteForm', start: 'top 80%', once: true }
    });
    if (desktopFx) {
      $$('.mo-submit').forEach((btn) => {
        btn.addEventListener('pointermove', (e) => {
          const r = btn.getBoundingClientRect();
          gsap.to(btn, { x: (e.clientX - (r.left + r.width / 2)) * 0.2, y: (e.clientY - (r.top + r.height / 2)) * 0.3, duration: 0.4, ease: 'power2.out' });
        });
        btn.addEventListener('pointerleave', () => gsap.to(btn, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.4)' }));
      });
    }
  }

  /* ---------- Minimum order calculator: custom validation, live total ---------- */
  function initCalculator() {
    const form = $('#calcForm');
    if (!form) return;
    const cat = $('#calcCat');
    const styles = $('#calcStyles');
    const qty = $('#calcQty');
    const totalEl = $('#ticketTotal');
    const piecesEl = $('#ticketPieces');
    const unitEl = $('#ticketUnit');
    const shipEl = $('#ticketShip');
    const barEl = $('#ticketBar');
    const noteEl = $('#ticketNote');
    const WHOLE = /^\d+$/;
    let shown = 0;

    const setErr = (input, msg) => {
      const group = input.closest('.form-group');
      const errorEl = form.querySelector('[data-error-for="' + input.id + '"]');
      group.classList.toggle('invalid', !!msg);
      input.setAttribute('aria-invalid', msg ? 'true' : 'false');
      if (errorEl) errorEl.textContent = msg || '';
      return !msg;
    };

    // Tier factor for the staircase: 9.40 is the base band, lower bands step down
    const tierFactor = (pieces) => (pieces >= 300 ? 7.2 / 9.4 : pieces >= 144 ? 7.9 / 9.4 : pieces >= 48 ? 8.6 / 9.4 : 1);

    const check = () => {
      const opt = cat.options[cat.selectedIndex];
      const moq = parseInt(opt.dataset.moq, 10);
      const sv = styles.value.trim();
      const s = WHOLE.test(sv) ? parseInt(sv, 10) : NaN;
      const qv = qty.value.trim();
      const q = WHOLE.test(qv) ? parseInt(qv, 10) : NaN;
      const okS = setErr(styles, !sv ? 'Enter how many styles you need.' : (isNaN(s) || s < 1 || s > 50 ? 'Enter a whole number from 1 to 50.' : ''));
      const okQ = setErr(qty, !qv ? 'Enter the pieces per style.' : (isNaN(q) || q < moq ? 'Minimum for this category is ' + moq + ' pieces per style.' : (q > 999 ? 'For more than 999 pieces per style, request a custom quote.' : '')));
      return okS && okQ ? { s, q, opt } : null;
    };

    const update = () => {
      const r = check();
      if (!r) { noteEl.textContent = 'Fix the highlighted fields to see your total.'; return; }
      const pieces = r.s * r.q;
      const unit = parseFloat(r.opt.dataset.price) * tierFactor(pieces);
      const total = pieces * unit;
      tweenNumber(shown, total, (v) => { totalEl.textContent = Math.round(v).toLocaleString(); });
      shown = total;
      piecesEl.textContent = pieces.toLocaleString();
      unitEl.textContent = '$' + unit.toFixed(2);
      const free = total >= 1500;
      shipEl.textContent = free ? 'Free' : 'Calculated on quote';
      if (hasGSAP) gsap.to(barEl, { width: Math.min(total / 1500, 1) * 100 + '%', duration: 0.8, ease: 'power2.out' });
      else barEl.style.width = Math.min(total / 1500, 1) * 100 + '%';
      noteEl.textContent = free
        ? 'Free shipping unlocked on this bulk order.'
        : 'Add $' + Math.ceil(1500 - total).toLocaleString() + ' more to unlock free shipping.';
    };

    [cat, styles, qty].forEach((el) => {
      el.addEventListener('input', update);
      el.addEventListener('change', update);
      el.addEventListener('blur', update);
    });
    form.addEventListener('submit', (e) => { e.preventDefault(); update(); });
    update();
  }

  /* ---------- Minimum order: FAQ accordion (one answer open at a time) ---------- */
  function initFaq() {
    const items = $$('.mo-faq-item');
    if (!items.length) return;
    const open = (item) => {
      item.classList.add('is-open');
      $('.mo-faq-q', item).setAttribute('aria-expanded', 'true');
      const a = $('.mo-faq-a', item);
      if (hasGSAP && !reduceMotion) gsap.to(a, { height: 'auto', duration: 0.6, ease: 'power3.out' });
      else a.style.height = 'auto';
    };
    const close = (item) => {
      item.classList.remove('is-open');
      $('.mo-faq-q', item).setAttribute('aria-expanded', 'false');
      const a = $('.mo-faq-a', item);
      if (hasGSAP && !reduceMotion) gsap.to(a, { height: 0, duration: 0.5, ease: 'power3.inOut' });
      else a.style.height = '0px';
    };
    items.forEach((item) => {
      if (item.classList.contains('is-open')) $('.mo-faq-a', item).style.height = 'auto';
      $('.mo-faq-q', item).addEventListener('click', () => {
        const isOpen = item.classList.contains('is-open');
        items.forEach((other) => { if (other !== item && other.classList.contains('is-open')) close(other); });
        if (isOpen) close(item); else open(item);
      });
    });
  }

  /* ---------- Minimum order: quote form uses the shared custom validation ---------- */
  function initQuoteForm() {
    const form = $('#quoteForm');
    if (!form) return;
    const status = $('#quoteStatus');
    const fields = $$('input, select', form);
    fields.forEach((f) => {
      f.addEventListener('blur', () => validateField(f));
      f.addEventListener('input', () => { if (f.closest('.form-group').classList.contains('invalid')) validateField(f); });
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const ok = fields.map((f) => validateField(f)).every(Boolean);
      if (status) {
        status.className = 'form-status ' + (ok ? 'success' : 'error');
        status.textContent = ok
          ? 'Thank you. Our trade team will send your quote within one business day.'
          : 'Please correct the highlighted fields and try again.';
      }
      if (ok) form.reset();
      const firstInvalid = form.querySelector('.form-group.invalid input, .form-group.invalid select');
      if (!ok && firstInvalid) firstInvalid.focus();
    });
  }

  /* ---------- Minimum Catalog page (minimum-catalog.html) ---------- */
  function initMinCatalog() {
    const page = $('#mcPage');
    if (!page) return;

    // Hero: the main photograph rises and the category tiles settle as you scroll
    if (hasGSAP && hasST && !reduceMotion) {
      [['.mc-hv-main', -40], ['.mc-hv-tiles', 30]].forEach(([sel, y]) => {
        const el = $(sel);
        if (el) gsap.to(el, { y, ease: 'none', scrollTrigger: { trigger: '.mc-hero', start: 'top top', end: 'bottom top', scrub: true } });
      });
    }

    // 3. Filter chips and search: cards and index rows follow the same filter
    const grid = $('#cgGrid');
    const cards = $$('.cg-card', grid);
    const rows = $$('.cx-row');
    const chips = $$('.cc-chip');
    const search = $('#catSearch');
    const count = $('#mcCount');
    const empty = $('#mcEmpty');
    let activeCat = 'all';

    const applyFilter = () => {
      const q = (search ? search.value : '').trim().toLowerCase();
      let shown = 0;
      const match = (el) => (activeCat === 'all' || el.dataset.cat === activeCat) && (!q || el.dataset.name.includes(q) || (el.querySelector('.cg-code, .cx-code') || {}).textContent.toLowerCase().includes(q));
      cards.forEach((el) => {
        const on = match(el);
        if (on) shown += 1;
        if (on && el.classList.contains('is-hidden')) {
          el.classList.remove('is-hidden');
          if (hasGSAP && !reduceMotion) gsap.fromTo(el, { opacity: 0, y: 22, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: 'power3.out' });
        } else if (!on && !el.classList.contains('is-hidden')) {
          if (hasGSAP && !reduceMotion) gsap.to(el, { opacity: 0, scale: 0.94, duration: 0.25, onComplete: () => el.classList.add('is-hidden') });
          else el.classList.add('is-hidden');
        }
      });
      rows.forEach((el) => el.classList.toggle('is-hidden', !match(el)));
      if (count) count.textContent = shown;
      if (empty) empty.hidden = shown !== 0;
    };
    chips.forEach((chip) => chip.addEventListener('click', () => {
      activeCat = chip.dataset.filter;
      chips.forEach((c) => c.classList.toggle('is-on', c === chip));
      applyFilter();
    }));
    if (search) search.addEventListener('input', applyFilter);

    // 3. Card tilt toward the pointer (desktop)
    if (desktopFx) {
      cards.forEach((card) => {
        card.addEventListener('pointermove', (e) => {
          const r = card.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width - 0.5;
          const y = (e.clientY - r.top) / r.height - 0.5;
          gsap.to(card, { rotateY: x * 8, rotateX: -y * 8, duration: 0.4, ease: 'power2.out', transformPerspective: 900 });
        });
        card.addEventListener('pointerleave', () => gsap.to(card, { rotateX: 0, rotateY: 0, duration: 0.7, ease: 'power3.out' }));
      });
    }

    // 4. Index: a photograph follows the cursor and eases toward it
    const list = $('#cxList');
    const preview = $('#cxPreview');
    if (list && preview && desktopFx) {
      const img = $('img', preview);
      let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
      const loop = () => {
        x += (tx - x) * 0.18; y += (ty - y) * 0.18;
        preview.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + (preview.classList.contains('is-on') ? 1 : 0.85) + ')';
        raf = requestAnimationFrame(loop);
      };
      loop();
      list.addEventListener('pointermove', (e) => { tx = e.clientX + 24; ty = e.clientY - 150; });
      list.addEventListener('pointerover', (e) => {
        const row = e.target.closest('.cx-row');
        if (!row) return;
        img.src = row.dataset.img;
        img.alt = row.dataset.alt || '';
        preview.classList.add('is-on');
      });
      list.addEventListener('pointerleave', () => preview.classList.remove('is-on'));
      window.addEventListener('pagehide', () => cancelAnimationFrame(raf));
    }

    // 5. Packs: arrow buttons, a progress line, and a parallax on each photograph
    const track = $('#cpTrack');
    const bar = $('#cpBar');
    if (track) {
      const step = () => { const c = $('.cp-card', track); return c ? c.getBoundingClientRect().width + 30 : 300; };
      const prev = $('.cp-prev');
      const next = $('.cp-next');
      if (prev) prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
      if (next) next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
      let ticking = false;
      const onScroll = () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          const max = Math.max(1, track.scrollWidth - track.clientWidth);
          const p = track.scrollLeft / max;
          if (bar) bar.style.transform = 'scaleX(' + (0.25 + p * 0.75) + ')';
          const mid = track.getBoundingClientRect().left + track.clientWidth / 2;
          $$('.cp-media img', track).forEach((img) => {
            const r = img.parentElement.getBoundingClientRect();
            const off = (r.left + r.width / 2 - mid) / track.clientWidth;
            img.style.transform = 'translate3d(' + (-off * 24) + 'px,0,0)';
          });
          ticking = false;
        });
      };
      track.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }

    // 6. Size run: cells fill in one after another
    const cells = $$('.sr-cell');
    if (cells.length && hasGSAP && hasST && !reduceMotion) {
      gsap.to(cells, { scale: 1, opacity: 1, duration: 0.5, ease: 'back.out(1.6)', stagger: { each: 0.03, from: 'start' },
        scrollTrigger: { trigger: '#srBoard', start: 'top 78%', once: true } });
    } else {
      cells.forEach((c) => { c.style.transform = 'none'; c.style.opacity = '1'; });
    }

    if (!hasGSAP || !hasST || reduceMotion) { initBundleAndKits(); return; }

    initBundleAndKits();
  }

  /* ---------- Minimum Catalog: bundle builder and sample kits ---------- */
  function initBundleAndKits() {
    // 8. Bundle builder: each line checks its own minimum, the total updates live
    const form = $('#bundleForm');
    if (form) {
      const lines = $$('[data-line]', form);
      const totalEl = $('#bTotal');
      const listEl = $('#bLines');
      const noteEl = $('#bNote');
      const WHOLE = /^\d+$/;
      let shown = 0;
      const tierFactor = (pieces) => (pieces >= 300 ? 7.2 / 9.4 : pieces >= 144 ? 7.9 / 9.4 : pieces >= 48 ? 8.6 / 9.4 : 1);
      const setErr = (input, msg) => {
        const group = input.closest('.form-group');
        const errorEl = form.querySelector('[data-error-for="' + input.id + '"]');
        group.classList.toggle('invalid', !!msg);
        input.setAttribute('aria-invalid', msg ? 'true' : 'false');
        if (errorEl) errorEl.textContent = msg || '';
        return !msg;
      };
      const update = () => {
        let total = 0; let any = false; let allOk = true;
        const rows = [];
        lines.forEach((line) => {
          const sel = $('.bl-style', line);
          const qty = $('.bl-qty', line);
          const opt = sel.options[sel.selectedIndex];
          const moq = parseInt(opt.dataset.moq, 10);
          const qv = qty.value.trim();
          const q = WHOLE.test(qv) ? parseInt(qv, 10) : NaN;
          const ok = setErr(qty, !qv ? 'Enter the pieces for this style.' : (isNaN(q) || q < moq ? 'Minimum for this style is ' + moq + ' pieces.' : (q > 999 ? 'Maximum is 999 pieces per line.' : '')));
          if (!ok) { allOk = false; return; }
          any = true;
          const price = parseFloat(opt.dataset.price);
          const unit = price * tierFactor(q);
          total += q * unit;
          rows.push('<li><span>' + opt.textContent.split(' · ')[0] + ' × ' + q + '</span><strong>$' + (q * unit).toFixed(0) + '</strong></li>');
        });
        listEl.innerHTML = rows.join('');
        tweenNumber(shown, total, (v) => { totalEl.textContent = Math.round(v).toLocaleString(); });
        shown = total;
        noteEl.textContent = !any ? 'Enter pieces for each style.' : (allOk ? 'Every line meets its minimum. Take this to a quote to confirm pricing.' : 'Fix the highlighted lines to include them in the total.');
      };
      form.addEventListener('input', update);
      form.addEventListener('change', update);
      form.addEventListener('blur', update, true);
      form.addEventListener('submit', (e) => { e.preventDefault(); update(); });
      update();
    }

    // 9. Sample kits: click, tap or Enter turns the card
    $$('.ck-card').forEach((card) => {
      const toggle = () => card.classList.toggle('is-flipped');
      card.addEventListener('click', toggle);
      card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    });

    // Magnetic buttons on the closing section
    if (desktopFx) {
      $$('.mc-magnetic').forEach((btn) => {
        btn.addEventListener('pointermove', (e) => {
          const r = btn.getBoundingClientRect();
          gsap.to(btn, { x: (e.clientX - (r.left + r.width / 2)) * 0.22, y: (e.clientY - (r.top + r.height / 2)) * 0.32, duration: 0.4, ease: 'power2.out' });
        });
        btn.addEventListener('pointerleave', () => gsap.to(btn, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.4)' }));
      });
    }
  }

  /* ---------- Products page (products.html) ---------- */
  function initProducts() {
    const page = $('#prPage');
    if (!page) return;

    // Size chart: tabs switch the table; a tape measure draws across it
    const SIZES = {
      men: [['S', 96, 80, 96], ['M', 102, 88, 104], ['L', 110, 96, 112], ['XL', 118, 104, 120]],
      women: [['XS', 80, 62, 88], ['S', 84, 66, 92], ['M', 90, 72, 98], ['L', 96, 78, 104]],
      kids: [['2–3 yrs', 56, 52, 58], ['4–5 yrs', 62, 55, 64], ['6–8 yrs', 68, 58, 72], ['10–12 yrs', 76, 62, 80]]
    };
    const body = $('#sizeBody');
    const tabs = $$('.pr-tab');
    const renderSizes = (key) => {
      body.innerHTML = SIZES[key].map((r) => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td><td>' + r[3] + '</td></tr>').join('');
      if (hasGSAP && !reduceMotion) {
        gsap.fromTo($('#tapeLine'), { scaleX: 0 }, { scaleX: 1, duration: 0.9, ease: 'power2.inOut' });
        gsap.fromTo($$('td', body), { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.04, ease: 'power2.out' });
      }
    };
    tabs.forEach((tab) => tab.addEventListener('click', () => {
      tabs.forEach((t) => { t.classList.toggle('is-on', t === tab); t.setAttribute('aria-selected', String(t === tab)); });
      renderSizes(tab.dataset.size);
    }));
    renderSizes('men');
    if (hasGSAP && hasST && !reduceMotion) {
      gsap.fromTo($('#tapeLine'), { scaleX: 0 }, { scaleX: 1, duration: 1.2, ease: 'power2.inOut', scrollTrigger: { trigger: '.pr-table-wrap', start: 'top 80%', once: true } });
    }

    // Filters: range tabs, search, minimum order and max unit price. Works with or without GSAP.
    const prRange = $('#prRange');
    if (prRange) {
      const tabs = $$('[data-cat-tab]');
      const sections = $$('.pr-cat');
      const items = $$('[data-name]');
      const search = $('#pfSearch');
      const moqInputs = $$('input[name="pfMoq"]');
      const price = $('#pfPrice');
      const priceOut = $('#pfPriceOut');
      const count = $('#prCount');
      const empty = $('#pfEmpty');
      const panel = $('#pfPanel');
      const toggle = $('#pfToggle');
      const PRICE_CAP = Number(price.max);
      const state = { cat: 'all', q: '', moq: 'any', max: PRICE_CAP };

      // AOS measures each card when it initialises. Filtering hides and shows whole sections, which moves
      // the cards, so re-measure after every change and reveal any card that is now on screen.
      // Without this, filtered cards keep AOS's opacity 0 and the listing looks empty.
      const refreshReveals = () => {
        requestAnimationFrame(() => {
          if (!hasAOS) return;
          if (AOS.refreshHard) AOS.refreshHard(); else if (AOS.refresh) AOS.refresh();
          const vh = window.innerHeight;
          $$('[data-aos]', page).forEach((el) => {
            const r = el.getBoundingClientRect();
            if (r.width && r.top < vh && r.bottom > 0) el.classList.add('aos-animate');
          });
        });
      };

      const apply = () => {
        const q = state.q.trim().toLowerCase();
        sections.forEach((sec) => {
          const inCat = state.cat === 'all' || sec.dataset.cat === state.cat;
          let shown = 0;
          $$('[data-name]', sec).forEach((el) => {
            const ok = inCat
              && (!q || el.dataset.name.toLowerCase().includes(q))
              && (state.moq === 'any' || el.dataset.moq === state.moq)
              && Number(el.dataset.price) <= state.max;
            el.classList.toggle('pf-hide', !ok);
            if (ok) shown += 1;
          });
          sec.classList.toggle('pf-hide', shown === 0);
        });
        const visible = items.filter((el) => !el.classList.contains('pf-hide')).length;
        count.textContent = 'Showing ' + visible + ' of ' + items.length + ' styles';
        empty.hidden = visible > 0;
        if (hasST) ScrollTrigger.refresh();
        refreshReveals();
      };

      const setCat = (cat) => {
        state.cat = cat;
        tabs.forEach((t) => {
          const on = t.dataset.catTab === cat;
          t.classList.toggle('is-on', on);
          t.setAttribute('aria-selected', String(on));
        });
        apply();
      };
      tabs.forEach((t) => t.addEventListener('click', () => setCat(t.dataset.catTab)));

      search.addEventListener('input', () => { state.q = search.value; apply(); });
      moqInputs.forEach((r) => r.addEventListener('change', () => { state.moq = r.value; apply(); }));

      const showPrice = () => {
        const v = Number(price.value);
        state.max = v >= PRICE_CAP ? PRICE_CAP : v;
        priceOut.textContent = v >= PRICE_CAP ? 'Any price' : 'Up to $' + v.toFixed(2);
      };
      price.addEventListener('input', () => { showPrice(); apply(); });

      const reset = () => {
        state.q = '';
        search.value = '';
        moqInputs.forEach((r) => { r.checked = r.value === 'any'; });
        state.moq = 'any';
        price.value = PRICE_CAP;
        showPrice();
        setCat('all');
      };
      $$('[data-pf-reset]').forEach((b) => b.addEventListener('click', reset));

      if (toggle && panel) toggle.addEventListener('click', () => {
        const open = panel.classList.toggle('is-open');
        toggle.setAttribute('aria-expanded', String(open));
      });

      // Links such as "Men" in the hero, the nav menu or the old rail switch the filter and scroll to the listing
      const goTo = (cat) => {
        setCat(cat);
        const top = prRange.getBoundingClientRect().top + window.scrollY - 80;
        if (lenis) lenis.scrollTo(top, { duration: 1.1 });
        else window.scrollTo({ top, behavior: 'smooth' });
      };
      document.addEventListener('click', (e) => {
        const a = e.target.closest('a[href]');
        if (!a) return;
        const m = a.getAttribute('href').match(/^(?:products\.html)?#(men|women|kids|top)$/);
        if (!m) return;
        e.preventDefault();
        if (m[1] === 'top') {
          // "All Products": show every range and scroll back to the hero
          setCat('all');
          const hero = $('#top');
          const y = hero ? hero.getBoundingClientRect().top + window.scrollY - 80 : 0;
          if (lenis) lenis.scrollTo(y, { duration: 1.1 });
          else window.scrollTo({ top: y, behavior: 'smooth' });
        } else {
          goTo(m[1]);
        }
      });

      const hashCat = location.hash.match(/^#(men|women|kids)$/);
      if (hashCat) setCat(hashCat[1]); else apply();
    }

    if (!hasGSAP || !hasST || reduceMotion) return;

    // Men: the polaroids straighten as they arrive
    $$('.pr-polaroid').forEach((card) => {
      const r = parseFloat(getComputedStyle(card).getPropertyValue('--r')) || 0;
      gsap.fromTo(card, { rotation: r, y: 60 }, {
        rotation: 0, y: 0, ease: 'power2.out',
        scrollTrigger: { trigger: card, start: 'top 92%', end: 'top 50%', scrub: true }
      });
    });

    // Women: the two columns drift apart as you scroll
    $$('.pr-col[data-speed]').forEach((col) => {
      const speed = parseFloat(col.dataset.speed) || 0;
      gsap.to(col, { y: () => speed * -600, ease: 'none', scrollTrigger: { trigger: '.pr-masonry', start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    // Sampling: the route line draws across the three steps as you scroll
    const routeFill = $('#routeFill');
    if (routeFill) {
      const stacked = window.matchMedia('(max-width: 767px)').matches;
      gsap.fromTo(routeFill,
        { scaleX: stacked ? 1 : 0, scaleY: stacked ? 0 : 1 },
        { scaleX: 1, scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.pr-route', start: 'top 75%', end: 'bottom 60%', scrub: 0.2 } });
    }

    // Fabrics: each bar fills to its fibre share
    $$('.pr-bar span').forEach((bar) => {
      gsap.to(bar, { width: (bar.dataset.w || 0) + '%', duration: 1.4, ease: 'power3.out', scrollTrigger: { trigger: bar, start: 'top 90%', once: true } });
    });

    // Closing: the photograph drifts behind the type
    const closeBg = $('.pr-close-bg');
    if (closeBg) {
      gsap.fromTo(closeBg, { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: '.pr-close-sec', start: 'top bottom', end: 'bottom top', scrub: true } });
    }
    if (desktopFx) {
      $$('.pr-magnetic').forEach((btn) => {
        btn.addEventListener('pointermove', (e) => {
          const r = btn.getBoundingClientRect();
          gsap.to(btn, { x: (e.clientX - (r.left + r.width / 2)) * 0.22, y: (e.clientY - (r.top + r.height / 2)) * 0.32, duration: 0.4, ease: 'power2.out' });
        });
        btn.addEventListener('pointerleave', () => gsap.to(btn, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.4)' }));
      });
    }
  }

  /* ---------- Home 2 (pages/home-2.html): the animated edition ---------- */
  function initHome2() {
    const hero = $('#h2Hero');
    if (!hero) return;
    const motion = hasGSAP && !reduceMotion;
    const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    // Hero: the glow follows the pointer (desktop)
    if (desktopFx) {
      hero.addEventListener('pointermove', (e) => {
        const r = hero.getBoundingClientRect();
        hero.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        hero.style.setProperty('--my', (e.clientY - r.top) + 'px');
      }, { passive: true });
    }

    // Hero: the frame starts as a window and opens to full bleed as you scroll
    const frame = $('#h2Frame');
    if (frame && motion && hasST) {
      gsap.fromTo(frame,
        { clipPath: 'inset(14% 10% 14% 10% round 28px)' },
        { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none',
          scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    }

    // Magnetic buttons (desktop)
    if (desktopFx && motion) {
      $$('[data-magnetic]').forEach((btn) => {
        btn.addEventListener('pointermove', (e) => {
          const r = btn.getBoundingClientRect();
          gsap.to(btn, { x: (e.clientX - (r.left + r.width / 2)) * 0.25, y: (e.clientY - (r.top + r.height / 2)) * 0.35, duration: 0.4, ease: 'power2.out' });
        });
        btn.addEventListener('pointerleave', () => gsap.to(btn, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.4)' }));
      });
    }

    // Range index: the photograph follows the cursor and wipes in on hover
    const idx = $('#h2Index');
    const float = $('#h2Float');
    const floatImg = $('#h2FloatImg');
    const floatFrame = float ? $('.h2-float-frame', float) : null;
    if (idx && float && floatImg && desktopFx && motion) {
      const qx = gsap.quickTo(float, 'x', { duration: 0.7, ease: 'power3.out' });
      const qy = gsap.quickTo(float, 'y', { duration: 0.7, ease: 'power3.out' });
      idx.addEventListener('pointermove', (e) => {
        const r = idx.getBoundingClientRect();
        qx(e.clientX - r.left);
        qy(e.clientY - r.top);
      });
      $$('.h2-idx-row', idx).forEach((row) => {
        row.addEventListener('pointerenter', () => {
          floatImg.src = row.dataset.img;
          floatImg.alt = row.dataset.alt || '';
          float.classList.add('is-on');
          gsap.fromTo(floatFrame, { clipPath: 'inset(100% 0% 0% 0% round 22px)' }, { clipPath: 'inset(0% 0% 0% 0% round 22px)', duration: 0.7, ease: 'power3.out' });
        });
      });
      idx.addEventListener('pointerleave', () => float.classList.remove('is-on'));
    }

    // Bento: tiles tilt toward the pointer (desktop)
    if (desktopFx && motion) {
      $$('[data-tilt]').forEach((tile) => {
        tile.addEventListener('pointermove', (e) => {
          const r = tile.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width - 0.5;
          const py = (e.clientY - r.top) / r.height - 0.5;
          gsap.to(tile, { rotateY: px * 8, rotateX: -py * 8, transformPerspective: 900, duration: 0.5, ease: 'power2.out' });
        });
        tile.addEventListener('pointerleave', () => gsap.to(tile, { rotateX: 0, rotateY: 0, duration: 0.8, ease: 'elastic.out(1, 0.5)' }));
      });
    }

    // Bento: one-tap reorder
    const reorder = $('#h2Reorder');
    if (reorder) {
      reorder.addEventListener('click', () => {
        const done = reorder.classList.toggle('is-done');
        $('span', reorder).textContent = done ? 'Added to reorder list' : 'Reorder in one click';
      });
    }

    // Thread: one line is drawn through four nodes as you scroll
    const thread = $('#h2Thread');
    const path = thread ? $('#h2ThreadPath', thread) : null;
    if (thread && path) {
      const nodes = $$('.h2-node', thread);
      const FRACS = [0.12, 0.37, 0.63, 0.88];
      const len = path.getTotalLength();
      nodes.forEach((n, i) => {
        const p = path.getPointAtLength(len * FRACS[i]);
        n.style.left = (p.x / 1000 * 100) + '%';
        n.style.top = (p.y / 120 * 100) + '%';
      });
      if (motion && hasST) {
        path.style.strokeDasharray = len;
        path.style.strokeDashoffset = len;
        gsap.to(path, {
          strokeDashoffset: 0, ease: 'none',
          scrollTrigger: {
            trigger: thread, start: 'top 75%', end: 'bottom 45%', scrub: true,
            onUpdate: (self) => nodes.forEach((n, i) => n.classList.toggle('is-on', self.progress >= FRACS[i]))
          }
        });
      } else {
        nodes.forEach((n) => n.classList.add('is-on'));
      }
    }

    // Quantity dial: unit price, savings and total follow the slider
    const dial = $('#h2Dial');
    const qty = dial ? $('#h2Qty', dial) : null;
    if (dial && qty) {
      const out = $('#h2QtyOut');
      const unitEl = $('#h2Unit');
      const totalEl = $('#h2Total');
      const saveEl = $('#h2Save');
      const saveBar = $('#h2SaveBar');
      const tierEls = $$('.h2-tier', dial);
      const BASE = 6.8;
      const TIERS = [
        { min: 12, max: 49, price: 6.8 },
        { min: 50, max: 199, price: 6.2 },
        { min: 200, max: 499, price: 5.6 },
        { min: 500, max: Infinity, price: 5.0 }
      ];
      const unitState = { v: BASE };
      const money = (v) => '$' + v.toFixed(2);
      const update = () => {
        const q = Number(qty.value);
        const i = TIERS.findIndex((t) => q >= t.min && q <= t.max);
        const unit = TIERS[i].price;
        out.textContent = q.toLocaleString() + ' pieces';
        qty.setAttribute('aria-valuetext', q + ' pieces');
        qty.style.setProperty('--pf-fill', ((q - Number(qty.min)) / (Number(qty.max) - Number(qty.min)) * 100) + '%');
        tierEls.forEach((t, j) => t.classList.toggle('is-on', j === i));
        totalEl.textContent = '$' + Math.round(unit * q).toLocaleString();
        saveEl.textContent = '$' + Math.round((BASE - unit) * q).toLocaleString();
        saveBar.style.width = ((BASE - unit) / BASE * 100) + '%';
        if (motion) {
          gsap.killTweensOf(unitState);
          gsap.to(unitState, { v: unit, duration: 0.5, ease: 'power2.out', onUpdate: () => { unitEl.textContent = money(unitState.v); } });
        } else {
          unitEl.textContent = money(unit);
        }
      };
      qty.addEventListener('input', update);
      update();
    }

    // Numbers band: rings fill to their share once
    $$('.h2-ring-fg').forEach((ring) => {
      const C = 2 * Math.PI * 44;
      const p = parseFloat(ring.dataset.p) || 0;
      ring.style.strokeDasharray = C;
      if (motion && hasST) {
        gsap.fromTo(ring, { strokeDashoffset: C }, {
          strokeDashoffset: C * (1 - p), duration: 1.6, ease: 'power3.out',
          scrollTrigger: { trigger: ring, start: 'top 90%', once: true }
        });
      } else {
        ring.style.strokeDashoffset = C * (1 - p);
      }
    });

    // Scenes reel: on desktop the scenes wipe in one after another while the section is pinned
    const reel = $('#h2Reel');
    if (reel && motion && hasST && desktopFx) {
      const scenes = $$('.h2-scene', reel);
      if (scenes.length === 3) {
        reel.classList.add('is-pinned');
        const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: reel, start: 'top top', end: 'bottom bottom', scrub: true } });
        scenes.slice(1).forEach((s, i) => {
          tl.to(s, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1 }, i);
          const cap = $('.h2-cap', s);
          if (cap) tl.fromTo(cap, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.5 }, i + 0.5);
        });
        tl.to({}, { duration: 0.6 }, 2);
        const count = $('.h2-reel-count', reel);
        if (count) {
          const sync = () => {
            const p = tl.progress();
            count.textContent = (p < 0.5 ? '01' : p < 0.98 ? '02' : '03') + ' / 03';
          };
          tl.eventCallback('onUpdate', sync);
        }
      }
    }

    // Voices: columns drift via the shared data-parallax hook (desktop)

    // Closing form: custom validation, no default browser messages
    const form = $('#h2Form');
    if (form) {
      const rules = {
        h2Name: (v) => (v.length < 2 ? 'Please enter your full name.' : ''),
        h2Company: (v) => (v.length < 2 ? 'Please enter your business name.' : ''),
        h2Email: (v) => (!v ? 'Please enter your work email.' : (EMAIL_RX.test(v) ? '' : 'Enter a valid email, for example name@company.com.')),
        h2Range: (v) => (v ? '' : 'Please choose a main range.'),
        h2Pieces: (v) => {
          if (!v) return 'Please enter an estimated quantity.';
          const n = parseInt(v, 10);
          return isNaN(n) || n < 12 ? 'Minimum order is 12 pieces per style.' : '';
        }
      };
      const fields = Object.keys(rules).map((id) => document.getElementById(id));
      const check = (field) => {
        const value = field.value.trim();
        const msg = rules[field.id](value);
        const group = field.closest('.h2-field');
        group.classList.toggle('invalid', !!msg);
        group.classList.toggle('is-filled', !!value);
        const err = $('.h2-err', group);
        if (err) err.textContent = msg;
        field.setAttribute('aria-invalid', String(!!msg));
        return !msg;
      };
      fields.forEach((f) => {
        f.addEventListener('blur', () => check(f));
        f.addEventListener('change', () => check(f));
        f.addEventListener('input', () => { if (f.closest('.h2-field').classList.contains('invalid')) check(f); });
      });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const ok = fields.map(check).every(Boolean);
        const status = $('#h2Status');
        status.className = 'h2-status ' + (ok ? 'success' : 'error');
        status.textContent = ok
          ? 'Thank you. A trade lead will reply within one business day.'
          : 'Please correct the highlighted fields and try again.';
        if (ok) {
          form.reset();
          fields.forEach((f) => f.closest('.h2-field').classList.remove('is-filled'));
        } else {
          const first = fields.find((f) => f.closest('.h2-field').classList.contains('invalid'));
          if (first) first.focus();
        }
      });
    }
  }

  /* ---------- Home 2: the clothes line (cards pegged to a sagging rope) ---------- */
  function initClothesLine() {
    const sec = $('#h2Line');
    const stage = $('#h2LineStage');
    const track = $('#h2LineTrack');
    if (!sec || !stage || !track) return;
    const cards = $$('.h2-peg', track);
    const rope = $('#h2Rope', track);
    if (!rope || !cards.length) return;
    const ropePath = $('path', rope);
    const sag = (x, W) => 44 + 46 * Math.sin(Math.PI * x / W); // the rope hangs lowest in the middle
    const N = cards.length;
    const ang = new Array(N).fill(0);
    const om = new Array(N).fill(0);
    let trackW = 0;
    let stageW = 0;
    let x = 0;
    let lastX = 0;
    let vx = 0;

    // Lay the rope out to the track and hang each card from its peg
    const layout = () => {
      trackW = track.scrollWidth;
      stageW = stage.clientWidth;
      rope.setAttribute('width', trackW);
      rope.setAttribute('viewBox', '0 0 ' + trackW + ' 140');
      let d = '';
      for (let px = 0; px <= trackW; px += 12) d += (px ? ' L' : 'M') + px + ' ' + sag(px, trackW).toFixed(1);
      ropePath.setAttribute('d', d);
      cards.forEach((c) => {
        const cx = c.offsetLeft + c.offsetWidth / 2;
        c.style.marginTop = sag(cx, trackW).toFixed(1) + 'px';
      });
    };

    if (reduceMotion) { layout(); return; }

    // How far through the section we are, 0 to 1, while it is pinned
    const progress = () => {
      const r = sec.getBoundingClientRect();
      const span = sec.offsetHeight - window.innerHeight;
      return span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
    };

    // Each frame: the line eases toward its scroll position, and the change in its speed
    // pushes the cards. A spring with damping brings each card back to rest.
    const frame = () => {
      const dir = document.documentElement.dir === 'rtl' ? 1 : -1;
      const target = dir * progress() * Math.max(0, trackW - stageW);
      x += (target - x) * 0.12;
      const acc = (x - lastX) - vx;
      vx = x - lastX;
      lastX = x;
      track.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
      for (let i = 0; i < N; i++) {
        const side = i % 2 ? 1 : -1;
        om[i] += -0.09 * ang[i] - 0.07 * om[i] + acc * 0.9 * side;
        ang[i] = Math.max(-16, Math.min(16, ang[i] + om[i]));
        cards[i].style.transform = 'rotate(' + ang[i].toFixed(2) + 'deg)';
      }
      requestAnimationFrame(frame);
    };

    layout();
    window.addEventListener('resize', layout);
    window.addEventListener('load', layout);
    requestAnimationFrame(frame);
  }

  /* ---------- Boot ---------- */
  function initQuoteDeck() {
    const deck = $('#quoteDeck');
    if (!deck) return;
    const stage = $('#qdStage');
    const cards = $$('.qd-card', deck);
    const dots = $$('.qd-dot', deck);
    const cur = $('#qdCur');
    const bar = $('#qdBar');
    const prev = $('#qdPrev');
    const next = $('#qdNext');
    const n = cards.length;
    if (!n || !stage) return;

    const HOLD_MS = 5000;
    let active = 0;
    let wheelLock = false;
    let dragX = null;
    const wrap = (x) => ((x % n) + n) % n;

    // Offset of each card from the active one, wrapped so the deck loops
    const offsetOf = (i) => {
      let d = wrap(i - active);
      if (d > n / 2) d -= n;
      return d;
    };

    const render = () => {
      const mobile = window.matchMedia('(max-width: 767px)').matches;
      const spread = mobile ? 120 : 210;
      cards.forEach((card, i) => {
        const d = offsetOf(i);
        const a = Math.abs(d);
        card.style.setProperty('--tx', (d * spread) + 'px');
        card.style.setProperty('--ry', (-d * 16) + 'deg');
        card.style.setProperty('--sc', String(1 - a * 0.08));
        card.style.setProperty('--op', a > 2 ? '0' : '1');
        card.style.setProperty('--veil', String(Math.min(a * 0.3, 0.6)));
        card.style.setProperty('--z', String(10 - a));
        card.style.setProperty('--br', String(1 - a * 0.15));
        card.classList.toggle('is-active', d === 0);
        card.setAttribute('aria-hidden', d === 0 ? 'false' : 'true');
      });
      dots.forEach((dot, i) => {
        dot.classList.toggle('is-active', i === active);
        dot.setAttribute('aria-current', i === active ? 'true' : 'false');
      });
      if (cur) cur.textContent = String(active + 1).padStart(2, '0');
    };

    // Autoplay: the progress bar's animationend moves the deck on, so the bar and the slides never drift apart
    const restartHold = () => {
      if (!bar || reduceMotion) return;
      bar.classList.remove('run');
      void bar.offsetWidth;
      bar.classList.add('run');
    };

    const go = (i) => {
      active = wrap(i);
      render();
      restartHold();
    };

    if (bar) {
      bar.addEventListener('animationend', (e) => {
        if (e.animationName === 'qdHold') go(active + 1);
      });
    }
    if (prev) prev.addEventListener('click', () => go(active - 1));
    if (next) next.addEventListener('click', () => go(active + 1));
    dots.forEach((dot) => dot.addEventListener('click', () => go(Number(dot.dataset.index))));

    deck.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(active + (document.documentElement.dir === 'rtl' ? -1 : 1)); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(active - (document.documentElement.dir === 'rtl' ? -1 : 1)); }
    });

    // Drag or swipe
    stage.addEventListener('pointerdown', (e) => { dragX = e.clientX; });
    stage.addEventListener('pointerup', (e) => {
      if (dragX === null) return;
      const dx = e.clientX - dragX;
      dragX = null;
      if (Math.abs(dx) > 50) go(active + (dx < 0 ? 1 : -1));
    });
    stage.addEventListener('pointerleave', () => { dragX = null; });

    // Wheel steps through the deck, throttled so one scroll gesture moves one card
    stage.addEventListener('wheel', (e) => {
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 30) return;
      e.preventDefault();
      if (wheelLock) return;
      wheelLock = true;
      setTimeout(() => { wheelLock = false; }, 800);
      go(active + (delta > 0 ? 1 : -1));
    }, { passive: false });

    let resizeT = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeT);
      resizeT = setTimeout(render, 120);
    });

    render();
    restartHold();
  }

  function initHeroStage() {
    const stage = $('#heroStage');
    if (!stage) return;
    const slides = $$('.stage-slide', stage);
    const dots = $$('.stage-dot', stage);
    const sizeBtns = $$('.stage-size', stage);
    const caption = $('#stageCaption');
    const nameEl = $('#stageName');
    const priceEl = $('#stagePrice');
    const wasEl = $('#stageWas');
    const prev = $('#stagePrev');
    const next = $('#stageNext');
    const n = slides.length;
    if (!n) return;

    const HOLD_MS = 2000;   // hero: each jacket changes every 2 seconds
    let active = 0;
    let timer = null;
    let paused = false;
    const wrap = (x) => ((x % n) + n) % n;

    const swapText = (el, text) => {
      if (!el) return;
      el.textContent = text;
      el.classList.remove('swap');
      void el.offsetWidth;
      el.classList.add('swap');
    };

    const schedule = () => {
      clearTimeout(timer);
      if (reduceMotion || paused) return;
      timer = setTimeout(() => show(active + 1), HOLD_MS);
    };

    // Changes the product, the background tone and the copy together, so they move in step
    const show = (i) => {
      const previous = active;
      active = wrap(i);
      slides.forEach((s, k) => {
        s.classList.toggle('is-active', k === active);
        s.classList.toggle('is-prev', k === previous && k !== active);
        s.classList.toggle('is-next', k === wrap(active + 1));
        s.setAttribute('aria-hidden', k === active ? 'false' : 'true');
      });
      const d = slides[active].dataset;
      stage.style.setProperty('--tone', d.tone);
      stage.dataset.ink = d.ink || 'dark';
      swapText(nameEl, d.name);
      swapText(priceEl, d.price);
      swapText(wasEl, d.was);
      swapText(caption, d.caption);
      dots.forEach((dot, k) => dot.classList.toggle('is-active', k === active));
      schedule();
    };

    if (prev) prev.addEventListener('click', () => show(active - 1));
    if (next) next.addEventListener('click', () => show(active + 1));
    dots.forEach((dot) => dot.addEventListener('click', () => show(Number(dot.dataset.index))));
    sizeBtns.forEach((btn) => btn.addEventListener('click', () => {
      sizeBtns.forEach((b) => { b.classList.toggle('is-selected', b === btn); b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
    }));

    stage.addEventListener('mouseenter', () => { paused = true; clearTimeout(timer); });
    stage.addEventListener('mouseleave', () => { paused = false; schedule(); });

    stage.style.setProperty('--tone', slides[0].dataset.tone);
    stage.dataset.ink = slides[0].dataset.ink || 'dark';

    schedule();
  }

  function initTeeRail() {
    const root = $('#teeRail');
    if (!root) return;
    const nameEl = $('#teeName', root);
    const cards = $$('.tee-card', root);
    if (!cards.length) return;
    const touch = window.matchMedia && window.matchMedia('(hover: none)').matches;
    const setActive = (card) => {
      cards.forEach((c) => c.classList.toggle('is-active', c === card));
      if (nameEl) nameEl.textContent = card.dataset.name;
    };
    cards.forEach((card) => {
      card.addEventListener('mouseenter', () => setActive(card));
      card.addEventListener('focus', () => setActive(card));
      card.addEventListener('click', () => {
        setActive(card);
        if (touch) card.classList.toggle('is-front');
      });
    });
    setActive(cards[0]);
  }

  function boot() {
    initTheme();
    initDirection();
    initMenu();
    initTeeRail();
    initWishlist();
    initForms();
    initCatalog();
    initReveal();
    initBackToTop();
    initCounters();
    initAOS();
    initLenis();

    onScrollHeader();
    window.addEventListener('scroll', onScrollHeader, { passive: true });

    initProgressBar();
    initParallax();
    initImageZoom();
    initStackedCards();
    initPacks();
    initExperiences();
    initMarquee();
    initSiesta();
    initTeam();
    initQuoteDeck();
    initHeroStage();
    initSplitTitles();
    initAbout();
    initMinOrder();
    initCalculator();
    initFaq();
    initQuoteForm();
    initMinCatalog();
    initProducts();
    initHome2();
    initClothesLine();

    // The page is revealed once the cutting animation has finished and the page has loaded.
    const loaderDone = runLoader();
    const pageLoaded = new Promise((resolve) => {
      if (document.readyState === 'complete') resolve();
      else window.addEventListener('load', resolve, { once: true });
    });
    // Safety net so the site never stays hidden if something fails
    const safety = new Promise((resolve) => setTimeout(resolve, 12000));

    Promise.race([Promise.all([loaderDone, pageLoaded]), safety]).then(() => {
      refreshAll();
      hideLoader();
      if (lenis) lenis.start();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
