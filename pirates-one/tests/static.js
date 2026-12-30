// The tap-through with JavaScript off: every recorded state shows what the running app showed, and every
// control answers a tap, in two browser engines, and also as WhatsApp's viewer on an iPhone opens the file.
//
// An HTML file opened from WhatsApp, Files or Mail on an iPhone runs no scripts. static_app.js writes the
// app's recorded states into the file for that case. This test opens the file with JavaScript switched
// off, at phone size, and checks:
//   - in every recorded state, every screen that changed reads word for word as the running app read (the
//     build step noted the words; see --save-check), and so does the sheet; no other sheet is on show;
//   - every message appears when its choice is made;
//   - in every version of every screen and sheet, every control on show can be tapped: it is a label for an
//     input that exists, and a tap at its middle lands on it (nothing lies over it); no text lies over other
//     text or is left invisible; nothing scrolls sideways; the screen's name fits in the header.
// Then it taps for real: every control of every screen as it first opens, links to a section, switches,
// screens and sheets that are opened again, the reset button, and a long walk. Each tap must land where its
// label says and move one thing only.
//
// tests/lockstep.js does the other half: it makes the same taps in the running app and compares.
//
//   node tests/static.js <Pirates_One.html> <states.json> [--only name[,name]] [--shots dir]
//
// The places it is opened in run side by side; --only picks some of them by name (see PLACES).
const fs = require('fs');
const path = require('path');
const { openFile, closeAll, sleep } = require('./viewers');

const args = process.argv.slice(2);
const flag = (name) => { const k = args.indexOf(name); return k < 0 ? null : args.splice(k, 2)[1]; };
const shots = flag('--shots'); const only = (flag('--only') || '').split(',').filter(Boolean);
const file = path.resolve(args[0]);
const check = JSON.parse(fs.readFileSync(path.resolve(args[1]), 'utf8'));

const PLACES = {
  'webkit-whatsapp': { say: 'WebKit, as WhatsApp opens it', engine: 'webkit', whatsapp: true, width: 393, height: 705 },
  'webkit-files': { say: 'WebKit, JavaScript off', engine: 'webkit', width: 390, height: 664 },
  'chromium-whatsapp': { say: 'Chromium iPhone 13, as WhatsApp opens it', device: 'iPhone 13', whatsapp: true },
  'chromium-files': { say: 'Chromium iPhone 13, JavaScript off', device: 'iPhone 13' },
  'chromium-android': { say: 'Chromium Pixel 7, JavaScript off', device: 'Pixel 7' },
};

/* In the page (no scripts of its own run; these are the test's) */
const PROBE = ({ check, from, to, looks }) => {
  // (WebKit reports a box even for text in a hidden part of a drawing: there, look for the hidden part itself)
  const shown = (e) => {
    if (!e.getClientRects().length) return false;
    if (e.closest('svg')) for (let p = e; p && p.nodeName !== 'svg'; p = p.parentElement) if (getComputedStyle(p).display === 'none') return false;
    return true;
  };
  const words = (el, skip) => {
    // The words on show, hidden alternatives left out (innerText counts hidden text inside drawings)
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const out = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) { if (/\S/.test(n.data) && !(skip && n.parentElement.closest(skip)) && shown(n.parentElement)) out.push(n.data); }
    return out.join(' ').replace(/\s+/g, ' ').trim();
  };
  const out = { bad: [], wrong: 0, screens: 0, sheets: 0, versions: 0, taps: 0, own: 0, dead: 0, covered: 0, sideways: 0, overlaps: 0, faded: 0, says: 0, unsaid: 0 };
  const kinds = {}; const seen = new Set(looks || []);
  const fail = (id, what, kind = 'reads') => { if (kind === 'reads') out.wrong++; kinds[kind] = (kinds[kind] || 0) + 1; if (kinds[kind] <= 12) out.bad.push(`${id}: ${what}`); };
  // "Show more" blocks open with a tap, without scripts: open them all, so what is inside is checked too
  document.querySelectorAll('details').forEach((d) => { d.open = true; });
  // Text lying over other text: the boxes of the words themselves, a little trimmed (letters rarely fill their line)
  const overlapping = (root, skip) => {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const boxes = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const el = n.parentElement;
      if (!/\S/.test(n.data) || !el.getClientRects().length || el.closest('.sr, svg') || (skip && el.closest(skip))) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden') continue;
      // Only the part on show: what a box cuts off (a long name, the far end of a rail) is not on top of anything
      let cut = { left: -1e6, right: 1e6, top: -1e6, bottom: 1e6 }, faint = false;
      for (let e = el; e && e !== root.parentElement; e = e.parentElement) {
        const o = getComputedStyle(e); if (+o.opacity < .05) faint = true;
        if (o.overflowX === 'visible' && o.overflowY === 'visible') continue;
        const c = e.getBoundingClientRect(); const long = e.classList.contains('njpane') || e.classList.contains('sheet-body');   // (these scroll: all of their length counts)
        cut = { left: Math.max(cut.left, c.left), right: Math.min(cut.right, c.right), top: long ? cut.top : Math.max(cut.top, c.top), bottom: long ? cut.bottom : Math.min(cut.bottom, c.bottom) };
      }
      if (faint) { boxes.faint = boxes.faint || n.data.trim().slice(0, 40); continue; }
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (const r of rg.getClientRects()) {
        const t = r.height * .22, b = { n, l: Math.max(r.left, cut.left) + 1, r: Math.min(r.right, cut.right) - 1, t: Math.max(r.top + t, cut.top), b: Math.min(r.bottom - t, cut.bottom) };
        if (b.r - b.l > 3 && b.b - b.t > 3) boxes.push(b);
      }
    }
    boxes.sort((a, b) => a.t - b.t); const hits = [];
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length && boxes[j].t < boxes[i].b; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.n !== b.n && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2) hits.push(`“${a.n.data.trim().slice(0, 24)}” and “${b.n.data.trim().slice(0, 24)}”`);
    }
    hits.faint = boxes.faint;
    return hits;
  };
  const diff = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return `…${a.slice(Math.max(0, i - 30), i + 50)}… ≠ …${b.slice(Math.max(0, i - 30), i + 50)}…`; };
  // The pull towards a section (tested with real taps) and the slide of a sheet are held still while the page
  // is moved about here
  const hold = document.createElement('style'); hold.textContent = 'html .njpane.njpane.njpane.njpane, html .njsh.njsh.njsh .sheet-body, html .njsh.njsh .sheet { animation: none !important; }'; document.head.appendChild(hold);
  const $ = (id) => document.getElementById(id);
  const groupOf = {}; for (const r of check.radios) groupOf[r.id] = r.g;
  const startOf = {}; for (const id of check.start) startOf[groupOf[id]] = id;
  /** Everything there is to say about how one surface looks and answers. */
  const look = (id, scope, scroller, header) => {
    out.versions++;
    scroller.scrollTop = 0;
    if (header) { const t = header.querySelector('.title').lastElementChild; if (t.scrollWidth > t.clientWidth + 1) { out.overlaps++; fail(id, 'the name does not fit in the header', 'overlaps'); } }
    for (const over of header ? [overlapping(header), overlapping(scroller, 'header.appbar')] : [overlapping(scope)]) {
      if (over.length) { out.overlaps++; fail(id, `text over text: ${over.slice(0, 3).join('; ')}`, 'overlaps'); }
      if (over.faint) { out.faded++; fail(id, `text that cannot be seen: “${over.faint}”`, 'faded'); }
    }
    if (scroller.scrollWidth > scroller.clientWidth + 1) { out.sideways++; fail(id, `scrolls sideways by ${scroller.scrollWidth - scroller.clientWidth}px`, 'sideways'); }
    for (const l of scope.querySelectorAll('label[for], button[type="reset"]')) {
      if (!shown(l)) continue;
      const reset = l.tagName === 'BUTTON', t = reset ? l.form : $(l.htmlFor);
      if (!t) { out.dead++; fail(id, `“${l.htmlFor || l.textContent}” has nothing to point at`, 'dead'); continue; }
      if (!reset && (t.tagName !== 'INPUT' || /^(text|email|tel|number|search)$/.test(t.type))) continue;     // the name beside a field
      out.taps++; if (!reset && !t.classList.contains('njr')) out.own++;
      // A tap at its middle lands on it
      if (scroller.contains(l)) l.scrollIntoView({ block: 'center', inline: 'center' });
      const r = l.getClientRects()[0];     // (a link in running text can wrap: its first line is where it is tapped)
      // (the dimmed backdrop behind a sheet is tapped above the sheet)
      const hit = l.closest('.sheet-scrim') ? document.elementFromPoint(innerWidth / 2, 6)
        : document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)));
      const own = hit && (hit === l || l.contains(hit) || hit.closest('label') === l);
      // a tick box inside its own label takes the tap for the label
      if (!own && !(hit && hit.tagName === 'INPUT' && hit.id === l.htmlFor)) { out.covered++; fail(id, `“${(l.getAttribute('aria-label') || l.textContent || l.parentElement.textContent).trim().slice(0, 30) || l.htmlFor}” is covered by ${hit ? hit.tagName + '.' + String(hit.getAttribute('class')).slice(0, 40) : 'nothing'}`, 'covered'); }
    }
  };
  for (let n = from; n < Math.min(to, check.rows.length); n++) {
    const s = check.rows[n]; const id = `state ${n} (${s.part || 'start'})`;
    s.set.forEach((x) => { $(x).checked = true; });
    const views = Object.keys(s.views); if (!views.length && s.part !== 'sh') views.push('home');
    for (const v of views) {
      if (!s.set.some((x) => groupOf[x] === 'nav')) $(check.nav[v]).checked = true;
      const on = [...document.querySelectorAll('main > .view')].filter(shown);
      if (on.length !== 1 || on[0].id !== 'v-' + v) { fail(id, `${on.length} screens on show (${on.map((p) => p.id)}), wanted v-${v}`); continue; }
      const pane = on[0].querySelector('.njpane'); if (s.views[v] === undefined) continue;
      out.screens++;
      const reads = words(pane, 'header.appbar, .nzoff'); if (reads !== check.reads[v][s.views[v]]) fail(id, `${v} reads differently: ` + diff(reads, check.reads[v][s.views[v]]));
      if (!!s.off !== [...pane.querySelectorAll('.nzoff')].some(shown)) fail(id, `${v}: the offline line is ${s.off ? 'missing' : 'on show'}`);
      const key = v + ' ' + s.views[v]; if (!s.sheet && !seen.has(key)) { seen.add(key); look(`${v}, ${id}`, on[0], pane, pane.querySelector('header.appbar')); }
    }
    const sheets = [...document.querySelectorAll('.njsh')].filter(shown);
    if (!s.sheet) { if (sheets.length) fail(id, 'a sheet is on show and none should be: ' + sheets[0].querySelector('.sheet-head').textContent); }
    else if (sheets.length !== 1) fail(id, `${sheets.length} sheets on show, wanted “${s.sheet.title}”`);
    else {
      out.sheets++;
      const t = words(sheets[0].querySelector('.sheet-body')); if (t !== s.sheet.reads) fail(id, `sheet “${s.sheet.title}” reads differently: ` + diff(t, s.sheet.reads));
      const key = s.sheet.cls + ' ' + s.sheet.reads; if (!seen.has(key)) { seen.add(key); look(`sheet “${s.sheet.title}”, ${id}`, sheets[0], sheets[0].querySelector('.sheet-body')); }
    }
    s.set.forEach((x) => { const o = startOf[groupOf[x]]; $(o).checked = true; });
  }
  if (to >= check.rows.length) for (const r of check.radios) if (r.say) {
    $(r.id).checked = true; out.says++;
    if (![...document.querySelectorAll('.njx')].filter(shown).some((e) => e.textContent.replace(/\s+/g, ' ').trim() === r.say.replace(/\s+/g, ' ').trim())) { out.unsaid++; fail('message', `“${r.say.slice(0, 60)}” does not appear`, 'says'); }
    if (startOf[r.g]) $(startOf[r.g]).checked = true; else $(r.id).checked = false;
  }
  hold.remove(); check.start.forEach((x) => { $(x).checked = true; });
  return { ...out, looks: [...seen] };
};

/** One place, start to finish. Returns its lines. */
async function visit(name, place) {
  const lines = []; let failed = 0, count = 0;
  const say = (pass, text) => { count++; if (!pass) failed++; lines.push(`${pass ? 'PASS' : 'FAIL'}  ${place.say}: ${text}`); };
  const note = (t) => lines.push('      ' + t);
  const page = await openFile(file, place);
  try {
    const url0 = await page.url();
    const open = await page.evaluate(() => {
      const shown = (e) => e && e.getClientRects().length > 0;
      const pane = [...document.querySelectorAll('.njpane')].find(shown);
      const hero = pane && pane.querySelector('.hero .ph');
      return {
        view: pane ? pane.parentElement.id : '', bar: shown(pane && pane.querySelector('header.appbar')), tabs: [...document.querySelectorAll('.njtabs .tab')].filter(shown).length,
        hero: !!hero && getComputedStyle(hero).backgroundImage.startsWith('url('), els: document.querySelectorAll('*').length, mode: document.compatMode, js: document.documentElement.classList.contains('js'),
        sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight, ih: innerHeight,
      };
    });
    if (open.js || open.mode !== (place.whatsapp ? 'BackCompat' : 'CSS1Compat')) throw new Error(`not opened as meant: ${open.mode}, scripts ${open.js ? 'on' : 'off'}`);
    say(open.view === 'v-home' && open.bar && open.tabs === 5 && open.hero, `opens on Home with its picture, the header and the five tabs (${open.els} elements in the page)`);
    say(open.sw <= open.cw && open.sh <= open.ih + 1, 'the page itself does not scroll or slide; each screen scrolls inside the app');

    // Every recorded state, checked in the page, some at a time
    const t0 = Date.now(); let r = null; let looks = [];
    for (let k = 0; k < check.rows.length; k += 200) {
      const x = await page.evaluate(PROBE, { check, from: k, to: k + 200, looks }); looks = x.looks;
      if (!r) r = x; else for (const f in x) if (typeof x[f] === 'number') r[f] += x[f]; else if (f === 'bad') r.bad.push(...x.bad);
    }
    say(r.wrong === 0, `all ${check.rows.length} recorded states show the right screens and sheets, word for word (${r.screens} screens, ${r.sheets} sheets, ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    say(r.unsaid === 0 && r.says > 0, `all ${r.says} messages appear when they should`);
    say(r.dead === 0 && r.covered === 0, `every control on show can be tapped, in all ${r.versions} versions of the screens and sheets: ${r.taps} tap targets, ${r.dead} dead, ${r.covered} covered by something else`);
    say(r.overlaps === 0 && r.faded === 0, 'no text lies over other text or is left invisible, and every name fits in the header');
    say(r.sideways === 0, 'no screen scrolls sideways');
    r.bad.slice(0, 40).forEach(note);

    // Real taps. What is chosen, one line for each set:
    const chosen = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.njr:checked')].map((c) => [c.name, c.id])));
    const restart = () => page.evaluate((ids) => ids.forEach((x) => { document.getElementById(x).checked = true; }), check.start);
    // The k-th control on show (k < 0: only count them): scrolled into view, with where to tap it
    const labelAt = (k) => page.evaluate((k) => {
      const shown = (e) => e.getClientRects().length > 0;
      const sheet = [...document.querySelectorAll('.njsh')].find(shown);
      const scope = sheet ? [sheet] : [...document.querySelectorAll('main > .view')].filter(shown);
      const all = [];
      for (const root of scope) for (const l of root.querySelectorAll('label[for]')) if (shown(l) && /^r[0-9a-z]+$/.test(l.htmlFor) && !l.closest('.sheet-scrim')) all.push(l);
      if (k < 0) return all.length;
      const l = all[k];
      if (l.closest('.sheet-body, .njpane') && !l.closest('header.appbar')) l.scrollIntoView({ block: 'center', inline: 'center' });
      const b = l.getClientRects()[0];
      return { to: l.htmlFor, group: document.getElementById(l.htmlFor).name, x: Math.min(innerWidth - 2, Math.max(1, b.left + b.width / 2)), y: Math.min(innerHeight - 2, Math.max(1, b.top + b.height / 2)), text: (l.getAttribute('aria-label') || l.textContent || l.parentElement.closest('.njb').textContent).replace(/\s+/g, ' ').trim().slice(0, 40) };
    }, k);
    const set = (id) => page.evaluate((x) => { document.getElementById(x).checked = true; }, id);
    // One tap: it must land where its label points, and move one set only
    const tapAndSee = async (l, was) => {
      await page.tap(l.x, l.y); const now = await chosen();
      const moved = Object.keys({ ...was, ...now }).filter((g) => was[g] !== now[g]);
      const good = now[l.group] === l.to && moved.every((g) => g === l.group);
      return { now, good, why: `“${l.text}” should choose ${l.to}; ${moved.map((g) => `${g}: ${was[g]} → ${now[g]}`).join(', ') || 'nothing moved'}` };
    };
    // A tap that leads to a section: once the screen has settled, the section is at the top, and the screen scrolls freely
    const byId = new Map(check.radios.map((s) => [s.id, s])); const navAt = check.groups.nav.indexOf('at'), sections = new Set(); let landings = 0; const astray = [];
    const sectionOf = (id) => { const s = byId.get(id); return s && s.g === 'nav' ? s.value.split('|')[navAt].replace(/:\d$/, '') : ''; };
    const landed = async (to, text) => {
      const at = sectionOf(to); if (!at) return;
      landings++; sections.add(at); await sleep(400);
      const g = await page.evaluate((id) => {
        const shown = (e) => e.getClientRects().length > 0;
        const pane = [...document.querySelectorAll('.njpane')].find(shown), t = [...document.querySelectorAll('[id="' + id + '"]')].find(shown);
        if (!t) return null;
        const top = t.getBoundingClientRect().top - pane.querySelector('header.appbar').getBoundingClientRect().bottom, end = pane.scrollTop >= pane.scrollHeight - pane.clientHeight - 2;
        const was = pane.scrollTop; pane.scrollTop = Math.max(0, was - 137); const moved = was - pane.scrollTop; pane.scrollTop = was;
        return { top: Math.round(top), end, was, moved };
      }, at);
      if (!g || !((g.top >= -2 && g.top <= 40) || (g.end && g.top > 0)) || (g.was > 137 && Math.abs(g.moved - 137) > 2)) astray.push(`“${text}” → ${at}: ${JSON.stringify(g)}`);
    };
    // A screen that comes on show is pulled to its top for a moment. The test taps sooner than a person could, so
    // that is left out while it only counts taps (stage 2 looks at it by itself).
    const pull = (on) => page.evaluate((on) => { const s = document.getElementById('testpull'); if (on && s) s.remove(); if (!on && !s) { const x = document.createElement('style'); x.id = 'testpull'; x.textContent = '@keyframes njpull0 {} @keyframes njland0 {}'; document.body.appendChild(x); } }, on);
    let tapped = 0; const wrong = []; await pull(false);
    // 1. every control of every screen as it first opens
    for (const view of Object.keys(check.nav)) {
      const home = check.nav[view];
      await restart(); await set(home);
      const n = await labelAt(-1);
      for (let k = 0; k < n; k++) {
        await restart(); await set(home); const was = await chosen();
        const l = await labelAt(k); const r1 = await tapAndSee(l, was); tapped++;
        if (!r1.good) wrong.push(`${view}: ${r1.why}`); else await landed(l.to, l.text);
      }
    }
    // (and every section there is, from the end of its screen, three times running)
    for (const s of check.radios) {
      if (s.g !== 'nav' || !/:1$/.test(s.value.split('|')[navAt])) continue;
      const twin = check.radios.find((x) => x.g === 'nav' && x.value === s.value.replace(/:1$/, ':2'));
      await restart(); await set(check.nav[s.value.split('|')[0]]); await sleep(350);
      for (const want of [s.id, twin.id, s.id]) {
        await page.evaluate((id) => { const p = [...document.querySelectorAll('.njpane')].find((e) => e.getClientRects().length); p.scrollTop = p.scrollHeight; document.getElementById(id).checked = true; }, want);
        await landed(want, 'from the end of the screen');
      }
    }
    say(wrong.length === 0, `tapped every control on all ${Object.keys(check.nav).length} screens as they first open: ${tapped} taps, each chose what its label points to and moved nothing else`);
    wrong.slice(0, 15).forEach(note);
    say(astray.length === 0 && sections.size > 0, `${landings} times a link to a section brought that section to the top (${[...sections].map((x) => x.slice(3)).join(', ')}), and the screen then scrolls freely`);
    astray.slice(0, 15).forEach(note);
    // 2. a screen below a tab, and a sheet, opened again after they were scrolled, start at their top
    await pull(true);
    const again = await (async () => {
      const bad = []; const scroll = (sel) => page.evaluate((s) => { const p = [...document.querySelectorAll(s)].find((e) => e.getClientRects().length); if (!p) return -1; p.scrollTop = 400; return p.scrollTop; }, sel);
      const place = (sel) => page.evaluate((s) => { const p = [...document.querySelectorAll(s)].find((e) => e.getClientRects().length); const top = p.scrollTop; p.scrollTop = 150; const free = p.scrollTop; p.scrollTop = top; return { top, free, long: p.scrollHeight - p.clientHeight }; }, sel);
      // (wait for the pull to the top to have run its course: on a busy machine it may start late)
      const calm = async (ms) => { await sleep(ms); for (let i = 0; i < 40 && await page.evaluate(() => document.getAnimations().some((x) => /^njpull/.test(x.animationName || ''))); i++) await sleep(50); await sleep(50); };
      for (const v of ['moments', 'fanzone', 'profile', 'planner']) { await restart(); await set(check.nav[v]); await calm(380); const s = await scroll('.njpane'); await set(check.nav.home); await sleep(60); await set(check.nav[v]); await calm(400); const p = await place('.njpane'); if (s < 100 || p.top !== 0 || p.free !== 150) bad.push(`${v}: ${JSON.stringify(p)}`); }
      const form = check.radios.find((r) => r.g === 'bk' && /\|form$/.test(r.value));
      await restart(); await set(form.id); await calm(400); const s = await scroll('.njsh .sheet-body'); await set(check.start.find((x) => byId.get(x).g === 'bk')); await sleep(60); await set(form.id); await calm(420);
      const p = await place('.njsh .sheet-body'); if (s < 100 || p.top !== 0 || p.free !== 150) bad.push(`booking form: scrolled to ${s}, then ${JSON.stringify(p)}`);
      return bad;
    })();
    say(again.length === 0, 'a screen or a sheet that is opened again starts at its top, and then scrolls freely'); again.forEach(note);
    // 3. switches move, and move back; the reset button puts everything back
    await pull(false);
    const moves = await (async () => {
      const bad = []; await restart(); await set(check.nav.profile);
      const at = (n) => page.evaluate((n) => { const all = [...document.querySelectorAll('#v-profile .switch')].filter((e) => e.getClientRects().length); const s = all[n]; if (!s) return { all: all.length }; s.scrollIntoView({ block: 'center' }); const k = [...s.querySelectorAll('span')].find((e) => e.getClientRects().length && !e.classList.contains('njw')), b = s.getBoundingClientRect(); return { all: all.length, x: b.left + b.width / 2, y: b.top + b.height / 2, on: getComputedStyle(k).backgroundColor }; }, n);
      const n = (await at(0)).all;
      for (let k = 0; k < n; k++) { const a = await at(k); await page.tap(a.x, a.y); await sleep(260); const b = await at(k); await page.tap(b.x, b.y); await sleep(260); const c = await at(k); if (a.on === b.on || a.on !== c.on) bad.push(`switch ${k + 1} of ${n}: ${a.on}, ${b.on}, ${c.on}`); }
      return { bad, n };
    })();
    say(moves.bad.length === 0 && moves.n > 10, `all ${moves.n} switches in Profile move with a tap, and back with a second`); moves.bad.slice(0, 8).forEach(note);
    const back = await page.evaluate((start) => { const b = document.querySelector('button[type="reset"][form="njform"]'); const some = [...document.querySelectorAll('.njr')].filter((r, i) => i % 7 === 3); some.forEach((r) => { r.checked = true; }); const off = start.filter((id) => !document.getElementById(id).checked).length; b.click(); return { off, left: start.filter((id) => !document.getElementById(id).checked).length }; }, check.start);
    say(back.off > 5 && back.left === 0, 'the reset button puts everything back as it first opened, with no script');
    // 4. a long walk, the way a person wanders
    await restart();
    let seed = 20260102; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    let steps = 0; const lost = []; const seen = new Set(); let was = await chosen();
    for (; steps < 400; steps++) {
      const n = await labelAt(-1);
      if (!n) { lost.push(`stuck: nothing to tap in ${JSON.stringify(was)}`); break; }
      const k = Math.floor(rnd() * n); let l = await labelAt(k);
      for (let i = 0; i < 20; i++) { await sleep(30); const m = await labelAt(k); const still = m.x === l.x && m.y === l.y; l = m; if (still) break; }      // (a sheet slides up: tapped once it is there)
      const r1 = await tapAndSee(l, was); was = r1.now; seen.add(JSON.stringify(was));
      if (sectionOf(l.to)) await sleep(400);          // (the screen is on its way to a section)
      if (!r1.good) lost.push(r1.why);
    }
    say(lost.length === 0, `a ${steps}-tap walk through the app reached ${seen.size} different states and never missed`);
    lost.slice(0, 10).forEach(note);
    const links = await page.evaluate(() => [...document.querySelectorAll('.njpane a[href], .njsh a[href], .njtabs a[href]')].filter((a) => /^#/.test(a.getAttribute('href'))).length);
    say(await page.url() === url0 && links === 0, 'nothing depends on the page address: no link to a part of the page, and it never changed');
    if (shots) {
      fs.mkdirSync(shots, { recursive: true });
      for (const view of Object.keys(check.nav)) { await restart(); await set(check.nav[view]); await sleep(350); await page.shot(path.join(shots, `${name}-${view}.png`)); }
    }
  } finally { await page.close(); }
  // With Reduce Motion on, a message still stays long enough to be read
  if (name === 'chromium-files') {
    const p = await openFile(file, { ...place, still: true });
    const s = check.radios.find((r) => r.g === 'say');
    const o = async () => p.evaluate(() => { const t = [...document.querySelectorAll('.njx')].find((e) => e.getClientRects().length); return t ? +getComputedStyle(t).opacity : -1; });
    await p.evaluate((id) => { document.getElementById(id).checked = true; }, s.id); await sleep(700); const a = await o(); await sleep(1500); const b = await o(); await sleep(2000); const c = await o();
    say(a > .9 && b > .9 && c < .1, `with Reduce Motion on, a message shows for about three seconds and goes (${a}, ${b}, ${c})`);
    await p.close();
  }
  return { lines, failed, count };
}

(async () => {
  const names = only.length ? only : Object.keys(PLACES);
  let failed = 0, count = 0;
  await Promise.all(names.map(async (n) => {
    if (!PLACES[n]) throw new Error(`no such place: ${n} (${Object.keys(PLACES).join(', ')})`);
    const t = Date.now(); const r = await visit(n, PLACES[n]);
    console.log(r.lines.join('\n') + `\n      (${((Date.now() - t) / 1000).toFixed(0)} s)\n`); failed += r.failed; count += r.count;
  }));
  await closeAll();
  console.log(`${count - failed}/${count} checks passed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
