// Renders the PM monogram icons and the link-preview image with the site's own fonts.
// Run once after changing the design: node make_assets.mjs   (needs Playwright + Chromium)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const font = (f) => 'data:font/woff2;base64,' + fs.readFileSync(path.join(here, 'fonts', f)).toString('base64');
const img = (f, type) => `data:${type};base64,` + fs.readFileSync(path.join(here, 'assets', f)).toString('base64');

const faces = `
@font-face { font-family: "Bodoni Moda"; src: url(${font('bodoni-moda-var.woff2')}) format('woff2'); font-weight: 400 900; }
@font-face { font-family: "Bodoni Moda"; src: url(${font('bodoni-moda-var-italic.woff2')}) format('woff2'); font-weight: 400 900; font-style: italic; }
@font-face { font-family: "Instrument Sans"; src: url(${font('instrument-sans-var.woff2')}) format('woff2'); font-weight: 400 700; font-stretch: 75% 100%; }
* { margin: 0; box-sizing: border-box; }
`;

// The monogram, set as the name is on the site: a roman Bodoni P and an italic champagne M,
// on warm black with a fine clay bar. Set at Bodoni's smallest optical size, whose hairlines
// are sturdy enough for an icon; 32px sets both upright and heavier.
const monogram = (size, { small = false, safe = 1 } = {}) => `<!doctype html><html><head><style>${faces}
html, body { width: ${size}px; height: ${size}px; background: #0C0A08; overflow: hidden; }
.box { position: absolute; inset: 0; display: grid; place-items: center; }
.mark { position: relative; width: ${size * safe}px; height: ${size * safe}px; display: grid; place-items: center; }
.pm { font: ${small ? 700 : 500} ${size * safe * (small ? 0.6 : 0.52)}px/1 "Bodoni Moda"; letter-spacing: -.02em; font-optical-sizing: none; font-variation-settings: "opsz" 10; color: #F7F1E7; display: flex; align-items: baseline; transform: translateY(-${size * safe * 0.04}px); }
.pm .m { ${small ? 'margin-left: -.02em;' : 'font-style: italic; font-weight: 600; color: #DABC8A; margin-left: -.03em;'} }
.bar { position: absolute; left: 50%; bottom: ${size * safe * (small ? 0.1 : 0.16)}px; width: ${size * safe * (small ? 0.5 : 0.3)}px; height: ${Math.max(2, size * safe * (small ? 0.04 : 0.02))}px; transform: translateX(-50%); background: #AC442A; }
</style></head><body><div class="box"><div class="mark"><div class="pm"><span>P</span><span class="m">M</span></div><span class="bar"></span></div></div></body></html>`;

const share = `<!doctype html><html><head><style>${faces}
html, body { width: 1200px; height: 630px; background: #0C0A08; overflow: hidden; }
.photo { position: absolute; right: 0; top: 0; height: 630px; width: 760px; background: #000 url(${img('paul-mnisi-beret-portrait.webp', 'image/webp')}) 40% 40% / cover no-repeat; }
.photo::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, #0C0A08 0%, rgba(12,10,8,.85) 16%, rgba(12,10,8,0) 46%), linear-gradient(0deg, #0C0A08 0%, rgba(12,10,8,0) 30%); }
.copy { position: absolute; left: 72px; top: 0; bottom: 0; display: flex; flex-direction: column; justify-content: center; gap: 22px; }
.eyebrow { display: flex; align-items: center; gap: 20px; font: 600 19px/1 "Instrument Sans"; letter-spacing: .26em; text-transform: uppercase; color: #DABC8A; }
.eyebrow::before { content: ""; width: 64px; height: 1.5px; background: #DABC8A; }
.name { font: 500 168px/.86 "Bodoni Moda"; letter-spacing: -.012em; color: #F7F1E7; }
.name span { display: block; }
.name .u { text-transform: uppercase; }
.name .o { font-style: italic; color: #DABC8A; letter-spacing: -.024em; padding-left: .2em; margin-top: -.02em; }
.line { font: 500 27px/1.4 "Instrument Sans"; color: #ECE4D7; max-width: 540px; }
.tag { display: inline-flex; align-items: center; gap: 12px; align-self: flex-start; padding: 12px 18px; border: 1.5px solid rgba(247,241,231,.36); font: 600 17px/1 "Instrument Sans"; letter-spacing: .2em; text-transform: uppercase; color: #F7F1E7; }
.tag i { width: 12px; height: 12px; border-radius: 50%; background: #E5533A; box-shadow: 0 0 12px rgba(229,83,58,.8); }
</style></head><body>
<div class="photo"></div>
<div class="copy">
  <p class="eyebrow">The Culture Connector</p>
  <h1 class="name"><span class="u">Paul</span><span class="o">Mnisi</span></h1>
  <p class="line">On air since 1995. The stories that shaped South African culture, and the people making what comes next.</p>
  <p class="tag"><i></i>Radio 2000 · weekdays 15:00</p>
</div></body></html>`;

const browser = await chromium.launch();
async function shot(html, w, h, out, opts = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out, ...opts });
  await page.close();
  console.log('wrote', path.relative(here, out));
}
await shot(monogram(32, { small: true }), 32, 32, path.join(here, 'assets', 'icon-32.png'));
await shot(monogram(180), 180, 180, path.join(here, 'assets', 'apple-touch-icon.png'));
await shot(monogram(192, { safe: 0.8 }), 192, 192, path.join(here, 'assets', 'icon-192.png'));
await shot(monogram(512, { safe: 0.8 }), 512, 512, path.join(here, 'assets', 'icon-512.png'));
await shot(share, 1200, 630, path.join(here, '..', 'paul-mnisi-share.jpg'), { type: 'jpeg', quality: 86 });
await browser.close();
