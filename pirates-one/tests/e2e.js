// End-to-end checks for the Pirates One concept build, run in Chromium via Playwright.
// Covers the brief's acceptance areas that a front-end prototype can prove:
// routes, layout widths, guardrails (no entry codes, sample labels, consent off
// by default), the Passport ledger rules, moderation and safeguarding, Fan Moments
// on the big screen (book, approve, show, clip),
// second-person publishing, feed states, sheets, reduced motion and no-JS reading.
//
// Usage: node tests/e2e.js <path/to/Pirates_One.html> [--json out.json]
const { chromium, devices } = require('playwright');
const path = require('path');
const fs = require('fs');

const file = path.resolve(process.argv[2]);
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
const BRANDED = /\.crest\{background-image:url\(/.test(fs.readFileSync(file, 'utf8')); // false for a build made with --no-brand (no club artwork)
const KIT = /\.pkit\{--img:url\(/.test(fs.readFileSync(file, 'utf8')); // false for a build made with --no-kit (the crest, but no kit photo)
const PHOTOS = 74; // 60 from the first library plus fourteen for Fan Moments on the big screen (three of them the birthday story)
const ROUTES = ['home', 'match', 'live', 'matchday', 'planner', 'venue', 'passport', 'more', 'fanzone', 'moments', 'community', 'media', 'shop', 'partners', 'impact', 'help', 'profile', 'notifications', 'console', 'assets', 'about'];
const results = [];
const check = (area, name, ok, detail = '') => { results.push({ area, name, ok: !!ok, detail: String(detail) }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${area} · ${name}${detail ? ' · ' + detail : ''}`); };
const wait = (p, ms) => p.waitForTimeout(ms);
// Before a forced click (hidden switch inputs), let the block finish revealing, as a person would.
const settle = async (p, sel) => { await p.$eval(sel, (e) => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(900); };

(async () => {
  const browser = await chromium.launch();
  const phone = async (extra = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, ...extra });
    const page = await ctx.newPage();
    page.errors = [];
    page.on('pageerror', (e) => page.errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
    await page.goto('file://' + file);
    await wait(page, 500);
    return page;
  };
  const go = async (p, r) => { await p.evaluate((r) => { location.hash = r; }, r); await wait(p, 520); };
  const act = async (p, sel) => { await p.click(sel); await wait(p, 450); };

  /* Navigation and layout */
  for (const w of [320, 390, 768, 1280]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, hasTouch: w < 900, isMobile: w < 900 });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('file://' + file); await wait(p, 400);
    const over = [], blank = [];
    for (const r of ROUTES) {
      await go(p, r);
      const m = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, txt: document.querySelector('.view.on').innerText.trim().length }));
      if (m.sw > m.cw) over.push(`${r}:${m.sw}`);
      if (m.txt < 80) blank.push(r);
    }
    check('Navigation', `all ${ROUTES.length} routes render at ${w}px with no sideways scroll`, !over.length && !blank.length && !errs.length, [...over, ...blank.map((b) => 'blank:' + b), ...errs].join(' ') || 'ok');
    await ctx.close();
  }
  {
    const p = await phone();
    const tabs = await p.$$eval('.tab', (ts) => ts.map((t) => t.textContent.trim()));
    check('Navigation', 'five primary tabs', tabs.length === 5, tabs.join(' | '));
    await go(p, 'more'); await go(p, 'fanzone');
    const back = await p.isVisible('#backBtn');
    await p.click('#backBtn'); await wait(p, 500);
    check('Navigation', 'back button returns from Fan Zone to More', back && (await p.evaluate(() => location.hash)) === '#more');
    await go(p, 'match');
    check('Navigation', 'Match tab is marked current on Match Centre', await p.$eval('.tab[data-tab="match"]', (t) => t.getAttribute('aria-current') === 'page'));
    if (BRANDED) check('Brand', 'supplied crest is shown in the header', await p.$eval('.appbar .crest', (c) => getComputedStyle(c).backgroundImage.startsWith('url(')));
    else check('Brand', 'no club artwork in this build: the header shows the labelled crest slot', await p.$eval('.appbar .crest', (c) => c.classList.contains('placeholder') && !getComputedStyle(c).backgroundImage.startsWith('url(')));
    check('Content', 'every visible photo has a loaded image', await p.$$eval('.view.on .ph', (els) => els.every((e) => getComputedStyle(e).backgroundImage.startsWith('url(') || getComputedStyle(e).getPropertyValue('--img').includes('url('))));
    check('Content', 'no page errors on start', !p.errors.length, p.errors.join(' '));
    await p.context().close();
  }

  /* Home and sample labelling */
  {
    const p = await phone();
    const home = await p.$eval('#v-home', (v) => v.innerText);
    check('Home', 'next match is labelled SAMPLE with provisional kick-off and unconfirmed venue', /SAMPLE/i.test(home) && /Provisional/.test(home) && /Not confirmed/.test(home));
    const c0 = await p.$$eval('#cdHome b', (bs) => bs.map((b) => b.textContent).join(':')); await wait(p, 1200);
    const cd = await p.$$eval('#cdHome b', (bs) => bs.map((b) => b.textContent).join(':'));
    check('Home', 'kick-off countdown ticks', cd !== '--:--:--:--' && cd !== c0, `${c0} → ${cd}`);
    await p.context().close();
  }

  /* Parallax and reveals */
  {
    const p = await phone();
    await wait(p, 1500); // opening moment: about 1.6 s from start, then removed
    const splashGone = !(await p.$('#splash'));
    check('Motion', 'opening moment plays and gets out of the way', splashGone);
    const plx = await p.$$eval('#v-home .ph.plx', (e) => e.length);
    check('Motion', 'card and rail photos get a parallax layer', plx >= 15, `${plx} layers on Home`);
    const read = () => p.evaluate(() => {
      const el = [...document.querySelectorAll('#v-home .card.flush > .ph.plx, #v-home .tile > .ph.plx')].find((e) => { const r = e.getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; });
      return { py: el ? getComputedStyle(el).getPropertyValue('--py').trim() : null, id: el ? el.className : null };
    });
    const cardY = await p.evaluate(() => { const el = document.querySelector('#v-home .card.flush > .ph.plx'); const r = el.getBoundingClientRect(); return Math.round(r.top + scrollY + r.height / 2 - innerHeight / 2); });
    await p.evaluate((y) => window.scrollTo(0, y - 60), cardY); await wait(p, 300);
    const a = await read();
    await p.evaluate((y) => window.scrollTo(0, y + 60), cardY); await wait(p, 300);
    const b = await read();
    check('Motion', 'photos drift inside their frames as cards scroll', a.py && b.py && a.py !== b.py, `${a.py} → ${b.py}`);
    const hero = await p.evaluate(() => ({ op: +getComputedStyle(document.querySelector('#v-home .hero-copy')).opacity, tf: document.querySelector('#v-home .hero > .ph').style.transform }));
    check('Motion', 'hero photo sinks and hero text fades as you scroll', hero.op < 0.2 && /translate3d\(/.test(hero.tf), `opacity ${hero.op}`);
    await p.evaluate(() => window.scrollTo(0, 0)); await wait(p, 200);
    const railPx = async () => p.$eval('#v-home .rail .ph.plx', (e) => getComputedStyle(e).getPropertyValue('--px').trim());
    await p.evaluate(() => document.querySelector('#v-home .rail').scrollIntoView({ block: 'center' })); await wait(p, 250);
    const r1 = await railPx();
    await p.evaluate(() => { document.querySelector('#v-home .rail').scrollLeft = 220; }); await wait(p, 300);
    const r2 = await railPx();
    check('Motion', 'story photos slide sideways as the rail scrolls', r1 !== r2, `${r1} → ${r2}`);
    const rev = await p.evaluate(() => ({ tagged: document.querySelectorAll('#v-home .in').length }));
    check('Motion', 'blocks reveal as they scroll into view', rev.tagged > 5, `${rev.tagged} revealed`);
    await p.context().close();
    const s = await phone({ reducedMotion: 'reduce' });
    await s.evaluate(() => window.scrollTo(0, 1400)); await wait(s, 300);
    const still = await s.evaluate(() => ({ splash: !!document.getElementById('splash'), py: [...document.querySelectorAll('#v-home .ph.plx')].filter((e) => e.style.getPropertyValue('--py')).length, hero: document.querySelector('#v-home .hero > .ph').style.transform }));
    check('Motion', 'Reduce Motion: no opening animation, no parallax, no hero movement', !still.splash && still.py === 0 && !still.hero, JSON.stringify(still));
    await s.context().close();
  }

  /* Ticketing guardrails and the sheet */
  {
    const p = await phone();
    await act(p, '[data-act="tickets"]');
    const txt = await p.$eval('#sheetBody', (b) => b.innerText);
    check('Ticketing', 'handoff sheet opens and says no entry code is shown', await p.isVisible('#sheet') && /never shows an entry code/i.test(txt));
    const codes = await p.evaluate(() => /(qr code image|barcode:)/i.test(document.body.innerText) || !!document.querySelector('img[alt*="QR"],canvas'));
    check('Ticketing', 'no QR code or barcode anywhere in the app', !codes);
    // Drag the grab handle down quickly: the sheet should project past half and close
    const box = await p.$eval('#sheetGrab', (g) => { const r = g.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await p.mouse.move(box.x, box.y); await p.mouse.down();
    for (let i = 1; i <= 8; i++) { await p.mouse.move(box.x, box.y + i * 30); await wait(p, 12); }
    await p.mouse.up(); await wait(p, 800);
    check('Interaction', 'bottom sheet closes on a downward flick', !(await p.evaluate(() => document.getElementById('sheetRoot').classList.contains('open'))));
    await act(p, '[data-act="tickets"]');
    await p.keyboard.press('Escape'); await wait(p, 700);
    check('Interaction', 'Escape closes the sheet', !(await p.evaluate(() => document.getElementById('sheetRoot').classList.contains('open'))));
    await act(p, '[data-act="tickets"]');
    await act(p, '#sheetBody [data-act="handoff"]');
    const toast = await p.$eval('#toast', (t) => t.textContent);
    check('Ticketing', 'handoff is a demo and never counted as a purchase', /Nothing was bought/.test(toast), toast);
    await p.context().close();
  }

  /* Match Centre feed states */
  {
    const p = await phone();
    await go(p, 'live');
    await act(p, '#lvPlay'); await wait(p, 6500);
    const s1 = await p.$eval('#lvScore', (e) => e.textContent);
    check('Match Centre', 'sample replay advances the score and clock', s1 !== '0–0', s1);
    check('Match Centre', 'replay is labelled as not a live score', /Not a live score/.test(await p.$eval('#v-live', (v) => v.innerText)));
    await p.click('details.card summary'); await settle(p, '[data-act="simDelay"]');
    await p.check('[data-act="simDelay"]', { force: true }); await wait(p, 300);
    const frozen = await p.$eval('#lvScore', (e) => e.textContent);
    await wait(p, 2500);
    const still = await p.$eval('#lvScore', (e) => e.textContent);
    const stale = await p.$eval('#lvStale', (e) => e.innerText);
    check('Match Centre', 'delayed feed keeps the last confirmed score and says so', frozen === still && /Feed delayed/.test(stale) && /won’t guess/.test(stale), `${frozen} → ${still}`);
    await p.uncheck('[data-act="simDelay"]', { force: true });
    await settle(p, '[data-act="simNoLineup"]'); await p.check('[data-act="simNoLineup"]', { force: true }); await wait(p, 200);
    await p.click('#lvSeg [data-seg="lineups"]'); await wait(p, 300);
    check('Match Centre', 'unpublished line-ups show an empty state, not a guessed team', /not published yet/i.test(await p.$eval('#lvPanel', (e) => e.innerText)));
    await go(p, 'home');
    check('Match Centre', 'leaving the live screen pauses the replay', !(await p.evaluate(() => document.querySelector('#lvPlay').textContent.includes('Pause'))));
    await go(p, 'match');
    await p.click('[data-team="women"]'); await wait(p, 200);
    check('Match Centre', 'women’s team filter shows women’s fixtures', /Riverside Ladies/.test(await p.$eval('#mcList', (e) => e.innerText)));
    await p.context().close();
  }

  /* Planner privacy */
  {
    const p = await phone();
    await go(p, 'planner');
    await p.click('[data-act="crew+"]'); await p.click('[data-mode="transit"]');
    await p.fill('#plTravel', '120'); await settle(p, '[data-check="0"]'); await p.check('[data-check="0"]', { force: true });
    await p.click('#planForm button[type="submit"]'); await wait(p, 300);
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('pirates-one:v1')).planner);
    check('Matchday', 'planner saves locally', saved && saved.crew === 3 && saved.modes.includes('transit') && saved.saved > 0);
    await act(p, '[data-act="sharePlan"]');
    const prev = await p.$eval('#sheetBody .card', (c) => c.innerText);
    check('Matchday', 'shared plan excludes ticket, seat, location and budget', !/ticket|seat|R ?120|\d{2}\.\d+,|location/i.test(prev) && /Crew of 3/.test(prev), prev.slice(0, 90));
    await go(p, 'venue');
    check('Matchday', 'venue map is labelled illustrative', /ILLUSTRATIVE MAP/.test(await p.$eval('#venueMap', (e) => e.innerText)));
    const unconfirmed = await p.$$eval('#v-venue .kv .chip', (c) => c.filter((x) => /Not confirmed/.test(x.textContent)).length);
    check('Matchday', 'venue facts show “Not confirmed” instead of invented details', unconfirmed >= 10, `${unconfirmed} unconfirmed facts`);
    await p.context().close();
  }

  /* Identity and consent */
  {
    const p = await phone();
    await go(p, 'profile');
    const anyOn = await p.$$eval('[data-consent]', (i) => i.some((x) => x.checked));
    check('Consent', 'all marketing consent is off by default', !anyOn);
    check('Consent', 'WhatsApp marketing is disabled until the club has an approved account', /approved WhatsApp account/.test(await p.$eval('#consentBox', (e) => e.innerText)));
    await settle(p, '[data-consent="email:news"]'); await p.click('[data-consent="email:news"] + span', { force: true }); await wait(p, 500);
    const gated = await p.isVisible('#acctForm');
    check('Consent', 'a guest turning on marketing is asked to create an account first (switch stays off)', gated && !(await p.$eval('[data-consent="email:news"]', (i) => i.checked)));
    await p.fill('#acName', 'Thandi'); await p.click('#acctForm button[type="submit"]'); await wait(p, 600);
    await settle(p, '[data-consent="email:news"]'); await p.click('[data-consent="email:news"] + span', { force: true }); await wait(p, 300);
    await p.click('[data-consent="email:news"] + span', { force: true }); await wait(p, 300);
    const log = await p.evaluate(() => JSON.parse(localStorage.getItem('pirates-one:v1')).consentLog);
    check('Consent', 'opt-in and withdrawal are both recorded with wording version and source', log.length === 2 && log[0].action === 'withdraw' && log[1].action === 'opt-in' && log.every((r) => r.version && r.source && r.at));
    check('Consent', 'withdrawal takes effect immediately', !(await p.evaluate(() => JSON.parse(localStorage.getItem('pirates-one:v1')).consents['email:news'])));
    await p.context().close();
  }

  /* Passport ledger */
  {
    const p = await phone();
    await go(p, 'passport');
    const bal0 = await p.evaluate(() => JSON.parse(localStorage.getItem('pirates-one:v1') || 'null'));
    void bal0;
    const count = () => p.evaluate(() => JSON.parse(localStorage.getItem('pirates-one:v1')).ledger.length);
    const sum = () => p.evaluate(() => JSON.parse(localStorage.getItem('pirates-one:v1')).ledger.reduce((a, t) => a + t.pts, 0));
    await act(p, '[data-act="ppAttend"]');
    const n1 = await count(), b1 = await sum();
    await act(p, '[data-act="ppAttend"]');
    const n2 = await count();
    check('Passport', 'attendance award is idempotent (same key never pays twice)', n2 === n1, `${n1} → ${n2} transactions`);
    await act(p, '[data-act="ppReverse"]');
    const led = await p.evaluate(() => JSON.parse(localStorage.getItem('pirates-one:v1')).ledger);
    const rev = led.find((t) => t.type === 'reverse');
    check('Passport', 'reversal is a new entry and the original stays (append-only)', rev && led.some((t) => t.id === rev.reverses) && (await sum()) === b1 - 100);
    check('Passport', 'every transaction carries source, rule version, idempotency key and time', led.every((t) => t.src && t.rule && t.key && t.at));
    check('Passport', 'unverified membership is not shown as active', /Membership not linked/.test(await p.$eval('#ppMember', (e) => e.innerText)));
    await p.context().close();
  }

  /* Fan Moments on the big screen: preview, book, approve, show, clip */
  {
    const led = (p, root = '#bsStage') => p.evaluate((root) => {
      const s = document.querySelector(`${root} .bigscreen`).getBoundingClientRect(), l = document.querySelector(`${root} .led`).getBoundingClientRect();
      const on = [...document.querySelectorAll(`${root} .led-card.on`)], c = on[0], tx = c && c.querySelector('.led-tx').getBoundingClientRect();
      const px = (sel) => (c && c.querySelector(sel) ? parseFloat(getComputedStyle(c.querySelector(sel)).fontSize) : 0);
      return { inside: l.left >= s.left && l.right <= s.right && l.top >= s.top && l.bottom <= s.bottom, share: l.width / s.width, on: on.length, text: c ? c.innerText.replace(/\s+/g, ' ') : '',
        fits: !!tx && tx.top >= l.top - 1 && tx.bottom <= l.bottom + 1 && tx.right <= l.right + 1, name: px('.led-m'), line: px('.led-s'), from: px('.led-f') };
    }, root);
    for (const w of [320, 390, 1280]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, hasTouch: w < 900, isMobile: w < 900 });
      const p = await ctx.newPage(); await p.goto('file://' + file + '#moments'); await wait(p, 900);
      const bad = [];
      for (let i = 0; i < 8; i++) { await p.click(`#bsPick button[data-i="${i}"]`); await wait(p, 120); const g = await led(p); if (!g.inside || !g.fits || g.on !== 1 || g.share < 0.8) bad.push(`${i}:${JSON.stringify(g)}`); }
      check('Big screen', `every sample moment sits on the stadium board and fits it at ${w}px`, !bad.length, bad.join(' ') || '8 moments');
      await ctx.close();
    }
    const p = await phone();
    await go(p, 'home');
    const open = await p.evaluate(() => {
      const one = (t) => t.replace(/\s+/g, ' ').trim();
      const hero = document.querySelector('#v-home .hero'), pic = hero.querySelector('.ph'), r = pic.getBoundingClientRect(), h1 = hero.querySelector('h1'), cta = hero.querySelector('a.btn');
      const board = document.querySelector('#v-home .fmh-stage'), rail = [...document.querySelectorAll('#v-home .fmh-rail a')];
      return { top: Math.round(hero.getBoundingClientRect().top), label: pic.getAttribute('aria-label') || '', shown: getComputedStyle(pic).backgroundImage.startsWith('url('), w: Math.round(r.width), h: Math.round(r.height), vw: innerWidth, vh: innerHeight,
        h1: one(h1.innerText), h1Bottom: Math.round(h1.getBoundingClientRect().bottom), cta: cta.getAttribute('href'), ctaBottom: Math.round(cta.getBoundingClientRect().bottom),
        next: hero.nextElementSibling.id, board: one(board.innerText), boardHref: board.getAttribute('href'), rail: rail.map((a) => a.getAttribute('href')).join(' '), tile: Math.round(rail[0].getBoundingClientRect().width) };
    });
    check('Big screen', 'Home opens on the question: Spoko asks Sindi, pictured edge to edge, with the way in on the first screen',
      open.top <= 0 && /Sindi, will you marry me\?/.test(open.label) && open.shown && open.w >= open.vw - 1 && open.h >= 380 && /Spoko asks Sindi/i.test(open.h1) && open.h1Bottom < open.vh && open.cta === '#moments' && open.ctaBottom < open.vh,
      `picture ${open.w}×${open.h}px, heading ends at ${open.h1Bottom}px and the button at ${open.ctaBottom}px of ${open.vh}px`);
    check('Big screen', 'the board comes next on Home, with the question and who is asking', open.next === 'vs-fanmoments' && open.boardHref === '#moments' && /SINDI\s*WILL YOU MARRY ME\?\s*FROM SPOKO/i.test(open.board), open.board.slice(0, 60));
    check('Big screen', 'the key moments follow on Home as large pictures, the proposal first', /^#moments\/proposal #moments\/birthday #moments\/milestone #moments\/branch$/.test(open.rail) && open.tile >= open.vw * 0.6, `${open.tile}px wide tiles`);
    await go(p, 'moments');
    const first = await led(p);
    check('Big screen', 'the Fan Moments screen opens on the stadium board with the proposal showing', first.on === 1 && /SINDI\s*WILL YOU MARRY ME\?\s*FROM SPOKO/i.test(first.text), first.text);
    const big = await p.evaluate(() => {
      const r = (e) => e.getBoundingClientRect(), v = document.querySelector('#v-moments');
      const story = v.querySelector('#vs-question'), list = v.querySelector('.fmx-list'), s = r(v.querySelector('.fm-story-img'));
      return { storyFirst: !!(story.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING), order: [...v.querySelectorAll('.fmx')].map((e) => e.id).join(' '), vw: innerWidth,
        story: [Math.round(s.width), Math.round(s.height)], pics: [...v.querySelectorAll('.fmx-img')].map((e) => [Math.round(r(e).width), Math.round(r(e).height)]),
        text: story.innerText.replace(/\s+/g, ' '), more: [...v.querySelectorAll('.fmt')].map((e) => Math.round(r(e).width)) };
    });
    check('Big screen', 'the question leads the Fan Moments screen, and Spoko and Sindi are named', big.storyFirst && /Spoko/.test(big.text) && /Sindi/.test(big.text) && /^vs-proposal vs-birthday vs-milestone vs-branch$/.test(big.order), big.order);
    check('Big screen', 'every key-moment picture runs edge to edge and stands at least 280px tall', big.story[0] >= big.vw - 1 && big.story[1] >= 280 && big.pics.length === 4 && big.pics.every(([w, h]) => w >= big.vw - 1 && h >= 280) && big.more.every((w) => w >= big.vw * 0.6),
      `story ${big.story.join('×')}, moments ${big.pics.map((x) => x.join('×')).join(', ')}`);
    const bday = await p.evaluate(() => {
      const r = (e) => e.getBoundingClientRect(), v = document.querySelector('#v-moments'), s = v.querySelector('#vs-birthdaystory'), list = v.querySelector('.fmx-list');
      const pics = [...s.querySelectorAll('.fmb-img')], one = (t) => t.replace(/\s+/g, ' ').trim();
      return { after: !!(v.querySelector('#vs-question').compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING), before: !!(s.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING), vw: innerWidth,
        ids: pics.map((e) => (e.className.match(/\bp(\d{3})\b/) || [])[1]).join(' '), shown: pics.every((e) => getComputedStyle(e).backgroundImage.startsWith('url(')),
        sizes: pics.map((e) => [Math.round(r(e).width), Math.round(r(e).height)]), labels: pics.map((e) => e.getAttribute('aria-label') || '').join(' | '),
        heads: [...s.querySelectorAll('.fmb-t')].map((e) => one(e.innerText)).join(' | '), text: one(s.innerText), book: !!s.querySelector('[data-act="bookMoment"][data-type="birthday"]'),
        link: (v.querySelector('#vs-birthday a.textlink') || { getAttribute: () => '' }).getAttribute('href') };
    });
    check('Big screen', 'the birthday story follows in three large pictures: the camera finds him, the big screen wishes him well, he wins a ticket',
      bday.after && bday.before && bday.ids === '072 073 074' && bday.shown && bday.sizes.every(([w, h]) => w >= bday.vw - 1 && h >= 250) && /^The camera finds him \| The whole stadium wishes him well \| He wins a ticket to the next home match$/.test(bday.heads)
        && /camera operator films a supporter/.test(bday.labels) && /Happy Birthday Sipho Mabope/.test(bday.labels) && /You have won a ticket to our next home match/.test(bday.labels) && bday.book && bday.link === '#moments/birthdaystory',
      `pictures ${bday.sizes.map((x) => x.join('×')).join(', ')}`);
    check('Big screen', 'the story says the ticket is the club’s gift, claimed through the official seller, and that the name is an example',
      /club’s birthday gift/.test(bday.text) && /club sets the rule/.test(bday.text) && /official ticket seller/.test(bday.text) && /never sells tickets or shows an entry code/.test(bday.text) && /Sipho Mabope is an example name/.test(bday.text));
    await wait(p, 4700);
    const second = await led(p);
    check('Big screen', 'the board moves to the next moment by itself', /HAPPY BIRTHDAY SIPHO MABOPE/i.test(second.text), second.text);
    await p.click('#bsPick button[data-i="0"]'); await wait(p, 4800);
    const held = await led(p);
    check('Big screen', 'a moment you pick stays on the board', /SINDI/i.test(held.text) && /Sindi, will you marry me\? From Spoko\./.test(await p.$eval('#bsNow', (e) => e.innerText)), held.text);
    check('Big screen', 'the name is the biggest line, the question reads “Will you marry me?” and it is signed “From Spoko”', held.name > held.line * 2 && /WILL YOU MARRY ME\?\s*FROM SPOKO/i.test(held.text) && held.from >= 11.5, `${Math.round(held.name)}px name, ${Math.round(held.line)}px question, ${held.from.toFixed(1)}px signature`);

    await act(p, '.wrap > [data-act="bookMoment"]');
    check('Big screen', 'booking asks for an account first', await p.isVisible('#acctForm'));
    await p.fill('#acName', 'Sipho'); await p.click('#acctForm button[type="submit"]'); await wait(p, 1000);
    await p.click('[data-bktype="proposal"]'); await p.fill('#bkName', 'Sindi'); await wait(p, 150);
    const seatOff = await p.$eval('#bkSeatF', (e) => e.hidden);
    const live = await led(p, '#bkPrev');
    check('Big screen', 'the preview board follows what you type', /SINDI\s*WILL YOU MARRY ME\?/i.test(live.text) && live.inside && live.fits, live.text);
    const signedAs = live.text;
    await p.fill('#bkFrom', 'Spoko'); await wait(p, 150);
    const signed = await led(p, '#bkPrev');
    check('Big screen', 'a proposal is signed: your account name first, then the name you type', /FROM SIPHO/i.test(signedAs) && /FROM SPOKO/i.test(signed.text) && signed.fits, signed.text);
    const submit = async () => { await p.click('#bkForm button[type="submit"]'); await wait(p, 500); };
    await submit();
    check('Big screen', 'cannot book without a photo and consent', await p.isVisible('#bkForm'));
    await p.click('#bkSample'); await p.check('#bkOk', { force: true });
    await p.fill('#bkLine', 'Bet on us tonight'); await submit();
    check('Big screen', 'betting words are refused', await p.isVisible('#bkForm') && /Betting/.test(await p.$eval('#toast', (t) => t.innerText).catch(() => '')));
    await p.fill('#bkLine', ''); await submit(); await wait(p, 900);
    const mine = () => p.$eval('#bsMine', (e) => e.innerText);
    check('Big screen', 'a booking waits for club approval and nothing runs before it', /Proposal · Sindi/.test(await mine()) && /Waiting for club approval/.test(await mine()) && !(await p.$('#bsMine [data-act="bsClip"]')));

    await p.evaluate(() => window.scrollTo(0, 0)); await act(p, '.wrap > [data-act="bookMoment"]');
    await p.click('[data-bktype="birthday"]'); await p.fill('#bkName', 'Zinhle'); await p.click('#bkSample'); await p.check('#bkOk', { force: true });
    const seatOn = !(await p.$eval('#bkSeatF', (e) => e.hidden)) && /ticket to the next home match/.test(await p.$eval('#bkNote', (e) => e.innerText));
    await p.fill('#bkSeat', 'Block 12, row F');
    await p.click('[data-bkkid="yes"]'); await submit();
    const blocked = await p.isVisible('#bkForm');
    await p.check('#bkGuard', { force: true }); await submit(); await wait(p, 900);
    check('Big screen', 'a child’s moment needs a guardian’s consent and goes to a consent check', blocked && /Guardian consent check/.test(await mine()));

    await go(p, 'console');
    const item = async (re) => { for (const it of await p.$$('#bsQueue .bsq-item')) if (re.test(await it.innerText())) return it; return null; };
    const own = /will you marry me\?[\s\S]*Sipho · /i; // the supporter's own proposal booking, not the sample one
    const disabled = async (it, a) => (await (await it.$(`[data-act="${a}"]`)).getAttribute('aria-disabled')) === 'true';
    await p.selectOption('#roleSel', 'analyst'); await wait(p, 200);
    check('Big screen', 'non-moderators cannot approve a moment (buttons disabled)', await p.$$eval('#bsQueue [data-act="bsApprove"]', (b) => b.length > 0 && b.every((x) => x.getAttribute('aria-disabled') === 'true')));
    await p.selectOption('#roleSel', 'moderator'); await wait(p, 200);
    check('Big screen', 'a birthday booking takes the seat, so the stadium camera can find them, and the club sees it', seatOff && seatOn && /Block 12, row F/.test(await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('pirates-one:v1')).bookings)))
      && /camera: Block 12, row F/.test(await (await item(/Zinhle/)).innerText()) && /Birthday ticket/.test(await (await item(/Zinhle/)).innerText()));
    const kidLocked = await disabled(await item(/Zinhle/), 'bsApprove');
    await (await (await item(/Zinhle/)).$('[data-act="bsGuardian"]')).click(); await wait(p, 300);
    check('Big screen', 'a child’s moment cannot be approved before guardian consent is confirmed', kidLocked && !(await disabled(await item(/Zinhle/), 'bsApprove')));
    await (await (await item(own)).$('[data-act="bsApprove"]')).click(); await wait(p, 500);
    await p.click('#bsGo'); await wait(p, 700);
    const sched = await (await item(own)).innerText();
    check('Big screen', 'an approved moment is scheduled, with the reason in the audit trail', /Approved · scheduled/.test(sched) && /Big-screen moment approved/.test(await p.$eval('#auditLog', (e) => e.innerText)));
    await (await (await item(/Supporter \(sample\)/)).$('[data-act="bsDecline"]')).click(); await wait(p, 500);
    await p.click('#bsGo'); await wait(p, 700);
    check('Big screen', 'a declined moment leaves the queue with a recorded reason', !(await item(/Supporter \(sample\)/)) && /Big-screen moment declined · \S+ · Betting, abuse or an unapproved brand/.test(await p.$eval('#auditLog', (e) => e.innerText)));
    await (await (await item(own)).$('[data-act="bsRun"]')).click(); await wait(p, 600);
    check('Big screen', 'when a moment runs the supporter is told (bell and notice)', await p.$eval('#bellDot', (d) => !d.hidden));
    check('Big screen', 'the console counts big-screen bookings', /Big-screen bookings\s*2/.test(await p.$eval('#kpis', (e) => e.innerText)), (await p.$eval('#kpis', (e) => e.innerText)).replace(/\s+/g, ' ').slice(-70));
    await go(p, 'moments');
    check('Big screen', 'after it runs the booking shows the clip is ready', /Clip ready/.test(await mine()) && !!(await p.$('#bsMine [data-act="bsClip"]')));
    await act(p, '#bsMine [data-act="bsClip"]');
    const clip = await p.$eval('#sheetBody', (b) => b.innerText);
    check('Big screen', 'the clip plays the moment on the board and can be shared', /Sindi, will you marry me\?/.test(clip) && /SINDI/i.test((await led(p, '#clip')).text) && !!(await p.$('#sheetBody [data-act="bsShare"]')));
    await p.keyboard.press('Escape'); await wait(p, 500);
    await go(p, 'notifications');
    check('Big screen', 'the clip notice is in Notifications', /Your big-screen clip is ready/.test(await p.$eval('#notifList', (e) => e.innerText)));
    await p.reload(); await wait(p, 700); await go(p, 'moments');
    check('Big screen', 'bookings are kept on the device after a reload', /Clip ready/.test(await mine()) && /Guardian consent|Waiting for club approval/.test(await mine()));
    // A birthday that runs brings the club's gift: a ticket to the next home match, issued by the official seller
    await act(p, '#bsMine [data-act="bsDemo"]'); await wait(p, 1300); // the birthday is the only booking still waiting
    await p.keyboard.press('Escape'); await wait(p, 500);
    const gift = await p.evaluate(() => { const g = [...document.querySelectorAll('#bsMine .gift')], one = (t) => t.replace(/\s+/g, ' ').trim(); return { n: g.length, text: g.map((e) => one(e.innerText)).join(' '), card: g[0] ? one(g[0].closest('.bk').querySelector('h3').innerText) : '' }; });
    check('Big screen', 'a birthday that runs wins a ticket to the next home match; a proposal does not', gift.n === 1 && /Birthday · Zinhle/.test(gift.card) && /Happy birthday, Zinhle!/.test(gift.text) && /You have won a ticket to our next home match/.test(gift.text)
      && /the club arranges the ticket with the guardian/.test(gift.text) && !!(await p.$('#bsMine [data-act="bsTicket"]')), gift.text.slice(0, 96));
    await act(p, '#bsMine [data-act="bsTicket"]');
    const tk = await p.evaluate(() => { const b = document.querySelector('#sheetBody'); return { text: b.innerText.replace(/\s+/g, ' '), codes: b.querySelectorAll('canvas, img, input, .qr, .barcode').length }; });
    check('Big screen', 'the birthday ticket is the club’s gift, claimed with the official seller: no entry code, no payment', /HAPPY BIRTHDAY,\s*ZINHLE!/i.test(tk.text) && /You have won a ticket to our next home match/.test(tk.text) && /The club’s gift/.test(tk.text)
      && /never sells tickets and never shows an entry code/.test(tk.text) && tk.codes === 0 && !!(await p.$('#sheetBody [data-act="bsClaim"]')));
    await p.click('#sheetBody [data-act="bsClaim"]'); await wait(p, 600);
    check('Big screen', 'claiming hands over to the seller and issues nothing in the app', /No ticket was issued/.test(await p.$eval('#toast', (t) => t.innerText).catch(() => '')) && /Claim started with the official seller/.test(await mine()) && !(await p.$('#bsMine [data-act="bsTicket"]')));
    await go(p, 'notifications');
    check('Big screen', 'the birthday ticket message is in Notifications', /Happy birthday, Zinhle! You have won a ticket/.test(await p.$eval('#notifList', (e) => e.innerText)));
    await p.context().close();
    const rm = await phone({ reducedMotion: 'reduce' });
    await go(rm, 'moments'); await wait(rm, 4700);
    check('Big screen', 'Reduce Motion: the board does not change by itself', /SINDI/i.test((await led(rm)).text));
    await rm.context().close();
  }

  /* Fan Moments, moderation and safeguarding */
  {
    const p = await phone();
    await go(p, 'moments');
    await act(p, '[data-act="upload"]');
    await p.fill('#acName', 'Sipho'); await p.click('#acctForm button[type="submit"]'); await wait(p, 900);
    await p.click('#upSample'); await p.fill('#upCap', 'Test moment');
    await p.click('#upForm button[type="submit"]'); await wait(p, 300);
    check('Fan Moments', 'cannot submit without rights and consent confirmations', await p.isVisible('#upForm'));
    await p.check('#upOwn', { force: true }); await p.check('#upAgree', { force: true });
    await p.click('#upForm button[type="submit"]'); await wait(p, 700);
    const mine = await p.$eval('#myMoments', (e) => e.innerText);
    const gal = await p.$eval('#gallery', (e) => e.innerText);
    check('Fan Moments', 'new submission is private and pending review, not in the public gallery', /pending review/i.test(mine) && !/Test moment/.test(gal));
    await act(p, '[data-act="upload"]');
    await p.click('#upSample'); await p.fill('#upCap', 'Child moment');
    await p.check('#upOwn', { force: true }); await p.check('#upAgree', { force: true });
    await p.click('[data-kid="yes"]');
    await p.click('#upForm button[type="submit"]'); await wait(p, 700);
    check('Fan Moments', 'photos showing a minor go to the safeguarding check', /Safeguarding check/.test(await p.$eval('#myMoments', (e) => e.innerText)));
    await go(p, 'console');
    await p.selectOption('#roleSel', 'analyst'); await wait(p, 200);
    check('Console', 'non-moderators cannot approve (buttons disabled)', await p.$$eval('#modQueue [data-act="approve"]', (b) => b.every((x) => x.getAttribute('aria-disabled') === 'true')));
    await p.selectOption('#roleSel', 'moderator'); await wait(p, 200);
    const childLocked = await p.$$eval('#modQueue .queue-item', (items) => items.filter((i) => /Child moment/.test(i.innerText)).every((i) => i.querySelector('[data-act="approve"]').getAttribute('aria-disabled') === 'true'));
    check('Console', 'a minor’s photo cannot be approved before guardian permission', childLocked);
    const btn = await p.$$('#modQueue .queue-item');
    for (const b of btn) { if (/Test moment/.test(await b.innerText())) { await (await b.$('[data-act="approve"]')).click(); break; } }
    await wait(p, 500); await p.click('#modGo'); await wait(p, 600);
    await go(p, 'moments');
    check('Console', 'approved moment appears in the public gallery', /Test moment/.test(await p.$eval('#gallery', (e) => e.innerText)));
    await go(p, 'console');
    const auditTxt = await p.$eval('#auditLog', (e) => e.innerText);
    check('Console', 'moderation decision is in the audit trail with a reason', /Fan Moment approved/.test(auditTxt) && /Meets the community code|Rights and consent/.test(auditTxt));
    // Second-person publishing
    await p.selectOption('#roleSel', 'operator'); await wait(p, 150);
    await act(p, '[data-act="ntDraft"]');
    await act(p, '[data-act="ntApprove"]');
    const pubBefore = await p.evaluate(() => JSON.parse(localStorage.getItem('pirates-one:v1')).published.length);
    check('Console', 'the author cannot approve their own notice', pubBefore === 0);
    await p.selectOption('#roleSel', 'editor'); await wait(p, 150);
    await act(p, '[data-act="ntApprove"]');
    await go(p, 'notifications');
    check('Console', 'a second person’s approval publishes the notice to supporters', /Gates open time confirmed/.test(await p.$eval('#notifList', (e) => e.innerText)));
    await go(p, 'console');
    await p.selectOption('#roleSel', 'partner'); await wait(p, 200);
    check('Console', 'partner role sees only aggregates, with small groups hidden', /Hidden/.test(await p.$eval('#kpis', (e) => e.innerText)));
    await p.context().close();
  }

  /* Fan Zone and help */
  {
    const p = await phone();
    await go(p, 'fanzone');
    check('Fan Zone', 'no betting language beyond the “no betting” rule', !/\bodds\b|\bstake\b|\bwager now\b/i.test(await p.$eval('#v-fanzone', (e) => e.innerText)));
    await p.click('[data-act="quizPick"][data-i="0"]'); await wait(p, 150);
    check('Fan Zone', 'quiz marks the correct answer', /Correct/.test(await p.$eval('#quizBox', (e) => e.innerText)));
    await go(p, 'help');
    await p.fill('#askQ', 'I want a refund'); await p.press('#askQ', 'Enter'); await wait(p, 200);
    check('Help', 'money and safety questions route to a person', /needs a person/.test(await p.$eval('#askOut', (e) => e.innerText)));
    await p.fill('#askQ', 'what is the weather on mars'); await p.press('#askQ', 'Enter'); await wait(p, 200);
    check('Help', 'unknown questions get “I don’t know”, not a guess', /don’t know/.test(await p.$eval('#askOut', (e) => e.innerText)));
    await p.context().close();
  }

  /* Accessibility preferences, offline, no-JS */
  {
    const p = await phone({ reducedMotion: 'reduce' });
    await p.evaluate(() => window.scrollTo(0, 400)); await wait(p, 200);
    check('Accessibility', 'reduced motion turns off hero parallax', await p.$eval('#v-home .hero > .ph', (e) => !e.style.transform));
    const unnamed = await p.$$eval('button, a[href]', (els) => els.filter((e) => e.offsetParent !== null && !(e.innerText.trim() || e.getAttribute('aria-label') || e.title)).map((e) => e.outerHTML.slice(0, 60)));
    check('Accessibility', 'every visible button and link has a name', !unnamed.length, unnamed.join(' '));
    const small = await p.$$eval('.view.on *', (els) => [...new Set(els.filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 11.5).map((e) => e.className))]);
    check('Accessibility', 'no text smaller than 11.5px on Home', !small.length, small.join(','));
    await p.context().close();
    const o = await phone({ offline: false });
    await go(o, 'console'); await settle(o, '[data-act="simOffline"]'); await o.check('[data-act="simOffline"]', { force: true }); await wait(o, 200);
    check('Offline', 'offline banner explains cached information is not live', await o.isVisible('#offlineBar') && /need a connection/.test(await o.$eval('#offlineBar', (e) => e.innerText)));
    await o.context().close();
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const n = await ctx.newPage(); await n.goto('file://' + file);
    // (the screens that are not on show are in the file too: textContent reads them all)
    const txt = await n.evaluate(() => document.querySelector('main').textContent);
    check('No JavaScript', 'every screen is in the file with JavaScript off (the tap-through)', /The Buccaneers/.test(txt) && /Your Passport/.test(txt) && /Asset library/.test(txt) && /Seen by the club/.test(txt) && /Safe by design/.test(txt) && /Spoko asks Sindi/.test(txt), `${txt.length} characters`);
    await ctx.close();
  }

  /* The single file: self-contained, embedded metadata, phones and WhatsApp previews */
  {
    const html = fs.readFileSync(file, 'utf8');
    const bytes = fs.statSync(file).size;
    check('File', 'one self-contained file under 10 MB, small enough to send as a WhatsApp document', bytes < 10e6, `${(bytes / 1e6).toFixed(2)} MB`);
    const external = (html.match(/<(?:script|img|link|iframe)[^>]+(?:src|href)="https?:[^"]+"/g) || []).filter((t) => !/rel="canonical"/.test(t)).concat(html.match(/url\(["']?https?:/g) || []);
    check('File', 'no external scripts, styles, fonts or images (works offline)', !external.length, external.slice(0, 3).join(' '));
    const m = JSON.parse(html.match(/<script type="application\/json" id="asset-manifest">([\s\S]*?)<\/script>/)[1].replace(/<\\\//g, '</'));
    const full = m.photos.filter((p) => p.title && p.alt && p.use && p.prompt && p.camera && p.lens && p.width && p.height && p.source);
    check('File', `metadata for all ${PHOTOS} photos is embedded (title, alt text, use, prompt, camera, size, source)`, m.photos.length === PHOTOS && full.length === PHOTOS, `${full.length}/${PHOTOS} complete`);
    if (/<link rel="manifest"/.test(html)) { // hosted build: photos are files beside the page, and the single file is offered for download
      const dir = path.dirname(file);
      const files = fs.readdirSync(path.join(dir, 'img')).filter((f) => f.endsWith('.webp')).length;
      check('File', `hosted build: ${PHOTOS} photos plus crest and kit sit beside the page`, files === PHOTOS + 2, `${files} files in img/`);
      check('File', 'hosted build: the single app file is there to download', fs.existsSync(path.join(dir, 'Pirates_One.html')) && /download/.test(html));
    } else {
      if (BRANDED) check('File', KIT ? 'brand files are embedded with notes' : 'the crest is embedded with its note, and the kit photo is left out', (m.brandFiles || []).every((b) => b.note) && (m.brandFiles || []).some((b) => b.id === 'crest') && (m.brandFiles || []).some((b) => b.id === 'kit') === KIT && /\.crest\{background-image:url\(data:image\/webp/.test(html) && /\.pkit\{--img:url\(data:image\/webp/.test(html) === KIT);
      else check('File', 'no club artwork is embedded in this build', !(m.brandFiles || []).length && !/\.pkit\{--img:url\(/.test(html) && !(m.photos || []).some((x) => /club-branded|club’s own crest is shown/i.test(x.flag || '') && /this build/i.test(x.flag || '')));
      const photosInCss = (html.match(/\.p\d{3}\{--img:url\(data:image\/webp;base64,/g) || []).length;
      check('File', `all ${PHOTOS} photos are embedded as data`, photosInCss === PHOTOS, `${photosInCss} embedded`);
    }
  }
  for (const [label, dev] of [['iPhone (Files and WhatsApp preview: JavaScript off)', { ...devices['iPhone 13'], javaScriptEnabled: false }], ['Android WhatsApp document (WebView: JavaScript off)', { ...devices['Pixel 7'], javaScriptEnabled: false }]]) {
    const ctx = await browser.newContext(dev); const p = await ctx.newPage();
    await p.goto('file://' + file); await wait(p, 700);
    // With scripts off the app is a tap-through: every control is a label for a hidden radio button, so a
    // tap changes the screen with no script and no page address. tests/static.js checks every state of it.
    const shownPane = () => p.evaluate(() => { const e = [...document.querySelectorAll('.njpane')].find((x) => x.getClientRects().length); return e ? e.closest('section').id : ''; });
    const r = await p.evaluate(() => {
      const vis = (e) => e.getClientRects().length > 0;
      const panes = [...document.querySelectorAll('main > .view > .njpane')];
      const lead = document.querySelector('#v-home .njpane .hero > .ph'), b = lead.getBoundingClientRect();
      return {
        screens: panes.length, onShow: panes.filter(vis).map((e) => e.closest('section').id).join(' '),
        tabs: [...document.querySelectorAll('.njtabs')].filter(vis).reduce((n, t) => n + t.querySelectorAll('label.tab').length, 0),
        lead: { shown: getComputedStyle(lead).backgroundImage.startsWith('url('), w: Math.round(b.width), h: Math.round(b.height), label: lead.getAttribute('aria-label') || '' },
        sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight,
        assetImgs: [...document.querySelectorAll('#v-assets .njpane .ph, #v-assets .njpane .crest')].filter((e) => !e.closest('header') && getComputedStyle(e).backgroundImage.startsWith('url(')).length,
        oldNote: !!document.querySelector('.nojs-note'),
      };
    });
    check('Tap-through', `${label}: it opens on Home, on the Sindi picture, with the five tabs`, r.onShow === 'v-home' && r.tabs === 5 && r.lead.shown && /Sindi, will you marry me\?/.test(r.lead.label) && r.lead.w >= r.cw - 1 && r.lead.h >= 380 && !r.oldNote, `${r.lead.w}×${r.lead.h}px picture, ${r.tabs} tabs`);
    const IMGS = PHOTOS + (BRANDED ? 1 : 0) + (KIT ? 1 : 0); // the crest and the kit photo come with the club artwork
    check('Tap-through', `${label}: all 21 screens and all ${IMGS} images are in it, and the page does not scroll sideways`, r.screens === 21 && r.assetImgs === IMGS && r.sw <= r.cw && r.sh <= r.ch, `${r.screens} screens, ${r.assetImgs} images`);
    // Real taps, as a finger makes them: a tab, a button, a sheet, its close button
    const tapOn = async (sel, text) => {
      const at = await p.evaluate(([sel, text]) => {
        const e = [...document.querySelectorAll(sel)].find((x) => x.getClientRects().length && (!text || (x.textContent || '').includes(text) || (x.parentElement.textContent || '').trim().startsWith(text)));
        if (!e) return null;
        e.scrollIntoView({ block: 'center' }); const b = e.getClientRects()[0];
        return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
      }, [sel, text]);
      if (!at) return false;
      await p.touchscreen.tap(at.x, at.y); await wait(p, 450); return true;
    };
    const steps = [];
    steps.push(await tapOn('.njtabs label.tab', 'Match') && await shownPane() === 'v-match');
    steps.push(await tapOn('.njtabs label.tab', 'Home') && await shownPane() === 'v-home');
    steps.push(await tapOn('#v-home .njpane label.hero-cta', '') && await shownPane() === 'v-moments');
    // (Fan Moments is on show now: its stadium board carries exactly one moment)
    const led = await p.evaluate(() => { const stage = [...document.querySelectorAll('#v-moments .njpane .bigscreen')].find((x) => x.getClientRects().length); return stage ? [...stage.querySelectorAll('.led-card')].filter((c) => c.getClientRects().length && getComputedStyle(c).visibility === 'visible').length : 0; });
    steps.push(await tapOn('#v-moments .njpane label.btn, #v-moments .njpane .btn label', 'Book a big-screen moment') && await p.evaluate(() => { const s = [...document.querySelectorAll('.njsh')].find((x) => x.getClientRects().length); return !!s && /Book a big-screen moment/.test(s.querySelector('.sheet-head').textContent); }));
    steps.push(await tapOn('.njsh .sheet-head .iconbtn label, .njsh .sheet-head label.iconbtn', '') && await p.evaluate(() => ![...document.querySelectorAll('.njsh')].some((x) => x.getClientRects().length)));
    steps.push(await tapOn('#v-moments .njpane > header label.iconbtn, #v-moments .njpane > header .iconbtn label', '') && await shownPane() !== 'v-moments');
    check('Tap-through', `${label}: tabs, buttons, a sheet, its close button and the back button answer a tap with no script`, steps.every(Boolean), steps.map((x, i) => (x ? '' : `step ${i + 1} failed`)).filter(Boolean).join(', ') || `${steps.length} taps`);
    check('Tap-through', `${label}: the big screen shows one moment, on the board`, led === 1, `${led} showing`);
    await ctx.close();
  }
  for (const [label, dev] of [['Android Chrome (opened from WhatsApp)', devices['Pixel 7']], ['iPhone Safari (hosted link)', devices['iPhone 13']]]) {
    const ctx = await browser.newContext(dev); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('file://' + file); await wait(p, 600);
    for (const r of ROUTES) await go(p, r);
    await go(p, 'assets'); await act(p, '[data-act="asset"][data-id="001"]');
    const sheet = await p.$eval('#sheetBody', (b) => b.innerText);
    check('Phones', `${label}: interactive app, all routes, photo metadata sheet`, !errs.length && /Generation prompt/.test(sheet) && /Sony A1 II/.test(sheet), errs.join(' '));
    await ctx.close();
  }

  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ at: new Date().toISOString(), file: path.basename(file), results }, null, 1));
  process.exit(failed.length ? 1 : 0);
})();
