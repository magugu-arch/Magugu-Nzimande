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
@font-face { font-family: Fraunces; src: url(${font('fraunces-var.woff2')}) format('woff2'); font-weight: 100 900; }
@font-face { font-family: "Courier Prime"; src: url(${font('courier-prime-700.woff2')}) format('woff2'); font-weight: 700; }
@font-face { font-family: "Schibsted Grotesk"; src: url(${font('schibsted-grotesk-var.woff2')}) format('woff2'); font-weight: 400 900; }
* { margin: 0; box-sizing: border-box; }
`;

// The monogram: a solid P and an outlined M, as the name is set on the site, on warm black
// with the clay on-air bar. Small sizes drop the outline, which would not survive at 32px.
const monogram = (size, { small = false, safe = 1 } = {}) => `<!doctype html><html><head><style>${faces}
html, body { width: ${size}px; height: ${size}px; background: #0E0C0A; overflow: hidden; }
.box { position: absolute; inset: 0; display: grid; place-items: center; }
.mark { position: relative; width: ${size * safe}px; height: ${size * safe}px; display: grid; place-items: center; }
.pm { font: 600 ${size * safe * (small ? 0.56 : 0.5)}px/1 Fraunces; letter-spacing: -.04em; color: #F6EFE4; display: flex; align-items: baseline; transform: translateY(-${size * safe * 0.04}px); }
.pm .m { ${small ? '' : `color: transparent; -webkit-text-stroke: ${Math.max(1.5, size * 0.012)}px #F6EFE4; font-weight: 520;`} margin-left: ${small ? '-.02em' : '.01em'}; }
.bar { position: absolute; left: 50%; bottom: ${size * safe * (small ? 0.12 : 0.17)}px; width: ${size * safe * (small ? 0.5 : 0.34)}px; height: ${Math.max(2, size * safe * 0.035)}px; transform: translateX(-50%); background: #B4462E; }
</style></head><body><div class="box"><div class="mark"><div class="pm"><span>P</span><span class="m">M</span></div><span class="bar"></span></div></div></body></html>`;

const share = `<!doctype html><html><head><style>${faces}
html, body { width: 1200px; height: 630px; background: #0E0C0A; overflow: hidden; }
.photo { position: absolute; right: 0; top: 0; height: 630px; width: 760px; background: #000 url(${img('paul-mnisi-beret-portrait.webp', 'image/webp')}) 40% 40% / cover no-repeat; }
.photo::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, #0E0C0A 0%, rgba(14,12,10,.85) 16%, rgba(14,12,10,0) 46%), linear-gradient(0deg, #0E0C0A 0%, rgba(14,12,10,0) 30%); }
.copy { position: absolute; left: 72px; top: 0; bottom: 0; display: flex; flex-direction: column; justify-content: center; gap: 22px; }
.eyebrow { display: flex; align-items: center; gap: 18px; font: 700 22px/1 "Courier Prime"; letter-spacing: .16em; text-transform: uppercase; color: #E0BC82; }
.eyebrow::before { content: ""; width: 72px; height: 3px; background: #E0BC82; }
.name { font: 600 178px/.8 Fraunces; letter-spacing: -.035em; text-transform: uppercase; color: #F6EFE4; }
.name span { display: block; }
.name .o { color: transparent; -webkit-text-stroke: 2.5px #F6EFE4; font-weight: 520; padding-left: .14em; margin-top: -.04em; }
.line { font: 600 27px/1.35 "Schibsted Grotesk"; color: #EEE6D9; max-width: 560px; }
.tag { display: inline-flex; align-items: center; gap: 12px; align-self: flex-start; padding: 12px 16px; border: 2px solid rgba(246,239,228,.4); font: 700 18px/1 "Courier Prime"; letter-spacing: .12em; text-transform: uppercase; color: #F6EFE4; }
.tag i { width: 12px; height: 12px; border-radius: 50%; background: #E5533A; box-shadow: 0 0 12px rgba(229,83,58,.8); }
</style></head><body>
<div class="photo"></div>
<div class="copy">
  <p class="eyebrow">The Culture Connector</p>
  <h1 class="name"><span>Paul</span><span class="o">Mnisi</span></h1>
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
