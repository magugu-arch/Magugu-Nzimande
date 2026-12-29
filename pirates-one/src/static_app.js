// The app, with no scripts: a tap-through that works where JavaScript is switched off.
//
// An HTML file sent over WhatsApp, or opened from Files or Mail on an iPhone, is shown in a preview that
// runs no scripts. A page that needs scripts is dead there. This step runs the real app in a browser,
// records what every tap leads to (static_crawl.js), and writes the results into the file as plain HTML:
//
//   - one hidden radio button for every state the app can be in (a screen, perhaps with a sheet or a
//     message over it). The one that is ticked is the state on show.
//   - every control is a <label> for the radio button of the state it leads to. A label needs no script
//     and no page address, so a tap works even where a preview will not follow links inside a page.
//   - versions of one screen are folded into one piece of markup; only the parts that differ are held
//     more than once. A tap swaps those parts where they stand, so the page does not jump.
//
// All of it sits inside the screens' own <section> elements. With JavaScript on, the app draws its
// screens into those sections as it starts, which removes every trace of this.
//
//   node static_app.js <Pirates_One.html | index.html> [--map recording.json] [--save-map recording.json]
//                      [--save-check states.json]   what every state should read as, for tests/static.js
//
// Limits, by design: typed text cannot be read without scripts, so forms carry sample details; the
// recording stops after a budget of taps, and a tap past it opens a short note instead of doing nothing.
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { crawl } = require('./static_crawl');

/* ---------- In the page: fold the versions of a screen together and wire up its controls ---------- */
const BUILD = (D) => {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const host = document.getElementById('v-' + D.view);
  // Sheets are measured where their styles apply and they are laid out: a sheet body inside the screen
  const sheetHost = document.createElement('div'); sheetHost.className = 'sheet-body';
  { const sh = document.createElement('div'); sh.className = 'sheet'; sh.style.cssText = 'position:static;transform:none;display:block'; sh.appendChild(sheetHost); host.appendChild(sh); }
  const words = (el) => {
    // The words on show, hidden alternatives left out (innerText counts hidden text inside drawings)
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const out = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) { if (/\S/.test(n.data) && n.parentElement.getClientRects().length) out.push(n.data); }
    return out.join(' ').replace(/\s+/g, ' ').trim();
  };
  const shows = { panes: [], sheets: [] };
  const stat = { controls: 0, labels: 0, native: 0, inert: 0, noted: 0, versions: 0, jumps: 0 };
  const wanted = new Set();     // ids that links to a section land on
  const still = {};             // per state token: controls on show there that, rightly, do nothing when tapped
  let uid = 0;

  /* -- 1. Each version, as a tree, made ready -- */
  function prep(html, ctrls) {
    const root = document.createElement('div');
    root.innerHTML = html;
    // A form would send the page somewhere when Enter is pressed: here it is only a container
    root.querySelectorAll('form').forEach((f) => { const d = document.createElement('div'); for (const a of f.attributes) if (!/^(action|method|novalidate)$/.test(a.name)) d.setAttribute(a.name, a.value); d.append(...f.childNodes); f.replaceWith(d); });
    root.querySelectorAll('input[type="file"]').forEach((f) => f.remove());
    let typed = false;
    root.querySelectorAll('[data-njc]').forEach((el) => {
      const c = ctrls[+el.getAttribute('data-njc')];
      if (!c) return;
      if (c.kind === 'text') { el.setAttribute('readonly', ''); el.removeAttribute('required'); el.removeAttribute('data-autofocus'); if (el.getAttribute('value')) typed = true; }
      // A list to choose from, where the choice changes the screen: one chip for each choice
      if (c.kind === 'select' && D.chipSelects.includes(c.sig)) {
        const box = document.createElement('span'); box.className = 'choice njsel';
        for (const [val, text] of c.opts) { const chip = document.createElement('span'); chip.setAttribute('data-njc', c.i); chip.setAttribute('data-opt', val); chip.setAttribute('aria-pressed', String(val === c.val)); chip.textContent = text; box.append(chip); }
        el.replaceWith(box);
      }
    });
    if (typed) { const f = root.querySelector('.field'); if (f) { const p = document.createElement('p'); p.className = 'meta njhint'; p.textContent = 'Tap-through preview: sample details are filled in for you.'; f.before(p); } }
    return root;
  }

  /* -- 2. Fold versions together -- */
  const fullKey = new WeakMap();
  const attrsKey = (n) => [...n.attributes].filter((a) => a.name !== 'data-njc').map((a) => a.name + '=' + a.value).sort().join('\u0001');
  const shellKey = (n) => (n.nodeType === 3 ? '#t' + n.data : n.nodeType !== 1 ? '#c' : n.tagName + '\u0002' + attrsKey(n) + '\u0002' + n.childNodes.length);
  let nextKey = 1; const keyIds = new Map();
  function keyOf(n) {              // the same number for the same subtree, whatever version it is in
    let k = fullKey.get(n);
    if (k) return k;
    let s = shellKey(n);
    if (n.nodeType === 1) for (const ch of n.childNodes) s += '\u0003' + keyOf(ch);
    k = keyIds.get(s); if (!k) { k = nextKey++; keyIds.set(s, k); }
    fullKey.set(n, k);
    return k;
  }
  const ctrlNodes = (n) => (n.nodeType === 1 ? [...(n.hasAttribute('data-njc') ? [n] : []), ...n.querySelectorAll('[data-njc]')] : []);
  /** A copy of the first of a group of identical subtrees; its controls know their number in every version. */
  function copyOf(G) {
    const n0 = G[0].node;
    const c = n0.cloneNode(true);
    if (n0.nodeType !== 1) return c;
    const mine = ctrlNodes(c);
    if (mine.length) {
      const lists = G.map((it) => ctrlNodes(it.node));
      mine.forEach((el, j) => { el._k = G.map((it, g) => [it.v, +lists[g][j].getAttribute('data-njc')]); el._src = lists[0][j]; el.removeAttribute('data-njc'); });
    }
    return c;
  }
  function mergeAt(out, items) {
    const byFull = new Map();
    for (const it of items) { const k = keyOf(it.node); if (!byFull.has(k)) byFull.set(k, []); byFull.get(k).push(it); }
    if (byFull.size === 1) { if (items[0].node.nodeType === 1 || items[0].node.nodeType === 3) out.appendChild(copyOf(items)); return; }
    const byShell = new Map();
    for (const it of items) { const k = shellKey(it.node); if (!byShell.has(k)) byShell.set(k, []); byShell.get(k).push(it); }
    const alt = byShell.size > 1;
    for (const G of byShell.values()) {
      const n0 = G[0].node; let el;
      if (n0.nodeType === 3) { el = document.createElement('span'); el.textContent = n0.data; el._disp = 'inline'; }
      else if (n0.nodeType !== 1) continue;
      else {
        el = n0.cloneNode(false);
        if (n0.hasAttribute('data-njc')) { el._k = G.map((it) => [it.v, +it.node.getAttribute('data-njc')]); el.removeAttribute('data-njc'); }
        el._src = n0;
      }
      if (alt) {
        stat.versions++;
        const shown = G.map((it) => it.v);
        // Name the versions it is shown for, or the ones it is hidden for, whichever is the shorter list
        if (shown.length * 2 <= items.length) el._show = shown;
        else { const s = new Set(shown); el._hide = items.map((it) => it.v).filter((v) => !s.has(v)); }
        if (out._stack && out.firstChild === null) el._first = true;
      }
      out.appendChild(el);
      if (n0.nodeType !== 1) continue;
      const same = G.every((it) => keyOf(it.node) === keyOf(n0));
      if (same) { const c = copyOf(G); el._k = c._k || el._k; el.append(...c.childNodes); }
      else { el._stack = el.classList.contains('stack'); for (let k = 0; k < n0.childNodes.length; k++) mergeAt(el, G.map((it) => ({ v: it.v, node: it.node.childNodes[k] }))); }
    }
  }
  /** Fold the versions [{ v, html, ctrls }] into one tree; styles are read with each version in place. */
  function fold(versions, mount, texts) {
    const roots = versions.map((x) => ({ v: x.v, node: prep(x.html, x.ctrls) }));
    // What each version reads as when it is laid out: the finished file is checked against this
    // (with every "show more" block open, as the check opens them)
    for (const r of roots) {
      const shut = [...r.node.querySelectorAll('details:not([open])')];
      shut.forEach((d) => { d.open = true; });
      mount.appendChild(r.node); texts[r.v] = words(r.node);
      // A button that stacks blocks inside itself (a card with a picture and text) is laid out as a block,
      // not as a row: note it while the app's styles are on it
      for (const bt of r.node.querySelectorAll('button')) {
        if (!/^(block|inline-block|flow-root)$/.test(getComputedStyle(bt).display)) continue;
        if ([...bt.children].some((c) => /^(block|flex|grid|flow-root|list-item|table)$/.test(getComputedStyle(c).display))) bt.setAttribute('data-njflow', '');
      }
      r.node.remove();
      shut.forEach((d) => { d.open = false; });
    }
    const out = document.createElement('div');
    const n = Math.max(0, ...roots.map((r) => r.node.childNodes.length));
    const even = roots.every((r) => r.node.childNodes.length === n);
    if (even) for (let k = 0; k < n; k++) mergeAt(out, roots.map((r) => ({ v: r.v, node: r.node.childNodes[k] })));
    else mergeAt(out, roots);     // versions with a different number of blocks: each whole
    // How each marked element is laid out, read from the version it came from
    const want = new Map();
    for (const el of [out, ...out.querySelectorAll('*')]) if (el._src) { let r = el._src; while (r.parentNode) r = r.parentNode; if (!want.has(r)) want.set(r, []); want.get(r).push(el); }
    for (const [r, els] of want) {
      mount.appendChild(r);
      for (const el of els) { const cs = getComputedStyle(el._src); el._disp = cs.display; el._pos = cs.position; }
      r.remove();
    }
    return out;
  }

  /* -- 3. Controls -- */
  function retag(el, tag, drop) {
    const n = document.createElement(tag);
    for (const a of el.attributes) if (!drop.test(a.name)) n.setAttribute(a.name, a.value);
    // What it was, for the looks a browser gives that tag by itself (a button centres, a link is underlined)
    if (el.tagName === 'BUTTON') n.classList.add(el.hasAttribute('data-njflow') ? 'njC' : 'njB'); else if (el.tagName === 'A') n.classList.add('njL');
    n.append(...el.childNodes);
    for (const k of ['_k', '_src', '_disp', '_pos', '_show', '_hide', '_first']) if (el[k] !== undefined) n[k] = el[k];
    el.replaceWith(n);
    return n;
  }
  const DROP = /^(href|type|disabled|data-act|data-njc|data-njflow|data-opt|data-close|target|rel|name|value|for)$/;
  const resultOf = (T, c, opt) => {
    const t = T[c.i];
    if (c.kind === 'select') return opt === c.val ? { noop: 1 } : (t && t.sel && t.sel[opt]) || { note: 1 };
    return t || { note: 1 };
  };
  /**
   * Wire every control of a folded tree. `ctxOf(v)` gives the states that show version v:
   * [{ token, T, ctrls }]; `token` is the class that switches a label on in that state.
   */
  function wire(tree, ctxOf) {
    const groups = new Map();
    for (const el0 of [...tree.querySelectorAll('*')].filter((e) => e._k)) {
      let el = el0;
      stat.controls++;
      const opt = el.getAttribute('data-opt');
      const ctxs = []; let kind = null, first = null;
      for (const [v, idx] of el._k) for (const cx of ctxOf(v)) {
        const c = cx.ctrls[idx]; if (!c) continue;
        kind = kind || c.kind; first = first || c;
        let r = resultOf(cx.T, c, opt);
        // No script can read a chosen file: "Choose a photo" does what "Use a sample photo" beside it does
        if (c.kind === 'file') { const alt = cx.ctrls.find((x) => x.kind === 'btn' && /sample photo/i.test(x.text)); r = alt ? resultOf(cx.T, alt) : { note: 1 }; }
        ctxs.push({ token: cx.token, r, c });
      }
      if (!kind || kind === 'ext') { if (kind === 'ext') el.setAttribute('rel', 'noopener'); continue; }
      if (kind === 'text') continue;
      if (kind === 'off') { el = retag(el, 'span', DROP); el.classList.add('njb'); el.setAttribute('aria-disabled', 'true'); continue; }
      // Where each state sends this tap
      const to = new Map(); let toggles = 0, multi = false, acts = 0; const quiet = [];
      for (const cx of ctxs) {
        let key = null;
        if (kind === 'hash') key = D.base[cx.c.href.slice(1)] !== undefined ? 'nj' + D.base[cx.c.href.slice(1)] : null;
        else if (cx.r.note) { key = D.note; stat.noted++; }
        else if (cx.r.to !== undefined) key = 'nj' + cx.r.to;
        else if (cx.r.toggle) { toggles++; multi = multi || cx.r.multi; }
        if (key) { acts++; if (!to.has(key)) to.set(key, []); to.get(key).push(cx.token); }
        else if (!cx.r.toggle) quiet.push(cx.token);
      }
      const pressed = el.getAttribute('aria-pressed') === 'true' || el.getAttribute('aria-selected') === 'true';
      if (kind === 'check') {
        el.removeAttribute('data-act');
        if (!acts) { stat.native++; continue; }                   // a tick the browser keeps by itself
        // In some states the tick changes the screen: there a label over its row leads to the new state.
        // In the others the box keeps its own tick.
        el.id = 'u' + D.n + '-' + (uid++); el._keep = true; el.classList.add('njk');
        const own = ctxs.filter((cx) => cx.r.toggle).map((cx) => cx.token);
        if (own.length) to.set(el.id, own);
        const row = el.closest('label');
        const wrap = row ? retag(row, 'span', /^for$/) : el.parentElement;
        wrap.classList.add('njp');
        for (const [key, tokens] of to) { const l = document.createElement('label'); l.className = 'njl ' + [...new Set(tokens)].join(' '); l.setAttribute('for', key); wrap.appendChild(l); stat.labels++; }
        continue;
      }
      if (kind !== 'check' && !acts && toggles) {
        // Only its own mark moves: a hidden tick box or radio button holds it
        const input = document.createElement('input'); input.className = 'njt'; input.id = 'u' + D.n + '-' + (uid++); input._keep = true;
        input.type = multi ? 'checkbox' : 'radio';
        if (!multi) { const p = el.parentElement; if (!groups.has(p)) groups.set(p, 'g' + D.n + '-' + (uid++)); input.name = groups.get(p) + (el._show ? '-' + el._show.join('.') : el._hide ? '-h' + el._hide.join('.') : ''); }
        if (pressed) input.setAttribute('checked', '');
        el = retag(el, 'label', DROP); el.setAttribute('for', input.id); el.classList.add('njb');
        el.removeAttribute('aria-pressed'); el.removeAttribute('aria-selected');
        for (const k of ['_show', '_hide', '_disp']) if (el[k] !== undefined) input[k === '_disp' ? '_none' : k] = el[k];
        el.before(input); stat.native++;
        continue;
      }
      // A link to a section of the screen it is on. Scrolling there needs the page address, which a
      // preview may not follow; where it does, the link works, and where it does not, nothing breaks.
      const sec = /^#([a-z]+)\/([a-z0-9-]+)$/.exec(first.href || '');
      const jump = sec && sec[1] === D.view && acts < ctxs.length ? 'vs-' + sec[2] : '';
      if (jump) { el = retag(el, 'a', DROP); el.setAttribute('href', '#' + jump); el.classList.add('njb', 'nja'); wanted.add(jump); stat.jumps++; if (!acts) continue; }
      else if (!acts) { el = retag(el, 'span', DROP); el.classList.add('njb', 'njq'); stat.inert++; continue; }
      else el = retag(el, to.size === 1 && acts === ctxs.length ? 'label' : 'span', DROP);
      if (el.tagName === 'SPAN') for (const t of new Set(quiet)) still[t] = (still[t] || 0) + 1;
      el.classList.add('njb');
      if (el.tagName === 'LABEL') { el.setAttribute('for', [...to.keys()][0]); stat.labels++; continue; }
      if (el._pos === 'static') el.classList.add('njp');
      for (const [key, tokens] of to) { const l = document.createElement('label'); l.className = 'njl ' + [...new Set(tokens)].join(' '); l.setAttribute('for', key); el.appendChild(l); stat.labels++; }
    }
  }
  /** Turn the notes on the folded tree into classes, and tidy what scripts needed and a page does not. */
  function finish(tree, showTok, hideTok) {
    for (const el of tree.querySelectorAll('*')) {
      if (el._show) { el.classList.add('njv', ...el._show.map((v) => showTok + v)); const d = el._none ? 'none' : el._disp; if (d && d !== 'block') el.style.setProperty('--d', d); }
      else if (el._hide) el.classList.add(...el._hide.map((v) => hideTok + v));
      if (el._first) el.classList.add('njf');
    }
    // A label must find its own box, in its own version
    let n = 0;
    tree.querySelectorAll('label[for]').forEach((l) => {
      const id = l.getAttribute('for');
      if (/^(nj|u\d)/.test(id)) return;
      if (l.classList.contains('njl')) return;
      let t = null;
      for (let a = l.parentElement; a && !t; a = a.parentElement) t = [...a.querySelectorAll('[id]')].find((x) => x.id === id) || null;
      if (t) { const nid = 'f' + D.n + '-' + (n++); t.id = nid; t._keep = true; l.setAttribute('for', nid); } else l.removeAttribute('for');
    });
    tree.querySelectorAll('[id]').forEach((e) => { if (!e._keep && !wanted.has(e.id)) e.removeAttribute('id'); });
    tree.querySelectorAll('[data-autofocus],[data-njc]').forEach((e) => { e.removeAttribute('data-autofocus'); e.removeAttribute('data-njc'); });
  }

  /* -- 4. The screen -- */
  const paneCtx = (v) => [{ token: 'Q' + v, T: D.panes[v].T, ctrls: D.panes[v].ctrls }];
  const offline = (p) => (p.off ? D.chrome.offline.replace('__TEXT__', esc(p.off)) : '');
  const surface = fold(D.panes.map((p, v) => ({ v, html: offline(p) + p.html, ctrls: p.ctrls })), host, shows.panes);
  wire(surface, paneCtx);
  finish(surface, 'W', 'H');

  /* -- 5. Its sheets, one box for each title -- */
  const sheetsHtml = D.surfaces.map((S, g) => {
    const vers = S.sheets.map((s) => ({ v: s, html: D.sheets[s].html, ctrls: D.sheets[s].ctrls }));
    const body = fold(vers, sheetHost, shows.sheets);
    wire(body, (v) => D.ctx.filter((c) => c.s === v).map((c) => ({ token: 'K' + c.c, T: c.T, ctrls: D.sheets[v].ctrls })));
    finish(body, 'X', 'Y');
    // Closing puts the screen underneath back on show
    const panes = [...new Set(D.ctx.filter((c) => S.sheets.includes(c.s)).map((c) => c.p))];
    const close = panes.map((p) => `<label class="njl Q${p}" for="nj${D.panes[p].plain}"></label>`).join('');
    stat.labels += panes.length * 2;
    return `<div class="njsh G${g}"><div class="sheet-scrim njb">${close}</div><div class="sheet" role="dialog" aria-label="${esc(S.title)}"><div class="grab" aria-hidden="true"><span></span></div>`
      + `<div class="sheet-head"><h2 class="h3">${esc(S.title)}</h2><span class="iconbtn njb njp" aria-label="Close">${D.chrome.closeIcon}${close}</span></div><div class="sheet-body">${body.innerHTML}</div></div></div>`;
  }).join('');

  /* -- 6. The states, and what stands around the screen -- */
  const radios = D.states.map((s) => `<input class="njr P${s.p}${s.s >= 0 ? ` S${s.s} T${s.g} C${s.c}` : ''}" type="radio" name="nj" id="nj${s.id}"${s.id === D.start ? ' checked' : ''}>`
    + (s.toast >= 0 ? `<div class="toast njx" role="status">${esc(D.toasts[s.toast])}</div>` : '')).join('');
  const lab = (cls, target, inner, label) => `<label class="${cls}" for="nj${target}"${label ? ` aria-label="${esc(label)}"` : ''}>${inner}</label>`;
  const bar = `<header class="appbar ${esc(D.bar.cls.replace(/\btop\b/, '').trim())}">${D.nav.parent ? lab('iconbtn', D.base[D.nav.parent], D.chrome.backIcon, 'Back') : ''}<div class="title">${D.bar.title}</div>${D.chrome.pill}`
    + lab('iconbtn', D.base.notifications, D.chrome.bell, 'Notifications') + lab('iconbtn', D.base.profile, D.chrome.avatar, 'Profile and privacy') + '</header>';
  const tabs = `<nav class="tabbar njtabs" aria-label="Primary"><div class="tabs">${D.chrome.tabs.map((t) => `<label class="tab" for="nj${D.base[t.id]}"${t.id === D.nav.tab ? ' aria-current="page"' : ''}>${t.html}</label>`).join('')}</div></nav>`;
  const note = `<input class="njn" type="checkbox" id="${D.note}"><div class="njnote" role="alertdialog" aria-label="Not in this preview"><label class="njnote-x" for="${D.note}"></label><div class="njnote-card"><p class="kicker">Tap-through preview</p><p class="h3 mt-8">That step isn’t in this preview</p>`
    + `<p class="body mt-8">This file runs without scripts, so it can’t take your own photo or typing, or carry on from every combination of steps. Leave this screen and come back to start it afresh.</p><label class="btn block mt-16" for="${D.note}">OK</label></div></div>`;
  const used = {};
  const html = radios + note + `<div class="njpane">${bar}${surface.innerHTML}</div>` + tabs + sheetsHtml;
  for (const m of html.matchAll(/ class="([^"]*)"/g)) for (const t of m[1].split(' ')) { const x = /^([WHQXYK])(\d+)$/.exec(t); if (x) (used[x[1]] = used[x[1]] || {})[x[2]] = 1; }
  sheetHost.parentElement.remove();
  return { html, used: Object.fromEntries(Object.entries(used).map(([k, v]) => [k, Object.keys(v).map(Number)])), stat, shows, still };
};

/* Selectors that name a tag the tap-through replaces: the same rule again for the element that stands in,
   and with the same weight: `:where(.njb):not(z)` counts as one tag, `:not([z])` as one attribute, so a
   class such as .btn still wins over the app's plain `button { background: none }` as it does in the app. */
const TWINS = () => {
  const out = [];
  const tag = /(^|[\s>+~(,])(button|a)(?=[.:[\s>+~),]|$)/g;
  const STAND = ':where(.njb):not(z)';
  const walk = (rules, wrap) => {
    for (const r of rules) {
      if (r.cssRules && r.conditionText !== undefined) { walk(r.cssRules, (t) => wrap(`@media ${r.conditionText}{${t}}`)); continue; }
      if (!r.selectorText || !r.style) continue;
      const body = r.style.cssText;
      const sels = [];
      for (const s of r.selectorText.split(',').map((x) => x.trim())) {
        if (/html:not\(\.js\)|\.js-only|\.aside|\.tabbar|\.nojs/.test(s)) continue;
        // a pressed or chosen control that the browser holds: the hidden box before it says so
        if (/\[aria-(?:pressed|selected)="true"\]/.test(s)) {
          sels.push(s.replace(/([^\s>+~,]*)\[aria-(?:pressed|selected)="true"\]/, (m, c) => ':where(.njt:checked) + ' + (c.replace(/^(button|a)(?=[.:[]|$)/, STAND) || ':where(.njb)') + ':not([z])').replace(tag, '$1' + STAND));
          tag.lastIndex = 0;
        }
        if (tag.test(s)) { tag.lastIndex = 0; sels.push(s.replace(tag, '$1' + STAND)); }
        tag.lastIndex = 0;
      }
      if (sels.length) out.push(wrap(`${[...new Set(sels)].join(',')}{${body}}`));
    }
  };
  for (const sh of document.styleSheets) { try { walk(sh.cssRules, (t) => t); } catch (_) { /* not ours */ } }
  return out.join('\n');
};

function sections(src) {
  const out = []; const re = /<section class="view" id="v-([a-z]+)"[^>]*>/g; let m;
  while ((m = re.exec(src))) out.push({ view: m[1], open: m.index, start: m.index + m[0].length });
  const end = src.indexOf('</main>');
  out.forEach((s, k) => { s.end = src.lastIndexOf('</section>', k + 1 < out.length ? out[k + 1].open : end); });
  return out;
}

async function compile(src, map, { verbose = false } = {}) {
  const live = map.states.filter(Boolean);
  const browser = await chromium.launch();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p1-static-'));
  const light = path.join(tmp, 'light.html');
  fs.writeFileSync(light, src.replace(/url\(data:(?:image|font)\/[a-z0-9+-]+;base64,[^)]+\)/g, 'none'));

  // Where "back" and the tabs lead: ask the running app
  const ctx1 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  // (signed in to the sample account, as the recording is, so the header shows the same)
  await ctx1.addInitScript((T0) => { try { if (!localStorage.getItem('pirates-one:v1')) localStorage.setItem('pirates-one:v1', JSON.stringify({ account: { name: 'Spoko', email: '', id: 'SUP-7K2MQ', created: T0 } })); } catch (_) { /* nothing stored */ } }, map.T0);
  const p1 = await ctx1.newPage();
  const nav = {};
  for (const v of map.views) {
    await p1.goto(`file://${light}?${v}#${v}`);
    nav[v] = await p1.evaluate(() => {
      const tab = (document.querySelector('.tabbar .tab[aria-current="page"]') || { dataset: {} }).dataset.tab || '';
      const b = document.getElementById('backBtn'); let parent = '';
      if (!b.hidden) { b.click(); parent = location.hash.slice(1); }
      return { tab, parent };
    });
  }
  const chrome = await p1.evaluate(() => {
    const q = (s) => document.querySelector(s);
    return {
      backIcon: q('#backBtn').innerHTML, pill: q('.appbar .concept-pill').outerHTML, bell: q('#bellBtn').innerHTML.replace(/<span class="dot"[^>]*><\/span>/, '').replace(/ id="[^"]*"/g, ''), avatar: q('.appbar a[href="#profile"]').innerHTML.replace(/ id="[^"]*"/g, ''),
      closeIcon: q('#sheet [data-close]').innerHTML, tabs: [...document.querySelectorAll('.tabbar .tab')].map((t) => ({ id: t.dataset.tab, html: t.innerHTML })),
      offline: (() => { const o = q('#offlineBar').cloneNode(true); o.removeAttribute('id'); o.hidden = false; o.querySelector('#offlineText').outerHTML = '<span>__TEXT__</span>'; return o.outerHTML; })(),
    };
  });
  await ctx1.close();

  // The folding is done in a page with the app's own styles and no scripts
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  const page = await ctx2.newPage();
  await page.goto('file://' + light);

  // A list to choose from becomes chips where any choice changes the screen
  const chipSelects = new Set();
  for (const s of live) { const ctrls = s.sheet >= 0 ? map.sheets[s.sheet].ctrls : map.panes[s.pane].ctrls; for (const c of ctrls) if (c.kind === 'select') { const t = s.T[c.i]; if (!t || !t.sel || Object.values(t.sel).some((r) => r.to !== undefined || r.note)) chipSelects.add(c.sig); } }

  const parts = {}; const used = {}; const total = { controls: 0, labels: 0, native: 0, inert: 0, noted: 0, versions: 0, jumps: 0, states: live.length };
  // (T0: the moment the recording was made at, so a test can hold the running app at the same one)
  const check = { start: map.base.home, base: map.base, T0: map.T0, states: [] };
  for (const [n, view] of map.views.entries()) {
    const mine = live.filter((s) => s.view === view);
    const paneIds = [...new Set(mine.map((s) => s.pane))]; const pIdx = new Map(paneIds.map((id, k) => [id, k]));
    const sheetIds = [...new Set(mine.filter((s) => s.sheet >= 0).map((s) => s.sheet))]; const sIdx = new Map(sheetIds.map((id, k) => [id, k]));
    const titles = [...new Set(sheetIds.map((id) => map.sheets[id].title))];
    const cores = mine.filter((s) => s.core === s.id && s.sheet >= 0); const cIdx = new Map(cores.map((s, k) => [s.id, k]));
    const D = {
      n, view, start: map.base.home, base: map.base, note: 'njn-' + view, chipSelects: [...chipSelects], toasts: map.toasts, chrome, nav: nav[view], bar: map.bars[view],
      panes: paneIds.map((id) => { const p = map.panes[id]; return { html: p.html, ctrls: p.ctrls, off: p.off, plain: p.plain, T: map.states[p.plain].T }; }),
      sheets: sheetIds.map((id) => ({ html: map.sheets[id].html, ctrls: map.sheets[id].ctrls })),
      surfaces: titles.map((title) => ({ title, sheets: sheetIds.filter((id) => map.sheets[id].title === title).map((id) => sIdx.get(id)) })),
      ctx: cores.map((s) => ({ c: cIdx.get(s.id), s: sIdx.get(s.sheet), p: pIdx.get(s.pane), T: s.T })),
      states: mine.map((s) => ({ id: s.id, p: pIdx.get(s.pane), s: s.sheet >= 0 ? sIdx.get(s.sheet) : -1, g: s.sheet >= 0 ? titles.indexOf(map.sheets[s.sheet].title) : -1, c: s.sheet >= 0 ? cIdx.get(s.core) : -1, toast: s.toast })),
    };
    const r = await page.evaluate(BUILD, D);
    parts[view] = r.html;
    for (const s of D.states) check.states.push({ id: s.id, view, reads: r.shows.panes[s.p], sheet: s.s >= 0 ? r.shows.sheets[s.s] : null, says: s.toast >= 0 ? map.toasts[s.toast] : null, still: (s.s >= 0 ? r.still['K' + s.c] : r.still['Q' + s.p]) || 0 });
    for (const k in r.used) { used[k] = used[k] || new Set(); for (const x of r.used[k]) used[k].add(x); }
    for (const k in r.stat) total[k] += r.stat[k];
    used.g = Math.max(used.g || 0, titles.length);
    if (verbose) console.log(`  ${view.padEnd(14)} ${String(mine.length).padStart(4)} states, ${String(paneIds.length).padStart(3)} versions, ${String(sheetIds.length).padStart(3)} sheets, ${(r.html.length / 1024).toFixed(0).padStart(5)} KB`);
  }
  const twins = await page.evaluate(TWINS);
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });

  // One rule for each version number in use: the same numbers serve every screen, each inside its own section
  const rules = [];
  const each = (k, fn) => { for (const x of [...(used[k] || [])].sort((a, b) => a - b)) rules.push(fn(x)); };
  // Class names in capitals with a number: the app has none like them (its own h1 or p041 are safe)
  each('W', (x) => `.P${x}:checked~* .W${x}{display:var(--d,block)!important}`);
  each('H', (x) => `.P${x}:checked~* .H${x}{display:none!important}`);
  each('Q', (x) => `.P${x}:checked~* .Q${x}{display:block}`);
  each('X', (x) => `.S${x}:checked~* .X${x}{display:var(--d,block)!important}`);
  each('Y', (x) => `.S${x}:checked~* .Y${x}{display:none!important}`);
  each('K', (x) => `.C${x}:checked~* .K${x}{display:block}`);
  for (let g = 0; g < (used.g || 0); g++) rules.push(`.T${g}:checked~.G${g}{display:block}`);
  const css = `<style id="nj-css">\n${rules.join('\n')}\n${twins}\n</style>`;

  let out = src; const secs = sections(src);
  for (const s of secs.reverse()) out = out.slice(0, s.start) + parts[s.view] + out.slice(s.end);
  out = out.replace(/<style id="nj-css">[\s\S]*?<\/style>\n?/, '');
  out = out.replace('</head>', css + '\n</head>');
  total.css = css.length; total.added = out.length - src.length;
  return { html: out, total, check };
}

module.exports = { compile, sections };

if (require.main === module) {
  (async () => {
    const args = process.argv.slice(2);
    const flag = (name) => { const k = args.indexOf(name); return k < 0 ? null : args.splice(k, 2)[1]; };
    const mapIn = flag('--map'), mapOut = flag('--save-map'), checkOut = flag('--save-check'); const verbose = !args.includes('--quiet');
    const file = path.resolve(args[0]);
    let src = fs.readFileSync(file, 'utf8');
    if (!src.includes('id="asset-manifest"')) throw new Error('not a Pirates One build: ' + file);
    // Start from empty screens, so a second run reads the same as the first
    for (const s of sections(src).reverse()) src = src.slice(0, s.start) + src.slice(s.end);
    src = src.replace(/<style id="nj-css">[\s\S]*?<\/style>\n?/, '');
    let map;
    if (mapIn) map = JSON.parse(fs.readFileSync(mapIn, 'utf8'));
    else {
      console.log('Recording the app, tap by tap…');
      map = await crawl(src, { verbose });
      console.log(`Recorded ${map.states.filter(Boolean).length} states in ${map.secs.toFixed(0)} s: ${JSON.stringify(map.stats)}`);
      if (map.stats.errors.length) throw new Error('the app reported errors while it was recorded: ' + map.stats.errors.join('; '));
      if (mapOut) fs.writeFileSync(mapOut, JSON.stringify(map));
    }
    const { html, total, check } = await compile(src, map, { verbose });
    fs.writeFileSync(file, html);
    if (checkOut) fs.writeFileSync(checkOut, JSON.stringify(check));
    console.log(`Tap-through written: ${total.states} states, ${total.controls} controls, ${total.labels} labels, ${total.native} kept by the browser, ${total.noted} past the recording; ${(total.added / 1024).toFixed(0)} KB added; file ${(html.length / 1e6).toFixed(2)} MB`);
  })().catch((e) => { console.error(e); process.exit(1); });
}
