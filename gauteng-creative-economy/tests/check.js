// Browser check for The Heart of Creative Excellence.
// Usage: node check.js <site base URL ending in /> <share file path> <output dir> [chromium,webkit]
// Opens every page as an iPhone, an Android phone, a small Android phone, a tablet
// and a desktop; then opens the one-file version with JavaScript switched off, as
// WhatsApp's document preview does. Exits 1 on any failure.
const { chromium, webkit, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const [base, shareFile, out = 'shots', engines = 'chromium'] = process.argv.slice(2);
const PAGES = ['', 'corridors/', 'events/', 'opportunities/', 'creatives/', 'impact/', 'partner/', 'about/'];
const VIEWS = {
  iphone: devices['iPhone 13'],
  android: devices['Pixel 7'],
  small: { viewport: { width: 360, height: 740 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
const failures = [];
const fail = (msg) => { failures.push(msg); console.log('  FAIL', msg); };
fs.mkdirSync(out, { recursive: true });

async function audit(page, label) {
  // scroll through so lazy images load, then measure
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += Math.round(innerHeight * 0.8)) {
      scrollTo(0, y); await new Promise((r) => setTimeout(r, 60));
    }
    scrollTo(0, 0);
  });
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => {
    const res = {};
    res.overflow = document.documentElement.scrollWidth - innerWidth;
    res.noAlt = [...document.images].filter((i) => !i.hasAttribute('alt')).map((i) => i.src.slice(0, 80));
    res.broken = [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.currentSrc.slice(0, 80));
    const small = new Set();
    for (const el of document.querySelectorAll('body *')) {
      if (!el.childNodes.length || el.closest('svg')) continue;
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!hasText) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      if (parseFloat(cs.fontSize) < 12.95 && !el.closest('.skip')) small.add(`${el.tagName}.${el.className} ${cs.fontSize}`);
    }
    res.small = [...small];
    res.h1 = document.querySelectorAll('h1').length;
    res.ids = [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href').slice(1))
      .filter((id) => id && !document.getElementById(id));
    // tap targets on touch screens (links inside running text are exempt)
    res.tiny = matchMedia('(pointer: coarse)').matches ? [...document.querySelectorAll('a, button, summary')].filter((a) => {
      if (a.closest('p, dd, li.timeline, .crumbs, figcaption') && !a.matches('.btn, .link')) return false;
      if (a.matches('a.stretch')) return false; // the whole card is the target
      const b = a.getBoundingClientRect(); return b.width > 0 && b.height > 0 && b.height < 43.5;
    }).map((a) => `${a.tagName} "${a.textContent.trim().slice(0, 30)}" ${Math.round(a.getBoundingClientRect().height)}px`) : [];
    return res;
  });
  if (r.overflow > 1) fail(`${label}: page is ${r.overflow}px wider than the screen`);
  if (r.noAlt.length) fail(`${label}: images without alt: ${r.noAlt.join(', ')}`);
  if (r.broken.length) fail(`${label}: broken images: ${r.broken.join(', ')}`);
  if (r.small.length) fail(`${label}: text under 13px: ${r.small.slice(0, 6).join(' | ')}`);
  if (r.h1 !== 1) fail(`${label}: ${r.h1} h1 elements`);
  if (r.ids.length) fail(`${label}: links to missing anchors: ${r.ids.join(', ')}`);
  if (r.tiny.length) fail(`${label}: tap targets under 44px: ${r.tiny.slice(0, 5).join(' | ')}`);
}

(async () => {
  for (const name of engines.split(',')) {
    const engine = { chromium, webkit }[name];
    const browser = await engine.launch();
    console.log(`== ${name}`);
    for (const [view, opts] of Object.entries(VIEWS)) {
      const ctx = await browser.newContext({ ...opts, locale: 'en-ZA' });
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('response', (res) => { if (res.status() >= 400) errors.push(`${res.status()} ${res.url()}`); });
      page.on('requestfailed', (req) => errors.push(`failed ${req.url()} ${req.failure() && req.failure().errorText}`));
      for (const p of PAGES) {
        const label = `${name}/${view}/${p || 'home'}`;
        const resp = await page.goto(base + p, { waitUntil: 'load' });
        if (!resp || resp.status() !== 200) fail(`${label}: HTTP ${resp && resp.status()}`);
        await audit(page, label);
        const file = path.join(out, `${name}-${view}-${(p || 'home').replace('/', '')}.png`);
        // WebKit cannot save an image taller than 32,767 device pixels, so very
        // long pages at phone resolution get a screen-sized shot instead.
        const tall = await page.evaluate(() => document.documentElement.scrollHeight * devicePixelRatio);
        await page.screenshot({ path: file, fullPage: (view !== 'desktop' || p === '') && tall < 32000 });
      }
      // menu opens and closes without JavaScript-only behaviour
      if (view !== 'desktop') {
        await page.goto(base, { waitUntil: 'load' });
        await page.click('.menu > summary');
        await page.waitForTimeout(400);
        await page.screenshot({ path: path.join(out, `${name}-${view}-menu.png`) });
        const open = await page.$eval('.menu', (d) => d.open);
        if (!open) fail(`${name}/${view}: menu did not open`);
        await page.mouse.click(10, (await page.viewportSize()).height - 10);
        if (await page.$eval('.menu', (d) => d.open)) fail(`${name}/${view}: tapping outside did not close the menu`);
      }
      const uniq = [...new Set(errors)].filter((e) => !/favicon|sw\.js/.test(e) || /404/.test(e));
      if (uniq.length) fail(`${name}/${view}: console or network errors: ${uniq.slice(0, 5).join(' | ')}`);
      await ctx.close();
    }
    // the one-file version, as WhatsApp's document preview opens it: no JavaScript
    if (shareFile) {
      for (const [view, opts] of [['iphone', VIEWS.iphone], ['desktop', VIEWS.desktop]]) {
        const ctx = await browser.newContext({ ...opts, javaScriptEnabled: false });
        const page = await ctx.newPage();
        const external = [];
        page.on('request', (req) => { if (!/^(file|data):/.test(req.url())) external.push(req.url()); });
        await page.goto('file://' + path.resolve(shareFile), { waitUntil: 'load' });
        const label = `${name}/${view}/share-file`;
        const r = await page.evaluate(() => ({
          imgs: document.querySelectorAll('img:not(.logos img):not(.brand__logo):not(.foot__mark)').length,
          brand: document.querySelectorAll('.brand__logo').length,
          logos: document.querySelectorAll('.logos img').length,
          broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length,
          overflow: document.documentElement.scrollWidth - innerWidth,
          missing: [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href').slice(1)).filter((id) => id && !document.getElementById(id)),
          h1: document.querySelectorAll('h1').length,
          scripts: document.querySelectorAll('script:not([type="application/ld+json"])').length,
        }));
        await page.waitForTimeout(500);
        const broken = await page.evaluate(() => [...document.images].filter((i) => i.naturalWidth === 0).length);
        if (r.imgs !== 40) fail(`${label}: ${r.imgs} photographs, expected 40`);
        if (r.logos !== 6) fail(`${label}: ${r.logos} logos, expected 6 (home band and footer)`);
        if (r.brand !== 2) fail(`${label}: ${r.brand} Heart lock-ups, expected 2 (header and footer)`);
        if (broken) fail(`${label}: ${broken} images did not decode`);
        if (r.overflow > 1) fail(`${label}: ${r.overflow}px wider than the screen`);
        if (r.missing.length) fail(`${label}: links to missing anchors: ${r.missing.join(', ')}`);
        if (r.h1 !== 1) fail(`${label}: ${r.h1} h1 elements`);
        if (r.scripts) fail(`${label}: contains ${r.scripts} script(s)`);
        if (external.length) fail(`${label}: loads external files: ${external.slice(0, 3).join(', ')}`);
        await page.screenshot({ path: path.join(out, `${name}-${view}-share-top.png`) });

        // Previewers (WhatsApp, Files, the Claude app) block every link tap, so moving
        // between pages must never need one: page buttons are labels for radio buttons.
        const anchors = await page.$$eval('a[href^="#"]:not(.skip)', (as) => as.map((a) => a.getAttribute('href')));
        if (anchors.length) fail(`${label}: ${anchors.length} in-page links, which previewers block: ${anchors.slice(0, 3).join(', ')}`);
        const orphans = await page.$$eval('label[for]', (ls) => ls.filter((l) => !(document.getElementById(l.htmlFor) instanceof HTMLInputElement)).map((l) => l.htmlFor));
        if (orphans.length) fail(`${label}: page buttons with no page: ${[...new Set(orphans)].join(', ')}`);
        // tap where a finger would, without the test tool scrolling the page first
        const tap = async (sel) => {
          const p = await page.$eval(sel, (el) => {
            const row = el.closest('.jump');
            if (row) row.scrollLeft = el.offsetLeft - (row.clientWidth - el.offsetWidth) / 2;
            const r = el.getBoundingClientRect();
            if (r.top < 0 || r.bottom > innerHeight) (el.closest('.chapter') || document.scrollingElement).scrollBy({ top: r.top - innerHeight / 2, behavior: 'instant' });
            const q = el.getBoundingClientRect();
            return { x: q.x + q.width / 2, y: q.y + q.height / 2 };
          });
          if (opts.hasTouch) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y);
        };
        const showing = (id) => page.evaluate((id) => {
          const ch = document.getElementById('p-' + id.slice(3));
          const chip = document.querySelector(`.jump label[for="${id}"]`);
          return { shown: getComputedStyle(ch).display !== 'none', top: ch.scrollTop,
            covers: ch.contains(document.elementFromPoint(innerWidth / 2, innerHeight * 0.6)),
            current: getComputedStyle(chip).backgroundColor === 'rgb(0, 76, 154)' };
        }, id);
        const expect = async (id, how) => {
          await page.waitForTimeout(450);
          const s = await showing(id);
          if (!s.shown || !s.covers) fail(`${label}: ${how} did not open ${id.slice(3)}`);
          else if (s.top !== 0) fail(`${label}: ${how} opened ${id.slice(3)} ${s.top}px down, not at its top`);
          if (!s.current) fail(`${label}: ${how}: the ${id.slice(3)} button is not marked as the current page`);
        };
        await page.evaluate(() => scrollTo({ top: 2400, behavior: 'instant' }));
        await page.waitForTimeout(100);
        // the logos are Home buttons too, but only the page-button row shows the current page
        const filled = await page.$$eval('.brand', (bs) => bs.map((b) => getComputedStyle(b).backgroundColor).filter((c) => c !== 'rgba(0, 0, 0, 0)'));
        if (filled.length) fail(`${label}: a fill covers the Heart logo (${filled.join(', ')})`);
        const ids = await page.$$eval('.jump label', (ls) => ls.map((l) => l.htmlFor).filter((f) => f !== 'go-home'));
        for (const id of ids) {
          await tap(`.jump label[for="${id}"]`);
          await expect(id, `tapping ${id.slice(3)}`);
        }
        // the Next button at the foot of a page opens the following page at its top
        await tap('.jump label[for="go-corridors"]');
        await page.waitForTimeout(400);
        await page.$eval('#p-corridors', (c) => { c.scrollTop = c.scrollHeight; });
        await tap('#p-corridors .next');
        await expect('go-events', 'Next on corridors');
        await tap('.jump label[for="go-home"]');
        await page.waitForTimeout(300);
        const back = await page.evaluate(() => ({ y: Math.round(scrollY), closed: [...document.querySelectorAll('.chapter')].every((c) => getComputedStyle(c).display === 'none') }));
        if (!back.closed || Math.abs(back.y - 2400) > 2) fail(`${label}: Home did not come back where it was left (scrollY ${back.y})`);
        // a button inside Home's content: a corridor tile opens Corridors
        await tap('.tile.c-east');
        await expect('go-corridors', 'the East corridor tile');
        await page.screenshot({ path: path.join(out, `${name}-${view}-share-page.png`) });
        await ctx.close();
      }
    }
    await browser.close();
  }
  console.log(failures.length ? `\n${failures.length} failure(s)` : '\nAll checks passed');
  process.exit(failures.length ? 1 : 0);
})();
