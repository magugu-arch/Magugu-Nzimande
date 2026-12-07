// Render the concept monogram as app icons, and the 1200x630 link-preview
// image (used by WhatsApp, iMessage and other link previews).
//
// Usage: node make_graphics.js
// Writes pwa/icon-192.png, pwa/icon-512.png, pwa/apple-touch-icon.png
// (180 px) and pwa/og-image.jpg. Needs ../photos/hsa-05.jpg.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const HERE = __dirname;
const MARK = `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><path d="M32 50s-17-10.4-17-22.6A9.4 9.4 0 0 1 32 22a9.4 9.4 0 0 1 17 5.4C49 39.6 32 50 32 50Z" fill="none" stroke="#fff" stroke-width="3.6"/><path d="M14 34h9l4-7 6 14 4-7h13" fill="none" stroke="#F2C14E" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif`;

const icon = (size) => `<html><body style="margin:0;width:${size}px;height:${size}px;background:#0B5B52;display:grid;place-items:center">
  <div style="width:${Math.round(size * 0.66)}px;height:${Math.round(size * 0.66)}px">${MARK.replace('<svg', '<svg width="100%" height="100%"')}</div></body></html>`;

const photo = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(HERE, '..', 'photos', 'hsa-05.jpg')).toString('base64');
const og = `<html><body style="margin:0;width:1200px;height:630px;display:grid;grid-template-columns:560px 640px;font-family:${FONT};background:#0B5B52;color:#fff">
  <div style="padding:56px 48px;display:flex;flex-direction:column;gap:22px">
    <div style="width:88px;height:88px;border-radius:22px;background:#08443D;display:grid;place-items:center"><div style="width:62px;height:62px">${MARK.replace('<svg', '<svg width="100%" height="100%"')}</div></div>
    <div style="font-size:64px;font-weight:800;letter-spacing:-1.6px;line-height:1">Health SA One</div>
    <div style="font-size:30px;font-weight:700;line-height:1.25;color:#F2C14E">Your care. Your records.<br>Your health.</div>
    <div style="margin-top:auto;font-size:21px;font-weight:600;line-height:1.4;color:#DCEFEA">Concept prototype with sample data.<br>Not an official Department of Health service.</div>
  </div>
  <div style="position:relative;background:url(${photo}) 30% 40%/cover">
    <span style="position:absolute;right:18px;top:18px;background:rgba(10,24,22,.7);font-size:17px;font-weight:700;padding:6px 12px;border-radius:999px">AI-generated concept image</span>
  </div></body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(icon(size));
    await page.screenshot({ path: path.join(HERE, 'pwa', name) });
  }
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.setContent(og);
  await page.screenshot({ path: path.join(HERE, 'pwa', 'og-image.jpg'), type: 'jpeg', quality: 86 });
  await browser.close();
  console.log('wrote pwa/icon-192.png, icon-512.png, apple-touch-icon.png, og-image.jpg');
})();
