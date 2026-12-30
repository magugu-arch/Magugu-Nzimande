/* ======================================================================
   Fan Moments on the big screen.
   A supporter books a moment, the club approves it, it runs at a home
   match and the clip comes back to the supporter. A birthday also brings
   the club's gift: a ticket to the next home match.

   The stadium screen is a photograph of a blank board (061 with supporters
   in the foreground, 062 wide). The moment is drawn onto the board as live
   markup, so it changes as you type and reads with JavaScript off.
   ====================================================================== */
const BS_TYPES = [
  { id: 'proposal', label: 'Proposal', icon: 'heart', photo: '064', ask: 'Who are you asking?', eg: 'Sindi', from: 'Spoko',
    head: (n) => n, line: 'Will you marry me?', join: ', ',
    note: 'One proposal slot a match. A club host calls you before the match and walks you both down to the touchline, so the whole stadium sees the question. It is filmed for you.' },
  { id: 'birthday', label: 'Birthday', icon: 'gift', photo: '063', ask: 'Who is the birthday for?', eg: 'Sipho Mabope', seat: true,
    head: (n) => `Happy Birthday ${n}`, line: 'amaBhakaniya wishes you a blessed day.', join: ', ',
    note: 'The stadium camera finds them in the stand as the greeting runs. A birthday moment also brings the club’s gift: a ticket to the next home match for the birthday supporter.' },
  { id: 'anniversary', label: 'Anniversary', icon: 'star', photo: '065', ask: 'Who is celebrating?', eg: 'Ma and Pa Dlamini',
    head: (n) => `Happy anniversary ${n}`, line: 'Still side by side at Orlando.' },
  { id: 'milestone', label: 'Milestone', icon: 'passport', photo: '041', ask: 'Whose milestone is it?', eg: 'Mandla',
    head: (n) => `Salute, ${n}`, line: '50 home matches. Once a Pirate, always a Pirate.',
    note: 'First match, 10th match, 50th match and welcome-home moments are checked against Buccaneer Passport stamps. They are included for members.' },
  { id: 'matric', label: 'Matric pass', icon: 'trophy', photo: '066', ask: 'Who passed?', eg: 'Naledi',
    head: (n) => `Well done ${n}`, line: 'Matric passed. The Buccaneers are proud of you.' },
  { id: 'baby', label: 'Baby on the way', icon: 'spark', photo: '067', ask: 'Who is expecting?', eg: 'Zanele and Themba',
    head: (n) => `Congratulations ${n}`, line: 'A little Buccaneer is on the way.' },
  { id: 'branch', label: 'Branch', icon: 'users', photo: '068', ask: 'Which branch or family?', eg: 'Soweto Central Branch',
    head: (n) => n, line: '10 years strong.' },
  { id: 'tribute', label: 'Tribute', icon: 'flag', photo: '069', ask: 'Who are we remembering?', eg: 'Bra Joe',
    head: (n) => `In loving memory of ${n}`, line: 'Once a Pirate, always a Pirate.',
    note: 'A tribute is agreed with the family and approved by the club before it runs.' },
];
const BS_TYPE = Object.fromEntries(BS_TYPES.map((t) => [t.id, t]));
// The moments the stage cycles through, the proposal first. Names are examples: Spoko is asking Sindi.
const BS_SAMPLES = BS_TYPES.map((t) => ({ id: `s-${t.id}`, type: t.id, name: t.eg, line: t.line, photo: t.photo, from: t.from || '' }));
const BS_SLOTS = [{ id: 'pre', label: 'Pre-match', start: 'the pre-match show', ran: 'before the match' }, { id: 'half', label: 'Half-time', start: 'half-time', ran: 'at half-time' }];

/* The four key moments (shown large on Home and on the Fan Moments screen) and the ones supporters also ask for.
   `rail` is the portrait photo used where the card is a tall tile. */
const FM_KEY = [
  { n: '01', type: 'proposal', photo: '064', rail: '064', title: 'Proposal and anniversary', short: 'Sindi, will you marry me?',
    eg: 'Sindi, will you marry me?', by: 'Spoko',
    d: 'One proposal slot a match, planned with the club and filmed for the couple. A moment no other gift can buy.', tag: ['One proposal a match', 'heart'] },
  { n: '02', type: 'birthday', photo: '063', rail: '063', title: 'Birthday', short: 'Happy Birthday Sipho Mabope', story: ['birthdaystory', 'See Sipho’s birthday in three pictures'],
    eg: 'Happy Birthday Sipho Mabope, amaBhakaniya wishes you a blessed day.',
    d: 'Booked by family, friends or a branch. The camera finds them in the stand, the whole stadium shares the surprise, and they win a ticket to the next home match.', tag: ['Children: guardian consent', 'shield'] },
  { n: '03', type: 'milestone', photo: '066', rail: '066', title: 'First match and milestones', short: 'Well done Naledi. Matric passed.',
    eg: 'Well done Naledi. Matric passed.',
    d: 'First match, 10th match, 50th match, welcome home, graduation, a matric pass. Linked to the Buccaneer Passport, so loyalty is recognised in public.', tag: ['Included for members', 'passport'] },
  { n: '04', type: 'branch', photo: '068', rail: '068', title: 'Branch and family moments', short: 'Soweto Central Branch. 10 years strong.',
    eg: 'Soweto Central Branch. 10 years strong.',
    d: 'A branch anniversary, a baby on the way, a family reunion at Orlando, a memorial tribute approved by the club. The community sees itself in the stadium.', tag: ['Branches and families', 'users'] },
];
const FM_MORE = [
  { type: 'anniversary', photo: '065', kicker: 'Anniversary', title: 'An anniversary in the stands', meta: 'Years together, most of them at Orlando' },
  { type: 'baby', photo: '067', kicker: 'Family', title: 'A baby on the way', meta: 'Tell the whole family at once' },
  { type: 'tribute', photo: '069', kicker: 'Tribute', title: 'A tribute, approved by the club', meta: 'Agreed with the family first' },
];
/* The birthday story, told in three pictures of the same supporter (Sipho is an example name). */
const FM_BDAY = [
  { photo: '072', t: 'The camera finds him', d: 'It is Sipho’s birthday. His friends booked the moment and gave his seat, so at half-time the stadium camera finds him in the stand.' },
  { photo: '073', t: 'The whole stadium wishes him well', d: '“Happy Birthday Sipho Mabope, amaBhakaniya wishes you a blessed day.” His face and his name on the big screen, in front of everyone.' },
  { photo: '074', t: 'He wins a ticket to the next home match', d: 'A minute later his phone tells him: because it is his birthday, he has won a ticket to the next home match.' },
];
const BS_BANNED = /\b(bet|bets|betting|odds|casino|wager|jackpot)\b/i;

const bsHome = () => FIXTURES.men.filter((f) => f.home);
const bsFixture = (id) => bsHome().find((f) => f.id === id) || bsHome()[0];
const bsSlot = (id, say = 'label') => (BS_SLOTS.find((s) => s.id === id) || BS_SLOTS[1])[say];
const bsWhen = (b) => { const f = bsFixture(b.fx); return [`${fixtureTitle(f)} · ${dShort(f.ko)}`, bsSlot(b.slot)]; };
const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);
// Who is asking. Only a proposal is signed on the board: its two lines are short, so the name always fits.
const bsFrom = (b) => (b.type === 'proposal' && b.from ? String(b.from).trim() : '');
// The moment as one sentence, for captions, lists and screen readers.
const bsSentence = (b) => {
  const t = BS_TYPE[b.type], h = t.head(b.name);
  const said = t.join ? `${h}${t.join}${b.type === 'proposal' ? lowerFirst(b.line) : b.line}` : `${h}. ${b.line}`;
  return bsFrom(b) ? `${said} From ${bsFrom(b)}.` : said;
};
// The club's birthday gift is a ticket to the home match after the one the moment runs at.
const bsGiftFx = (b) => { const h = bsHome(), i = h.findIndex((f) => f.id === b.fx); return i > -1 && h[i + 1] ? h[i + 1] : null; };
const bsGiftWhen = (b) => { const f = bsGiftFx(b); return f ? `${fixtureTitle(f)}, ${dShort(f.ko)}` : ''; };
const bsAll = () => [...S.bookings, ...S.bsQueue];
const bsFind = (id) => bsAll().find((b) => b.id === id);

if (!S.bookings) S.bookings = [];
if (!S.inbox) S.inbox = [];
if (!S.bsQueue) S.bsQueue = [
  { id: 'bq1', type: 'birthday', name: 'Lwazi', line: '9 today. amaBhakaniya wishes you a blessed day.', photo: '029', child: true, status: 'guardian', who: 'Parent (sample)', fx: 'f1', slot: 'pre', at: Date.now() - 70 * 6e4 },
  { id: 'bq2', type: 'proposal', name: 'Sindi', line: 'Will you marry me?', from: 'Spoko', photo: '064', child: false, status: 'pending', who: 'Supporter (sample)', fx: 'f1', slot: 'half', at: Date.now() - 35 * 6e4 },
];

/* ---------- The board ---------- */
// Type size follows the length of the line, so a short name fills the board and a long one still fits.
const ledFit = (s) => (s.length <= 8 ? 'l1' : s.length <= 14 ? 'l2' : s.length <= 28 ? 'l3' : s.length <= 44 ? 'l4' : 'l5');
function ledCard(b, cls = '') {
  const t = BS_TYPE[b.type] || BS_TYPES[0];
  const head = t.head(b.name);
  const pic = b.photo === 'local'
    ? (LOCAL_URLS[b.id] ? `<span class="led-ph" style="background-image:url(${LOCAL_URLS[b.id]})"></span>` : `<span class="led-ph led-ph-none">${ic('image')}</span>`)
    : `<span class="led-ph p${b.photo}"></span>`;
  const from = bsFrom(b);
  return `<span class="led-card ${cls}${from ? ' has-from' : ''}" data-type="${t.id}">${pic}${BRAND.crest ? '<span class="crest led-crest"></span>' : ''}<span class="led-tx"><span class="led-m ${ledFit(head)}">${esc(head)}</span><span class="led-s">${esc(b.line)}</span>${from ? `<span class="led-f">From ${esc(from)}</span>` : ''}</span></span>`;
}
// kind: 'tall' = plate 061 (supporters in the foreground), 'wide' = plate 062.
function bigscreen(kind, inner, label = '') {
  return `<div class="bigscreen bs-${kind}"><div class="bs-in"><span class="ph p${kind === 'tall' ? '061' : '062'} bs-plate" aria-hidden="true"></span><div class="led"${label ? ` role="img" aria-label="${esc(label)}"` : ' aria-hidden="true"'}>${inner}</div></div></div>`;
}

/* ---------- The stage on the Fan Moments screen ---------- */
const BSR = { i: 0, timer: 0, user: false };
function bsShow(i, user = false) {
  const cards = $$('#bsStage .led-card'); if (!cards.length) return;
  BSR.i = (i + cards.length) % cards.length;
  cards.forEach((c, k) => { c.classList.toggle('on', k === BSR.i); });
  $$('#bsPick button').forEach((b, k) => b.setAttribute('aria-pressed', k === BSR.i));
  const now = $('#bsNow'); if (now) now.textContent = `“${bsSentence(BS_SAMPLES[BSR.i])}”`;
  if (user) {
    BSR.user = true; clearInterval(BSR.timer); haptic(8);
    const btn = $$('#bsPick button')[BSR.i], rail = $('#bsPick');
    if (btn && rail) rail.scrollTo({ left: btn.offsetLeft - (rail.clientWidth - btn.offsetWidth) / 2, behavior: reduced() ? 'auto' : 'smooth' });
  }
}
// The board changes by itself until the supporter picks a moment; then it is theirs to drive.
function bsAuto(on) {
  clearInterval(BSR.timer);
  if (on) BSR.user = false;
  if (on && !reduced()) BSR.timer = setInterval(() => { if (!document.hidden && !Sheet.isOpen && !BSR.user) bsShow(BSR.i + 1); }, 4200);
}

/* ---------- Your bookings ---------- */
const BS_STATUS = {
  pending: () => chip('Waiting for club approval', 'priv', 'clock'),
  guardian: () => chip('Guardian consent check', 'warn', 'shield'),
  approved: () => chip('Approved · scheduled', 'ok', 'check'),
  shown: () => chip('Clip ready', 'ok', 'play'),
  declined: () => chip('Not approved', 'tbc'),
};
const BS_TRACK = ['Requested', 'Approved', 'On screen', 'Clip'];
function bookingCard(b) {
  const done = { pending: 1, guardian: 1, approved: 2, shown: 4, declined: 0 }[b.status];
  const acts = b.status === 'shown'
    ? `<div class="btn-row mt-16"><button class="btn" type="button" data-act="bsClip" data-id="${b.id}">${ic('play')}Watch your clip</button><button class="btn ghost" type="button" data-act="bsShare" data-id="${b.id}">${ic('share')}Share</button></div>`
    : b.status === 'declined'
      ? `<p class="meta mt-12" data-k="why">Reason: <bdi>${esc(b.reason || 'Not given')}</bdi>. You have not been charged.</p><button class="textlink mt-8" type="button" data-act="bsWithdraw" data-id="${b.id}">Remove</button>`
      : `<p class="meta mt-12">${b.status === 'approved' ? `Be in your seat ten minutes before <bdi>${esc(bsSlot(b.slot, 'start'))}</bdi>.` : b.status === 'guardian' ? 'The club confirms the guardian’s consent before it can be approved.' : 'A moderator checks it against the community code.'}</p>
        <div class="btn-row mt-12">${b.status === 'guardian' ? '' : `<button class="btn ghost sm" type="button" data-act="bsDemo" data-id="${b.id}">Demo: skip to matchday</button>`}<a class="btn line sm" href="#console/bigscreen">Open the club console</a></div>
        <button class="textlink mt-12" type="button" data-act="bsWithdraw" data-id="${b.id}">Withdraw the request</button>`;
  const gw = bsGiftWhen(b);
  const gift = b.status === 'shown' && b.ticket ? `<div class="gift mt-16" id="gift-${b.id}">${ic('ticket')}<div>
        <p class="kicker">Birthday ticket · won</p>
        <p class="gift-h">Happy birthday, ${esc(b.name)}!</p>
        <p class="body mt-6">You have won a ticket to our next home match${gw ? `: ${esc(gw)}` : ''}.</p>
        ${b.ticket === 'claimed'
    ? `<p class="gift-ok">${ic('check')}<span>Claim started with the official seller (demo). No ticket was issued.</span></p>`
    : `<button class="btn sm mt-12" type="button" data-act="bsTicket" data-id="${b.id}">Claim your ticket</button>`}
        <p class="meta mt-10">${b.child ? 'For a child, the club arranges the ticket with the guardian.' : `This message goes to ${esc(b.name)}’s Pirates One.`} In this demo it arrives on this phone.</p></div></div>` : '';
  return `<article class="card flush bk" id="bk-${b.id}">${bigscreen('wide', ledCard(b, 'on'), bsSentence(b))}
    <div class="card-body">
      <div class="flex between"><h3 class="h3">${esc(BS_TYPE[b.type].label)} · ${esc(b.name)}</h3>${BS_STATUS[b.status]()}</div>
      <p class="meta mt-6">${pieces([...bsWhen(b), b.seat])}</p>
      ${b.status === 'declined' ? '' : `<ol class="bk-track mt-16" aria-label="Progress">${BS_TRACK.map((l, i) => `<li class="${i < done ? 'done' : ''}"${i === done - 1 ? ' aria-current="step"' : ''}>${l}</li>`).join('')}</ol>`}
      ${acts}${gift}
    </div></article>`;
}
function renderBookings() {
  const el = $('#bsMine'); if (!el) return;
  el.innerHTML = S.bookings.length ? `<div class="stack" style="--gap:14px">${S.bookings.map(bookingCard).join('')}</div>`
    : `<div class="empty card">${ic('tv')}<p>No bookings yet. When you book a moment, you follow it here: requested, approved, on the big screen, clip ready.</p></div>`;
}

/* ---------- Book a moment ---------- */
function bookSheet(el) {
  const preset = el && el.dataset ? el.dataset.type : '';
  if (!S.account) { needAccount('Booking a moment needs an account, so the club can reach you and send you the clip.', () => bookSheet(el)); return; }
  const st = { type: BS_TYPE[preset] ? preset : 'birthday', name: '', line: '', from: S.account.name || '', seat: '', fx: bsHome()[0].id, slot: 'half', photo: null, url: null, child: false };
  const draft = () => ({ id: 'draft', type: st.type, name: st.name || BS_TYPE[st.type].eg, line: st.line || BS_TYPE[st.type].line, from: st.from, photo: st.photo || BS_TYPE[st.type].photo });
  const choice = (attr, items, on) => items.map(([v, l, i]) => `<button type="button" data-${attr}="${v}" aria-pressed="${v === on}">${i ? ic(i) : ''}${esc(l)}</button>`).join('');
  Sheet.open('Book a big-screen moment', `
    <div class="bk-prev" id="bkPrev">${bigscreen('wide', ledCard(draft(), 'on'))}<span class="chip dark bk-prev-tag">${ic('tv')}Live preview</span></div>
    <form id="bkForm" class="stack mt-16" style="--gap:18px" novalidate>
      <fieldset class="fs"><legend>What are we celebrating?</legend><div class="choice mt-8">${choice('bktype', BS_TYPES.map((t) => [t.id, t.label, t.icon]), st.type)}</div></fieldset>
      <div id="bkNote"></div>
      <div class="field"><label for="bkName" id="bkNameLab"></label><input class="input" id="bkName" maxlength="26" autocomplete="off" enterkeyhint="next"></div>
      <div class="field" id="bkFromF" hidden><label for="bkFrom">Your name on the screen</label><input class="input" id="bkFrom" maxlength="14" autocomplete="off" enterkeyhint="next"><p class="meta">Shown under the question as “From …”, so they know who is asking.</p></div>
      <div class="field" id="bkSeatF" hidden><label for="bkSeat">Where they sit <span class="opt">(optional)</span></label><input class="input" id="bkSeat" maxlength="32" autocomplete="off" enterkeyhint="next" placeholder="Block 12, row F, seat 21"><p class="meta">So the stadium camera can find them in the stand. You can add it later, once you have the tickets.</p></div>
      <div class="field"><label for="bkLine">Your message</label><textarea class="input" id="bkLine" maxlength="64" rows="2"></textarea><p class="meta"><span id="bkCount">0</span> of 64 characters. No betting, no abuse, no brand names.</p></div>
      <fieldset class="fs"><legend>Home match</legend><div class="choice mt-8">${choice('bkfx', bsHome().map((f) => [f.id, `${dShort(f.ko)} · ${OPP[f.opp].name}`]), st.fx)}</div><p class="meta mt-8">Slots are limited each match, and there is one proposal slot a match (sample fixtures).</p></fieldset>
      <fieldset class="fs"><legend>When it runs</legend><div class="choice mt-8">${choice('bkslot', BS_SLOTS.map((s) => [s.id, s.label]), st.slot)}</div></fieldset>
      <fieldset class="fs"><legend>Photo for the screen</legend>
        <div class="btn-row mt-8"><label class="btn ghost" for="bkFile">${ic('camera')}Choose a photo</label><button class="btn ghost" type="button" id="bkSample">Use a sample photo</button></div>
        <input class="sr" type="file" id="bkFile" accept="image/*"><p class="meta mt-8" id="bkPhotoNote">No photo yet. The preview shows a sample.</p></fieldset>
      <label class="check"><input type="checkbox" id="bkOk"><span>Everyone shown or named has agreed, and I have the right to use this photo.</span></label>
      <fieldset class="fs"><legend>Is it for, or does it show, anyone under 18?</legend><div class="choice mt-8">${choice('bkkid', [['no', 'No'], ['yes', 'Yes']], 'no')}</div></fieldset>
      <div id="bkKid"></div>
      <p class="meta">Nothing runs without club approval. You can withdraw the request before the match.</p>
      <button class="btn block" type="submit">Send to the club for approval</button>
    </form>`, { onOpen: (b) => {
    const led = $('#bkPrev .led', b), name = $('#bkName', b), line = $('#bkLine', b), from = $('#bkFrom', b), seat = $('#bkSeat', b);
    from.value = st.from;
    const paint = () => { led.innerHTML = ledCard(draft(), 'on'); };
    const press = (attr, val) => $$(`[data-${attr}]`, b).forEach((x) => x.setAttribute('aria-pressed', x.dataset[attr] === val));
    const setType = () => {
      const t = BS_TYPE[st.type];
      $('#bkNameLab', b).textContent = t.ask; name.placeholder = t.eg; line.placeholder = t.line;
      $('#bkFromF', b).hidden = st.type !== 'proposal';
      $('#bkSeatF', b).hidden = !t.seat;
      $('#bkNote', b).innerHTML = t.note ? `<div class="notice">${ic('info')}<div><p class="body">${esc(t.note)}</p></div></div>` : '';
      if (!st.photo || st.photo !== 'local') { if (st.photo) st.photo = t.photo; }
      paint();
    };
    $$('[data-bktype]', b).forEach((x) => x.addEventListener('click', () => { st.type = x.dataset.bktype; press('bktype', st.type); setType(); }));
    $$('[data-bkfx]', b).forEach((x) => x.addEventListener('click', () => { st.fx = x.dataset.bkfx; press('bkfx', st.fx); }));
    $$('[data-bkslot]', b).forEach((x) => x.addEventListener('click', () => { st.slot = x.dataset.bkslot; press('bkslot', st.slot); }));
    // The board follows the keyboard, one for one.
    name.addEventListener('input', () => { st.name = name.value.trim(); paint(); });
    from.addEventListener('input', () => { st.from = from.value.trim(); paint(); });
    seat.addEventListener('input', () => { st.seat = seat.value.trim(); });
    line.addEventListener('input', () => { st.line = line.value.trim(); $('#bkCount', b).textContent = line.value.length; paint(); });
    $('#bkFile', b).addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      if (!/^image\//.test(f.type) || f.size > 15 * 1048576) { toast('Please choose an image under 15 MB.'); return; }
      if (st.url) URL.revokeObjectURL(st.url);
      st.url = URL.createObjectURL(f); st.photo = 'local'; LOCAL_URLS.draft = st.url;
      $('#bkPhotoNote', b).textContent = 'Your photo is on the board. In this concept it stays on your device.'; paint();
    });
    $('#bkSample', b).addEventListener('click', () => { st.photo = BS_TYPE[st.type].photo; $('#bkPhotoNote', b).textContent = 'Using a sample photo.'; paint(); haptic(8); });
    $$('[data-bkkid]', b).forEach((x) => x.addEventListener('click', () => {
      st.child = x.dataset.bkkid === 'yes'; press('bkkid', x.dataset.bkkid);
      $('#bkKid', b).innerHTML = st.child ? `<div class="notice warn">${ic('shield')}<div><p><b>Guardian consent</b></p><p class="body mt-6">A child’s moment runs only with a parent or guardian’s consent. The club confirms it before the moment can be approved.</p></div></div>
        <label class="check"><input type="checkbox" id="bkGuard" ${st.guard ? 'checked' : ''}><span>I am the parent or guardian, or I hold their written consent.</span></label>` : '';
    }));
    $('#bkKid', b).addEventListener('change', (e) => { if (e.target.id === 'bkGuard') st.guard = e.target.checked; });
    setType();
    $('#bkForm', b).addEventListener('submit', (e) => {
      e.preventDefault();
      if (!st.name) { name.focus(); toast('Add the name for the screen.'); return; }
      if (BS_BANNED.test(`${st.name} ${st.line} ${st.from} ${st.seat}`)) { line.focus(); toast('Betting words can’t run on the big screen.'); return; }
      if (!st.photo) { toast('Choose a photo, or use a sample one.'); return; }
      if (!$('#bkOk', b).checked) { toast('Please confirm consent and photo rights.'); return; }
      if (st.child && !$('#bkGuard', b).checked) { toast('A guardian’s consent is needed for anyone under 18.'); return; }
      const bk = { id: rid('BS', 4), type: st.type, name: st.name, line: st.line || BS_TYPE[st.type].line, from: st.type === 'proposal' ? st.from : '', seat: BS_TYPE[st.type].seat ? st.seat : '', fx: st.fx, slot: st.slot, photo: st.photo, child: st.child, status: st.child ? 'guardian' : 'pending', who: S.account.name, at: Date.now() };
      if (st.photo === 'local') LOCAL_URLS[bk.id] = st.url;
      S.bookings.unshift(bk); save(); track('big_screen_booked', { type: bk.type, child: bk.child });
      Sheet.close(); haptic(16); renderBookings(); renderBsQueue();
      toast(`${bk.child ? 'Sent. The club confirms guardian consent first.' : 'Sent. The club reviews it before it can run.'} It is under Your bookings, further down this screen.`);
      setTimeout(() => { const c = $(`#bk-${bk.id}`); if (c) c.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' }); }, 420);
    });
  } });
}

/* ---------- The clip ---------- */
function clipSheet(id) {
  const b = bsFind(id); if (!b) return;
  Sheet.open('Your big-screen clip', `
    <div class="clip" id="clip">${bigscreen('tall', ledCard(b, 'on'), bsSentence(b))}<span class="chip live clip-tag">Clip</span><span class="clip-bar" aria-hidden="true"><span></span></span></div>
    <p class="h3 mt-16">“${esc(bsSentence(b))}”</p>
    <p class="meta mt-6">${pieces(bsWhen(b))} · sample</p>
    <div class="btn-row mt-16"><button class="btn" type="button" data-act="bsShare" data-id="${b.id}">${ic('share')}Share the clip</button><button class="btn ghost" type="button" id="clipAgain">${ic('refresh')}Play again</button></div>
    <p class="meta mt-12">In this concept the clip is a preview drawn onto a sample photo. In production it is the venue’s recording of the screen and the stand, delivered to your Fan Moments.</p>`, { onOpen: (body) => {
    const clip = $('#clip', body);
    const play = () => { clip.classList.remove('play'); void clip.offsetWidth; clip.classList.add('play'); };
    $('#clipAgain', body).addEventListener('click', () => { play(); haptic(8); });
    play(); track('big_screen_clip_viewed');
  } });
}
function bsShare(id) {
  const b = bsFind(id); if (!b) return;
  const text = `“${bsSentence(b)}” On the big screen with Pirates One (concept, sample).`;
  track('big_screen_clip_shared');
  shareOut(text);
}

/* ---------- The birthday ticket ---------- */
// The message says a ticket is won; the ticket itself is issued by the official seller, never by this app.
function ticketSheet(id) {
  const b = bsFind(id); if (!b || !b.ticket) return;
  const gw = bsGiftWhen(b);
  Sheet.open('Your birthday ticket', `
    <div class="gift-card">${ic('ticket')}
      <p class="gift-big">Happy birthday,<br>${esc(b.name)}!</p>
      <p class="body mt-8">You have won a ticket to our next home match.</p></div>
    <dl class="kv mt-16">${gw ? `<dt>Match</dt><dd>${esc(gw)}</dd>` : ''}<dt>Ticket</dt><dd>1 · sample</dd><dt>Price</dt><dd>The club’s gift</dd><dt>Issued by</dt><dd>The official seller</dd></dl>
    ${b.ticket === 'claimed'
    ? `<div class="notice mt-16">${ic('check')}<div><p class="body">Claim started with the official seller (demo). No ticket was issued.</p></div></div>`
    : `<button class="btn block mt-20" type="button" data-act="bsClaim" data-id="${b.id}">${ic('ext')}Claim with the official seller (demo)</button>`}
    <p class="meta mt-12">Pirates One never sells tickets and never shows an entry code. The seller issues the ticket to the supporter’s account with them. The club sets the rule for birthday tickets; this one is a sample.</p>`);
  track('birthday_ticket_opened');
}

/* ---------- Club console: approve, schedule, run ---------- */
function renderBsQueue() {
  const q = $('#bsQueue'); if (!q) return;
  const can = canModerate(), off = can ? '' : 'aria-disabled="true"';
  const item = (b) => `
    <div class="bsq-item" data-k="${b.status === 'approved' ? 's' : 'w'}-${b.id}">${bigscreen('wide', ledCard(b, 'on'), bsSentence(b))}
      <p class="h4 mt-12">${esc(bsSentence(b))}</p>
      <div class="chips mt-8">${BS_STATUS[b.status]()}${chip(BS_TYPE[b.type].label, 'tbc', BS_TYPE[b.type].icon)}${b.type === 'birthday' ? chip('Birthday ticket', 'tbc', 'ticket') : ''}</div>
      <p class="meta mt-8">${pieces([b.who, ...bsWhen(b), b.seat && `camera: ${b.seat}`, b.child && 'for a minor'])}</p>
      ${b.status === 'guardian' ? `<button class="btn ghost sm mt-12" type="button" data-act="bsGuardian" data-id="${b.id}" ${off}>Guardian consent confirmed (demo)</button>` : ''}
      ${b.status === 'approved'
    ? `<div class="btn-row mt-12"><button class="btn sm" type="button" data-act="bsRun" data-id="${b.id}" ${off}>${ic('tv')}Run on the big screen (demo)</button></div>`
    : `<div class="btn-row mt-12"><button class="btn sm" type="button" data-act="bsApprove" data-id="${b.id}" ${can && b.status === 'pending' ? '' : 'aria-disabled="true"'}>Approve and schedule</button><button class="btn line sm" type="button" data-act="bsDecline" data-id="${b.id}" ${off}>Decline</button></div>`}
    </div>`;
  const wait = bsAll().filter((b) => b.status === 'pending' || b.status === 'guardian');
  const sched = bsAll().filter((b) => b.status === 'approved');
  q.innerHTML = (wait.length ? wait.map(item).join('') : `<div class="empty" data-k="none">${ic('check')}<p>No bookings waiting.</p></div>`)
    + (sched.length ? `<p class="kicker bsq-h" data-k="h">Approved · on the matchday playlist</p>${sched.map(item).join('')}` : '')
    + (can ? '' : '<p class="meta" style="padding:0 16px 16px">Only community moderators can decide. Switch “Acting as” above. In production this is enforced on the server.</p>');
}
function bsDecide(id, status) {
  if (!canModerate()) { toast('Only community moderators can decide.'); return; }
  const b = bsFind(id); if (!b) return;
  if (status === 'approved' && b.status !== 'pending') { toast('Guardian consent has to be confirmed first.'); return; }
  const ok = status === 'approved';
  const reasons = ok ? ['Meets the community code', 'Consent and rights confirmed'] : ['Betting, abuse or an unapproved brand', 'Consent not confirmed', 'No slot left for this match'];
  Sheet.open(ok ? 'Approve this moment' : 'Decline this moment', `<p class="body">A reason is required and is recorded in the audit trail.</p>
    <div class="choice mt-16" role="group" aria-label="Reason">${reasons.map((r, i) => `<button type="button" data-reason="${esc(r)}" aria-pressed="${i === 0}">${r}</button>`).join('')}</div>
    <button class="btn ${ok ? '' : 'red'} block mt-16" type="button" id="bsGo">${ok ? 'Approve and schedule' : 'Decline'}</button>`, { onOpen: (body) => {
    let reason = reasons[0];
    $$('[data-reason]', body).forEach((x) => x.addEventListener('click', () => { reason = x.dataset.reason; $$('[data-reason]', body).forEach((y) => y.setAttribute('aria-pressed', y === x)); }));
    $('#bsGo', body).addEventListener('click', () => {
      b.status = status; b.reason = ok ? '' : reason; save();
      audit(ok ? 'Big-screen moment approved' : 'Big-screen moment declined', `${b.id} · ${reason}`);
      if (ok) track('big_screen_approved');
      Sheet.close(); renderBsQueue(); renderBookings(); haptic(12);
      toast(ok ? 'Approved. It is on the matchday playlist.' : 'Declined with a reason. The supporter sees the reason.');
    });
  } });
}
// The matchday operator plays the moment; the venue's recording comes back as the supporter's clip.
function bsRun(b, how = '') {
  b.status = 'shown'; b.shownAt = Date.now();
  S.inbox.unshift({ id: `clip-${b.id}`, kind: 'service', title: 'Your big-screen clip is ready', body: `“${bsSentence(b)}” It ran ${bsSlot(b.slot, 'ran')}. Open Fan Moments to watch it and share it.`, by: 'Fan Moments (sample)', at: Date.now(), expires: Date.now() + 30 * 864e5 });
  // A birthday brings the club's gift. The message goes to the supporter; the seller issues the ticket.
  if (b.type === 'birthday') {
    const gw = bsGiftWhen(b);
    b.ticket = 'won';
    S.inbox.unshift({ id: `gift-${b.id}`, kind: 'service', title: `Happy birthday, ${b.name}! You have won a ticket`, body: `Because it is your birthday, you have won a ticket to our next home match${gw ? `: ${gw}` : ''}. Open Fan Moments to claim it through the official seller.`, by: 'Fan Moments (sample)', at: Date.now() + 1, expires: Date.now() + 30 * 864e5 });
    audit('Birthday ticket message sent', `${b.id} · next home match`); track('birthday_ticket_won');
  }
  save(); audit('Big-screen moment shown, clip sent', `${b.id}${how}`); track('big_screen_shown');
  renderBsQueue(); renderBookings(); haptic(14);
  const dot = $('#bellDot'); if (dot) dot.hidden = false;
}

Object.assign(ACT, {
  bookMoment: bookSheet,
  bsShow: (el) => bsShow(+el.dataset.i, true),
  bsClip: (el) => clipSheet(el.dataset.id),
  bsTicket: (el) => ticketSheet(el.dataset.id),
  bsClaim: (el) => {
    const b = bsFind(el.dataset.id); if (!b || !b.ticket) return;
    b.ticket = 'claimed'; save(); track('birthday_ticket_claim', { fixture: (bsGiftFx(b) || {}).id || '' });
    Sheet.close(); renderBookings(); haptic(12);
    toast('Demo: this would open the official seller with the birthday ticket held. No ticket was issued.');
  },
  bsShare: (el) => bsShare(el.dataset.id),
  bsWithdraw: (el) => {
    const b = S.bookings.find((x) => x.id === el.dataset.id); if (!b) return;
    S.bookings = S.bookings.filter((x) => x !== b); save(); renderBookings(); renderBsQueue();
    toast(b.status === 'declined' ? 'Removed.' : 'Request withdrawn. Nothing will run.');
  },
  // One tap through the club's part, so the whole loop can be seen from the supporter's side.
  bsDemo: (el) => {
    const b = S.bookings.find((x) => x.id === el.dataset.id); if (!b || b.status === 'guardian') return;
    if (b.status === 'pending') { b.status = 'approved'; audit('Big-screen moment approved', `${b.id} · demo fast-forward`); track('big_screen_approved'); }
    bsRun(b, ' · demo fast-forward');
    toast(b.ticket ? 'Demo: it ran. The clip is ready, and a birthday ticket has been won.' : 'Demo: the club approved it and it ran. Your clip is ready.');
    setTimeout(() => clipSheet(b.id), 500);
  },
  bsGuardian: (el) => {
    const b = bsFind(el.dataset.id); if (!b || !canModerate()) return;
    b.status = 'pending'; b.guardian = true; save(); audit('Guardian consent recorded', `${b.id} (demo)`); renderBsQueue(); renderBookings();
    toast('Guardian consent recorded. It can now be reviewed.');
  },
  bsApprove: (el) => bsDecide(el.dataset.id, 'approved'),
  bsDecline: (el) => bsDecide(el.dataset.id, 'declined'),
  bsRun: (el) => {
    const b = bsFind(el.dataset.id); if (!b || !canModerate() || b.status !== 'approved') return;
    bsRun(b); toast(`Shown on the big screen (demo). The clip is in the supporter’s Fan Moments.${b.ticket ? ' The birthday ticket message is sent.' : ''}`);
  },
});
