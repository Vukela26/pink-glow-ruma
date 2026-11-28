/* Pink Glow: interactions (GSAP + ScrollTrigger + SplitText + Lenis) */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = typeof window.gsap !== 'undefined';

  /* ---------------- Open / closed status (Europe/Belgrade) ---------------- */
  (function openStatus() {
    const el = $('[data-open-status]');
    if (!el) return;
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Belgrade', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false
    }).formatToParts(new Date());
    const get = t => parts.find(p => p.type === t)?.value;
    const day = get('weekday');
    const mins = parseInt(get('hour'), 10) * 60 + parseInt(get('minute'), 10);
    const weekend = day === 'Sat' || day === 'Sun';
    const [open, close] = weekend ? [9 * 60, 15 * 60] : [9 * 60 + 30, 21 * 60];
    const fmt = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const text = $('.status__text', el);
    if (mins >= open && mins < close) {
      el.classList.add('is-open');
      text.textContent = `Otvoreno do ${fmt(close)}`;
    } else {
      text.textContent = mins < open ? `Zatvoreno · otvaramo u ${fmt(open)}` : 'Zatvoreno · vidimo se sutra';
    }
  })();

  /* ---------------- Year ---------------- */
  $$('[data-year]').forEach(n => (n.textContent = new Date().getFullYear()));

  /* ---------------- Tabs (accessible) ---------------- */
  (function tabs() {
    const list = $('[role="tablist"]');
    if (!list) return;
    const tabs = $$('[role="tab"]', list);
    const select = (tab, focus = true) => {
      tabs.forEach(t => {
        const on = t === tab;
        t.setAttribute('aria-selected', on);
        t.tabIndex = on ? 0 : -1;
        $('#' + t.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) tab.focus();
      const panel = $('#' + tab.getAttribute('aria-controls'));
      if (hasGsap && !reduced) {
        gsap.fromTo($$('.price-list li, .calc', panel),
          { autoAlpha: 0, y: 14 },
          { autoAlpha: 1, y: 0, duration: .45, stagger: .05, ease: 'power3.out', overwrite: true });
      }
      if (window.matchMedia('(max-width: 1024px)').matches) {
        tab.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
      }
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t, false));
      t.addEventListener('keydown', e => {
        const horiz = window.matchMedia('(max-width: 1024px)').matches;
        const next = horiz ? 'ArrowRight' : 'ArrowDown';
        const prev = horiz ? 'ArrowLeft' : 'ArrowUp';
        let j = null;
        if (e.key === next) j = (i + 1) % tabs.length;
        if (e.key === prev) j = (i - 1 + tabs.length) % tabs.length;
        if (e.key === 'Home') j = 0;
        if (e.key === 'End') j = tabs.length - 1;
        if (j !== null) { e.preventDefault(); select(tabs[j]); }
      });
    });
  })();

  /* ---------------- Tanning calculator ---------------- */
  (function calc() {
    const r = $('#minutes');
    if (!r) return;
    const m = $('[data-min]'), t = $('[data-total]');
    const update = () => { m.textContent = r.value; t.textContent = (r.value * 60).toLocaleString('sr-RS'); };
    r.addEventListener('input', update);
    update();
  })();

  /* ---------------- Mobile menu ---------------- */
  const nav = $('#nav');
  const toggle = $('.nav__toggle');
  const menu = $('#mobile-menu');
  let lenis;
  const setMenu = open => {
    nav.classList.toggle('menu-open', open);
    if (open) nav.classList.remove('is-hidden'); // a transformed nav would clip the fixed menu
    toggle.setAttribute('aria-expanded', open);
    toggle.setAttribute('aria-label', open ? 'Zatvori meni' : 'Otvori meni');
    menu.hidden = !open;
    document.documentElement.style.overflow = open ? 'hidden' : '';
    if (lenis) open ? lenis.stop() : lenis.start();
    if (open && hasGsap && !reduced) {
      gsap.from($$('li, .btn', menu), { y: 24, autoAlpha: 0, duration: .5, stagger: .05, ease: 'power3.out' });
    }
  };
  toggle.addEventListener('click', () => setMenu(menu.hidden));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); toggle.focus(); } });

  /* ---------------- No GSAP fallback ---------------- */
  if (!hasGsap) {
    window.addEventListener('scroll', () => nav.classList.toggle('is-scrolled', scrollY > 40), { passive: true });
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  if (window.SplitText) gsap.registerPlugin(SplitText);

  /* ---------------- Lenis smooth scroll ---------------- */
  if (!reduced && typeof window.Lenis !== 'undefined') {
    lenis = new Lenis({ duration: 1.15, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(time => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // Anchor links → Lenis (with nav offset)
  $$('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      const id = a.getAttribute('href');
      if (id.length < 2) return;
      const target = $(id);
      if (!target) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(target, { offset: id === '#pocetna' ? 0 : -70, duration: 1.4 });
      else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      history.replaceState(null, '', id);
    });
  });

  /* ---------------- Nav: solid on scroll, hide on scroll down ---------------- */
  const actionBar = $('.action-bar');
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: self => {
      const y = self.scroll();
      nav.classList.toggle('is-scrolled', y > 40);
      if (!nav.classList.contains('menu-open')) nav.classList.toggle('is-hidden', self.direction === 1 && y > 600);
      actionBar && actionBar.classList.toggle('is-visible', y > window.innerHeight * .6);
    }
  });

  // Active nav link
  $$('.nav__links a').forEach(link => {
    const sec = $(link.getAttribute('href'));
    if (!sec) return;
    ScrollTrigger.create({
      trigger: sec, start: 'top 45%', end: 'bottom 45%',
      onToggle: s => link.classList.toggle('is-active', s.isActive)
    });
  });

  const mm = gsap.matchMedia();

  mm.add({ motion: '(prefers-reduced-motion: no-preference)', desktop: '(min-width: 900px)' }, ctx => {
    const { motion, desktop } = ctx.conditions;
    if (!motion) return; // reduced motion: everything stays in its final, readable state

    /* ----- Hero intro ----- */
    const heroTl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    heroTl.from('[data-hero-media]', { clipPath: 'inset(12% 8% 12% 8% round 32px)', scale: 1.08, duration: 1.6, ease: 'power4.inOut' });
    if (window.SplitText) {
      $$('[data-split]').forEach((el, i) => {
        const split = SplitText.create(el, { type: 'chars', mask: 'chars' });
        heroTl.from(split.chars, { yPercent: 110, rotate: 6, duration: 1.1, stagger: .045 }, i === 0 ? '-=0.75' : '<0.18');
      });
    }
    heroTl.from('[data-hero-fade]', { y: 24, autoAlpha: 0, duration: .9, stagger: .1 }, '-=0.7')
          .from('.nav__inner', { y: -30, autoAlpha: 0, duration: .9 }, '<');

    // Hero parallax on scroll
    gsap.to('[data-hero-media] img', {
      yPercent: -12, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
    });
    gsap.to('.hero__content', {
      y: -80, autoAlpha: 0.2, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'center center', end: 'bottom top', scrub: true }
    });

    /* ----- Section heading line reveals ----- */
    if (window.SplitText) {
      $$('[data-split-lines]').forEach(el => {
        SplitText.create(el, {
          type: 'lines', mask: 'lines', autoSplit: true,
          onSplit: self => gsap.from(self.lines, {
            yPercent: 105, duration: 1.1, stagger: .09, ease: 'expo.out',
            scrollTrigger: { trigger: el, start: 'top 85%', once: true }
          })
        });
      });
    }

    /* ----- Generic reveals (batched) ----- */
    gsap.set('[data-reveal]', { autoAlpha: 0, y: 28 });
    ScrollTrigger.batch('[data-reveal]', {
      start: 'top 88%', once: true,
      onEnter: els => gsap.to(els, { autoAlpha: 1, y: 0, duration: .9, stagger: .08, ease: 'power3.out', overwrite: true })
    });

    /* ----- Image clip reveals + inner parallax ----- */
    $$('[data-clip]').forEach(box => {
      gsap.from(box, {
        clipPath: 'inset(18% 10% 18% 10% round 32px)', duration: 1.5, ease: 'power4.out',
        scrollTrigger: { trigger: box, start: 'top 80%', once: true }
      });
    });
    $$('[data-parallax]').forEach(img => {
      gsap.fromTo(img, { yPercent: -8 }, {
        yPercent: 8, ease: 'none',
        scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });

    /* ----- Counters ----- */
    $$('[data-count]').forEach(el => {
      const end = parseFloat(el.dataset.count);
      const dec = parseInt(el.dataset.decimals || '0', 10);
      const o = { v: 0 };
      gsap.to(o, {
        v: end, duration: 1.8, ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        onUpdate: () => { el.textContent = o.v.toFixed(dec).replace('.', ','); }
      });
    });

    /* ----- Marquee (scroll-velocity aware) ----- */
    const track = $('[data-marquee]');
    if (track) {
      const loop = gsap.to(track, { xPercent: -50, duration: 32, ease: 'none', repeat: -1 });
      ScrollTrigger.create({
        start: 0, end: 'max',
        onUpdate: self => {
          const v = gsap.utils.clamp(-6, 6, self.getVelocity() / 250);
          gsap.to(loop, { timeScale: (self.direction === -1 ? -1 : 1) * Math.max(1, Math.abs(v)), duration: .3, overwrite: true });
          gsap.to(loop, { timeScale: self.direction === -1 ? -1 : 1, duration: 1.2, delay: .3 });
        }
      });
    }

    /* ----- Horizontal pinned gallery (desktop only) ----- */
    if (desktop) {
      const hTrack = $('[data-hscroll]');
      const dist = () => hTrack.scrollWidth - window.innerWidth;
      const hTween = gsap.to(hTrack, {
        x: () => -dist(), ease: 'none',
        scrollTrigger: {
          trigger: '.gallery', pin: '.gallery__pin', start: 'top top',
          end: () => '+=' + dist(), scrub: 1, invalidateOnRefresh: true, anticipatePin: 1
        }
      });
      gsap.to('[data-hprogress]', {
        scaleX: 1, ease: 'none',
        scrollTrigger: { trigger: '.gallery', start: 'top top', end: () => '+=' + dist(), scrub: true }
      });
      $$('.gallery__card').forEach(card => {
        gsap.fromTo(card.querySelector('img'), { xPercent: -6, scale: 1.12 }, {
          xPercent: 6, scale: 1.12, ease: 'none',
          scrollTrigger: { trigger: card, containerAnimation: hTween, start: 'left right', end: 'right left', scrub: true }
        });
        gsap.from(card, {
          rotate: 4, y: 60, autoAlpha: .3, ease: 'power2.out',
          scrollTrigger: { trigger: card, containerAnimation: hTween, start: 'left 95%', end: 'left 55%', scrub: true }
        });
      });
    }

    /* ----- Reviews: stacked rise ----- */
    gsap.from('[data-review]', {
      y: 80, rotate: (i) => [-2.5, 2, -1.5][i] || 0, autoAlpha: 0, duration: 1.1, stagger: .14, ease: 'expo.out',
      scrollTrigger: { trigger: '.review-stack', start: 'top 80%', once: true }
    });

    /* ----- CTA glow follows scroll ----- */
    gsap.fromTo('.cta__glow', { scale: .6, opacity: .4 }, {
      scale: 1.15, opacity: 1, ease: 'none',
      scrollTrigger: { trigger: '.cta', start: 'top bottom', end: 'bottom top', scrub: true }
    });

    /* ----- Footer word ----- */
    gsap.from('[data-footer-word]', {
      yPercent: 40, autoAlpha: 0, duration: 1.4, ease: 'expo.out',
      scrollTrigger: { trigger: '.footer', start: 'top 70%', once: true }
    });

    /* ----- Magnetic buttons (pointer devices only) ----- */
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      $$('[data-magnetic]').forEach(btn => {
        const xTo = gsap.quickTo(btn, 'x', { duration: .5, ease: 'power3.out' });
        const yTo = gsap.quickTo(btn, 'y', { duration: .5, ease: 'power3.out' });
        btn.addEventListener('pointermove', e => {
          const r = btn.getBoundingClientRect();
          xTo((e.clientX - r.left - r.width / 2) * .25);
          yTo((e.clientY - r.top - r.height / 2) * .35);
        });
        btn.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
      });
    }
  });

  // Recalculate pin distances once images/fonts are ready
  window.addEventListener('load', () => ScrollTrigger.refresh());
  if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
