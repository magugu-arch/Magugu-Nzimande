// What in the app moves independently of what. Used by static_crawl.js (which records the app) and
// static_app.js (which writes the script-free tap-through).
//
// Without scripts a tap can do one thing: tick one hidden radio button. So the app is described as a set of
// GROUPS, one set of radio buttons each: the screen on show is one, the score prediction another, every
// switch another. One tap moves one group and leaves all the others as they are, so nothing a person did is
// undone by the next thing they do.
//
// A group's value is made up of one or more FEATURES, the facts a screen can show about it ("us", "them",
// "locked"). READ takes them from the running app. A PART is a set of groups that show up in the same places
// and so have to be recorded together; `allow` says which combinations are worth recording.

const CONSENTS = ['push', 'email', 'sms'].flatMap((c) => ['news', 'matchday', 'offers', 'partners'].map((p) => `${c}:${p}`));
// Something on the club's desk: how it stands and the sheet open over it, then the two reasons, each kept by itself
const desk = (n) => ({ [n]: [n, n + '_s'], [n + 'y']: [n + 'y'], [n + 'n']: [n + 'n'] });

/* The order matters: it is the order of the radio buttons in the page. */
const GROUPS = {
  pr: ['us', 'them', 'lock'], qz: ['qi', 'qp', 'qs'], po: ['vote'],
  pp: ['led', 'pp_s'], mb: ['mb'],
  cr: ['cr'], ar: ['ar'], mo: ['mo'], px: ['px'], pl: ['sv', 'pl_s'],
  vs: ['vs'], fa: ['fa'], lv: ['lvi', 'lvs', 'dl'], lt: ['lt'], nl: ['nl'],
  an: ['an'], ra: ['ra'], rb: ['rb'], fm: ['fm'], fw: ['fw'], fc: ['fc'],
  ...Object.fromEntries(CONSENTS.map((_, k) => ['c' + k, ['c' + k]])),
  da: ['da'], db: ['db'], dc: ['dc'], rp: ['rp', 'rp_s'], of: ['of'], tk: ['tk', 'tk_s'], ac: ['ac', 'ac_s'], st: ['st'],
  ro: ['ro'], ...desk('qa'), ...desk('qb'), ...desk('up'), ...desk('ba'), ...desk('bb'),
  upk: ['upk'], upo: ['upo'], upg: ['upg'], upp: ['upp'],
  bk: ['bt', 'bs', 'bc', 'bk_s'], bky: ['bky'], bkn: ['bkn'], bfx: ['bfx'], bsl: ['bsl'], bki: ['bki'], bkp: ['bkp'], bko: ['bko'], bkg: ['bkg'],
  nt: ['nt'], sh: ['sh'],
};
/* Choices made inside a form. The app starts a form afresh; here they stay as they were left. When the thing
   the form is for changes, that is the one change that counts. */
const STICKY = new Set(['qay', 'qan', 'qby', 'qbn', 'upy', 'upn', 'bay', 'ban', 'bby', 'bbn', 'bky', 'bkn', 'upk', 'upo', 'upg', 'upp', 'bfx', 'bsl', 'bki', 'bkp', 'bko', 'bkg']);

/** In the page: every feature, as the running app stands. */
const READ = (A, last) => {
  const S = A.S, q = (s) => document.querySelector(s), qa = (s) => [...document.querySelectorAll(s)];
  const hash = window.__nj.hash;
  const f = {};
  const open = window.__nj.sheetOpen(), title = open ? q('#sheetTitle').textContent : '', body = q('#sheetBody');
  const on = (s) => (open ? body.querySelector(s + '[aria-pressed="true"]') : null);
  // Fan Zone
  const p = S.prediction || { us: 0, them: 0 };
  f.us = p.us; f.them = p.them; f.lock = p.locked ? 1 : 0;
  f.qi = A.QZ.i; f.qp = A.QZ.picked === null ? '-' : A.QZ.picked; f.qs = A.QZ.score;
  f.vote = S.vote === null ? '-' : S.vote;
  // Passport: what was added to the ledger since the start, in order
  f.led = S.ledger.slice(5).map((t) => (t.type === 'redeem' ? 'r' : t.type === 'reverse' ? 'v' : t.key.startsWith('att:') ? 'a' : 'q')).join('') || '-';
  f.pp_s = title === 'Redeem a reward' ? 'rd' : '-';
  f.mb = S.membership === 'mock-confirmed' ? 1 : 0;
  // Planner
  const pl = A.plan();
  f.cr = pl.crew; f.ar = pl.arrive; f.mo = pl.modes.slice().sort().join('.') || '-'; f.px = pl.fixture; f.sv = pl.saved ? 1 : 0;
  f.pl_s = title === 'Share your plan' ? 'plan' : title === 'Invite your crew' ? 'crew' : '-';
  // Venue guide, live match, Ask Pirates, community, profile
  f.vs = q('#venueSel').value; f.fa = (q('[data-fac][aria-pressed="true"]') || { dataset: { fac: '-' } }).dataset.fac;
  const at = (i) => (i < 0 ? 'pre' : A.TICKS[i].ht ? 'ht' : A.TICKS[i].ft ? 'ft' : String(i));
  f.lvi = at(A.LV.i); f.lvs = at(A.LV.shown); f.dl = S.simDelay ? 1 : 0; f.lt = A.LV.tab; f.nl = S.simNoLineup ? 1 : 0;
  f.an = q('#askOut').textContent.trim() ? hash(q('#askOut').textContent) : '-';
  f.ra = S.rsvps.includes('wp1') ? 1 : 0; f.rb = S.rsvps.includes('wp2') ? 1 : 0;
  f.fm = S.teams.men ? 1 : 0; f.fw = S.teams.women ? 1 : 0; f.fc = S.teams.academy ? 1 : 0;
  // (a switch: never moved, on, off, on again, off again, and so round)
  CONSENTS.forEach((k, n) => { const c = S.consentLog.filter((r) => r.channel + ':' + r.purpose === k).length; f['c' + n] = c > 4 ? 3 + ((c - 3) % 2) : c; });
  // (what was asked about their own data, each asked once: it is noted in the club's audit trail)
  ['export', 'correct', 'delete'].forEach((k, n) => { f['d' + 'abc'[n]] = S.audit.some((a) => a.action === 'Data request logged' && a.detail.startsWith(k + ' ')) ? 1 : 0; });
  f.rp = S.audit.some((a) => a.action === 'Report received') ? 1 : 0; f.rp_s = title === 'Report' ? 'form' : '-';
  f.of = S.simOffline ? 1 : 0;
  const fx1 = title === 'Fixture' && last.act === 'fixture' && last.id === 'f1';
  f.tk = S.ticketLinked ? 1 : 0; f.tk_s = title === 'Get tickets' ? 'buy' : fx1 ? 'match' : '-';
  f.ac = S.account ? 1 : 0; f.ac_s = title === 'Create a demo account' ? hash(body.querySelector('p').textContent) : '-';
  f.st = A.BSR.i; f.ro = S.role;
  // The club's desk
  // (the last line in the audit trail about it that gives one of these reasons: later lines may be about its clip or its ticket)
  const saidWhy = (id, list) => { const a = S.audit.find((x) => x.detail.startsWith(id + ' · ') && list.includes(x.detail.slice(id.length + 3))); return a ? list.indexOf(a.detail.slice(id.length + 3)) : 0; };
  const why = (n, id, ask, yes, no, YES, NO) => {
    const pick = open && last.id === id ? [...body.querySelectorAll('[data-reason]')].findIndex((b) => b.getAttribute('aria-pressed') === 'true') : -1;
    f[n + 'y'] = ask === yes && pick > -1 ? pick : saidWhy(id, YES); f[n + 'n'] = ask === no && pick > -1 ? pick : saidWhy(id, NO);
  };
  const PHOTO_YES = ['Meets the community code', 'Rights and consent confirmed'], PHOTO_NO = ['Not clearly matchday-related', 'Rights or consent unclear', 'Breaks the community code'];
  const photo = (n, m) => {
    f[n] = !m || m.status === 'removed' ? '-' : m.status === 'approved' ? 'a' : m.status === 'rejected' ? (m.guardian ? 'rg' : 'r') : m.guardian ? 'g' : 'w';
    const ask = m && last.id === m.id && (title === 'Approve moment' || title === 'Reject moment') ? title : '';
    f[n + '_s'] = ask === 'Approve moment' ? 'yes' : ask ? 'no' : '-';
    why(n, m ? m.id : '?', ask, 'Approve moment', 'Reject moment', PHOTO_YES, PHOTO_NO);
  };
  photo('qa', S.queue.find((m) => m.id === 'q1')); photo('qb', S.queue.find((m) => m.id === 'q2'));
  const mine = S.moments.find((m) => m.status !== 'removed'); photo('up', mine);
  const upForm = title === 'Share a Fan Moment';
  if (upForm) f.up_s = 'form';
  f.upk = upForm ? (on('[data-kid]').dataset.kid === 'yes' ? 1 : 0) : mine && mine.child ? 1 : 0;
  f.upo = upForm ? (q('#upOwn').checked ? 1 : 0) : mine ? 1 : 0; f.upg = upForm ? (q('#upAgree').checked ? 1 : 0) : mine ? 1 : 0;
  f.upp = upForm ? (q('#upPrev').classList.contains('p041') ? 1 : 0) : mine ? 1 : 0;
  const BS_YES = ['Meets the community code', 'Consent and rights confirmed'], BS_NO = ['Betting, abuse or an unapproved brand', 'Consent not confirmed', 'No slot left for this match'];
  const screen = (n, b, key) => {
    f[key] = !b ? '-' : { pending: b.guardian ? 'c' : 'w', guardian: 'w', approved: 'a', declined: b.guardian ? 'dg' : 'd', shown: 's' }[b.status];
    const ask = b && last.id === b.id && (title === 'Approve this moment' || title === 'Decline this moment') ? title : '';
    f[n + '_s'] = ask === 'Approve this moment' ? 'yes' : ask ? 'no' : '-';
    why(n, b ? b.id : '?', ask, 'Approve this moment', 'Decline this moment', BS_YES, BS_NO);
  };
  screen('ba', S.bsQueue.find((b) => b.id === 'bq1'), 'ba'); screen('bb', S.bsQueue.find((b) => b.id === 'bq2'), 'bb');
  const bk = S.bookings[0], form = title === 'Book a big-screen moment';
  screen('bk', bk, 'bs');
  if (bk && S.audit.some((a) => a.detail === `${bk.id} · demo fast-forward`)) f.bs = 'f';       // (skipped to matchday)
  f.bc = bk && bk.ticket === 'claimed' ? 1 : 0;
  if (form) f.bk_s = 'form'; else if (title === 'Your big-screen clip') f.bk_s = 'clip'; else if (title === 'Your birthday ticket') f.bk_s = 'gift';
  f.bt = form ? on('[data-bktype]').dataset.bktype : bk ? bk.type : '-';
  f.bfx = form ? on('[data-bkfx]').dataset.bkfx : bk ? bk.fx : 'f1'; f.bsl = form ? on('[data-bkslot]').dataset.bkslot : bk ? bk.slot : 'half';
  f.bki = form ? (on('[data-bkkid]').dataset.bkkid === 'yes' ? 1 : 0) : bk && bk.child ? 1 : 0;
  f.bkp = form ? (/^No photo yet/.test(q('#bkPhotoNote').textContent) ? 0 : 1) : bk ? 1 : 0;
  f.bko = form ? (q('#bkOk').checked ? 1 : 0) : bk ? 1 : 0; f.bkg = form ? (q('#bkGuard') && q('#bkGuard').checked ? 1 : 0) : bk && bk.child ? 1 : 0;
  // A notice: written by one role, approved by another
  const d = S.drafts[S.drafts.length - 1], by = d && S.audit.find((a) => a.action === 'Notice approved and published');
  f.nt = !d ? '-' : d.status === 'awaiting' ? 'w.' + d.author : `p.${d.author}.${(A.ROLES.find((r) => by && r.label === by.who) || {}).id}`;
  // Any other sheet: by its title and what it says
  f.sh = open && ![f.pp_s, f.pl_s, f.rp_s, f.tk_s, f.ac_s, f.qa_s, f.qb_s, f.up_s, f.ba_s, f.bb_s, f.bk_s].some((x) => x !== '-') ? hash(title + '|' + body.innerHTML.replace(/ (?:aria-pressed|data-njc)="[^"]*"/g, '')) : '-';
  for (const k in f) f[k] = String(f[k]);
  return f;
};

/* `own`: the controls that move it. `allow(v, d)`: is the combination worth recording? v: the features;
   d: the names of those that differ from the start. `more`: also record what every control in the app does.
   `also`: another part's controls that this one follows too. */
const only = (...names) => (v, d) => d.every((k) => names.includes(k));
const few = (list, n) => (v, d) => d.filter((k) => list.includes(k)).length <= n;
const inSheet = (v) => Object.keys(v).some((k) => /_s$/.test(k) && v[k] !== '-');
const DESK = { qa: ['qa', 'qa_s', 'qay', 'qan'], qb: ['qb', 'qb_s', 'qby', 'qbn'], up: ['up', 'up_s', 'upy', 'upn', 'upk', 'upo', 'upg', 'upp'], ba: ['ba', 'ba_s', 'bay', 'ban'], bb: ['bb', 'bb_s', 'bby', 'bbn'], bk: ['bt', 'bs', 'bc', 'bk_s', 'bky', 'bkn', 'bfx', 'bsl', 'bki', 'bkp', 'bko', 'bkg'], nt: ['nt'] };
const deskAllow = (v, d) => {
  const busy = Object.keys(DESK).filter((n) => DESK[n].some((k) => d.includes(k)));
  const calm = (n) => !DESK[n].some((k) => /_s$|y$|n$/.test(k) && k !== n && d.includes(k));
  if (busy.includes('bk')) {
    // A booking: every kind of moment, and each choice in the form by itself
    if (few(['bfx', 'bsl', 'bky', 'bkn'], 1)(v, d) === false) return false;
    if (!['-', 'birthday'].includes(v.bt)) {
      if (d.some((k) => ['bfx', 'bsl', 'bky', 'bkn', 'ro'].includes(k))) return false;
      if (v.bki === '1' && !(['-', 'c', 'w'].includes(v.bs) && ['-', 'form'].includes(v.bk_s) && v.bkp === '1' && v.bko === '1' && busy.length === 1)) return false;
    }
    if (v.bki === '1' && d.some((k) => ['bfx', 'bsl'].includes(k))) return false;
    if (v.bkg === '1' && v.bki === '0') return false;
    if (v.bk_s === 'form' && d.some((k) => ['bfx', 'bsl'].includes(k)) && v.bkp !== v.bko) return false;
  }
  if (busy.includes('up') && v.up_s === 'form' && few(['upk', 'upo', 'upg', 'upp'], 4)(v, d) === false) return false;
  // A notice, once published, is looked at by the one who approved it, and by the role the console opens in
  if (v.nt[0] === 'p') return busy.length === 1 && (v.nt.endsWith('.' + v.ro) || !d.includes('ro'));
  // Another role looks on: it changes nothing but its own look, and the notices
  if (d.includes('ro')) return busy.length <= 1 && (busy[0] === 'nt' || (!inSheet(v) && !d.some((k) => /^(..[yn]|bfx|bsl)$/.test(k))));
  if (busy.length <= 1) return true;
  // Both sample photos dealt with, both sample bookings dealt with: then the queue runs empty
  const done = (x) => ['a', 'r', 'rg', 'd', 'dg', 's'].includes(x);
  if (busy.every((n) => ['qa', 'qb', 'up'].includes(n))) return done(v.qa) && calm('qa') && (busy.includes('up') ? v.qa === 'a' && v.qb === 'a' && calm('qb') : true);
  if (busy.every((n) => ['ba', 'bb', 'bk'].includes(n))) return done(v.ba) && calm('ba') && (busy.includes('bk') ? v.ba === 'a' && v.bb === 'a' && calm('bb') && !d.some((k) => ['bfx', 'bsl', 'bky', 'bkn'].includes(k)) && ['-', 'birthday'].includes(v.bt) : true);
  return false;
};

const one = (g, views, own) => ({ name: g, groups: [g], views: [].concat(views), own, allow: () => true });
const ALSO = { also: '[data-act="signOut"]', allow: (v) => v.ac_s === '-' };
const PARTS = [
  { ...one('pr', 'fanzone', '[data-act^="pr-"], [data-act="prSave"]'), put: 1 },
  one('qz', 'fanzone', '[data-act^="quiz"]'),
  one('po', 'fanzone', '[data-act="vote"]'),
  { ...one('pp', 'passport', '[data-act="ppAttend"], [data-act="ppQuiz"], [data-act="ppRedeem"], [data-act="ppConfirm"], [data-act="ppReverse"]'), allow: (v) => v.led.length <= 4 && (v.led.match(/r/g) || []).length <= 1 && (v.led.match(/v/g) || []).length <= 1 },
  // (what follows the account too: the name on a card, and what is asked of someone signed out)
  { ...one('mb', ['passport', 'profile'], '[data-act="linkMember"]'), ...ALSO, groups: ['mb', 'ac'] },
  { name: 'pl', groups: ['cr', 'ar', 'mo', 'px', 'pl'], views: ['planner', 'matchday'], own: '#planForm button[data-act^="crew"], [data-mode], [data-arrive], #plFixture, #planForm [type="submit"], [data-act="sharePlan"], [data-act="crew"]',
    allow: (v, d) => few(['cr', 'ar', 'mo', 'px'], 1)(v, d) && (v.pl_s !== 'crew' || only('pl_s', 'px', 'sv')(v, d)) && (v.sv === '0' || only('sv', 'pl_s')(v, d)) },
  one('vs', 'venue', '#venueSel'),
  one('fa', 'venue', '[data-fac]'),
  { name: 'lv', groups: ['lv', 'lt', 'nl'], views: ['live'], own: '[data-act="lvPlay"], [data-act="lvRestart"], [data-act="simDelay"], [data-act="simNoLineup"], #lvSeg [data-seg]', allow: () => true },
  one('an', 'help', '[data-act="askChip"], #askForm [type="submit"]'),
  one('ra', 'community', '[data-act="rsvp"][data-id="wp1"]'),
  one('rb', 'community', '[data-act="rsvp"][data-id="wp2"]'),
  one('fm', 'profile', '[data-team-follow="men"]'), one('fw', 'profile', '[data-team-follow="women"]'), one('fc', 'profile', '[data-team-follow="academy"]'),
  // (a consent can be withdrawn by someone signed out, but not given: so with the account, one by one)
  ...CONSENTS.map((k, n) => ({ ...one('c' + n, 'profile', `[data-consent="${k}"]`), ...ALSO, groups: ['c' + n, 'ac'] })),
  ...['export', 'correct', 'delete'].map((k, n) => one('d' + 'abc'[n], 'profile', `[data-act="dataReq"][data-k="${k}"]`)),
  one('rp', ['moments', 'community'], '[data-act="report"], [data-act="repSend"]'),
  one('of', 'console', '[data-act="simOffline"]'),
  { ...one('tk', ['matchday', 'home', 'match', 'profile'], '[data-act="tickets"], [data-act="linkTicket"], [data-act="fixture"][data-id="f1"]'), ...ALSO, groups: ['tk', 'ac'] },
  { ...one('ac', 'profile', '[data-act="signOut"], [data-act="signIn"]'), more: (v) => v.ac === '0' && v.ac_s === '-' },
  one('st', 'moments', '[data-act="bsShow"]'),
  { name: 'ro', groups: ['ro', 'nt', ...['qa', 'qb', 'up', 'ba', 'bb'].flatMap((n) => [n, n + 'y', n + 'n']), 'upk', 'upo', 'upg', 'upp', 'bk', 'bky', 'bkn', 'bfx', 'bsl', 'bki', 'bkp', 'bko', 'bkg'], views: ['console', 'moments'],
    own: '#roleSel, [data-act="ntDraft"], [data-act="ntApprove"], #modQueue button, #bsQueue button, [data-act="upload"], [data-act="removeMoment"], [data-act="bookMoment"], [data-act="bsWithdraw"], [data-act="bsDemo"], [data-act="bsClip"], [data-act="bsTicket"], [data-act="bsClaim"]', allow: deskAllow },
];

/* Where the tap-through follows one thing at a time, it says so. */
const INSTEAD = [
  ['ppConfirm', (v) => v.led.includes('r'), 'This preview covers one redemption. Reset the demo in Profile to redeem again.'],
  ['ppReverse', (v) => v.led.includes('v'), 'This preview covers one reversal. Reset the demo in Profile to try it again.'],
  ['linkTicket', (v) => v.tk_s === 'buy' && v.ac === '0', 'Linking a ticket needs an account. Create a demo account in Profile, then link it here.'],
  ['bookMoment', (v) => v.bs !== '-', 'This preview follows one booking at a time. Withdraw it, or reset the demo in Profile, to book another.'],
  ['upload', (v) => v.up !== '-', 'This preview follows one photo at a time. Remove it to share another.'],
  ['ntDraft', (v) => v.nt !== '-', 'This preview follows one notice at a time. Reset the demo in Profile to write another.'],
];
const STOPS = 'This preview stops here. Reset the demo in Profile to start again.';
const NO_FILES = 'This preview can’t open your own photos. Use the sample photo to carry on.';

// What these do depends on more than the group they move: the ticks in a form, or who is acting
const TIED = '#sheetBody [type="submit"], [data-act="upSend"], [data-act="bkSend"], [data-act="ntDraft"], [data-act="ntApprove"], #planForm [type="submit"]';

// What these do when nobody is signed in is something else: they ask for an account first
const ASKS = '[data-consent], [data-act="upload"], [data-act="linkTicket"], [data-act="linkMember"], [data-act="dataReq"], [data-act="bookMoment"]';

module.exports = { ASKS, GROUPS, STICKY, DESK, PARTS, TIED, READ, CONSENTS, INSTEAD, STOPS, NO_FILES };
