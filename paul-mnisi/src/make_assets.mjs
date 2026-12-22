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
const img = (f, type) => `data:${type};base64,` + fs.readFileSync(path.join(here, 'assets', f)).toString('base64');
const brand = JSON.parse(execFileSync('python3', [path.join(here, 'brand.py')], { encoding: 'utf8' }));

const BLACK = '#171512', CREAM = '#F5EBDD';
const faces = `
@font-face { font-family: "Montserrat"; src: url(${font('montserrat-var.woff2')}) format('woff2'); font-weight: 100 900; }
* { margin: 0; box-sizing: border-box; }
`;
const uri = (svg) => 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');

// The monogram's letters centred on black: P in cream, M in orange. width is the share of the canvas
// they span; the 192 and 512 icons keep inside the maskable safe zone.
const icon = (size, width) => `<!doctype html><html><head><style>${faces}
html, body { width: ${size}px; height: ${size}px; background: ${BLACK}; overflow: hidden; }
body { display: grid; place-items: center; }
svg { width: ${Math.round(size * width)}px; height: auto; display: block; color: ${CREAM}; } /* the P takes the text colour */
</style></head><body>${brand['mono-s']}</body></html>`;

// The link preview is the home cover in small: black cloth, the signature, one line of capitals
// and the thread of beads along the foot. The beret portrait from the concept set, in a kente
// shirt, stands on the right.
const share = `<!doctype html><html><head><style>${faces}
html, body { width: 1200px; height: 630px; background: ${BLACK}; overflow: hidden; }
/* Set in from the left so Paul's raised elbow stays clear of the signature. */
.photo { position: absolute; inset: 0 0 0 72px; background: ${BLACK} url(${img('paul-mnisi-culture-connector.webp', 'image/webp')}) 100% 0% / cover no-repeat; }
.photo::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, ${BLACK} 0%, rgba(23,21,18,.8) 28%, rgba(23,21,18,0) 42%); }
.thread { position: absolute; left: 0; right: 0; bottom: 0; height: 9px; background: url(${uri(brand.strip)}) 50% 0 / auto 9px repeat-x; }
.copy { position: absolute; left: 40px; top: 0; bottom: 9px; width: 500px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.copy svg { width: 440px; height: auto; color: ${CREAM}; }
.cap { margin-top: 44px; font: 600 21px/1 "Montserrat"; letter-spacing: .18em; margin-right: -.18em; text-transform: uppercase; color: ${CREAM}; }
</style></head><body>
<div class="photo"></div>
<div class="copy">
  ${brand.signature}
  <p class="cap">The Culture Connector</p>
</div>
<div class="thread"></div></body></html>`;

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
