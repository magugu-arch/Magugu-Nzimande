// The same taps, side by side: the running app, and the tap-through of it with JavaScript off.
//
// The build writes what the tap-through should show from a recording in which one thing at a time was
// followed. A person does things in any order. So this test wanders: it picks a control on show in the
// tap-through, taps it, makes the same tap in the running app, and compares every word on the screen and in
// the sheet, the list of controls, and which of them are on, after every step.
//
//   node tests/lockstep.js <Pirates_One.html> <states.json> [--walks 24] [--steps 60] [--seed 1] [--walk n]
//
// What it allows for, because the tap-through says so or cannot do it:
//   - it follows one booking, one photo and one notice at a time, and stops after a few entries in the
//     Passport. It then says so with a message of its own; the app is left as it is for that tap.
//   - choices made in a form stay as they were left when the form is opened again (the app starts afresh), and so do the captions and low-data switches of the player.
//   - a record of consent changes keeps the first four for each switch, and the app shows the last twenty.
//   - someone signed out who asks for something that needs an account, and makes one, asks again; the app goes
//     straight on with it.
//   - Match Centre opens on the men's fixtures every time.
//   - references (BS-7F3K) are the same every time, and lists are compared whatever their order.
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { HELPER } = require('../src/static_crawl');
const { READ, ASKS, CONSENTS, INSTEAD, STOPS, NO_FILES, STICKY } = require('../src/static_parts');

const args = process.argv.slice(2);
const flag = (name, d) => { const k = args.indexOf(name); return k < 0 ? d : +args.splice(k, 2)[1]; };
const WALKS = flag('--walks', 24), STEPS = flag('--steps', 60), SEED = flag('--seed', 1), ONLY = flag('--walk', -1);
const file = path.resolve(args[0]); const check = JSON.parse(fs.readFileSync(path.resolve(args[1]), 'utf8'));
const OWN = [...INSTEAD.map((x) => x[2]), STOPS, NO_FILES];

/* In the tap-through */
const STAND = () => {
  // The pull to the top as a screen opens (tests/static.js tries it) would undo the scrolling to a control
  const hold = document.createElement('style'); hold.textContent = '@keyframes njpull0 { to { opacity: 1 } } @keyframes njpull1 { to { opacity: 1 } } @keyframes njpull2 { to { opacity: 1 } } html .njsh .sheet { animation: none !important }'; document.head.appendChild(hold);
  const shown = (e) => e.getClientRects().length > 0;
  const says = (e) => { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let t = ''; for (let n = w.nextNode(); n; n = w.nextNode()) if (shown(n.parentElement)) t += n.data; return t; };
  const scope = () => [...document.querySelectorAll('.njsh')].find(shown) || [...document.querySelectorAll('.njpane')].find(shown);
  const CTRL = '.njb, button[type="reset"], input.njnat, label.check > input, .switch input';
  window.__tt = {
    list() {
      document.querySelectorAll('details').forEach((d) => { d.open = true; });      // ("show more" blocks: open in both)
      const s = scope(), body = s.querySelector('.sheet-body') || s;
      return [...body.querySelectorAll(CTRL)].filter((e) => shown(e) && !e.closest('header.appbar') && e.getAttribute('aria-disabled') !== 'true').map((e) => (e.getAttribute('aria-label') || (e.tagName === 'INPUT' ? '' : says(e))).replace(/\s+/g, ' ').trim());
    },
    // Which of them are on: chosen, ticked or switched on
    on() {
      const s = scope(), body = s.querySelector('.sheet-body') || s;
      return [...body.querySelectorAll(CTRL)].filter((e) => shown(e) && !e.closest('header.appbar') && e.getAttribute('aria-disabled') !== 'true').map((e) => {
        const own = e.previousElementSibling; if (own && own.matches('.njt') && own.id === e.htmlFor) return own.checked;
        return e.tagName === 'INPUT' ? e.checked : e.getAttribute('aria-pressed') === 'true' || e.getAttribute('aria-selected') === 'true' || [...e.querySelectorAll('.njon')].some(shown);
      });
    },
    // A sheet that opens again is a fresh one in the app: the marks that only the browser keeps start again too
    fresh() { const s = scope(); s.querySelectorAll('.njt, input[type="checkbox"]').forEach((e) => { e.checked = e.defaultChecked; }); },
    where(k) {      // k: a control of the screen or sheet; 'tab2', 'back', 'bell', 'me', 'X'
      const s = scope(); let e;
      if (k === 'X') e = s.querySelector('.sheet-head .iconbtn'); else if (/^tab/.test(k)) e = [...document.querySelectorAll('.njtabs .tab')].filter(shown)[+k.slice(3)];
      else if (k === 'back') e = s.querySelector('header .iconbtn'); else if (k === 'bell' || k === 'me') e = [...s.querySelectorAll('header.appbar > .iconbtn')].slice(k === 'bell' ? -2 : -1)[0];
      else e = [...(s.querySelector('.sheet-body') || s).querySelectorAll(CTRL)].filter((x) => shown(x) && !x.closest('header.appbar') && x.getAttribute('aria-disabled') !== 'true')[k];
      if (!e || !shown(e)) return null;
      if (typeof k === 'number') e.scrollIntoView({ block: 'center', inline: 'center' });
      const lab = e.tagName === 'LABEL' ? e : [...e.querySelectorAll('.njl')].find(shown);
      const b = (e.tagName === 'INPUT' && e.closest('label') || e).getClientRects()[0];
      return { x: Math.min(innerWidth - 2, Math.max(1, b.left + b.width / 2)), y: Math.min(innerHeight - 2, Math.max(1, b.top + b.height / 2)), to: lab ? lab.htmlFor : '' };
    },
    words(brief) {
      const get = (root) => { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const out = []; for (let n = w.nextNode(); n; n = w.nextNode()) if (/\S/.test(n.data) && shown(n.parentElement) && !(brief && n.parentElement.closest('#v-profile .ledger')) && !n.parentElement.closest('header.appbar, .njhint, .nzoff, textarea, details:not([open]) > :not(summary)')) out.push(n.data); return out; };
      const sheet = [...document.querySelectorAll('.njsh')].find(shown), pane = [...document.querySelectorAll('.njpane')].find(shown);
      return { view: pane.parentElement.id.slice(2), title: sheet ? sheet.querySelector('.sheet-head .h3').textContent : '', screen: get(pane), sheet: sheet ? get(sheet.querySelector('.sheet-body')) : [], bar: pane.querySelector('header .title').textContent.trim(), off: [...pane.querySelectorAll('.nzoff')].some(shown) };
    },
  };
};
/* In the running app */
const APP = () => {
  const H = window.__nj;
  window.__app = {
    list() { document.querySelectorAll('details').forEach((d) => { d.open = true; }); return H.list(H.root()).filter((c) => !/^(ext|text|off)$/.test(c.kind) && c.text !== 'Play again').flatMap((c) => (c.kind === 'select' ? c.opts.map(([val, text]) => ({ i: c.i, val, text })) : [{ i: c.i, text: c.text, kind: c.kind, act: c.act || '' }])); },
    on() { const at = (c) => H.root().querySelector(`[data-njc="${c.i}"]`); return H.list(H.root()).filter((c) => !/^(ext|text|off)$/.test(c.kind) && c.text !== 'Play again').flatMap((c) => { const e = at(c); return c.kind === 'select' ? c.opts.map(([val]) => val === e.value) : [e.checked === true || e.getAttribute('aria-pressed') === 'true' || e.getAttribute('aria-selected') === 'true']; }); },
    words(brief) {
      H.refresh(); document.querySelectorAll('details').forEach((d) => { d.open = true; });
      const shown = (e) => e.getClientRects().length > 0;
      const get = (root) => { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const out = []; for (let n = w.nextNode(); n; n = w.nextNode()) { const p = n.parentElement; if (/\S/.test(n.data) && (p.tagName === 'OPTION' ? shown(p.closest('select')) : shown(p)) && !(brief && p.closest('#v-profile .ledger')) && !p.closest('.countdown, #clipAgain, textarea, details:not([open]) > :not(summary)')) out.push(n.data); } return out; };
      const off = document.getElementById('offlineBar');
      return { view: H.view().id.slice(2), title: H.sheetOpen() ? document.getElementById('sheetTitle').textContent : '', screen: get(H.view()), sheet: H.sheetOpen() ? get(document.getElementById('sheetBody')) : [], bar: document.getElementById('hdrTitle').textContent.trim(), off: !off.hidden, long: Object.values(H.log()).some((n) => n > 4) || Object.values(H.log()).reduce((a, n) => a + n, 0) > 20 };
    },
    async tap(k) {
      if (k === 'X') await H.act('X');
      else if (typeof k === 'object') await H.act(k);
      else {
        const e = /^tab/.test(k) ? document.querySelectorAll('.tabbar:not(.njtabs) .tab')[+k.slice(3)] : k === 'back' ? document.getElementById('backBtn') : k === 'bell' ? document.getElementById('bellBtn') : document.querySelector('.appbar a[href="#profile"]');
        e.click();
      }
      await H.settle();
      const t = document.getElementById('toast'); return t ? t.textContent : '';
    },
    // Match Centre with this team and this list
    async plain(team, tab) { if (H.view().id !== 'v-match') return; const a = document.querySelector(`#v-match [data-team="${team}"]`), b = document.querySelector(`#mcSeg [data-seg="${tab}"]`); if (a.getAttribute('aria-pressed') !== 'true') a.click(); if (b.getAttribute('aria-selected') !== 'true') b.click(); await H.settle(); },
  };
};
// Compared word by word, whatever their order: a list the tap-through keeps in an order of its own is still right
const tidy = (list) => list.join(' ').replace(/\b(BS|FM|IN|TX|NT|RPT|DSR|rdm|SUP)-[A-Z0-9]+/g, '$1-#').replace(/\d\d:\d\d:\d\dZ?/g, 'time').split(/\s+/).filter(Boolean);
const differ = (a, b) => {
  const n = new Map(); for (const w of tidy(a)) n.set(w, (n.get(w) || 0) + 1); for (const w of tidy(b)) n.set(w, (n.get(w) || 0) - 1);
  const more = [...n].filter(([, k]) => k > 0).map(([w]) => w), less = [...n].filter(([, k]) => k < 0).map(([w]) => w);
  return more.length || less.length ? `only in the tap-through: ${more.slice(0, 24).join(' ')}; only in the app: ${less.slice(0, 24).join(' ')}` : '';
};

(async () => {
  const src = fs.readFileSync(file, 'utf8').replace(/url\(data:(?:image|font)\/[a-z0-9+-]+;base64,[^)]+\)/g, 'none');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p1-step-')); const light = path.join(dir, 'light.html'); fs.writeFileSync(light, src);
  const browser = await chromium.launch(); const size = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' };
  const radioOf = new Map(check.radios.map((r) => [r.id, r]));
  let taps = 0, own = 0, known = 0; const owns = new Map(); const faults = []; const places = new Set(), kinds = new Set(); const t0 = Date.now();
  const walk = async (w) => {
    const a = await browser.newContext(size), b = await browser.newContext({ ...size, javaScriptEnabled: false });
    await a.addInitScript(`(${HELPER})(${JSON.stringify({ T0: check.T0, own: [], tied: 'none', asks: ASKS })}); window.__njread = ${String(READ).replace('CONSENTS.forEach', JSON.stringify(CONSENTS) + '.forEach')};`);
    const app = await a.newPage(), tt = await b.newPage(); const trail = [];
    try {
      await app.goto('file://' + light); await tt.goto('file://' + light); await app.evaluate(APP); await tt.evaluate(STAND); await app.evaluate(() => window.__nj.settle());
      let seed = SEED * 7919 + w * 104729 + 17; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
      const setIds = (ids) => tt.evaluate((x) => x.forEach((id) => { document.getElementById(id).checked = true; }), ids);
      // Each walk starts on a screen of its own, so that all of them are visited
      const views = Object.keys(check.nav), first = views[w % views.length];
      if (first !== 'home') { await setIds([check.nav[first]]); await app.evaluate(async (v) => { await window.__nj.act({ go: v }); await window.__nj.settle(); }, first); trail.push('go ' + first); }
      let from = first;
      for (let n = 0; n < STEPS; n++) {
        const state = await tt.evaluate(() => window.__tt.words()); const list = await tt.evaluate(() => window.__tt.list()); const real = await app.evaluate(() => window.__app.list());
        const bare = (t) => t.replace(/\s+/g, '').slice(0, 40);
        const off1 = Array.from({ length: Math.max(list.length, real.length) }, (_, i) => i).find((i) => !real[i] || list[i] === undefined || (list[i] && real[i].kind !== 'check' && bare(list[i]) !== bare(real[i].text)));
        if (off1 !== undefined) { faults.push(`walk ${w}: on ${state.view}${state.title ? ' “' + state.title + '”' : ''}, the controls differ (${list.length} and ${real.length}): ${JSON.stringify(list[off1])} and ${JSON.stringify((real[off1] || {}).text)} after ${trail.slice(-8).join(' > ')}`); return; }
        const on1 = await tt.evaluate(() => window.__tt.on()), on2 = await app.evaluate(() => window.__app.on()); const off2 = on1.findIndex((x, i) => x !== on2[i]);
        if (off2 >= 0) { faults.push(`walk ${w}, on ${state.view}${state.title ? ' “' + state.title + '”' : ''}: “${list[off2] || 'a switch'}” is ${on1[off2] ? 'on' : 'off'}, and ${on2[off2] ? 'on' : 'off'} in the app, after ${trail.slice(-9).join(' > ')}`); return; }
        // Mostly a control of the screen or sheet; now and then a tab, Back, the bell or the picture
        let k; const p = rnd();
        if (state.title) k = p < .12 || !list.length ? 'X' : Math.floor(rnd() * list.length);
        else if (p < .06) k = 'tab' + Math.floor(rnd() * 5); else if (p < .1 && check.way[state.view].parent) k = 'back'; else if (p < .12 && state.view !== 'notifications') k = 'bell'; else if (p < .16 && state.view !== 'profile') k = 'me'; else if (!list.length) k = 'tab0'; else k = Math.floor(rnd() * list.length);
        if (typeof k === 'number' && real[k].act === 'resetGo') continue;       // (tests/static.js presses it)
        const at = await tt.evaluate((x) => window.__tt.where(x), k); if (!at) { faults.push(`walk ${w}: cannot find ${k} on ${state.view}`); return; }
        const name = typeof k === 'number' ? list[k] || 'switch' : k; trail.push(name.slice(0, 30));
        await tt.touchscreen.tap(at.x, at.y); taps++; kinds.add(state.view + '/' + state.title + '/' + name);
        const r = radioOf.get(at.to);
        if (r && OWN.includes(r.say)) { own++; { const k = `${r.say.slice(0, 40)} [${state.view} ${state.title} / ${name.slice(0, 40)}]`; owns.set(k, (owns.get(k) || 0) + 1); } continue; }                        // (its own message: the app is left as it is)
        // Back in the tap-through goes to the screen this one was opened from; the app keeps a longer memory
        let toast; const was = name.startsWith('Create account') ? await app.evaluate(() => window.__nj.read()) : null;
        if (k === 'back') { const to = r.value.split('|')[0]; await app.evaluate(async (v) => { await window.__nj.act({ go: v }); await window.__nj.settle(); }, to); } else toast = await app.evaluate((x) => window.__app.tap(x), typeof k === 'number' ? (real[k].val !== undefined ? { i: real[k].i, val: real[k].val } : { i: real[k].i }) : k);
        let X = await tt.evaluate(() => window.__tt.words());
        if (X.view === 'match' && from !== 'match' && r && r.g === 'nav') await app.evaluate((x) => window.__app.plain(...x), r.value.split('|')[1].split('.')); from = X.view;
        // A form that opens again: in the app it is fresh
        if (X.title && X.title !== state.title) await tt.evaluate(() => window.__tt.fresh());
        if (X.title && X.title !== state.title && r && /^(bk|up|qa|qb|ba|bb)$/.test(r.g) && !/\|(clip|gift)$/.test(r.value)) { await setIds(check.start.filter((id) => STICKY.has(radioOf.get(id).g) && (r.g === 'bk' ? /^bk./.test(radioOf.get(id).g) || /^(bfx|bsl)$/.test(radioOf.get(id).g) : radioOf.get(id).g.startsWith(r.g)))); X = await tt.evaluate(() => window.__tt.words()); }
        let Y = await app.evaluate(() => window.__app.words());
        if (Y.long) { X = await tt.evaluate(() => window.__tt.words(1)); Y = await app.evaluate(() => window.__app.words(1)); }
        if (was) { const is = await app.evaluate(() => window.__nj.read()); if (Object.keys(is).some((f) => !/^ac/.test(f) && is[f] !== was[f])) { known++; return; } } places.add(X.view + '/' + X.title);
        const say = r && r.say ? r.say : '';
        const bad = X.view !== Y.view ? `on ${X.view}, the app on ${Y.view}` : X.title !== Y.title ? `sheet “${X.title}”, the app “${Y.title}”` : X.bar !== Y.bar ? `header ${X.bar} / ${Y.bar}` : X.off !== Y.off ? 'the offline line' : differ(X.sheet, Y.sheet) || differ(X.screen, Y.screen) || (say && k !== 'back' && toast !== undefined && tidy([say]).join(' ') !== tidy([toast]).join(' ') ? `says “${say}”, the app “${toast}”` : '');
        if (bad && process.env.DUMP) {
          const on = await tt.evaluate(() => [...document.querySelectorAll('main > input[type=radio]:checked')].map((x) => x.id));
          console.log('      all: ' + trail.join(' > '));
          console.log('      at:', on.map((id) => radioOf.get(id)).filter((x) => x && !check.start.includes(x.id)).map((x) => x.g + '=' + x.value).join(' '));
          console.log((await tt.evaluate((t) => { const o = []; const w = document.createTreeWalker(document.body, 4); while (w.nextNode()) { const n = w.currentNode, e = n.parentElement; if (n.textContent.includes(t) && e.getClientRects().length) { let c = []; for (let x = e, i = 0; x && i < 4; x = x.parentElement, i++) c.push(x.tagName + '.' + x.className); o.push('      ' + n.textContent.trim().slice(0, 90) + ' <- ' + c.join(' < ')); } } return o; }, process.env.DUMP)).join('\n'));
        }
        if (bad) { faults.push(`walk ${w}, step ${n + 1}, on ${X.view}${X.title ? ' “' + X.title + '”' : ''} after ${trail.slice(-9).join(' > ')}:\n        ${bad.slice(0, 700)}`); return; }
      }
    } finally { await a.close(); await b.close(); }
  };
  const todo = ONLY >= 0 ? [ONLY] : [...Array(WALKS).keys()];
  await Promise.all(Array.from({ length: Math.max(2, os.cpus().length) }, async () => { while (todo.length) { const w = todo.shift(); try { await walk(w); } catch (e) { faults.push(`walk ${w}: ${e.message.slice(0, 300)}`); } } }));
  await browser.close(); fs.rmSync(dir, { recursive: true, force: true });
  console.log(`${faults.length ? 'FAIL' : 'PASS'}  ${taps} taps side by side in ${ONLY >= 0 ? 1 : WALKS} walks: ${places.size} different screens and sheets, ${kinds.size} different controls, ${own} of the tap-through's own messages, ${known} walks that ended where an account was made on the way, ${faults.length} that ended in a difference (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  if (process.env.OWNS) console.log([...owns].map(([k, n]) => `      ${n} × ${k}`).join('\n'));
  faults.slice(0, 30).forEach((f) => console.log('      ' + f));
  process.exit(faults.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
