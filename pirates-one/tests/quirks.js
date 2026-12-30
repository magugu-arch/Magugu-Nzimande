// Does the page survive a viewer that puts a line of its own above it? WhatsApp's viewer on an iPhone does,
// and a page whose doctype does not come first is read in "quirks mode", with older rules for names, tables,
// line heights and sizes. Every version of every screen and sheet is laid out twice, with the same things refused both times: once with
// the doctype first and once with a line above it. Every box on show must have the same look, the same
// place from side to side, the same width and the same height. (Up and down is judged by the heights: one
// box that grew would move everything below it.)
// One difference is known and allowed: quirks mode gives a line that holds only small labels no more room
// than the labels need, so a block with such a line may come out a little shorter (up to 10px, or 12% of a
// long one). Never taller, and text itself never changes.
//
//   node tests/quirks.js <Pirates_One.html> <states.json> [chromium|webkit ...]
const fs = require('fs');
const { openFile, closeAll } = require('./viewers');

const MEASURE = ({ part, start }) => {
  const hold = document.createElement('style'); hold.textContent = 'html .njpane.njpane.njpane, html .njsh.njsh .sheet-body.sheet-body, html .njsh.njsh .sheet { animation: none !important; }'; document.head.appendChild(hold);
  document.querySelectorAll('details').forEach((d) => { d.open = true; });
  const out = {}, tick = (x) => { document.getElementById(x).checked = true; };
  for (const { id, set } of part) {
    start.forEach(tick); set.forEach(tick);
    const root = [...document.querySelectorAll('.njsh')].find((e) => e.getClientRects().length) || [...document.querySelectorAll('.njpane')].find((e) => e.getClientRects().length);
    const rows = [];
    for (const el of [root, ...root.querySelectorAll('*'), ...document.querySelectorAll('.njtabs *')]) {
      const r = el.getClientRects()[0]; if (!r || (el.namespaceURI !== 'http://www.w3.org/1999/xhtml' && el.nodeName !== 'svg')) continue;
      const c = getComputedStyle(el);
      rows.push([el.nodeName.toLowerCase() + '.' + (el.getAttribute('class') || ''), (el.children.length ? '' : el.textContent.trim().slice(0, 24)), [r.left, r.width].map((n) => Math.round(n * 2) / 2).join(' '), [c.color, c.backgroundColor, c.fontSize, c.fontWeight, c.lineHeight, c.textAlign, c.textDecorationLine, c.position, c.display].join(' '), /\S/.test(el.textContent) && !el.children.length ? Math.round(r.height * 2) / 2 : '', /\S/.test(el.textContent) && !el.children.length ? 0 : r.height]);
    }
    out[id] = rows;
  }
  return out;
};

(async () => {
  const [file, statesFile, ...engines] = process.argv.slice(2);
  const check = JSON.parse(fs.readFileSync(statesFile, 'utf8'));
  // One state for each different screen and each different sheet
  const seen = new Set(); const states = []; const navs = new Set(check.radios.filter((r) => r.g === 'nav').map((r) => r.id));
  check.rows.forEach((s, n) => {
    const add = (k, id, set) => { if (!seen.has(k)) { seen.add(k); states.push({ id, set }); } };
    if (s.sheet) add('sheet ' + s.sheet.cls + s.sheet.reads, `${n}, sheet “${s.sheet.title}”`, s.set);
    else for (const v in s.views) add(v + s.views[v], `${n}, ${v}`, s.set.some((x) => navs.has(x)) ? s.set : [...s.set, check.nav[v]]);
  });
  let failed = 0;
  await Promise.all((engines.length ? engines : ['webkit', 'chromium']).map(async (engine) => {
    const open = (whatsapp) => openFile(file, { engine, whatsapp, width: 393, height: 705 });
    const pages = await Promise.all([open('below'), open(true)]);
    const modes = await Promise.all(pages.map((p) => p.evaluate(() => document.compatMode)));
    if (modes.join() !== 'CSS1Compat,BackCompat') throw new Error(`${engine}: not opened as meant (${modes})`);
    let boxes = 0; const bad = [], odd = {}; let tighter = 0;
    for (let k = 0; k < states.length; k += 60) {
      const part = states.slice(k, k + 60);
      const [a, b] = await Promise.all(pages.map((p) => p.evaluate(MEASURE, { part, start: check.start })));
      for (const { id } of part) {
        const x = a[id], y = b[id]; boxes += x.length;
        if (x.length !== y.length) { bad.push(`state ${id}: ${x.length} boxes ≠ ${y.length}`); continue; }
        for (let i = 0; i < x.length; i++) {
          if (x[i][5] !== y[i][5]) tighter++;
          if (x[i].slice(0, 5).join() !== y[i].slice(0, 5).join() || y[i][5] > x[i][5] + 1 || y[i][5] < Math.min(x[i][5] * .88, x[i][5] - 10) - 1) { odd[x[i][0]] = (odd[x[i][0]] || 0) + 1; if (bad.length && bad[bad.length - 1].startsWith(`state ${id}:`)) continue; bad.push(`state ${id}: ${x[i][0]} “${x[i][1]}”: ${x[i].slice(2).join(' | ')} ≠ ${y[i].slice(2).join(' | ')}`); }
        }
      }
    }
    if (bad.length) failed++;
    console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${engine}: ${states.length} different screens and sheets, ${boxes} boxes, the same with a line above the doctype as without (${tighter} blocks a little shorter)${bad.length ? `: ${bad.length} differ` : ''}`);
    bad.slice(0, 12).forEach((t) => console.log('      ' + t));
    for (const k in odd) console.log(`      ${odd[k]} × ${k}`);
    await Promise.all(pages.map((p) => p.close()));
  }));
  await closeAll();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
