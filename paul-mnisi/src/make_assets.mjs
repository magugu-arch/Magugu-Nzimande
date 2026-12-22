// Renders the icons and the link-preview image from the identity: the Ripple monogram in
// the cut its size calls for, the supplied wordmark, and the site's own fonts.
// Run after changing the design: node make_assets.mjs   (needs Python 3, Playwright + Chromium)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const font = (f) => 'data:font/woff2;base64,' + fs.readFileSync(path.join(here, 'fonts', f)).toString('base64');
const img = (f, type) => `data:${type};base64,` + fs.readFileSync(path.join(here, 'assets', f)).toString('base64');
const brand = JSON.parse(execFileSync('python3', [path.join(here, 'brand.py')], { encoding: 'utf8' }));

const INK = '#0E0D0B', GOLD = '#C6A15B', IVORY = '#F2EDE3';
const faces = `
@font-face { font-family: "Jost"; src: url(${font('jost-var.woff2')}) format('woff2'); font-weight: 100 900; }
@font-face { font-family: "Cormorant Garamond"; src: url(${font('cormorant-garamond-var.woff2')}) format('woff2'); font-weight: 300 700; }
* { margin: 0; box-sizing: border-box; }
`;

// The monogram centred on Night Ink. cut: favicon (one heavy line) for 32 px, compact (two
// lines) for the touch icons, full (three lines) for 512 px. width is the share of the
// canvas the mark spans; the 192 and 512 icons keep inside the maskable safe zone.
const icon = (size, cut, width) => `<!doctype html><html><head><style>${faces}
html, body { width: ${size}px; height: ${size}px; background: ${INK}; overflow: hidden; }
body { display: grid; place-items: center; color: ${GOLD}; }
.pm-mark { width: ${Math.round(size * width)}px; height: auto; display: block; transform: translateY(${(size * 0.02).toFixed(1)}px); }
</style></head><body>${brand[cut]}</body></html>`;

// The link preview: the primary arrangement on the left (the wordmark drawn large enough to
// read in a chat thumbnail), the beret portrait from the concept set filling the frame, Paul on the right.
const share = `<!doctype html><html><head><style>${faces}
html, body { width: 1200px; height: 630px; background: ${INK}; overflow: hidden; }
/* Set in from the left so Paul's raised elbow stays clear of the badge. */
.photo { position: absolute; inset: 0 0 0 44px; background: #000 url(${img('paul-mnisi-culture-connector.webp', 'image/webp')}) 100% 0% / cover no-repeat; }
.photo::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, ${INK} 0%, rgba(14,13,11,.75) 28%, rgba(14,13,11,0) 42%); }
.copy { position: absolute; left: 0; top: 0; bottom: 0; width: 500px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 30px; text-align: center; }
.pm-mark { width: 250px; height: auto; color: ${GOLD}; }
.pm-wordmark { width: 390px; height: auto; color: ${IVORY}; margin-top: 4px; }
.eyebrow { display: flex; align-items: center; gap: 16px; font: 550 20px/1 "Jost"; letter-spacing: .26em; text-transform: uppercase; color: ${GOLD}; }
.eyebrow::before, .eyebrow::after { content: ""; width: 28px; height: 1.5px; background: ${GOLD}; opacity: .8; }
.tag { display: inline-flex; align-items: center; gap: 12px; padding: 12px 18px; border: 1.5px solid rgba(242,237,227,.36); font: 550 17px/1 "Jost"; letter-spacing: .2em; text-transform: uppercase; color: ${IVORY}; }
.tag i { width: 12px; height: 12px; border-radius: 50%; background: #E5533A; box-shadow: 0 0 12px rgba(229,83,58,.8); }
</style></head><body>
<div class="photo"></div>
<div class="copy">
  ${brand.full}
  ${brand.wordmark}
  <p class="eyebrow">The Culture Connector</p>
  <p class="tag"><i></i>Radio 2000 · weekdays 15:00</p>
</div></body></html>`;

// CHROMIUM names a browser already on the machine, where it is not the one this Playwright expects.
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
async function shot(html, w, h, out, opts = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out, ...opts });
  await page.close();
  process.stdout.write(`wrote ${path.relative(here, out)}\n`);
}
await shot(icon(32, 'favicon', 0.9), 32, 32, path.join(here, 'assets', 'icon-32.png'));
await shot(icon(180, 'compact', 0.72), 180, 180, path.join(here, 'assets', 'apple-touch-icon.png'));
await shot(icon(192, 'compact', 0.62), 192, 192, path.join(here, 'assets', 'icon-192.png'));
await shot(icon(512, 'full', 0.62), 512, 512, path.join(here, 'assets', 'icon-512.png'));
await shot(share, 1200, 630, path.join(here, '..', 'paul-mnisi-share.jpg'), { type: 'jpeg', quality: 86 });
await browser.close();
