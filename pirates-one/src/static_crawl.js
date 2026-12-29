// Record what every tap in the app leads to. Used by static_app.js; see the notes there.
//
// The real app runs in a headless browser. From each screen's opening state the recorder taps every
// control, notes the result (another screen, a sheet, a changed screen, a message) and carries on from
// each new state it finds. Taps on controls that are new on a screen are followed first, so a flow such
// as "book a moment, approve it, show it" is recorded to its end before combinations of unrelated
// controls use up the budget.
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');

// A tap on a control that is new on a screen costs nothing; a tap on one that was already there costs 1.
// Everything up to `cost` is recorded, nearest first, until the time or the state budget runs out.
// cost: taps on controls that were already there (a detour). saves: how many things done and kept before
// only what is new on the screen is still tried; past that, a tap does what it did earlier (see the end).
const LIMIT = { depth: 16, cost: 1, saves: 1, statesPerView: 500, states: 5000, secs: 600 };

/* ---------- In the page ---------- */
const HELPER = (cfg) => {
  // "Random" references that depend only on what is saved at the moment they are made: the first booking
  // made from the same saved state gets the same reference, whichever way the screen was reached
  let seed = 0x9E3779B9, seededFor = null, drawn = 0;
  const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
  Math.random = rnd;
  try {
    crypto.getRandomValues = (a) => {
      const saved = localStorage.getItem('pirates-one:v1') || '';
      if (saved !== seededFor) { seededFor = saved; drawn = 0; }
      let h = 0x811C9DC5; for (let i = 0; i < saved.length; i++) { h ^= saved.charCodeAt(i); h = Math.imul(h, 0x01000193); }
      seed = ((h ^ Math.imul(++drawn, 0x9E3779B1)) >>> 0) || 1;
      for (let i = 0; i < 4; i++) rnd();
      for (let i = 0; i < a.length; i++) a[i] = Math.floor(rnd() * 256);
      return a;
    };
  } catch (_) { /* keep the real one */ }
  // The tap-through is signed in to a sample account, the same on every screen
  try { localStorage.clear(); localStorage.setItem('pirates-one:v1', JSON.stringify({ account: { name: 'Spoko', email: '', id: 'SUP-7K2MQ', created: cfg.T0 } })); } catch (_) { /* nothing stored */ }
  // Sharing and copying need scripts: let the app take its own "not available here" path
  for (const k of ['share', 'clipboard']) { try { Object.defineProperty(Navigator.prototype, k, { value: undefined, configurable: true }); } catch (_) { /* fixed */ } }
  try { document.execCommand = () => false; } catch (_) { /* fixed */ }

  // A clock the recorder winds by hand: timers fire in order, at once, and the same way every time
  let now = cfg.T0; const RealDate = Date; const timers = new Map(); let seq = 1;
  // The time of day stands still, so a stamp reads the same on every walk; timers still run
  class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(cfg.T0); } static now() { return cfg.T0; } }
  window.Date = FakeDate;
  try { Object.defineProperty(performance, 'now', { value: () => now - cfg.T0, configurable: true }); } catch (_) { /* fixed */ }
  window.setTimeout = (fn, ms, ...a) => { const id = seq++; timers.set(id, { at: now + Math.max(0, +ms || 0), fn, a }); return id; };
  window.setInterval = (fn, ms, ...a) => { const id = seq++; const every = Math.max(1, +ms || 0); timers.set(id, { at: now + every, fn, a, every }); return id; };
  window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
  window.requestAnimationFrame = (fn) => window.setTimeout(() => fn(now - cfg.T0), 16);
  window.cancelAnimationFrame = window.clearTimeout;
  const errors = [];
  window.addEventListener('error', (e) => errors.push(String(e.message)));

  let lastToast = '';
  document.addEventListener('DOMContentLoaded', () => {
    const t = document.getElementById('toast');
    if (t) new MutationObserver(() => { if (t.classList.contains('show') && t.textContent) lastToast = t.textContent; })
      .observe(t, { childList: true, characterData: true, subtree: true, attributes: true });
  });

  // Sample details for the fields a form needs. A page without scripts cannot read what is typed.
  const SAMPLE = { acName: 'Spoko', upCap: 'Scarves up at the final whistle', plTravel: '150', plFood: '120' };
  const FROM_PLACEHOLDER = ['bkName', 'bkSeat'];
  const TICK_FIRST = ['bkOk', 'bkGuard', 'upOwn', 'upAgree'];
  const hash = (str) => {          // cyrb53
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  };

  // The recorder's own marks are not part of what a screen says
  const bare = (html) => html.replace(/ data-njc="\d+"/g, '');

  const filled = new WeakMap();
  const H = {
    async run(ms) {
      const end = now + ms;
      for (let n = 0; n < 20000; n++) {
        let best = null, bid = 0;
        for (const [id, t] of timers) if (t.at <= end && (!best || t.at < best.at || (t.at === best.at && id < bid))) { best = t; bid = id; }
        if (!best) break;
        now = Math.max(now, best.at);
        if (best.every) best.at += best.every; else timers.delete(bid);
        try { best.fn(...best.a); } catch (e) { errors.push(String(e && e.message || e)); }
        await null; await null; await null;
      }
      now = end;
    },
    sheetOpen() { const r = document.getElementById('sheetRoot'), s = document.getElementById('sheet'); return !!(r && s && r.classList.contains('open') && !s.hidden); },
    view() { return document.querySelector('main > .view.on'); },
    root() { return H.sheetOpen() ? document.getElementById('sheetBody') : H.view(); },
    list(root) {
      const out = [];
      root.querySelectorAll('[data-njc]').forEach((e) => e.removeAttribute('data-njc'));
      for (const el of root.querySelectorAll('button, a[href], input, select, textarea, label[for], [data-act]')) {
        if (!el.getClientRects().length) continue;
        const tag = el.tagName; const o = {}; let kind;
        if (tag === 'INPUT') {
          const t = (el.type || 'text').toLowerCase();
          if (t === 'file' || t === 'hidden') continue;
          kind = t === 'checkbox' || t === 'radio' ? 'check' : 'text';
        } else if (tag === 'TEXTAREA') kind = 'text';
        else if (tag === 'SELECT') { kind = 'select'; o.opts = [...el.options].map((p) => [p.value, p.text]); o.val = el.value; }
        else if (tag === 'LABEL') { const t = document.getElementById(el.htmlFor); if (!t || t.type !== 'file') continue; kind = 'file'; }
        else if (tag === 'A') {
          const h = el.getAttribute('href') || '';
          if (h.startsWith('#')) { kind = !el.dataset.act && /^#[a-z]+$/.test(h) ? 'hash' : 'btn'; o.href = h; } else kind = 'ext';
        } else kind = el.disabled || el.getAttribute('aria-disabled') === 'true' ? 'off' : 'btn';
        o.text = (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
        // What makes this the same control on another version of the screen: what it is and says, not whether it is on
        o.sig = hash([kind, tag, o.text, el.id, o.href || '', JSON.stringify(el.dataset)].join('|'));
        if (el.getAttribute('aria-pressed') === 'true' || el.getAttribute('aria-selected') === 'true' || el.checked === true) o.on = 1;
        const i = out.length; el.setAttribute('data-njc', i); out.push({ i, kind, ...o });
      }
      return out;
    },
    // The markup as it stands, with what was typed and ticked written into it, and motion leftovers taken out
    ser(root) {
      const c = root.cloneNode(true);
      const a = root.querySelectorAll('input, textarea, select'), b = c.querySelectorAll('input, textarea, select');
      a.forEach((el, k) => {
        const d = b[k];
        if (el.tagName === 'INPUT') {
          const t = el.type;
          if (t === 'checkbox' || t === 'radio') { if (el.checked) d.setAttribute('checked', ''); else d.removeAttribute('checked'); }
          else if (t !== 'file') { if (el.value) d.setAttribute('value', el.value); else d.removeAttribute('value'); }
        } else if (el.tagName === 'TEXTAREA') d.textContent = el.value;
        else [...el.options].forEach((p, n) => { if (p.selected) d.options[n].setAttribute('selected', ''); else d.options[n].removeAttribute('selected'); });
      });
      c.querySelectorAll('.thumb, .countdown').forEach((t) => t.remove());
      // Class lists the way they are written, whatever order they were switched on in
      c.querySelectorAll('[class]').forEach((e) => { const v = (e.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean); if (v.length) e.setAttribute('class', v.join(' ')); else e.removeAttribute('class'); });
      c.querySelectorAll('.reveal, .in, [style*="--rd"]').forEach((e) => {
        e.classList.remove('reveal', 'in'); e.style.removeProperty('--rd');
        if (!e.getAttribute('style')) e.removeAttribute('style');
        if (!e.getAttribute('class')) e.removeAttribute('class');
      });
      return c.innerHTML;
    },
    snap() {
      const view = H.view();
      const o = { view: view.id.replace(/^v-/, ''), ctrls: H.list(view), sheet: null, toast: lastToast };
      o.html = H.ser(view);
      const off = document.getElementById('offlineBar');
      o.off = off && !off.hidden ? off.textContent.trim() : '';
      o.pk = hash(bare(o.html) + '|' + o.off);
      const bar = document.getElementById('appbar');
      o.bar = { cls: bar.className, title: document.getElementById('hdrTitle').innerHTML, back: !document.getElementById('backBtn').hidden };
      if (H.sheetOpen()) {
        const b = document.getElementById('sheetBody');
        o.sheet = { title: document.getElementById('sheetTitle').textContent, ctrls: H.list(b), html: H.ser(b) };
        o.sheet.sk = hash(o.sheet.title + '|' + bare(o.sheet.html));
      }
      // What the app has saved: two screens with the same saved state differ only in how they are being viewed
      o.mk = hash(localStorage.getItem('pirates-one:v1') || '');
      if (errors.length) o.errors = errors.slice();
      return o;
    },
    key() {
      const view = H.view();
      const off = document.getElementById('offlineBar');
      const pk = hash(bare(H.ser(view)) + '|' + (off && !off.hidden ? off.textContent.trim() : ''));
      const sk = H.sheetOpen() ? hash(document.getElementById('sheetTitle').textContent + '|' + bare(H.ser(document.getElementById('sheetBody')))) : '';
      return view.id + '|' + pk + '|' + sk;
    },
    fill() {
      let n = 0;
      const put = (el, v) => { if (el && !el.value && v && el.getClientRects().length) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); n++; } };
      for (const id in SAMPLE) put(document.getElementById(id), SAMPLE[id]);
      // A sample name follows the example the form is showing: change what is being booked and it changes too
      for (const id of FROM_PLACEHOLDER) {
        const el = document.getElementById(id);
        if (!el || !el.placeholder || !el.getClientRects().length || el.value === el.placeholder) continue;
        if (!el.value || filled.get(el) === el.value) { el.value = el.placeholder; filled.set(el, el.value); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); n++; }
      }
      const ask = document.getElementById('askQ'), chip = document.querySelector('[data-act="askChip"]');
      if (ask && chip) put(ask, chip.dataset.q);
      // A booking and a shared photo both need a picture; take the sample one
      const note = document.getElementById('bkPhotoNote');
      if (note && /^No photo yet/.test(note.textContent)) { document.getElementById('bkSample').click(); n++; }
      const prev = document.getElementById('upPrev');
      if (prev && !prev.classList.contains('p041')) { document.getElementById('upSample').click(); n++; }
      return n;
    },
    async settle() {
      await H.run(700);
      if (H.fill()) await H.run(300);
      let prev = H.key();
      for (let k = 0; k < 90; k++) {
        await H.run(1500);
        const cur = H.key();
        if (cur === prev) break;
        prev = cur;
      }
    },
    act(step) {
      const root = H.root();
      if (step === 'X') { document.querySelector('#sheet [data-close]').click(); return true; }
      const idx = typeof step === 'object' ? step.i : step;
      H.list(root);
      const el = root.querySelector(`[data-njc="${idx}"]`);
      if (!el) return false;
      if (typeof step === 'object') { el.value = step.val; el.dispatchEvent(new Event('change', { bubbles: true })); return true; }
      if (el.tagName === 'BUTTON' && el.type === 'submit' && el.form) {
        for (const id of TICK_FIRST) { const c = document.getElementById(id); if (c && !c.checked && el.form.contains(c)) c.click(); }
      }
      el.click();
      return true;
    },
    /**
     * Walk to a state, then try taps from it one after another. A tap that changes nothing, or that only
     * moves its own mark and moves it back when tapped again, leaves the state as it was, so the next tap
     * can be tried on the same load. The first tap that changes the screen ends the run.
     */
    async tryMany(steps, tries) {
      await H.settle();
      for (let k = 0; k < steps.length; k++) { lastToast = ''; if (!H.act(steps[k])) return { lost: true, at: k, done: [] }; await H.settle(); }
      const pre = H.key(); const done = [];
      const marks = (h) => h.replace(/ aria-(?:pressed|selected)="(?:true|false)"/g, ' aria-p').replace(/ checked=""/g, '').replace(/ selected=""/g, '');
      const both = () => bare(H.ser(H.view())) + '|' + (H.sheetOpen() ? document.getElementById('sheetTitle').textContent + bare(H.ser(document.getElementById('sheetBody'))) : '');
      const before = both();
      const on = (el) => !!el && (el.getAttribute('aria-pressed') === 'true' || el.getAttribute('aria-selected') === 'true');
      for (let n = 0; n < tries.length; n++) {
        lastToast = '';
        sessionStorage.setItem('nj-at', '1');
        const idx = typeof tries[n] === 'object' ? -1 : tries[n];
        const wasSheet = H.sheetOpen();
        H.list(H.root());
        const wasOn = idx >= 0 && on(H.root().querySelector(`[data-njc="${idx}"]`));
        if (!H.act(tries[n])) { done.push({ lost: true }); continue; }
        await H.settle();
        if (H.key() === pre && !lastToast) { done.push({ noop: 1 }); continue; }
        const after = both();
        if (!lastToast && typeof tries[n] !== 'object' && marks(after) === marks(before) && H.key().split('|')[0] === pre.split('|')[0]) {
          const count = (h) => (h.match(/ aria-pressed="true"/g) || []).length;
          const multi = count(after) !== count(before) || / checked=""/.test(after) !== / checked=""/.test(before) || (after.match(/ checked=""/g) || []).length !== (before.match(/ checked=""/g) || []).length;
          done.push({ toggle: 1, multi });
          // An independent mark flips back; one of a set does not: then this load cannot go on
          H.act(tries[n]); await H.settle();
          if (H.key() === pre) continue;
          return { pre, done };
        }
        const s = H.snap();
        // One of a row of choices became the chosen one and nothing was saved: a way of viewing the screen
        if (idx >= 0 && !wasSheet && !s.sheet && !s.toast && !wasOn) {
          const el = H.view().querySelector(`[data-njc="${idx}"]`);
          if (on(el)) s.pick = [...el.parentElement.children].map((ch) => s.ctrls[+ch.getAttribute('data-njc')]).filter(Boolean).map((c) => c.sig);
        }
        done.push({ snap: s });
        return { pre, done };
      }
      return { pre, done };
    },
    /** Walk a path of taps from the opening state; `from` is the first step still to take. */
    async walk(steps, from) {
      if (!from) await H.settle();
      let pre = null;
      for (let k = from || 0; k < steps.length; k++) {
        if (k === steps.length - 1) pre = H.key();
        lastToast = '';
        sessionStorage.setItem('nj-at', String(k + 1));
        if (!H.act(steps[k])) return { lost: true, at: k };
        await H.settle();
      }
      const s = H.snap(); s.pre = pre; return s;
    },
  };
  window.__nj = H;
};

/**
 * Record the app. Returns { views, base, bars, panes, sheets, states, toasts, perView, stats }.
 *   pane  : one version of one screen { id, view, html, ctrls }
 *   sheet : one version of one sheet { id, title, html, ctrls }
 *   state : pane + optional sheet + optional message; `T` maps a control to what it leads to:
 *           { to: state } | { toggle, multi } | { noop } | { note } (not recorded: say so when tapped)
 */
async function crawl(src, { verbose = false, limit = {} } = {}) {
  const L = { ...LIMIT, ...limit };
  const WORKERS = Math.max(2, Math.min(8, os.cpus().length));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p1-static-'));
  // A copy without the embedded photographs and fonts loads in a fraction of the time; the markup is the same
  const light = path.join(tmp, 'light.html');
  fs.writeFileSync(light, src.replace(/url\(data:(?:image|font)\/[a-z0-9+-]+;base64,[^)]+\)/g, 'none'));
  const browser = await chromium.launch();
  const T0 = Math.floor(Date.now() / 60000) * 60000 + 1000;
  const t0 = Date.now();
  const stats = { loads: 0, taps: 0, lost: 0, capped: 0, mismatch: 0, shared: 0, fallback: 0, ownTick: 0, forgets: 0, unrecorded: 0, errors: [] };

  // One page per worker, loaded afresh for every walk
  const idle = []; let made = 0; let serial = 0;
  async function withPage(fn) {
    let page = idle.pop();
    if (!page) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
      await ctx.addInitScript(HELPER, { T0 });
      page = await ctx.newPage(); made++;
    }
    try { return await fn(page); } finally { idle.push(page); }
  }
  /** From a fresh start, walk `steps`, then try each of `tries` while the state holds. */
  const tryMany = (steps, tries) => withPage(async (page) => {
    stats.loads++;
    await page.goto(`file://${light}?${++serial}#${steps[0]}`);
    try { return await page.evaluate(([s, t]) => window.__nj.tryMany(s, t), [steps.slice(1), tries]); } catch (e) {
      // The app reloaded itself (resetting the demo does): what stands after the reload is the result
      await page.waitForLoadState('load');
      const snap = await page.evaluate(() => window.__nj.walk([], 0));
      return { pre: null, done: [{ snap }] };
    }
  });

  const panes = new Map(), states = new Map(), byId = [], toasts = new Map(), perView = {}, bars = {}, sheetVars = new Map();
  const multiset = (ctrls) => { const m = new Map(); for (const c of ctrls) m.set(c.sig, (m.get(c.sig) || 0) + 1); return m; };
  /** Indices of the controls on `now` that `before` did not have. */
  function freshOf(now, before) {
    if (!before) return new Set(now.map((c) => c.i));
    const m = multiset(before); const out = new Set();
    for (const c of now) { const n = m.get(c.sig) || 0; if (n) m.set(c.sig, n - 1); else out.add(c.i); }
    return out;
  }
  const explorable = (c) => c.kind === 'btn' || c.kind === 'check' || c.kind === 'select';
  const pickSigs = new Set();     // controls known to choose a way of viewing
  const sigLevel = {};            // per screen: the fewest saves after which a control has been seen
  const pending = [];             // sheets opened over a view choice, to be folded onto the screen's own version
  function addState(pane, sv, toast, mk, depth, steps, cost, from, pick, before) {
    const key = pane.key + '|' + (sv ? sv.key : '') + '|' + toast;
    const had = states.get(key);
    const saves = from ? from.saves + (from.mk !== mk ? 1 : 0) : 0;
    if (had) { const core = had.core || had; if (cost < core.cost) core.cost = cost; if (saves < core.saves) core.saves = saves; return had; }
    const st = { id: byId.length, key, pane, sheet: sv || null, toast: -1, mk, saves, depth, path: steps, cost, T: {}, core: null, fresh: null, left: null, parent: from ? from.id : -1, root: null, picks: null, alias: null };
    byId.push(st); states.set(key, st); perView[pane.view].states++;
    if (toast) {
      if (!toasts.has(toast)) toasts.set(toast, toasts.size);
      st.toast = toasts.get(toast);
      st.core = addState(pane, sv, '', mk, depth, steps, cost, from, pick, before);   // the same screen without the message carries the taps
      return st;
    }
    const ctrls = sv ? sv.ctrls : pane.ctrls;
    // In a sheet every control is part of the task in hand: none of them counts as a detour
    // (`before`: the screen the tap was made on, when that is not the screen `from` stands on)
    st.fresh = sv ? new Set(ctrls.map((c) => c.i)) : freshOf(ctrls, before ? before.pane.ctrls : from ? from.pane.ctrls : null);
    // A view choice: the same screen seen another way. Only what the choice brought with it is tried here;
    // every other control does what it does on the screen it is a view of.
    if (pick && !sv && from && !from.sheet && from.mk === mk && from.pane.view === pane.view) { st.root = from.root || from; st.picks = new Set(pick); for (const g of pick) pickSigs.add(g); }
    st.left = [];
    for (const c of ctrls) {
      if (st.root && !st.fresh.has(c.i)) continue;
      if (c.kind === 'btn' || c.kind === 'check') st.left.push({ c, step: c.i });
      else if (c.kind === 'select') for (const [val] of c.opts) if (val !== c.val) st.left.push({ c, step: { i: c.i, val } });
    }
    if (!sv) {
      pane.plain = st;
      const seen = sigLevel[pane.view];
      for (const c of ctrls) if (!(seen.get(c.sig) <= saves)) seen.set(c.sig, saves);
    }
    // A sheet opened from a view choice belongs over the screen itself: the choice is let go when the sheet opens
    if (sv && from && from.root && !from.sheet && from.pane === pane && from.mk === mk) { pending.push({ st, root: from.root, sv, jobs: st.left }); st.left = []; }
    return st;
  }
  /** The state a walk ended in, or null when a limit says it cannot be kept. */
  function land(snap, depth, steps, cost, from) {
    const pv = perView[snap.view];
    const pkey = snap.view + '|' + snap.pk;
    let pane = panes.get(pkey);
    const skey = snap.sheet ? snap.sheet.sk : '';
    const isNew = !states.has(pkey + '|' + skey + '|' + snap.toast);
    if (isNew && (pv.states >= L.statesPerView || byId.length >= L.states)) { stats.capped++; return null; }
    if (!pane) {
      pane = { id: panes.size, key: pkey, pk: snap.pk, view: snap.view, html: snap.html, ctrls: snap.ctrls, off: snap.off, plain: null };
      panes.set(pkey, pane); pv.panes++;
      if (!bars[snap.view]) bars[snap.view] = snap.bar;
    }
    let sv = null;
    if (snap.sheet) {
      sv = sheetVars.get(skey);
      if (!sv) { sv = { id: sheetVars.size, key: skey, sk: skey, title: snap.sheet.title, html: snap.sheet.html, ctrls: snap.sheet.ctrls, known: new Map() }; sheetVars.set(skey, sv); }
    }
    const st = addState(pane, sv, snap.toast, snap.mk, depth, steps, cost, from, snap.pick);
    // A sheet over a screen that is new: the screen by itself is one "close" further on
    // (what is new on it is judged against the screen the tap was made on, not against itself under the sheet)
    if (sv && !pane.plain) addState(pane, null, '', snap.mk, depth + 1, [...steps, 'X'], cost, st.core || st, null, from && from.pane !== pane ? from : null);
    return st;
  }

  const views = [...src.matchAll(/<section class="view" id="v-([a-z]+)"/g)].map((m) => m[1]);
  for (const v of views) { perView[v] = { panes: 0, states: 0 }; sigLevel[v] = new Map(); }
  const base = {};
  const firsts = await Promise.all(views.map((v) => withPage(async (page) => {
    await page.goto(`file://${light}?${++serial}#${v}`);
    return page.evaluate(() => window.__nj.walk([], 0));
  })));
  views.forEach((v, k) => {
    const s = firsts[k];
    if (s.view !== v) throw new Error(`asked for ${v}, got ${s.view}`);
    if (s.errors) throw new Error(`page errors on ${v}: ${s.errors.join('; ')}`);
    base[v] = land(s, 0, [v], 0, null).id;
  });

  const stepKey = (step) => (typeof step === 'object' ? step.i + '=' + step.val : String(step));
  const put = (st, j, r) => { if (typeof j.step === 'object') { (st.T[j.c.i] = st.T[j.c.i] || { sel: {} }).sel[j.step.val] = r; } else st.T[j.c.i] = r; };
  /** Note what a tap led to. Inside a sheet, a result that stays inside the sheet holds over any screen. */
  function record(st, j, res, cost) {
    stats.taps++;
    let r;
    if (res.lost) { stats.lost++; r = { note: 1 }; }
    else if (res.noop) r = { noop: 1 };
    else if (res.toggle) r = { toggle: 1, multi: !!res.multi };
    else {
      const snap = res.snap;
      if (snap.errors) for (const e of snap.errors) if (!stats.errors.includes(e)) stats.errors.push(e);
      const to = land(snap, st.depth + 1, [...st.path, j.step], cost, st);
      r = to ? { to: to.id } : { note: 1 };
      if (to && st.sheet && to.sheet && to.pane === st.pane && to.toast < 0) st.sheet.known.set(stepKey(j.step), { sv: to.sheet });
    }
    if (st.sheet && (r.noop || r.toggle)) st.sheet.known.set(stepKey(j.step), r);
    put(st, j, r);
  }
  /** What is already known about a tap in this sheet, from the same sheet over another screen. */
  function shared(st, j, cost) {
    const k = st.sheet && st.sheet.known.get(stepKey(j.step));
    if (!k) return false;
    stats.shared++;
    if (k.sv) {
      const isNew = !states.has(st.pane.key + '|' + k.sv.key + '|');
      if (isNew && (perView[st.pane.view].states >= L.statesPerView || byId.length >= L.states)) { stats.capped++; put(st, j, { note: 1 }); return true; }
      put(st, j, { to: addState(st.pane, k.sv, '', st.mk, st.depth + 1, [...st.path, j.step], cost, st, null).id });
    } else put(st, j, k);
    return true;
  }

  // A small pool: several walks at once
  let running = 0; const waiting = [];
  const pool = (fn) => new Promise((res, rej) => {
    const run = () => { running++; fn().then(res, rej).finally(() => { running--; if (waiting.length) waiting.shift()(); }); };
    if (running < WORKERS) run(); else waiting.push(run);
  });
  // New to the screen, and not something an earlier, simpler state of the screen already had
  const novel = (st, c) => st.fresh.has(c.i) && (st.sheet || st.saves === 0 || !(sigLevel[st.pane.view].get(c.sig) < st.saves));
  const costOf = (st, job) => st.cost + (novel(st, job.c) || pickSigs.has(job.c.sig) ? 0 : 1);
  const allowed = (st, job) => { const c = costOf(st, job); return c <= L.cost && (c === st.cost || st.saves < L.saves); };
  const rank = (st, job) => st.saves * 10 + costOf(st, job);
  const spent = () => (Date.now() - t0) / 1000 > L.secs;

  /** Try a state's pending taps of one cost, as many per load as the page allows. */
  async function explore(st, jobs, cost) {
    let todo = jobs;
    while (todo.length && !spent()) {
      const out = await tryMany(st.path, todo.map((j) => j.step));
      if (out.lost) { for (const j of todo) record(st, j, { lost: true }, cost); return; }
      if (out.pre && out.pre !== 'v-' + st.pane.view + '|' + st.pane.pk + '|' + (st.sheet ? st.sheet.sk : '')) { stats.mismatch += todo.length; for (const j of todo) put(st, j, { note: 1 }); return; }
      out.done.forEach((res, n) => record(st, todo[n], res, cost));
      todo = todo.slice(out.done.length);
    }
    for (const j of todo) st.left.push(j);       // out of time: these stay unrecorded
  }

  for (let round = 0; !spent(); round++) {
    // The cheapest taps still to try: new controls before old ones, short paths before long ones
    // Fold a sheet opened over a view choice onto the same sheet over the screen itself, once that exists
    for (let k = pending.length - 1; k >= 0; k--) {
      const twin = states.get(pending[k].root.pane.key + '|' + pending[k].sv.key + '|');
      if (twin) { pending[k].st.alias = twin; pending.splice(k, 1); }
    }
    let open = byId.filter((s) => s.left && s.left.length && s.depth < L.depth);
    // First, what is already known from the same sheet elsewhere
    for (const s of open) s.left = s.left.filter((j) => !shared(s, j, costOf(s, j)));
    open = open.filter((s) => s.left.length);
    let best = Infinity;
    for (const s of open) for (const j of s.left) if (allowed(s, j)) best = Math.min(best, rank(s, j));
    if (best === Infinity) {
      // Nothing left to try: a sheet with no version over the screen itself is recorded where it stands
      if (!pending.length) break;
      for (const q of pending.splice(0)) q.st.left = q.jobs;
      continue;
    }
    const batch = []; const inflight = new Set();
    for (const s of open.sort((a, b) => a.depth - b.depth)) {
      if (batch.length >= 64) break;
      const mine = [], keep = [];
      for (const j of s.left) {
        const k = s.sheet ? s.sheet.id + ':' + stepKey(j.step) : '';
        if (allowed(s, j) && rank(s, j) === best && !(k && inflight.has(k))) { mine.push(j); if (k) inflight.add(k); } else keep.push(j);
      }
      s.left = keep;
      if (mine.length) batch.push([s, mine]);
    }
    await Promise.all(batch.map(([st, jobs]) => pool(() => explore(st, jobs, costOf(st, jobs[0])))));
    if (verbose && round % 5 === 0) console.log(`  round ${round}, rank ${best}: ${byId.length} states, ${panes.size} screens, ${sheetVars.size} sheets, ${stats.loads} loads, ${stats.taps} taps, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });

  // A tap that was not recorded. In order of preference:
  //  1. on a view of a screen (a filter chip chosen), it does what it does on the screen itself;
  //  2. it does what it did on an earlier version of the screen with the same things saved: only the way
  //     of viewing in between is let go;
  //  3. a switch that was turned on to get here turns off again and leads back; any other tick box or
  //     switch keeps its own tick, and nothing else changes;
  //  4. it does what it did on an earlier version of the screen, or on the screen as it first opens: what
  //     was done in between is let go. The preview forgets rather than refuses;
  //  5. only if the control was never seen working anywhere does the tap say that it is not in the preview.
  const nth = (ctrls, c) => ctrls.filter((x) => x.sig === c.sig && x.i < c.i).length;
  const whole = (c, t) => t && !t.note && (c.kind !== 'select' || (t.sel && Object.keys(t.sel).length >= c.opts.length - 1 && Object.values(t.sel).every((r) => !r.note)));
  const ctrlsOf = (s) => (s.sheet ? s.sheet.ctrls : s.pane.ctrls);
  const twinOn = (y, st, c) => {
    const twin = ctrlsOf(y).filter((x) => x.sig === c.sig)[nth(ctrlsOf(st), c)];
    const t = twin && y.T[twin.i];
    if (!whole(c, t)) return null;
    // The one that is chosen there changes nothing there; from here it leads there
    if (t.noop && twin.on && !c.on && !st.sheet) return { to: y.id };
    // Switching it on there led here: switching it off here leads back there
    if (t.to !== undefined && (byId[t.to].core || byId[t.to]) === st) return !!twin.on !== !!c.on ? { to: y.id } : null;
    return t;
  };
  const undo = (y, st, c) => {
    const twin = ctrlsOf(y).filter((x) => x.sig === c.sig)[nth(ctrlsOf(st), c)];
    const t = twin && y.T[twin.i];
    return t && t.to !== undefined && (byId[t.to].core || byId[t.to]) === st && !!twin.on !== !!c.on ? { to: y.id } : null;
  };
  const cores = byId.filter((s) => !s.core);
  const bySheet = new Map();
  for (const s of cores) if (s.sheet) { if (!bySheet.has(s.sheet)) bySheet.set(s.sheet, []); bySheet.get(s.sheet).push(s); }
  for (const st of [...cores.filter((s) => !s.root), ...cores.filter((s) => s.root)]) {
    const ctrls = ctrlsOf(st);
    for (const c of ctrls) {
      if (!explorable(c)) continue;
      const have = st.T[c.i];
      if (whole(c, have)) continue;
      let found = null, how = 1;
      if (st.root) {
        const twin = st.root.pane.ctrls.filter((x) => x.sig === c.sig)[nth(ctrls, c)];
        const t = twin && st.root.T[twin.i];
        if (t && t.noop && st.picks.has(c.sig)) found = { to: st.root.id };
        else if (whole(c, t)) found = t;
      }
      const line = [];
      for (let y = byId[st.parent], hops = 0; y && hops < 60; y = byId[y.parent], hops++) { if (y.core) y = y.core; if (y.pane.view === st.pane.view && (st.sheet || null) === (y.sheet || null)) line.push(y); }
      for (const y of line) { if (found) break; if (y.mk === st.mk) found = twinOn(y, st, c); }
      for (const y of line) { if (found) break; found = undo(y, st, c); }
      if (!found && c.kind === 'check') { found = { toggle: 1, multi: true }; how = 3; }
      if (!found) {
        how = 2;
        const wide = st.sheet ? bySheet.get(st.sheet).filter((y) => y !== st) : [byId[base[st.pane.view]], ...cores.filter((y) => !y.sheet && y.pane.view === st.pane.view && y !== st)];
        for (const y of [...line, ...wide]) { found = twinOn(y, st, c); if (found) break; }
      }
      if (found) { st.T[c.i] = { ...found, fb: how }; stats[how === 2 ? 'forgets' : how === 3 ? 'ownTick' : 'fallback']++; } else { if (!have) st.T[c.i] = { note: 1 }; stats.unrecorded++; }
    }
  }
  // Point every tap at the state that stands for its result, and keep only what can be reached
  const final = (id) => { let s = byId[id]; for (let n = 0; s.alias && n < 9; n++) s = s.alias; return s.id; };
  const each = (T, fn) => { for (const k in T) { const t = T[k]; if (t.sel) for (const v in t.sel) fn(t.sel[v]); else fn(t); } };
  for (const st of byId) each(st.T, (r) => { if (r.to !== undefined) r.to = final(r.to); });
  const live = new Set(); const stack = Object.values(base);
  while (stack.length) {
    const id = stack.pop(); if (live.has(id)) continue; live.add(id);
    const st = byId[id]; if (st.core) stack.push(st.core.id);
    if (st.sheet) stack.push(st.pane.plain.id);
    each(st.T, (r) => { if (r.to !== undefined) stack.push(r.to); });
  }
  stats.dropped = byId.length - live.size;

  return {
    T0, views, base, bars,
    panes: [...panes.values()].map((p) => ({ id: p.id, view: p.view, html: p.html, ctrls: p.ctrls, off: p.off, plain: p.plain.id })),
    sheets: [...sheetVars.values()].map((s) => ({ id: s.id, title: s.title, html: s.html, ctrls: s.ctrls })),
    states: byId.map((s) => (live.has(s.id) ? { id: s.id, view: s.pane.view, pane: s.pane.id, sheet: s.sheet ? s.sheet.id : -1, toast: s.toast, core: s.core ? s.core.id : s.id, root: s.root ? s.root.id : -1, saves: s.saves, depth: s.depth, cost: s.cost, path: s.path, T: s.T } : null)),
    toasts: [...toasts.keys()], perView, stats, secs: (Date.now() - t0) / 1000,
  };
}

module.exports = { crawl };

if (require.main === module) {
  const file = path.resolve(process.argv[2]);
  const out = process.argv[3];
  crawl(fs.readFileSync(file, 'utf8'), { verbose: true }).then((m) => {
    console.log(`${m.states.length} states: ${m.panes.length} screens, ${m.sheets.length} sheets, ${m.toasts.length} messages, in ${m.secs.toFixed(0)} s`);
    console.log(JSON.stringify(m.stats));
    for (const v of m.views) console.log(' ', v.padEnd(14), JSON.stringify(m.perView[v]));
    if (out) fs.writeFileSync(out, JSON.stringify(m));
  }).catch((e) => { console.error(e); process.exit(1); });
}
