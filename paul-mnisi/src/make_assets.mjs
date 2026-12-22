// Renders the icons and the link-preview image from the C.I.: the letters of the PM monogram on
// black, the signature, the site's own fonts.
// Run after changing the design: node make_assets.mjs   (needs Python 3, Playwright + Chromium)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const font = (f) => 'data:font/woff2;base64,' + fs.readFileSync(path.join(here, 'fonts', f)).toString('base64');
const img = (f) => 'data:image/webp;base64,' + fs.readFileSync(path.join(here, f)).toString('base64');
const brand = JSON.parse(execFileSync('python3', [path.join(here, 'brand.py')], { encoding: 'utf8' }));

const BLACK = '#171512', CREAM = '#F5EBDD', OCHRE = '#F1B23E';
const faces = `
@font-face { font-family: "Playfair"; font-style: italic; src: url(${font('playfair-var-italic.woff2')}) format('woff2'); font-weight: 600; }
* { margin: 0; box-sizing: border-box; }
`;

// The monogram's letters centred on black: P in cream, M in orange. width is the share of the canvas
// they span; the 192 and 512 icons keep inside the maskable safe zone.
const icon = (size, width) => `<!doctype html><html><head><style>${faces}
html, body { width: ${size}px; height: ${size}px; background: ${BLACK}; overflow: hidden; }
body { display: grid; place-items: center; }
svg { width: ${Math.round(size * width)}px; height: auto; display: block; color: ${CREAM}; } /* the P takes the text colour */
</style></head><body>${brand['mono-s']}</body></html>`;

// The link preview is the home cover in small: the beads down the left, the light on the wall, the
// signature and one line in ochre. The beret portrait from the concept set, in a kente shirt, stands
// on the right, set in so that the raised elbow stays clear of the signature.
const share = `<!doctype html><html><head><style>${faces}
html, body { width: 1200px; height: 630px; background: ${BLACK}; overflow: hidden; }
.photo { position: absolute; inset: 0 0 0 96px; background: ${BLACK} url(${img('assets/paul-mnisi-culture-connector.webp')}) 100% 0% / cover no-repeat; }
.photo::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, ${BLACK} 0%, rgba(23,21,18,.8) 28%, rgba(23,21,18,0) 42%); }
.light { position: absolute; inset: 0; background:
  radial-gradient(48% 82% at 0% 100%, rgb(178 40 38 / .72) 0, rgb(178 40 38 / .42) 36%, rgb(178 40 38 / 0) 100%),
  radial-gradient(40% 62% at 18% 0%, rgb(231 91 34 / .38) 0, rgb(231 91 34 / 0) 100%); }
.beads { position: absolute; left: 0; top: 0; bottom: 0; width: 84px; background: url(${img('scenes/beads-wide.webp')}) 0 0 / 100% auto repeat-y; filter: drop-shadow(4px 2px 8px rgba(0,0,0,.5)); }
.copy { position: absolute; left: 136px; top: 0; bottom: 0; width: 460px; display: flex; flex-direction: column; justify-content: center; }
.copy svg { width: 440px; height: auto; color: ${CREAM}; }
.cap { margin-top: 34px; font: italic 600 40px/1 "Playfair"; letter-spacing: -.012em; color: ${OCHRE}; }
</style></head><body>
<div class="photo"></div><div class="light"></div><div class="beads"></div>
<div class="copy">
  ${brand.signature}
  <p class="cap">The Culture Connector</p>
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
await shot(icon(32, 0.84), 32, 32, path.join(here, 'assets', 'icon-32.png'));
await shot(icon(180, 0.62), 180, 180, path.join(here, 'assets', 'apple-touch-icon.png'));
await shot(icon(192, 0.56), 192, 192, path.join(here, 'assets', 'icon-192.png'));
await shot(icon(512, 0.56), 512, 512, path.join(here, 'assets', 'icon-512.png'));
await shot(share, 1200, 630, path.join(here, '..', 'paul-mnisi-share.jpg'), { type: 'jpeg', quality: 86 });
await browser.close();
