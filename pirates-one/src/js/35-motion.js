/* ======================================================================
   Motion: parallax depth, scroll reveals, hero intro, pointer lean and the
   opening moment. Transform and opacity only, driven by one rAF loop.
   Reduce Motion turns all movement off (reveals become a short fade).
   ====================================================================== */
const Motion = (() => {
  // Photos that drift inside their frames, and blocks that reveal as they arrive
  const PLX = '.card.flush > .ph, .tile > .ph, .story > .ph, .match > .ph, .moment > .ph, .fmx-ph > .ph';
  const REVEAL = '.section-head, .page-head, .quick, .match, .card, .tiles > *, .list, .rail, .notice, .steps > .step, .moments > *, .kpis, .filters, .assets > *, .scorebar, .fmx, .fmh-head, .fmh-stage, .fmh-foot, .fm-story, .fm-story-body, .fmb-head, .fmb-step, .fmb-foot, .brandline';
  let view = null, plx = [], rails = [], sheens = [], heroPh = null, heroCopy = null, heroCue = null, heroH = 1, raf = 0;
  const lean = { x: 0, y: 0 };
  let zoom = 1;
  const schedule = () => { if (!raf) raf = requestAnimationFrame(frame); };
  // Pointer lean uses separate X and Y springs, so diagonal moves never desync.
  const sx = makeSpring((v) => { lean.x = v; schedule(); });
  const sy = makeSpring((v) => { lean.y = v; schedule(); });
  const sz = makeSpring((v) => { zoom = v; schedule(); });

  const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      io.unobserve(el);
      el.classList.add('in');
      const delay = parseFloat(el.style.getPropertyValue('--rd')) || 0;
      setTimeout(() => { el.classList.remove('reveal'); el.style.removeProperty('--rd'); }, 800 + delay);
    });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 }) : null;

  function frame() {
    raf = 0;
    if (!view) return;
    const still = reduced();
    const vh = innerHeight, y = scrollY;
    if (heroPh) {
      if (still) heroPh.style.transform = '';
      else {
        const t = Math.min(y, 900);
        heroPh.style.transform = `translate3d(${lean.x.toFixed(2)}px, ${(t * 0.36 + lean.y).toFixed(2)}px, 0) scale(${(zoom * (1 + Math.min(t, 420) / 2600)).toFixed(4)})`;
      }
      if (heroCopy) {
        heroCopy.style.opacity = String(clamp(1 - y / (heroH * 0.62), 0, 1).toFixed(3));
        heroCopy.style.transform = still ? '' : `translate3d(0, ${(Math.min(y, heroH) * 0.18).toFixed(2)}px, 0)`;
      }
      if (heroCue) heroCue.style.opacity = String(clamp(1 - y / 140, 0, 1).toFixed(3));
    }
    if (still) return;
    rails.forEach((r) => { r._rect = r.getBoundingClientRect(); });
    for (const el of plx) {
      const r = el.getBoundingClientRect();
      if (!r.height || r.bottom < -80 || r.top > vh + 80) continue;
      if (el._rail) { // sideways drift as the rail scrolls
        const rr = el._rail._rect;
        const off = clamp((r.left + r.width / 2 - (rr.left + rr.width / 2)) / rr.width, -1, 1);
        el.style.setProperty('--px', `${(-off * 6).toFixed(2)}%`);
      }
      const p = clamp((r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2), -1, 1);
      el.style.setProperty('--py', `${(-p * 6).toFixed(2)}%`);
    }
    for (const c of sheens) {
      const r = c.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) continue;
      c.style.setProperty('--sheen', `${(100 - clamp((r.top + r.height / 2) / vh, 0, 1) * 100).toFixed(1)}%`);
    }
  }

  function reveal(root) {
    if (!io) return;
    $$(REVEAL, root).forEach((e) => {
      if (e.classList.contains('in') || e.classList.contains('reveal') || e.closest('.sheet')) return;
      if (e.parentElement && e.parentElement.closest('.reveal, .in')) return; // the outer block reveals, not every child
      e.classList.add('reveal');
      const i = e.parentElement ? Array.prototype.indexOf.call(e.parentElement.children, e) : 0;
      e.style.setProperty('--rd', `${Math.min(i, 5) * 60}ms`);
      io.observe(e);
    });
  }

  /** Collect the active view's layers. `entering` plays the hero's settle-in zoom. */
  function bind(el, entering = false) {
    view = el;
    plx = $$(PLX, el).filter((p) => !p.closest('#v-assets') && !p.style.backgroundImage);
    plx.forEach((p) => { p.classList.add('plx'); p._rail = p.closest('.rail'); });
    rails = [...new Set(plx.map((p) => p._rail).filter(Boolean))];
    sheens = $$('.match, .mcard', el);
    heroPh = $('.hero > .ph', el); heroCopy = $('.hero > .hero-copy', el); heroCue = $('.hero > .scroll-cue', el);
    heroH = heroPh ? heroPh.parentElement.offsetHeight : 1;
    reveal(el);
    if (heroPh && entering && !reduced()) { sz.set(1.09); sz.to(1, { damping: 1, response: 1.2 }); } else sz.set(1);
    schedule();
  }

  // Re-collect when a view re-renders part of itself (filters, lists, sheets closing)
  let moRaf = 0;
  const mo = new MutationObserver((ms) => {
    if (!view || !ms.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1))) return;
    if (!moRaf) moRaf = requestAnimationFrame(() => { moRaf = 0; bind(view, false); });
  });
  mo.observe($('#main'), { childList: true, subtree: true });

  addEventListener('scroll', schedule, { passive: true });
  document.addEventListener('scroll', (e) => { if (e.target !== document) schedule(); }, { passive: true, capture: true }); // rails
  addEventListener('resize', () => { if (heroPh) heroH = heroPh.parentElement.offsetHeight; schedule(); });
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !heroPh || reduced()) return;
    sx.to((e.clientX / innerWidth - 0.5) * -18, { damping: 1, response: 0.9 });
    sy.to((e.clientY / innerHeight - 0.5) * -12, { damping: 1, response: 0.9 });
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { sx.to(0, { damping: 1, response: 0.9 }); sy.to(0, { damping: 1, response: 0.9 }); });
  if (mqReduce.addEventListener) mqReduce.addEventListener('change', () => {
    plx.forEach((p) => { p.style.removeProperty('--py'); p.style.removeProperty('--px'); });
    schedule();
  });

  /** The opening moment: the crest settles in, then the app shows through. Never blocks input. */
  function splash() {
    const s = $('#splash');
    if (!s) return;
    if (reduced()) { s.remove(); return; }
    const c = $('.crest', s);
    const sp = makeSpring((v) => { c.style.transform = `scale(${v.toFixed(4)})`; c.style.opacity = String(clamp((v - 0.84) / 0.16, 0, 1).toFixed(3)); });
    sp.set(0.84); sp.to(1, { damping: 1, response: 0.55 });
    setTimeout(() => { s.classList.add('out'); setTimeout(() => s.remove(), 700); }, 900);
  }
  return { bind, splash, schedule };
})();
