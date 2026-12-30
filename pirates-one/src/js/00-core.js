/* ======================================================================
   Pirates One — core: utilities, storage, springs, sheet, controls.
   Concept prototype. Sample data only; no live club systems.
   ====================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => mqReduce.matches;
const TZ = 'Africa/Johannesburg';
const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rid = (p, n = 6) => p + '-' + Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => ALPH[b % 32]).join('');
const ic = (n, c = 'i') => `<svg class="${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
document.addEventListener('touchstart', () => {}, { passive: true }); // lets :active fire on touch-down in iOS Safari

/* ---------- Dates (all shown in South African time) ---------- */
const fmt = (t, o) => new Date(t).toLocaleString('en-ZA', { timeZone: TZ, ...o });
const dDay = (t) => fmt(t, { weekday: 'short' });
const dNum = (t) => fmt(t, { day: 'numeric' });
const dMon = (t) => fmt(t, { month: 'short' });
const dLong = (t) => fmt(t, { weekday: 'long', day: 'numeric', month: 'long' });
const dShort = (t) => fmt(t, { weekday: 'short', day: 'numeric', month: 'short' });
const hm = (t = Date.now()) => fmt(t, { hour: '2-digit', minute: '2-digit', hour12: false });
const stamp = (t = Date.now()) => `${fmt(t, { day: '2-digit', month: 'short' })} ${hm(t)}`;
const iso = (t = Date.now()) => new Date(t).toISOString().replace(/\.\d+Z$/, 'Z');
/** A SAST wall-clock time on a date offset from today (SAST is UTC+2 all year). */
function sast(dayOffset, h, m = 0) {
  const now = new Date(Date.now() + 2 * 3600e3);
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + dayOffset, h - 2, m);
}
/** Days from today to the next Saturday that is at least `min` days away. */
function nextSat(min = 2) {
  const dow = new Date(Date.now() + 2 * 3600e3).getUTCDay();
  let d = (6 - dow + 7) % 7;
  if (d < min) d += 7;
  return d;
}

/* ---------- Storage: per-device convenience only, never required ---------- */
const KEY = 'pirates-one:v1';
const store = {
  load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (_) { return {}; } },
  save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) { /* private mode or blocked: keep in memory */ } },
};

/* ---------- Embedded photography (CSS-backed so it shows without JS) ---------- */
const MANIFEST = JSON.parse($('#asset-manifest').textContent);
const BUILD = JSON.parse($('#build-config').textContent); // { mode: 'single' | 'site', appUrl, download, built }
const PHOTOS = Object.fromEntries(MANIFEST.photos.map((p) => [p.id, p]));
const RATIO = { '16:9': 'r169', '3:2': 'r32', '4:5': 'r45', '3:4': 'r34', '1:1': 'r11' };
/** Photo element. `alt: false` makes it decorative (the visible text carries the meaning). */
function ph(id, { cls = '', ratio = true, alt = true, tag = '', style = '' } = {}) {
  const p = PHOTOS[id];
  const r = ratio === true ? (RATIO[p.ratio] || '') : ratio || '';
  const label = alt === true ? p.alt : alt;
  return `<span class="ph p${id} ${r} ${cls}"${style ? ` style="${style}"` : ''} ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${tag ? `<span class="ph-tag">${esc(tag)}</span>` : ''}</span>`;
}
const BRAND = MANIFEST.brand || {};
/* The crest as a quiet mark beside club content: only when the club artwork is in the build, and silent to screen readers. */
const mark = (cls = '') => (BRAND.crest ? `<span class="crest ${cls}" aria-hidden="true"></span>` : '');
const crest = (cls = '') => (BRAND.crest
  ? `<span class="crest ${cls}" role="img" aria-label="Orlando Pirates crest"></span>`
  : `<span class="crest placeholder ${cls}" role="img" aria-label="Club crest goes here (supplied artwork)"></span>`);

/* ---------- Status chips: words and an icon, never colour alone ---------- */
const chip = (text, cls = '', icon = '') => `<span class="chip ${cls}">${icon ? ic(icon) : ''}${esc(text)}</span>`;
const SAMPLE = chip('Sample', 'sample');
const tbc = (text = 'Not confirmed') => chip(text, 'tbc', 'info');

/* ---------- Toast + feedback ---------- */
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3600);
}
/** Hand text to the system share sheet; where the browser refuses, copy it; where that is refused too, say so. */
function shareOut(text) {
  const byHand = () => toast('Sharing is not available here. Press and hold the message to copy it.');
  const legacy = () => {
    const t = document.createElement('textarea');
    t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(t); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
    t.remove();
    return ok;
  };
  const copy = () => {
    const done = () => toast('Copied. Paste it into WhatsApp or a message.');
    const fallback = () => (legacy() ? done() : byHand());
    // A frame whose host has switched the clipboard off says so up front: go straight to the older way there
    const fp = document.featurePolicy;
    const barred = !!(fp && fp.allowsFeature && !fp.allowsFeature('clipboard-write'));
    if (!barred && navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  };
  if (navigator.share) navigator.share({ text }).catch((e) => { if (!e || e.name !== 'AbortError') copy(); });
  else copy();
}
/** Haptics only for meaningful moments (commit, success, snap), fired with the visual change. */
const haptic = (p = 12) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (_) { /* unsupported */ } };

/* ======================================================================
   Springs (Apple's damping ratio + response model).
   Always animate from the current on-screen value and velocity, so any
   animation can be grabbed and redirected mid-flight.
   ====================================================================== */
function makeSpring(apply) {
  const s = { x: 0, v: 0, to: 0, raf: 0, running: false };
  s.set = (x) => { cancelAnimationFrame(s.raf); s.running = false; s.x = x; s.v = 0; apply(x); };
  s.stop = () => { cancelAnimationFrame(s.raf); s.running = false; };
  s.to = (to, { damping = 1, response = 0.35, velocity, onDone } = {}) => {
    cancelAnimationFrame(s.raf);
    if (reduced()) { s.x = to; s.v = 0; apply(to); if (onDone) onDone(); return; }
    if (velocity !== undefined) s.v = velocity;
    const k = (2 * Math.PI / response) ** 2;
    const c = (4 * Math.PI * damping) / response;
    let last = performance.now();
    s.running = true;
    const step = (now) => {
      const dt = Math.min(0.064, (now - last) / 1000);
      last = now;
      const n = Math.max(1, Math.ceil(dt * 240));
      const h = dt / n;
      for (let i = 0; i < n; i++) { const a = -k * (s.x - to) - c * s.v; s.v += a * h; s.x += s.v * h; }
      if (Math.abs(s.v) < 4 && Math.abs(s.x - to) < 0.4) {
        s.x = to; s.v = 0; s.running = false; apply(to); if (onDone) onDone(); return;
      }
      apply(s.x);
      s.raf = requestAnimationFrame(step);
    };
    s.raf = requestAnimationFrame(step);
  };
  return s;
}
/** Where a flick would come to rest (Apple's projection, deceleration 0.998). */
const project = (v, d = 0.998) => ((v / 1000) * d) / (1 - d);
/** Soft boundary: the further past the edge, the less it follows. */
const rubber = (over, dim, c = 0.55) => (over * dim * c) / (dim + c * Math.abs(over));
/** Velocity from the last ~100 ms of pointer samples (px/s). */
function velocityOf(hist) {
  const now = hist[hist.length - 1];
  if (!now) return 0;
  let first = now;
  for (let i = hist.length - 1; i >= 0; i--) { if (now.t - hist[i].t > 100) break; first = hist[i]; }
  const dt = (now.t - first.t) / 1000;
  return dt > 0 ? (now.y - first.y) / dt : 0;
}

/* ======================================================================
   Bottom sheet: dragged 1:1, released with the finger's velocity,
   projected to its resting point, interruptible at any moment.
   ====================================================================== */
const Sheet = (() => {
  const root = $('#sheetRoot'), el = $('#sheet'), scrim = $('#sheetScrim'), body = $('#sheetBody');
  let H = 1, isOpen = false, lastFocus = null, onClose = null;
  const apply = (y) => {
    el.style.transform = `translate(-50%, ${y}px)`;
    scrim.style.opacity = String(clamp(1 - y / H, 0, 1));
  };
  const sp = makeSpring(apply);
  function open(title, html, opts = {}) {
    lastFocus = document.activeElement;
    onClose = opts.onClose || null;
    $('#sheetTitle').textContent = title;
    body.innerHTML = html;
    el.hidden = false;
    root.classList.add('open');
    body.scrollTop = 0; // once it is laid out: a hidden box keeps the place the last sheet was left at
    document.body.style.overflow = 'hidden';
    H = el.getBoundingClientRect().height || 600;
    if (!isOpen) sp.set(H);
    isOpen = true;
    sp.to(0, { damping: 1, response: 0.38 });
    setTimeout(() => { const f = body.querySelector('[data-autofocus]') || el.querySelector('[data-close]'); f && f.focus({ preventScroll: true }); }, 60);
    if (opts.onOpen) opts.onOpen(body);
  }
  function close(velocity = 0) {
    if (!isOpen) return;
    isOpen = false;
    sp.to(H + 40, { damping: 1, response: 0.32, velocity, onDone: () => {
      if (isOpen) return;
      el.hidden = true; root.classList.remove('open'); body.innerHTML = '';
      document.body.style.overflow = '';
    } });
    if (onClose) { const f = onClose; onClose = null; f(); }
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  // Drag: the grab handle and head always drag; the body drags only when scrolled to the top and pulled down.
  let drag = null;
  el.addEventListener('pointerdown', (e) => {
    if (!isOpen || e.button > 0) return;
    const inBody = body.contains(e.target);
    if (inBody && (body.scrollTop > 0 || e.target.closest('input, textarea, select, button, a, label, .rail'))) return;
    sp.stop(); // grab it mid-flight: start from where it is now
    drag = { id: e.pointerId, y0: e.clientY, x0: e.clientX, base: sp.x, hist: [{ y: e.clientY, t: e.timeStamp }], live: false, inBody };
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = e.clientY - drag.y0;
    if (!drag.live) {
      if (Math.abs(dy) < 8 && Math.abs(e.clientX - drag.x0) < 8) return; // hysteresis
      if (Math.abs(e.clientX - drag.x0) > Math.abs(dy) || (drag.inBody && dy < 0)) { drag = null; return; }
      drag.live = true; el.setPointerCapture(e.pointerId);
    }
    drag.hist.push({ y: e.clientY, t: e.timeStamp });
    if (drag.hist.length > 12) drag.hist.shift();
    let y = drag.base + dy;
    if (y < 0) y = rubber(y, H);
    sp.x = y; apply(y);
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!d.live) return;
    const v = velocityOf(d.hist);
    const rest = sp.x + project(v);
    if (rest > H * 0.45 || v > 900) close(v);
    else sp.to(0, { damping: Math.abs(v) > 300 ? 0.8 : 1, response: 0.3, velocity: v });
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  scrim.addEventListener('click', () => close());
  el.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', (e) => {
    if (!isOpen) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    if (e.key === 'Tab') { // keep focus inside the dialog
      const f = $$('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])', el).filter((n) => !n.disabled && n.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  return { open, close, get isOpen() { return isOpen; }, body };
})();

/* ---------- Sliding indicator (tab bar, segmented controls) ---------- */
function slider(container, thumb, itemSel) {
  const sp = makeSpring((x) => { thumb.style.transform = `translateX(${x}px)`; });
  let first = true;
  return (active) => {
    const items = $$(itemSel, container);
    const t = active || items[0];
    if (!t || !container.offsetWidth) return;
    thumb.style.width = t.offsetWidth + 'px';
    const x = t.offsetLeft;
    if (first) { sp.set(x); first = false; } else sp.to(x, { damping: 1, response: 0.34 });
  };
}

/** Segmented control: buttons with data-seg values; returns a setter. */
function segmented(el, onChange) {
  if (!el.querySelector('.thumb')) el.insertAdjacentHTML('afterbegin', '<span class="thumb" aria-hidden="true"></span>');
  const move = slider(el, el.querySelector('.thumb'), 'button');
  const set = (val, fire = true) => {
    let sel;
    $$('button', el).forEach((b) => { const on = b.dataset.seg === val; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on) sel = b; });
    move(sel);
    if (fire && onChange) onChange(val);
  };
  el.setAttribute('role', 'tablist');
  $$('button', el).forEach((b) => { b.setAttribute('role', 'tab'); b.type = 'button'; });
  el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { set(b.dataset.seg); haptic(6); } });
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const bs = $$('button', el); const i = bs.indexOf(document.activeElement);
    const n = bs[(i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length];
    n.focus(); set(n.dataset.seg);
  });
  return set;
}

/* ---------- Analytics (demo): event names from the brief's taxonomy, kept on this device ---------- */
const EVENTS = [];
function track(name, props = {}) {
  EVENTS.unshift({ name, props, at: Date.now() });
  if (EVENTS.length > 60) EVENTS.pop();
  if (typeof onTrack === 'function') onTrack();
}
let onTrack = null;
