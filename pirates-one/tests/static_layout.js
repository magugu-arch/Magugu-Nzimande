// Does the script-free tap-through look like the app? The words are tests/static.js's business; this is about
// the looks. Every version of every screen and every sheet that was recorded is laid out twice at phone size:
// from the tap-through with JavaScript off, and as the app itself wrote it, under the app's own styles.
// Every piece of text, picture, icon, switch and tick box is then compared: where it sits, how big it is, its
// colour, type, background, underline and see-through-ness. A stand-in that lost a style the real button had
// (a white fill, centred text), a switch that does not show as on, or a card whose picture has shrunk to
// nothing shows up here, where a word-for-word check would not see it.
//
//   node tests/static_layout.js <Pirates_One.html> <states.json> <recording.json> [view ...]
//
// (states.json and recording.json are what static_app.js notes with --save-check and --save-map.)
//
// Differences that are meant, and are counted without failing: a block that only one of the two has (the
// tap-through leaves the ticking countdown out, shows a picker's choices as chips, and adds a line that
// forms carry sample details), and what only moved down or up because of such a block.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const COLLECT = () => {
  // (blocks with an edge of their own: their size and their lines)
  const BOX = '.vote, .quiz-opt, .row, .fx, .lrow, .queue-item, .bsq-item, .btn, .bk-track, .offline';
  const THING = BOX + ', .ph, svg, img, .crest, .switch, .check > input, .njck, .spark, .bar, .dot, input:not([type="checkbox"]):not([type="file"]), textarea';
  window.__look = (root) => {
    const out = []; const o = root.getBoundingClientRect(); const top = o.top - (root.scrollTop || 0);
    const faint = (e) => { let a = 1; for (let p = e; p && p !== root; p = p.parentElement) a *= +getComputedStyle(p).opacity; return Math.round(a * 100); };
    const fill = (e) => { for (let p = e; p && p !== root; p = p.parentElement) { if (p.matches('.seg, .seg *')) return ''; const c = getComputedStyle(p); if (c.backgroundColor !== 'rgba(0, 0, 0, 0)' || c.backgroundImage !== 'none') return c.backgroundImage.slice(0, 30) + ' ' + c.backgroundColor; } return ''; };
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    const skip = 'header.appbar, .tabbar, .countdown, .scroll-cue, .thumb, .njhint, .nzoff, select, .njsel, #clipAgain, title, desc';
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const text = n.nodeType === 3; const el = text ? n.parentElement : n;
      if (!text && el.matches('.countdown, .njhint, .njsel, select, .scroll-cue') && el.getClientRects().length) { out.push({ t: '', meant: 1 }); continue; }
      if (text ? !/\S/.test(n.data) : !el.matches(THING)) continue;
      if (el.closest(skip) || (text && el.closest('svg, textarea')) || (el.parentElement && !text && el.tagName !== 'svg' && el.closest('svg'))) continue;
      let r; if (text) { const g = document.createRange(); g.selectNodeContents(n); r = g.getBoundingClientRect(); } else r = el.getBoundingClientRect();
      const cs = getComputedStyle(el); if (!el.getClientRects().length || cs.visibility === 'hidden') continue;
      let name = text ? n.data.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
      if (!text) {
        const use = [...el.querySelectorAll('use')].find((u) => getComputedStyle(u).display !== 'none');
        name = el.matches('.switch') ? 'a switch' : el.matches('.check > input, .njck') ? 'a tick box' : el.tagName === 'svg' && use ? 'icon ' + use.getAttribute('href') : /^(INPUT|TEXTAREA)$/.test(el.tagName) ? 'a field' : '<' + (el.getAttribute('class') || el.tagName).split(/\s+/).filter((c) => !/^nj|^nz/.test(c)).join(' ') + '>';
      }
      const on = !text && el.matches('.switch') ? getComputedStyle([...el.children].find((c) => c.tagName === 'SPAN' && !/njl|njw/.test(c.className) && c.getClientRects().length)).backgroundColor : !text && el.matches('.check > input, .njck') ? cs.backgroundColor : '';
      const dec = (() => { for (let p = el; p && p !== root; p = p.parentElement) if (getComputedStyle(p).textDecorationLine !== 'none') return 'underlined'; return ''; })();
      out.push({ t: name, x: Math.round(r.left - o.left), y: Math.round(r.top - top), w: Math.round(r.width), h: Math.round(r.height), 'see-through': faint(el),
        ...(text ? { colour: cs.color, type: cs.fontSize + '/' + cs.fontWeight, underline: dec, fill: fill(el) } : { on, colour: el.tagName === 'svg' ? cs.color : '', lines: el.matches(BOX) ? [cs.borderTopWidth, cs.borderBottomWidth, cs.marginTop].join(' ') : '', picture: el.matches('.ph') ? cs.backgroundImage.slice(0, 60) + cs.backgroundPosition : '' }) });
    }
    return out;
  };
  // A list to choose from is chips here, which the app does not have: what each says has to sit in its middle
  window.__chips = (root) => [...root.querySelectorAll('.njsel > *')].filter((e) => e.getClientRects().length).map((e) => { const g = document.createRange(); g.selectNodeContents(e); const t = g.getBoundingClientRect(), b = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 40), off: Math.round(Math.abs(t.top + t.bottom - b.top - b.bottom) / 2) }; });
};

(async () => {
  const [file, statesFile, mapFile, ...only] = process.argv.slice(2);
  if (!mapFile) { console.error('usage: node tests/static_layout.js <Pirates_One.html> <states.json> <recording.json> [view ...]'); process.exit(2); }
  const check = JSON.parse(fs.readFileSync(statesFile, 'utf8')); const map = JSON.parse(fs.readFileSync(mapFile, 'utf8'));
  const url = 'file://' + path.resolve(file); const t0 = Date.now();
  const browser = await chromium.launch(); const dev = { ...devices['iPhone 13'], deviceScaleFactor: 1, reducedMotion: 'reduce' };
  const HOLD = 'html .njpane.njpane, html .njsh.njsh .sheet-body, html .njsh.njsh .sheet { animation: none !important } *, *::before, *::after { transition: none !important }';
  // Each version once, on the first state that shows it
  const jobs = []; const seen = new Set();
  for (const s of check.rows) {
    for (const v of Object.keys(s.views)) { const h = check.from[v][s.views[v]]; if (s.sheet || seen.has(v + h) || (only.length && !only.includes(v))) continue; seen.add(v + h); jobs.push({ what: v, view: v, h, set: s.set.length || v === 'home' ? s.set : s.set, nav: check.nav[v] }); }
    if (s.sheet && !only.length && !seen.has(s.sheet.cls + s.sheet.from)) { seen.add(s.sheet.cls + s.sheet.from); jobs.push({ what: `sheet “${s.sheet.title}”`, sheet: s.sheet.cls, h: s.sheet.from, set: s.set }); }
  }
  const groupOf = Object.fromEntries(check.radios.map((r) => [r.id, r.g]));
  const totals = { pieces: 0, extra: 0, moved: 0, chips: 0 }; const faults = new Map(); const wrongJobs = new Set();
  const work = async () => {
    const off = await (await browser.newContext({ ...dev, javaScriptEnabled: false })).newPage(); await off.goto(url); await off.evaluate(COLLECT);
    // The app's own styles round what the app wrote: the running app, with its scripts' output put back piece by piece
    const on = await (await browser.newContext(dev)).newPage(); await on.goto(url); await on.waitForTimeout(600); await on.evaluate(COLLECT);
    await off.evaluate((css) => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }, HOLD);
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const set = job.view && !job.set.some((x) => groupOf[x] === 'nav') ? [...job.set, job.nav] : job.set;
      const A = await off.evaluate(({ set, start, sheet }) => {
        start.forEach((x) => { document.getElementById(x).checked = true; }); set.forEach((x) => { document.getElementById(x).checked = true; });
        const shown = (e) => e.getClientRects().length; const root = sheet ? document.querySelector('.' + sheet + ' .sheet-body') : [...document.querySelectorAll('.njpane')].find(shown);
        return shown(root) ? { wide: root.clientWidth, list: window.__look(root), chips: window.__chips(root), head: root.querySelector(':scope > header.appbar') ? root.querySelector(':scope > header.appbar').offsetHeight : 0 } : null;
      }, { set, start: check.start, sheet: job.sheet });
      const B = await on.evaluate(({ view, html }) => {
        const sheet = document.getElementById('sheet');
        if (view) { document.querySelectorAll('.view').forEach((v) => { v.classList.toggle('on', v.id === 'v-' + view); }); const v = document.getElementById('v-' + view); v.innerHTML = html; v.querySelectorAll('*').forEach((e) => { e.style.animation = 'none'; }); return { wide: v.clientWidth, list: window.__look(v), head: 0 }; }
        document.getElementById('sheetRoot').classList.add('open'); sheet.hidden = false; sheet.style.transform = 'translate(-50%, 0)'; const b = document.getElementById('sheetBody'); b.innerHTML = html; const r = { wide: b.clientWidth, list: window.__look(b), head: 0 }; sheet.hidden = true; return r;
      }, { view: job.view || '', html: map.html[job.h] });
      const fault = (t, what) => { const k = `${job.what}: “${t}”: ${what}`; faults.set(k, (faults.get(k) || 0) + 1); wrongJobs.add(job.what + job.h); };
      if (!A || !B) { fault('', 'not on show'); continue; }
      totals.chips += A.chips.length; for (const c of A.chips) if (c.off > 2) fault(c.t, `${c.off}px out of the middle of its chip`);
      let j = 0, dy = null, free = false; const a0 = A.list, b0 = B.list;
      for (const a of a0) {
        if (a.meant) { free = true; continue; }
        while (j < b0.length && b0[j].meant) { free = true; j++; }
        let k = j; while (k < b0.length && b0[k].t !== a.t) k++;
        if (k >= b0.length) { totals.extra++; if (/^[<a]|^icon/.test(a.t)) fault(a.t, 'only in the tap-through'); continue; }
        for (let q = j; q < k; q++) { if (b0[q].meant) { free = true; continue; } totals.extra++; if (!/^\d+$|^[·:]$/.test(b0[q].t)) fault(b0[q].t, 'only in the app'); }
        const b = b0[k]; j = k + 1; totals.pieces++; if (dy === null) dy = a.y - b.y;
        const what = [];
        if (Math.abs(a.x - b.x) > 1) what.push(`left ${a.x}px, not ${b.x}px`);
        if (Math.abs(a.w - b.w) > 1) what.push(`${a.w}px wide, not ${b.w}px`);
        if (Math.abs(a.h - b.h) > 1) what.push(`${a.h}px tall, not ${b.h}px`);
        for (const p of ['see-through', 'colour', 'type', 'fill', 'underline', 'on', 'lines', 'picture']) if (a[p] !== b[p]) what.push(`${p} ${a[p]}, not ${b[p]}`);
        const by = a.y - dy - b.y; if (Math.abs(by) > 1) { dy = a.y - b.y; if (free) totals.moved++; else what.push(`from here on ${Math.abs(by)}px ${by > 0 ? 'lower' : 'higher'}`); }
        free = false;
        if (what.length) fault(a.t, what.join('; ') + (process.env.STATE ? ` [${set.map((x) => groupOf[x] + '=' + (check.radios.find((r) => r.id === x) || {}).value).join(' ')}]` : ''));
      }
    }
  };
  const total = jobs.length; await Promise.all([work(), work(), work(), work()]); await browser.close();
  const list = [...faults].sort((a, b) => b[1] - a[1]);
  list.slice(0, 80).forEach(([k, n]) => console.log(`  ${String(n).padStart(4)} ×  ${k}`)); if (list.length > 80) console.log(`      … and ${list.length - 80} more`);
  console.log(`${list.length ? 'FAIL' : 'PASS'}  ${totals.pieces} pieces of text, pictures, icons, switches and boxes compared (and ${totals.chips} chips) in ${total} versions of the screens and sheets: ${wrongJobs.size} versions differ (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  process.exit(list.length ? 1 : 0);
})();
