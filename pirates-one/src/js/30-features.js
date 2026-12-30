/* ======================================================================
   Behaviour: dynamic renders, sheets and actions.
   ====================================================================== */
/** One phone, one supporter: signing out and in again is not a new one, so nothing pays its points twice. */
const supporterId = () => S.supId || (S.supId = S.account ? S.account.id : rid('SUP', 5));
// (`who`: what a supporter asks for is theirs, whichever role the console is set to)
const audit = (action, detail, who) => { S.audit.unshift({ at: Date.now(), who: who || (ROLES.find((r) => r.id === S.role) || {}).label || 'System', action, detail }); S.audit = S.audit.slice(0, 80); save(); renderConsoleLogs(); };
const needAccount = (why, then) => {
  Sheet.open('Create a demo account', `
    <p class="body">${esc(why)}</p>
    <form class="stack mt-16" id="acctForm" style="--gap:14px">
      <div class="field"><label for="acName">First name</label><input class="input" id="acName" autocomplete="given-name" required data-autofocus></div>
      <div class="field"><label for="acEmail">Email (optional)</label><input class="input" id="acEmail" type="email" autocomplete="email"></div>
      <p class="meta">Demo only. Nothing leaves this device. In production, sign-in uses the club’s approved identity provider.</p>
      <button class="btn block" type="submit">Create account</button>
    </form>`, { onOpen: (b) => {
    $('#acctForm', b).addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#acName', b).value.trim();
      if (!name) { $('#acName', b).focus(); toast('Please add a first name.'); return; }
      S.account = { name, email: $('#acEmail', b).value.trim(), id: supporterId(), created: Date.now() };
      save(); track('account_created'); renderAccountBits(); Sheet.close(); haptic(14);
      toast(`Welcome, ${name}.`);
      if (then) setTimeout(then, 380);
    });
  } });
};

/* ---------- Home ---------- */
function renderHomeDyn() {
  const b = $('#homeBal'); if (b) b.textContent = balance();
  const s = $('#homeStamps'); if (s) s.textContent = S.attended.length;
}
function tickCountdown() {
  const el = $('#cdHome');
  if (!el) return;
  let d = Math.max(0, NEXT.ko - Date.now());
  const parts = [Math.floor(d / 864e5), Math.floor(d / 36e5) % 24, Math.floor(d / 6e4) % 60, Math.floor(d / 1e3) % 60];
  $$('b', el).forEach((b, i) => { const v = String(parts[i]).padStart(2, '0'); if (b.textContent !== v) b.textContent = v; });
}

/* ---------- Live sample replay ---------- */
const TICKS = [];
for (let m = 0; m <= 45; m++) TICKS.push({ m, p: 0 });
TICKS.push({ m: 45, p: 1 }, { m: 45, p: 2, ht: true });
for (let m = 46; m <= 90; m++) TICKS.push({ m, p: 0 });
for (let p = 1; p <= 4; p++) TICKS.push({ m: 90, p, ft: p === 4 });
const LV = { i: -1, shown: -1, playing: false, timer: 0, at: 0, tab: 'timeline' };
const evAt = (t) => REPLAY.events.filter((e) => e.m === t.m && (e.plus || 0) === t.p);
function lvState(idx) {
  const evs = idx < 0 ? [] : REPLAY.events.filter((e) => TICKS.findIndex((t) => t.m === e.m && t.p === (e.plus || 0)) <= idx);
  const us = evs.filter((e) => e.t === 'goal' && e.side === 'us').length;
  const them = evs.filter((e) => e.t === 'goal' && e.side === 'them').length;
  return { evs, us, them, t: TICKS[idx] };
}
function lvClockText(idx) {
  if (idx < 0) return 'Pre-match';
  const t = TICKS[idx];
  if (t.ft) return 'Full-time';
  if (t.ht) return 'Half-time';
  return t.p ? `${t.m}+${t.p}′` : `${t.m}′`;
}
function lvRender(full = false) {
  const st = lvState(LV.shown);
  const sc = $('#lvScore'); if (!sc) return;
  sc.textContent = `${st.us}–${st.them}`;
  $('#lvClock').textContent = lvClockText(LV.shown);
  const live = $('#liveChip');
  live.textContent = LV.shown >= TICKS.length - 1 ? 'Sample replay · full-time' : LV.playing ? 'Sample replay · playing' : 'Sample replay';
  $('#lvFresh').innerHTML = `${ic('clock')}<span>${LV.at ? `Last updated ${fmt(LV.at, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}` : 'No updates yet'} · ${FEED_SOURCE}</span>`;
  $('#lvStale').innerHTML = S.simDelay
    ? `<div class="notice warn">${ic('alert')}<div><p><b>Feed delayed</b></p><p class="body mt-6">Showing the last confirmed update${LV.at ? ` from ${hm(LV.at)}` : ''}. We won’t guess the score while we wait.</p></div></div>` : '';
  const pb = $('#lvPlay');
  pb.innerHTML = LV.playing ? `${ic('pause')}Pause` : `${ic('play', 'i i-f')}${LV.i >= TICKS.length - 1 ? 'Replay again' : LV.i >= 0 ? 'Resume' : 'Play sample replay'}`;
  if (full || LV.tab) lvPanel(st);
}
function lvPanel(st = lvState(LV.shown)) {
  const el = $('#lvPanel'); if (!el) return;
  if (LV.tab === 'timeline') {
    el.innerHTML = !st.evs.length
      ? `<div class="empty card">${ic('play')}<p>Press play to start the sample replay. Events appear as the match clock runs.</p></div>`
      : `<div class="card"><div class="timeline">${st.evs.slice().reverse().map((e, i) => `
          <div class="ev ${e.t === 'goal' ? 'goal' : ''} ${e.t === 'card-y' ? 'card-y' : ''} ${i === 0 && LV.playing ? 'new' : ''}">
            <span class="min">${e.plus ? `${e.m}+${e.plus}` : e.m}′</span>
            <span class="evi">${e.t === 'goal' ? ic('ball', 'i i-s') : e.t === 'save' ? ic('shield', 'i i-s') : e.t === 'sub' ? ic('refresh', 'i i-s') : e.t === 'card-y' ? '' : ic('clock', 'i i-s')}</span>
            <div><p class="h4">${esc(e.label)}</p>${e.detail ? `<p class="meta mt-6">${esc(e.detail)}</p>` : ''}${e.photo && i === 0 ? `<div class="mt-8" style="border-radius:14px;overflow:hidden">${ph(e.photo, { ratio: 'r169' })}</div>` : ''}</div>
          </div>`).join('')}</div></div>`;
  } else if (LV.tab === 'lineups') {
    el.innerHTML = S.simNoLineup
      ? `<div class="empty card">${ic('users')}<p class="h4" style="color:var(--text)">Line-ups not published yet</p><p class="meta mt-6">They appear here once the licensed feed publishes them. We don’t guess a team.</p></div>`
      : `<div class="flex between" style="margin-bottom:10px"><p class="h4">${CLUB.short} · 4-3-3</p>${SAMPLE}</div>
         <div class="pitch" role="img" aria-label="Pitch diagram of the sample starting eleven in a 4-3-3"><span class="box t"></span><span class="box b"></span>${SQUAD.map((p) => `<span class="pl" style="left:${p.x}%;top:${p.y}%"><b>${p.n}</b><span>${esc(p.name.split(' ').slice(-1)[0])}${p.captain ? ' (C)' : ''}</span></span>`).join('')}</div>
         <div class="list mt-12">${SQUAD.map((p) => row({ act: 'player', data: `data-n="${p.n}"`, title: `${p.n} · ${p.name}${p.captain ? ' (C)' : ''}`, meta: p.pos })).join('')}</div>
         <p class="kicker mt-16">Substitutes</p>
         <div class="list mt-8">${BENCH.map((p) => row({ act: 'player', data: `data-n="${p.n}"`, title: `${p.n} · ${p.name}`, meta: p.pos })).join('')}</div>
         <p class="meta mt-12">Fictional players. The opposition line-up appears from the same feed.</p>`;
  } else {
    const f = LV.shown < 0 ? 0 : Math.min(1, (TICKS[LV.shown].m + TICKS[LV.shown].p) / 94);
    el.innerHTML = `<div class="card">${LV.shown < 0 ? `<p class="meta" style="margin-bottom:8px">Stats fill in as the replay runs.</p>` : ''}${REPLAY.stats.map((s) => {
      const u = s.pct ? (LV.shown < 0 ? 50 : s.us) : Math.round(s.us * f), t = s.pct ? (LV.shown < 0 ? 50 : s.them) : Math.round(s.them * f);
      const max = s.pct ? 100 : Math.max(1, s.us, s.them);
      return `<div class="statrow"><div class="lbl"><b>${u}${s.pct ? '%' : ''}</b><span>${s.k}</span><b>${t}${s.pct ? '%' : ''}</b></div><div class="bars" aria-hidden="true"><span><i style="width:${(u / max) * 100}%"></i></span><span><i style="width:${(t / max) * 100}%"></i></span></div></div>`;
    }).join('')}</div>${freshness(`Sample stats · ${FEED_SOURCE}`)}`;
  }
}
function lvStep() {
  if (LV.i >= TICKS.length - 1) { lvPause(); return; }
  LV.i++;
  const t = TICKS[LV.i];
  const fresh = evAt(t);
  if (!S.simDelay) {
    LV.shown = LV.i; LV.at = Date.now();
    if (fresh.some((e) => e.t === 'goal')) haptic(20);
    lvRender(fresh.length > 0 || LV.tab === 'stats');
  }
  if (t.ht || t.ft) { lvPause(); if (t.ht && current === 'live') toast('Half-time in the sample replay. Press Resume for the second half.'); }
}
function lvPlay() {
  if (LV.i >= TICKS.length - 1) { LV.i = -1; LV.shown = -1; LV.at = 0; }
  LV.playing = true; track('fixture_view', { replay: true });
  clearInterval(LV.timer);
  LV.timer = setInterval(lvStep, reduced() ? 400 : 220);
  lvRender(true);
}
function lvPause() { LV.playing = false; clearInterval(LV.timer); lvRender(true); }

/* ---------- Matchday ---------- */
function renderMatchdayDyn() {
  const lt = $('#linkedTicket');
  if (lt) lt.innerHTML = S.ticketLinked
    ? `<div class="notice">${ic('ticket')}<div><p><b>Linked ticket · mock</b></p><p class="body mt-6">2 tickets for ${esc(fixtureTitle(NEXT))}, ${dShort(NEXT.ko)}. Seats and the entry code stay in the official seller’s app.</p><p class="meta mt-6">Open the seller’s app at the gate. A screenshot is not a valid ticket. Linked ${stamp(S.ticketLinked)}.</p></div></div>`
    : `<p class="meta">Already have a ticket? <button class="textlink" type="button" data-act="linkTicket">Link it from the official seller (demo)</button></p>`;
  const nt = $('#mdNotices');
  if (nt) nt.innerHTML = [...S.published, ...NOTICES].map(noticeCard).join('');
}
function ticketsSheet() {
  track('ticket_handoff_view', { fixture: NEXT.id });
  Sheet.open('Get tickets', `
    <div style="border-radius:18px;overflow:hidden">${ph('019', { ratio: 'r169' })}</div>
    <p class="h3 mt-16">You’re about to leave Pirates One</p>
    <p class="body mt-8">Tickets for ${esc(fixtureTitle(NEXT))} are sold by the club’s official ticket seller. We’ll open their page. Pirates One never sells tickets, never stores payment details and never shows an entry code.</p>
    <dl class="kv mt-16"><dt>Fixture</dt><dd>${esc(fixtureTitle(NEXT))} ${SAMPLE}</dd><dt>Date</dt><dd>${dShort(NEXT.ko)}</dd><dt>Kick-off</dt><dd>${hm(NEXT.ko)} ${chip(NEXT.koState, 'tbc')}</dd><dt>Venue</dt><dd>${chip('Not confirmed', 'tbc', 'info')}</dd><dt>Status</dt><dd>${esc(NEXT.tickets)}</dd></dl>
    <button class="btn block mt-20" type="button" data-act="handoff">${ic('ext')}Continue to the official seller (demo)</button>
    <button class="btn ghost block mt-8" type="button" data-act="linkTicket">Link a ticket I already have (demo)</button>
    <p class="meta mt-12">A purchase counts only when the seller confirms it. Opening their page is not a purchase.</p>`);
}

/* ---------- Planner ---------- */
const plan = () => S.planner || (S.planner = { fixture: NEXT.id, crew: 2, modes: [], arrive: 90, travel: '', food: '', checks: [], saved: 0 });
function renderPlanner() {
  const p = plan(), f = $('#planForm'); if (!f) return;
  $('#plFixture').value = p.fixture;
  $('#plCrew').textContent = p.crew;
  $$('[data-mode]', f).forEach((b) => b.setAttribute('aria-pressed', p.modes.includes(b.dataset.mode)));
  $$('[data-arrive]', f).forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.arrive === p.arrive)));
  $('#plTravel').value = p.travel; $('#plFood').value = p.food;
  $$('[data-check]', f).forEach((c) => { c.checked = p.checks.includes(+c.dataset.check); });
  $('#plSaved').innerHTML = p.saved ? `${ic('lock')}<span>Saved privately on this device · ${stamp(p.saved)}</span>` : `${ic('lock')}<span>Not saved yet. Plans are private by default.</span>`;
}
// Sentence by sentence, each with a name, so a preview can show one sentence change without the others
function shareParts(kind) {
  const p = plan(); const fx = FIXTURES.men.find((x) => x.id === p.fixture) || NEXT;
  const modes = MODES.filter((m) => p.modes.includes(m.id)).map((m) => m.label).join(', ');
  return (kind === 'crew'
    ? [['fx', `Join my crew for ${fixtureTitle(fx)} on ${dShort(fx.ko)} (sample fixture).`], ['end', 'Let’s plan it together in Pirates One (concept app).']]
    : [['fx', `Matchday plan: ${fixtureTitle(fx)}, ${dShort(fx.ko)} (sample fixture).`], ['crew', `Crew of ${p.crew}.`], ['modes', modes && `Getting there: ${modes}.`], ['meet', `Meet ${p.arrive} min before kick-off.`], ['end', 'Planned with Pirates One (concept app).']])
    .filter(([, t]) => t);
}
function shareSheet(kind) {
  const parts = shareParts(kind), text = parts.map(([, t]) => t).join(' ');
  Sheet.open(kind === 'crew' ? 'Invite your crew' : 'Share your plan', `
    ${kind === 'crew' ? `<div style="border-radius:18px;overflow:hidden">${ph('021', { ratio: 'r169' })}</div>` : ''}
    <p class="kicker ${kind === 'crew' ? 'mt-16' : ''}">Preview</p>
    <div class="card raised mt-8"><p class="body" style="color:var(--text)">${parts.map(([k, t]) => `<span data-k="${k}">${esc(t)}</span>`).join(' ')}</p></div>
    <div class="notice mt-12">${ic('eyeoff')}<div><p><b>Left out on purpose</b></p><p class="body mt-6">Tickets, seats, entry codes, your location and your budgets.</p></div></div>
    ${kind === 'crew' ? '<p class="meta mt-12">Bring-a-friend points come only after your friend’s attendance is verified at the gate, never for an invite or a sign-up.</p>' : ''}
    <div class="btn-row mt-16"><button class="btn" type="button" data-act="doShare" data-text="${esc(text)}">${ic('share')}Share</button><a class="btn ghost" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">WhatsApp</a></div>`);
  track(kind === 'crew' ? 'crew_invite_preview' : 'plan_share_preview');
}

/* ---------- Venue ---------- */
function venueFilter(k) {
  $$('#venueMap .mk').forEach((m) => { m.classList.toggle('dim', !!k && m.dataset.k !== k); m.classList.toggle('hi', !!k && m.dataset.k === k); });
}

/* ---------- Passport ---------- */
function renderPassport() {
  const b = $('#ppBal'); if (!b) return;
  const bal = balance();
  countTo(b, bal);
  $('#ppBalNote').innerHTML = S.account ? `<span data-k="me">${esc(S.account.name)}’s Passport · ${S.ledger.length} transactions</span>` : '<span data-k="guest">You’re viewing a sample supporter’s Passport. Create an account (demo) to start your own.</span>';
  $('#ppStamps').innerHTML = Array.from({ length: 15 }, (_, i) => {
    const got = i < S.attended.length;
    return `<span class="stamp ${got ? 'got' : ''} ${got && i === S.attended.length - 1 && S._justStamped ? 'just' : ''}" ${got ? 'aria-label="Verified attendance"' : `aria-label="Home match ${i + 1}, not attended yet"`}>${got ? ic('check') : i + 1}</span>`;
  }).join('');
  S._justStamped = false;
  $('#ppLedger').innerHTML = S.ledger.slice().sort((a, c) => c.at - a.at).map((t, i) => `
    <div class="lrow ${i === 0 && S._newTx === t.id ? 'new' : ''}"><span class="h4">${esc(t.label)}</span><span class="amt ${t.pts < 0 ? 'neg' : ''}">${t.pts > 0 ? '+' : '−'}${Math.abs(t.pts)}</span>
    <span class="lmeta">${t.type.toUpperCase()} · ${stamp(t.at)} · ${esc(t.src)} · rule ${esc(t.rule)} · key ${esc(t.key)}</span></div>`).join('');
  const m = $('#ppMember');
  const card = (cls, body) => `<div class="mcard ${cls}">${body}</div>`;
  m.innerHTML = S.membership === 'mock-confirmed'
    ? `${card('', `<div class="flex between">${crest()}<span class="chip sample">Mock status</span></div><div><p class="kicker">Member · 2026/27 (sample)</p><p class="h2 mt-6">${esc(S.account ? S.account.name : 'Sample Supporter')}</p><p class="meta mt-6">Confirmed by the mock membership provider. Benefits show only when the club’s system confirms them.</p></div>`)}`
    : `<div class="card flush">${ph('032', { alt: true, ratio: 'r169' })}<div class="card-body">
        <div class="flex between"><p class="h3">Membership not linked</p>${chip(S.membership === 'checking' ? 'Checking…' : 'Not verified', 'tbc', 'lock')}</div>
        <p class="meta mt-6">A membership card appears only after the club’s membership system confirms your status. We never show member, priority or discount status we can’t verify.</p>
        <div class="btn-row mt-16"><button class="btn" type="button" data-act="linkMember" ${S.membership === 'checking' ? 'aria-disabled="true"' : ''}>Link membership (demo)</button><button class="btn ghost" type="button" data-act="joinMember">Join or renew</button></div>
      </div></div>`;
}
function countTo(el, to) {
  const from = +el.dataset.v || 0; el.dataset.v = to;
  if (reduced() || from === to) { el.textContent = to; return; }
  const sp = makeSpring((x) => { el.textContent = Math.round(x); });
  sp.set(from); sp.to(to, { damping: 1, response: 0.5 });
}
function addTx(tx) {
  if (S.ledger.some((t) => t.key === tx.key)) return false; // idempotency: same key never pays twice
  const t = { id: rid('TX'), rule: RULE_VERSION, at: Date.now(), ...tx };
  S.ledger.push(t); S._newTx = t.id; save();
  return t;
}

/* ---------- Fan Zone ---------- */
const QZ = { i: 0, score: 0, picked: null };
function renderQuiz() {
  const box = $('#quizBox'); if (!box) return;
  if (QZ.i >= QUIZ.length) {
    box.innerHTML = `<div class="flex between"><h2 class="h2" id="h-quiz">Quiz complete</h2>${SAMPLE}</div><p class="num mt-12" style="font-size:56px">${QZ.score}/${QUIZ.length}</p><p class="meta mt-6">${S.quizBest > QZ.score ? `Best on this device: ${S.quizBest}/${QUIZ.length}. ` : ''}In production the server checks completion before any Passport points.</p><button class="btn ghost block mt-16" type="button" data-act="quizAgain">Play again</button>`;
    return;
  }
  const q = QUIZ[QZ.i];
  box.innerHTML = `<div class="flex between"><h2 class="h2" id="h-quiz">Club quiz</h2><span class="meta">${QZ.i + 1} of ${QUIZ.length}</span></div>
    <div class="progress mt-12" aria-hidden="true"><i style="width:${(QZ.i / QUIZ.length) * 100}%"></i></div>
    <p class="h3 mt-16">${esc(q.q)}</p>
    <div class="mt-12" role="group" aria-label="Answers">${q.opts.map((o, i) => `<button class="quiz-opt ${QZ.picked !== null ? (i === q.a ? 'right' : i === QZ.picked ? 'wrong' : '') : ''}" type="button" data-act="quizPick" data-i="${i}" ${QZ.picked !== null ? 'aria-disabled="true"' : ''}>${esc(o)}${QZ.picked !== null && i === q.a ? ic('check') : ''}</button>`).join('')}</div>
    ${QZ.picked !== null ? `<p class="meta mt-12" aria-live="polite">${QZ.picked === q.a ? 'Correct.' : `Not quite: it’s ${esc(q.opts[q.a])}.`} ${q.note ? esc(q.note) : ''}</p><button class="btn block mt-12" type="button" data-act="quizNext">${QZ.i === QUIZ.length - 1 ? 'See score' : 'Next question'}</button>` : ''}`;
}
const POLL_BASE = [412, 268, 190, 75];
function renderPoll() {
  const box = $('#pollBox'); if (!box) return;
  const counts = POLL_BASE.map((c, i) => c + (S.vote === i ? 1 : 0));
  const total = counts.reduce((a, b) => a + b, 0);
  box.innerHTML = POTM.map((n, i) => `<button class="vote" type="button" data-act="vote" data-i="${i}" aria-pressed="${S.vote === i}"><span class="h4">${esc(n)}${S.vote === i ? ' · your vote' : ''}</span><span class="num" style="font-size:20px">${S.vote !== null ? Math.round((counts[i] / total) * 100) + '%' : ''}</span>${S.vote !== null ? `<span class="progress"><i style="width:${(counts[i] / total) * 100}%"></i></span>` : ''}</button>`).join('')
    + `<p class="meta mt-12">${S.vote !== null ? `${total} votes (sample counts). You can change your vote until the window closes.` : 'Votes close 48 hours after full-time (sample rule).'}</p>`;
}
function renderPrediction() {
  const p = S.prediction || { us: 0, them: 0 };
  const u = $('#prUs'); if (!u) return;
  u.textContent = p.us; $('#prThem').textContent = p.them;
  $('#prNote').textContent = S.prediction && S.prediction.locked ? `Locked in: ${CLUB.short} ${p.us}–${p.them}. You can change it until kick-off.` : '';
}

/* ---------- Fan Moments ---------- */
if (!S.queue) S.queue = [
  { id: 'q1', photo: '014', caption: 'What a finish from the stands! (sample)', child: false, status: 'pending', who: 'Supporter (sample)', at: Date.now() - 50 * 6e4 },
  { id: 'q2', photo: '053', caption: 'Our under-12s at training (sample)', child: true, status: 'safeguarding', who: 'Branch organiser (sample)', at: Date.now() - 90 * 6e4 },
];
const LOCAL_URLS = {};
const momentPhoto = (m) => (m.photo === 'local'
  ? (LOCAL_URLS[m.id] ? `<span class="ph r45" role="img" aria-label="Your photo" style="background-image:url(${LOCAL_URLS[m.id]})"></span>` : `<span class="ph r45 upl-preview" role="img" aria-label="Your photo (kept on your device only)">Photo stays on your device</span>`)
  : ph(m.photo, { ratio: 'r45' }));
const STATUS = {
  pending: () => chip('Private · pending review', 'priv', 'lock'),
  safeguarding: () => chip('Safeguarding check', 'warn', 'shield'),
  approved: () => chip('Approved', 'ok', 'check'),
  rejected: () => chip('Not approved', 'tbc'),
};
function renderMoments() {
  const mine = $('#myMoments');
  if (mine) {
    const list = S.moments.filter((m) => m.status !== 'removed');
    mine.innerHTML = list.length ? `<div class="moments">${list.map((m) => `<div class="moment" data-k="m-${m.id}">${momentPhoto(m)}${STATUS[m.status]()}<div class="m-body"><p style="color:var(--text)">${esc(m.caption || 'No caption')}</p>${m.reason ? `<p class="mt-6">Reason: ${esc(m.reason)}</p>` : ''}<button class="textlink mt-8" type="button" data-act="removeMoment" data-id="${m.id}">Remove</button></div></div>`).join('')}</div>`
      : `<div class="wrap"><div class="empty card">${ic('camera')}<p>Nothing shared yet. Your submissions appear here, private to you, with their review status.</p></div></div>`;
  }
  const gal = $('#gallery');
  if (gal) {
    const samples = [['014', 'Scarves up for the second goal'], ['005', 'First match together'], ['021', 'The crew is here'], ['055', 'Branch day out']];
    const approved = [...S.moments, ...S.queue].filter((m) => m.status === 'approved');
    gal.innerHTML = approved.map((m) => `<div class="moment" data-k="g-${m.id}">${m.photo === 'local' ? momentPhoto(m) : ph(m.photo, { ratio: 'r45' })}${chip('Approved', 'ok', 'check')}<div class="m-body">${esc(m.caption)}</div></div>`).join('')
      + samples.map(([p, c]) => `<div class="moment">${ph(p, { ratio: 'r45' })}${SAMPLE}<div class="m-body">${esc(c)} <button class="textlink" type="button" data-act="report" aria-label="Report this moment">Report</button></div></div>`).join('');
  }
}
function uploadSheet() {
  if (!S.account) { needAccount('Fan Moments need an account so you can see the review status and remove your photo at any time.', uploadSheet); return; }
  let pick = null, url = null;
  Sheet.open('Share a Fan Moment', `
    <form id="upForm" class="stack" style="--gap:14px" novalidate>
      <label class="upl-preview" id="upPrev" for="upFile" style="cursor:pointer">${ic('camera')}<span class="mt-8">Choose a photo</span></label>
      <input class="sr" type="file" id="upFile" accept="image/*">
      <button class="btn ghost block" type="button" id="upSample">Use a sample photo instead</button>
      <div class="field"><label for="upCap">Caption</label><input class="input" id="upCap" maxlength="120" placeholder="Where were you, what happened?"></div>
      <label class="check"><input type="checkbox" id="upOwn"><span>I took this photo, or I have permission to share it.</span></label>
      <label class="check"><input type="checkbox" id="upAgree"><span>Everyone recognisable in it agreed to be shared.</span></label>
      <fieldset class="fs"><legend>Does it show anyone under 18?</legend>
        <div class="choice mt-8"><button type="button" data-kid="no" aria-pressed="true">No</button><button type="button" data-kid="yes" aria-pressed="false">Yes</button></div></fieldset>
      <div id="upKid"></div>
      <p class="meta">Private to you until a club moderator reviews it. In this concept your photo stays on your device.</p>
      <button class="btn block" type="submit">Submit for review</button>
    </form>`, { onOpen: (b) => {
    let kid = false;
    const prev = $('#upPrev', b);
    $('#upFile', b).addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      if (!/^image\//.test(f.type) || f.size > 15 * 1048576) { toast('Please choose an image under 15 MB.'); return; }
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(f); pick = 'local';
      prev.style.backgroundImage = `url(${url})`; prev.textContent = ''; prev.setAttribute('aria-label', 'Selected photo');
    });
    $('#upSample', b).addEventListener('click', () => { pick = '041'; prev.className = 'upl-preview p041'; prev.textContent = ''; prev.style.backgroundImage = ''; });
    $$('[data-kid]', b).forEach((x) => x.addEventListener('click', () => {
      kid = x.dataset.kid === 'yes';
      $$('[data-kid]', b).forEach((y) => y.setAttribute('aria-pressed', y === x));
      $('#upKid', b).innerHTML = kid ? `<div class="notice warn">${ic('shield')}<div><p><b>Safeguarding check</b></p><p class="body mt-6">Photos of under-18s go through a separate check and need a parent or guardian’s permission before they can be shown.</p></div></div>` : '';
    }));
    $('#upForm', b).addEventListener('submit', (e) => {
      e.preventDefault();
      if (!pick) { toast('Choose a photo first.'); return; }
      if (!$('#upOwn', b).checked || !$('#upAgree', b).checked) { toast('Please confirm both statements.'); return; }
      const m = { id: rid('FM'), photo: pick, caption: $('#upCap', b).value.trim(), child: kid, status: kid ? 'safeguarding' : 'pending', who: S.account.name, at: Date.now() };
      if (pick === 'local') LOCAL_URLS[m.id] = url;
      S.moments.unshift(m); save(); track('fan_moment_submitted', { child: kid });
      Sheet.close(); haptic(16); renderMoments(); renderModQueue();
      toast(kid ? 'Submitted. It goes to the safeguarding check first.' : 'Submitted. It stays private until a moderator reviews it.');
    });
  } });
}

/* ---------- Community ---------- */
function renderWatch() {
  const w = $('#watchList'); if (!w) return;
  w.innerHTML = `<div class="flex between"><h3 class="h3">This weekend</h3>${SAMPLE}</div>` + WATCH.map((x) => {
    const on = S.rsvps.includes(x.id);
    return `<div class="mt-16"><p class="h4">${esc(x.title)}</p><p class="meta mt-6">${esc(x.host)} · ${esc(x.where)} · ${dShort(x.when)} ${hm(x.when)}</p><button class="btn ${on ? 'ghost' : ''} sm mt-8" type="button" data-act="rsvp" data-id="${x.id}" aria-pressed="${on}">${on ? `${ic('check')}Going` : 'RSVP'}</button></div>`;
  }).join('') + '<p class="meta mt-16">The organiser shares the exact address after you RSVP. Your location is never shared automatically.</p>';
}

/* ---------- Help ---------- */
function answer(q) {
  const out = $('#askOut'); const s = q.toLowerCase().trim();
  if (!s) return;
  track('help_query');
  if (SENSITIVE.some((w) => s.includes(w))) {
    out.innerHTML = `<div class="notice red">${ic('help')}<div><p><b>This one needs a person</b></p><p class="body mt-6">Questions about money, safety, lost property or personal data go to a real person, not an automated answer. Choose a route below, or in an emergency call 112.</p></div></div>`;
    return;
  }
  let best = null, score = 0;
  FAQ.forEach((f) => { const n = f.k.filter((k) => s.includes(k)).length; if (n > score) { score = n; best = f; } });
  out.innerHTML = best
    ? `<div class="card"><p class="kicker">From approved club content (sample)</p><p class="h4 mt-8">${esc(best.q)}</p><p class="body mt-8">${esc(best.a)}</p>${best.human ? '<p class="meta mt-12">Still stuck? Choose “Ticket problem” below to reach the seller’s support team.</p>' : ''}</div>`
    : `<div class="card"><p class="h4">I don’t know that yet</p><p class="body mt-8">There’s no approved answer for that, and I won’t guess. Choose a route below to ask a person.</p></div>`;
}
const ROUTES = {
  ticket: ['Ticket problem', 'Ticket purchases, transfers and refunds are handled by the official seller’s support team. Their contact details come from the club and are not confirmed in this concept.'],
  entry: ['Problem at the gate', 'Speak to the nearest steward or help point. They can contact the ticketing team on the spot. Venue help points are not confirmed in this concept.'],
  access: ['Accessibility assistance', 'Tell the club before matchday so assistance can be arranged, and ask any steward on the day. Booking details come from the club and venue.'],
  lost: ['Lost property', 'Lost property is handled by the venue. Contact details appear here once the venue confirms them.'],
  privacy: ['Privacy or your data', 'Requests about your personal information go to the club’s information officer under POPIA. Contact details come from the club’s privacy policy.'],
};

/* ---------- Profile and consent ---------- */
function renderAccountBits() {
  const av = $('#hdrAvatar');
  if (av) av.innerHTML = S.account ? esc(S.account.name[0].toUpperCase()) : ic('user', 'i i-s');
  const a = $('#pfAccount'); if (!a) return;
  a.innerHTML = S.account
    ? `<div class="card flush">${ph('031', { alt: true, ratio: 'r169', cls: 'ph-face' })}<div class="card-body"><div class="flex"><span class="avatar" style="width:48px;height:48px;font-size:20px">${esc(S.account.name[0].toUpperCase())}</span><div class="grow"><p class="h3">${esc(S.account.name)}</p><p class="meta">Supporter ID ${esc(S.account.id)} (demo)</p></div></div>${S.account.email ? `<p class="meta mt-12">${esc(S.account.email)}</p>` : ''}<button class="btn line block mt-16" type="button" data-act="signOut">Sign out</button></div></div>`
    : `<div class="card flush">${ph('031', { alt: true, ratio: 'r169', cls: 'ph-face' })}<div class="card-body"><p class="h3">You’re browsing as a guest</p><p class="meta mt-6">Fixtures, stories, the venue guide and the Fan Zone work without an account. You’ll need one to link tickets or membership, collect points, share Fan Moments or choose marketing messages.</p><button class="btn block mt-16" type="button" data-act="signIn">Create an account (demo)</button></div></div>`;
}
function renderConsent() {
  const box = $('#consentBox'); if (!box) return;
  box.innerHTML = CHANNELS.map((c) => `
    <div class="card mt-12" role="group" aria-labelledby="ch-${c.id}">
      <div class="flex between"><p class="h4" id="ch-${c.id}">${c.label}</p>${c.disabled ? chip('Not available', 'tbc', 'lock') : chip(PURPOSES.some((p) => S.consents[`${c.id}:${p.id}`]) ? 'On for some' : 'All off', 'tbc')}</div>
      ${c.disabled ? `<p class="meta mt-8">${c.disabled}</p>` : PURPOSES.map((p) => `<label class="flex between" style="padding:12px 0 0;cursor:pointer"><span class="body">${p.label}</span><span class="switch"><input type="checkbox" data-consent="${c.id}:${p.id}" ${S.consents[`${c.id}:${p.id}`] ? 'checked' : ''} aria-label="${c.label}: ${p.label}"><span></span></span></label>`).join('')}
    </div>`).join('');
  const log = $('#consentLog');
  if (log) log.innerHTML = S.consentLog.length ? S.consentLog.slice(0, 20).map((r) => `<div class="lrow"><span class="h4">${r.action === 'opt-in' ? 'Opted in' : 'Withdrawn'} · ${esc(r.channelLabel)}: ${esc(r.purposeLabel)}</span><span class="amt" style="font-size:16px">${r.action === 'opt-in' ? 'ON' : 'OFF'}</span><span class="lmeta">${iso(r.at)} · wording ${esc(r.version)} · source ${esc(r.source)} · ${r.action === 'withdraw' ? 'suppressed immediately' : 'policy v-sample'}</span></div>`).join('')
    : '<div class="empty">No changes yet. Everything starts off.</div>';
}

/* ---------- Notifications ---------- */
function renderNotifications() {
  const el = $('#notifList'); if (!el) return;
  const marketing = Object.keys(S.consents).filter((k) => S.consents[k] && k.endsWith(':news')).length > 0;
  el.innerHTML = `<p class="kicker">Service notices</p><div class="mt-12">${[...S.inbox, ...S.published, ...NOTICES].map(noticeCard).join('')}</div>
    <p class="kicker mt-24">Marketing</p><div class="mt-12">${marketing
    ? noticeCard({ kind: 'service', title: 'Club news (sample)', body: 'You chose club news. A sample story lands here, sent outside your quiet hours and within the frequency cap.', by: 'Campaign manager (sample)', at: sast(-1, 17, 0), expires: Date.now() + 7 * 864e5 })
    : `<div class="empty card">${ic('bell')}<p>Marketing messages are off. <a class="textlink" href="#profile">Choose what you’d like</a>.</p></div>`}</div>`;
  const dot = $('#bellDot'); if (dot) dot.hidden = true;
  S.seenNotices = Date.now(); save();
}

/* ---------- Console ---------- */
const canModerate = () => S.role === 'moderator';
function renderModQueue() {
  const q = $('#modQueue'); if (!q) return;
  const items = [...S.moments, ...S.queue].filter((m) => m.status === 'pending' || m.status === 'safeguarding');
  q.innerHTML = items.length ? items.map((m) => `
    <div class="queue-item" data-k="w-${m.id}">${m.photo === 'local' ? momentPhoto(m) : ph(m.photo, { ratio: false })}
      <div><p class="h4">${esc(m.caption || 'No caption')}</p><div class="chips mt-6">${STATUS[m.status]()}</div>
      <p class="meta mt-6">${esc(m.who)} · ${stamp(m.at)}${m.child ? ' · shows a minor' : ''}</p>
      ${m.child && !m.guardian ? `<button class="btn ghost sm mt-8" type="button" data-act="guardian" data-id="${m.id}" ${canModerate() ? '' : 'aria-disabled="true"'}>Guardian permission received (demo)</button>` : ''}
      <div class="btn-row mt-8"><button class="btn sm" type="button" data-act="approve" data-id="${m.id}" ${canModerate() && (!m.child || m.guardian) ? '' : 'aria-disabled="true"'}>Approve</button><button class="btn line sm" type="button" data-act="reject" data-id="${m.id}" ${canModerate() ? '' : 'aria-disabled="true"'}>Reject</button></div>
      </div></div>`).join('') : `<div class="empty" data-k="none">${ic('check')}<p>Queue clear.</p></div>`;
  if (!canModerate()) q.innerHTML += '<p class="meta" style="padding:0 16px 16px">Only community moderators can decide. Switch “Acting as” above. In production this is enforced on the server.</p>';
}
function renderDrafts() {
  const d = $('#ntDrafts'); if (!d) return;
  d.innerHTML = S.drafts.filter((x) => x.status === 'awaiting').map((x) => `<div class="notice">${ic('clock')}<div><p><b>${esc(x.title)}</b> · awaiting approval</p><p class="meta mt-6">Drafted by ${esc(x.authorLabel)} at ${hm(x.at)}. A second person must approve.</p><button class="btn sm mt-8" type="button" data-act="ntApprove" data-id="${x.id}">Approve and publish</button></div></div>`).join('');
}
function renderConsoleLogs() {
  const a = $('#auditLog');
  if (a) a.innerHTML = S.audit.length ? S.audit.slice(0, 30).map((x) => `<div data-k="${esc(x.action + ' ' + x.detail.split(' ')[0])}">${iso(x.at)} · ${esc(x.who)} · ${esc(x.action)} · ${esc(x.detail)}</div>`).join('') : '<div>No entries yet.</div>';
  const e = $('#eventLog');
  if (e) e.innerHTML = EVENTS.length ? EVENTS.slice(0, 30).map((x) => `<div>${iso(x.at)} · ${esc(x.name)}${Object.keys(x.props).length ? ' · ' + esc(JSON.stringify(x.props)) : ''}</div>`).join('') : '<div>No events yet. Use the app and come back.</div>';
  const k = $('#kpis');
  if (k) {
    const n = (name) => EVENTS.filter((x) => x.name === name).length;
    const vals = [['Fixture views', n('fixture_view')], ['Ticket handoffs (clicks, not sales)', n('ticket_handoff')], ['Fan Moments submitted', n('fan_moment_submitted')], ['Marketing opt-ins', n('consent_opt_in')], ['Big-screen bookings', n('big_screen_booked')], ['Big-screen clips shared', n('big_screen_clip_shared')]];
    const partner = S.role === 'partner';
    k.innerHTML = vals.map(([l, v]) => `<div class="kpi"><span class="meta">${l}</span><span class="num">${partner && v < 10 ? 'Hidden' : v}</span>${partner && v < 10 ? '<span class="meta">Group under 10</span>' : ''}</div>`).join('');
  }
}
onTrack = () => { if (location.hash.startsWith('#console')) renderConsoleLogs(); };

/* ======================================================================
   One delegated click handler for every [data-act].
   ====================================================================== */
/** A calendar link for a fixture: a plain link, so it opens outside the app on every device. */
function calUrl(f) {
  const d = (t) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(fixtureTitle(f) + ' (sample, provisional)')}&dates=${d(f.ko)}/${d(f.ko + 2 * 36e5)}&details=${encodeURIComponent('Sample fixture from the Pirates One concept. Kick-off time is not confirmed.')}`;
}
const ACT = {
  tickets: ticketsSheet,
  handoff: () => { track('ticket_handoff', { fixture: NEXT.id }); Sheet.close(); toast('Demo: this would open the official seller. Nothing was bought.'); },
  linkTicket: () => {
    if (!S.account) { Sheet.close(); setTimeout(() => needAccount('Linking a ticket needs an account so the seller can match it to you.', ACT.linkTicket), 350); return; }
    S.ticketLinked = Date.now(); save(); Sheet.close(); renderMatchdayDyn(); haptic(14);
    toast('Linked (mock). Seats and entry code stay in the seller’s app.');
  },
  crew: () => shareSheet('crew'),
  sharePlan: () => shareSheet('plan'),
  doShare: (el) => {
    const text = el.dataset.text;
    track('plan_shared');
    shareOut(text);
  },
  'crew-': () => { plan().crew = clamp(plan().crew - 1, 1, 12); $('#plCrew').textContent = plan().crew; },
  'crew+': () => { plan().crew = clamp(plan().crew + 1, 1, 12); $('#plCrew').textContent = plan().crew; },
  story: (el) => {
    const s = STORIES.find((x) => x.id === el.dataset.id);
    track('content_view', { story: s.id });
    Sheet.open(s.kicker, `<div style="border-radius:18px;overflow:hidden">${ph(s.photo, { ratio: 'r45' })}</div><div class="chips mt-16">${chip('Sample editorial', 'sample')}${chip('AI concept photo', 'tbc')}</div><h3 class="h2 mt-12">${esc(s.title)}</h3><p class="lede mt-8">${esc(s.dek)}</p>${s.body.map((p) => `<p class="body mt-12">${esc(p)}</p>`).join('')}<p class="meta mt-16">Real stories come from the club’s content system with author, publish and expiry dates, captions and alt text.</p>`);
  },
  player: (el) => {
    const p = [...SQUAD, ...BENCH].find((x) => x.n === +el.dataset.n);
    Sheet.open('Player profile', `${p.photo ? `<div style="border-radius:18px;overflow:hidden">${ph(p.photo, { ratio: 'r45' })}</div>` : `<div class="center" style="padding:24px 0"><span class="num" style="font-size:120px;line-height:1">${p.n}</span></div>`}
      <div class="chips mt-16">${SAMPLE}${chip('Fictional player', 'tbc')}</div>
      <h3 class="h2 mt-12">${esc(p.name)}${p.captain ? ' (C)' : ''}</h3>
      <dl class="kv mt-16"><dt>Number</dt><dd>${p.n}</dd><dt>Position</dt><dd>${esc(p.pos)}</dd><dt>Season statistics</dt><dd>${chip('From the licensed feed', 'tbc')}</dd></dl>
      <p class="meta mt-16">Names, numbers, biographies and statistics come from the club’s approved roster and licensed data. Nothing is invented for real players.${p.photo ? ' Photo: AI concept art, not a real player.' : ''}</p>`);
  },
  fixture: (el) => {
    const all = [...FIXTURES.men, ...FIXTURES.women, ...FIXTURES.academy];
    const f = all.find((x) => x.id === el.dataset.id);
    track('fixture_view', { fixture: f.id });
    Sheet.open('Fixture', `<div style="border-radius:18px;overflow:hidden">${ph(FIXTURES.women.includes(f) ? '017' : '011', { ratio: 'r169' })}</div>
      <div class="chips mt-16">${SAMPLE}${chip(f.comp, 'tbc')}</div>
      <h3 class="h2 mt-12">${esc(fixtureTitle(f))}</h3>
      <dl class="kv mt-16"><dt>Date</dt><dd>${dLong(f.ko)}</dd><dt>Kick-off</dt><dd>${hm(f.ko)} ${chip(f.koState, 'tbc')}</dd><dt>Venue</dt><dd>${esc(VENUES[f.venue].name)} ${chip(VENUES[f.venue].status, 'tbc')}</dd><dt>Tickets</dt><dd>${esc(f.tickets)}</dd></dl>
      ${freshness()}
      <div class="btn-row mt-16">${f.id === NEXT.id ? `<button class="btn" type="button" data-act="tickets">Get tickets</button>` : ''}<a class="btn ghost" href="${esc(calUrl(f))}" target="_blank" rel="noopener" data-act="addCal">${ic('cal')}Add to calendar</a></div>`);
  },
  addCal: () => track('calendar_add'), // the link itself opens the calendar
  lvPlay: () => (LV.playing ? lvPause() : lvPlay()),
  lvRestart: () => { lvPause(); LV.i = -1; LV.shown = -1; LV.at = 0; lvRender(true); },
  ppAttend: () => {
    const t = addTx({ type: 'earn', pts: 100, label: 'Verified attendance', src: `Gate scan callback · fixture ${NEXT.id}`, key: `att:${NEXT.id}:${supporterId()}` });
    if (!t) { toast('Already awarded for this fixture. Same idempotency key, so nothing was added.'); return; }
    S.attended.push(NEXT.id); S._justStamped = true; save(); haptic([12, 40, 18]);
    track('attendance_verified', { fixture: NEXT.id }); track('passport_earned', { pts: 100 });
    renderPassport(); renderHomeDyn(); toast('+100 points and a new stamp. Attendance verified by the gate (mock).');
  },
  ppQuiz: () => {
    const wk = Math.floor(Date.now() / 6048e5);
    const t = addTx({ type: 'earn', pts: 40, label: 'Club quiz completed', src: 'Server-validated quiz (mock)', key: `quiz:w${wk}:${supporterId()}` });
    if (!t) { toast('This week’s quiz has already paid out. Once per week.'); return; }
    track('passport_earned', { pts: 40 }); renderPassport(); renderHomeDyn(); haptic(12); toast('+40 points for this week’s quiz.');
  },
  ppRedeem: () => {
    if (balance() < 150) { toast('Not enough points for this sample reward yet.'); return; }
    Sheet.open('Redeem a reward', `<div style="border-radius:18px;overflow:hidden">${ph('034', { ratio: 'r32' })}</div><div class="chips mt-16">${SAMPLE}</div><h3 class="h2 mt-12">Matchday scarf collection</h3><p class="body mt-8">150 points. A sample reward: the club sets rewards, values, stock and expiry.</p><p class="meta mt-8">Your balance after: ${balance() - 150} points.</p><button class="btn block mt-16" type="button" data-act="ppConfirm">Redeem 150 points</button>`);
  },
  ppConfirm: () => {
    addTx({ type: 'redeem', pts: -150, label: 'Redeemed: matchday scarf collection (sample)', src: 'Reward catalogue (sample)', key: rid('rdm') });
    track('passport_redeemed', { pts: 150 }); Sheet.close(); renderPassport(); renderHomeDyn(); haptic(14);
    toast('Redeemed. Collection details come from the club (sample).');
  },
  ppReverse: () => {
    const reversed = new Set(S.ledger.filter((t) => t.type === 'reverse').map((t) => t.reverses));
    const last = S.ledger.filter((t) => t.type === 'earn' && !reversed.has(t.id)).sort((a, b) => b.at - a.at)[0];
    if (!last) { toast('Nothing left to reverse.'); return; }
    addTx({ type: 'reverse', pts: -last.pts, reverses: last.id, label: `Reversed: ${last.label}`, src: 'Admin adjustment · reason: duplicate scan (sample)', key: `rev:${last.id}` });
    if (last.key.startsWith('att:')) S.attended = S.attended.filter((id) => !last.key.includes(`:${id}:`));
    save(); audit('Passport reversal', `${last.id} −${last.pts} · duplicate scan (sample)`); track('passport_reversed', { pts: last.pts });
    renderPassport(); renderHomeDyn(); toast(`Reversed ${last.pts} points. The original entry stays in the ledger.`);
  },
  linkMember: () => {
    if (!S.account) { needAccount('Linking membership needs an account so the club can match your record.', ACT.linkMember); return; }
    S.membership = 'checking'; renderPassport();
    setTimeout(() => { S.membership = 'mock-confirmed'; save(); track('membership_linked'); renderPassport(); haptic(14); toast('Confirmed by the mock membership provider (sample).'); }, 1300);
  },
  joinMember: () => toast('Demo: this would open the club’s official membership page.'),
  'pr-us-': () => { S.prediction = { ...(S.prediction || { us: 0, them: 0 }), locked: false }; S.prediction.us = clamp(S.prediction.us - 1, 0, 9); renderPrediction(); },
  'pr-us+': () => { S.prediction = { ...(S.prediction || { us: 0, them: 0 }), locked: false }; S.prediction.us = clamp(S.prediction.us + 1, 0, 9); renderPrediction(); },
  'pr-them-': () => { S.prediction = { ...(S.prediction || { us: 0, them: 0 }), locked: false }; S.prediction.them = clamp(S.prediction.them - 1, 0, 9); renderPrediction(); },
  'pr-them+': () => { S.prediction = { ...(S.prediction || { us: 0, them: 0 }), locked: false }; S.prediction.them = clamp(S.prediction.them + 1, 0, 9); renderPrediction(); },
  prSave: () => { S.prediction = { ...(S.prediction || { us: 0, them: 0 }), locked: true, at: Date.now() }; save(); renderPrediction(); haptic(12); track('prediction_saved'); },
  quizPick: (el) => { if (QZ.picked !== null) return; QZ.picked = +el.dataset.i; if (QZ.picked === QUIZ[QZ.i].a) { QZ.score++; haptic(12); } renderQuiz(); },
  quizNext: () => {
    QZ.i++; QZ.picked = null;
    if (QZ.i >= QUIZ.length) { S.quizBest = Math.max(S.quizBest || 0, QZ.score); save(); track('quiz_completed', { score: QZ.score }); }
    renderQuiz();
  },
  quizAgain: () => { QZ.i = 0; QZ.score = 0; QZ.picked = null; renderQuiz(); },
  vote: (el) => { S.vote = +el.dataset.i; save(); renderPoll(); haptic(10); track('poll_vote'); },
  upload: uploadSheet,
  removeMoment: (el) => { const m = S.moments.find((x) => x.id === el.dataset.id); if (m) { m.status = 'removed'; save(); renderMoments(); renderModQueue(); toast('Removed. It won’t be reviewed or shown.'); } },
  rsvp: (el) => {
    const id = el.dataset.id;
    S.rsvps = S.rsvps.includes(id) ? S.rsvps.filter((x) => x !== id) : [...S.rsvps, id];
    save(); renderWatch(); if (S.rsvps.includes(id)) { haptic(10); track('watch_party_rsvp'); toast('You’re on the list (demo). The organiser shares the address.'); }
  },
  code: () => Sheet.open('Community code', `<div style="border-radius:18px;overflow:hidden">${ph('047', { ratio: 'r45' })}</div><ul class="mt-16" style="padding-left:20px;color:var(--text-2);line-height:1.6">${['Respect every supporter, player and official.', 'No harassment, hate speech, threats or doxxing.', 'No impersonation, scams or unauthorised advertising.', 'Nothing that encourages dangerous behaviour on matchday.', 'Fan uploads are reviewed before anyone else sees them.', 'Report anything that worries you. Moderators record every decision and reason.'].map((x) => `<li style="margin:8px 0">${x}</li>`).join('')}</ul>`),
  report: () => Sheet.open('Report', `<p class="body">Tell us what’s wrong. A moderator reviews every report and records the decision.</p>
    <div class="choice mt-16" role="group" aria-label="Reason">${['Harassment or hate', 'Threat or danger', 'Spam or scam', 'Someone under 18', 'My photo, without permission', 'Something else'].map((r, i) => `<button type="button" data-rep="${i}" aria-pressed="false">${r}</button>`).join('')}</div>
    <div class="field mt-16"><label for="repTx">Details (optional)</label><textarea class="input" id="repTx"></textarea></div>
    <button class="btn block mt-16" type="button" data-act="repSend">Send report</button>
    <p class="meta mt-12">If someone is in danger, speak to a steward or call 112.</p>`, { onOpen: (b) => $$('[data-rep]', b).forEach((x) => x.addEventListener('click', () => $$('[data-rep]', b).forEach((y) => y.setAttribute('aria-pressed', y === x)))) }),
  repSend: () => { const r = rid('RPT', 4); Sheet.close(); audit('Report received', r, 'Supporter'); toast(`Report ${r} received (demo). A moderator will review it.`); },
  video: (el) => {
    const v = MEDIA.video.find((x) => x.id === el.dataset.id);
    track('content_view', { video: v.id });
    Sheet.open('Pirates TV', `<div style="position:relative;border-radius:18px;overflow:hidden">${ph(v.photo, { ratio: 'r169', cls: 'scrim-b' })}<span style="position:absolute;inset:0;display:grid;place-items:center;z-index:3"><span style="width:68px;height:68px;border-radius:50%;background:rgba(255,255,255,.92);color:#000;display:grid;place-items:center">${ic('play', 'i i-f')}</span></span></div>
      <div class="chips mt-16">${chip('Placeholder', 'sample')}${chip(v.dur, 'tbc', 'clock')}${chip('Rights pending', 'tbc', 'lock')}</div>
      <h3 class="h2 mt-12">${esc(v.title)}</h3><p class="body mt-8">Club-owned video plays here once broadcast, music and likeness rights are cleared. Nothing is streamed in this concept.</p>
      <label class="flex between mt-16" style="cursor:pointer"><span class="body">${ic('cc', 'i i-s')} Captions</span><span class="switch"><input type="checkbox" checked aria-label="Captions"><span></span></span></label>
      <label class="flex between mt-12" style="cursor:pointer"><span class="body">Low-data playback</span><span class="switch"><input type="checkbox" aria-label="Low-data playback"><span></span></span></label>`);
  },
  audio: (el) => {
    const a = MEDIA.audio.find((x) => x.id === el.dataset.id);
    Sheet.open('Pirates Audio', `<div style="border-radius:18px;overflow:hidden">${ph('050', { ratio: 'r169' })}</div><div class="chips mt-16">${chip('Placeholder', 'sample')}${chip(a.dur, 'tbc', 'clock')}</div><h3 class="h2 mt-12">${esc(a.title)}</h3><p class="body mt-8">${esc(a.dek)}</p><div class="progress mt-16"><i style="width:0%"></i></div><p class="meta mt-8">Episodes play here once published. A transcript accompanies every episode.</p>`);
  },
  product: (el) => {
    const id = el.dataset.id;
    const P = { kit: ['Away kit', BRAND.kit ? '<span class="ph pkit" role="img" aria-label="Away jersey and shorts" style="display:block;aspect-ratio:4/5;background-color:#fff;background-size:cover;background-position:center top"></span>' : `<span class="kit-slot sheet">${crest('lg')}</span>`, BRAND.kit ? 'Club product photo supplied for the concept. Sizes, price and stock come from the official store.' : 'The store’s own product photo goes here. Sizes, price and stock come from the official store.'],
      scarf: ['Supporter scarf', ph('036', { ratio: 'r11' }), 'Sample product. Price and stock come from the official store.'],
      range: ['Official store', ph('037', { ratio: 'r169' }), 'The full range lives on the club’s official store.'] }[id];
    Sheet.open('Official Shop', `<div style="border-radius:18px;overflow:hidden">${P[1]}</div><h3 class="h2 mt-16">${P[0]}</h3><p class="body mt-8">${P[2]}</p><button class="btn block mt-16" type="button" data-act="shopGo">${ic('ext')}Continue to the official store (demo)</button><p class="meta mt-12">Pirates One never takes payment. Passport points are added after the store confirms the order.</p>`);
  },
  shopGo: () => { track('shop_handoff'); Sheet.close(); toast('Demo: this would open the club’s official store.'); },
  offer: () => { track('offer_viewed'); Sheet.open('Partner offer (sample)', `<div style="border-radius:18px;overflow:hidden">${ph('054', { ratio: 'r169' })}</div><div class="chips mt-16">${chip('Partner content', 'tbc', 'tag')}${SAMPLE}</div><p class="body mt-12">A placeholder partner offer. Terms, eligibility and validity come from the approved partner agreement. Viewing an offer never earns points and never shares your details with the partner.</p>`); },
  asset: (el) => {
    const p = MANIFEST.photos.find((x) => x.id === el.dataset.id);
    const r = { '16:9': 'r169', '3:2': 'r32', '4:5': 'r45', '3:4': 'r34', '1:1': 'r11' }[p.ratio];
    Sheet.open(`Photo ${p.id}`, `<div style="border-radius:18px;overflow:hidden">${ph(p.id, { ratio: r })}</div>
      <div class="chips mt-16">${chip('AI concept photo', 'tbc')}${chip(p.ratio, 'tbc')}${p.flag ? chip('Review flag', 'warn', 'alert') : chip('No flags', 'ok', 'check')}</div>
      <h3 class="h2 mt-12">${esc(p.title)}</h3>
      ${p.flag ? `<div class="notice warn mt-12">${ic('alert')}<div><p class="body">${esc(p.flag)}</p></div></div>` : ''}
      <dl class="kv mt-16" style="grid-template-columns:auto 1fr"><dt>Used in</dt><dd>${esc(p.use)}</dd><dt>Placement brief</dt><dd>${esc(p.placement)}</dd><dt>Section</dt><dd>${esc(p.section)}</dd><dt>Size in app</dt><dd>${p.width} × ${p.height} px · ${Math.round(p.bytes / 1024)} KB WebP</dd><dt>Camera</dt><dd>${esc(p.camera)}</dd><dt>Lens and exposure</dt><dd>${esc(p.lens)}</dd><dt>Master file</dt><dd style="word-break:break-all">${esc(p.source)}</dd></dl>
      <p class="kicker mt-20">Alt text</p><p class="body mt-6">${esc(p.alt)}</p>
      <details class="card mt-16"><summary class="h4" style="cursor:pointer">Generation prompt</summary><p class="meta mt-12">${esc(MANIFEST.model)} · ${esc(MANIFEST.settings)}</p><p class="body mt-8" style="font-size:15px">${esc(p.prompt)}</p></details>`);
  },
  askChip: (el) => { $('#askQ').value = el.dataset.q; answer(el.dataset.q); },
  route: (el) => { const r = ROUTES[el.dataset.r]; track('help_route', { route: el.dataset.r }); Sheet.open(r[0], `<p class="body">${r[1]}</p><div class="notice mt-16">${ic('info')}<div><p><b>Not confirmed in this concept</b></p><p class="body mt-6">Phone numbers, emails and opening hours are supplied by the club. We don’t invent them.</p></div></div><p class="meta mt-16">Emergency: call 112 from a mobile, or 10111 for the police.</p>`); },
  signIn: () => needAccount('Create a demo account to try the features that need one. Browsing stays open to guests.'),
  signOut: () => { supporterId(); S.account = null; save(); renderAccountBits(); renderPassport(); toast('Signed out. You can keep browsing as a guest.'); },
  dataReq: (el) => { if (!S.account) { needAccount('Data requests need an account so the club can verify it’s you.'); return; } const r = rid('DSR', 4); audit('Data request logged', `${el.dataset.k} · ${r}`, 'Supporter'); toast(`Request ${r} logged (demo). The club responds under its privacy policy.`); },
  resetDemo: () => Sheet.open('Reset the demo?', `<p class="body">This clears your demo account, plans, points, moments and consent record from this device. It can’t be undone.</p><button class="btn red block mt-16" type="button" data-act="resetGo">Reset this device</button><button class="btn ghost block mt-8" type="button" data-close>Keep everything</button>`),
  resetGo: () => { try { localStorage.removeItem(KEY); } catch (_) { /* nothing stored */ } location.hash = '#home'; location.reload(); },
  guardian: (el) => { const m = [...S.moments, ...S.queue].find((x) => x.id === el.dataset.id); if (!m || !canModerate()) return; m.guardian = true; save(); audit('Guardian permission recorded', `${m.id} (demo)`); renderModQueue(); },
  approve: (el) => moderate(el.dataset.id, 'approved'),
  reject: (el) => moderate(el.dataset.id, 'rejected'),
  ntDraft: () => {
    const title = $('#ntTitle').value.trim(), body = $('#ntBody').value.trim();
    if (!title || !body) { toast('Add a title and message.'); return; }
    const d = { id: rid('NT', 4), title, body, author: S.role, authorLabel: (ROLES.find((r) => r.id === S.role) || {}).label, at: Date.now(), status: 'awaiting' };
    S.drafts.push(d); save(); audit('Notice drafted', `${d.id} “${title}”`); renderDrafts(); toast('Submitted. A second person must approve it.');
  },
  ntApprove: (el) => {
    const d = S.drafts.find((x) => x.id === el.dataset.id);
    if (d.author === S.role) { toast('A second person must approve. Switch “Acting as” to another role (demo).'); return; }
    d.status = 'published';
    S.published.unshift({ id: d.id, kind: 'service', title: d.title, body: d.body, by: `${d.authorLabel}, approved by ${(ROLES.find((r) => r.id === S.role) || {}).label} (sample)`, at: Date.now(), expires: NEXT.ko });
    save(); audit('Notice approved and published', d.id); renderDrafts(); renderMatchdayDyn(); haptic(14);
    toast('Published to Notifications and Matchday.'); const dot = $('#bellDot'); if (dot) dot.hidden = false;
  },
};
function moderate(id, status) {
  if (!canModerate()) { toast('Only community moderators can decide.'); return; }
  const m = [...S.moments, ...S.queue].find((x) => x.id === id); if (!m) return;
  const reasons = status === 'approved' ? ['Meets the community code', 'Rights and consent confirmed'] : ['Not clearly matchday-related', 'Rights or consent unclear', 'Breaks the community code'];
  Sheet.open(status === 'approved' ? 'Approve moment' : 'Reject moment', `<p class="body">A reason is required and is recorded in the audit trail.</p>
    <div class="choice mt-16" role="group" aria-label="Reason">${reasons.map((r, i) => `<button type="button" data-reason="${esc(r)}" aria-pressed="${i === 0}">${r}</button>`).join('')}</div>
    <button class="btn ${status === 'approved' ? '' : 'red'} block mt-16" type="button" id="modGo">${status === 'approved' ? 'Approve' : 'Reject'}</button>`, { onOpen: (b) => {
    let reason = reasons[0];
    $$('[data-reason]', b).forEach((x) => x.addEventListener('click', () => { reason = x.dataset.reason; $$('[data-reason]', b).forEach((y) => y.setAttribute('aria-pressed', y === x)); }));
    $('#modGo', b).addEventListener('click', () => {
      m.status = status; m.reason = status === 'rejected' ? reason : ''; save();
      audit(status === 'approved' ? 'Fan Moment approved' : 'Fan Moment rejected', `${m.id} · ${reason}`);
      if (status === 'approved') track('fan_moment_approved');
      Sheet.close(); renderModQueue(); renderMoments(); haptic(12);
      toast(status === 'approved' ? 'Approved. It now shows in Approved moments.' : 'Rejected with a reason. The supporter sees the reason.');
    });
  } });
}
