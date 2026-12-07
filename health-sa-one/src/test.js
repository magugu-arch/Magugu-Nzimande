// Smoke test for the built page: every screen and sheet on an iPhone and an
// Android phone, the appointment-request and feedback flows, horizontal
// overflow at 360 px, icon references, and the JavaScript-off reading.
//
// Usage: node test.js <Health_SA_One_Concept_App.html> [screenshot_dir]
const { chromium, devices } = require('playwright');
const path = require('path');
const fs = require('fs');

const file = 'file://' + path.resolve(process.argv[2]);
const shots = process.argv[3];
if (shots) fs.mkdirSync(shots, { recursive: true });
const ROUTES = ['home', 'find-care', 'appointments', 'my-health', 'more', 'medicines', 'messages', 'family', 'health-info', 'help', 'health-workers', 'about', 'image-library'];
let failures = 0;
const fail = (m) => { failures++; console.log('FAIL', m); };
const ok = (m) => console.log('ok  ', m);

async function phone(browser, name, device) {
  const ctx = await browser.newContext({ ...device });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(file);
  await page.waitForTimeout(300);
  const missing = await page.evaluate(() => [...new Set([...document.querySelectorAll('use')].map((u) => u.getAttribute('href')).filter((h) => !document.querySelector(h)))]);
  missing.length ? fail(`${name}: missing icons ${missing}`) : ok(`${name}: every icon resolves`);
  const nest = await page.evaluate(() => document.querySelectorAll('#app > .screen').length);
  nest === ROUTES.length ? ok(`${name}: markup intact (${nest} screens inside #app)`) : fail(`${name}: only ${nest} screens parsed inside #app`);
  for (const r of ROUTES) {
    await page.evaluate((x) => { location.hash = x; }, r);
    await page.waitForTimeout(450);
    const s = await page.evaluate((x) => ({
      active: document.querySelector('.screen.active')?.id,
      // innerWidth grows with wide content in mobile mode, so compare with the screen
      over: document.documentElement.scrollWidth - screen.width,
      blank: [...document.querySelectorAll('.screen.active .ph')].filter((p) => p.getClientRects().length && getComputedStyle(p).backgroundImage === 'none').length,
    }), r);
    if (s.active !== 's-' + r) fail(`${name}: #${r} shows ${s.active}`);
    if (s.over > 0) fail(`${name}: #${r} overflows sideways by ${s.over}px`);
    if (s.blank) fail(`${name}: #${r} has ${s.blank} photo frames without an image`);
    if (shots) await page.screenshot({ path: `${shots}/${name}-${r}.png` });
  }
  ok(`${name}: ${ROUTES.length} screens`);
  // every sheet trigger on every screen opens a titled sheet
  let sheets = 0;
  for (const r of ROUTES) {
    await page.evaluate((x) => { location.hash = x; }, r);
    await page.waitForTimeout(350);
    const n = await page.$$eval('.screen.active [data-sheet], .screen.active [data-fac], .screen.active [data-appt-detail], .screen.active [data-med], .screen.active [data-msg], .screen.active [data-fam], .screen.active [data-rec], .screen.active [data-topic], .screen.active [data-asset]', (els) => els.filter((e) => e.getClientRects().length).length);
    for (let i = 0; i < n; i++) {
      const els = await page.$$('.screen.active [data-sheet], .screen.active [data-fac], .screen.active [data-appt-detail], .screen.active [data-med], .screen.active [data-msg], .screen.active [data-fam], .screen.active [data-rec], .screen.active [data-topic], .screen.active [data-asset]');
      const vis = [];
      for (const e of els) if (await e.isVisible()) vis.push(e);
      const el = vis[i];
      if (!el) continue;
      if (r === 'my-health' && !(await page.$eval('#healthOpen', (x) => !x.hidden))) {
        await page.click('#healthLocked [data-sheet="signin"]'); await page.waitForTimeout(500);
        await page.click('#demoSignIn'); await page.waitForTimeout(600);
        i = -1; continue;
      }
      if (process.env.DEBUG) console.log('  ', r, i, (await el.evaluate((e) => e.outerHTML)).slice(0, 90));
      await el.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(80);
      await el.click();
      await page.waitForTimeout(550);
      const t = await page.evaluate(() => ({ title: document.querySelector('#sheetTitle').textContent, vis: getComputedStyle(document.querySelector('#sheet')).visibility, over: document.querySelector('#sheetBody').scrollWidth - document.querySelector('#sheetBody').clientWidth }));
      if (t.vis !== 'visible' || !t.title) fail(`${name}: sheet from #${r} item ${i} did not open`);
      if (t.over > 0) fail(`${name}: sheet "${t.title}" overflows sideways`);
      sheets++;
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => getComputedStyle(document.querySelector('#sheet')).visibility === 'hidden', null, { timeout: 4000 });
    }
  }
  ok(`${name}: ${sheets} sheets opened and closed`);
  // request flow
  await page.evaluate(() => { location.hash = 'appointments'; }); await page.waitForTimeout(400);
  await page.click('.screen.active .btn[data-request]'); await page.waitForTimeout(500);
  await page.click('[data-k="who"][data-v="me"]'); await page.click('#flowNext'); await page.waitForTimeout(250);
  await page.click('[data-k="fac"][data-v="F1"]'); await page.click('#flowNext'); await page.waitForTimeout(250);
  await page.click('[data-k="reason"][data-v="Family planning"]'); await page.click('#flowNext'); await page.waitForTimeout(250);
  await page.click('[data-k="when"][data-v="Any time"]'); await page.click('#flowNext'); await page.waitForTimeout(250);
  await page.click('#flowNext'); await page.waitForTimeout(300);
  const done = await page.textContent('#sheetBody');
  done.includes('Request received') && done.includes('not a booking') ? ok(`${name}: appointment request flow`) : fail(`${name}: request flow ended with: ${done.slice(0, 120)}`);
  await page.click('[data-act="see"]'); await page.waitForTimeout(600);
  (await page.textContent('#apptList')).includes('Family planning') ? ok(`${name}: new request listed as received`) : fail(`${name}: request not listed`);
  // feedback flow
  await page.evaluate(() => { location.hash = 'help'; }); await page.waitForTimeout(400);
  await page.click('.screen.active [data-sheet="feedback"]'); await page.waitForTimeout(500);
  await page.click('[data-k="kind"][data-v="Compliment"]'); await page.click('#flowNext'); await page.waitForTimeout(250);
  await page.click('[data-k="fac"][data-v="F1"]'); await page.click('#flowNext'); await page.waitForTimeout(250);
  await page.fill('#fbText', 'The nurse explained everything clearly.'); await page.click('#flowNext'); await page.waitForTimeout(300);
  (await page.textContent('#sheetBody')).includes('received') ? ok(`${name}: feedback flow`) : fail(`${name}: feedback flow`);
  if (shots) await page.screenshot({ path: `${shots}/${name}-feedback-done.png` });
  errors.length ? fail(`${name}: page errors ${JSON.stringify(errors)}`) : ok(`${name}: no page errors`);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  await phone(browser, 'iphone', devices['iPhone 13']);
  await phone(browser, 'android', devices['Galaxy S9+'] ? { ...devices['Galaxy S9+'], viewport: { width: 360, height: 740 } } : devices['Pixel 7']);
  // desktop
  const d = await (await browser.newContext({ viewport: { width: 1280, height: 860 } })).newPage();
  await d.goto(file + '#home'); await d.waitForTimeout(400);
  if (shots) await d.screenshot({ path: `${shots}/desktop-home.png` });
  (await d.$eval('.side', (e) => getComputedStyle(e).display)) === 'flex' ? ok('desktop: sidebar shown') : fail('desktop: sidebar hidden');
  // JavaScript off: every screen readable, photos present
  const nj = await (await browser.newContext({ ...devices['iPhone 13'], javaScriptEnabled: false })).newPage();
  await nj.goto(file);
  const s = await nj.evaluate(() => ({
    screens: [...document.querySelectorAll('#app > .screen')].filter((x) => x.getClientRects().length).length,
    photos: [...document.querySelectorAll('.ph')].filter((p) => p.getClientRects().length && getComputedStyle(p).backgroundImage !== 'none').length,
    lists: ['apptList', 'medList', 'inbox', 'famList', 'homeNext'].filter((id) => document.getElementById(id).textContent.trim()).length,
    over: document.documentElement.scrollWidth - screen.width,
  }));
  s.screens === 13 ? ok('JavaScript off: all 13 screens shown') : fail(`JavaScript off: ${s.screens} screens shown`);
  s.lists === 5 ? ok('JavaScript off: lists prerendered') : fail(`JavaScript off: ${s.lists}/5 lists have content`);
  s.over > 0 ? fail(`JavaScript off: overflows by ${s.over}px`) : ok(`JavaScript off: no sideways overflow; ${s.photos} photos shown`);
  if (shots) await nj.screenshot({ path: `${shots}/nojs-full.png`, fullPage: true });
  await browser.close();
  console.log(failures ? `${failures} failure(s)` : 'all checks passed');
  process.exit(failures ? 1 : 0);
})();
