/* ======================================================================
   Views. Each returns markup; dynamic parts re-render into their own
   containers. Every data-driven element carries a source / sample label.
   ====================================================================== */
const oppBadge = (abbr, cls = '') => `<span class="badge-opp ${cls}" aria-hidden="true">${esc(abbr)}</span>`;
const fixtureTitle = (f) => (f.home ? `${CLUB.short} v ${OPP[f.opp].name}` : `${OPP[f.opp].name} v ${CLUB.short}`);
/** The same for a row in a list: the crest stands beside Pirates' own name, home or away. */
const fixtureMarked = (f) => {
  const us = `<span class="fx-us">${mark('xs')}${esc(CLUB.short)}</span>`, them = esc(OPP[f.opp].name);
  return f.home ? `${us} v ${them}` : `${them} v ${us}`;
};
const sectionHead = (title, link = '', linkText = 'See all', id = '') =>
  `<div class="section-head"><h2 class="h2"${id ? ` id="${id}"` : ''}>${title}</h2>${link ? `<a class="link" href="${link}">${linkText}${ic('chev', 'i i-s')}</a>` : ''}</div>`;
const pageHead = (kicker, title, lede = '', extra = '') =>
  `<div class="page-head">${kicker ? `<p class="kicker">${kicker}</p>` : ''}<h1 class="h1${kicker ? ' mt-8' : ''}">${title}</h1>${lede ? `<p class="lede">${lede}</p>` : ''}${extra}</div>`;
const heroShort = (photo, kicker, title, lede, chips = '') =>
  `<div class="hero short">${ph(photo, { ratio: false })}<div class="hero-copy">${kicker ? `<p class="kicker">${kicker}</p>` : ''}<h1 class="h1 mt-8">${title}</h1>${lede ? `<p class="lede">${lede}</p>` : ''}${chips ? `<div class="chips mt-12">${chips}</div>` : ''}</div></div>`;
const row = ({ href = '', act = '', icon = '', photo = '', title, meta = '', right = '', data = '' }) => {
  const tag = href ? 'a' : 'button';
  const attrs = href ? `href="${href}"` : `type="button" data-act="${act}" ${data}`;
  return `<${tag} class="row" ${attrs}>${photo ? ph(photo, { ratio: false, cls: 'row-ph', alt: false }) : icon ? `<span class="row-ic">${ic(icon)}</span>` : ''}<span class="row-main"><span class="h4">${title}</span>${meta ? `<span class="meta" style="display:block">${meta}</span>` : ''}</span>${right}${ic('chev', 'i chev')}</${tag}>`;
};
const tile = (href, photo, title, meta = '', cls = '') =>
  `<a class="tile press ${cls}" href="${href}">${ph(photo, { ratio: false, alt: false })}<span class="tile-body"><span class="h3">${title}</span>${meta ? `<span class="meta" style="display:block">${meta}</span>` : ''}</span></a>`;
const storyCard = (s, cls = '') =>
  `<button class="story press ${cls}" type="button" data-act="story" data-id="${s.id}">${ph(s.photo, { ratio: 'r45', alt: false, cls: 'scrim-b' })}<span class="story-body"><span class="kicker">${s.kicker}</span><span class="h3" style="display:block">${s.title}</span></span></button>`;
const freshness = (text = `Updated ${stamp(FEED_UPDATED)} · ${FEED_SOURCE}`) => `<p class="freshness">${ic('clock')}<span>${esc(text)}</span></p>`;
const footnote = (t) => `<p class="footnote">${t}</p>`;
const CONCEPT_NOTE = footnote('Concept prototype. Not an official Orlando Pirates product. Fixtures, players, results, tickets, points and partners are fictional and labelled SAMPLE. Photography is AI-generated concept art.');

function countdownHTML(id) {
  return `<div class="countdown" id="${id}" role="timer" aria-label="Time until kick-off">${['Days', 'Hrs', 'Min', 'Sec'].map((l) => `<div><b>--</b><span>${l}</span></div>`).join('')}</div>`;
}

/* ---------------- Home ---------------- */
function vHome() {
  const r = RESULTS.men[0];
  return `
  <div class="hero hero-home hero-sindi" data-parallax>
    ${ph('071', { ratio: false })}
    <div class="hero-copy">
      <p class="kicker">Fan Moments<span class="hero-new">New</span></p>
      <h1 class="h1 mt-8" id="h-sindi">Spoko asks Sindi.<br>In front of us all.</h1>
      <p class="lede">The big question goes up on the big screen at a Pirates home match, with amaBhakaniya watching. Yours can too.</p>
      <a class="btn block hero-cta" href="#moments">${ic('tv')}Book your big-screen moment</a>
    </div>
  </div>

  <section class="section fmh" id="vs-fanmoments" aria-labelledby="h-fmhome">
    <div class="wrap fmh-head"><p class="kicker">From the stand to the big screen</p>
      <h2 class="h1 mt-8" id="h-fmhome">You, on the big screen</h2>
      <p class="lede mt-8">Not only watching the club. Seen by the club.</p></div>
    <a class="fmh-stage press" href="#moments" aria-label="Fan Moments. On the big screen: ${esc(bsSentence(BS_SAMPLES[0]))}">${bigscreen('tall', ledCard(BS_SAMPLES[0], 'on'))}</a>
    <div class="rail w70 fmh-rail" role="list" aria-label="The key moments">${FM_KEY.map((c) => `<a class="story overlay press fmt" role="listitem" href="#moments/${c.type}">${ph(c.rail, { ratio: 'r45', alt: false, cls: `scrim-b fmt-${c.rail}` })}<span class="story-body"><span class="kicker"><span class="num">${c.n}</span></span><span class="h3" style="display:block">${c.title}</span><span class="meta" style="display:block">“${c.short}”</span></span></a>`).join('')}</div>
    <div class="wrap fmh-foot"><a class="btn ghost block" href="#moments">See every Fan Moment</a>
      <p class="meta mt-12">Proposals, birthdays, milestones and branch days. Approved by the club, shown at a home match, and the clip is yours to keep.</p></div>
  </section>

  <section class="section wrap brandline" aria-labelledby="h-brand">
    <p class="kicker">Orlando Pirates · Concept</p>
    <h2 class="display mt-8" id="h-brand">The Buccaneers.<br>One home.</h2>
    <p class="lede mt-12">Fixtures, matchday, membership and community, in one place made for supporters.</p>
  </section>

  <div class="wrap">
    <article class="match" aria-labelledby="nm-title">
      ${ph('011', { ratio: false, alt: false })}
      <div class="match-in">
        <div class="flex between"><p class="kicker" id="nm-title">Next match · ${NEXT.comp}</p>${SAMPLE}</div>
        <div class="teams">
          <div class="team">${crest()}<span>${CLUB.short}</span></div>
          <div class="vs">v<small>Home</small></div>
          <div class="team">${oppBadge(OPP[NEXT.opp].abbr)}<span>${OPP[NEXT.opp].name}</span></div>
        </div>
        ${countdownHTML('cdHome')}
        <div class="facts">
          <p class="fact">${ic('cal')}<span><b>${dLong(NEXT.ko)}</b></span></p>
          <p class="fact">${ic('clock')}<span><b>${hm(NEXT.ko)}</b> kick-off · ${chip(NEXT.koState, 'tbc')}</span></p>
          <p class="fact">${ic('pin')}<span>Venue: ${chip('Not confirmed', 'tbc', 'info')}</span></p>
        </div>
        <div class="btn-row"><button class="btn" type="button" data-act="tickets">${ic('ticket')}Get tickets</button><a class="btn ghost" href="#planner">Plan matchday</a></div>
        ${freshness()}
      </div>
    </article>
  </div>

  <div class="section quick" role="list" aria-label="Quick actions">
    <button type="button" role="listitem" data-act="tickets"><span class="qi">${ic('ticket')}</span>Tickets</button>
    <a role="listitem" href="#planner"><span class="qi">${ic('cal')}</span>Planner</a>
    <a role="listitem" href="#live"><span class="qi">${ic('ball')}</span>Live match</a>
    <a role="listitem" href="#venue"><span class="qi">${ic('pin')}</span>Venue guide</a>
  </div>

  <section class="section" aria-labelledby="h-stories">
    ${sectionHead('Stories', '', '', 'h-stories')}
    <div class="rail w60">${STORIES.slice(0, 7).map((s) => storyCard(s)).join('')}</div>
  </section>

  <section class="section wrap" aria-labelledby="h-last">
    <div class="section-head" style="padding:0"><h2 class="h2" id="h-last">Last result</h2>${SAMPLE}</div>
    <a class="card flush press" href="#live" style="display:block;text-decoration:none;color:inherit">
      ${ph('010', { alt: false, cls: 'scrim-b' })}
      <div class="card-body">
        <div class="flex between"><span class="kicker">${r.comp} · ${dShort(r.at)}</span><span class="res w" aria-label="Win">W</span></div>
        <div class="flex mt-12" style="gap:14px">${crest('sm')}<span class="num" style="font-size:40px">${r.us}–${r.them}</span>${oppBadge(OPP[r.opp].abbr, 'sm')}<span class="h4 grow">${CLUB.short} v ${OPP[r.opp].name}</span></div>
        <p class="meta mt-12">${ic('play', 'i i-s i-f')} Watch the sample replay: timeline, line-ups and stats</p>
      </div>
    </a>
  </section>

  <section class="section" aria-labelledby="h-teams">
    ${sectionHead('Every team', '#match', 'Match Centre', 'h-teams')}
    <div class="tiles">
      ${tile('#match?team=women', '017', 'Women’s team', 'Fixtures, results, stories')}
      ${tile('#match?team=academy', '018', 'Academy', 'Published with guardian consent')}
    </div>
  </section>

  <section class="section wrap" aria-labelledby="h-pp">
    <a class="card press" href="#passport" style="display:block;text-decoration:none;color:inherit" aria-labelledby="h-pp">
      <div class="flex between"><p class="kicker">Buccaneer Passport</p>${SAMPLE}</div>
      <div class="flex mt-12" style="align-items:flex-end"><div class="grow"><h2 class="h2" id="h-pp">Earned at the gate, not in the inbox</h2><p class="meta mt-8"><span id="homeStamps"></span> verified attendances this season</p></div><span style="text-align:right"><span class="num" style="display:block;font-size:52px;line-height:.9" id="homeBal"></span><span class="meta">points</span></span></div>
      <p class="meta mt-8"><span class="textlink">Open your Passport</span></p>
    </a>
  </section>

  <section class="section" aria-labelledby="h-fz">
    ${sectionHead('Fan Zone', '#fanzone', 'Play', 'h-fz')}
    <div class="tiles">
      ${tile('#fanzone', '039', 'Predict the score', 'For fun. No betting, ever.', 'wide')}
      ${tile('#moments', '063', 'Fan Moments', 'You, on the big screen')}
      ${tile('#community', '040', 'Watch parties', 'Verified branches')}
    </div>
  </section>

  <section class="section" aria-labelledby="h-tv">
    ${sectionHead('Pirates TV and Audio', '#media', 'See all', 'h-tv')}
    <div class="rail w86">${MEDIA.video.slice(0, 3).map((v) => `<button class="story overlay press" type="button" data-act="video" data-id="${v.id}">${ph(v.photo, { ratio: 'r169', alt: false, cls: 'scrim-b' })}${mark('bug')}<span class="story-body"><span class="chips">${chip(v.dur, 'dark', 'play')}${chip('Rights pending', 'dark')}</span><span class="h3 mt-8" style="display:block">${v.title}</span></span></button>`).join('')}</div>
  </section>

  <section class="section" aria-labelledby="h-more-stories">
    ${sectionHead('Club and community', '', '', 'h-more-stories')}
    <div class="rail w60">${STORIES.slice(7).map((s) => storyCard(s)).join('')}</div>
  </section>
  ${CONCEPT_NOTE}`;
}

/* ---------------- Match Centre ---------------- */
function vMatch() {
  return `
  ${heroShort('009', 'Football', 'Match Centre', 'Fixtures, results and squads, from the licensed data feed.', `${SAMPLE}${chip(`Updated ${stamp(FEED_UPDATED)}`, 'dark', 'clock')}`)}
  <div class="filters mt-8" role="group" aria-label="Team">
    <button class="filter" type="button" data-team="men" aria-pressed="true">Men</button>
    <button class="filter" type="button" data-team="women" aria-pressed="false">Women</button>
    <button class="filter" type="button" data-team="academy" aria-pressed="false">Academy</button>
  </div>
  <div class="wrap mt-16"><div class="seg" id="mcSeg"><button data-seg="fixtures">Fixtures</button><button data-seg="results">Results</button><button data-seg="squad">Squad</button></div></div>
  <div class="wrap mt-16" id="mcList" role="tabpanel" aria-live="polite"></div>
  <section class="section wrap" aria-labelledby="h-replay">
    <a class="card flush press" href="#live" style="display:block;text-decoration:none;color:inherit">
      ${ph('010', { alt: false, cls: 'scrim-b', tag: 'Sample replay' })}
      <div class="card-body"><h2 class="h3" id="h-replay">Live match screen</h2><p class="meta mt-6">See how a live match looks: score, timeline, line-ups and stats, plus what happens when the feed is late. A sample replay, not a live score.</p></div>
    </a>
  </section>
  <section class="section" aria-labelledby="h-news">
    ${sectionHead('Club news', '', '', 'h-news')}
    <div class="rail w60">${STORIES.slice(7, 11).map((s) => storyCard(s)).join('')}</div>
  </section>
  ${CONCEPT_NOTE}`;
}
let mcTeam = 'men', mcTab = 'fixtures';
function renderMcList() {
  const el = $('#mcList');
  if (!el) return;
  if (mcTab === 'squad') {
    el.innerHTML = mcTeam !== 'men'
      ? `<div class="empty card">${ic('users')}<p class="h4" style="color:var(--text)">Squad not available in the concept</p><p class="meta mt-6">The ${mcTeam === 'women' ? 'women’s' : 'academy'} squad appears from the club’s approved roster. Youth profiles need guardian consent.</p></div>`
      : `<div class="card flush">${ph('012', { alt: true, cls: 'scrim-b' })}<div class="card-body"><div class="flex between"><h2 class="h3">First team</h2>${SAMPLE}</div><p class="meta mt-6">Fictional players for the concept. The club roster feed replaces these names, numbers and profiles.</p></div></div>
         <div class="list mt-12">${[...SQUAD, ...BENCH].sort((a, b) => a.n - b.n).map((p) => row({ act: 'player', data: `data-n="${p.n}"`, title: `${p.name}${p.captain ? ' (C)' : ''}`, meta: `${p.pos}${SQUAD.includes(p) ? '' : ' · Substitute'}` }).replace('<span class="row-main">', `<span class="row-ic num" style="font-size:18px">${p.n}</span><span class="row-main">`)).join('')}</div>`;
    return;
  }
  const items = mcTab === 'fixtures' ? FIXTURES[mcTeam] : RESULTS[mcTeam];
  if (!items.length) { el.innerHTML = `<div class="empty card">${ic('cal')}<p>No ${mcTab} yet.</p></div>`; return; }
  el.innerHTML = `<div class="flex between" style="margin-bottom:10px"><p class="meta">${mcTeam === 'men' ? 'Men' : mcTeam === 'women' ? 'Women' : 'Academy'} · ${mcTab === 'fixtures' ? 'upcoming' : 'recent'}</p>${SAMPLE}</div>
  <div class="list">${items.map((f) => mcTab === 'fixtures' ? `
    <button class="fx" type="button" data-act="fixture" data-id="${f.id}">
      <span class="date"><span>${dDay(f.ko)}</span><b>${dNum(f.ko)}</b><span>${dMon(f.ko)}</span></span>
      <span><span class="h4" style="display:block">${fixtureMarked(f)}</span><span class="meta" style="display:block">${f.comp} (sample) · ${hm(f.ko)} ${f.koState.toLowerCase()} · ${f.home ? 'Home' : 'Away'}</span></span>
      ${ic('chev', 'i chev')}
    </button>` : `
    <${f.replay ? 'a href="#live"' : 'div'} class="fx" ${f.replay ? '' : ''}>
      <span class="date"><span>${dDay(f.at)}</span><b>${dNum(f.at)}</b><span>${dMon(f.at)}</span></span>
      <span><span class="h4" style="display:block">${fixtureMarked(f)}</span><span class="meta" style="display:block">${f.comp} (sample)${f.replay ? ' · Sample replay available' : ''}</span></span>
      <span class="flex" style="gap:8px"><span class="score">${f.home ? `${f.us}–${f.them}` : `${f.them}–${f.us}`}</span>${resultBadge(f)}</span>
    </${f.replay ? 'a' : 'div'}>`).join('')}</div>${freshness()}`;
}
const resultBadge = (f) => (f.us > f.them ? '<span class="res w" aria-label="Win">W</span>' : f.us === f.them ? '<span class="res d" aria-label="Draw">D</span>' : '<span class="res l" aria-label="Loss">L</span>');

/* ---------------- Live (sample replay) ---------------- */
function vLive() {
  const r = RESULTS.men[0];
  return `
  <div class="hero short">${ph('010', { ratio: false })}<div class="hero-copy"><div class="chips"><span class="chip live" id="liveChip">Sample replay</span>${chip('Not a live score', 'dark', 'info')}</div><h1 class="h1 mt-8">${CLUB.short} v ${OPP[r.opp].name}</h1><p class="lede">${r.comp} (sample) · ${dShort(r.at)}</p></div></div>
  <div class="scorebar">
    <div class="scoreline">
      <div class="team">${crest()}<span>${CLUB.short}</span></div>
      <div><div class="big" id="lvScore" aria-live="polite">0–0</div><div class="clock" id="lvClock">Pre-match</div></div>
      <div class="team">${oppBadge(OPP[r.opp].abbr)}<span>${OPP[r.opp].name}</span></div>
    </div>
  </div>
  <div class="wrap">
    <div class="btn-row"><button class="btn" type="button" id="lvPlay" data-act="lvPlay">${ic('play', 'i i-f')}Play sample replay</button><button class="btn ghost" type="button" data-act="lvRestart" aria-label="Restart replay">${ic('refresh')}</button></div>
    <div id="lvStale" class="mt-12" aria-live="polite"></div>
    <p class="freshness" id="lvFresh">${ic('clock')}<span>No updates yet · ${FEED_SOURCE}</span></p>
    <details class="card mt-12"><summary class="h4" style="cursor:pointer">Test the feed states</summary>
      <div class="mt-12">
        <label class="flex between check" style="padding:8px 0"><span>Simulate a delayed feed</span><span class="switch"><input type="checkbox" data-act="simDelay" ${S.simDelay ? 'checked' : ''}><span></span></span></label>
        <label class="flex between check" style="padding:8px 0"><span>Line-ups not published yet</span><span class="switch"><input type="checkbox" data-act="simNoLineup" ${S.simNoLineup ? 'checked' : ''}><span></span></span></label>
        <p class="meta">When the feed is late, the app keeps the last confirmed state and says so. It never guesses a score.</p>
      </div>
    </details>
    <div class="seg mt-20" id="lvSeg"><button data-seg="timeline">Timeline</button><button data-seg="lineups">Line-ups</button><button data-seg="stats">Stats</button></div>
    <div class="mt-16" id="lvPanel" role="tabpanel"></div>
  </div>
  ${CONCEPT_NOTE}`;
}

/* ---------------- Matchday ---------------- */
const STEPS = [
  { t: 'Fixture announced', d: 'Fixture page, ticket route and first-match guide.' },
  { t: 'The build-up', d: 'Plan your crew and travel; first-timer guide.' },
  { t: 'Day before and match morning', d: 'Confirmed venue notices, kick-off reminder and your checklist.' },
  { t: 'At the venue', d: 'Your ticket in the seller’s app, the approved venue map and help.' },
  { t: 'After full-time', d: 'Official result, a Passport stamp once attendance is verified, and your next match.' },
];
/** The step today falls on, from the days left to the match (counted in South African time). */
function stepNow(ko, now = Date.now()) {
  const day = (t) => Math.floor((t + 2 * 36e5) / 864e5);
  if (day(ko) - day(now) > 1) return 1;
  if (now < ko - 2 * 36e5) return 2;
  return now < ko + 2 * 36e5 ? 3 : 4;
}
function vMatchday() {
  const at = stepNow(NEXT.ko);
  return `
  ${pageHead(`Next home fixture · ${dShort(NEXT.ko)}`, 'Matchday', 'Tickets through the official seller, a plan for your crew, and the venue guide, all for the fixture you choose.', `<div class="chips mt-12">${SAMPLE}${chip(`Kick-off ${hm(NEXT.ko)} ${NEXT.koState.toLowerCase()}`, 'tbc', 'clock')}${chip('Venue not confirmed', 'tbc', 'pin')}</div>`)}
  <section class="section wrap" aria-labelledby="h-tix">
    <div class="card flush">
      ${ph('019', { alt: true, ratio: 'r32' })}
      <div class="card-body">
        <div class="flex between"><h2 class="h2" id="h-tix">${mark('xs')}Tickets</h2>${chip(NEXT.tickets, 'tbc')}</div>
        <p class="body mt-8">${esc(fixtureTitle(NEXT))} (sample). Tickets come from the club’s official seller. Pirates One never sells tickets or shows an entry code.</p>
        <div class="btn-row mt-16"><button class="btn" type="button" data-act="tickets">${ic('ext')}Get tickets</button></div>
        <div id="linkedTicket" class="mt-16"></div>
      </div>
    </div>
  </section>
  <section class="section" aria-labelledby="h-plan">
    ${sectionHead('Plan the day', '', '', 'h-plan')}
    <div class="tiles">
      ${tile('#planner', '020', 'Matchday planner', 'Private to you', 'wide')}
      ${tile('#venue', '024', 'Venue guide', 'Illustrative map')}
      <button class="tile press" type="button" data-act="crew">${ph('021', { ratio: false, alt: false })}<span class="tile-body"><span class="h3">Bring your crew</span><span class="meta" style="display:block">Invite without sharing tickets</span></span></button>
    </div>
  </section>
  <section class="section wrap" aria-labelledby="h-mdfm">
    <a class="card flush press fm-promo" href="#moments" style="display:block;text-decoration:none;color:inherit" aria-labelledby="h-mdfm">
      ${bigscreen('wide bs-32', ledCard(BS_SAMPLES[0], 'on'))}
      <div class="card-body"><div class="flex between"><p class="kicker">Fan Moments · at this match</p>${chip('New', 'ok')}</div>
        <h2 class="h2 mt-8" id="h-mdfm">Put someone on the big screen</h2>
        <p class="meta mt-8">A proposal, a birthday, a milestone or a branch day. The club approves it, it runs pre-match or at half-time, and the clip comes to you.</p>
        <p class="meta mt-8"><span class="textlink">Book a moment</span></p></div>
    </a>
  </section>
  <section class="section" aria-labelledby="h-steps">
    ${sectionHead('Your matchday', '', '', 'h-steps')}
    <ol class="steps" style="list-style:none;margin:0">${STEPS.map((s, i) => `<li class="step ${i < at ? 'done' : i === at ? 'now' : ''}"><span class="dotm" aria-hidden="true"></span><div><p class="h4">${s.t}${i === at ? ' <span class="chip tbc" style="margin-left:6px">You are here</span>' : ''}</p><p class="meta mt-6">${s.d}</p></div></li>`).join('')}</ol>
  </section>
  <section class="section wrap" aria-labelledby="h-get">
    <h2 class="h2" id="h-get">Getting there and help</h2>
    <div class="list mt-12">
      ${row({ href: '#venue/travel', photo: '022', title: 'Getting there', meta: 'Routes appear once the venue or transport partner confirms them' })}
      ${row({ href: '#venue/access', photo: '023', title: 'Accessibility', meta: 'Accessible entry, seating and assistance' })}
      ${row({ href: '#venue/family', photo: '029', title: 'Family matchday', meta: 'Meeting points and family guidance' })}
      ${row({ href: '#help', photo: '026', title: 'Help and safety', meta: 'Named routes to a real person' })}
    </div>
  </section>
  <section class="section wrap" aria-labelledby="h-notices">
    <h2 class="h2" id="h-notices">Matchday notices</h2>
    <div class="mt-12" id="mdNotices"></div>
  </section>
  <section class="section wrap" aria-labelledby="h-after">
    <a class="card flush press" href="#passport" style="display:block;text-decoration:none;color:inherit">${ph('030', { alt: true, cls: 'scrim-b' })}<div class="card-body"><h2 class="h3" id="h-after">After the final whistle</h2><p class="meta mt-6">When the gate confirms you were there, a stamp lands in your Passport, with an invitation to the next match.</p></div></a>
  </section>
  ${CONCEPT_NOTE}`;
}
/** Facts that stand in one line, each in a piece of its own. */
const pieces = (list, by = ' · ') => list.filter(Boolean).map((x) => `<bdi>${esc(x)}</bdi>`).join(by);
function noticeCard(n) {
  return `<div class="notice ${n.kind === 'service' ? '' : 'warn'}"${n.id ? ` data-k="${n.id}"` : ''} style="margin-bottom:10px">${ic(n.kind === 'alert' ? 'alert' : 'info')}<div><p><b>${esc(n.title)}</b></p><p class="body mt-6">${pieces(n.body.replace(/([.!?”]) (?=[A-Z“])/g, '$1\n').split('\n'), ' ')}</p><p class="meta mt-6">${mark('xs')}${esc(n.by)} · ${stamp(n.at)} · expires ${stamp(n.expires)}</p></div></div>`;
}

/* ---------------- Planner ---------------- */
const MODES = [
  { id: 'transit', label: 'Public transport', icon: 'bus' }, { id: 'drive', label: 'Driving', icon: 'car' },
  { id: 'ehail', label: 'E-hailing', icon: 'phone' }, { id: 'walk', label: 'Walking', icon: 'walk' },
  { id: 'dropoff', label: 'Accessible drop-off', icon: 'access' },
];
const CHECKLIST = [
  'Ticket opens in the official seller’s app (no screenshots)',
  'Phone charged, with a little data left',
  'Meeting point agreed with the crew',
  'Checked venue notices on the day',
  'Accessibility or family needs noted',
  'Weather checked',
];
function vPlanner() {
  return `
  ${heroShort('020', 'Matchday planner', 'Plan it once, together', 'Your plan stays on your phone. Share it only when you choose, and a shared plan never includes tickets or your location.')}
  <form class="wrap stack" id="planForm" style="--gap:22px" novalidate>
    <div class="field"><label for="plFixture">Fixture</label>
      <select class="input" id="plFixture">${FIXTURES.men.filter((f) => f.home).map((f) => `<option value="${f.id}">${esc(fixtureTitle(f))} · ${dShort(f.ko)} (sample)</option>`).join('')}</select></div>
    <div class="field"><span class="lab" id="plCrewL">Crew size</span>
      <div class="flex between"><span class="meta">Including you</span><div class="stepper" role="group" aria-labelledby="plCrewL"><button type="button" data-act="crew-" aria-label="Fewer people">${ic('minus')}</button><output id="plCrew" aria-live="polite">2</output><button type="button" data-act="crew+" aria-label="More people">${ic('plus')}</button></div></div></div>
    <div class="field"><span class="lab" id="plModeL">Getting there</span>
      <div class="choice" role="group" aria-labelledby="plModeL">${MODES.map((m) => `<button type="button" data-mode="${m.id}" aria-pressed="false">${ic(m.icon, 'i i-s')}${m.label}</button>`).join('')}</div>
      <p class="meta">Routes, parking and drop-off points appear only once the venue or transport partner confirms them.</p></div>
    <div class="field"><span class="lab" id="plArrL">Arrive</span>
      <div class="choice" role="group" aria-labelledby="plArrL">${[60, 90, 120].map((m) => `<button type="button" data-arrive="${m}" aria-pressed="${m === 90}">${m} min before</button>`).join('')}</div></div>
    <div class="grid2">
      <div class="field"><label for="plTravel">Travel budget (R)</label><input class="input" id="plTravel" inputmode="numeric" placeholder="Your estimate"></div>
      <div class="field"><label for="plFood">Food budget (R)</label><input class="input" id="plFood" inputmode="numeric" placeholder="Your estimate"></div>
    </div>
    <p class="meta" style="margin-top:8px">Your own numbers. The app doesn’t quote prices.</p>
    <fieldset class="field" style="border:0;padding:0;margin-top:22px"><legend class="lab">Checklist</legend>
      ${CHECKLIST.map((c, i) => `<label class="check"><input type="checkbox" data-check="${i}"><span>${c}</span></label>`).join('')}</fieldset>
    <div class="btn-row"><button class="btn" type="submit">${ic('check')}Save plan</button><button class="btn ghost" type="button" data-act="sharePlan">${ic('share')}Share</button></div>
    <p class="freshness" id="plSaved" aria-live="polite"></p>
  </form>
  ${CONCEPT_NOTE}`;
}

/* ---------------- Venue guide ---------------- */
const FACILITIES = [
  { id: 'gate', label: 'Entry', icon: 'door' }, { id: 'food', label: 'Food and drink', icon: 'cup' },
  { id: 'aid', label: 'First aid', icon: 'aid' }, { id: 'access', label: 'Accessible route', icon: 'access' },
  { id: 'help', label: 'Help point', icon: 'help' },
];
const MAP_MARKS = [
  ['gate', 50, 6, 'A'], ['gate', 94, 50, 'B'], ['gate', 50, 91, 'C'], ['gate', 6, 50, 'D'],
  ['food', 25, 18, ''], ['food', 75, 82, ''], ['aid', 80, 20, '+'], ['access', 20, 80, ''], ['help', 70, 12, '?'], ['help', 30, 88, '?'],
];
function venueMap() {
  const sym = { gate: 'door', food: 'cup', aid: 'aid', access: 'access', help: 'help' };
  return `<div class="vmap" role="img" aria-label="Illustrative stadium map with four entry points, food and drink, first aid, an accessible route and help points. Not a real venue plan.">
    <div class="warn-band">ILLUSTRATIVE MAP · NOT A REAL VENUE PLAN</div>
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <rect x="4" y="10" width="92" height="84" rx="38" fill="#1c1d21" stroke="rgba(255,255,255,.16)" stroke-width=".6"/>
      <rect x="15" y="22" width="70" height="60" rx="24" fill="#202125" stroke="rgba(255,255,255,.12)" stroke-width=".5"/>
      <rect x="29" y="33" width="42" height="38" rx="2" fill="#1d2a20" stroke="rgba(255,255,255,.35)" stroke-width=".5"/>
      <line x1="29" y1="52" x2="71" y2="52" stroke="rgba(255,255,255,.35)" stroke-width=".4"/>
      <circle cx="50" cy="52" r="5" fill="none" stroke="rgba(255,255,255,.35)" stroke-width=".4"/>
      <text x="50" y="29" text-anchor="middle" font-size="3.4" fill="rgba(255,255,255,.55)" font-family="Inter,sans-serif">North stand</text>
      <text x="50" y="79" text-anchor="middle" font-size="3.4" fill="rgba(255,255,255,.55)" font-family="Inter,sans-serif">South stand</text>
      ${MAP_MARKS.map(([k, x, y, l]) => `<g class="mk" data-k="${k}"><circle cx="${x}" cy="${y + 3}" r="4.2" fill="${k === 'gate' ? '#fff' : k === 'aid' ? '#B51F32' : '#3a3b40'}" stroke="#0b0b0c" stroke-width=".6"/>${k === 'gate' ? `<text x="${x}" y="${y + 4.4}" text-anchor="middle" font-size="3.8" font-weight="700" fill="#0b0b0c" font-family="Inter,sans-serif">${l}</text>` : `<use href="#i-${sym[k]}" x="${x - 2.6}" y="${y + 0.4}" width="5.2" height="5.2" fill="none" stroke="currentColor" stroke-width="2.2"/>`}</g>`).join('')}
    </svg></div>`;
}
const venueSection = (id, photo, title, body, facts) => `
  <section class="section wrap" id="vs-${id}" aria-labelledby="vh-${id}">
    <div class="card flush">${ph(photo, { alt: true })}<div class="card-body"><h2 class="h3" id="vh-${id}">${title}</h2><p class="body mt-6">${body}</p>
    ${facts ? `<dl class="kv mt-16">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${v === 'tbc' ? chip('Not confirmed', 'tbc', 'info') : v}</dd>`).join('')}</dl>` : ''}</div></div>
  </section>`;
function vVenue() {
  return `
  ${heroShort('024', 'Venue guide', 'Know before you go', 'Gates, routes and services load from the confirmed venue’s approved record. Anything not yet confirmed says so.', `${chip('Illustrative', 'warn', 'alert')}${SAMPLE}`)}
  <div class="wrap">
    <div class="field"><label for="venueSel">Venue for this fixture</label>
      <select class="input" id="venueSel">${Object.values(VENUES).map((v) => `<option value="${v.id}">${v.name} (${v.id === 'home' ? 'not confirmed' : 'illustrative'})</option>`).join('')}</select></div>
    <p class="meta mt-8" id="venueNote">${VENUES.home.note}</p>
    <div class="filters mt-16" style="padding:0" role="group" aria-label="Show on map">${FACILITIES.map((f) => `<button class="filter" type="button" data-fac="${f.id}" aria-pressed="false">${f.label}</button>`).join('')}</div>
    <div class="mt-12" id="venueMap">${venueMap()}</div>
    <div class="notice warn mt-12">${ic('alert')}<div><p><b>Demo map.</b></p><p class="body mt-6">This map shows how the guide works. Real gates, stands, routes and facilities come from the venue operator and are version-controlled.</p></div></div>
  </div>
  ${venueSection('arrive', '024', 'Arrival', 'Where to arrive and when the gates open, published by the venue for each fixture.', [['Gates open', 'tbc'], ['Recommended arrival', 'tbc']])}
  ${venueSection('travel', '022', 'Getting there', 'Public transport, e-hailing pick-up, parking and accessible drop-off, from the venue and transport partners only.', [['Public transport', 'tbc'], ['Parking', 'tbc'], ['E-hailing zone', 'tbc']])}
  ${venueSection('entry', '025', 'Entry', 'Open your ticket in the official seller’s app at the gate. A screenshot is not a valid ticket.', [['Your gate', 'Shown by the seller'], ['Bag policy', 'tbc']])}
  ${venueSection('inside', '027', 'Inside the venue', 'Concourses, toilets and facilities by stand.', [['Toilets', 'tbc'], ['Cashless payment', 'tbc']])}
  ${venueSection('food', '028', 'Food and drink', 'Outlets and what they serve, published by the venue’s caterers.', [['Outlets', 'tbc']])}
  ${venueSection('access', '023', 'Accessibility', 'Accessible entrances, seating, toilets and assistance. Ask for help before matchday and on the day.', [['Accessible entrance', 'tbc'], ['Assistance on request', 'tbc']])}
  ${venueSection('family', '029', 'Family', 'Agree a meeting point before you go, and know where to find a steward if someone gets separated.', [['Family meeting point', 'tbc'], ['Lost child point', 'tbc']])}
  ${venueSection('help', '048', 'Help on the day', 'Stewards and help points can assist with entry, directions and lost property.', [['Help points', 'tbc'], ['Lost property', 'tbc']])}
  ${venueSection('after', '030', 'After the match', 'Exit routes and transport after full-time, once confirmed by the venue.', [['Exit guidance', 'tbc']])}
  ${CONCEPT_NOTE}`;
}
