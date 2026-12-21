// Device and viewer checks for the Kwa Sankofa showcase.
//
//   AXE_PATH=/path/to/node_modules/axe-core node tests/check.mjs
//
// Uses Playwright's Chromium with each device's screen, touch input and
// browser identity. JavaScript-off runs stand in for WhatsApp's document
// viewer on iPhone, iOS Quick Look and Android HTML viewers. Every network
// request is blocked and recorded, except in the hosted run, which serves
// site/ locally with the Content-Security-Policy from site/.htaccess.
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILE = join(root, 'Kwa-Sankofa-Social-Showcase_V04.html');
const fileUrl = pathToFileURL(FILE).href;
const axePath = process.env.AXE_PATH && join(process.env.AXE_PATH, 'axe.min.js');
const axeSrc = axePath ? readFileSync(axePath, 'utf8') : null;

const results = [];
const record = (where, check, pass, detail = '') => {
  results.push({ where, check, pass, detail: String(detail) });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${where} · ${check}${detail ? ` · ${detail}` : ''}`);
};

const iPhone = devices['iPhone 13'];
const pixel = devices['Pixel 7'];

async function blockNetwork(ctx) {
  const requests = [];
  await ctx.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith('file:') || u.startsWith('data:')) return route.continue();
    requests.push(u);
    return route.abort();
  });
  return requests;
}

async function staticChecks(page, where) {
  const r = await page.evaluate(() => {
    const bgSel = '.art-banner,.dir-img,.pbanner,.th,.pav,.poster-art';
    const els = [...document.querySelectorAll(bgSel)];
    const missing = els.filter((e) => {
      const s = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      return !s.backgroundImage.startsWith('url("data:image/webp') || r.width < 8 || r.height < 8;
    }).map((e) => e.className);
    const logo = document.querySelector('.site-head img');
    return {
      images: els.length,
      missing,
      logo: logo && logo.complete && logo.naturalWidth > 0,
      channels: document.querySelectorAll('.channel .device').length,
      directions: document.querySelectorAll('input[name=header]').length,
      episodes: [...document.querySelectorAll('.episodes a')].filter((a) => a.href.startsWith('https://www.youtube.com/watch?v=')).length,
      playlistLinks: [...document.querySelectorAll('a[href*="list=PLEx_zhfCFhtMrpo7QG2ulR-pw5eFX3AWF"]')].length,
      text: document.body.innerText.length,
    };
  });
  record(where, 'Logo and every artwork panel show', r.logo && r.missing.length === 0, `${r.images} panels${r.missing.length ? `, missing: ${r.missing.slice(0, 5).join(', ')}` : ''}`);
  record(where, 'Six channel previews, six header directions, nine episode links', r.channels === 6 && r.directions === 6 && r.episodes === 9, `${r.channels} · ${r.directions} · ${r.episodes}`);
}

async function overflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
}

async function axeRun(page, where) {
  if (!axeSrc) return record(where, 'axe-core accessibility audit', false, 'AXE_PATH not set');
  await page.evaluate(axeSrc);
  const v = await page.evaluate(async () => {
    const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } });
    return r.violations.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`);
  });
  record(where, 'axe-core: no WCAG 2.2 A/AA or best-practice violations', v.length === 0, v.length ? v.join(' ; ') : '0 violations');
}

const browser = await chromium.launch();
try {
  // 1. iPhone, JavaScript off, network blocked: WhatsApp document viewer / Quick Look.
  {
    const where = 'iPhone · WhatsApp document / Files (no JavaScript, offline)';
    const ctx = await browser.newContext({ ...iPhone, javaScriptEnabled: false });
    const requests = await blockNetwork(ctx);
    const page = await ctx.newPage();
    await page.goto(fileUrl);
    await page.waitForLoadState('load');
    await staticChecks(page, where);
    record(where, 'No sideways scroll', (await overflow(page)) <= 0, `${await overflow(page)} px`);
    record(where, 'No in-page player button without JavaScript', (await page.locator('.player-actions').count()) === 0);
    // Header choice works with CSS alone.
    await page.locator('label.dir', { hasText: 'Stories that bring us back' }).click();
    const sel = await page.evaluate(() => {
      const want = getComputedStyle(document.documentElement).getPropertyValue('--img-h3').trim().slice(0, 120);
      const banners = [...document.querySelectorAll('.pbanner,.art-banner,.poster-art')];
      return {
        allMatch: banners.every((b) => getComputedStyle(b).backgroundImage.slice(0, 120) === want),
        n: banners.length,
        name: [...document.querySelectorAll('.hero-art .seln>span')].find((s) => getComputedStyle(s).display !== 'none')?.textContent,
      };
    });
    record(where, 'Choosing a header updates every preview banner (CSS only)', sel.allMatch && sel.name === 'Stories that bring us back', `${sel.n} banners → ${sel.name}`);
    record(where, 'No network requests (everything embedded)', requests.length === 0, requests.length ? requests.slice(0, 3).join(', ') : '0 requests');
    await ctx.close();
    // axe-core needs JavaScript to run. Opened as a file, the page's own script
    // does nothing, so the page is the same as with JavaScript off.
    const ctx2 = await browser.newContext({ ...iPhone });
    await blockNetwork(ctx2);
    const p2 = await ctx2.newPage();
    await p2.goto(fileUrl);
    record(where, 'Page identical with and without JavaScript when opened as a file', (await p2.locator('.player-actions').count()) === 0);
    await axeRun(p2, where);
    await ctx2.close();
  }

  // 2. Widths from small Android to desktop, JavaScript off.
  {
    const widths = [320, 360, 390, 414, 768, 1024, 1280, 1440];
    const bad = [];
    for (const w of widths) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, javaScriptEnabled: false, isMobile: w < 760, hasTouch: w < 760 });
      await blockNetwork(ctx);
      const page = await ctx.newPage();
      await page.goto(fileUrl);
      const o = await overflow(page);
      if (o > 0) bad.push(`${w}px: ${o}`);
      await ctx.close();
    }
    record('Every width 320–1440 px', 'No sideways scroll', bad.length === 0, bad.length ? bad.join(', ') : widths.join(', '));
  }

  // 3. Android Chrome opening the file (JavaScript on, offline).
  {
    const where = 'Android · Chrome opening the file (offline)';
    const ctx = await browser.newContext({ ...pixel });
    const requests = await blockNetwork(ctx);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(fileUrl);
    await page.waitForLoadState('load');
    await staticChecks(page, where);
    record(where, 'No script errors; YouTube opens as a link (no player from a file)', errors.length === 0 && (await page.locator('.player-actions').count()) === 0, errors.join(' ; ') || '0 errors');
    record(where, 'No network requests', requests.length === 0, `${requests.length} requests`);
    await ctx.close();
  }

  // 4. Hosted: serve site/ with the folder's Content-Security-Policy.
  {
    const ht = readFileSync(join(root, 'site', '.htaccess'), 'utf8');
    const csp = ht.match(/Content-Security-Policy "([^"]+)"/)[1];
    const types = { '.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg' };
    const server = createServer((req, res) => {
      const path = req.url.split('?')[0].replace(/\/$/, '/index.html');
      try {
        const body = readFileSync(join(root, 'site', path));
        res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream', 'content-security-policy': csp });
        res.end(body);
      } catch { res.writeHead(404); res.end(); }
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}/`;
    for (const [name, dev] of [['iPhone · Safari (hosted link)', iPhone], ['Android · Chrome / WhatsApp in-app browser (hosted link)', pixel], ['Desktop browser (hosted link)', { viewport: { width: 1440, height: 900 } }]]) {
      const ctx = await browser.newContext({ ...dev });
      const external = [];
      await ctx.route('**/*', (route) => {
        const u = route.request().url();
        if (u.startsWith(base) || u.startsWith('data:')) return route.continue();
        external.push(u);
        return route.abort();
      });
      const page = await ctx.newPage();
      const problems = [];
      page.on('console', (m) => /Content Security Policy|Refused/i.test(m.text()) && problems.push(m.text().slice(0, 160)));
      page.on('pageerror', (e) => problems.push(e.message));
      await page.goto(base);
      await page.waitForLoadState('load');
      const styled = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      record(name, 'Styles and script allowed by the folder policy', styled === 'rgb(245, 243, 239)' && problems.length === 0, problems.join(' ; ') || 'no policy errors');
      await staticChecks(page, name);
      record(name, 'No sideways scroll', (await overflow(page)) <= 0, `${await overflow(page)} px`);
      const btn = page.locator('.player-actions button');
      const hasBtn = (await btn.count()) === 1;
      let src = '';
      if (hasBtn) {
        await btn.click();
        src = (await page.locator('#player iframe').getAttribute('src')) || '';
      }
      record(name, '"Play here" loads the YouTube player in the page', hasBtn && src.startsWith('https://www.youtube-nocookie.com/embed/') && problems.length === 0, src.slice(0, 70));
      if (name.startsWith('Desktop')) {
        await page.goto(base);
        await page.locator('.view-toggle label', { hasText: 'Wide view' }).click();
        const cols = await page.evaluate(() => getComputedStyle(document.querySelector('.devices')).gridTemplateColumns.split(' ').length);
        const w = await page.evaluate(() => document.querySelector('.device').getBoundingClientRect().width);
        record(name, 'Wide view shows each preview at full width', cols === 1 && w > 900, `${cols} column · ${Math.round(w)} px`);
        await axeRun(page, name);
      }
      await ctx.close();
    }
    server.close();
  }

  // 5. Link-preview metadata (WhatsApp, Facebook, X, LinkedIn).
  {
    const where = 'WhatsApp · link preview tags';
    const html = readFileSync(FILE, 'utf8');
    const meta = (p) => (html.match(new RegExp(`<meta (?:property|name)="${p}" content="([^"]*)"`)) || [])[1];
    const og = meta('og:image');
    const size = statSync(join(root, 'site', 'og-image.jpg')).size;
    const ok = meta('og:title') && meta('og:description') && /^https:\/\/.+\/og-image\.jpg$/.test(og || '') && meta('og:image:width') === '1200' && meta('og:image:height') === '630';
    record(where, 'Title, description and absolute image address', !!ok, `${meta('og:title')} · ${og}`);
    record(where, 'Preview image is a JPEG under 300 KB', size < 300 * 1024, `${Math.round(size / 1024)} KB`);
    const fileKb = Math.round(statSync(FILE).size / 1024);
    record('Single file', 'Self-contained file size', fileKb < 1024, `${fileKb} KB`);
  }

  // 6. Print / Save as PDF.
  {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    await blockNetwork(ctx);
    const page = await ctx.newPage();
    await page.goto(fileUrl);
    const pdf = await page.pdf({ format: 'A4', printBackground: true });
    record('Computer · Print / Save as PDF', 'Prints with artwork', pdf.length > 200000, `${Math.round(pdf.length / 1024)} KB PDF`);
    await ctx.close();
  }
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.pass);
writeFileSync(join(root, 'tests', 'results.json'), JSON.stringify({ ran: new Date().toISOString(), results }, null, 1));
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
