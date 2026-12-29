// The tap-through with JavaScript off: every state shows what the running app showed, and every control
// answers a tap.
//
// An HTML file opened from WhatsApp, Files or Mail on an iPhone runs no scripts. static_app.js writes the
// app's recorded states into the file for that case. This test opens the file with JavaScript switched
// off, at phone size, and checks, for every recorded state:
//   - the right screen is on show, and it reads word for word as the running app read in that state
//     (the build step noted the words; see --save-check);
//   - a sheet or a message is on show exactly when the app showed one, with the same words;
//   - every control on show can be tapped: it is a label for an input that exists, and a tap at its
//     middle lands on it (nothing lies over it);
//   - nothing scrolls sideways.
// Then it taps for real: every control of every screen as it first opens, and a long walk through the
// app, checking each tap lands where its label says and that the page address never changes.
//
//   node tests/static.js <Pirates_One.html> <states.json> [--shots dir]
//
// Chromium only. It cannot stand in for an iPhone: see TESTING.md.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const flag = (name) => { const k = args.indexOf(name); return k < 0 ? null : args.splice(k, 2)[1]; };
const shots = flag('--shots');
const file = path.resolve(args[0]);
const check = JSON.parse(fs.readFileSync(path.resolve(args[1]), 'utf8'));

/* In the page (no scripts of its own run; these are the test's) */
const PROBE = (states) => {
  const words = (el) => {
    // The words on show, hidden alternatives left out (innerText counts hidden text inside drawings)
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const out = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) { if (/\S/.test(n.data) && n.parentElement.getClientRects().length) out.push(n.data); }
    return out.join(' ').replace(/\s+/g, ' ').trim();
  };
  const shown = (e) => e.getClientRects().length > 0;
  const out = { bad: [], wrong: 0, taps: 0, notes: 0, own: 0, dead: 0, covered: 0, sideways: 0, jumps: 0, perView: {} };
  const kinds = {};
  const fail = (id, what, kind = 'reads') => { if (kind === 'reads') out.wrong++; kinds[kind] = (kinds[kind] || 0) + 1; if (kinds[kind] <= 12) out.bad.push(`state ${id}: ${what}`); };
  // "Show more" blocks open with a tap, without scripts: open them all, so what is inside is checked too
  document.querySelectorAll('details').forEach((d) => { d.open = true; });
  const diff = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return `…${a.slice(Math.max(0, i - 30), i + 50)}… ≠ …${b.slice(Math.max(0, i - 30), i + 50)}…`; };
  for (const s of states) {
    const radio = document.getElementById('nj' + s.id);
    if (!radio) { fail(s.id, 'no input for it'); continue; }
    radio.checked = true;
    const pv = out.perView[s.view] = out.perView[s.view] || { states: 0, taps: 0, notes: 0 };
    pv.states++;
    const panes = [...document.querySelectorAll('.njpane')].filter(shown);
    if (panes.length !== 1 || panes[0].parentElement.id !== 'v-' + s.view) { fail(s.id, `${panes.length} screens on show (${panes.map((p) => p.parentElement.id)}), wanted v-${s.view}`); continue; }
    const pane = panes[0];
    const reads = [...pane.children].filter((c) => !c.matches('header.appbar') && getComputedStyle(c).display !== 'none').map(words).filter(Boolean).join(' ');
    if (reads !== s.reads) fail(s.id, 'screen reads differently: ' + diff(reads, s.reads));
    const sheets = [...document.querySelectorAll('.njsh')].filter(shown);
    if (s.sheet === null) { if (sheets.length) fail(s.id, 'a sheet is on show and none should be'); }
    else if (sheets.length !== 1) fail(s.id, `${sheets.length} sheets on show, wanted 1`);
    else { const t = words(sheets[0].querySelector('.sheet-body')); if (t !== s.sheet) fail(s.id, 'sheet reads differently: ' + diff(t, s.sheet)); }
    const says = [...document.querySelectorAll('.njx')].filter(shown).map(words);
    if ((s.says === null && says.length) || (s.says !== null && (says.length !== 1 || says[0] !== s.says.replace(/\s+/g, ' ').trim()))) fail(s.id, `message on show: ${JSON.stringify(says)}, wanted ${JSON.stringify(s.says)}`);
    if (pane.scrollWidth > pane.clientWidth + 1) { out.sideways++; fail(s.id, `scrolls sideways by ${pane.scrollWidth - pane.clientWidth}px`, 'sideways'); }
    // Every control on show answers a tap
    const top = sheets[0] || null;                           // with a sheet up, only the sheet can be reached
    const scope = top || document.getElementById('v-' + s.view);
    // (a control that does nothing in the app in this state, such as the filter that is already chosen,
    // does nothing here too: the build step counted those, and the count must match)
    let quiet = 0;
    for (const b of scope.querySelectorAll('.njb')) {
      if (!shown(b) || b.getAttribute('aria-disabled') === 'true' || b.classList.contains('njq')) continue;
      if (b.tagName === 'LABEL') continue;
      if (b.tagName === 'A') {                              // a link to a section of this screen
        const t = document.getElementById((b.getAttribute('href') || '').slice(1));
        if (t && shown(t)) { out.jumps++; continue; }
      }
      if (![...b.children].some((c) => c.classList.contains('njl') && shown(c))) quiet++;
    }
    if (quiet !== s.still) { out.dead += Math.abs(quiet - s.still); fail(s.id, `${quiet} controls on show do nothing when tapped; the app has ${s.still} such in this state`, 'dead'); }
    for (const l of scope.querySelectorAll('label[for]')) {
      if (!shown(l)) continue;
      const t = document.getElementById(l.htmlFor);
      if (!t) { out.dead++; fail(s.id, `label for “${l.htmlFor}” has nothing to point at`, 'dead'); continue; }
      if (t.tagName !== 'INPUT' || /^(text|email|tel|number|search)$/.test(t.type)) continue;     // the name beside a field
      out.taps++; pv.taps++;
      if (t.classList.contains('njn')) { out.notes++; pv.notes++; }
      if (!t.classList.contains('njr') && !t.classList.contains('njn')) out.own++;
      // A tap at its middle lands on it
      const scroller = l.closest('.sheet-body, .njpane');
      if (scroller && scroller.contains(l)) l.scrollIntoView({ block: 'center', inline: 'center' });
      const r = l.getClientRects()[0];     // (a link in running text can wrap: its first line is where it is tapped)
      // (the dimmed backdrop behind a sheet is tapped above the sheet)
      const hit = l.closest('.sheet-scrim') ? document.elementFromPoint(innerWidth / 2, 6)
        : document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)));
      const own = hit && (hit === l || l.contains(hit) || (hit.closest('label') === l));
      // a tick box inside its own label takes the tap for the label
      if (!own && !(hit && hit.tagName === 'INPUT' && hit.id === l.htmlFor)) { out.covered++; fail(s.id, `“${words(l).slice(0, 30) || l.getAttribute('aria-label') || l.htmlFor}” is covered by ${hit ? hit.tagName + '.' + String(hit.className).slice(0, 40) : 'nothing'}`, 'covered'); }
    }
  }
  document.getElementById('nj' + states[0].id).checked = true;
  return out;
};

(async () => {
  const browser = await chromium.launch();
  const results = []; let ok = true;
  const say = (pass, text) => { results.push([pass, text]); if (!pass) ok = false; console.log(`${pass ? 'PASS' : 'FAIL'}  ${text}`); };
  for (const [name, dev] of [['iPhone 13', devices['iPhone 13']], ['Pixel 7', devices['Pixel 7']]]) {
    const ctx = await browser.newContext({ ...dev, deviceScaleFactor: 1, javaScriptEnabled: false });
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('file://' + file);
    const url0 = page.url();
    const open = await page.evaluate(() => {
      const shown = (e) => e && e.getClientRects().length > 0;
      const pane = [...document.querySelectorAll('.njpane')].find(shown);
      const hero = pane && pane.querySelector('.hero .ph');
      return {
        view: pane ? pane.parentElement.id : '', bar: shown(pane && pane.querySelector('header.appbar')), tabs: [...document.querySelectorAll('.njtabs .tab')].filter(shown).length,
        hero: !!hero && getComputedStyle(hero).backgroundImage.startsWith('url('), els: document.querySelectorAll('*').length,
        sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight,
      };
    });
    say(open.view === 'v-home' && open.bar && open.tabs === 5 && open.hero, `${name}, JavaScript off: opens on Home with its picture, the header and the five tabs (${open.els} elements in the page)`);
    say(open.sw <= open.cw && open.sh <= open.ch + 1, `${name}: the page itself does not scroll or slide; each screen scrolls inside the app`);

    // Every state, checked in the page
    const t0 = Date.now();
    const order = [check.states.find((s) => s.id === check.start), ...check.states.filter((s) => s.id !== check.start)];
    const r = await page.evaluate(PROBE, order);
    say(r.wrong === 0, `${name}: all ${check.states.length} recorded states show the right screen, sheet and message, word for word (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    say(r.dead === 0 && r.covered === 0, `${name}: every control on show can be tapped: ${r.taps} tap targets, ${r.dead} dead, ${r.covered} covered by something else`);
    say(r.sideways === 0, `${name}: no screen scrolls sideways`);
    r.bad.slice(0, 40).forEach((b) => console.log('      ' + b));
    console.log(`      ${r.jumps} links to a section of the same screen use the page address (they work where a preview follows such links)`);
    console.log(`      ${r.notes} of ${r.taps} tap targets (${(100 * r.notes / r.taps).toFixed(1)}%) open the “not in this preview” note; ${r.own} are tick boxes and choices the browser keeps by itself`);
    if (name === 'iPhone 13') for (const v of Object.keys(r.perView)) console.log(`      ${v.padEnd(14)} ${String(r.perView[v].states).padStart(4)} states, ${String(r.perView[v].taps).padStart(6)} tap targets, ${String(r.perView[v].notes).padStart(4)} notes`);

    // Real taps
    const at = () => page.evaluate(() => { const c = document.querySelector('.njr:checked'); return c ? c.id : ''; });
    // The k-th control on show (k < 0: only count them): scrolled into view, with where to tap it
    const labelAt = (k) => page.evaluate((k) => {
      const shown = (e) => e.getClientRects().length > 0;
      const sheet = [...document.querySelectorAll('.njsh')].find(shown);
      const pane = [...document.querySelectorAll('.njpane')].find(shown);
      const scope = sheet ? [sheet] : [pane, [...document.querySelectorAll('.njtabs')].find(shown)];
      const all = [];
      for (const root of scope) for (const l of root.querySelectorAll('label[for]')) if (shown(l) && /^nj\d/.test(l.htmlFor) && !l.closest('.sheet-scrim')) all.push(l);
      if (k < 0) return all.length;
      const l = all[k];
      if (l.closest('.sheet-body, .njpane') && !l.closest('header.appbar')) l.scrollIntoView({ block: 'center', inline: 'center' });
      const b = l.getClientRects()[0];
      return { to: l.htmlFor, x: Math.min(innerWidth - 2, Math.max(1, b.left + b.width / 2)), y: Math.min(innerHeight - 2, Math.max(1, b.top + b.height / 2)), text: (l.getAttribute('aria-label') || l.textContent || l.parentElement.textContent).replace(/\s+/g, ' ').trim().slice(0, 40) };
    }, k);
    const set = (id) => page.evaluate((x) => { document.getElementById(x).checked = true; }, id);
    let tapped = 0; const wrong = [];
    // 1. every control of every screen as it first opens
    for (const view of Object.keys(check.base)) {
      const home = 'nj' + check.base[view];
      await set(home);
      const n = await labelAt(-1);
      for (let k = 0; k < n; k++) {
        await set(home);
        const l = await labelAt(k);
        await page.touchscreen.tap(l.x, l.y);
        const now = await at(); tapped++;
        if (now !== l.to) wrong.push(`${view}: “${l.text}” led to ${now}, its label says ${l.to}`);
      }
    }
    say(wrong.length === 0, `${name}: tapped every control on all ${Object.keys(check.base).length} screens as they first open: ${tapped} taps, each landed where its label points`);
    wrong.slice(0, 15).forEach((w) => console.log('      ' + w));
    // 2. a long walk, the way a person wanders
    await set('nj' + check.start);
    let seed = 20260102; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    let steps = 0; const lost = []; const seen = new Set();
    for (; steps < 400; steps++) {
      const n = await labelAt(-1);
      if (!n) { lost.push(`stuck in ${await at()}: nothing to tap`); break; }
      const l = await labelAt(Math.floor(rnd() * n));
      await page.touchscreen.tap(l.x, l.y);
      const now = await at(); seen.add(now);
      if (now !== l.to) lost.push(`“${l.text}” led to ${now}, its label says ${l.to}`);
    }
    say(lost.length === 0, `${name}: a ${steps}-tap walk through the app reached ${seen.size} different states and never missed`);
    lost.slice(0, 10).forEach((w) => console.log('      ' + w));
    say(page.url() === url0 && errors.length === 0, `${name}: the page address never changed (no link was followed, nothing reloaded)`);
    if (shots && name === 'iPhone 13') {
      fs.mkdirSync(shots, { recursive: true });
      for (const view of Object.keys(check.base)) { await set('nj' + check.base[view]); await page.screenshot({ path: path.join(shots, `static-${view}.png`) }); }
    }
    await ctx.close();
  }
  await browser.close();
  const failed = results.filter(([p]) => !p).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
