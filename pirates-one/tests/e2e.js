// End-to-end checks for the Pirates One concept build, run in Chromium via Playwright.
// Covers the brief's acceptance areas that a front-end prototype can prove:
// routes, layout widths, guardrails (no entry codes, sample labels, consent off
// by default), the Passport ledger rules, moderation and safeguarding,
// second-person publishing, feed states, sheets, reduced motion and no-JS reading.
//
// Usage: node tests/e2e.js <path/to/Pirates_One.html> [--json out.json]
const { chromium, devices } = require('playwright');
const path = require('path');
const fs = require('fs');

const file = path.resolve(process.argv[2]);
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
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
    check('Brand', 'supplied crest is shown in the header', await p.$eval('.appbar .crest', (c) => getComputedStyle(c).backgroundImage.startsWith('url(')));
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
    await p.evaluate(() => window.scrollTo(0, 1400)); await wait(p, 300);
    const a = await read();
    await p.evaluate(() => window.scrollTo(0, 1520)); await wait(p, 300);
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
    const txt = await n.evaluate(() => document.body.innerText);
    check('No JavaScript', 'screens read fully with JavaScript off (prerendered)', /The Buccaneers/.test(txt) && /Your Passport/.test(txt) && /Asset library/.test(txt), `${txt.length} characters`);
    await ctx.close();
  }

  /* The single file: self-contained, embedded metadata, phones and WhatsApp previews */
  {
    const html = fs.readFileSync(file, 'utf8');
    const mb = fs.statSync(file).size / 1048576;
    check('File', 'one self-contained file under 6 MB', mb < 6, `${mb.toFixed(2)} MB`);
    const external = (html.match(/<(?:script|img|link|iframe)[^>]+(?:src|href)="https?:[^"]+"/g) || []).filter((t) => !/rel="canonical"/.test(t)).concat(html.match(/url\(["']?https?:/g) || []);
    check('File', 'no external scripts, styles, fonts or images (works offline)', !external.length, external.slice(0, 3).join(' '));
    const m = JSON.parse(html.match(/<script type="application\/json" id="asset-manifest">([\s\S]*?)<\/script>/)[1].replace(/<\\\//g, '</'));
    const full = m.photos.filter((p) => p.title && p.alt && p.use && p.prompt && p.camera && p.lens && p.width && p.height && p.source);
    check('File', 'metadata for all 60 photos is embedded (title, alt text, use, prompt, camera, size, source)', m.photos.length === 60 && full.length === 60, `${full.length}/60 complete`);
    if (/<link rel="manifest"/.test(html)) { // hosted build: photos are files beside the page, and the single file is offered for download
      const dir = path.dirname(file);
      const files = fs.readdirSync(path.join(dir, 'img')).filter((f) => f.endsWith('.webp')).length;
      check('File', 'hosted build: 60 photos plus crest and kit sit beside the page', files === 62, `${files} files in img/`);
      check('File', 'hosted build: the single app file is there to download', fs.existsSync(path.join(dir, 'Pirates_One.html')) && /download/.test(html));
    } else {
      check('File', 'brand files are embedded with notes', (m.brandFiles || []).length === 2 && /\.crest\{background-image:url\(data:image\/webp/.test(html) && /\.pkit\{--img:url\(data:image\/webp/.test(html));
      const photosInCss = (html.match(/\.p\d{3}\{--img:url\(data:image\/webp;base64,/g) || []).length;
      check('File', 'all 60 photos are embedded as data', photosInCss === 60, `${photosInCss} embedded`);
    }
  }
  for (const [label, dev] of [['iPhone (Safari, Files and WhatsApp preview: JavaScript off)', { ...devices['iPhone 13'], javaScriptEnabled: false }], ['Android WhatsApp document (WebView: JavaScript off)', { ...devices['Pixel 7'], javaScriptEnabled: false }]]) {
    const ctx = await browser.newContext(dev); const p = await ctx.newPage();
    await p.goto('file://' + file); await wait(p, 700);
    const r = await p.evaluate(() => ({
      banner: getComputedStyle(document.querySelector('.nojs-note')).display !== 'none',
      toc: document.querySelectorAll('.nojs-toc a').length,
      labels: [...document.querySelectorAll('main > .view')].filter((v) => getComputedStyle(v, '::before').content.length > 2).length,
      sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
      assetImgs: [...document.querySelectorAll('#v-assets .ph, #v-assets .crest')].filter((e) => getComputedStyle(e).backgroundImage.startsWith('url(')).length,
      text: document.body.innerText.length,
    }));
    check('Static preview', `${label}: every screen readable with a screen index`, r.banner && r.toc === 21 && r.labels === 21 && r.text > 20000, `${r.labels} screens, ${r.toc} index links, ${r.text} characters`);
    check('Static preview', `${label}: all 62 images show and nothing scrolls sideways`, r.assetImgs === 62 && r.sw <= r.cw, `${r.assetImgs} images`);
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
