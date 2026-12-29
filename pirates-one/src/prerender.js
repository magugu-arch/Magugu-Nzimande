// Write each view's first render back into the HTML, so the page reads fully
// with JavaScript off (iPhone Files, WhatsApp document previews). With
// JavaScript on, the app re-renders every view at start-up.
//
// Usage: node prerender.js <Pirates_One.html | index.html>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const file = path.resolve(process.argv[2]);
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('file://' + file);
  await page.waitForTimeout(500);
  await page.evaluate(() => { location.hash = 'notifications'; });
  await page.waitForTimeout(200);
  const views = await page.$$eval('main > section.view', (els) => els.map((el) => [el.id, el.innerHTML]));
  await browser.close();
  if (errors.length) { console.error('page errors:', errors); process.exit(1); }

  let html = fs.readFileSync(file, 'utf8');
  for (const [id, inner] of views) {
    const re = new RegExp(`(<section class="view" id="${id}"[^>]*>)(</section>)`);
    if (!re.test(html)) { console.error('empty container not found:', id); process.exit(1); }
    // Strip live-only bits: countdown digits and inline transforms are meaningless in a static read.
    // With JavaScript off there is no router, so give every in-page link somewhere to land: an anchor named
    // after the screen at its top (#moments), section links (#moments/birthday) pointed at the section's id,
    // and links that carry a choice (#match?team=women) pointed at their screen.
    // The app re-renders each screen at start-up, so none of this reaches the running app.
    const view = id.replace(/^v-/, '');
    const clean = `<span class="nojs-anchor" id="${view}"></span>` + inner.replace(/ style="transform:[^"]*"/g, '')
      .replace(/href="#[a-z]+\/([a-z0-9-]+)"/g, 'href="#vs-$1"').replace(/href="#([a-z]+)\?[^"]*"/g, 'href="#$1"');
    html = html.replace(re, (m, open, close) => open + clean + close);
  }
  fs.writeFileSync(file, html);
  console.log(`prerendered ${views.length} views into ${path.basename(file)}`);
})();
