// Fill the app's script-rendered lists with their first render, written back
// into the HTML, so every screen reads fully when JavaScript is off (iPhone
// Files and WhatsApp document previews). With JavaScript on, the app renders
// these containers again at startup.
//
// Usage: node prerender.js <Health_SA_One_Concept_App.html>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const file = path.resolve(process.argv[2]);
const CONTAINERS = {
  home: ['homeNext'],
  appointments: ['apptList'],
  medicines: ['medList'],
  messages: ['inbox'],
  family: ['famList'],
  help: ['caseList'],
};

(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('file://' + file);
  await page.waitForTimeout(300);
  const out = {};
  for (const [route, ids] of Object.entries(CONTAINERS)) {
    await page.evaluate((r) => { location.hash = r; }, route);
    await page.waitForTimeout(200);
    for (const id of ids) out[id] = await page.$eval('#' + id, (el) => el.innerHTML);
  }
  await browser.close();
  if (errors.length) { console.error('page errors:', errors); process.exit(1); }

  let html = fs.readFileSync(file, 'utf8');
  for (const [id, inner] of Object.entries(out)) {
    const open = new RegExp(`<(\\w+)[^>]*\\bid="${id}"[^>]*>`).exec(html);
    if (!open) { console.error('container not found:', id); process.exit(1); }
    // find the container's own closing tag: count nested tags of the same name,
    // so static fallback content with nested <div>s is replaced whole
    const tag = open[1], start = open.index + open[0].length;
    const scan = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
    scan.lastIndex = start;
    let depth = 1, m, end = -1;
    while ((m = scan.exec(html))) {
      depth += m[1] ? -1 : 1;
      if (depth === 0) { end = m.index; break; }
    }
    if (end < 0) { console.error('container not closed:', id); process.exit(1); }
    html = html.slice(0, start) + inner + html.slice(end);
  }
  fs.writeFileSync(file, html);
  console.log(`prerendered ${Object.keys(out).length} containers into ${file}`);
})();
