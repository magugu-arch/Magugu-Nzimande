// Tap everything: every link and button on every screen, and inside every sheet a screen opens, is
// clicked the way a finger would click it, and has to answer (the page changes, moves, or goes somewhere).
//
//   node tests/clickables.js <Pirates_One.html>            the file, opened in a phone-sized browser
//   node tests/clickables.js <Pirates_One.html> --frame    the same page inside a sandboxed frame under a
//                                                          strict content policy (how a hosted viewer shows it:
//                                                          no storage, no pop-ups from script, nothing remote)
//   node tests/clickables.js <Pirates_One.html> --static   JavaScript off (iPhone Files and WhatsApp previews):
//                                                          every in-page link must have somewhere to land
//   add --desktop for a computer-sized window, --only home,profile for some screens, --verbose to list
//   every tap and how it answered, --json <out.json> to save the result
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const file = path.resolve(args[0]);
const FRAME = args.includes('--frame'), STATIC = args.includes('--static'), DESKTOP = args.includes('--desktop');
const jsonOut = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
const ALL = ['home', 'moments', 'match', 'live', 'matchday', 'planner', 'venue', 'passport', 'more', 'fanzone', 'community', 'media', 'shop', 'partners', 'impact', 'help', 'profile', 'notifications', 'console', 'assets', 'about'];
const VIEWS = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : ALL; // --only profile,console: just those screens
const SEL = 'a[href], button, [data-act], [role="button"], [role="tab"], summary, input[type="checkbox"], input[type="radio"], select';
const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; form-action 'none'";

(async () => {
  const out = { mode: (STATIC ? 'static' : FRAME ? 'frame' : 'file') + (DESKTOP ? ', computer-sized window' : ', phone-sized'), tapped: 0, answered: 0, linksOut: 0, disabled: 0, native: 0, here: 0, how: {}, restarts: [], silent: [], blocked: [], errors: [], policy: [], dialogs: 0 };
  let server = null, url = 'file://' + file;
  if (FRAME) {
    const html = fs.readFileSync(file);
    server = http.createServer((req, res) => {
      if (req.url.startsWith('/app')) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP }); res.end(html); }
      else { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end('<!DOCTYPE html><meta name="viewport" content="width=device-width, initial-scale=1"><title>host</title><style>html,body{margin:0;height:100%}iframe{border:0;width:100%;height:100%;display:block}</style><iframe id="f" sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox" src="/app"></iframe>'); }
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    url = `http://127.0.0.1:${server.address().port}/`;
  }
  const browser = await chromium.launch();
  const ctx = await browser.newContext(DESKTOP ? { viewport: { width: 1280, height: 800 }, javaScriptEnabled: !STATIC }
    : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, javaScriptEnabled: !STATIC });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => out.errors.push(String(e).slice(0, 200)));
  page.on('console', (m) => { const t = m.text(); if (/Refused to|Content Security Policy|violates/i.test(t)) out.policy.push(t.slice(0, 200)); else if (m.type() === 'error') out.errors.push(t.slice(0, 200)); });
  page.on('dialog', (d) => { out.dialogs++; d.dismiss().catch(() => {}); });
  await page.goto(url);
  await page.waitForTimeout(FRAME ? 3200 : 2600);
  const f = FRAME ? page.frames().find((x) => x.url().endsWith('/app')) : page.mainFrame();

  if (STATIC) {
    const r = await f.evaluate(() => {
      const vis = (e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
      const links = [...document.querySelectorAll('a[href]')].filter(vis);
      const inPage = links.filter((a) => a.getAttribute('href').startsWith('#'));
      const lost = inPage.filter((a) => !document.getElementById(a.getAttribute('href').slice(1))).map((a) => a.getAttribute('href') + ' · ' + a.innerText.trim().slice(0, 40));
      const outLinks = links.filter((a) => /^(https?:|tel:|mailto:)/.test(a.getAttribute('href')));
      const y0 = scrollY; const probe = inPage.find((a) => a.getAttribute('href') === '#moments'); if (probe) probe.click();
      return { links: links.length, inPage: inPage.length, lost, out: outLinks.length, outBad: outLinks.filter((a) => a.getAttribute('href').startsWith('http') && a.target !== '_blank').length,
        buttons: [...document.querySelectorAll('button')].filter(vis).length, jumped: scrollY !== y0 || !probe, note: !!document.querySelector('.nojs-note') && /Buttons don’t respond/.test(document.querySelector('.nojs-note').innerText) };
    });
    Object.assign(out, r);
    console.log(`static preview: ${r.inPage} in-page links, ${r.lost.length} with nowhere to land; ${r.out} links to other sites or phone numbers; ${r.buttons} buttons, which need JavaScript (the note at the top says so: ${r.note})`);
    r.lost.slice(0, 20).forEach((x) => console.log('  NOWHERE TO LAND  ' + x));
    out.ok = r.lost.length === 0 && r.jumped && r.outBad === 0 && r.note && out.errors.length === 0;
  } else {
    // What counts as an answer: the page changes, a sheet opens or closes, the address changes, a tick box
    // or switch changes, an in-page link moves the page, or the browser asks for a required field.
    // Things that move on their own (the countdown, the live replay, a toast fading, the sheet sliding)
    // are learnt while nothing is being tapped, and never count.
    const watch = () => f.evaluate(() => {
      const sig = window.__sig = { mut: 0, learn: false, noisy: new Set() };
      new MutationObserver((list) => {
        for (const m of list) {
          const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
          if (!t) continue;
          if (m.type === 'attributes' && m.attributeName === 'data-cx') continue; // this audit's own tags
          if (m.type === 'attributes' && (t.id === 'sheet' || t.id === 'sheetRoot' || t.id === 'sheetScrim')) continue; // the sheet sliding
          if (t.id === 'toast' && m.type === 'attributes' && !t.classList.contains('show')) continue; // a toast fading out
          if (sig.learn) { if (t.id !== 'toast' && !t.closest('#sheetRoot')) sig.noisy.add(t); continue; }
          let n = t, own = false; while (n) { if (sig.noisy.has(n)) { own = true; break; } n = n.parentElement; }
          if (!own) sig.mut++;
        }
      }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    });
    const learn = async (ms) => {
      await f.evaluate(() => { window.__sig.learn = true; }); await page.waitForTimeout(ms);
      return f.evaluate(() => { window.__sig.learn = false; return [...window.__sig.noisy].filter((e) => e.isConnected).map((e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && e.className.baseVal === undefined ? '.' + String(e.className).trim().split(/\s+/).slice(0, 2).join('.') : '')); });
    };
    await watch();
    out.movesOnItsOwn = await learn(5200);
    // `sheet` is true only for a sheet that is open and not on its way out (it is looked at twice, a moment apart).
    // `ctl` is the tapped control's own setting; `asks` says the browser is holding a form back for a required field.
    const state = (cx = -1) => f.evaluate(async (cx) => {
      if (!window.__sig) return null;
      const sh = document.querySelector('#sheet'), up = () => document.querySelector('#sheetRoot').classList.contains('open') && !sh.hidden;
      let sheet = up();
      if (sheet) { const t0 = sh.getBoundingClientRect().top; await new Promise((r) => setTimeout(r, 110)); sheet = up() && sh.getBoundingClientRect().top <= t0 + 1 && sh.getBoundingClientRect().top < innerHeight - 24; }
      const el = document.querySelector(`[data-cx="${cx}"]`);
      const form = el && el.tagName === 'BUTTON' && el.type === 'submit' ? el.form : null;
      const bad = form && form.querySelector(':invalid');
      return ({ mut: window.__sig.mut, hash: location.hash, y: Math.round(scrollY), sheet, sy: Math.round((document.querySelector('#sheetBody') || { scrollTop: 0 }).scrollTop),
        ctl: el ? `${el.checked}|${el.value}|${el.open}` : '', asks: !!bad && document.activeElement === bad, held: !!bad });
    }, cx);
    // Tag what can be tapped inside `scope` and return what each one is
    const list = (scope) => f.evaluate(([scope, SEL]) => {
      document.querySelectorAll('[data-cx]').forEach((e) => e.removeAttribute('data-cx'));
      const root = document.querySelector(scope); if (!root) return [];
      const vis = (e) => { const b = e.getBoundingClientRect(); const s = getComputedStyle(e); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.pointerEvents !== 'none'; };
      return [...root.querySelectorAll(SEL)].filter(vis).map((e, i) => {
        e.setAttribute('data-cx', i);
        const href = e.getAttribute('href') || '';
        return { i, tag: e.tagName.toLowerCase(), act: e.getAttribute('data-act') || '', href, type: e.getAttribute('type') || '',
          text: (e.innerText || e.getAttribute('aria-label') || e.value || '').replace(/\s+/g, ' ').trim().slice(0, 44),
          off: e.disabled || e.getAttribute('aria-disabled') === 'true', on: !!e.checked, out: /^(https?:|tel:|mailto:)/.test(href), blank: e.target === '_blank', rel: e.getAttribute('rel') || '', file: e.type === 'file' };
      });
    }, [scope, SEL]);
    const closeSheet = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(650); };
    const tap = async (it, where) => {
      const name = `${where} · ${it.tag}${it.act ? `[${it.act}]` : ''}${it.href ? ` ${it.href.slice(0, 40)}` : ''} “${it.text}”`;
      if (it.off) { out.disabled++; return null; }
      if (it.out) { out.linksOut++; if (it.href.startsWith('http') && !(it.blank && /noopener/.test(it.rel))) out.silent.push(name + ' (link to another site without target and rel)'); return null; }
      if (it.tag === 'select' || (it.type === 'radio' && it.on)) { out.native++; return null; } // opens the phone's own list; or is the option already chosen
      if (it.href && it.href === (await f.evaluate(() => location.hash)) && !it.act) { out.here++; return null; } // a link to the screen you are on
      // Bring it to the middle first, so that scrolling it into view is not mistaken for its answer
      await f.evaluate((cx) => { const e = document.querySelector(`[data-cx="${cx}"]`); if (e) e.scrollIntoView({ block: 'center', inline: 'center' }); }, it.i);
      await page.waitForTimeout(260);
      const before = await state(it.i);
      try { await f.locator(`[data-cx="${it.i}"]`).first().click({ timeout: 2500 }); } catch (e) {
        const why = String(e.message).split('\n').map((l) => l.trim()).filter((l) => /intercepts|not stable|not visible|outside of the viewport|not enabled|detached/.test(l));
        out.blocked.push(name + ' · ' + (why.length ? [...new Set(why)].slice(-2).join(' / ').slice(0, 260) : String(e.message).split('\n')[0].slice(0, 90))); return null;
      }
      out.tapped++;
      let after = null, answered = false, how = '';
      for (const ms of [420, 400, 500]) { // most answers are there at once; a few take a moment
        await page.waitForTimeout(ms);
        after = await state(it.i).catch(() => null);
        if (!after) break;
        how = after.hash !== before.hash ? 'went to ' + after.hash : after.sheet !== before.sheet ? (after.sheet ? 'opened a sheet' : 'closed the sheet') : after.mut !== before.mut ? 'the page changed'
          : after.ctl !== before.ctl ? 'its setting changed' : (before.held && after.asks) ? 'asked for the missing field' : (it.href.startsWith('#') && (after.y !== before.y || after.sy !== before.sy)) ? 'moved to its section' : '';
        if (how) { answered = true; break; }
      }
      if (!after) { // the page started again (Reset this device does that on purpose): that is its answer
        await page.waitForTimeout(2800); await watch(); await learn(1500);
        out.answered++; out.restarts.push(name); after = await state();
        return { before, after };
      }
      out.how[how || 'nothing'] = (out.how[how || 'nothing'] || 0) + 1;
      if (args.includes('--verbose')) console.log(`    ${answered ? 'ok ' : 'NO '} ${name} · ${how || 'nothing happened'}`);
      if (answered) out.answered++; else out.silent.push(name);
      return { before, after };
    };
    for (const v of VIEWS) {
      await f.evaluate((v) => { location.hash = v; }, v); await page.waitForTimeout(900);
      await learn(1300); // what moves by itself on this screen
      const n = (await list(`#v-${v}`)).length;
      const opened = {}; // sheets of one kind (the same action on a screen) are tapped through three times, not every time
      for (let i = 0; i < n; i++) {
        if ((await f.evaluate(() => location.hash.slice(1).split('/')[0].split('?')[0])) !== v) { await f.evaluate((v) => { location.hash = v; }, v); await page.waitForTimeout(480); }
        const items = await list(`#v-${v}`); const it = items[i]; if (!it) break;
        const r = await tap(it, v);
        const kind = it.act || it.tag;
        if (r && r.after.sheet && !r.before.sheet && (opened[kind] = (opened[kind] || 0) + 1) <= 3) {
          // A sheet opened: tap everything inside it too, opening it again each time it closes
          const m = (await list('#sheet')).length;
          for (let j = 0; j < m; j++) {
            if (!(await state()).sheet) {
              await page.waitForTimeout(450); // let a closing sheet finish before it is opened again
              const again = (await list(`#v-${v}`))[i]; if (!again) break;
              try { await f.locator(`[data-cx="${again.i}"]`).first().click({ timeout: 2500 }); } catch (_) { break; }
              await page.waitForTimeout(420);
              if (!(await state()).sheet) break;
            }
            const inner = (await list('#sheet'))[j]; if (!inner || inner.file) continue;
            await tap(inner, `${v} › sheet “${it.text.slice(0, 24)}”`);
            if ((await f.evaluate(() => location.hash.slice(1).split('/')[0].split('?')[0])) !== v) { await f.evaluate((v) => { location.hash = v; }, v); await page.waitForTimeout(480); }
          }
          if ((await state()).sheet) await closeSheet();
        }
        if ((await state()).sheet) await closeSheet();
      }
      console.log(`${v}: ${n} on the screen · running total ${out.tapped} tapped, ${out.answered} answered`);
    }
    // The header and the tab bar
    await f.evaluate(() => { location.hash = 'more'; }); await page.waitForTimeout(500);
    for (const scope of ['#appbar', '#tabs', '.aside']) { // .aside is the side panel wide screens get
      const n = (await list(scope)).length;
      for (let i = 0; i < n; i++) { const it = (await list(scope))[i]; if (it) await tap(it, scope); if ((await state()).sheet) await closeSheet(); }
    }
    // Where the system share sheet is refused (a hosted frame, some in-app browsers) Share must still answer
    await f.evaluate(() => { navigator.share = () => Promise.reject(new DOMException('refused', 'NotAllowedError')); location.hash = 'planner'; });
    await page.waitForTimeout(520);
    await f.locator('#v-planner [data-act="sharePlan"]').first().click({ timeout: 2500 }); await page.waitForTimeout(500);
    await f.evaluate(() => { document.querySelector('#toast').textContent = ''; });
    await f.locator('#sheet [data-act="doShare"]').first().click({ timeout: 2500 }); await page.waitForTimeout(700);
    out.shareRefused = await f.evaluate(() => document.querySelector('#toast').textContent);
    if (!/Copied|Press and hold the message/.test(out.shareRefused)) out.silent.push('Share, with the share sheet refused: no answer');
    await closeSheet();
    // A link to a section goes there and leaves a plain address
    await f.evaluate(() => { location.hash = 'home'; }); await page.waitForTimeout(520);
    await f.locator('#v-home .fmh-rail a').nth(1).click({ timeout: 2500 }); await page.waitForTimeout(1500);
    out.sectionLink = await f.evaluate(() => ({ hash: location.hash, top: Math.round(document.querySelector('#vs-birthday').getBoundingClientRect().top) }));
    if (out.sectionLink.hash !== '#moments' || Math.abs(out.sectionLink.top) > 120) out.silent.push('Section link from Home: ' + JSON.stringify(out.sectionLink));
    out.storage = await f.evaluate(() => { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return 'available'; } catch (e) { return 'refused'; } });
    out.ok = out.silent.length === 0 && out.blocked.length === 0 && out.errors.length === 0 && out.policy.length === 0 && out.dialogs === 0;
    console.log(`\n${out.mode}: ${out.tapped} tapped, ${out.answered} answered · ${out.linksOut} links to other sites or phone numbers checked · ${out.disabled} switched off on purpose · ${out.native} pickers left to the phone · ${out.here} links to the screen already open · storage ${out.storage}`);
    console.log('how they answered: ' + Object.entries(out.how).map(([k, v]) => `${k} ${v}`).join(', '));
    console.log('moves on its own (not counted as an answer): ' + [...new Set(out.movesOnItsOwn)].join(', '));
    out.restarts.forEach((x) => console.log('  started the page again, as it says it will: ' + x));
    console.log(`share with the share sheet refused: “${out.shareRefused}” · section link: ${JSON.stringify(out.sectionLink)}`);
    out.silent.forEach((x) => console.log('  NO ANSWER  ' + x));
    out.blocked.forEach((x) => console.log('  COULD NOT TAP  ' + x));
    out.policy.forEach((x) => console.log('  POLICY  ' + x));
  }
  [...new Set(out.errors)].slice(0, 10).forEach((x) => console.log('  ERROR  ' + x));
  console.log(out.ok ? 'OK' : 'PROBLEMS');
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out, null, 1));
  await browser.close();
  if (server) server.close();
  process.exit(out.ok ? 0 : 1);
})();
