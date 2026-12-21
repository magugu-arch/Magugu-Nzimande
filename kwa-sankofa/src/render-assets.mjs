// Renders the link-preview image (site/og-image.jpg, 1200 x 630, kept under
// 300 KB for WhatsApp) and the home-screen icon (src/apple-touch-icon.png,
// 180 x 180) from the campaign artwork, using Playwright's Chromium.
//
//   node render-assets.mjs
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const uri = (f) => `data:image/webp;base64,${readFileSync(join(here, 'images', f)).toString('base64')}`;
const font = 'system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif';

const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#171717;font-family:${font};color:#f7f4ed;overflow:hidden}
.art{display:block;width:1200px;height:400px;object-fit:cover}
.band{height:230px;border-top:5px solid #b99652;padding:30px 56px 0;display:flex;justify-content:space-between;align-items:flex-start;gap:40px}
.eyebrow{font-size:24px;font-weight:800;letter-spacing:.16em;color:#e3c582}
h1{font-size:62px;font-weight:850;line-height:1.05;margin-top:10px;letter-spacing:-.01em}
.sub{font-size:26px;font-weight:650;color:#ddd7cb;margin-top:14px}
.pill{flex:0 0 auto;margin-top:6px;border:3px solid #e3c582;color:#e3c582;border-radius:999px;padding:8px 22px;font-size:24px;font-weight:800}
</style></head><body><img class="art" src="${uri('banner.webp')}" alt="">
<div class="band"><div><p class="eyebrow">KWA SANKOFA · PAUL MNISI</p><h1>Social identity showcase</h1><p class="sub">6 channels · 6 header directions · House of Sankofa</p></div><p class="pill">Concept</p></div></body></html>`;

const iconHtml = `<!doctype html><html><head><meta charset="utf-8"><style>
*{margin:0}body{width:180px;height:180px;background:#171717;display:grid;place-items:center}
.c{width:146px;height:146px;border-radius:50%;border:5px solid #b99652;background:#fff url("${uri('avatar.webp')}") center/112% no-repeat}
</style></head><body><div class="c"></div></body></html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.setContent(og);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
  mkdirSync(join(here, '..', 'site'), { recursive: true });
  const ogPath = join(here, '..', 'site', 'og-image.jpg');
  writeFileSync(ogPath, await page.screenshot({ type: 'jpeg', quality: 86 }));

  const p2 = await browser.newPage({ viewport: { width: 180, height: 180 }, deviceScaleFactor: 1 });
  await p2.setContent(iconHtml);
  await p2.waitForTimeout(100);
  const iconPath = join(here, 'apple-touch-icon.png');
  writeFileSync(iconPath, await p2.screenshot({ type: 'png' }));
  console.log({ og: statSync(ogPath).size, icon: statSync(iconPath).size });
} finally {
  await browser.close();
}
