// The app, with no scripts: a tap-through that works where JavaScript is switched off.
//
// An HTML file sent over WhatsApp, or opened from Files or Mail on an iPhone, is shown in a preview that
// runs no scripts. A page that needs scripts is dead there. This step runs the real app in a browser,
// records what every tap leads to (static_crawl.js), and writes the results into the file as plain HTML:
//
//   - a set of hidden radio buttons for each thing in the app that moves by itself: the screen on show, the
//     sheet over it, the score prediction, every switch, every booking (static_parts.js lists them).
//   - every control is a <label> for the radio button it leads to. A label needs no script and no page
//     address, so a tap works even where a preview will not follow links inside a page. One tap moves one
//     set and leaves the others as they are.
//   - the recorded versions of a screen are folded into one piece of markup; only the parts that differ are
//     held more than once. For each such part the build works out which of the sets it depends on, from the
//     recording, and writes a style rule that shows it for the right choices and no others.
//   - a link to a section further down a screen leads to a choice of its own, in which the screen is pulled
//     to that section once (scroll snapping, switched on for less than half a second) and is then free.
//
// With JavaScript on, the app removes all of it as it starts.
//
//   node static_app.js <Pirates_One.html | index.html> [--map recording.json] [--save-map recording.json]
//                      [--save-check states.json]   what every state should read as, for the tests
//
// Limits, by design: typed text cannot be read without scripts, so forms carry sample details; one booking,
// one photo and one notice are followed at a time, and the app says so when asked for a second.
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { crawl } = require('./static_crawl');
const { GROUPS, STICKY, DESK, INSTEAD, STOPS, NO_FILES } = require('./static_parts');

/* ---------- In the page: tools that stay there from screen to screen ---------- */
const TOOLS = (G) => {
  const NJ = window.NJ = { stat: { controls: 0, labels: 0, native: 0, inert: 0, parts: 0, guessed: 0 }, warn: [], uid: 0, formulas: [] };
  const F0 = Object.keys(G.V0), groupOf = {}; for (const g in G.groups) for (const f of G.groups[g]) groupOf[f] = g;
  const gOrder = Object.keys(G.groups);
  // Each fact as a small number, row by row
  const col = {}; for (const f of F0) { const ids = new Map(); col[f] = G.rows.map((r) => { const v = r.vec[f]; if (!ids.has(v)) ids.set(v, ids.size); return ids.get(v); }); }
  const cost = (f) => (G.sticky.includes(groupOf[f]) ? 3 : /_s$/.test(f) ? 2.5 : 1);
  const esc = NJ.esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* -- What does it depend on? -- */
  const functional = (rows, lab, D) => {
    const seen = new Map();
    for (const r of rows) { let k = D.length > 6 ? '' : 0; for (const f of D) k = D.length > 6 ? k + ',' + col[f][r] : k * 256 + col[f][r]; const was = seen.get(k); if (was === undefined) seen.set(k, lab.get(r)); else if (was !== lab.get(r)) return false; }
    return true;
  };
  /** The fewest facts that settle the label in all of these rows. */
  const smallest = (rows, lab) => {
    const cand = F0.filter((f) => rows.some((r) => col[f][r] !== col[f][rows[0]])).sort((a, b) => cost(a) - cost(b));
    let best = null;
    const tryAll = (n, from, D, c) => {
      if (best && c >= best.c) return;
      if (D.length === n) { if (functional(rows, lab, D)) best = { D: D.slice(), c }; return; }
      for (let k = from; k < cand.length; k++) { D.push(cand[k]); tryAll(n, k + 1, D, c + cost(cand[k])); D.pop(); }
    };
    for (let n = 1; n <= 5 && !best; n++) tryAll(n, 0, [], 0);
    if (best) return best.D;
    const D = cand.slice(); if (!functional(rows, lab, D)) return null;
    for (const f of cand.slice().reverse()) { const E = D.filter((x) => x !== f); if (functional(rows, lab, E)) D.splice(D.indexOf(f), 1); }
    return D;
  };
  /** The rule for one part of the app: which choices give which label. */
  function settle(known, lab, base, ref, what) {
      const d0 = smallest(known, lab);
      if (!d0) {
        const seen = new Map(); let pair = '';
        for (const r of known) { const k = F0.map((f) => col[f][r]).join(); if (seen.has(k) && lab.get(seen.get(k)) !== lab.get(r)) { const v = G.rows[r].vec; pair = `${F0.filter((f) => v[f] !== G.V0[f]).map((f) => f + '=' + v[f]).join(' ')}: ${lab.get(seen.get(k))} or ${lab.get(r)}`; break; } seen.set(k, r); }
        NJ.warn.push(`${what}: the recorded facts do not settle it. ${pair}`); return null;
      }
      const D = new Set(d0);
      const dims = gOrder.filter((g) => [...D].some((f) => groupOf[f] === g)).map((g) => ({ g, feats: G.groups[g].filter((f) => D.has(f)) }));
      const proj = (d, r) => d.feats.map((f) => G.rows[r].vec[f]).join('|');
      const tab = new Map(); for (const d of dims) d.vals = [];
      const refT = dims.map((d) => proj(d, ref));
      for (const r of known) { const t = dims.map((d) => proj(d, r)); t.forEach((v, i) => { if (!dims[i].vals.includes(v)) dims[i].vals.push(v); }); tab.set(t.join('\n'), lab.get(r)); }
      // Values that never make a difference between them count as one: that settles most pairs that were not recorded
      const cls = dims.map((d) => d.vals.map((v) => [v]));
      const rep = (i, v) => cls[i].findIndex((c) => c.includes(v));
      if (dims.length > 1) for (let pass = 0, more = true; pass < 4 && more; pass++) {
        more = false;
        for (let i = 0; i < dims.length; i++) {
          const ctx = cls[i].map(() => new Map());
          for (const [k, l] of tab) { const t = k.split('\n'); const c = rep(i, t[i]); ctx[c].set(t.map((v, j) => (j === i ? '' : rep(j, v))).join(','), l); }
          for (let a = 0; a < cls[i].length; a++) for (let b = a + 1; b < cls[i].length; b++) {
            let shared = 0, ok = true; for (const [k, l] of ctx[a]) if (ctx[b].has(k)) { shared++; if (ctx[b].get(k) !== l) { ok = false; break; } }
            if (!ok || shared < Math.min(2, ctx[a].size, ctx[b].size)) continue;
            cls[i][a].push(...cls[i][b]); for (const [k, l] of ctx[b]) ctx[a].set(k, l); cls[i].splice(b, 1); ctx.splice(b, 1); b--; more = true;
          }
        }
      }
      const T2 = new Map(); for (const [k, l] of tab) T2.set(k.split('\n').map((v, i) => rep(i, v)).join(','), l);
      const refC = refT.map((v, i) => rep(i, v)); const guess = new Map();
      const at = (t) => {
        const k = t.join(','); if (T2.has(k)) return T2.get(k); if (guess.has(k)) return guess.get(k);
        // Never recorded together: a change from the start counts over none
        let out = null; let front = [t];
        for (let n = 0; n < t.length && out === null; n++) {
          const next = []; const ls = new Set();
          for (const x of front) x.forEach((v, i) => { if (v !== refC[i]) { const y = x.slice(); y[i] = refC[i]; next.push(y); const l = T2.get(y.join(',')); if (l !== undefined) ls.add(l); } });
          if (ls.size) { const odd = [...ls].filter((l) => l !== base); out = odd.length ? odd[0] : base; if (odd.length > 1) NJ.warn.push(`${what}: ${dims.map((d, i) => d.g + '=' + cls[i][t[i]].slice(0, 3).join('/')).join(' with ')} was not recorded, and could read ${odd.map((x) => x.slice(0, 40)).join(' or ')}`); }
          front = next;
        }
        guess.set(k, out === null ? base : out); NJ.stat.guessed++;
        return guess.get(k);
      };
      const when = (test) => {
        const rec = (i, t) => {
          if (i === dims.length) return test(at(t)) ? [[]] : [];
          const by = new Map();
          cls[i].forEach((c, n) => { const s = rec(i + 1, [...t, n]); const k = JSON.stringify(s); if (!by.has(k)) by.set(k, { s, vals: [] }); by.get(k).vals.push(...c); });
          if (by.size === 1) return [...by.values()][0].s;
          return [...by.values()].flatMap(({ s, vals }) => s.map((c) => [[dims[i].g, dims[i].feats, vals.slice().sort()], ...c]));
        };
        return rec(0, []);
      };
      if (cls.reduce((n, c) => n * c.length, 1) > 50000) { NJ.warn.push(`${what}: depends on too much at once (${[...D].join(', ')})`); return null; }
      return { when, D: [...D] };
  }
  const memo = new Map();
  /**
   * A label for each of these rows (undefined: not known) becomes a rule for every state there can be.
   * Gives { base, when(test) }: the label as the app first opens, and the choices for which a test on the label holds.
   */
  NJ.infer = (rows, label, what) => {
    const lab = new Map(); const known = [];
    for (const r of rows) { const l = label(r); if (l !== undefined && l !== null) { lab.set(r, String(l)); known.push(r); } }
    if (!known.length) return null;
    const sig = known.map((r) => r + ':' + lab.get(r)).join(','); if (memo.has(sig)) return memo.get(sig);
    const warned = NJ.warn.length;
    const dev = (r) => G.rows[r].dev; let ref = known[0]; for (const r of known) if (dev(r) < dev(ref)) ref = r;
    const base = lab.get(ref); let R;
    if (known.every((r) => lab.get(r) === base)) R = { base, labels: [base], when: (t) => (t(base) ? [[]] : []), D: [], seen: {} };
    else {
      const parts = new Map(); for (const r of known) { const p = G.rows[r].part; if (!parts.has(p)) parts.set(p, []); parts.get(p).push(r); }
      const each = [];
      for (const [p, rs] of parts) if (rs.some((r) => lab.get(r) !== base)) { const one = settle([ref, ...rs.filter((r) => r !== ref)], lab, base, ref, `${what} (${p})`); if (one) each.push({ p, ...one }); }
      // One part's rule may already say what another part's rows show (they share a group): then once is enough
      const holds = (conj, vec) => conj.every(([, feats, vals]) => vals.includes(feats.map((f) => vec[f]).join('|')));
      const says = (x, vec) => { for (const l of new Set(lab.values())) if (l !== base && x.when((y) => y === l).some((c) => holds(c, vec))) return l; return base; };
      for (let i = each.length - 1; i >= 0 && each.length > 1; i--) if (each.some((x, k) => k !== i && parts.get(each[i].p).every((r) => says(x, G.rows[r].vec) === lab.get(r)))) each.splice(i, 1);
      const labels = [...new Set(lab.values())], D = [...new Set(each.flatMap((x) => x.D))];
      // Things that move independently, and each change this: it is changed if any of them changes it
      let when = each.length === 1 ? each[0].when : (t) => { if (t(base)) throw new Error('asked the wrong way round: ' + what); return each.flatMap((x) => x.when(t)); };
      if (each.length > 1) {
        const by = each.map((x) => new Set(parts.get(x.p).map((r) => lab.get(r)).filter((l) => l !== base)));
        (NJ.multi = NJ.multi || []).push(`${what}: ${each.map((x) => x.p).join(' + ')}`);
        const odd = () => new Set(by.flatMap((b) => [...b])).size > 1;
        // Whether somebody is signed in comes before anything else
        const first = odd() ? each.findIndex((x) => x.p === 'ac') : -1;
        if (first > -1) {
          const ac = each[first], rest = each.filter((x) => x !== ac), free = ac.when((l) => l === base);
          when = (t) => [...ac.when(t), ...rest.flatMap((x) => x.when(t)).flatMap((c) => free.map((f) => [...f, ...c]))];
          by.splice(first, 1);
        }
        if (odd()) NJ.warn.push(`${what}: ${each.map((x) => x.p).join(' and ')} would each make it something else`);
      }
      R = { base, labels, when, D, many: each.length > 1, by: each.map((x) => x.p), seen: Object.fromEntries(D.map((f) => [f, new Set(known.map((r) => G.rows[r].vec[f]))])) };
    }
    R.unsure = NJ.warn.length > warned;
    memo.set(sig, R);
    return R;
  };
  const ids = new Map();
  /** The class that shows an element exactly when the test on the label holds. ('' : always) */
  NJ.cls = (R, test, mode = 'show') => {
    const on = mode !== 'first' && test(R.base); const conj = R.when((l) => test(l) !== on);
    if (!conj.length) return on ? '' : null;
    if (mode === 'first' && conj.some((c) => !c.length)) return 'njf';
    const k = mode + on + JSON.stringify(conj);
    if (!ids.has(k)) { ids.set(k, NJ.formulas.length); NJ.formulas.push({ on, mode, conj }); }
    return (mode === 'show' && !on ? 'njv ' : '') + 'nz' + ids.get(k).toString(36);
  };
  NJ.nav = (feat, val, all) => ({ base: '', when: (t) => { const vals = all.filter((v) => t(v)); return vals.length ? [[['nav', [feat], vals]]] : []; } });

  /* -- Each version, as a tree, made ready -- */
  const words = NJ.words = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const out = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) { if (/\S/.test(n.data) && n.parentElement.getClientRects().length) out.push(n.data); }
    return out.join(' ').replace(/\s+/g, ' ').trim();
  };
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
      // A list to choose from: one chip for each choice
      if (c.kind === 'select') {
        const box = document.createElement('span'); box.className = 'choice njsel';
        for (const [val, text] of c.opts) { const chip = document.createElement('button'); chip.setAttribute('data-njc', c.i); chip.setAttribute('data-opt', val); chip.setAttribute('aria-pressed', String(val === c.val)); chip.textContent = text; box.append(chip); }
        el.replaceWith(box);
      }
      // A switch or a tick that the app remembers: the row is the control, and the mark is drawn (.njon)
      if (c.kind === 'check' && !G.native.includes(c.sig)) {
        const on = el.hasAttribute('checked'), row = el.closest('label') || el.parentElement;
        if (el.closest('.switch')) { if (on && el.nextElementSibling) el.nextElementSibling.classList.add('njon'); el.remove(); }
        else { const m = document.createElement('span'); m.className = 'njck' + (on ? ' njon' : ''); el.replaceWith(m); }
        const s = document.createElement('span'); for (const a of row.attributes) if (a.name !== 'for') s.setAttribute(a.name, a.value);
        s.setAttribute('data-njc', c.i); s.append(...row.childNodes); row.replaceWith(s);
      }
    });
    if (typed) { const f = root.querySelector('.field'); if (f) { const p = document.createElement('p'); p.className = 'meta njhint'; p.textContent = 'Tap-through preview: sample details are filled in for you.'; f.before(p); } }
    return root;
  }

  /* -- Fold versions together -- */
  const fullKey = new WeakMap();
  const attrsKey = (n) => [...n.attributes].filter((a) => a.name !== 'data-njc').map((a) => a.name + '=' + a.value).sort().join('\u0001');
  const shellKey = (n) => (n.nodeType === 3 ? '#t' + n.data : n.nodeType !== 1 ? '#c' : n.tagName + '\u0002' + attrsKey(n));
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
  const slotKey = (n) => (n.nodeType === 3 ? (/\S/.test(n.data) ? '#t' : '_') : n.nodeType !== 1 ? '#c' : n.dataset && n.dataset.k ? 'k' + n.dataset.k : n.id ? '#' + n.id : n.tagName + '.' + (n.classList[0] || ''));
  const ctrlNodes = (n) => (n.nodeType === 1 ? [...(n.hasAttribute('data-njc') ? [n] : []), ...n.querySelectorAll('[data-njc]')] : []);
  const LINED = /(^|\s)(row|fx|lrow|quiz-opt|vote|queue-item|bsq-item)(\s|$)/;      // (blocks whose top line or gap depends on the one before)
  const isFirst = (n) => (n.matches('.bsq-item') ? n.matches('.bsq-h + .bsq-item') : n.parentNode && n.parentNode.firstElementChild === n);
  /** A copy of the first of a group of identical subtrees; its controls know their number in every version. */
  function copyOf(items) {
    const n0 = items[0].node;
    const c = n0.cloneNode(true);
    if (n0.nodeType !== 1) return c;
    const mine = ctrlNodes(c);
    if (mine.length) {
      const lists = items.map((it) => ctrlNodes(it.node));
      mine.forEach((el, j) => { el._k = items.map((it, g) => [it.v, +lists[g][j].getAttribute('data-njc')]); el._src = lists[0][j]; el.removeAttribute('data-njc'); });
    }
    return c;
  }
  /** One place in a container. `dom`: the versions that have the container; `items`: those that have something here. */
  function mergeAt(out, items, dom) {
    const n0 = items[0].node, some = items.length < dom.length;
    if (n0.nodeType !== 1 && n0.nodeType !== 3) return;
    if (n0.nodeType === 3 && items.every((it) => it.node.nodeType === 3 && !/\S/.test(it.node.data))) { out.appendChild(n0.cloneNode()); return; }
    const byShell = new Map();
    for (const it of items) { const k = shellKey(it.node); if (!byShell.has(k)) byShell.set(k, []); byShell.get(k).push(it); }
    const alt = byShell.size > 1 || some; let slot = null;
    for (const same of byShell.values()) {
      const m0 = same[0].node; let el;
      if (m0.nodeType === 3) {
        if (!alt) { out.appendChild(m0.cloneNode()); continue; }
        el = document.createElement('nj-t'); el.textContent = m0.data; el._disp = 'inline';      // (a tag of its own: the app has rules for a span inside this or that)
      } else if (m0.nodeType !== 1) continue;
      else {
        const whole = same.every((it) => keyOf(it.node) === keyOf(m0));
        if (whole) { el = copyOf(same); if (!el._src) el._src = m0; }
        else {
          el = m0.cloneNode(false);
          if (m0.hasAttribute('data-njc')) { el._k = same.map((it) => [it.v, +it.node.getAttribute('data-njc')]); el.removeAttribute('data-njc'); }
          el._src = m0;
          inside(el, same);
        }
        if (alt || out._mixed || m0.matches('.bsq-item')) { const f = same.filter((it) => isFirst(it.node)).map((it) => it.v); if (f.length && out.firstElementChild && (out.classList.contains('stack') || LINED.test(m0.getAttribute('class') || ''))) el._first = [same.map((it) => it.v), f]; }
      }
      if (alt) { NJ.stat.parts++; el._part = [dom, same.map((it) => it.v)]; (slot = slot || { of: [] }).of.push(el); el._slot = slot; }
      out.appendChild(el);
    }
  }
  /** What is inside a container, for all the versions of it: line the children up, then merge place by place. */
  function inside(el, items) {
    const dom = items.map((it) => it.v);
    const lists = items.map((it) => [...it.node.childNodes].filter((n) => n.nodeType === 1 || n.nodeType === 3));
    const names = lists.map((l) => l.map(slotKey).join('\n'));
    if (names.every((n) => n === names[0])) { lists[0].forEach((_, k) => mergeAt(el, items.map((it, g) => ({ v: it.v, node: lists[g][k] })), dom)); return; }
    el._mixed = true;
    let line = [];                 // [{ key, at: Map(version number -> node), fulls:Set }]
    const done = new Map();
    items.forEach((it, g) => {
      const L = lists[g]; const sig = L.map(keyOf).join(',');
      if (done.has(sig)) { const where = done.get(sig); L.forEach((n, k) => { where[k].at.set(it.v, n); }); return; }
      // The best match of this version's children with the line so far
      const n = line.length, m = L.length, S = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
      const fit = (i, j) => (line[i].key !== slotKey(L[j]) ? 0 : line[i].fulls.has(keyOf(L[j])) ? 3 : line[i].key[0] === 'k' ? 3 : line[i].key === '_' ? .1 : 1);
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) { const f = fit(i, j); S[i][j] = Math.max(S[i + 1][j], S[i][j + 1], f ? f + S[i + 1][j + 1] : 0); }
      const next = []; const where = []; let i = 0, j = 0;
      while (i < n || j < m) {
        const f = i < n && j < m ? fit(i, j) : 0;
        if (f && S[i][j] === f + S[i + 1][j + 1]) { line[i].at.set(it.v, L[j]); line[i].fulls.add(keyOf(L[j])); next.push(line[i]); where[j] = line[i]; i++; j++; } else if (i < n && (j >= m || S[i][j] === S[i + 1][j])) next.push(line[i++]);
        else { const s = { key: slotKey(L[j]), at: new Map([[it.v, L[j]]]), fulls: new Set([keyOf(L[j])]) }; next.push(s); where[j] = s; j++; }
      }
      line = next; done.set(sig, where);
    });
    for (const s of line) mergeAt(el, [...s.at].map(([v, node]) => ({ v, node })), dom);
  }
  /** Fold the versions [{ v, html, ctrls }] into one tree; styles are read with each version in place. */
  function fold(versions, mount, texts) {
    const roots = versions.map((x) => ({ v: x.v, node: prep(x.html, x.ctrls) }));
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
    if (roots.length === 1) out.append(...copyOf(roots).childNodes); else inside(out, roots);
    // How each marked element is laid out, read from the version it came from
    const want = new Map();
    for (const el of out.querySelectorAll('*')) if (el._src) { let r = el._src; while (r.parentNode) r = r.parentNode; if (!want.has(r)) want.set(r, []); want.get(r).push(el); }
    for (const [r, els] of want) {
      mount.appendChild(r);
      for (const el of els) { const cs = getComputedStyle(el._src); el._disp = cs.display; el._pos = cs.position; }
      r.remove();
    }
    return out;
  }

  /* -- Controls -- */
  function retag(el, tag, drop) {
    const n = document.createElement(tag);
    for (const a of el.attributes) if (!drop.test(a.name)) n.setAttribute(a.name, a.value);
    // What it was, for the looks a browser gives that tag by itself (a button centres, a link is underlined)
    // (one that the app lays out itself keeps that; only a plain button puts what it holds in its middle)
    if (el.tagName === 'BUTTON') {
      const flow = el.hasAttribute('data-njflow');
      n.classList.add(/flex|grid/.test(el._disp || '') ? 'njown' : flow ? 'njstack' : 'njrow');
      if (!flow) el._disp = { block: 'flex', 'inline-block': 'inline-flex' }[el._disp] || el._disp;
    } else if (el.tagName === 'A') n.classList.add('njtext');
    n.append(...el.childNodes);
    for (const k of ['_k', '_src', '_disp', '_pos', '_part', '_first', '_slot']) if (el[k] !== undefined) n[k] = el[k];
    if (n._slot) n._slot.of[n._slot.of.indexOf(el)] = n;
    el.replaceWith(n);
    return n;
  }
  const DROP = /^(href|type|disabled|data-act|data-njc|data-njflow|data-opt|data-close|target|rel|name|value|for)$/;
  const label = NJ.label = (to, cls, name) => { NJ.stat.labels++; return `<label class="${('njl ' + (cls || '')).trim()}" for="${to}"${name ? ` aria-label="${esc(name)}"` : ''}></label>`; };
  /** The labels that take a tap where R says, for each of its answers. */
  NJ.targets = (R, D, name) => {
    let h = ''; const under = (c, x) => (c ? `<span class="njw ${c}">${x}</span>` : x);
    for (const l of R.labels) {
      if (/^[qtTx]$/.test(l)) continue;
      const c = NJ.cls(R, (x) => x === l); if (c === null) continue;
      // (twice, for a message or a section that is asked for again: the second is on top once the first was used)
      if (l[0] === 'S') h += under(c, label(G.says[+l.slice(1)][0], 'njs1', name) + label(G.says[+l.slice(1)][1], 'njs2', name));
      // A section of this screen: the same, whichever way the screen was reached, so that Back still leads there
      else if (l[0] === 'J') h += under(c, D.jumps[l.slice(2)].map((j) => under(D.froms.length > 1 ? NJ.cls(NJ.nav('from', '', D.froms), (x) => x === j.from) : '', label(j.ids[0], 'njj1', name) + label(j.ids[1], 'njj2', name))).join(''));
      else h += label(l, c, name);
    }
    return h;
  };
  NJ.wire = (tree, D, rowsOf) => {
    const groups = new Map();
    for (const el0 of [...tree.querySelectorAll('*')].filter((e) => e._k)) {
      let el = el0; NJ.stat.controls++;
      const opt = el.getAttribute('data-opt'), c0 = D.versions[el._k[0][0]].ctrls[el._k[0][1]], kind = c0.kind, what = `${D.what}: “${opt || c0.text}”`;
      if (kind === 'ext') { el.setAttribute('rel', 'noopener'); continue; }
      if (kind === 'text') continue;
      if (kind === 'off') { el = retag(el, 'span', DROP); el.classList.add('njb'); el.setAttribute('aria-disabled', 'true'); continue; }
      const idx = new Map(el._k); const rows = [];
      for (const v of idx.keys()) for (const r of rowsOf[v]) rows.push(r);
      const R = NJ.infer(rows, (r) => { const o = D.outs[D.outOf[r]][idx.get(D.verOf[r])]; return o && typeof o === 'object' ? o[opt] : o; }, what);
      if (!R) { NJ.warn.push(`${what}: what it does was never recorded`); el = retag(el, 'span', DROP); el.classList.add('njb', 'njq'); continue; }
      if (R.D.length) {
        const covered = (v) => D.view && (v.sh !== '-' || Object.keys(v).some((k) => /_s$/.test(k) && v[k] !== '-'));       // (a sheet lies over the screen: nothing on it can be tapped)
        const lost = rows.filter((r) => { if (covered(G.rows[r].vec)) return false; const o = D.outs[D.outOf[r]][idx.get(D.verOf[r])]; return (o === undefined || o === null) && R.D.some((f) => !R.seen[f].has(G.rows[r].vec[f])); });
        if (lost.length) NJ.warn.push(`${what}: not known in ${lost.length} states, such as ${R.D.map((f) => f + '=' + G.rows[lost[0]].vec[f]).join(' ')}`);
      }
      const acts = R.labels.filter((l) => !/^[qtT]$/.test(l)), toggles = R.labels.filter((l) => /^[tT]$/.test(l));
      if (acts.length && toggles.length) NJ.warn.push(`${what}: sometimes its own mark, sometimes more`);
      if (el.tagName === 'INPUT') { el.removeAttribute('data-act'); el.setAttribute('form', 'njform'); NJ.stat.native++; continue; }     // a tick the browser keeps by itself
      if (R.labels.includes('x')) { el.setAttribute('type', 'reset'); el.setAttribute('form', 'njform'); el.removeAttribute('data-act'); NJ.stat.native++; continue; }
      if (!acts.length && toggles.length) {
        // Only its own mark moves: a hidden tick box or radio button holds it
        const input = document.createElement('input'), multi = toggles.includes('T'); input.className = 'njt'; input.id = 'u' + (NJ.uid++).toString(36); input._keep = true; input.setAttribute('form', 'njform');
        input.type = multi ? 'checkbox' : 'radio';
        if (!multi) { const p = el.parentElement; if (!groups.has(p)) groups.set(p, 'g' + (NJ.uid++).toString(36)); input.name = groups.get(p); }
        if (el.getAttribute('aria-pressed') === 'true' || el.getAttribute('aria-selected') === 'true') input.setAttribute('checked', '');
        el = retag(el, 'label', DROP); el.setAttribute('for', input.id); el.classList.add('njb');
        el.removeAttribute('aria-pressed'); el.removeAttribute('aria-selected');
        el.before(input); NJ.stat.native++;
        continue;
      }
      if (!acts.length) { el = retag(el, 'span', DROP); el.classList.add('njb', 'njq'); NJ.stat.inert++; continue; }
      const plain = R.labels.length === 1 && !/^[SJ]/.test(acts[0]);
      el = retag(el, plain ? 'label' : 'span', DROP); el.classList.add('njb');
      if (plain) { el.setAttribute('for', acts[0]); NJ.stat.labels++; continue; }
      if (el._pos === 'static') el.classList.add('njp');
      el.insertAdjacentHTML('beforeend', NJ.targets(R, D, kind === 'check' ? c0.text : ''));
      el._quiet = R;
    }
  };
  /** Turn the notes on the folded tree into classes, and tidy what scripts needed and a page does not. */
  NJ.finish = (tree, D, rowsOf) => {
    const rowsFor = (vs) => vs.flatMap((v) => rowsOf[v]);
    const add = (el, c) => { if (c) el.classList.add(...c.split(' ')); };
    for (const el of tree.querySelectorAll('*')) {
      if (el._part) {
        const [dom, set] = el._part, S = new Set(set);
        // Several that take the same place are one question, "which of them?", so that never two show at once
        const slot = el._slot;
        if (slot.of.length > 1 && slot.R === undefined) {
          const of = new Map(); slot.of.forEach((x, k) => x._part[1].forEach((v) => of.set(v, k))); const n = NJ.warn.length;
          const one = NJ.infer(rowsFor(dom), (r) => (of.has(D.verOf[r]) ? of.get(D.verOf[r]) : '-'), D.what);
          NJ.warn.length = n; slot.R = one && !one.unsure ? one : null; const k = slot.R ? 'joint' : 'apart'; NJ.stat[k] = (NJ.stat[k] || 0) + 1;
        }
        const nth = String(slot.of.indexOf(el));
        const R = slot.R || NJ.infer(rowsFor(dom), (r) => (S.has(D.verOf[r]) ? 1 : 0), `${D.what}: “${(el.textContent.trim() || el.getAttribute('class') || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 50)}”`);
        const c = R && NJ.cls(R, (l) => l === (slot.R ? nth : '1')); add(el, c === null ? 'njv' : c);
        // Two that take the same place, each for a reason of its own, would both show when both reasons hold
        if (R && !slot.R && R.base === '0') { const b = (R.by || []).join('+'); const other = el._slot.of.find((x) => x._by !== undefined && x._by !== b); if (other) NJ.warn.push(`${D.what}: “${el.textContent.trim().slice(0, 40)}” (${b}) and “${other.textContent.trim().slice(0, 40)}” (${other._by}) can show together`); el._by = b; }
        if (el._disp && el._disp !== 'block' && /njv/.test(c || '')) el.style.setProperty('--d', el._disp);
      }
      if (el._first) {
        const [dom, set] = el._first, S = new Set(set);
        if (S.size === dom.length) el.classList.add('njf');
        else {
          const R = NJ.infer(rowsFor(dom), (r) => (S.has(D.verOf[r]) ? 1 : 0), `${D.what}: first in its list`);
          if (R.many && R.base === '1') { el.classList.add('njf'); add(el, NJ.cls(R, (l) => l === '1', el.parentElement.classList.contains('stack') ? 'gap' : 'line')); } else add(el, NJ.cls(R, (l) => l === '1', 'first'));
        }
      }
      // Where a tap that leads to this section comes to rest: its start. (Not the section itself: one taller
      // than the phone may rest anywhere along its length.)
      if (D.jumps && D.jumps[el.id]) { const i = document.createElement('i'); i.className = 'njat'; el.prepend(i); }
    }
    // A label must find its own box, in its own version
    tree.querySelectorAll('label[for]').forEach((l) => {
      const id = l.getAttribute('for');
      if (/^r[0-9a-z]+$/.test(id) || l.classList.contains('njl') || l.previousElementSibling && l.previousElementSibling.id === id && l.previousElementSibling._keep) return;
      let t = null;
      for (let a = l.parentElement; a && !t; a = a.parentElement) t = [...a.querySelectorAll('[id]')].find((x) => x.id === id) || null;
      if (t) { const nid = 'f' + (NJ.uid++).toString(36); t.id = nid; t._keep = true; l.setAttribute('for', nid); } else l.removeAttribute('for');
    });
    tree.querySelectorAll('[id]').forEach((e) => { if (!e._keep && !(D.jumps && D.jumps[e.id])) e.removeAttribute('id'); });
    tree.querySelectorAll('[data-k],[data-autofocus],[data-njc],[data-njflow]').forEach((e) => { for (const a of ['data-k', 'data-autofocus', 'data-njc', 'data-njflow']) e.removeAttribute(a); });
  };
  /** A folded, wired and finished surface: a screen, or what is in a sheet. */
  NJ.surface = (D, mount) => {
    const rowsOf = D.versions.map(() => []); D.verOf.forEach((v, r) => { if (v >= 0) rowsOf[v].push(r); });
    const texts = []; const tree = fold(D.versions.map((x, v) => ({ v, html: x.html, ctrls: x.ctrls })), mount, texts);
    NJ.wire(tree, D, rowsOf); NJ.finish(tree, D, rowsOf);
    return { tree, texts, rowsOf };
  };
};

/* One screen */
const SCREEN = (D) => {
  const NJ = window.NJ, host = document.getElementById('v-' + D.view), { esc } = NJ;
  host.style.display = 'block';
  const { tree, texts } = NJ.surface(D, host);
  host.style.display = '';
  const lab = (cls, target, inner, label) => `<label class="${cls}" for="${target}"${label ? ` aria-label="${esc(label)}"` : ''}>${inner}</label>`;
  // Back leads to the screen this one was opened from
  let back = '';
  if (D.back.length === 1) back = lab('iconbtn', D.back[0].to, D.chrome.backIcon, 'Back');
  else if (D.back.length) { const N = NJ.nav('from', '', D.froms); back = `<span class="iconbtn njb njp">${D.chrome.backIcon}${D.back.map((b) => NJ.label(b.to, NJ.cls(N, (x) => x === b.from), 'Back')).join('')}</span>`; }
  const bar = `<header class="appbar ${esc(D.bar.cls.replace(/\b(top|named|sub)\b/g, '').replace(/\s+/g, ' ').trim())}${D.view === 'home' ? '' : ' named'}${back ? ' sub' : ''}">${back}<div class="title">${D.bar.title}</div>${D.chrome.pill}`
    + (D.bell ? lab('iconbtn', D.bell, D.chrome.bell, 'Notifications') : `<span class="iconbtn">${D.chrome.bell}</span>`) + (D.me ? lab('iconbtn', D.me, D.chrome.avatar, 'Profile and privacy') : `<span class="iconbtn">${D.chrome.avatar}</span>`) + '</header>';
  const tabs = `<nav class="tabbar njtabs" aria-label="Primary"><div class="tabs">${D.chrome.tabs.map((t) => `<label class="tab"${t.id === D.view ? '' : ` for="${D.tabs[t.id]}"`}${t.id === D.tab ? ' aria-current="page"' : ''}>${t.html}</label>`).join('')}</div></nav>`;
  const top = D.back.length ? '<i class="njat njtp"></i>' : '';
  return { html: `<div class="njpane${top ? ' njsub' : ''}">${top}${bar}${D.offline}${tree.innerHTML}</div>${tabs}`, texts };
};
/* One sheet */
const SHEET = (D) => {
  const NJ = window.NJ, { esc } = NJ;
  const host = document.getElementById('v-home'); host.style.display = 'block';
  const box = document.createElement('div'); box.className = 'sheet'; box.style.cssText = 'position:static;transform:none;display:block';
  const mount = document.createElement('div'); mount.className = 'sheet-body'; box.appendChild(mount); host.appendChild(box);
  const { tree, texts } = NJ.surface(D, mount);
  box.remove(); host.style.display = '';
  const rows = D.verOf.map((v, r) => (v >= 0 ? r : -1)).filter((r) => r >= 0);
  const R = NJ.infer(rows, (r) => D.closes[r], `${D.what}: Close`);
  const shut = NJ.targets(R, D, '');
  return { html: `<div class="njsh ${D.cls}"><div class="sheet-scrim njb">${shut}</div><div class="sheet" role="dialog" aria-label="${esc(D.title)}"><div class="grab" aria-hidden="true"><span></span></div>`
    + `<div class="sheet-head"><h2 class="h3">${esc(D.title)}</h2><span class="iconbtn njb njp">${D.chrome.closeIcon}${NJ.targets(R, D, 'Close')}</span></div><div class="sheet-body"><i class="njat njtp"></i>${tree.innerHTML}</div></div></div>`, texts };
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

/** Class names and ids in the page or its styles that are the same but for capital letters. */
function sameButForCase(html) {
  const names = { class: new Map(), id: new Map() };
  const add = (kind, n) => { const k = n.toLowerCase(); if (!names[kind].has(k)) names[kind].set(k, new Set()); names[kind].get(k).add(n); };
  const bare = html.replace(/;base64,[A-Za-z0-9+/=]+/g, '');
  for (const m of bare.matchAll(/ class="([^"]*)"/g)) for (const n of m[1].split(/\s+/)) if (n && !/[$<{]/.test(n)) add('class', n);
  for (const m of bare.matchAll(/ id="([^"$<{]+)"/g)) add('id', m[1]);
  for (const st of bare.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
    const css = st[1].replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{[^{}]*\}/g, '{}');       // selectors only
    for (const m of css.matchAll(/\.([A-Za-z_][\w-]*)/g)) add('class', m[1]);
    for (const m of css.matchAll(/#([A-Za-z_][\w-]*)/g)) add('id', m[1]);
  }
  return Object.values(names).flatMap((m) => [...m.values()].filter((v) => v.size > 1).map((v) => [...v].join(' / ')));
}

async function compile(src, map, { verbose = false } = {}) {
  const V0 = { ...map.V0, mc: 'men.fixtures', from: '', at: '' };
  const rows = map.rows.map((r) => { const vec = { ...V0, ...r.vec, mc: r.vec.team ? r.vec.team + '.' + r.vec.tab : V0.mc }; delete vec.team; delete vec.tab; return { ...r, vec, dev: Object.keys(V0).filter((f) => vec[f] !== V0[f]).length }; });
  const groups = { nav: ['view', 'mc', 'from', 'at'], ...GROUPS }; V0.view = 'home'; rows.forEach((r) => { r.vec.view = 'home'; });
  const valueOf = (g, v) => groups[g].map((f) => v[f]).join('|');
  const known = {}; for (const g in GROUPS) known[g] = new Set(rows.map((r) => valueOf(g, r.vec)));

  const browser = await chromium.launch();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p1-static-'));
  const light = path.join(tmp, 'light.html');
  fs.writeFileSync(light, src.replace(/url\(data:(?:image|font)\/[a-z0-9+-]+;base64,[^)]+\)/g, 'none'));

  // Where "back" and the tabs lead: ask the running app
  const ctx1 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  // (signed in to the sample account, as the recording is, so the header shows the same)
  await ctx1.addInitScript((T0) => { try { if (!localStorage.getItem('pirates-one:v1')) localStorage.setItem('pirates-one:v1', JSON.stringify({ account: { name: 'Spoko', email: '', id: 'SUP-7K2MQ', created: T0 } })); } catch (_) { /* nothing stored */ } }, map.T0);
  const p1 = await ctx1.newPage();
  const way = {};
  for (const v of map.views) {
    await p1.goto(`file://${light}?${v}#${v}`);
    way[v] = await p1.evaluate(() => {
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

  /* The radio buttons: one for each value of each set, made when something leads to it. One that also says
     something as it is chosen is a button of its own. */
  const radios = new Map();
  const radio = (g, value, say = '') => { const k = g + '\n' + value + '\n' + say; if (!radios.has(k)) radios.set(k, { id: 'r' + radios.size.toString(36), g, value, say }); return radios.get(k).id; };
  for (const g in groups) radio(g, valueOf(g, V0));                    // (the app as it first opens)
  const navTo = (view, { mc = V0.mc, from = '', at = '' } = {}) => { const p = way[view].parent; return radio('nav', [view, view === 'match' ? mc : V0.mc, p && from !== p && from !== view ? from : '', at].join('|')); };
  map.views.forEach((v) => navTo(v));
  const says = []; const sayAt = new Map(); const say = (t) => { if (!sayAt.has(t)) { sayAt.set(t, says.length); says.push([radio('say', '1|' + t, t), radio('say', '2|' + t, t)]); } return 'S' + sayAt.get(t); };

  /* What every control leads to, in every state. What was not tapped is known from where it was: a control
     does the same to its own set whatever the others hold. */
  const memo = new Map(), plain = new Map(); const problems = [];
  const mk = (c, val) => c.sig + '|' + (val === undefined ? '' : val);
  const eachOut = (T, ctrls, fn) => { for (const i in T) { const c = ctrls[i]; if (!c) continue; if (T[i].sel) for (const val in T[i].sel) fn(T[i].sel[val], c, val); else fn(T[i], c); } };
  for (const r of rows) for (const [T, ctrls, sheet] of [...Object.keys(r.T).map((v) => [r.T[v], (r.views[v] || map.base[v]).ctrls]), ...(r.sheet ? [[r.TS, r.sheet.ctrls, 1]] : [])]) eachOut(T, ctrls, (o, c, val) => {
    if (c.tied || (c.asks && r.vec.ac === '0')) return;
    if (o.set) { const k = mk(c, val); if (!memo.has(k)) memo.set(k, { g: o.set.g, by: new Map() }); const m = memo.get(k); if (m.g === o.set.g) m.by.set(valueOf(m.g, r.vec), o); } else if (r === rows[0] && !sheet) plain.set(mk(c, val), o);
  });
  const known1 = (row, T, c, val) => {
    const t = T && T[c.i]; const o = t && (val === undefined ? t : t.sel && t.sel[val]); const inst = INSTEAD.find(([act, when]) => act === c.act && when(row.vec));
    if (inst) return { say: inst[2] };
    if (o) return o;
    if (c.act === 'resetGo') return { reset: 1 };
    if (c.asks && row.vec.ac === '0') return null;       // (not tapped in this state)
    const m = memo.get(mk(c, val)); if (m) return m.by.get(valueOf(m.g, row.vec));
    return plain.get(mk(c, val));
  };
  const froms = {}, jumps = {}; for (const v of map.views) { froms[v] = new Set(['']); jumps[v] = new Set(); }
  const has = (view, at) => (map.html[map.base[view].h] || '').includes(`id="${at}"`);
  const keyOut = (o, view, cur) => {
    if (!o) return null;
    if (o.reset) return 'x'; if (o.quiet) return 'q'; if (o.toggle) return o.multi ? 'T' : 't';
    if (o.set) {
      // A choice made in a form or a reason belongs to the sheet that is open, and to no other
      if (STICKY.has(o.set.g)) { const open = Object.keys(DESK).find((n) => cur[n + '_s'] !== '-'); if (!open || !DESK[open].includes(o.set.g)) problems.push(`a choice in the sheet of ${open || 'nothing'} changes ${o.set.g}`); }
      if (!known[o.set.g].has(o.set.value)) return say(STOPS);
      if (o.set.value === valueOf(o.set.g, cur)) return o.say ? say(o.say) : 'q';
      return radio(o.set.g, o.set.value, o.say || '');
    }
    if (o.nav) {
      const n = o.nav; if (n.at && !has(n.view, n.at)) delete n.at;
      if (n.view === view && view !== 'match') { if (!n.at) return 'q'; jumps[view].add(n.at); return 'J:' + n.at; }
      if (n.at) jumps[n.view].add(n.at);
      const p = way[n.view].parent; if (p && view !== p && view !== n.view) froms[n.view].add(view);
      return navTo(n.view, { mc: n.team ? n.team + '.' + n.tab : V0.mc, from: view, at: n.at || '' });
    }
    return o.say ? say(o.say) : 'q';
  };
  const outsOf = (row, T, ctrls, view) => ctrls.map((c) => {
    if (c.kind === 'ext' || c.kind === 'text' || c.kind === 'off') return null;
    if (c.kind === 'file') return say(NO_FILES);
    if (c.kind === 'select') return Object.fromEntries(c.opts.map(([val]) => [val, val === c.val ? 'q' : keyOut(known1(row, T, c, val), view, row.vec)]));
    return keyOut(known1(row, T, c), view, row.vec);
  });
  const table = () => { const list = [], at = new Map(); return { list, put: (x) => { const k = JSON.stringify(x); if (!at.has(k)) { at.set(k, list.length); list.push(x); } return at.get(k); } }; };

  // Every surface: the versions of it there are, the version each state shows, and what its controls do there
  const surfaces = [];
  for (const view of map.views) {
    const S = { view, what: view, versions: [], verOf: [], outOf: [] }; const at = new Map(), outs = table();
    for (const r of rows) { const x = r.views[view] || map.base[view]; if (!at.has(x.h)) { at.set(x.h, S.versions.length); S.versions.push({ h: x.h, html: map.html[x.h], ctrls: x.ctrls }); } S.verOf.push(at.get(x.h)); S.outOf.push(outs.put(outsOf(r, r.T[view], x.ctrls, view))); }
    S.outs = outs.list; surfaces.push(S);
  }
  const sheetKind = (vec) => { if (vec.sh !== '-') return 'sh=' + vec.sh; const f = Object.keys(vec).find((k) => /_s$/.test(k) && vec[k] !== '-'); return f + '=' + vec[f]; };
  const fams = new Map();
  rows.forEach((r, n) => { if (r.sheet) { const k = sheetKind(r.vec); if (!fams.has(k)) fams.set(k, []); fams.get(k).push(n); } });
  const sheets = [];
  for (const [kind, ns] of fams) {
    const S = { kind, what: `sheet “${rows[ns[0]].sheet.title}”`, title: rows[ns[0]].sheet.title, versions: [], verOf: rows.map(() => -1), outOf: rows.map(() => -1), closes: {} }; const at = new Map(), outs = table();
    if (ns.some((n) => rows[n].sheet.title !== S.title)) problems.push(`${S.what}: more than one title`);
    for (const n of ns) { const x = rows[n].sheet; if (!at.has(x.h)) { at.set(x.h, S.versions.length); S.versions.push({ h: x.h, html: map.html[x.h], ctrls: x.ctrls }); } S.verOf[n] = at.get(x.h); S.outOf[n] = outs.put(outsOf(rows[n], rows[n].TS, x.ctrls, '')); S.closes[n] = keyOut(rows[n].TS.X, '', rows[n].vec); }
    S.outs = outs.list; sheets.push(S);
  }
  // The header's own links count too: the bell and the picture lead to their screens from everywhere
  for (const v of map.views) for (const t of ['notifications', 'profile']) if (v !== t && way[t].parent !== v) froms[t].add(v);
  // (a link to a section works from every way in, and twice)
  const jumpTo = (view) => Object.fromEntries([...jumps[view]].map((at) => [at, [...froms[view]].map((from) => ({ from, ids: ['1', '2'].map((n) => radio('nav', [view, V0.mc, from, at + ':' + n].join('|'))) }))]));
  // Links from other screens to a section use the first of the two
  const secs = [...new Set(Object.values(jumps).flatMap((s) => [...s]))];

  // The folding is done in a page with the app's own styles and no scripts
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  const page = await ctx2.newPage(); page.on('crash', () => { throw new Error('the page that folds the screens ran out of memory'); });
  await page.goto('file://' + light);
  const native = new Set(); for (const r of rows) for (const [T, ctrls] of [...Object.keys(r.T).map((v) => [r.T[v], (r.views[v] || map.base[v]).ctrls]), ...(r.sheet ? [[r.TS, r.sheet.ctrls]] : [])]) eachOut(T, ctrls, (o, c) => { if (c.kind === 'check' && o.toggle) native.add(c.sig); });
  await page.evaluate(TOOLS, { V0, groups, sticky: [...STICKY], says, native: [...native], rows: rows.map((r) => ({ vec: r.vec, part: r.part, dev: r.dev })) });

  const html = {}, reads = {}, sheetsHtml = []; const fallen = []; const T1 = Date.now();
  const tabs = Object.fromEntries(chrome.tabs.map((t) => [t.id, navTo(t.id)]));
  const off = rows.find((r) => r.off);
  for (const S of surfaces) {
    const v = S.view, p = way[v].parent;
    const D = { ...S, closes: undefined, chrome, bar: map.bars[v], tab: way[v].tab, tabs, jumps: jumpTo(v), froms: [...froms[v]],
      back: p ? [...froms[v]].map((from) => ({ from, to: navTo(from || p, { from: from && froms[from].has('home') ? 'home' : '' }) })) : [], bell: v === 'notifications' ? '' : navTo('notifications', { from: v }), me: v === 'profile' ? '' : navTo('profile', { from: v }),
      offline: off ? `<div class="njv nzoff">${chrome.offline.replace('__TEXT__', off.off.replace(/&/g, '&amp;').replace(/</g, '&lt;'))}</div>` : '' };
    const t = Date.now(); const r = await page.evaluate(SCREEN, D); html[v] = r.html; reads[v] = r.texts;
    if (verbose) console.log(`  ${v.padEnd(14)} ${String(S.versions.length).padStart(4)} versions, ${(r.html.length / 1024).toFixed(0).padStart(5)} KB, ${((Date.now() - t) / 1000).toFixed(1)} s`);
  }
  sheets.forEach((S, n) => { S.cls = 'nq' + n.toString(36); });
  for (const S of sheets) { const r = await page.evaluate(SHEET, { ...S, chrome }); sheetsHtml.push(r.html); S.reads = r.texts; }
  const { formulas, warn, stat, multi } = await page.evaluate(() => { const { formulas, warn, stat, multi } = window.NJ; return { formulas, warn, stat, multi }; });
  if (verbose) console.log(`  ${sheets.length} sheets, ${(sheetsHtml.join('').length / 1024).toFixed(0)} KB; folded in ${((Date.now() - T1) / 1000).toFixed(0)} s`);
  const twins = await page.evaluate(TWINS);
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });

  /* Only the radio buttons something leads to, and the ones the app opens with */
  const all = [...radios.values()]; const body = Object.values(html).join('') + sheetsHtml.join('');
  const led = new Set([...body.matchAll(/ for="(r[0-9a-z]+)"/g)].map((m) => m[1]));
  const V0id = new Set(Object.keys(groups).map((g) => radio(g, valueOf(g, V0))));
  const order = ['nav', ...Object.keys(GROUPS), 'say'];
  const kept = all.filter((r) => led.has(r.id) || V0id.has(r.id)).sort((a, b) => order.indexOf(a.g) - order.indexOf(b.g));
  const facts = (r) => { const p = r.value.split('|'); return Object.fromEntries((groups[r.g] || []).map((f, i) => [f, p[i]])); };
  kept.forEach((r) => { r.f = facts(r); r.cls = new Set(); });

  /* The rules. A choice of several buttons gets a class of its own on each of them. */
  const rules = []; const sets = new Map(); const nth = Object.fromEntries(kept.map((r, i) => [r.id, i]));
  const pick = (g, test) => {        // the selector for "one of these is chosen"; '' : always, null : never
    const mine = kept.filter((r) => r.g === g), on = mine.filter(test);
    if (!on.length) return null; if (on.length === mine.length) return '';
    if (on.length === 1) return '#' + on[0].id;
    const k = on.map((r) => r.id).join(); if (!sets.has(k)) { const c = 'ny' + sets.size.toString(36); sets.set(k, c); on.forEach((r) => r.cls.add(c)); }
    return '.' + sets.get(k);
  };
  const SHOW = 'display:var(--d,block)!important', HIDE = 'display:none!important', FIRST = 'margin-top:0!important;border-top:0!important', NEXT = { gap: 'margin-top:var(--gap,12px)!important', line: 'border-top:1px solid var(--line)!important' };
  formulas.forEach((F, n) => {
    const c = '.nz' + n.toString(36); const sels = [];
    for (const conj of F.conj) {
      const at = conj.map(([g, feats, vals]) => [order.indexOf(g), pick(g, (r) => vals.includes(feats.map((f) => r.f[f]).join('|')))]);
      if (at.some(([, s]) => s === null)) continue;
      const on = at.filter(([, s]) => s).sort((a, b) => a[0] - b[0]).map(([, s]) => s + ':checked~');
      sels.push(on.length ? `${on.join('')}* ${c}` : c + c);
    }
    if (sels.length) rules.push(`${sels.join(',')}{${F.mode === 'show' ? (F.on ? HIDE : SHOW) : NEXT[F.mode] || FIRST}}`);
  });
  for (const v of map.views) { const s = pick('nav', (r) => r.f.view === v); if (s) rules.push(`${s}:checked~#v-${v}{display:block}`); }
  sheets.forEach((S) => { const [f, x] = S.kind.split('='); const g = Object.keys(GROUPS).find((k) => GROUPS[k].includes(f)); const s = pick(g, (r) => r.f[f] === x); if (s) rules.push(`${s}:checked~.${S.cls}{display:block}`); });
  { const s = pick('of', (r) => r.f.of === '1'); if (s) rules.push(`${s}:checked~* .nzoff{${SHOW}}`); }
  secs.forEach((at) => { for (const n of ['1', '2']) { const s = pick('nav', (r) => r.f.at === (n === '1' ? at + ':1' : at + ':2') || (n === '1' && r.f.at === at)); if (s) rules.push(`${s}:checked~* #${at}>.njat{animation:njland${n} .3s!important}`); } });
  // Messages: a box for each set and message. (Two for one that can follow itself, so that it shows again.)
  const boxes = []; const boxOf = new Map();
  for (const r of kept) if (r.say) { const k = r.g === 'say' ? r.id : r.g + '\n' + r.say; if (!boxOf.has(k)) { boxOf.set(k, boxes.length); boxes.push({ say: r.say, ids: [] }); } boxes[boxOf.get(k)].ids.push(r.id); }
  const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  boxes.forEach((b, n) => { b.cls = 'nx' + n.toString(36); const s = pick(kept[nth[b.ids[0]]].g, (r) => b.ids.includes(r.id)); rules.push(`${s}:checked~.njxs .${b.cls}{display:block}`); });
  const css = `<style id="nj-css">\n${rules.join('\n')}\n${twins}\n</style>`;

  const radioHtml = kept.map((r) => { const at = r.f && r.f.at; const c = ['njr', ...(r.g === 'nav' ? [at ? (/:2$/.test(at) ? 'njj njja' : 'njj') : ''] : r.g === 'say' && r.value[0] === '1' ? ['njsa'] : []), ...r.cls].filter(Boolean).join(' '); return `<input class="${c}" type="radio" name="n-${r.g}" id="${r.id}" form="njform"${V0id.has(r.id) ? ' checked' : ''}>`; }).join('');
  const lead = `<form id="njform"></form>${radioHtml}`;
  const tail = `${sheetsHtml.join('')}<div class="njxs"><div class="toast njx njxj1">It is on this screen. Scroll to find it.</div><div class="toast njx njxj2">It is on this screen. Scroll to find it.</div>${boxes.map((b) => `<div class="toast njx ${b.cls}" role="status">${attr(b.say)}</div>`).join('')}</div>`;

  let out = src; const spots = sections(src);
  const end = out.lastIndexOf('</main>'); out = out.slice(0, end) + `<!--nj-->${tail}<!--/nj-->` + out.slice(end);
  for (const s of spots.reverse()) out = out.slice(0, s.start) + html[s.view] + out.slice(s.end);
  const mainAt = out.indexOf('>', out.indexOf('<main', out.indexOf('<body'))) + 1; out = out.slice(0, mainAt) + `<!--nj-->${lead}<!--/nj-->` + out.slice(mainAt);
  out = out.replace('</head>', css + '\n</head>');
  const clash = sameButForCase(out);
  if (clash.length) throw new Error('names that differ only by capitals (one name in a viewer that opens the page in quirks mode): ' + clash.join(', '));
  if (problems.length) throw new Error(problems.join('; '));

  /* For the tests: the choices that make each state, and what it should read as.
     (T0: the moment the recording was made at, so a test can hold the running app at the same one) */
  const idOf = {}; for (const r of kept) { idOf[r.g] = idOf[r.g] || {}; if (!idOf[r.g][r.value] || r.say) idOf[r.g][r.value] = r.id; }
  const check = { T0: map.T0, V0, groups, start: V0id.size && [...V0id], nav: Object.fromEntries(map.views.map((v) => [v, navTo(v)])), radios: kept.map((r) => ({ id: r.id, g: r.g, value: r.value, say: r.say })), way, sections: secs, reads, from: Object.fromEntries(surfaces.map((S) => [S.view, S.versions.map((x) => x.h)])), offline: off ? off.off : '', rows: [], unreached: 0 };
  rows.forEach((r, n) => {
    const set = {}; let ok = true;
    for (const g in GROUPS) { const val = valueOf(g, r.vec); if (val !== valueOf(g, V0)) { if (idOf[g] && idOf[g][val]) set[g] = idOf[g][val]; else ok = false; } }
    if (r.vec.mc !== V0.mc) { const to = kept.find((k) => k.g === 'nav' && k.f.view === 'match' && k.f.mc === r.vec.mc && !k.f.at); if (to) set.nav = to.id; else ok = false; }
    if (!ok) { check.unreached++; return; }
    const S = r.sheet && sheets.find((s) => s.verOf[n] >= 0);
    check.rows.push({ part: r.part, set: Object.values(set), views: Object.fromEntries((n ? Object.keys(r.views) : map.views).map((v) => [v, surfaces.find((s) => s.view === v).verOf[n]])), sheet: S ? { title: S.title, cls: S.cls, reads: S.reads[S.verOf[n]], from: S.versions[S.verOf[n]].h } : null, off: !!r.off });
  });
  const total = { ...stat, states: rows.length, radios: kept.length, rules: rules.length, css: css.length, added: out.length - src.length, unreached: check.unreached, warn, multi: multi || [] };
  return { html: out, total, check };
}

module.exports = { compile, sections, sameButForCase };

/** The file as the build left it: no trace of an earlier tap-through. */
function bare(src) {
  for (const s of sections(src).reverse()) src = src.slice(0, s.start) + src.slice(s.end);
  return src.replace(/<!--nj-->[\s\S]*?<!--\/nj-->/g, '').replace(/<style id="nj-css">[\s\S]*?<\/style>\n?/, '');
}

if (require.main === module) {
  (async () => {
    const args = process.argv.slice(2);
    const flag = (name) => { const k = args.indexOf(name); return k < 0 ? null : args.splice(k, 2)[1]; };
    const mapIn = flag('--map'), mapOut = flag('--save-map'), checkOut = flag('--save-check'); const verbose = !args.includes('--quiet');
    const file = path.resolve(args[0]);
    let src = fs.readFileSync(file, 'utf8');
    if (!src.includes('id="asset-manifest"')) throw new Error('not a Pirates One build: ' + file);
    src = bare(src);               // (so a second run reads the same as the first)
    let map;
    if (mapIn) map = JSON.parse(fs.readFileSync(mapIn, 'utf8'));
    else {
      console.log('Recording the app, tap by tap…');
      map = await crawl(src, { verbose });
      console.log(`Recorded ${map.rows.length} states in ${map.secs.toFixed(0)} s: ${JSON.stringify(map.stats)}`);
      if (mapOut) fs.writeFileSync(mapOut, JSON.stringify(map));
      if (map.problems.length) throw new Error('the app did something static_parts.js does not account for:\n  ' + map.problems.slice(0, 40).join('\n  '));
    }
    const { html, total, check } = await compile(src, map, { verbose });
    if (verbose) { total.warn.slice(0, 60).forEach((w) => console.log('  ! ' + w)); console.log(`  ${total.warn.length} warnings`); total.multi.slice(0, 40).forEach((w) => console.log('  + ' + w)); }
    fs.writeFileSync(file, html);
    if (checkOut) fs.writeFileSync(checkOut, JSON.stringify(check));
    // What the recording leaves open would show the wrong thing in some state: it has to be put right in static_parts.js
    if (total.warn.length) { process.exitCode = 1; if (!verbose) total.warn.slice(0, 20).forEach((w) => console.log('  ! ' + w)); }
    console.log(`Tap-through written: ${total.states} states, ${total.radios} choices, ${total.controls} controls, ${total.labels} labels, ${total.parts} parts that vary, ${total.rules} rules, ${total.native} kept by the browser; ${(total.added / 1024).toFixed(0)} KB added; file ${(html.length / 1e6).toFixed(2)} MB`);
  })().catch((e) => { console.error(e); process.exit(1); });
}
