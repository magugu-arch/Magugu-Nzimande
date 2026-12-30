// Record what every tap in the app leads to. Used by static_app.js; see the notes there.
//
// The real app runs in a headless browser. static_parts.js lists what in it moves independently of what: the
// screen on show, the score prediction, every switch, each thing on the club's desk. For each of those the
// recorder starts from the app as it first opens, taps every control that belongs to it, reads the app's
// state after each tap, and carries on from every new state until there is none. For each state it keeps the
// markup of every screen that changed, the sheet that is up, and what each tap led to. A tap must move one
// thing only; anything the list does not account for stops the build.
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { GROUPS, STICKY, PARTS, TIED, ASKS, READ, INSTEAD, STOPS, NO_FILES } = require('./static_parts');

/* ---------- In the page ---------- */
const HELPER = (cfg) => {
  // "Random" references that depend only on where in the app they are made, and on how many were made there
  // before: a booking has the same reference whichever way it came about
  const made = new Map(); let app = null;
  window.P1_RECORD = (a) => { app = a; };
  try {
    crypto.getRandomValues = (a) => {
      const from = (new Error().stack || '').split('\n').slice(2, 5).join('|').replace(/\?\d+/g, ''), n = (made.get(from) || 0) + 1; made.set(from, n);
      let h = 0x811C9DC5; const s = from + '#' + n; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
      let seed = (h >>> 0) || 1;
      const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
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
  const realLater = window.setTimeout.bind(window);
  let now = cfg.T0; const RealDate = Date; const timers = new Map(); let seq = 1;
  // The time of day stands still, so a stamp reads the same on every walk; timers still run. (Only what is
  // added to the Passport is a second apart, so the newest entry is known.)
  let later = 0;
  class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(cfg.T0 + later); } static now() { return cfg.T0 + later; } }
  window.Date = FakeDate;
  try { Object.defineProperty(performance, 'now', { value: () => now - cfg.T0, configurable: true }); } catch (_) { /* fixed */ }
  window.setTimeout = (fn, ms, ...a) => { const id = seq++; timers.set(id, { at: now + Math.max(0, +ms || 0), fn, a }); return id; };
  window.setInterval = (fn, ms, ...a) => { const id = seq++; const every = Math.max(1, +ms || 0); timers.set(id, { at: now + every, fn, a, every }); return id; };
  window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
  window.requestAnimationFrame = (fn) => window.setTimeout(() => fn(now - cfg.T0), 16);
  window.cancelAnimationFrame = window.clearTimeout;
  const errors = [];
  window.addEventListener('error', (e) => errors.push(String(e.message)));

  // Going to another screen changes the page address, and the browser tells the app about it a moment later,
  // on its own clock. Wait for that, or a link looks as if it did nothing. (This listener is the first one:
  // the app's own runs right after it.)
  let arrived = null;
  document.addEventListener('DOMContentLoaded', () => { arrived = location.href; });
  window.addEventListener('hashchange', () => { arrived = location.href; });
  const landed = async (to) => {
    for (let n = 0; n < 1500 && arrived !== (to || location.href); n++) await new Promise((r) => realLater(r, 2));
    if (arrived !== (to || location.href)) errors.push('a link never arrived: ' + (to || location.href));
    await new Promise((r) => realLater(r, 0));
  };
  // Where the app scrolled to by itself after a tap: the section, by its id
  let at = '';
  const into = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function (...a) { const sec = this.closest('.view [id^="vs-"]'); if (sec) at = sec.id; return into.apply(this, a); };

  let lastToast = '';
  document.addEventListener('DOMContentLoaded', () => {
    const t = document.getElementById('toast');
    if (t) new MutationObserver(() => { if (t.classList.contains('show') && t.textContent) lastToast = t.textContent; })
      .observe(t, { childList: true, characterData: true, subtree: true, attributes: true });
  });

  // Sample details for the fields a form needs. A page without scripts cannot read what is typed.
  const SAMPLE = { acName: 'Spoko', upCap: 'Scarves up at the final whistle', plTravel: '150', plFood: '120' };
  const FROM_PLACEHOLDER = ['bkName', 'bkSeat', 'bkLine'];
  const hash = (str) => {          // cyrb53
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  };

  const filled = new WeakMap();
  let last = { act: '', id: '' };              // the control that opened the sheet on show
  // Lists that grow and shrink: each entry is known by what it says, so versions of the list can be lined up
  const LISTS = '#notifList .mt-12 > div, #mdNotices > div, #auditLog > div, #consentLog > .lrow, #ppLedger > .lrow, #ntDrafts > div, .timeline > .ev';
  const BARE = (html) => html.replace(/ data-njc="\d+"/g, '');
  const H = {
    hash, errors,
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
        else if (tag === 'A') { const h = el.getAttribute('href') || ''; if (h.startsWith('#')) { kind = 'btn'; o.href = h; } else kind = 'ext'; }
        else kind = el.disabled || el.getAttribute('aria-disabled') === 'true' ? 'off' : 'btn';
        o.text = (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
        if (el.dataset.act) o.act = el.dataset.act;
        // What makes this the same control in another state: what it is and does, not what it says or whether it is on
        const d = { ...el.dataset }; delete d.njc; delete d.text;
        // (the same reason in two sheets is two controls: each belongs to what its sheet decides on)
        if (d.reason) d.of = last.act + (/^b?q\d$/.test(last.id) ? last.id : '');
        o.sig = hash([kind === 'off' ? 'btn' : kind, tag, el.id, o.href || '', Object.keys(d).length ? JSON.stringify(d) : o.text].join('|'));
        const own = cfg.own.find(([, sel]) => el.matches(sel)); if (own) o.own = own[0];
        const also = (cfg.also || []).filter(([, sel]) => el.matches(sel)).map(([name]) => name); if (also.length) o.also = also;
        if (el.matches(cfg.tied)) o.tied = 1; if (el.matches(cfg.asks)) o.asks = 1;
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
      // What only a script can do: the ticking countdown, the sliding thumb, playing the clip again
      c.querySelectorAll('.thumb, .countdown, #clipAgain').forEach((t) => t.remove());
      // A message ready to send holds only what cannot be changed: a link cannot be written to fit without scripts
      c.querySelectorAll('[data-text]').forEach((e) => e.removeAttribute('data-text'));
      c.querySelectorAll('a[href^="https://wa.me/?text="]').forEach((e) => {
        const t = decodeURIComponent(e.getAttribute('href').split('text=')[1]), some = t.replace(/ (?:Crew of \d+|Getting there: [^.]*|Meet \d+ min before kick-off)\./g, '');
        e.setAttribute('href', 'https://wa.me/?text=' + encodeURIComponent(some));
        if (some !== t) { const p = document.createElement('p'); p.className = 'meta njhint'; p.textContent = 'Tap-through preview: WhatsApp gets the match and the date. The full app sends the whole message.'; e.parentElement.before(p); }
      });
      const mt = c.id ? [...c.querySelectorAll(LISTS)] : [];
      for (const e of mt) if (!e.dataset.k) e.dataset.k = 't' + hash(e.textContent.replace(/\s+/g, ' '));
      // Where the screen was scrolled to leaves its mark on the big picture at the top
      c.querySelectorAll('[style]').forEach((e) => { if (e.closest('.hero') || e.style.willChange) { for (const p of ['opacity', 'transform', 'will-change']) e.style.removeProperty(p); if (!e.getAttribute('style')) e.removeAttribute('style'); } });
      c.querySelectorAll('.reveal, .in, .new, .just, .plx, [style*="--rd"]').forEach((e) => { e.classList.remove('reveal', 'in', 'new', 'just', 'plx'); e.style.removeProperty('--rd'); if (!e.getAttribute('style')) e.removeAttribute('style'); });
      // Inline styles spelled one way, whether a script has touched them or not
      c.querySelectorAll('[style]').forEach((e) => { const t = e.style.cssText; if (t) e.setAttribute('style', t); else e.removeAttribute('style'); });
      // Class lists the way they are written, whatever order they were switched on in
      c.querySelectorAll('[class]').forEach((e) => { const v = (e.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean); if (v.length) e.setAttribute('class', v.join(' ')); else e.removeAttribute('class'); });
      return c.innerHTML;
    },
    read() { return window.__njread(app, last); },
    log() { const n = {}; for (const r of app.S.consentLog) n[r.channel + ':' + r.purpose] = (n[r.channel + ':' + r.purpose] || 0) + 1; return n; },
    nav() { const [team, tab] = app.match(); return { view: H.view().id.slice(2), team, tab }; },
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
      return n;
    },
    mark() { return JSON.stringify([H.read(), H.nav()]) + (H.sheetOpen() ? hash(document.getElementById('sheetBody').innerHTML) : ''); },
    async settle() {
      if (location.href !== arrived) await landed();
      await H.run(700);
      if (location.href !== arrived) await landed();      // (a sheet that closes and then moves on)
      if (H.fill()) await H.run(300);
      let prev = H.mark();
      for (let k = 0; k < 90; k++) { await H.run(1500); const cur = H.mark(); if (cur === prev) break; prev = cur; }
    },
    /** One step: { go: view }, 'X' (close the sheet), { i } (tap), { i, val } (choose from a list). */
    async act(step) {
      at = ''; lastToast = '';
      if (step === 'X') { document.querySelector('#sheet [data-close]').click(); return true; }
      if (step.go) {
        if (H.view().id !== 'v-' + step.go) { location.hash = '#' + step.go; await landed(); }
        return true;
      }
      const root = H.root(); H.list(root);
      const el = root.querySelector(`[data-njc="${step.i}"]`);
      if (!el) return false;
      if (step.val !== undefined) { el.value = step.val; el.dispatchEvent(new Event('change', { bubbles: true })); return true; }
      if (el.dataset.act && el.dataset.id) last = { act: el.dataset.act, id: el.dataset.id }; else if (el.dataset.act && !H.sheetOpen()) last = { act: el.dataset.act, id: '' };
      if (/^pp/.test(el.dataset.act || '')) later += 1000;
      const link = el.closest('a[href^="#"]'); let stopped = false;
      window.addEventListener('click', (e) => { stopped = e.defaultPrevented; }, { once: true });
      el.click();
      if (link && !stopped && link.href !== arrived) await landed(link.href);
      return true;
    },
    // What the screens say about other visits is not theirs to say: the event log holds what this state implies
    refresh() {
      const S = app.S, E = app.EVENTS; E.length = 0;
      if (S.moments.some((m) => m.status !== 'removed')) E.push({ name: 'fan_moment_submitted', props: {}, at: cfg.T0 });
      if (S.bookings.length) E.push({ name: 'big_screen_booked', props: {}, at: cfg.T0 });
      E.push({ name: 'app_open', props: {}, at: cfg.T0 });
      // (the same for the audit trail: a photo or a booking that was taken back leaves nothing behind)
      const here = new Set([...S.queue, ...S.moments.filter((m) => m.status !== 'removed'), ...S.bsQueue, ...S.bookings].map((x) => x.id));
      const asked = new Set();        // (and a request made twice is listed once)
      S.audit = S.audit.filter((a) => { const id = a.detail.split(' ')[0]; if (/^(Data request logged|Report received)$/.test(a.action)) { const k = a.action[0] === 'R' ? '' : id; if (asked.has(k)) return false; asked.add(k); return true; } return !/^(FM|BS|MO|q|bq)/.test(id) || here.has(id); });
      // (each thing keeps its own lines together, newest first, and the things stand in one order: so a line has
      // one place in the list, whatever was done first. The clock stands still: every line has the same time.)
      const rank = (a) => { const id = a.detail.split(' ')[0], k = [/^(export|correct|delete)$/, /^RPT/, /^q1$/, /^q2$/, /^(FM|MO)/, /^bq1$/, /^bq2$/, /^BS/].findIndex((r) => r.test(id)); return k < 0 ? 'x' : k + id; };
      S.audit = S.audit.map((a, i) => [rank(a), i, a]).sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] - y[1])).map((x) => x[2]);
      app.renderNotifications(); app.renderPassport(); app.renderMoments(); app.renderBookings(); app.renderBsQueue(); app.renderModQueue(); app.renderDrafts(); app.renderConsoleLogs();
    },
    /** The state as it stands: every screen that differs from how it first opens, and the sheet. */
    row(known) {
      const o = { vec: H.read(), nav: H.nav(), raw: {}, views: {}, sheet: null, errors: errors.slice() };
      if (H.sheetOpen()) { const b = document.getElementById('sheetBody'); const ctrls = H.list(b); o.sheet = { title: document.getElementById('sheetTitle').textContent, ctrls, html: H.ser(b) }; }
      H.refresh();
      const off = document.getElementById('offlineBar'); o.off = off && !off.hidden ? off.textContent.trim() : '';
      const was = H.view(); was.classList.remove('on');
      for (const v of document.querySelectorAll('main > .view')) {
        const id = v.id.slice(2), raw = hash(v.innerHTML.replace(/ data-njc="\d+"/g, ''));
        o.raw[id] = raw;
        if (known.raw && known.raw[id] === raw) continue;            // (as it first opens, to the letter)
        v.classList.add('on'); if (id === 'planner' || id === 'help') H.fill();
        const ctrls = H.list(v), html = H.ser(v); const h = hash(BARE(html)); v.classList.remove('on');
        if (known[id] !== h) o.views[id] = { h, html, ctrls };
      }
      was.classList.add('on');
      return o;
    },
    /** Walk a path, then try taps one after another. The first that changes something ends the run. */
    async tryMany(path, tries) {
      await H.settle();
      for (const s of path) { if (!await H.act(s)) return { lost: JSON.stringify(s) }; await H.settle(); }
      const pre = H.mark(), v0 = H.read(), n0 = H.nav(); const done = [];
      const marks = (h) => h.replace(/ aria-(?:pressed|selected)="(?:true|false)"/g, ' aria-p').replace(/ checked=""/g, '');
      const both = () => BARE(H.ser(H.view())) + '|' + (H.sheetOpen() ? BARE(H.ser(document.getElementById('sheetBody'))) : '');
      for (const t of tries) {
        const before = both();
        if (!await H.act(t)) { done.push({ lost: 1 }); continue; }
        await H.settle();
        const v1 = H.read(), n1 = H.nav(), r = {};
        const moved = Object.keys(v1).filter((k) => v1[k] !== v0[k]);
        if (moved.length) { r.v = v1; r.moved = moved; }
        if (n1.view !== n0.view || (n1.view === 'match' && (n1.team !== n0.team || n1.tab !== n0.tab)) || (at && !moved.length)) r.nav = { ...n1, ...(at ? { at } : {}) };
        else if (at) r.at = at;
        if (lastToast) r.say = lastToast;
        if (r.v || r.nav || r.say) {
          done.push(r);
          if (r.say && !r.v && !r.nav && both() === before) continue;           // (only a message: the screen is as it was)
          return { done, errors: errors.slice() };
        }
        const after = both();
        if (after === before) { done.push({ quiet: 1 }); continue; }
        if (marks(after) !== marks(before)) { done.push({ odd: 1 }); return { done, errors: errors.slice() }; }
        // Only its own mark moved, and nothing else in the app knows: the browser can keep that by itself
        const count = (h) => (h.match(/ (?:aria-pressed="true"|checked="")/g) || []).length;
        done.push({ toggle: 1, multi: count(after) !== count(before) });
        await H.act(t); await H.settle();
        const again = both(); if (again === after) done[done.length - 1].multi = false;       // (it stays on when tapped again: one of several, not a tick of its own)
        if (again !== before) return { done, errors: errors.slice() };
      }
      return { done, errors: errors.slice() };
    },
    async walk(path, known) {
      await H.settle();
      for (const s of path) { if (!await H.act(s)) return { lost: JSON.stringify(s) }; await H.settle(); }
      return H.row(known);
    },
    /** Every score that can be predicted: set by hand, as many taps would. */
    async scores(known) {
      await H.settle(); const rows = [];
      const set = (us, them, locked) => { app.S.prediction = { us, them, locked }; app.renderPrediction(); };
      for (let us = 0; us < 10; us++) for (let them = 0; them < 10; them++) for (const locked of [false, true]) {
        set(us, them, locked); const v = H.view(); const vec = H.read();
        const ctrls = H.list(v), html = H.ser(v), h = hash(BARE(html)); const T = {};
        for (const c of ctrls) if (c.own === 'pr') { await H.act({ i: c.i }); const v1 = H.read(); const moved = Object.keys(v1).filter((k) => v1[k] !== vec[k]); T[c.i] = moved.length ? { v: v1, moved } : { quiet: 1 }; set(us, them, locked); H.list(v); }
        rows.push({ vec, views: known.fanzone === h ? {} : { fanzone: { h, html, ctrls } }, T: { fanzone: T } });
      }
      return rows;
    },
  };
  window.__nj = H;
};

/**
 * Record the app. Returns { T0, views, base, bars, html, rows, values, secs, stats }:
 *   base   : for each screen as it first opens { h, ctrls, T }; html: the markup by its number h
 *   rows   : the states { part, vec, views: { view: { h, ctrls } }, sheet: { title, h, ctrls }, off, T, TS };
 *            row 0 is the app as it first opens. T[view][i] and TS[i]: what the tap on control i leads to:
 *            { set: { g, value }, say, at } | { nav: { view, team, tab, at } } | { say } | { quiet } | { toggle, multi } | { reset }
 */
async function crawl(src, { verbose = false, only = null } = {}) {
  const WORKERS = Math.max(2, Math.min(6, os.cpus().length + 1));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p1-static-'));
  // A copy without the embedded photographs and fonts loads in a fraction of the time; the markup is the same
  const light = path.join(tmp, 'light.html');
  fs.writeFileSync(light, src.replace(/url\(data:(?:image|font)\/[a-z0-9+-]+;base64,[^)]+\)/g, 'none'));
  const browser = await chromium.launch();
  const T0 = Math.floor(Date.now() / 60000) * 60000 + 1000, t0 = Date.now();
  const stats = { loads: 0, taps: 0, known: 0, rows: 0 }; const problems = new Set();
  const own = PARTS.map((p) => [p.name, p.own]);

  // One page per worker, loaded afresh for every walk
  const idle = []; let serial = 0, running = 0; const waiting = [];
  const pool = (fn) => new Promise((res, rej) => {
    const run = () => { running++; fn().then(res, rej).finally(() => { running--; if (waiting.length) waiting.shift()(); }); };
    if (running < WORKERS) run(); else waiting.push(run);
  });
  const inPage = (view, fn, arg) => pool(async () => {
    let page = idle.pop();
    if (!page) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
      await ctx.addInitScript(`(${HELPER})(${JSON.stringify({ T0, own, also: PARTS.filter((p) => p.also).map((p) => [p.name, p.also]), tied: TIED, asks: ASKS })}); window.__njread = ${String(READ).replace('CONSENTS.forEach', JSON.stringify(require('./static_parts').CONSENTS) + '.forEach')};`);
      page = await ctx.newPage();
    }
    try { stats.loads++; await page.goto(`file://${light}?${++serial}#${view}`); return await page.evaluate(fn, arg); } finally { idle.push(page); }
  });

  /* The app as it first opens, screen by screen */
  const views = [...src.matchAll(/<section class="view" id="v-([a-z]+)"/g)].map((m) => m[1]);
  const html = {}; const keep = (x) => { html[x.h] = html[x.h] || x.html.replace(/ data-njc="\d+"/g, ''); marked[x.h] = marked[x.h] || x.html; return { h: x.h, ctrls: x.ctrls }; };
  const marked = {};
  const first = await inPage('home', () => window.__nj.walk([], {}));
  if (first.errors.length) throw new Error('page errors: ' + first.errors.join('; '));
  const V0 = first.vec, known = { raw: first.raw, ...Object.fromEntries(Object.entries(first.views).map(([v, x]) => [v, x.h])) };
  const bars = Object.fromEntries(await Promise.all(views.map((v) => inPage(v, () => { const b = document.getElementById('appbar'); return { cls: b.className, title: document.getElementById('hdrTitle').innerHTML }; }).then((b) => [v, b]))));
  const base = {}; for (const v of views) base[v] = { ...keep(first.views[v]), T: {} };
  const baseSigs = Object.fromEntries(views.map((v) => [v, new Set(base[v].ctrls.map((c) => c.sig))]));

  for (const v of views) for (const c of base[v].ctrls) { const p = c.own && PARTS.find((x) => x.name === c.own); if (p && !p.put && !p.views.includes(v)) problems.add(`“${c.text}” on ${v} belongs to ${p.name}, which is not recorded on that screen: add it to the part’s views`); }
  const groupOf = {}; for (const g in GROUPS) for (const f of GROUPS[g]) groupOf[f] = g;
  const valueOf = (g, v) => GROUPS[g].map((f) => v[f]).join('|');
  const partOf = {}; for (const p of PARTS) for (const g of p.groups) partOf[g] = p;
  /** What a tap did, as the one thing it moved. */
  const outcome = (r, c, vec, where, part) => {
    if (r.lost) { problems.add(`${where}: could not find “${c.text}” again`); return { quiet: 1 }; }
    if (r.odd) { problems.add(`${where}: “${c.text}” changed the screen in a way static_parts.js does not know`); return { quiet: 1 }; }
    if (r.quiet || r.toggle) return r;
    if (!r.v) return r.nav ? { nav: r.nav } : { say: r.say };
    let gs = [...new Set(r.moved.map((f) => groupOf[f] || 'sh'))];
    if (gs.some((g) => !STICKY.has(g))) gs = gs.filter((g) => !STICKY.has(g));
    if (gs.length > 1 && part) { const mine = gs.filter((g) => part.groups.includes(g)); if (mine.length) gs = mine; }
    if (gs.length > 1 || r.nav) problems.add(`${where}: “${c.text}” moves ${gs.join(' and ')}${r.nav ? ' and goes to ' + r.nav.view : ''}`);
    // (an account made on the way to something else: the account is made, the rest has to be asked for again)
    if (gs[0] === 'ac' && r.say && String(r.v.ac) === '1' && r.moved.some((f) => !['ac', 'ac_s'].includes(f) && !STICKY.has(groupOf[f] || 'sh'))) r.say = 'Your demo account is ready. Tap the same button again to carry on.';
    return { set: { g: gs[0], value: valueOf(gs[0], r.v) }, v: { ...vec, ...Object.fromEntries(GROUPS[gs[0]].map((f) => [f, r.v[f]])) }, full: r.v, ...(r.say ? { say: r.say } : {}), ...(r.at ? { at: r.at } : {}) };
  };
  // What a control does to its own group is the same whatever the other groups hold, so it is tapped once for each
  // value of its group. (Not so for the few in TIED, such as a form's send button: those are tapped in every state.)
  const memo = new Map(); const mkey = (c, step) => c.sig + '|' + (step.val === undefined ? '' : step.val);
  const signedOut = (c, vec) => c.asks && vec.ac === '0';
  const recall = (j, vec) => { const m = j.c.tied || !j.c.sig || signedOut(j.c, vec) ? null : memo.get(mkey(j.c, j.step)); return m ? m.by.get(valueOf(m.g, vec)) : null; };
  const learn = (j, vec, o) => { if (j.c.tied || !j.c.sig || !o.set || signedOut(j.c, vec)) return; const k = mkey(j.c, j.step); const m = memo.get(k) || { g: o.set.g, by: new Map() }; if (m.g !== o.set.g) { m.by = new Map(); return; } m.by.set(valueOf(m.g, vec), o); memo.set(k, m); };
  const steps = (ctrls) => ctrls.flatMap((c) => (c.kind === 'btn' || c.kind === 'check' ? [{ c, step: { i: c.i } }] : c.kind === 'select' ? c.opts.map(([val]) => ({ c, step: { i: c.i, val } })) : []));
  /** Tap each of these controls in one state; as many on one load as leave the state as it was. */
  async function tap(view, path, jobs, vec, where, part) {
    let todo = jobs.slice(); const T = {};
    const put = (j, o) => { if (j.step.val !== undefined) (T[j.c.i] = T[j.c.i] || { sel: {} }).sel[j.step.val] = o; else T[j.c.i] = o; };
    todo = todo.filter((j) => {
      const say = INSTEAD.find(([act, when]) => act === j.c.act && when(vec));
      if (say) put(j, { say: say[2] }); else if (j.c.act === 'resetGo') put(j, { reset: 1 });
      else {
        const m = recall(j, vec); if (!m) return true;
        stats.known++; const f = GROUPS[m.set.g];
        put(j, { ...m, full: { ...vec, ...Object.fromEntries(f.map((k) => [k, m.v[k]])) }, from: 1 });
      }
      return false;
    });
    while (todo.length) {
      const out = await inPage(view, ([p, t]) => window.__nj.tryMany(p, t), [path, todo.map((j) => j.step)]);
      if (out.lost) { problems.add(`${where}: the way there was lost at ${out.lost}`); return T; }
      for (const e of out.errors) problems.add(`${where}: page error: ${e}`);
      out.done.forEach((r, n) => { stats.taps++; const o = outcome(r, todo[n].c, vec, where, part); learn(todo[n], vec, o); put(todo[n], o); });
      todo = todo.slice(out.done.length);
    }
    return T;
  }

  /* What every control does as the app first opens */
  await Promise.all(views.map(async (v) => {
    const all = steps(base[v].ctrls); const chunks = [];
    for (let k = 0; k < all.length; k += 12) chunks.push(all.slice(k, k + 12));
    for (const T of await Promise.all(chunks.map((c) => tap(v, [], c, V0, v, null)))) Object.assign(base[v].T, T);
  }));
  // (a list taken apart into chunks: put its choices together again)
  for (const v of views) for (const c of base[v].ctrls) if (c.kind === 'select') { const t = await tap(v, [], steps([c]), V0, v, null); base[v].T[c.i] = t[c.i]; }
  if (verbose) console.log(`  as it first opens: ${stats.taps} taps on ${views.length} screens, ${((Date.now() - t0) / 1000).toFixed(0)} s`);

  const rows = [{ part: '', vec: V0, views: {}, sheet: null, off: '', T: Object.fromEntries(views.map((v) => [v, base[v].T])), TS: {} }];
  const vkey = (v) => Object.keys(v).filter((k) => v[k] !== V0[k]).map((k) => k + '=' + v[k]).join('&');
  const each = (T, fn) => { for (const i in T) { const t = T[i]; if (t.sel) for (const k in t.sel) fn(t.sel[k], +i, k); else fn(t, +i); } };

  /** Follow one part from the opening state to every state worth recording. */
  async function follow(part) {
    const feats = part.groups.flatMap((g) => GROUPS[g]); const seen = new Map([[vkey(V0), 1]]); const mine = [];
    const ok = (v) => { const d = Object.keys(v).filter((k) => v[k] !== V0[k]); return d.every((k) => feats.includes(k)) && part.allow(v, d); };
    const found = [];
    const add = (o, view, path, step) => {
      if (!o.set || !part.groups.includes(o.set.g)) return;
      // What came about in the app by this tap, all of it: a form that closed is fresh again
      const v = o.full, k = vkey(v);
      if (seen.has(k)) return; if (!ok(v)) return;
      seen.set(k, 1); found.push({ view, path: [...path, step] });
    };
    const from = (T, view, path) => each(T, (o, i, val) => add(o, view, path, val === undefined ? { i } : { i, val }));
    for (const v of views) from(base[v].T, v, []);
    // Several goes: every state found leads to more
    while (found.length) {
      const batch = found.splice(0);
      await Promise.all(batch.map(async ({ view, path }) => {
        const r = await inPage(view, ([p, k]) => window.__nj.walk(p, k), [path, known]);
        const where = `${part.name} after ${JSON.stringify(path)}`;
        if (r.lost) { problems.add(`${where}: lost at ${r.lost}`); return; }
        for (const e of r.errors) problems.add(`${where}: page error: ${e}`);
        const row = { part: part.name, vec: r.vec, off: r.off, views: Object.fromEntries(Object.entries(r.views).map(([v, x]) => [v, keep(x)])), sheet: r.sheet ? { title: r.sheet.title, ...keep({ ...r.sheet, h: 's' + sheetKey(r.sheet) }) } : null, T: {}, TS: {} };
        mine.push(row);
        const all = part.more && part.more(r.vec);
        if (row.sheet) {
          row.TS = await tap(view, path, [...steps(row.sheet.ctrls), { c: { i: 'X', text: 'Close' }, step: 'X' }], r.vec, where + ' (sheet)', part);
          each(row.TS, (o, i, val) => { if (!o.full) return; add(o, view, path, i !== i ? 'X' : val === undefined ? { i } : { i, val }); });
        } else for (const v of all ? views : part.views) {
          const ctrls = (row.views[v] || base[v]).ctrls;
          const jobs = steps(ctrls.filter((c) => all || c.own === part.name || (c.also || []).includes(part.name) || (!c.own && !baseSigs[v].has(c.sig))));
          if (!jobs.length) continue;
          const way = v === view && path.length && !path.some((s) => s.go) && r.nav.view === v ? path : [...path, { go: v }];
          row.T[v] = await tap(view, way, jobs, r.vec, `${where} on ${v}`, part);
          each(row.T[v], (o, i, val) => add(o, view, way, val === undefined ? { i } : { i, val }));
        }
      }));
    }
    if (verbose) console.log(`  ${part.name.padEnd(4)} ${String(mine.length).padStart(4)} states, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    return mine;
  }
  const sheetKey = (s) => { let h = 5381; const x = s.title + s.html.replace(/ data-njc="\d+"/g, ''); for (let i = 0; i < x.length; i++) h = (Math.imul(h, 33) ^ x.charCodeAt(i)) >>> 0; return h.toString(36) + x.length.toString(36); };

  const many = await Promise.all(PARTS.filter((p) => !only || only.includes(p.name)).map(async (part) => {
    if (!part.put) return follow(part);
    const r = await inPage('fanzone', (k) => window.__nj.scores(k), known);
    return r.filter((x) => vkey(x.vec)).map((x) => ({ part: part.name, vec: x.vec, off: '', sheet: null, views: Object.fromEntries(Object.entries(x.views).map(([v, y]) => [v, keep(y)])), T: Object.fromEntries(Object.entries(x.T).map(([v, T]) => [v, Object.fromEntries(Object.entries(T).map(([i, o]) => [i, outcome(o, { text: i }, x.vec, 'pr', part)]))])), TS: {} }));
  }));
  // Match Centre's teams and lists belong to the screen on show: links from Home lead straight to them
  const match = [];
  { const seen = new Set(['men.fixtures']); let open = [{ path: [], T: base.match.T }];
    while (open.length) {
      const next = [];
      for (const { path, T } of open) each(T, (o, i) => { if (o.nav && o.nav.view === 'match') { const k = o.nav.team + '.' + o.nav.tab; if (!seen.has(k)) { seen.add(k); next.push([...path, { i }]); } } });
      open = await Promise.all(next.map(async (path) => {
        const r = await inPage('match', ([p, k]) => window.__nj.walk(p, k), [path, known]);
        const row = { part: 'mc', vec: { ...V0, team: r.nav.team, tab: r.nav.tab }, off: '', sheet: null, views: Object.fromEntries(Object.entries(r.views).map(([v, x]) => [v, keep(x)])), T: {}, TS: {}, path };
        const jobs = steps(row.views.match.ctrls.filter((c) => !c.own));
        row.T.match = await tap('match', path, jobs, V0, 'match ' + JSON.stringify(path), null);
        match.push(row); return { path, T: row.T.match };
      }));
    } }
  // Every other sheet, by itself
  const plain = []; const seenSheet = new Set();
  const openers = [];
  for (const v of views) each(base[v].T, (o, i) => { if (o.set && o.set.g === 'sh' && !seenSheet.has(o.set.value)) { seenSheet.add(o.set.value); openers.push({ v, path: [{ i }] }); } });
  for (const row of match) each(row.T.match, (o, i) => { if (o.set && o.set.g === 'sh' && !seenSheet.has(o.set.value)) { seenSheet.add(o.set.value); openers.push({ v: 'match', path: [...row.path, { i }] }); } });
  for (const row of many.flat()) for (const v in row.T) each(row.T[v], (o, i) => { if (o.set && o.set.g === 'sh' && !seenSheet.has(o.set.value)) { seenSheet.add(o.set.value); openers.push({ row, v, i }); } });
  await Promise.all(openers.map(async (q) => {
    if (q.row) { problems.add(`a sheet that opens only in ${q.row.part}: record it`); return; }
    const r = await inPage(q.v, ([p, k]) => window.__nj.walk(p, k), [q.path, known]);
    const row = { part: 'sh', vec: r.vec, off: '', views: {}, sheet: { title: r.sheet.title, ...keep({ ...r.sheet, h: 's' + sheetKey(r.sheet) }) }, T: {}, TS: {} };
    row.TS = await tap(q.v, q.path, [...steps(row.sheet.ctrls), { c: { i: 'X', text: 'Close' }, step: 'X' }], r.vec, `sheet “${r.sheet.title}”`, null);
    plain.push(row);
  }));
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });

  rows.push(...many.flat(), ...match, ...plain);
  // Tidy: a list's choices, and only what the compiler needs of each outcome
  for (const row of rows) for (const T of [...Object.values(row.T), row.TS]) each(T, (o) => { delete o.v; delete o.full; });
  stats.rows = rows.length;
  return { T0, views, base, bars, V0, html: marked, rows, stops: STOPS, noFiles: NO_FILES, stats, problems: [...problems], secs: (Date.now() - t0) / 1000 };
}

module.exports = { crawl, HELPER };

if (require.main === module) {
  crawl(fs.readFileSync(path.resolve(process.argv[2]), 'utf8'), { verbose: true, only: process.argv[4] ? process.argv[4].split(',') : null }).then((m) => {
    console.log(`${m.rows.length} states, ${Object.keys(m.html).length} versions of screens and sheets, in ${m.secs.toFixed(0)} s`, JSON.stringify(m.stats));
    m.problems.slice(0, 40).forEach((p) => console.log('  ! ' + p));
    if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(m));
  }).catch((e) => { console.error(e); process.exit(1); });
}
