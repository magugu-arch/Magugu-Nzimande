(() => {
  'use strict';

  /* ======================================================================
     Utilities
     ====================================================================== */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => mqReduce.matches;
  const TZ = 'Africa/Johannesburg';
  const ic = (n, c = 'i') => `<svg class="${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const haptic = (p = 10) => { try { navigator.vibrate && navigator.vibrate(p); } catch (_) { /* unsupported */ } };
  const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const rid = (p, n = 4) => p + '-' + Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => ALPH[b % 32]).join('');
  const fmt = (t, o) => new Date(t).toLocaleDateString('en-GB', { timeZone: TZ, ...o });
  const dayShort = (t) => fmt(t, { weekday: 'short', day: 'numeric', month: 'short' });
  const dayLong = (t) => fmt(t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const hm = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ });
  const todayText = () => fmt(Date.now(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  document.addEventListener('touchstart', () => {}, { passive: true }); // enables :active on iOS

  /* ======================================================================
     Embedded photographs. Each is one CSS data URI (class .aNN), so it shows
     without JavaScript; the JSON manifest carries the metadata.
     ====================================================================== */
  const MANIFEST = JSON.parse($('#assetManifest').textContent);
  const A = Object.fromEntries(MANIFEST.assets.map((a) => [a.id, a]));
  const ph = (id, cls = '') => `<i class="ph a${id}${cls ? ` ${cls}` : ''}" role="img" aria-label="${esc(A[id].alt)}"></i>`;
  function assetURL(id) {
    const el = document.createElement('i');
    el.className = `a${id}`; el.hidden = true;
    document.body.append(el);
    const bg = getComputedStyle(el).backgroundImage;
    el.remove();
    const m = /^url\(["']?(.*?)["']?\)$/.exec(bg);
    return m ? m[1] : '';
  }

  /* ======================================================================
     Where the page runs: inside an embedding viewer, on a web server, or
     as a downloaded file. In a viewer, saves go through its downloads
     capability (plain download links do nothing there).
     ====================================================================== */
  const APP_URL = /^https?:/.test('__APP_URL__') ? '__APP_URL__' : '';
  const VIEWER_HOST = '__VIEWER_HOST__';
  const APP_FILE = 'Health_SA_One_Concept_App.html';
  const viewerAPI = () => (VIEWER_HOST ? window[VIEWER_HOST] : null);
  const inViewer = () => !!viewerAPI() && typeof viewerAPI().use === 'function';
  const isFileCopy = location.protocol === 'file:';
  let dlCap = null;
  const getDownloads = () => (inViewer() ? (dlCap || (dlCap = viewerAPI().use('downloads').catch(() => null))) : Promise.resolve(null));
  async function saveFile(filename, data, type) {
    if (inViewer()) {
      const d = await getDownloads();
      if (!d) { toast('Saving isn’t available here', 'Open the app in Safari or Chrome to save files.', 'info'); return false; }
      try { await d.save({ filename, data }); return true; } catch (e) {
        if (e && e.code === 'declined') return false;
        toast('Couldn’t save the file', (e && e.message) || 'Try again in a moment.', 'info');
        return false;
      }
    }
    const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  }

  /* ======================================================================
     Physics: springs (damping ratio + response), projection, rubber-band
     ====================================================================== */
  class Spring {
    constructor(x = 0, { damping = 1, response = 0.4, restDelta = 0.5 } = {}) {
      this.x = x; this.v = 0; this.target = x; this.restDelta = restDelta;
      this.config(damping, response);
      this.raf = 0; this.onUpdate = () => {}; this._rest = null;
      this._tick = this._tick.bind(this);
    }
    config(damping, response) {
      this.k = Math.pow((2 * Math.PI) / response, 2);
      this.c = (4 * Math.PI * damping) / response;
    }
    to(target, { velocity, damping, response, onRest } = {}) {
      this.target = target;
      if (velocity !== undefined) this.v = velocity;
      if (damping !== undefined || response !== undefined) this.config(damping ?? 1, response ?? 0.4);
      this._rest = onRest || null;
      if (reduced()) { this.set(target); const r = this._rest; this._rest = null; r && r(); return; }
      if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this._tick); }
    }
    _tick(now) {
      const dt = Math.min((now - this.last) / 1000, 1 / 30);
      this.last = now;
      const n = Math.max(1, Math.ceil(dt / 0.004));
      const h = dt / n;
      for (let i = 0; i < n; i++) {
        const a = -this.k * (this.x - this.target) - this.c * this.v;
        this.v += a * h;
        this.x += this.v * h;
      }
      if (Math.abs(this.x - this.target) < this.restDelta && Math.abs(this.v) < this.restDelta * 20) {
        this.x = this.target; this.v = 0; this.raf = 0;
        this.onUpdate(this.x);
        const r = this._rest; this._rest = null; r && r();
        return;
      }
      this.onUpdate(this.x);
      this.raf = requestAnimationFrame(this._tick);
    }
    set(x) { this.stop(); this.x = x; this.v = 0; this.target = x; this.onUpdate(x); }
    stop() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; }
  }
  const project = (v, d = 0.998) => ((v / 1000) * d) / (1 - d);
  const rubberband = (over, dim, c = 0.55) => (over * dim * c) / (dim + c * Math.abs(over));
  function velocity(hist) {
    const last = hist[hist.length - 1];
    const first = hist.find((p) => last.t - p.t <= 90) || hist[0];
    const dt = (last.t - first.t) / 1000;
    return dt > 0 ? (last.y - first.y) / dt : 0;
  }

  /* ======================================================================
     Sample data — a demo profile, kept on this device only, sent nowhere
     ====================================================================== */
  const KEY = 'health-sa-one-demo-v1';
  const FAC = {
    F1: { name: 'Demo Primary Healthcare Clinic', type: 'Clinic', img: '02', book: true },
    F2: { name: 'Example District Hospital', type: 'District hospital', img: '15', book: true },
    F3: { name: 'Sample Community Health Centre', type: 'Community health centre', img: '06', book: false },
    F4: { name: 'Demo Rural Clinic', type: 'Rural clinic', img: '10', book: false },
    F5: { name: 'Example Medicine Collection Point', type: 'Medicine collection point', img: '12', book: false },
    F6: { name: 'Sample Mobile Clinic Stop', type: 'Mobile clinic & outreach', img: '30', book: false },
  };
  const SVC = { primary: 'Primary care', maternal: 'Maternity & antenatal care', child: 'Child health & immunisation', chronic: 'Long-term conditions', mental: 'Mental health', pharmacy: 'Medicines', fp: 'Family planning' };
  const PEOPLE = {
    me: { name: 'Thandi Mokoena', first: 'Thandi', rel: 'You', ini: 'TM' },
    lerato: { name: 'Lerato Mokoena', first: 'Lerato', rel: 'Your daughter · 7', ini: 'LM' },
    nomsa: { name: 'Nomsa Mokoena', first: 'Nomsa', rel: 'Your mother · you help her', ini: 'NM' },
  };
  const LANGS = ['English', 'isiZulu', 'isiXhosa', 'Afrikaans', 'Sepedi', 'Setswana', 'Sesotho', 'Xitsonga', 'siSwati', 'Tshivenda', 'isiNdebele', 'South African Sign Language'];
  const ST = { ok: 'Confirmed', rcv: 'Request received', prog: 'In progress', act: 'Action required', na: 'Cancelled', done: 'Completed' };

  function seed() {
    return {
      v: 1,
      appts: [
        { id: 'A-1001', title: 'Primary care follow-up', who: 'me', fac: 'F1', at: '2026-12-17T09:30:00+02:00', status: 'ok', ref: 'DEMO-4821', reason: 'Follow-up visit', when: 'Weekday morning',
          hist: [['Request received', 'Mon 9 Nov 2026'], ['Confirmed by the clinic', 'Tue 10 Nov 2026']] },
        { id: 'A-1002', title: 'Immunisation visit · Lerato', who: 'lerato', fac: 'F1', at: '2026-12-22T10:00:00+02:00', status: 'act', ref: 'DEMO-5160', reason: 'Child immunisation', when: 'Weekday morning',
          hist: [['Request received', 'Wed 2 Dec 2026'], ['The clinic offered a time', 'Fri 4 Dec 2026'], ['Accept the time, or ask for another', 'Now']] },
        { id: 'A-1003', title: 'Outpatient review (referral)', who: 'me', fac: 'F2', at: null, status: 'prog', ref: 'DEMO-5307', reason: 'Referral from Demo Primary Healthcare Clinic', when: 'Set by the hospital',
          hist: [['Referral sent by your clinic', 'Thu 12 Nov 2026'], ['Received by the hospital', 'Sat 14 Nov 2026'], ['The hospital will set a date', 'Now']] },
      ],
      meds: [
        { id: 'M1', name: 'Repeat medicine A', status: 'ok', label: 'Ready to collect', where: 'F5', ref: 'DEMO-R-2210', step: 3 },
        { id: 'M2', name: 'Repeat medicine B', status: 'none', label: 'Last collected Mon 9 Nov 2026', where: 'F1', ref: null, step: -1 },
      ],
      inbox: [
        { id: 'G1', from: 'Example District Hospital', subject: 'Your referral was received', at: '2026-12-05T11:20:00+02:00', unread: true,
          body: 'The outpatient department has your referral from Demo Primary Healthcare Clinic. They will send you a date for your review. You don’t need to do anything now.' },
        { id: 'G2', from: 'Demo Primary Healthcare Clinic', subject: 'Your visit on 17 December is confirmed', at: '2026-11-10T14:05:00+02:00', unread: false,
          body: 'Your follow-up visit is confirmed for Thursday 17 December 2026 at 09:30. Bring your clinic card. If you can’t come, cancel in the app or tell reception so someone else can have the slot.' },
        { id: 'G3', from: 'Health SA One (concept)', subject: 'Welcome to your demo profile', at: '2026-11-02T09:00:00+02:00', unread: false,
          body: 'This is a sample inbox. In the live service, secure messages from facilities arrive here. WhatsApp, SMS and email would only tell you that a message is waiting — never what it says.' },
      ],
      cases: [],
      prep: {},
      chan: { push: true, wa: false, sms: true, email: false, quiet: true },
      prefs: { lang: 'English', ts: 'm', lowdata: false, theme: 'system' },
    };
  }
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const p = JSON.parse(raw); if (p && p.v === 1) return Object.assign(seed(), p); }
    } catch (_) { /* storage unavailable */ }
    return seed();
  }
  let S = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) { /* ignore */ } };
  const session = { unlocked: false }; // My Health asks again in every session; never stored

  /* ======================================================================
     Toasts
     ====================================================================== */
  function toast(title, body = '', icon = 'check') {
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `${ic(icon)}<div><strong>${esc(title)}</strong>${body ? `<span>${esc(body)}</span>` : ''}</div>`;
    $('#toasts').append(el);
    while ($('#toasts').children.length > 2) $('#toasts').firstElementChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 4400);
  }

  /* ======================================================================
     Sheet — spring-driven, interruptible, draggable with momentum projection
     ====================================================================== */
  const Sheet = (() => {
    const el = $('#sheet'), scrim = $('#scrim'), app = $('#app'), tabbar = $('#tabbar'), side = $('.side');
    const body = $('#sheetBody'), title = $('#sheetTitle');
    let open = false, mounted = false, h = 600, trigger = null, onClose = null;
    const y = new Spring(0, { damping: 1, response: 0.38, restDelta: 0.4 });
    const gap = () => (innerWidth >= 720 ? 24 : 0);
    const closedY = () => el.offsetHeight + gap() + 12;
    function render(v) {
      el.style.transform = `translate3d(0, ${v}px, 0)`;
      const p = clamp(1 - v / Math.max(1, h), 0, 1);
      scrim.style.opacity = (p * 0.5).toFixed(3);
      if (!reduced()) app.style.transform = p > 0.001 ? `scale(${(1 - 0.03 * p).toFixed(4)})` : '';
    }
    y.onUpdate = render;
    function unmount() {
      mounted = false;
      el.style.visibility = 'hidden';
      el.classList.remove('wide');
      scrim.classList.remove('on');
      app.style.transform = '';
      [app, tabbar, side].forEach((x) => x && (x.inert = false));
      body.innerHTML = '';
      act = null;
      const t = trigger; trigger = null;
      if (t && document.contains(t)) t.focus({ preventScroll: true });
      const cb = onClose; onClose = null; cb && cb();
    }
    let act = null;
    function show(html, opts = {}) {
      title.textContent = opts.title || '';
      body.innerHTML = html;
      body.scrollTop = 0;
      el.classList.toggle('wide', !!opts.wide);
      act = opts.act || null;
      if (!mounted) trigger = opts.trigger || document.activeElement;
      onClose = opts.onClose || null;
      el.style.visibility = 'visible';
      scrim.classList.add('on');
      app.style.transformOrigin = `50% ${scrollY + innerHeight / 2}px`;
      [app, tabbar, side].forEach((x) => x && (x.inert = true));
      h = closedY();
      if (!mounted) { y.set(h); mounted = true; } // otherwise carry on from the on-screen value
      open = true;
      y.to(0, { damping: 1, response: 0.38 });
      requestAnimationFrame(() => {
        const f = opts.focus ? $(opts.focus, el) : null;
        (f || $('#sheetClose')).focus({ preventScroll: true });
      });
    }
    function close(vel = 0, instant = false) {
      if (!open) return;
      open = false;
      h = closedY();
      // the page is usable again the moment the sheet starts to leave
      scrim.classList.remove('on');
      [app, tabbar, side].forEach((x) => x && (x.inert = false));
      if (instant) { y.set(h); unmount(); return; }
      y.to(h, { velocity: vel, damping: Math.abs(vel) > 250 ? 0.85 : 1, response: 0.32, onRest: () => { if (!open) unmount(); } });
    }
    // Drag: 1:1 from the grab point, rubber-band above the top, project on release.
    let drag = null;
    function down(e) {
      if (!open || (e.button !== undefined && e.button > 0) || e.target.closest('button, a, input, select, textarea')) return;
      y.stop();
      h = closedY();
      drag = { id: e.pointerId, y0: e.clientY, v0: y.x, hist: [{ t: e.timeStamp, y: e.clientY }] };
      e.currentTarget.setPointerCapture(e.pointerId);
      el.classList.add('dragging');
    }
    function move(e) {
      if (!drag || e.pointerId !== drag.id) return;
      let v = drag.v0 + (e.clientY - drag.y0);
      if (v < 0) v = -rubberband(-v, h);
      y.x = v; y.v = 0; render(v);
      drag.hist.push({ t: e.timeStamp, y: e.clientY });
      if (drag.hist.length > 8) drag.hist.shift();
    }
    function up(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const vy = velocity(drag.hist);
      drag = null;
      el.classList.remove('dragging');
      const projected = y.x + project(vy, 0.99);
      if (projected > h * 0.42 || vy > 900) { close(vy); haptic(8); }
      else y.to(0, { velocity: vy, damping: Math.abs(vy) > 300 ? 0.8 : 1, response: 0.3 });
    }
    [$('#sheetGrab'), $('#sheetHead')].forEach((g) => {
      g.addEventListener('pointerdown', down);
      g.addEventListener('pointermove', move);
      g.addEventListener('pointerup', up);
      g.addEventListener('pointercancel', up);
    });
    scrim.addEventListener('click', () => close());
    $('#sheetClose').addEventListener('click', () => close());
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { e.preventDefault(); close(); } });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const f = $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea, [tabindex]:not([tabindex="-1"])', el).filter((x) => x.getClientRects().length);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    body.addEventListener('click', (e) => {
      const t = e.target.closest('[data-act]');
      if (t && act && !t.disabled && t.getAttribute('aria-disabled') !== 'true') act(t.dataset.act, t, e);
      else if (t && t.getAttribute('aria-disabled') === 'true' && t.dataset.why) toast('Not available here', t.dataset.why, 'info');
    });
    body.addEventListener('input', (e) => { if (act && e.target.dataset.input) act('input:' + e.target.dataset.input, e.target, e); });
    return { show, close, isOpen: () => open, body };
  })();

  // shared sheet fragments
  const kv = (rows) => `<dl class="kv">${rows.filter(Boolean).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const pill = (s, text) => `<span class="pill ${s}">${esc(text || ST[s] || '')}</span>`;
  const bul = (items) => `<ul class="bul">${items.map((x) => `<li>${ic('check')}<span>${x}</span></li>`).join('')}</ul>`;
  const note = (text, cls = 'info', icon = 'info') => `<div class="note ${cls}">${ic(icon)}<div>${text}</div></div>`;
  const opt = (k, v, title, sub, checked, extra = '') => `<button type="button" class="opt press" role="radio" aria-checked="${checked}" data-act="pick" data-k="${k}" data-v="${esc(v)}"${extra}><span class="row-m"><strong>${esc(title)}</strong>${sub ? `<span>${esc(sub)}</span>` : ''}</span></button>`;
  const steps = (n, of) => `<div class="steps" aria-hidden="true">${Array.from({ length: of }, (_, i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div><p class="cap">Step ${n + 1} of ${of}</p>`;
  const tl = (hist) => `<ol class="tl">${hist.map(([what, when]) => {
    const c = when === 'Now' ? 'now' : when === 'Next' ? '' : 'done';
    return `<li class="${c}"><span class="dot">${c === 'done' ? ic('check', 'i sm') : ''}</span><div><strong>${esc(what)}</strong><span>${esc(when)}</span></div></li>`;
  }).join('')}</ol>`;
  function pickIn(group, el) {
    $$(`[data-act="pick"][data-k="${el.dataset.k}"]`, group).forEach((b) => b.setAttribute('aria-checked', String(b === el)));
  }

  /* ======================================================================
     Router — plain #names, which are also anchors when JavaScript is off
     ====================================================================== */
  const ROUTES = {
    home: { t: 'Home', tab: 'home', d: 0 }, 'find-care': { t: 'Find care', tab: 'find-care', d: 0 },
    appointments: { t: 'Appointments', tab: 'appointments', d: 0 }, 'my-health': { t: 'My Health', tab: 'my-health', d: 0 },
    more: { t: 'More', tab: 'more', d: 0 },
    medicines: { t: 'Medicines', tab: 'more', d: 1 }, messages: { t: 'Messages', tab: 'more', d: 1 }, family: { t: 'Family', tab: 'more', d: 1 },
    'health-info': { t: 'Health information', tab: 'more', d: 1 }, help: { t: 'Help & feedback', tab: 'more', d: 1 },
    'health-workers': { t: 'For health workers', tab: 'more', d: 1 }, about: { t: 'About this concept', tab: 'more', d: 1 },
    'image-library': { t: 'Image library', tab: 'more', d: 1 },
  };
  const BASE_TITLE = document.title;
  let current = null, prev = null, first = true;
  const scrollMem = {};
  const tr = new Spring(1, { damping: 1, response: 0.34, restDelta: 0.002 });

  function parseHash() {
    let h = decodeURIComponent(location.hash.replace(/^#/, ''));
    if (h.startsWith('s-')) h = h.slice(2);
    if (!h) return 'home';
    return ROUTES[h] ? h : null;
  }
  function route() {
    const r = parseHash();
    if (!r) return; // an in-page anchor, not a screen
    if (r === current) return;
    if (Sheet.isOpen()) Sheet.close(0, true);
    if (current) scrollMem[current] = scrollY;
    const was = current;
    const el = $(`#s-${r}`);
    const dir = was ? Math.sign(ROUTES[r].d - ROUTES[was].d) : 0;
    tr.stop();
    $$('.screen').forEach((s) => { s.classList.toggle('active', s === el); s.style.transform = ''; s.style.opacity = ''; });
    $$('[data-nav]').forEach((a) => (a.dataset.nav === r ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    $$('[data-tab]').forEach((a) => (a.dataset.tab === ROUTES[r].tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    document.title = r === 'home' ? BASE_TITLE : `${ROUTES[r].t} · Health SA One (concept)`;
    prev = was; current = r;
    // the back button names where it goes, like iOS
    $$('[data-back]', el).forEach((b) => {
      const to = prev && prev !== r ? prev : (b.getAttribute('href') || '#home').slice(1);
      b.lastChild.textContent = ROUTES[to] ? (ROUTES[to].t.length > 14 ? 'Back' : ROUTES[to].t) : 'Back';
    });
    window.scrollTo(0, dir < 0 ? scrollMem[r] || 0 : 0);
    RENDER[r] && RENDER[r]();
    if (r === 'appointments') SEG && SEG.refresh();
    onScroll();
    if (!first && !reduced()) {
      const dx = dir * 28, dy = dir ? 0 : 10;
      tr.onUpdate = (p) => {
        const done = p > 0.999;
        el.style.transform = done ? '' : `translate3d(${((1 - p) * dx).toFixed(2)}px,${((1 - p) * dy).toFixed(2)}px,0)`;
        el.style.opacity = done ? '' : (0.3 + 0.7 * p).toFixed(3);
      };
      tr.set(0);
      tr.to(1, { velocity: 0 });
    }
    if (!first) {
      const h1 = $('h1', el);
      if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
    }
    first = false;
  }
  const go = (r) => { if (location.hash === '#' + r) route(); else location.hash = r; };

  // translucent bar + compact title once the large title scrolls under the bar
  let scrollQueued = false;
  function onScroll() {
    scrollQueued = false;
    const el = current && $(`#s-${current}`);
    if (!el) return;
    const nav = $('.nav', el), h1 = $('.lt h1', el);
    const stuck = h1 ? h1.getBoundingClientRect().bottom < nav.getBoundingClientRect().bottom + 2 : scrollY > 8;
    nav.classList.toggle('stuck', stuck);
  }
  addEventListener('scroll', () => { if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(onScroll); } }, { passive: true });

  // Parallax where the browser has no scroll-driven animations (iOS 18 and earlier, older
  // Android): the same depth effect as styles.css, written to --py (photo layer, -1 to 1
  // across the frame's trip through the view) and --hy (hero text, 0 to 1 as the hero leaves)
  // once per frame while anything scrolls. Reads all positions first, then writes.
  if (!(window.CSS && CSS.supports && CSS.supports('animation-timeline: view()'))) {
    const PX = '.hero>.ph,.media>.ph,.figure>.ph,.fac>.ph,.lib-i>.ph,.sheet-body .ph.top';
    const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
    let pxQueued = false;
    const pxFrame = () => {
      pxQueued = false;
      if (reduced() || document.documentElement.classList.contains('lowdata')) return;
      const vw = innerWidth, vh = innerHeight, writes = [];
      for (const el of document.querySelectorAll(PX)) {
        const r = el.getBoundingClientRect();
        if (!r.height || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
        const p = el.closest('.hs') ? (vw - r.left) / (vw + r.width) : (vh - r.top) / (vh + r.height);
        writes.push([el, '--py', clamp(p * 2 - 1, -1, 1)]);
        const hero = el.parentElement.classList.contains('hero') && el.parentElement;
        if (hero) writes.push([hero, '--hy', clamp((-r.top / r.height - 0.1) / 0.8, 0, 1)]);
      }
      for (const [el, k, v] of writes) el.style.setProperty(k, v.toFixed(3));
    };
    const pxQueue = () => { if (!pxQueued) { pxQueued = true; requestAnimationFrame(pxFrame); } };
    document.addEventListener('scroll', pxQueue, { passive: true, capture: true });
    addEventListener('resize', pxQueue);
    addEventListener('hashchange', () => setTimeout(pxQueue, 60));
    document.addEventListener('click', () => setTimeout(pxQueue, 450));
    setTimeout(pxQueue, 60);
  }

  /* ======================================================================
     Rendering of the sample data
     ====================================================================== */
  const apptDate = (a) => (a.at ? new Date(a.at) : null);
  const upcoming = () => S.appts.filter((a) => a.status !== 'na');
  function apptRow(a) {
    const d = apptDate(a);
    const when = d ? `${dayShort(d)} · ${hm(d)}` : 'Date to be confirmed by the facility';
    return `<button class="row press" type="button" data-appt-detail="${a.id}"><span class="ico${a.who === 'me' ? '' : ' t4'}">${ic(a.who === 'me' ? 'cal' : 'users')}</span><span class="row-m"><strong>${esc(a.title)}</strong><span>${esc(when)} · ${esc(FAC[a.fac].name)}</span><span>${pill(a.status)}</span></span>${ic('chev', 'i chev')}</button>`;
  }
  function renderAppts() {
    const list = upcoming();
    $('#apptList').innerHTML = list.length ? list.map(apptRow).join('') : `<div class="row noico"><span class="row-m"><strong>No upcoming visits</strong><span>Request one, or walk in to any facility.</span></span></div>`;
    $$('[data-prep]').forEach((c) => { c.checked = !!S.prep[c.dataset.prep]; });
  }
  function renderHomeNext() {
    const next = upcoming().filter((a) => a.at && (a.status === 'ok' || a.status === 'act')).sort((a, b) => Date.parse(a.at) - Date.parse(b.at))[0];
    const box = $('#homeNext');
    if (!next) {
      box.innerHTML = `<div class="visit"><div class="visit-m"><h3>No visits booked</h3><span class="muted">Request an appointment, or walk in to any facility.</span></div></div><div class="card-actions"><button class="btn sm press js-only" type="button" data-request>Request an appointment</button></div>`;
      return;
    }
    const d = apptDate(next);
    const wd = fmt(d, { weekday: 'short' }).toUpperCase(), dd = fmt(d, { day: 'numeric' }), mm = fmt(d, { month: 'short' }).toUpperCase();
    box.innerHTML = `<div class="visit"><div class="date"><span>${wd}</span><strong>${dd}</strong><span>${mm}</span></div><div class="visit-m"><h3>${esc(next.title)}</h3><span class="muted">${esc(FAC[next.fac].name)} · ${hm(d)}</span>${pill(next.status)}</div></div><div class="card-actions"><a class="btn sm press" href="#appointments">Prepare for your visit</a><button class="btn sm secondary press js-only" type="button" data-appt-detail="${next.id}">Details</button></div>`;
  }
  function medRow(m) {
    const p = m.status === 'none' ? '' : pill(m.status, m.label);
    return `<button class="row press" type="button" data-med="${m.id}"><span class="ico t3">${ic('pill')}</span><span class="row-m"><strong>${esc(m.name)} <span class="pill demo">Sample</span></strong><span>${esc(m.status === 'none' ? m.label : FAC[m.where].name)}</span>${p ? `<span>${p}</span>` : ''}</span>${ic('chev', 'i chev')}</button>`;
  }
  const renderMeds = () => { $('#medList').innerHTML = S.meds.map(medRow).join(''); };
  function renderInbox() {
    $('#inbox').innerHTML = S.inbox.map((m) => `<button class="row press" type="button" data-msg="${m.id}"><span class="ico${m.unread ? ' t2' : ' t6'}">${ic(m.unread ? 'mail' : 'check')}</span><span class="row-m"><strong>${esc(m.subject)}</strong><span>${esc(m.from)} · ${esc(dayShort(m.at))}</span></span><span class="row-end">${m.unread ? pill('rcv', 'New') : ''}${ic('chev', 'i chev')}</span></button>`).join('');
    $$('[data-chan]').forEach((c) => { c.checked = !!S.chan[c.dataset.chan]; });
  }
  function renderFamily() {
    $('#famList').innerHTML = ['lerato', 'nomsa'].map((k) => {
      const p = PEOPLE[k];
      return `<button class="row press" type="button" data-fam="${k}"><span class="avatar" aria-hidden="true">${p.ini}</span><span class="row-m"><strong>${esc(p.name)}</strong><span>${esc(p.rel)}</span></span>${ic('chev', 'i chev')}</button>`;
    }).join('');
  }
  function renderCases() {
    $('#caseList').innerHTML = S.cases.length
      ? S.cases.map((c) => `<button class="row press" type="button" data-case="${c.id}"><span class="ico t5">${ic(c.kind === 'Call-back' ? 'phone' : 'mega')}</span><span class="row-m"><strong>${esc(c.kind)} · ${esc(c.ref)}</strong><span>${esc(c.about)} · ${esc(c.on)}</span><span>${pill('rcv', 'Received')}</span></span>${ic('chev', 'i chev')}</button>`).join('')
      : `<div class="row noico"><span class="row-m"><strong>Nothing sent yet</strong><span>Feedback and call-back requests you send appear here with a reference number.</span></span></div>`;
  }
  function renderHealth() {
    $('#healthLocked').hidden = session.unlocked;
    $('#healthOpen').hidden = !session.unlocked;
  }
  function updateGlobal() {
    const n = S.inbox.filter((m) => m.unread).length;
    const pillEl = $('#unreadPill');
    pillEl.hidden = !n; pillEl.textContent = `${n} new`;
    const u = $('#homeUpd');
    const latest = S.inbox.find((m) => m.unread);
    u.innerHTML = latest
      ? `<strong>You have a new secure update</strong><span>Open Messages to read it · ${esc(dayShort(latest.at))}</span>`
      : `<strong>No new updates</strong><span>Your secure messages are all read</span>`;
    renderHomeNext();
  }
  const RENDER = {
    home: updateGlobal, appointments: renderAppts, medicines: renderMeds, messages: renderInbox,
    family: renderFamily, help: renderCases, 'my-health': renderHealth,
  };
  const renderAll = () => { Object.values(RENDER).forEach((f) => f()); };

  /* ======================================================================
     Settings: language, text size, data saver, appearance
     ====================================================================== */
  function applyPrefs() {
    const r = document.documentElement, p = S.prefs;
    r.classList.toggle('ts-l', p.ts === 'l');
    r.classList.toggle('ts-xl', p.ts === 'xl');
    r.classList.toggle('lowdata', !!p.lowdata);
    if (p.theme === 'system') r.removeAttribute('data-theme'); else r.setAttribute('data-theme', p.theme);
    const ts = { m: 'standard text', l: 'large text', xl: 'extra-large text' }[p.ts];
    $('#dispSummary').textContent = `${p.lang} · ${ts} · ${p.lowdata ? 'photos off' : 'photos on'}`;
    SEG && requestAnimationFrame(() => SEG.refresh());
  }
  function openDisplay(trigger) {
    const p = S.prefs;
    const html = `
      <h3>Language</h3>
      <div class="opts" role="radiogroup" aria-label="Language">${LANGS.map((l) => opt('lang', l, l, l === 'English' ? 'Available in this concept' : 'Needs approved translation', p.lang === l)).join('')}</div>
      ${note('<strong>Every official language is planned</strong>Translations are written and approved by the Department before they go live. This concept is in English only, so choosing another language keeps the English text.')}
      <h3>Text size</h3>
      <div class="opts" role="radiogroup" aria-label="Text size">${opt('ts', 'm', 'Standard', '', p.ts === 'm')}${opt('ts', 'l', 'Large', '', p.ts === 'l')}${opt('ts', 'xl', 'Extra large', '', p.ts === 'xl')}</div>
      <h3>Data saver</h3>
      <div class="group"><label class="row"><span class="ico t6">${ic('leaf')}</span><span class="row-m"><strong>Hide photos</strong><span>Shows a short description instead. Uses less data.</span></span><span class="switch"><input type="checkbox" data-act="lowdata" ${p.lowdata ? 'checked' : ''} aria-label="Hide photos"><span></span></span></label></div>
      <h3>Appearance</h3>
      <div class="opts" role="radiogroup" aria-label="Appearance">${opt('theme', 'system', 'Match my phone', '', p.theme === 'system')}${opt('theme', 'light', 'Light', '', p.theme === 'light')}${opt('theme', 'dark', 'Dark', '', p.theme === 'dark')}</div>`;
    Sheet.show(html, {
      title: 'Language, text size & data', trigger,
      act(a, el) {
        if (a === 'pick') {
          pickIn(Sheet.body, el);
          const k = el.dataset.k, v = el.dataset.v;
          S.prefs[k] = v;
          if (k === 'lang' && v !== 'English') toast(`${v} is planned`, 'This concept keeps the English text until approved translations exist.', 'globe');
        } else if (a === 'lowdata') {
          S.prefs.lowdata = el.checked;
          toast(el.checked ? 'Photos hidden' : 'Photos shown', el.checked ? 'Pages load with less data.' : '', 'leaf');
        }
        save(); applyPrefs();
      },
    });
  }

  /* ======================================================================
     Sheets
     ====================================================================== */
  function openAboutConcept(trigger) {
    Sheet.show(`
      ${ph('01', 'top')}
      <p><strong>Health SA One is a working concept</strong> for a patient-facing “digital front door” to public health services, prepared for the National Department of Health by LegacyLeverage Creative Agency.</p>
      ${bul(['It is not an official Department of Health app or website, and nothing in it is connected to a Department system.', 'Names, facilities, visits, messages and figures are samples. Nothing you do here is sent anywhere — it stays on this device.', 'The heart monogram is a temporary concept mark, not a Government identity.'])}
      ${note('<strong>In an emergency</strong>Call <a href="tel:10177">10177</a> for an ambulance, or <a href="tel:112">112</a> from any mobile phone.', 'sos', 'alert')}
      <a class="btn secondary block press" href="#about" data-act="close">More about this concept</a>`, { title: 'About this concept', trigger, act(a) { if (a === 'close') Sheet.close(); } });
  }
  function openProfile(trigger) {
    Sheet.show(`
      <div class="card" style="display:flex;gap:14px;align-items:center"><span class="avatar" style="width:56px;height:56px;font-size:calc(1.125*var(--u))" aria-hidden="true">TM</span><div style="flex:1"><h3>Thandi Mokoena</h3><p class="small muted">Demo profile · not a real person or patient registration</p></div></div>
      <div class="group">
        <button class="row press" type="button" data-act="display"><span class="ico t6">${ic('globe')}</span><span class="row-m"><strong>Language, text size &amp; data</strong><span>${esc($('#dispSummary').textContent)}</span></span>${ic('chev', 'i chev')}</button>
        <a class="row press" href="#messages" data-act="nav"><span class="ico t2">${ic('bell')}</span><span class="row-m"><strong>How we contact you</strong><span>Channels and quiet hours</span></span>${ic('chev', 'i chev')}</a>
        <a class="row press" href="#family" data-act="nav"><span class="ico t4">${ic('users')}</span><span class="row-m"><strong>Family</strong><span>People you help</span></span>${ic('chev', 'i chev')}</a>
        <button class="row press" type="button" data-act="reset"><span class="ico t5">${ic('clock')}</span><span class="row-m"><strong>Reset the demo</strong><span>Puts the sample data back the way it started</span></span></button>
      </div>`, {
      title: 'Your profile', trigger,
      act(a) {
        if (a === 'display') openDisplay(trigger);
        else if (a === 'nav') Sheet.close();
        else if (a === 'reset') {
          S = seed(); save(); session.unlocked = false; applyPrefs(); renderAll(); Sheet.close();
          toast('Demo reset', 'The sample data is back to the start.', 'clock');
        }
      },
    });
  }
  function openSignIn(trigger) {
    Sheet.show(`
      ${ph('13', 'top')}
      <p>My Health holds your visits, results, referrals and care plans, so it asks you to confirm it’s you each time you open the app.</p>
      ${bul(['In the live service your identity is checked once, then linked to your existing patient registration. No new patient number is created.', 'After that, a passcode or your phone’s fingerprint or face unlock confirms it’s you.', 'This concept has no real sign-in. It never asks for an ID number or a password.'])}
      <button class="btn block press" type="button" data-act="go" id="demoSignIn">${ic('lock')}Continue with the demo profile</button>`, {
      title: 'Confirm it’s you', trigger, focus: '#demoSignIn',
      act(a) {
        if (a !== 'go') return;
        session.unlocked = true; renderHealth(); Sheet.close(); haptic(10);
        toast('My Health unlocked', 'Demo profile · for this session only.', 'lock');
      },
    });
  }
  function openAccess(trigger) {
    const rows = [
      ['You', 'Opened your visits', 'Today · this device'],
      ['Nurse · Demo Primary Healthcare Clinic', 'Opened your record during your visit', 'Thu 12 Nov 2026 · 10:14'],
      ['Records officer · Example District Hospital', 'Received your referral', 'Sat 14 Nov 2026 · 08:52'],
      ['Health SA One support', 'No access', 'Support staff can’t open health records'],
    ];
    Sheet.show(`
      <p>Every time someone opens or changes your record, it is logged. You can see who, what and when.</p>
      <div class="group">${rows.map(([who, what, when]) => `<div class="row"><span class="ico t6">${ic('eye')}</span><span class="row-m"><strong>${esc(who)}</strong><span>${esc(what)}</span><span>${esc(when)}</span></span></div>`).join('')}</div>
      <p class="cap">Sample entries.</p>
      <button class="btn secondary block press" type="button" data-act="report">Something looks wrong</button>`, {
      title: 'Who has seen your record', trigger,
      act() { Sheet.close(); toast('Report started (demo)', 'In the live app this goes to the facility’s information officer, with a reference number.', 'shield'); },
    });
  }

  // ---- Find care ----------------------------------------------------------
  const fq = { q: '', type: 'all', svc: 'all', step: false, book: false };
  function filterFac() {
    const words = fq.q.toLowerCase().split(/\s+/).filter(Boolean);
    let n = 0;
    $$('#facList .fac').forEach((el) => {
      const svcs = el.dataset.svc.split(' ');
      const hay = (el.textContent + ' ' + svcs.map((s) => SVC[s]).join(' ')).toLowerCase();
      const ok = words.every((w) => hay.includes(w)) && (fq.type === 'all' || el.dataset.type === fq.type)
        && (fq.svc === 'all' || svcs.includes(fq.svc)) && (!fq.step || el.dataset.step === '1') && (!fq.book || el.dataset.book === '1');
      el.hidden = !ok;
      if (ok) n++;
    });
    $('#facEmpty').hidden = n > 0;
    $('#facCount').textContent = `${n} sample ${n === 1 ? 'facility' : 'facilities'} · fictional names, not from the Master Health Facility List`;
  }
  function openFacility(id, trigger) {
    const f = FAC[id], el = $(`.fac[data-fac="${id}"]`);
    const svcs = el.dataset.svc.split(' ').map((s) => SVC[s]);
    Sheet.show(`
      ${ph(f.img, 'top')}
      <div><span class="pill demo">Fictional listing</span></div>
      <h3>${esc(f.type)}</h3>
      ${bul(svcs.map(esc))}
      ${kv([
        ['Access', el.dataset.step === '1' ? 'Step-free entrance (sample)' : 'Step-free access not recorded'],
        ['Appointments', f.book ? 'Takes requests through the app' : 'Not connected yet. Walk in, or phone the facility.'],
        ['Hours & contacts', 'From the verified facility register in the live app, with the date last checked'],
      ])}
      ${f.book ? `<button class="btn block press" type="button" data-act="book">${ic('cal')}Request an appointment here</button>` : note('<strong>Walk-ins are always welcome</strong>Facilities that aren’t connected can’t take requests through the app yet.')}`, {
      title: f.name, trigger,
      act(a) { if (a === 'book') openRequest(trigger, { fac: id }); },
    });
  }

  // ---- Appointment request ------------------------------------------------
  function openRequest(trigger, preset = {}) {
    const f = { step: 0, who: preset.who || null, fac: preset.fac || null, reason: null, when: null, note: '' };
    const STEPS = ['Who is the visit for?', 'Where would you like to go?', 'What is the visit for?', 'When suits you?', 'Check and send'];
    const REASONS = [['Follow-up visit', 'Your clinician asked you to come back'], ['Long-term condition review', 'Regular check for an ongoing condition'], ['Child immunisation', 'Road-to-Health visits and vaccines'], ['Antenatal visit', 'Care during pregnancy'], ['Family planning', 'Contraception and advice'], ['Something else', 'You can explain at reception']];
    const WHEN = [['Weekday morning', ''], ['Weekday afternoon', ''], ['Any time', ''], ['The first time available', '']];
    const ready = () => [f.who, f.fac, f.reason, f.when, true][f.step];
    function body() {
      let main = '';
      if (f.step === 0) main = `<div class="opts" role="radiogroup" aria-labelledby="flowH">${Object.entries(PEOPLE).map(([k, p]) => opt('who', k, p.name, p.rel, f.who === k)).join('')}</div>`;
      if (f.step === 1) main = `<div class="opts" role="radiogroup" aria-labelledby="flowH">${Object.entries(FAC).filter(([k]) => k !== 'F5').map(([k, x]) => opt('fac', k, x.name, x.book ? `${x.type} · takes requests` : 'Not connected yet — walk in or phone', f.fac === k, x.book ? '' : ` aria-disabled="true" data-why="${esc(x.name)} can’t take requests through the app yet. Walk in, or phone the facility."`)).join('')}</div>`;
      if (f.step === 2) main = `<div class="opts" role="radiogroup" aria-labelledby="flowH">${REASONS.map(([r, s]) => opt('reason', r, r, s, f.reason === r)).join('')}</div>
        <div><label class="lbl" for="rqNote">Anything reception should know? (optional)</label><textarea class="ta" id="rqNote" data-input="note" maxlength="160">${esc(f.note)}</textarea><p class="cap" style="margin-top:6px">Please don’t write health details here. You can tell the nurse at your visit.</p></div>`;
      if (f.step === 3) main = `<div class="opts" role="radiogroup" aria-labelledby="flowH">${WHEN.map(([w]) => opt('when', w, w, '', f.when === w)).join('')}</div>${note('<strong>The facility chooses the date and time</strong>You can accept it, or ask for another.')}`;
      if (f.step === 4) main = `${kv([['For', esc(PEOPLE[f.who].name)], ['Where', esc(FAC[f.fac].name)], ['Visit', esc(f.reason)], ['Preferred', esc(f.when)], f.note ? ['Note', esc(f.note)] : null])}${note('<strong>This is a request, not a booking</strong>It shows as “Request received” until the facility confirms a date and time.', 'info', 'info')}`;
      if (f.step === 5) {
        return `<div class="center"><div class="done-mark">${ic('check')}</div><h3 id="flowH" tabindex="-1" style="margin-top:10px;font-size:var(--fs-t3)">Request received</h3><p class="muted" style="margin-top:6px">Reference <strong>${esc(f.ref)}</strong>. This is not a booking yet. You’ll get a secure update in Messages when ${esc(FAC[f.fac].name)} confirms a date and time.</p></div>
          <div style="display:grid;gap:10px"><button class="btn block press" type="button" data-act="see">See your appointments</button><button class="btn secondary block press" type="button" data-act="close">Done</button></div>`;
      }
      return `${steps(f.step, 5)}<h3 id="flowH" tabindex="-1">${STEPS[f.step]}</h3>${main}
        <div style="display:flex;gap:10px">${f.step ? `<button class="btn secondary press" type="button" data-act="back">Back</button>` : ''}<button class="btn press" style="flex:1" type="button" data-act="next" id="flowNext" ${ready() ? '' : 'disabled'}>${f.step === 4 ? 'Send request' : 'Continue'}</button></div>`;
    }
    function show() {
      Sheet.show(body(), { title: 'Request an appointment', trigger, focus: '#flowH', act: handle });
    }
    function handle(a, el) {
      if (a === 'pick') {
        pickIn(Sheet.body, el); f[el.dataset.k] = el.dataset.v;
        const n = $('#flowNext'); if (n) n.disabled = !ready();
        return;
      }
      if (a === 'input:note') { f.note = el.value; return; }
      if (a === 'back') { f.step--; show(); return; }
      if (a === 'next') {
        if (!ready()) return;
        if (f.step === 4) {
          f.ref = rid('DEMO', 4);
          const p = PEOPLE[f.who];
          S.appts.unshift({ id: rid('A'), title: f.reason + (f.who === 'me' ? '' : ` · ${p.first}`), who: f.who, fac: f.fac, at: null, status: 'rcv', ref: f.ref, reason: f.reason, when: f.when,
            hist: [['Request received', todayText()], ['The facility confirms a date and time', 'Next']] });
          S.inbox.unshift({ id: rid('G'), from: FAC[f.fac].name, subject: 'We received your appointment request', at: new Date().toISOString(), unread: true,
            body: `Your request (${f.ref}) has reached ${FAC[f.fac].name}. It is not a booking yet. We’ll send another secure update when a date and time is confirmed.` });
          save(); renderAll(); haptic(12);
        }
        f.step++; show();
        return;
      }
      if (a === 'see') { Sheet.close(); go('appointments'); return; }
      if (a === 'close') Sheet.close();
    }
    if (f.who && f.step === 0) f.step = f.fac ? 2 : 1;
    else if (f.fac && f.step === 0) f.step = 0;
    show();
  }
  function icsFor(a) {
    const d = new Date(a.at), end = new Date(d.getTime() + 3600e3);
    const z = (t) => t.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Health SA One concept//EN', 'BEGIN:VEVENT', `UID:${a.id}-${a.ref}@health-sa-one.concept`, `DTSTAMP:${z(new Date())}`,
      `DTSTART:${z(d)}`, `DTEND:${z(end)}`, 'SUMMARY:Clinic visit', `LOCATION:${FAC[a.fac].name}`, `DESCRIPTION:Reference ${a.ref}. Sample event from the Health SA One concept.`, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  }
  function openAppt(id, trigger) {
    const a = S.appts.find((x) => x.id === id);
    if (!a) return;
    const d = apptDate(a);
    const acts = {
      ok: `<button class="btn block press" type="button" data-act="ics">${ic('cal')}Add to calendar</button><button class="btn secondary block press" type="button" data-act="change">Ask to change</button><button class="btn danger block press" type="button" data-act="cancel">Cancel this visit</button>`,
      act: `<button class="btn block press" type="button" data-act="accept">${ic('check')}Accept ${d ? esc(`${dayShort(d)} at ${hm(d)}`) : 'this time'}</button><button class="btn secondary block press" type="button" data-act="change">Ask for another time</button>`,
      rcv: `<button class="btn danger block press" type="button" data-act="cancel">Cancel this request</button>`,
      prog: `<p class="small muted">The hospital sets the date for referrals. You’ll get a secure update when it does.</p>`,
      na: '',
    }[a.status] || '';
    Sheet.show(`
      <div>${pill(a.status)}</div>
      ${kv([['For', esc(PEOPLE[a.who].name)], ['Where', esc(FAC[a.fac].name)], ['When', d ? esc(`${dayLong(d)} · ${hm(d)}`) : 'To be confirmed by the facility'], ['Visit', esc(a.reason)], ['Reference', `<strong>${esc(a.ref)}</strong>`]])}
      <h3>Progress</h3>${tl(a.hist)}
      <div style="display:grid;gap:10px">${acts}</div>
      <p class="cap">Sample visit. Calendar entries say only “Clinic visit”, so nothing private shows on a shared calendar or lock screen.</p>`, {
      title: a.title, trigger,
      act(x) {
        if (x === 'ics') { saveFile(`clinic-visit-${a.ref}.ics`, icsFor(a), 'text/calendar').then((ok) => ok && toast('Calendar file ready', 'Open it to add the visit to your calendar.', 'cal')); return; }
        if (x === 'accept') { a.status = 'ok'; a.hist = a.hist.filter((h) => h[1] !== 'Now').concat([['You accepted the time', todayText()]]); }
        else if (x === 'change') { a.status = 'rcv'; a.at = null; a.hist = a.hist.filter((h) => h[1] !== 'Now').concat([['You asked for another time', todayText()], ['The facility offers a new time', 'Next']]); }
        else if (x === 'cancel') {
          confirmSheet(a.status === 'rcv' ? 'Cancel this request?' : 'Cancel this visit?', 'The slot goes back to the facility for someone else. You can request a new visit at any time.', 'Cancel it', () => {
            a.status = 'na'; a.hist.push(['Cancelled by you', todayText()]); save(); renderAll();
            toast('Cancelled', `${a.title} · ${a.ref}`, 'close');
          }, trigger);
          return;
        }
        save(); renderAll(); Sheet.close();
        toast(x === 'accept' ? 'Time accepted' : 'Request sent', x === 'accept' ? 'Your visit is confirmed.' : 'The facility will offer another time.', x === 'accept' ? 'check' : 'clock');
      },
    });
  }
  function confirmSheet(title, text, cta, onYes, trigger) {
    Sheet.show(`<p>${esc(text)}</p><div style="display:grid;gap:10px"><button class="btn danger block press" type="button" data-act="yes">${esc(cta)}</button><button class="btn secondary block press" type="button" data-act="no">Keep it</button></div>`, {
      title, trigger, act(a) { Sheet.close(); if (a === 'yes') onYes(); },
    });
  }

  // ---- Medicines ----------------------------------------------------------
  const MED_STEPS = ['Repeat request received', 'Approved by your clinician', 'Prepared', 'Ready to collect', 'Collected'];
  function medHist(m) {
    return MED_STEPS.map((s, i) => [s, i < m.step ? 'Done' : i === m.step ? 'Now' : 'Next']);
  }
  function openMed(id, trigger) {
    const m = S.meds.find((x) => x.id === id);
    const tlHtml = `<ol class="tl">${medHist(m).map(([s, w]) => `<li class="${w === 'Done' ? 'done' : w === 'Now' ? 'now' : ''}"><span class="dot">${w === 'Done' ? ic('check', 'i sm') : ''}</span><div><strong>${esc(s)}</strong><span>${w === 'Now' ? 'Now' : w === 'Done' ? 'Done' : ''}</span></div></li>`).join('')}</ol>`;
    let html = `<p class="small muted">The name, dose and instructions come only from the prescribing system. This sample doesn’t show any.</p>`;
    if (m.step >= 0) {
      html += `<div>${pill(m.status, m.label)}</div>${kv([['Collect at', esc(FAC[m.where].name)], m.ref ? ['Reference', `<strong class="ref">${esc(m.ref)}</strong>`] : null])}<h3>Progress</h3>${tlHtml}`;
      if (m.step === 3) html += `<button class="btn block press" type="button" data-act="collected">${ic('check')}I’ve collected it</button>`;
    } else {
      html += `${kv([['Last collected', esc(m.label.replace('Last collected ', ''))], ['Usual place', esc(FAC[m.where].name)]])}
        ${note('<strong>A repeat request is not a prescription</strong>Your clinician decides whether it can be repeated, or asks you to come in first.')}
        <h3>Where would you like to collect?</h3>
        <div class="opts" role="radiogroup" aria-label="Collection point">${opt('where', 'F1', FAC.F1.name, 'Your clinic', m.where === 'F1')}${opt('where', 'F5', FAC.F5.name, 'Collection point', m.where === 'F5')}</div>
        <button class="btn block press" type="button" data-act="repeat">${ic('pill')}Request a repeat</button>`;
    }
    html += `<p class="cap">SMS and WhatsApp messages about medicines never name them.</p>`;
    Sheet.show(html, {
      title: m.name, trigger,
      act(a, el) {
        if (a === 'pick') { pickIn(Sheet.body, el); m.where = el.dataset.v; return; }
        if (a === 'collected') { m.step = 4; m.status = 'ok'; m.label = 'Collected'; }
        if (a === 'repeat') { m.step = 0; m.status = 'rcv'; m.label = 'Repeat request received'; m.ref = rid('DEMO-R', 4); }
        save(); renderMeds(); Sheet.close(); haptic(10);
        toast(a === 'repeat' ? 'Repeat request received' : 'Marked as collected', a === 'repeat' ? 'Waiting for your clinician. It isn’t approved yet.' : 'Thank you. Your clinic can see it was collected.', a === 'repeat' ? 'pill' : 'check');
      },
    });
  }

  // ---- Messages -----------------------------------------------------------
  function openMsg(id, trigger) {
    const m = S.inbox.find((x) => x.id === id);
    if (m.unread) { m.unread = false; save(); renderInbox(); updateGlobal(); }
    Sheet.show(`
      ${kv([['From', esc(m.from)], ['Received', esc(`${dayLong(m.at)} · ${hm(m.at)}`)]])}
      <p style="font-size:var(--fs-body);line-height:1.55">${esc(m.body)}</p>
      ${note('<strong>Replies aren’t part of this concept</strong>To talk to someone, use Help &amp; feedback.')}
      <a class="btn secondary block press" href="#help" data-act="close">Help &amp; feedback</a>`, { title: m.subject, trigger, act() { Sheet.close(); } });
  }
  const CHAN = {
    push: ['App notifications', 'Your lock screen shows only “You have a new secure update”.'],
    wa: ['WhatsApp', 'Reminders and information only. Never results, diagnoses or medicine names.'],
    sms: ['SMS', 'Short appointment notices only.'],
    email: ['Email', 'Receipts and longer instructions, without health details.'],
    quiet: ['Quiet hours', 'No reminders from 21:00 to 07:00.'],
  };

  // ---- Family -------------------------------------------------------------
  function openFam(k, trigger) {
    const p = PEOPLE[k];
    const rows = k === 'lerato'
      ? [['Relationship', 'Daughter · 7 years'], ['You can', 'Request visits, see immunisation reminders and visit summaries'], ['Set up at', 'Demo Primary Healthcare Clinic · Tue 3 Mar 2026']]
      : [['Relationship', 'Mother'], ['She lets you', 'Request visits and collect medicines for her'], ['She keeps private', 'Results and visit summaries'], ['Until', 'She stops it, in the app or at her clinic']];
    Sheet.show(`
      <div class="card" style="display:flex;gap:14px;align-items:center"><span class="avatar" style="width:52px;height:52px" aria-hidden="true">${p.ini}</span><div><h3>${esc(p.name)}</h3><p class="small muted">${esc(p.rel)} · sample person</p></div></div>
      ${kv(rows.map(([a, b]) => [a, esc(b)]))}
      ${k === 'lerato' ? note('<strong>As children grow</strong>Access is reviewed as a child gets older, in line with the law on consent. The facility sets it, not the app.') : note('<strong>Her choice</strong>Nomsa decides what you can see and do. Every action you take for her is recorded in her access log.')}
      <button class="btn block press" type="button" data-act="book">${ic('cal')}Request a visit for ${esc(p.first)}</button>`, {
      title: p.first, trigger, act() { openRequest(trigger, { who: k }); },
    });
  }
  function openAddFamily(trigger) {
    let kind = null;
    function show(done) {
      Sheet.show(done ? `
        <p>Relationships are checked in person, never by the app alone.</p>
        ${bul(kind === 'child'
          ? ['Visit any connected facility with your child.', 'Staff will tell you which proof of the relationship they need.', 'Once it’s recorded, your child appears here.']
          : ['Visit a connected facility together, or ask them to approve you in their own app.', 'They choose exactly what you can see and do.', 'They can stop it at any time.'])}
        <button class="btn block press" type="button" data-act="close">Got it</button>` : `
        <h3 id="flowH" tabindex="-1">Who would you like to help?</h3>
        <div class="opts" role="radiogroup" aria-labelledby="flowH">${opt('kind', 'child', 'My child', 'A child in your care', false)}${opt('kind', 'adult', 'An adult who asked me to help', 'For example, an older parent', false)}</div>
        <button class="btn block press" type="button" data-act="next" id="flowNext" disabled>Continue</button>`, {
        title: 'Add a family member', trigger, focus: done ? null : '#flowH',
        act(a, el) {
          if (a === 'pick') { pickIn(Sheet.body, el); kind = el.dataset.v; $('#flowNext').disabled = false; }
          else if (a === 'next') show(true);
          else Sheet.close();
        },
      });
    }
    show(false);
  }

  // ---- My Health records --------------------------------------------------
  const REC = {
    visits: ['Visits', () => `
      <div class="group">
        <div class="row"><span class="ico">${ic('building')}</span><span class="row-m"><strong>Primary care visit · Thu 12 Nov 2026</strong><span>Demo Primary Healthcare Clinic</span><span>Summary released to you: follow-up booked for 17 December. Referral sent to Example District Hospital.</span></span></div>
        <div class="row"><span class="ico">${ic('building')}</span><span class="row-m"><strong>Primary care visit · Mon 7 Sep 2026</strong><span>Demo Primary Healthcare Clinic</span><span>Summary released to you: next visit in three months.</span></span></div>
      </div>
      <p class="cap">Source: Demo clinic system (sample) · last updated Thu 12 Nov 2026 · 11:02</p>`],
    results: ['Results', () => `<div class="empty"><strong>No results released to you</strong>Results appear only after the lab and your clinician release them, with a contact for questions. If you’re waiting for one, ask your clinic.</div>${ph('16', 'top')}`],
    vaccines: ['Vaccinations', () => `<div class="empty"><strong>Not connected yet</strong>Vaccination records would come from the Department’s immunisation records once they are connected. Until then, your clinic card and Road-to-Health booklet are the record.</div>`],
    referrals: ['Referrals', () => `<h3>Outpatient review · Example District Hospital</h3>${tl([['Referral written by your clinic', 'Thu 12 Nov 2026'], ['Received by the hospital', 'Sat 14 Nov 2026'], ['The hospital will set a date', 'Now']])}<p class="cap">Source: referral system (sample) · last updated Sat 14 Nov 2026</p>`],
    careplan: ['Care plans', () => `<div class="empty"><strong>No care plan shared with you</strong>Care plans appear only when your clinician shares one, with a contact for questions.</div>${ph('07', 'top')}`],
    allergies: ['Allergies', () => `<div class="empty"><strong>Not connected yet</strong>Ask your clinic to check what they have recorded. Tell every nurse or doctor about allergies, even if they’re in your record.</div>`],
    docs: ['Documents', () => `<div class="empty"><strong>No documents shared with you</strong>Letters and referral notes your facility shares would appear here.</div>`],
  };
  function openRec(k, trigger) { const [t, f] = REC[k]; Sheet.show(f(), { title: t, trigger }); }

  // ---- Health information topics ------------------------------------------
  const TOPICS = {
    pregnancy: ['Pregnancy & new babies', '20', ['When to start antenatal care, and what happens at each visit', 'Getting ready for the birth', 'Care for you and your baby after the birth', 'Signing up for MomConnect messages'], 'maternal'],
    child: ['Child health & immunisation', '18', ['Road-to-Health visits and what is checked', 'The immunisation schedule, with reminders for your child', 'Growth and development', 'When to take a child to the clinic'], 'child'],
    chronic: ['Long-term conditions', '31', ['Living with high blood pressure, diabetes and other ongoing conditions', 'Follow-up visits and repeat medicines', 'Working with your clinician on a care plan'], 'chronic'],
    mental: ['Mental health & wellbeing', '27', ['Recognising when you or someone close needs support', 'Confidential routes to someone who can help', 'Support for carers and families'], 'mental'],
    hivtb: ['HIV, TB & STI services', '26', ['Private testing and where to get it', 'Starting and staying on treatment', 'Your right to confidentiality'], 'primary'],
    srh: ['Sexual & reproductive health', '35', ['Family planning and contraception choices', 'Confidential advice at your clinic', 'Services for young people'], 'fp'],
    community: ['Community health', '25', ['What community health workers do', 'Health talks and outreach in your area', 'Home visits for people who can’t travel'], 'primary'],
    access: ['Access for everyone', '33', ['South African Sign Language and other languages', 'Step-free access and support at facilities', 'Bringing someone to help you'], 'primary'],
    primary: ['Your clinic visit', '24', ['What to bring', 'How registration and waiting work', 'Your rights and how to give feedback'], 'primary'],
  };
  function openTopic(k, trigger) {
    const [t, img, items, svc] = TOPICS[k];
    Sheet.show(`
      ${ph(img, 'top')}
      <h3>In the live app, this page covers</h3>
      ${bul(items.map(esc))}
      ${k === 'pregnancy' ? note('<strong>MomConnect</strong>The Department’s maternal and child health messaging service. Health SA One would link to it, so no one enrols twice.') : ''}
      ${k === 'mental' ? note('<strong>In crisis or in danger?</strong>Call <a href="tel:10177">10177</a> or <a href="tel:112">112</a>, or go to the nearest hospital emergency unit.', 'sos', 'alert') : ''}
      ${note('<strong>Structure only</strong>Health information is written and clinically approved by the Department, with a named owner, approval date and review date on every page. This concept shows no clinical advice.')}
      <a class="btn block press" href="#find-care" data-act="find" data-svc="${svc}">${ic('pin')}Find a facility for this</a>`, {
      title: t, trigger,
      act(a, el) {
        if (a !== 'find') return;
        fq.svc = el.dataset.svc; $('#facSvc').value = fq.svc; filterFac(); Sheet.close();
      },
    });
  }

  // ---- Help ---------------------------------------------------------------
  function openCallback(trigger) {
    const f = { topic: null, time: null };
    Sheet.show(`
      <h3 id="flowH" tabindex="-1">What is it about?</h3>
      <div class="opts" role="radiogroup" aria-labelledby="flowH">${['Appointments', 'Medicines', 'Getting my records', 'Using the app'].map((x) => opt('topic', x, x, '', false)).join('')}</div>
      <h3>When can we call?</h3>
      <div class="opts" role="radiogroup" aria-label="When can we call?">${['Morning', 'Afternoon'].map((x) => opt('time', x, x, '', false)).join('')}</div>
      ${kv([['We’ll call', '07• ••• 4821 (demo profile)']])}
      <p class="small muted">Support officers explain the next step. They don’t give medical advice over the phone.</p>
      <button class="btn block press" type="button" data-act="send" id="flowNext" disabled>${ic('phone')}Ask for a call-back</button>`, {
      title: 'Ask for a call-back', trigger, focus: '#flowH',
      act(a, el) {
        if (a === 'pick') { pickIn(Sheet.body, el); f[el.dataset.k] = el.dataset.v; $('#flowNext').disabled = !(f.topic && f.time); return; }
        if (a !== 'send') return;
        const ref = rid('CB', 4);
        S.cases.unshift({ id: ref, ref, kind: 'Call-back', about: `${f.topic} · ${f.time}`, on: todayText(), text: '' });
        save(); renderCases(); Sheet.close(); haptic(10);
        toast('Call-back requested (demo)', `Reference ${ref}. No call will come — this is a concept.`, 'phone');
      },
    });
  }
  function openWhatsApp(trigger) {
    Sheet.show(`
      ${ph('19', 'top')}
      ${bul(['Find a facility, check how services work, and get reminders.', 'Ask a question and be handed to a person when you need one.', 'Results, diagnoses, HIV or TB status and medicine names are never sent on WhatsApp. They stay in the app, behind your sign-in.'])}
      <h3>What a reminder looks like</h3>
      <div class="lock" style="background:#0B2B27"><div class="banner"><span class="mark"><svg viewBox="0 0 64 64" aria-hidden="true"><use href="#mark"/></svg></span><div><strong>Health SA One</strong><span>Reminder: you have a visit on Thu 17 Dec. Open the app for details. Reply STOP to opt out.</span></div></div></div>
      ${note('<strong>No number yet</strong>The official WhatsApp number would be published here once the Department approves the channel.')}`, { title: 'WhatsApp help', trigger });
  }
  function openUSSD(trigger) {
    Sheet.show(`
      <p>USSD menus work on any phone, without data or a smartphone.</p>
      <div class="card" style="font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:600;font-size:var(--fs-sub);line-height:1.7;background:var(--sunk)">Health SA One<br>1. Find a facility<br>2. My appointments<br>3. Medicine collection<br>4. Health information<br>5. Talk to someone</div>
      ${note('<strong>Short code to be assigned</strong>The dial code would be published once it is approved. Sample menu only.')}`, { title: 'USSD on any phone', trigger });
  }
  function openFeedback(trigger) {
    const f = { step: 0, kind: null, fac: null, text: '', anon: false };
    const KINDS = [['Compliment', 'Something went well'], ['Complaint', 'Something went wrong'], ['Suggestion', 'An idea to make things better'], ['About this app', 'Something in Health SA One']];
    function body() {
      if (f.step === 3) {
        return `<div class="center"><div class="done-mark">${ic('check')}</div><h3 id="flowH" tabindex="-1" style="margin-top:10px;font-size:var(--fs-t3)">Thank you — received</h3><p class="muted" style="margin-top:6px">Reference <strong>${esc(f.ref)}</strong>. It goes to ${f.fac === 'none' ? 'the Health SA One team' : esc(FAC[f.fac].name) + ' and its district office'}. You can follow it under Help &amp; feedback.</p></div><button class="btn block press" type="button" data-act="close">Done</button>`;
      }
      const ready = [f.kind, f.fac, f.text.trim().length >= 10][f.step];
      let main = '';
      if (f.step === 0) main = `<div class="opts" role="radiogroup" aria-labelledby="flowH">${KINDS.map(([k, s]) => opt('kind', k, k, s, f.kind === k)).join('')}</div>`;
      if (f.step === 1) main = `<div class="opts" role="radiogroup" aria-labelledby="flowH">${Object.entries(FAC).map(([k, x]) => opt('fac', k, x.name, x.type, f.fac === k)).join('')}${opt('fac', 'none', 'Not about a facility', 'For example, the app itself', f.fac === 'none')}</div>`;
      if (f.step === 2) main = `<div><label class="lbl" for="fbText">What happened?</label><textarea class="ta" id="fbText" data-input="text" maxlength="600">${esc(f.text)}</textarea><p class="cap" style="margin-top:6px">Kept separate from your health record. Please leave out health details you don’t need to share.</p></div>
        <div class="group"><label class="row"><span class="row-m"><strong>Keep my name from the facility</strong><span>Only the complaints office sees who you are</span></span><span class="switch"><input type="checkbox" data-act="anon" ${f.anon ? 'checked' : ''} aria-label="Keep my name from the facility"><span></span></span></label></div>`;
      const H = ['What would you like to tell us?', 'Which facility is it about?', 'Tell us more'];
      return `${steps(f.step, 3)}<h3 id="flowH" tabindex="-1">${H[f.step]}</h3>${main}<div style="display:flex;gap:10px">${f.step ? '<button class="btn secondary press" type="button" data-act="back">Back</button>' : ''}<button class="btn press" style="flex:1" type="button" data-act="next" id="flowNext" ${ready ? '' : 'disabled'}>${f.step === 2 ? 'Send' : 'Continue'}</button></div>`;
    }
    function show() { Sheet.show(body(), { title: 'Feedback', trigger, focus: '#flowH', act: handle }); }
    function handle(a, el) {
      const n = () => $('#flowNext');
      if (a === 'pick') { pickIn(Sheet.body, el); f[el.dataset.k] = el.dataset.v; n().disabled = false; return; }
      if (a === 'input:text') { f.text = el.value; n().disabled = f.text.trim().length < 10; return; }
      if (a === 'anon') { f.anon = el.checked; return; }
      if (a === 'back') { f.step--; show(); return; }
      if (a === 'next') {
        if (f.step === 2) {
          f.ref = rid('FB', 4);
          S.cases.unshift({ id: f.ref, ref: f.ref, kind: f.kind, about: f.fac === 'none' ? 'Health SA One' : FAC[f.fac].name, on: todayText(), text: f.text, anon: f.anon });
          save(); renderCases(); haptic(12);
        }
        f.step++; show(); return;
      }
      if (a === 'close') Sheet.close();
    }
    show();
  }
  function openCase(id, trigger) {
    const c = S.cases.find((x) => x.id === id);
    Sheet.show(`<div>${pill('rcv', 'Received')}</div>${kv([['Type', esc(c.kind)], ['About', esc(c.about)], ['Sent', esc(c.on)], ['Reference', `<strong>${esc(c.ref)}</strong>`], c.kind !== 'Call-back' ? ['Your name', c.anon ? 'Kept from the facility' : 'Shared with the facility'] : null])}
      ${c.text ? `<p>${esc(c.text)}</p>` : ''}${tl([['Received', c.on], [c.kind === 'Call-back' ? 'A support officer calls you' : 'The facility responds', 'Next']])}<p class="cap">Demo record. Nothing was sent.</p>`, { title: c.ref, trigger });
  }

  // ---- Image library ------------------------------------------------------
  function openAsset(id, trigger) {
    const a = A[id];
    Sheet.show(`
      <i class="ph a${id} top" role="img" aria-label="${esc(a.alt)}" style="aspect-ratio:${a.width}/${a.height};background-size:contain;background-position:center;background-color:var(--sunk)"></i>
      ${kv([['Asset', `ASSET ${id}`], ['Title', esc(a.title)], ['Used in', esc(a.use)], ['Original', `${a.srcWidth} × ${a.srcHeight} px · ${esc(a.source)}`], ['Embedded', `${a.width} × ${a.height} px WebP · ${(a.bytes / 1024).toFixed(0)} KB · camera metadata removed`]])}
      <div style="display:grid;gap:10px"><button class="btn block press" type="button" data-act="save">${ic('download')}Save this image</button><button class="btn secondary block press" type="button" data-act="meta">Save all image details (JSON)</button></div>`, {
      title: a.title, trigger, wide: true,
      async act(x) {
        if (x === 'meta') { saveFile('health-sa-one-image-metadata.json', JSON.stringify(MANIFEST, null, 2), 'application/json'); return; }
        try {
          const blob = await (await fetch(assetURL(id))).blob();
          if (await saveFile(`health-sa-one-asset-${id}.webp`, blob, 'image/webp')) toast('Image saved', `ASSET ${id}`, 'download');
        } catch (_) { toast('Couldn’t save the image', 'Try again from the app link in your browser.', 'info'); }
      },
    });
  }

  /* ======================================================================
     Get the app: link, WhatsApp share, download of the single-file app
     ====================================================================== */
  function setupGetApp() {
    const msg = `Health SA One — a concept app for public health services (sample data, not an official service)${APP_URL ? `\n${APP_URL}` : ''}`;
    $('#waShare').href = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    $$('[data-app-link]').forEach((e) => { e.hidden = !APP_URL; });
    if (APP_URL) $('#appLink').textContent = APP_URL;
    $('#dlApp').hidden = isFileCopy;
  }
  async function downloadApp(btn) {
    const label = btn.innerHTML, noteText = $('#dlNote').textContent;
    btn.disabled = true;
    $('#dlNote').textContent = 'Preparing…';
    try {
      const res = await fetch(inViewer() ? APP_FILE : location.href.split('#')[0]);
      if (!res.ok) throw new Error(String(res.status));
      const blob = new Blob([await res.blob()], { type: 'text/html' });
      if (await saveFile(APP_FILE, blob, 'text/html')) toast('App file ready', 'Open it in Chrome or Safari, or send it on WhatsApp as a document.', 'download');
    } catch (_) {
      toast('Couldn’t prepare the download', 'Open the app link in your browser and try again.', 'info');
    } finally { btn.disabled = false; btn.innerHTML = label; $('#dlNote').textContent = noteText; }
  }
  function copyAppLink() {
    const code = $('#appLink');
    const selectIt = () => {
      const r = document.createRange(); r.selectNodeContents(code);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      toast('Link selected', 'Copy the highlighted link.', 'info');
    };
    try { navigator.clipboard.writeText(APP_URL).then(() => toast('Link copied', 'Paste it into WhatsApp or your browser.', 'check'), selectIt); } catch (_) { selectIt(); }
  }

  /* ======================================================================
     Segmented control (Upcoming / Past) with a spring-driven thumb
     ====================================================================== */
  const SEG = (() => {
    const root = $('.seg');
    if (!root) return null;
    const thumb = $('.seg-thumb', root), btns = $$('button', root);
    const sx = new Spring(0, { damping: 1, response: 0.32 }), sw = new Spring(0, { damping: 1, response: 0.32 });
    sx.onUpdate = (v) => { thumb.style.transform = `translate3d(${v - 3}px,0,0)`; };
    sw.onUpdate = (v) => { thumb.style.width = `${v}px`; };
    let cur = 0;
    function place(instant) {
      const b = btns[cur];
      if (!b.offsetWidth) return;
      if (instant) { sx.set(b.offsetLeft); sw.set(b.offsetWidth); } else { sx.to(b.offsetLeft); sw.to(b.offsetWidth); }
    }
    function select(i, instant) {
      cur = i;
      btns.forEach((b, j) => { b.setAttribute('aria-selected', String(j === i)); b.tabIndex = j === i ? 0 : -1; });
      $('#apptUp').hidden = i !== 0;
      $('#apptPast').classList.toggle('on', i === 1);
      place(instant);
    }
    btns.forEach((b, i) => {
      b.addEventListener('click', () => select(i));
      b.addEventListener('keydown', (e) => {
        const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!d) return;
        e.preventDefault();
        const n = (cur + d + btns.length) % btns.length; select(n); btns[n].focus();
      });
    });
    select(0, true);
    return { refresh: () => place(true) };
  })();

  /* ======================================================================
     Events
     ====================================================================== */
  // press feedback on touch-down, not on release
  document.addEventListener('pointerdown', (e) => {
    const p = e.target.closest('.press, .btn');
    if (!p || p.disabled) return;
    p.classList.add('down');
    const up = () => { p.classList.remove('down'); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  addEventListener('pointermove', (e) => { if (e.buttons === 0) return; $$('.down').forEach((d) => { if (!d.contains(e.target)) d.classList.remove('down'); }); }, { passive: true });

  document.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('#sheet')) return; // handled by the sheet
    const skip = t.closest('.skip');
    if (skip) { e.preventDefault(); $('#main').focus(); return; }
    const back = t.closest('[data-back]');
    if (back && prev && prev !== current) { e.preventDefault(); history.back(); return; }
    let x;
    if ((x = t.closest('[data-sheet]'))) {
      e.preventDefault();
      ({ display: openDisplay, profile: openProfile, signin: openSignIn, access: openAccess, 'about-concept': openAboutConcept, addfamily: openAddFamily,
        callback: openCallback, whatsapp: openWhatsApp, ussd: openUSSD, feedback: openFeedback })[x.dataset.sheet]?.(x);
      return;
    }
    if ((x = t.closest('[data-request]'))) { e.preventDefault(); openRequest(x); return; }
    if ((x = t.closest('[data-fac]'))) { openFacility(x.dataset.fac, x); return; }
    if ((x = t.closest('[data-appt-detail]'))) { openAppt(x.dataset.apptDetail, x); return; }
    if ((x = t.closest('[data-med]'))) { openMed(x.dataset.med, x); return; }
    if ((x = t.closest('[data-msg]'))) { openMsg(x.dataset.msg, x); return; }
    if ((x = t.closest('[data-fam]'))) { openFam(x.dataset.fam, x); return; }
    if ((x = t.closest('[data-rec]'))) { openRec(x.dataset.rec, x); return; }
    if ((x = t.closest('[data-topic]'))) { openTopic(x.dataset.topic, x); return; }
    if ((x = t.closest('[data-case]'))) { openCase(x.dataset.case, x); return; }
    if ((x = t.closest('[data-asset]'))) { e.preventDefault(); openAsset(x.dataset.asset, x); return; }
    if (t.closest('[data-signout]')) { session.unlocked = false; renderHealth(); window.scrollTo(0, 0); toast('Signed out of My Health', 'On this device. Your records stay private.', 'lock'); return; }
    if ((x = t.closest('[data-toast="location"]'))) { toast('Location isn’t used in this concept', 'The live app would ask first, and use it only to sort facilities by distance.', 'pin'); return; }
    if ((x = t.closest('.chip[data-type]'))) {
      fq.type = x.dataset.type;
      $$('[data-type].chip').forEach((c) => c.setAttribute('aria-pressed', String(c === x)));
      filterFac(); return;
    }
    if ((x = t.closest('#facStep, #facBook'))) {
      const on = x.getAttribute('aria-pressed') !== 'true';
      x.setAttribute('aria-pressed', String(on));
      fq[x.id === 'facStep' ? 'step' : 'book'] = on; filterFac(); return;
    }
    if (t.closest('#copyLink')) { copyAppLink(); return; }
    if ((x = t.closest('#dlApp'))) { downloadApp(x); return; }
  });
  $('#facQ').addEventListener('input', (e) => { fq.q = e.target.value; filterFac(); });
  $('#facSvc').addEventListener('change', (e) => { fq.svc = e.target.value; filterFac(); });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.prep) { S.prep[t.dataset.prep] = t.checked; save(); if (t.checked) haptic(6); return; }
    if (t.dataset.chan) {
      S.chan[t.dataset.chan] = t.checked; save();
      const [name, what] = CHAN[t.dataset.chan];
      toast(`${name} ${t.checked ? 'on' : 'off'}`, t.checked ? what : '', t.checked ? 'bell' : 'close');
    }
  });

  /* ======================================================================
     Boot
     ====================================================================== */
  (function greet() {
    const hr = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: TZ }).format(new Date()));
    $('#greet').textContent = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
    $('#today').textContent = fmt(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' });
  })();
  setupGetApp();
  if ('__PWA__' === 'on' && /^https?:$/.test(location.protocol) && !inViewer() && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  applyPrefs();
  renderAll();
  route();
  addEventListener('hashchange', route);
  addEventListener('resize', () => { SEG && SEG.refresh(); onScroll(); });
})();
