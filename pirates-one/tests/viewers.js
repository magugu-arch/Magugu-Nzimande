// The places a supporter may open the file with scripts switched off, for the tests.
//
//   engine  : 'chromium' (Playwright), or 'webkit': WebKitGTK, the same engine family as Safari and the web
//             views inside iPhone apps. It is not an iPhone: no touch, no iPhone fonts, Linux drawing.
//             Needs: apt-get install webkit2gtk-driver python3-gi gir1.2-webkit2-4.1 xvfb
//   whatsapp: false = JavaScript simply off (Files, Mail); true = as WhatsApp's viewer on an iPhone opens a
//             file. Worked out from a screenshot of that viewer: it puts a line of its own above the page.
//             So the doctype no longer comes first and the page is read in quirks mode (class names that
//             differ only by capitals become one name), and scripts and the page's own fonts are refused.
//             'below' = the same refusals, but with the doctype still first: what quirks mode alone changes.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const LINE = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">\n`;
const made = [];
process.on('exit', () => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
// Stopped by hand or by a time limit: still take the windows and the temporary files away
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => process.exit(1));
function asWhatsApp(file, how) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p1-wa-')); made.push(dir);
  const out = path.join(dir, path.basename(file));
  const html = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(out, how === 'below' ? html.replace(/<head>/i, (m) => m + LINE) : LINE + html);
  return out;
}

let nextPort = 4600 + (process.pid % 300) * 10;
async function openWebKit({ width, height, scripts }) {
  const port = nextPort++; const display = ':' + (1000 + port);
  const x = spawn('Xvfb', [display, '-screen', '0', `${width}x${height}x24`, '-nolisten', 'tcp'], { stdio: 'ignore' });
  const env = { ...process.env, DISPLAY: display, GDK_BACKEND: 'x11', LIBGL_ALWAYS_SOFTWARE: '1', NO_AT_BRIDGE: '1', VIEW_W: String(width), VIEW_H: String(height), VIEW_SCRIPTS: scripts ? '1' : '0' };
  if (process.getuid && process.getuid() === 0) env.WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS = '1';     // (its sandbox will not start as root)
  await sleep(500);
  const d = spawn('WebKitWebDriver', ['--port=' + port], { env, stdio: 'ignore' });
  const stop = () => { d.kill(); x.kill(); };
  process.on('exit', stop);
  const req = async (method, p, body) => {
    const r = await fetch(`http://127.0.0.1:${port}${p}`, { method, body: body === undefined ? undefined : JSON.stringify(body) });
    const j = await r.json(); if (j.value && j.value.error) throw new Error(`${j.value.error}: ${j.value.message}`); return j.value;
  };
  let s = null;
  for (let n = 0; !s; n++) {
    try { s = await req('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: path.join(__dirname, 'webkit_view.py'), args: ['--automation'] } } } }); } catch (e) { if (n > 20) { stop(); throw e; } await sleep(200); }
  }
  const S = '/session/' + s.sessionId;
  await req('POST', S + '/timeouts', { script: 280000, pageLoad: 60000 });
  return {
    goto: (u) => req('POST', S + '/url', { url: u }),
    evaluate: (fn, arg) => req('POST', S + '/execute/sync', { script: `return (${fn}).apply(null, arguments)`, args: [arg === undefined ? null : arg] }),
    tap: (px, py) => req('POST', S + '/actions', { actions: [{ type: 'pointer', id: 'finger', parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', duration: 0, x: Math.round(px), y: Math.round(py), origin: 'viewport' }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }] }),
    url: () => req('GET', S + '/url'),
    shot: async (f) => fs.writeFileSync(f, Buffer.from(await req('GET', S + '/screenshot'), 'base64')),
    close: async () => { try { await Promise.race([req('DELETE', S), sleep(1500)]); } catch (_) { /* gone already */ } stop(); },
  };
}

let shared = null;
/** Open the file with scripts off. Returns { evaluate, tap, url, shot, close }. */
async function openFile(file, { engine = 'chromium', whatsapp = false, device = 'iPhone 13', width = 0, height = 0, scale = 1, still = false } = {}) {
  const f = whatsapp ? asWhatsApp(file, whatsapp) : path.resolve(file);
  if (engine === 'webkit') {
    const w = await openWebKit({ width: width || 390, height: height || 664, scripts: !!whatsapp });      // (WhatsApp's line is what refuses the scripts)
    await w.goto('file://' + f); return w;
  }
  const { chromium, devices } = require('playwright');
  shared = shared || await chromium.launch();
  const ctx = await shared.newContext({ ...devices[device], deviceScaleFactor: scale, javaScriptEnabled: !!whatsapp, reducedMotion: still ? 'reduce' : 'no-preference', ...(width ? { viewport: { width, height } } : {}) });
  const p = await ctx.newPage();
  await p.goto('file://' + f);
  return { evaluate: (fn, arg) => p.evaluate(fn, arg), tap: (px, py) => p.touchscreen.tap(px, py), url: async () => p.url(), shot: (o) => p.screenshot({ path: o }), close: () => ctx.close() };
}
const closeAll = async () => { if (shared) await shared.close(); shared = null; };
module.exports = { openFile, closeAll, asWhatsApp, sleep };
