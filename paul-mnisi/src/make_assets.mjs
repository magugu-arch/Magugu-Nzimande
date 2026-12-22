// Renders the icons and the link-preview image from the C.I.: the PM monogram on cream, as it
// stands on the board, in the cut its size calls for; the signature; the site's own fonts.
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

const BLACK = '#171512', CREAM = '#F5EBDD', ORANGE = '#E75B22', YELLOW = '#E9A832';
const faces = `
@font-face { font-family: "Montserrat"; src: url(${font('montserrat-var.woff2')}) format('woff2'); font-weight: 100 900; }
* { margin: 0; box-sizing: border-box; }
`;
const uri = (svg) => 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');

// The monogram centred on cream. cut: mono-s (the letters alone) for 32 px, mono-m (flat colour,
// with the dots and the bar) for the touch icons, mono (beads) for 512 px. width is the share of
// the canvas the mark spans; the 192 and 512 icons keep inside the maskable safe zone.
const icon = (size, cut, width) => `<!doctype html><html><head><style>${faces}
html, body { width: ${size}px; height: ${size}px; background: ${CREAM}; overflow: hidden; }
body { display: grid; place-items: center; color: ${BLACK}; }
svg { width: ${Math.round(size * width)}px; height: auto; display: block; color: ${BLACK} !important; } /* the P takes the text colour */
</style></head><body>${brand[cut]}</body></html>`;

// The link preview is the Live Performance banner of the C.I. board: the upright border on the
// left, the signature with its capitals and dots, the kente strip along the foot. The beret
// portrait from the concept set, in a kente shirt, stands on the right.
const share = `<!doctype html><html><head><style>${faces}
html, body { width: 1200px; height: 630px; background: ${BLACK}; overflow: hidden; }
/* Set in from the left so Paul's raised elbow stays clear of the signature. */
.photo { position: absolute; inset: 0 0 0 72px; background: ${BLACK} url(${img('paul-mnisi-culture-connector.webp', 'image/webp')}) 100% 0% / cover no-repeat; }
.photo::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, ${BLACK} 0%, rgba(23,21,18,.8) 28%, rgba(23,21,18,0) 42%); }
.edge { position: absolute; left: 0; top: 0; bottom: 0; width: 66px; background: ${BLACK} url(${uri(brand.border)}) 0 0 / 66px auto repeat-y; }
.foot { position: absolute; left: 0; right: 0; bottom: 0; height: 30px; background: url(${uri(brand.strip)}) 0 0 / auto 30px repeat-x; }
.copy { position: absolute; left: 66px; top: 0; bottom: 30px; width: 470px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.copy svg { width: 410px; height: auto; color: ${CREAM}; }
.cap { margin-top: 34px; font: 700 22px/1 "Montserrat"; letter-spacing: .16em; margin-right: -.16em; text-transform: uppercase; color: ${CREAM}; }
.dots { width: 268px; height: 9px; margin-top: 22px; background: radial-gradient(circle at 4.5px 4.5px, ${ORANGE} 0 3.9px, transparent 4.5px) 0 0 / 23.5px 9px repeat-x; }
.tag { margin-top: 26px; font: 600 19px/1 "Montserrat"; letter-spacing: .06em; text-transform: uppercase; color: ${YELLOW}; }
</style></head><body>
<div class="photo"></div>
<div class="edge"></div>
<div class="copy">
  ${brand.signature}
  <p class="cap">The Culture Connector</p>
  <div class="dots"></div>
  <p class="tag">Radio 2000 · weekdays 15:00</p>
</div>
<div class="foot"></div></body></html>`;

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
await shot(icon(32, 'mono-s', 0.94), 32, 32, path.join(here, 'assets', 'icon-32.png'));
await shot(icon(180, 'mono-m', 0.74), 180, 180, path.join(here, 'assets', 'apple-touch-icon.png'));
await shot(icon(192, 'mono-m', 0.62), 192, 192, path.join(here, 'assets', 'icon-192.png'));
await shot(icon(512, 'mono', 0.62), 512, 512, path.join(here, 'assets', 'icon-512.png'));
await shot(share, 1200, 630, path.join(here, '..', 'paul-mnisi-share.jpg'), { type: 'jpeg', quality: 86 });
await browser.close();
