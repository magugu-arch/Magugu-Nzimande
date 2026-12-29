// Does the script-free tap-through look like the app? Each of the 21 screens, as it first opens, is laid
// out twice at phone size: from the tap-through with JavaScript off, and by the running app. Every piece of
// text is then compared: where it sits, how big its box is, its colour, type, background, underline and
// alignment. A stand-in control that lost a style the real button had (a white fill, centred text) shows
// up here, where a word-for-word check would not see it.
//
//   node tests/static_layout.js <Pirates_One.html> <states.json> [view ...]
//
// Differences that are meant, and are listed without failing: a block that only one of the two has (the
// tap-through leaves the ticking countdown out, shows a picker's choices as chips, and adds a line that
// forms carry sample details), and text that only moved down or up because of such a block.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const COLLECT = (rootSel) => {
  const root = [...document.querySelectorAll(rootSel)].find((e) => e.getClientRects().length);
  if (!root) return null;
  const out = []; const seen = new Set();
  const origin = root.getBoundingClientRect(); const sy = root.scrollTop || 0;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (!/\S/.test(n.data)) continue;
    let el = n.parentElement;
    // a bare span the build put round a piece of text that differs between versions is not a box of the app's
    while (el.tagName === 'SPAN' && el.className && /^(?:njv|njf|[WHXY]\d+|\s)+$/.test(el.className) && el.parentElement) el = el.parentElement;
    if (seen.has(el) || el.closest('header.appbar, .tabbar, .toast, .countdown')) continue;
    seen.add(el);
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el);
    out.push({
      t: n.data.replace(/\s+/g, ' ').trim().slice(0, 40), x: Math.round(r.left - origin.left), y: Math.round(r.top - origin.top + sy), w: Math.round(r.width), h: Math.round(r.height),
      colour: cs.color, type: cs.fontSize + '/' + cs.fontWeight, underline: cs.textDecorationLine, align: cs.textAlign,
      // (the chosen tab of a segmented control is white by itself here; in the app a sliding thumb behind it is)
      fill: el.closest('.seg') ? '' : cs.backgroundImage.slice(0, 40) + ' ' + cs.backgroundColor,
    });
  }
  return out;
};

(async () => {
  const [file, statesFile, ...only] = process.argv.slice(2);
  if (!file || !statesFile) { console.error('usage: node tests/static_layout.js <Pirates_One.html> <states.json> [view ...]'); process.exit(2); }
  const check = JSON.parse(fs.readFileSync(statesFile, 'utf8'));
  const url = 'file://' + path.resolve(file);
  const browser = await chromium.launch();
  const dev = { ...devices['iPhone 13'], deviceScaleFactor: 1 };
  const off = await (await browser.newContext({ ...dev, javaScriptEnabled: false })).newPage();
  await off.goto(url);
  let pieces = 0, wrong = 0, moved = 0, extra = 0;
  for (const view of (only.length ? only : Object.keys(check.base))) {
    await off.evaluate((id) => { document.getElementById('nj' + id).checked = true; }, check.base[view]);
    const A = await off.evaluate(COLLECT, '.njpane');
    // The running app, opened fresh on this screen: the same sample account and the same moment in time
    const ctx = await browser.newContext({ ...dev, reducedMotion: 'reduce' });
    await ctx.addInitScript((T0) => { try { if (!localStorage.getItem('pirates-one:v1')) localStorage.setItem('pirates-one:v1', JSON.stringify({ account: { name: 'Spoko', email: '', id: 'SUP-7K2MQ', created: T0 } })); } catch (_) { /* nothing stored */ } }, check.T0);
    const on = await ctx.newPage();
    if (check.T0) await on.clock.setFixedTime(check.T0);
    await on.goto(`${url}?${view}#${view}`);
    await on.waitForTimeout(1200);
    const B = await on.evaluate(COLLECT, '#v-' + view);
    await ctx.close();
    if (!A || !B) { console.log(`FAIL  ${view}: not on show (${A ? 'the app' : 'the tap-through'})`); wrong++; continue; }
    const notes = []; let j = 0, dy = null, bad = 0;
    for (const a of A) {
      let k = j; while (k < B.length && B[k].t !== a.t) k++;
      if (k >= B.length) { extra++; notes.push(`      only without scripts: “${a.t}”`); continue; }
      for (let q = j; q < k; q++) { extra++; notes.push(`      only with scripts: “${B[q].t}”`); }
      const b = B[k]; j = k + 1; pieces++;
      if (dy === null) dy = a.y - b.y;
      const what = [];
      if (Math.abs(a.x - b.x) > 2) what.push(`left ${a.x}px, not ${b.x}px`);
      if (Math.abs(a.w - b.w) > 2) what.push(`${a.w}px wide, not ${b.w}px`);
      if (Math.abs(a.h - b.h) > 2) what.push(`${a.h}px tall, not ${b.h}px`);
      for (const p of ['colour', 'type', 'fill', 'underline', 'align']) if (a[p] !== b[p]) what.push(`${p} ${a[p]}, not ${b[p]}`);
      if (Math.abs((a.y - dy) - b.y) > 2) { const by = (a.y - dy) - b.y; dy = a.y - b.y; if (!what.length) { moved++; notes.push(`      from “${a.t}” on, ${Math.abs(by)}px ${by > 0 ? 'lower' : 'higher'}`); } }
      if (what.length) { bad++; notes.push(`  X   “${a.t}”: ${what.join('; ')}`); }
    }
    wrong += bad;
    console.log(`${bad ? 'FAIL' : 'PASS'}  ${view}: ${A.length} pieces of text${bad ? `, ${bad} look different` : ' look the same'}`);
    notes.slice(0, 16).forEach((n) => console.log(n));
    if (notes.length > 16) console.log(`      … and ${notes.length - 16} more`);
  }
  await browser.close();
  console.log(`\n${pieces} pieces of text compared on ${only.length || Object.keys(check.base).length} screens: ${wrong} look different; ${extra} are in only one of the two and ${moved} places moved because of that (meant: see the top of this file)`);
  process.exit(wrong ? 1 : 0);
})();
