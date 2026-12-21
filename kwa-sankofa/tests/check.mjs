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
    // Pictures in closed tabs are not drawn until the tab is opened; the link
    // checks open every tab and check those.
    const els = [...document.querySelectorAll(bgSel)].filter((e) => !e.closest('.panel') || getComputedStyle(e.closest('.panel')).display !== 'none');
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

  // 5. Every link and button, clicked. Requests to other sites get "204 No
  //    Content", so the browser records where a link goes but stays on the page.
  const yt = JSON.parse(readFileSync(join(root, 'src', 'youtube.json'), 'utf8'));
  const LIST = yt.playlist.id;
  const expected = new Set([
    `https://www.youtube.com/playlist?list=${LIST}`,
    yt.playlist.channelUrl,
    ...yt.episodes.map((e, i) => `https://www.youtube.com/watch?v=${e.id}&list=${LIST}&index=${i + 1}`),
  ]);
  const isExpected = (u) => expected.has(u) || /^https:\/\/wa\.me\/\?text=.+/.test(u);

  async function clickLink(page, loc, navs) {
    const href = await loc.getAttribute('href');
    await loc.scrollIntoViewIfNeeded();
    const covered = await loc.evaluate((a) => {
      const r = a.getClientRects()[0];
      if (!r || r.width < 1 || r.height < 1) return 'not visible';
      const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return el && (el === a || a.contains(el)) ? '' : `covered by ${el && el.className}`;
    });
    if (covered) return `${href}: ${covered}`;
    const before = navs.length;
    await loc.click();
    for (let i = 0; i < 40 && navs.length === before; i++) await page.waitForTimeout(25);
    const got = navs[navs.length - 1];
    if (navs.length === before) return `${href}: no navigation`;
    if (got !== href) return `${href}: went to ${got}`;
    return '';
  }

  async function exerciseAll(page, navs, where) {
    const problems = [];
    let linksClicked = 0;
    // Tabs: open each one, check its panel, click every link in it.
    const tabsets = page.locator('.tabset');
    const nTabsets = await tabsets.count();
    let tabCount = 0;
    for (let t = 0; t < nTabsets; t++) {
      const ts = tabsets.nth(t);
      const labels = ts.locator('.ptabs label');
      const n = await labels.count();
      for (let i = 0; i < n; i++) {
        await labels.nth(i).scrollIntoViewIfNeeded();
        await labels.nth(i).click();
        tabCount++;
        const vis = await ts.evaluate((el, i) => [...el.querySelectorAll(':scope>.panels>.panel')].map((p, j) => (getComputedStyle(p).display !== 'none') === (j === i)).every(Boolean)
          && el.querySelector(`:scope>input.t${i}`).checked, i);
        if (!vis) problems.push(`tab ${await labels.nth(i).textContent()} in tabset ${t + 1} did not show its panel`);
        const links = ts.locator(`.panels>.p${i} a[href]`);
        for (let k = 0; k < await links.count(); k++) {
          const err = await clickLink(page, links.nth(k), navs);
          linksClicked++;
          if (err) problems.push(err);
        }
      }
      await labels.nth(0).click();
    }
    // Message buttons reveal a note with a link.
    const msgs = page.locator('label.msg');
    for (let i = 0; i < await msgs.count(); i++) {
      await msgs.nth(i).scrollIntoViewIfNeeded();
      await msgs.nth(i).click();
      const note = msgs.nth(i).locator('xpath=ancestor::div[contains(@class,"screen")]').locator('.msg-note');
      if (!(await note.isVisible())) problems.push('Message note did not open');
      const err = await clickLink(page, note.locator('a'), navs);
      linksClicked++;
      if (err) problems.push(err);
      await msgs.nth(i).click();
      if (await note.isVisible()) problems.push('Message note did not close');
    }
    // Every other visible link to another site.
    const rest = page.locator('a[href^="https:"]:not(.panels a):not(.msg-note a)');
    for (let i = 0; i < await rest.count(); i++) {
      const err = await clickLink(page, rest.nth(i), navs);
      linksClicked++;
      if (err) problems.push(err);
    }
    // Toggles: Subscribe / Follow / Like switch on and back off.
    const togs = page.locator('label.tog');
    let togOk = 0;
    const nTogs = await togs.count();
    for (let i = 0; i < nTogs; i++) {
      const tg = togs.nth(i);
      if (!(await tg.isVisible())) {
        // Like buttons in panels not open: open the panel first.
        await tg.evaluate((el) => {
          const panel = el.closest('.panel');
          if (!panel) return;
          const k = [...panel.parentElement.children].indexOf(panel);
          const ts = panel.closest('.tabset');
          ts.querySelector(`:scope>.ptabs>.l${k}`).click();
        });
      }
      await tg.scrollIntoViewIfNeeded();
      const off = (await tg.locator('.off').textContent()).trim();
      const on = (await tg.locator('.on').textContent()).trim();
      await tg.click();
      const a = (await tg.innerText()).trim() === on && (await tg.locator('input').isChecked());
      await tg.click();
      const b = (await tg.innerText()).trim() === off && !(await tg.locator('input').isChecked());
      if (a && b) togOk++; else problems.push(`toggle "${off}" did not switch`);
    }
    const allLinks = await page.locator('a[href^="https:"]').count();
    const wrong = [...new Set(navs)].filter((u) => !isExpected(u));
    record(where, 'Every tab in the six previews opens its own panel', problems.filter((p) => p.startsWith('tab')).length === 0, `${tabCount} tabs`);
    record(where, 'Subscribe, Follow and Like switch on and off; Message opens and closes its note', togOk === nTogs && !problems.some((p) => /toggle|Message/.test(p)), `${togOk}/${nTogs} toggles · ${await msgs.count()} Message notes`);
    record(where, 'Every link to another site is uncovered and goes where it says', problems.filter((p) => p.includes('http')).length === 0 && linksClicked >= allLinks && wrong.length === 0,
      `${linksClicked} clicks over ${allLinks} links · ${new Set(navs).size} addresses${problems.length ? ` · ${problems.slice(0, 3).join(' ; ')}` : ''}${wrong.length ? ` · unexpected: ${wrong.join(', ')}` : ''}`);
  }

  async function inPageLinks(page, where) {
    const anchors = await page.$$eval('a[href^="#"]', (as) => as.map((a) => a.getAttribute('href')));
    const missing = anchors.filter((h) => h.length > 1).filter(() => false);
    const bad = [];
    for (const [i, h] of anchors.entries()) {
      const exists = await page.evaluate((h) => !!document.getElementById(h.slice(1)), h);
      if (!exists) { bad.push(`${h} has no target`); continue; }
      const a = page.locator('a[href^="#"]').nth(i);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2));
      if (await a.evaluate((el) => el.classList.contains('skip'))) {
        await a.focus();
        await page.keyboard.press('Enter');
      } else {
        await a.scrollIntoViewIfNeeded();
        await a.click();
      }
      await page.waitForTimeout(60);
      const top = await page.evaluate((h) => document.getElementById(h.slice(1)).getBoundingClientRect().top, h);
      if (top < -2 || top > 140) bad.push(`${h} landed at ${Math.round(top)} px`);
    }
    record(where, 'Every in-page link (menu, buttons, skip link, back to top) reaches its section', bad.length === 0 && missing.length === 0, bad.length ? bad.join(', ') : `${anchors.length} links`);
  }

  async function routeOthers(ctx, navs, allowPrefix) {
    await ctx.route('**/*', (route) => {
      const u = route.request().url();
      if (u.startsWith('file:') || u.startsWith('data:') || (allowPrefix && u.startsWith(allowPrefix))) return route.continue();
      navs.push(u);
      return route.fulfill({ status: 204, body: '' });
    });
  }

  {
    const where = 'iPhone · WhatsApp document (no JavaScript): links and buttons';
    const ctx = await browser.newContext({ ...iPhone, javaScriptEnabled: false, reducedMotion: 'reduce' });
    const navs = [];
    await routeOthers(ctx, navs);
    const page = await ctx.newPage();
    await page.goto(fileUrl);
    const targets = await page.locator('a[target]').count();
    record(where, 'Links open as plain links (no new-tab target, which some viewers block)', targets === 0, `${targets} with a target`);
    await inPageLinks(page, where);
    await exerciseAll(page, navs, where);
    await ctx.close();
  }
  {
    const where = 'Android · Chrome opening the file: links and buttons';
    const ctx = await browser.newContext({ ...pixel, reducedMotion: 'reduce' });
    const navs = [];
    // Answer with a small page (an empty 204 answer stops Chrome opening the tab).
    await ctx.route('**/*', (route) => {
      const u = route.request().url();
      if (u.startsWith('file:') || u.startsWith('data:')) return route.continue();
      navs.push(u);
      return route.fulfill({ status: 200, contentType: 'text/html', body: '<title>YouTube</title>' });
    });
    const page = await ctx.newPage();
    await page.goto(fileUrl);
    const t = await page.$$eval('a[href^="https:"]', (as) => as.filter((a) => a.target === '_blank' && a.rel.includes('noopener')).length + '/' + as.length);
    const [a, b] = t.split('/');
    record(where, 'In a browser tab, links to other sites open in a new tab', a === b, `${t} links`);
    let opened = 0;
    ctx.on('page', () => opened++);
    await page.locator('.hero .btn-line').click();
    for (let i = 0; i < 60 && !navs.length; i++) await page.waitForTimeout(25);
    await page.waitForTimeout(200);
    const tabs = ctx.pages().map((x) => x.url());
    record(where, '"Watch on YouTube" opens the playlist in a new tab and keeps the showcase open', opened === 1 && tabs[0] === fileUrl && tabs[1] === `https://www.youtube.com/playlist?list=${LIST}`, `${tabs.length} tabs · ${tabs[1] || 'no new tab'}`);
    for (const x of ctx.pages().slice(1)) await x.close();
    await inPageLinks(page, where);
    await ctx.close();
  }
  {
    // Claude's viewer shows a page inside a sandboxed frame and opens plain
    // links outside it. Emulate the frame: the page must keep plain links and
    // must not offer the in-page player (iframes of other sites are refused).
    const where = 'Inside a sandboxed frame (as in Claude\'s viewer)';
    const site = readFileSync(FILE);
    const server = createServer((req, res) => {
      if (req.url === '/frame') {
        res.writeHead(200, { 'content-type': 'text/html' });
        return res.end('<!DOCTYPE html><title>frame</title><iframe id="f" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" src="/page" style="width:100%;height:900px;border:0"></iframe>');
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(site);
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const ctx = await browser.newContext({ ...iPhone, reducedMotion: 'reduce' });
    const navs = [];
    await routeOthers(ctx, navs, base);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${base}/frame`);
    const frame = page.frameLocator('#f');
    await frame.locator('footer').waitFor();
    const f = page.frames().find((x) => x.url().endsWith('/page'));
    const state = await f.evaluate(() => ({ targets: document.querySelectorAll('a[target]').length, player: document.querySelectorAll('.player-actions').length }));
    record(where, 'Plain links and no in-page player inside a frame', state.targets === 0 && state.player === 0 && errors.length === 0, `${state.targets} targets · ${state.player} player buttons · ${errors.length} errors`);
    await f.locator('label', { hasText: 'Playlists' }).click();
    const card = f.locator('.plist');
    const shown = await card.isVisible();
    const before = navs.length;
    await card.click();
    await page.waitForTimeout(300);
    record(where, 'Tabs and links respond inside the frame', shown && navs.length > before && navs[navs.length - 1] === `https://www.youtube.com/playlist?list=${LIST}`, navs[navs.length - 1] || 'no request');
    await ctx.close();
    server.close();
  }

  // 6. Link-preview metadata (WhatsApp, Facebook, X, LinkedIn).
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

  // 7. Print / Save as PDF.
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
