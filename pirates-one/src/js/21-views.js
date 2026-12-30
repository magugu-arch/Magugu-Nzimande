/* ---------------- Passport ---------------- */
function vPassport() {
  return `
  ${pageHead('Buccaneer Passport', 'Your Passport', 'Points and stamps for things the club can verify. Never for marketing, adverts or betting.', `<div class="chips mt-12">${SAMPLE}${chip(RULE_VERSION, 'tbc')}</div>`)}
  <section class="section wrap" aria-label="Balance">
    <div class="card flush">
      ${ph('033', { ratio: 'r21', alt: true })}
      <div class="card-body">
        <div class="flex between"><p class="kicker">Balance</p>${mark('sm')}</div>
        <div class="balance mt-8"><span class="num" id="ppBal">0</span><span class="h3" style="color:var(--text-2)">points</span></div>
        <p class="meta mt-6" id="ppBalNote"></p>
      </div>
    </div>
  </section>
  <section class="section wrap" aria-labelledby="h-mem">
    <h2 class="h2" id="h-mem">Membership</h2>
    <div class="mt-12" id="ppMember"></div>
  </section>
  <section class="section wrap" aria-labelledby="h-stamps">
    <div class="flex between"><h2 class="h2" id="h-stamps">Home match stamps</h2>${SAMPLE}</div>
    <p class="meta mt-6">One stamp per verified home attendance this season (sample season of 15 home matches).</p>
    <div class="stamps mt-16" id="ppStamps"></div>
  </section>
  <section class="section wrap" aria-labelledby="h-demo">
    <h2 class="h2" id="h-demo">Try the rules</h2>
    <p class="meta mt-6">These buttons stand in for provider callbacks. Each award carries an idempotency key, so the same event can never pay twice.</p>
    <div class="list mt-12">
      ${row({ act: 'ppAttend', icon: 'door', title: 'Gate confirms attendance', meta: `Ticket provider callback for ${fixtureTitle(NEXT)} (sample)` })}
      ${row({ act: 'ppQuiz', icon: 'star', title: 'Complete this week’s club quiz', meta: 'Server-validated, once per week' })}
      ${row({ act: 'ppRedeem', icon: 'gift', title: 'Redeem a sample reward', meta: '150 points · matchday scarf collection (sample)' })}
      ${row({ act: 'ppReverse', icon: 'refresh', title: 'Club reverses the latest award', meta: 'Admin adjustment with a reason and audit entry' })}
    </div>
  </section>
  <section class="section wrap" aria-labelledby="h-ledger">
    <div class="flex between"><h2 class="h2" id="h-ledger">Activity</h2><span class="chip tbc">${ic('lock')}Append-only</span></div>
    <div class="list ledger mt-12" id="ppLedger"></div>
  </section>
  <section class="section" aria-labelledby="h-rewards">
    ${sectionHead('Rewards and recognition', '', '', 'h-rewards')}
    <div class="tiles">
      <button class="tile press" type="button" data-act="ppRedeem">${ph('034', { ratio: false, alt: false })}<span class="tile-body"><span class="h3">Sample reward</span><span class="meta" style="display:block">Rewards and values are set by the club</span></span></button>
      <a class="tile press" href="#moments">${ph('038', { ratio: false, alt: false })}<span class="tile-body"><span class="h3">Recognition</span><span class="meta" style="display:block">Milestones, on the big screen</span></span></a>
    </div>
  </section>
  <section class="section wrap" aria-labelledby="h-rules">
    <h2 class="h2" id="h-rules">How points work</h2>
    <div class="list mt-12">
      ${[['door', 'Verified home attendance', 'Once per fixture, confirmed by the gate scan'], ['passport', 'Membership join or renewal', 'Confirmed by the membership system'], ['bag', 'Official shop order', 'After the store confirms the order; refunds reverse it'], ['users', 'Bring a friend', 'Only after your friend’s attendance is verified'], ['star', 'Club quizzes and activities', 'Server-validated, with time windows and limits']].map(([i, t, m]) => `<div class="row">${`<span class="row-ic">${ic(i)}</span>`}<span class="row-main"><span class="h4">${t}</span><span class="meta" style="display:block">${m}</span></span></div>`).join('')}
    </div>
    <div class="notice red mt-12">${ic('shield')}<div><p><b>Never earns points</b></p><p class="body mt-6">Agreeing to marketing messages, viewing adverts or partner offers, and anything to do with betting.</p></div></div>
  </section>
  ${CONCEPT_NOTE}`;
}

/* ---------------- More ---------------- */
function vMore() {
  return `
  ${heroShort('060', 'More', 'The wider club', 'Fan Zone, community, media, the shop and your privacy, kept out of the way of what matters on matchday.')}
  <div class="tiles mt-8">
    <a class="tile press wide big" href="#moments">${ph('071', { ratio: false, alt: false })}<span class="tile-body"><span class="chips">${chip('New', 'ok')}</span><span class="h2 mt-8" style="display:block">Fan Moments</span><span class="meta" style="display:block">You, on the big screen: proposals, birthdays, milestones</span></span></a>
    ${tile('#fanzone', '039', 'Fan Zone', 'Quizzes, predictions, polls')}
    ${tile('#community', '042', 'Bucs Community', 'Branches and watch parties')}
    ${tile('#media', '049', 'Pirates TV and Audio', 'Video and podcasts')}
    ${tile('#shop', '035', 'Official Shop', 'Handoff to the club store')}
    ${tile('#impact', '052', 'Club Impact', 'Community and development')}
    ${tile('#partners', '054', 'Partner World', 'Clearly labelled offers')}
  </div>
  <section class="section wrap" aria-label="Help, account and concept">
    <div class="list">
      ${row({ href: '#help', icon: 'help', title: 'Ask Pirates and help', meta: 'Answers from approved club content, or a real person' })}
      ${row({ href: '#profile', icon: 'user', title: 'Profile and privacy', meta: 'Account, messages, consent and your data' })}
      ${row({ href: '#notifications', icon: 'bell', title: 'Notifications', meta: 'Service notices and the messages you chose' })}
    </div>
    <div class="list mt-12">
      ${row({ href: '#console', icon: 'sliders', title: 'Club console (preview)', meta: 'Moderation, publishing and reports for club staff' })}
      ${row({ href: '#assets', icon: 'image', title: 'Asset library', meta: `${MANIFEST.photos.length} concept photographs, the crest and the kit` })}
      ${row({ href: '#about', icon: 'info', title: 'About this concept', meta: 'What works, what is mocked, what is waiting on the club' })}
    </div>
  </section>
  ${CONCEPT_NOTE}`;
}

/* ---------------- Fan Zone ---------------- */
function vFanzone() {
  return `
  ${heroShort('039', 'Fan Zone', 'Play along', 'Predictions for fun, club quizzes and polls. No betting, no wagering, no paid votes.', chip('No betting', 'dark', 'shield'))}
  <section class="section wrap" aria-labelledby="h-pred">
    <div class="card">
      <div class="flex between"><h2 class="h2" id="h-pred">Predict the score</h2>${SAMPLE}</div>
      <p class="meta mt-6">${esc(fixtureTitle(NEXT))} · closes at kick-off, ${dShort(NEXT.ko)} ${hm(NEXT.ko)} (provisional). Just for bragging rights.</p>
      <div class="grid2 mt-16">
        <div class="team">${crest()}<span>${CLUB.short}</span><div class="stepper" role="group" aria-label="${CLUB.short} goals"><button type="button" data-act="pr-us-" aria-label="Fewer">${ic('minus')}</button><output id="prUs">0</output><button type="button" data-act="pr-us+" aria-label="More">${ic('plus')}</button></div></div>
        <div class="team">${oppBadge(OPP[NEXT.opp].abbr)}<span>${OPP[NEXT.opp].name}</span><div class="stepper" role="group" aria-label="${OPP[NEXT.opp].name} goals"><button type="button" data-act="pr-them-" aria-label="Fewer">${ic('minus')}</button><output id="prThem">0</output><button type="button" data-act="pr-them+" aria-label="More">${ic('plus')}</button></div></div>
      </div>
      <button class="btn block mt-16" type="button" data-act="prSave">Lock in prediction</button>
      <p class="meta mt-8 center" id="prNote" aria-live="polite"></p>
    </div>
  </section>
  <section class="section wrap" aria-labelledby="h-quiz">
    <div class="card flush">${ph('043', { alt: true, ratio: 'r21' })}<div class="card-body" id="quizBox"></div></div>
  </section>
  <section class="section wrap" aria-labelledby="h-poll">
    <div class="card">
      <div class="flex between"><h2 class="h2" id="h-poll">Player of the Match</h2>${SAMPLE}</div>
      <p class="meta mt-6">Last result (sample). One vote per account; voting window and eligibility set by the club. Fictional players.</p>
      <div class="mt-16" id="pollBox"></div>
    </div>
  </section>
  <section class="section wrap"><div class="notice">${ic('info')}<div><p><b>Rules</b></p><p class="body mt-6">Free to play. No cash prizes, wagering or paid voting. Closing times are shown on every activity. Club moderators can remove abusive entries.</p></div></div></section>
  ${CONCEPT_NOTE}`;
}

/* ---------------- Fan Moments ---------------- */
function vMoments() {
  const steps = [
    ['Book in the app', 'Choose the moment and who it is for.'],
    ['Choose the match and the message', 'Any home match, pre-match or at half-time.'],
    ['Add a photo', 'Of people who have agreed to be shown.'],
    ['The club approves it', 'A moderator checks every moment. A child’s moment needs a guardian’s consent.'],
    ['It runs on the big screen', 'The camera finds you in the stand and your message runs, with the whole stadium watching.'],
    ['The clip comes to you', 'In the app, yours to keep and share. A birthday also wins a ticket to the next home match.'],
  ];
  return `
  <div class="hero fm-hero">
    <div id="bsStage">${bigscreen('tall', BS_SAMPLES.map((m, i) => ledCard(m, i ? '' : 'on')).join(''))}</div>
    <div class="hero-copy"><p class="kicker">Fan Moments</p><h1 class="h1 mt-8">The fan, on the big screen</h1><p class="lede">Not only watching the club. Seen by the club.</p></div>
  </div>
  <div class="wrap fm-now"><p class="kicker">On the board now</p><p class="h4 mt-6" id="bsNow">“${esc(bsSentence(BS_SAMPLES[0]))}”</p></div>
  <div class="choice pick mt-12" id="bsPick" role="group" aria-label="Preview a moment on the big screen">${BS_SAMPLES.map((m, i) => `<button type="button" data-act="bsShow" data-i="${i}" aria-pressed="${!i}">${ic(BS_TYPE[m.type].icon)}${BS_TYPE[m.type].label}</button>`).join('')}</div>
  <div class="wrap mt-20">
    <button class="btn block" type="button" data-act="bookMoment">${ic('tv')}Book a big-screen moment</button>
    <p class="body mt-16">You book a moment in the app. The club approves it. At a home match your photo and message appear on the arena big screen, and you receive the clip to keep and share.</p>
  </div>

  <section class="section" id="vs-question" aria-labelledby="h-fms">
    <div class="fm-story">${ph('070', { ratio: false, cls: 'fm-story-img' })}</div>
    <div class="wrap fm-story-body"><p class="kicker">From the stand to the big screen</p><h2 class="h1 mt-8" id="h-fms">The question the whole stadium answers</h2>
      <p class="body mt-12">Supporters already bring hand-painted sheets to ask the big question. Spoko painted one for Sindi. With Pirates One he books the proposal slot: a club host walks them both down to the touchline at half-time, the question goes up on the big screen, and the moment is filmed for them.</p>
      <button class="btn block mt-16" type="button" data-act="bookMoment" data-type="proposal">${ic('heart')}Plan a proposal</button></div>
  </section>

  <section class="section" id="vs-birthdaystory" aria-labelledby="h-fmb">
    <div class="wrap fmb-head"><p class="kicker">A birthday at the stadium <span class="hero-new">New</span></p><h2 class="h1 mt-8" id="h-fmb">The birthday the whole stadium shares</h2>
      <p class="body mt-12">Sipho’s friends book his birthday in Pirates One. On matchday the camera finds him in the stand, the big screen wishes him well, and a ticket to the next home match lands on his phone.</p></div>
    <ol class="fmb">${FM_BDAY.map((s, i) => `<li class="fmb-step" id="fmb-${i + 1}">
      <div class="fmb-ph">${ph(s.photo, { ratio: false, cls: `fmb-img fmb-${s.photo}` })}<span class="fmb-n num" aria-hidden="true">${i + 1}</span></div>
      <div class="fmb-body"><h3 class="fmb-t">${s.t}</h3><p class="body mt-6">${s.d}</p></div></li>`).join('')}</ol>
    <div class="wrap fmb-foot"><button class="btn block" type="button" data-act="bookMoment" data-type="birthday">${ic('gift')}Book a birthday moment</button>
      <p class="meta mt-12">The ticket is the club’s birthday gift and the club sets the rule for it. It is claimed through the official ticket seller: Pirates One never sells tickets or shows an entry code. Sipho Mabope is an example name.</p></div>
  </section>

  <section class="section" aria-labelledby="h-fmt">
    ${sectionHead('Moments worth the big screen', '', '', 'h-fmt')}
    <div class="fmx-list">${FM_KEY.map((c) => `<article class="fmx" id="vs-${c.type}" aria-labelledby="fmx-${c.type}">
      <div class="fmx-ph">${ph(c.photo, { ratio: false, cls: `fmx-img fmx-${c.photo}` })}<div class="fmx-cap"><p class="fmx-n num">${c.n}</p><h3 class="fmx-t" id="fmx-${c.type}">${c.title}</h3></div></div>
      <div class="fmx-body"><p class="fmc-eg">“${c.eg}”${c.by ? ` <span class="fmc-by">${c.by}</span>` : ''}</p><p class="meta mt-8">${c.d}</p>${c.story ? `<p class="mt-12"><a class="textlink" href="#moments/${c.story[0]}">${c.story[1]}</a></p>` : ''}<div class="chips mt-12">${chip(c.tag[0], 'priv', c.tag[1])}</div>
        <button class="btn ghost block mt-16" type="button" data-act="bookMoment" data-type="${c.type}">Book this moment</button></div></article>`).join('')}</div>
  </section>

  <section class="section" aria-labelledby="h-fmm">
    ${sectionHead('More moments supporters ask for', '', '', 'h-fmm')}
    <div class="rail w70">${FM_MORE.map((m) => `<button class="story overlay press fmt" type="button" data-act="bookMoment" data-type="${m.type}" id="vs-${m.type}">${ph(m.photo, { ratio: 'r45', alt: false, cls: 'scrim-b' })}<span class="story-body"><span class="kicker">${m.kicker}</span><span class="h3" style="display:block">${m.title}</span><span class="meta" style="display:block">${m.meta}</span></span></button>`).join('')}</div>
  </section>

  <section class="section" aria-labelledby="h-fmh">
    ${sectionHead('How it works', '', '', 'h-fmh')}
    <ol class="steps nsteps" style="list-style:none;margin:0">${steps.map(([t, d], i) => `<li class="step"><span class="dotm" aria-hidden="true">${i + 1}</span><div><p class="h4">${t}</p><p class="meta mt-6">${d}</p></div></li>`).join('')}</ol>
  </section>

  <section class="section wrap" id="vs-bookings" aria-labelledby="h-bsm"><h2 class="h2" id="h-bsm">Your bookings</h2><div class="mt-12" id="bsMine"></div></section>

  <section class="section wrap" aria-labelledby="h-fmc">
    <div class="card"><h2 class="h3" id="h-fmc">What it costs</h2>
      <dl class="kv mt-12"><dt>Member milestones</dt><dd>Included</dd><dt>Celebration slots</dt><dd>Paid · limited slots</dd><dt>Proposal</dt><dd>Paid · one a match</dd><dt>Birthday ticket</dt><dd>The club’s gift</dd></dl>
      <p class="meta mt-12">Prices are set by the club. You pay only once the club approves your moment. This concept takes no payment.</p></div>
    <div class="notice mt-12">${ic('shield')}<div><p><b>Safe by design</b></p><p class="body mt-6">No moment runs without club approval. No children without a guardian’s consent. No betting, no abuse, no unapproved brands.</p></div></div>
  </section>

  <section class="section" aria-labelledby="h-fmp">
    ${sectionHead('Matchday photos', '', '', 'h-fmp')}
    <div class="wrap"><p class="meta">Share a photo from your matchday. It stays private to you until a club moderator reviews it, and you can remove it whenever you like.</p>
      <button class="btn ghost block mt-12" type="button" data-act="upload">${ic('camera')}Share a matchday photo</button></div>
  </section>
  <section class="section" aria-labelledby="h-mine">${sectionHead('Your submissions', '', '', 'h-mine')}<div id="myMoments"></div></section>
  <section class="section" aria-labelledby="h-gal">${sectionHead('Approved moments', '', '', 'h-gal')}<div class="moments" id="gallery"></div></section>
  <section class="section wrap"><div class="notice">${ic('shield')}<div><p><b>Before you share</b></p><p class="body mt-6">Only share photos you took or have permission to use, of people who agreed. Photos showing anyone under 18 go through a separate safeguarding check and need a guardian’s permission.</p></div></div></section>
  ${CONCEPT_NOTE}`;
}

/* ---------------- Community ---------------- */
function vCommunity() {
  return `
  ${heroShort('042', 'Bucs Community', 'Find your people', 'Verified branches, watch parties and supporter groups. Your location is never shared automatically.', SAMPLE)}
  <section class="section" aria-labelledby="h-wp">
    ${sectionHead('Watch parties', '', '', 'h-wp')}
    <div class="wrap"><div class="card flush">${ph('040', { alt: true, cls: 'scrim-b' })}<div class="card-body" id="watchList"></div></div></div>
  </section>
  <section class="section wrap" aria-labelledby="h-br">
    <div class="flex between"><h2 class="h2" id="h-br">Branches</h2>${SAMPLE}</div>
    <div class="list mt-12">${BRANCHES.map((b) => `<div class="row"><span class="row-ic">${mark('sm') || ic('users')}</span><span class="row-main"><span class="h4">${b.name}</span><span class="meta" style="display:block">${b.region} · ${b.members}</span></span>${b.verified ? chip('Verified organiser', 'ok', 'check') : chip('Verification pending', 'tbc')}</div>`).join('')}</div>
  </section>
  <section class="section" aria-labelledby="h-org">
    ${sectionHead('From the branches', '', '', 'h-org')}
    <div class="tiles">
      <div class="tile wide">${ph('046', { ratio: false, alt: false })}<span class="tile-body"><span class="h3">Verified information only</span><span class="meta" style="display:block">Branch organisers share event details the club has checked</span></span></div>
      <div class="tile">${ph('045', { ratio: false, alt: false })}<span class="tile-body"><span class="h3">Everyone belongs</span><span class="meta" style="display:block">Accessible events</span></span></div>
      <button class="tile press" type="button" data-act="code">${ph('047', { ratio: false, alt: false })}<span class="tile-body"><span class="h3">Community code</span><span class="meta" style="display:block">How we look after each other</span></span></button>
    </div>
  </section>
  <section class="section wrap"><button class="btn line block" type="button" data-act="report">${ic('flag')}Report a post or a person</button></section>
  ${CONCEPT_NOTE}`;
}

/* ---------------- Media ---------------- */
function vMedia() {
  return `
  ${heroShort('049', 'Pirates TV and Audio', 'Watch and listen', 'Club-owned video and podcasts with captions on by default. Every item here is a placeholder until rights are cleared.', chip('Rights pending', 'dark', 'lock'))}
  <section class="section" aria-labelledby="h-vid">
    ${sectionHead('Video', '', '', 'h-vid')}
    <div class="wrap stack">${MEDIA.video.map((v) => `<button class="story overlay press" style="width:100%" type="button" data-act="video" data-id="${v.id}">${ph(v.photo, { ratio: 'r169', alt: false, cls: 'scrim-b' })}${mark('bug')}<span class="story-body"><span class="chips">${chip(v.dur, 'dark', 'play')}${chip(v.kicker, 'dark')}</span><span class="h3 mt-8" style="display:block">${v.title}</span></span></button>`).join('')}</div>
  </section>
  <section class="section wrap" aria-labelledby="h-aud">
    <h2 class="h2" id="h-aud">Pirates Audio</h2>
    <div class="card flush mt-12">${ph('050', { alt: true })}
      <div class="list" style="border:0;border-radius:0">${MEDIA.audio.map((a) => row({ act: 'audio', data: `data-id="${a.id}"`, icon: 'mic', title: a.title, meta: `${a.dek} · ${a.dur}` })).join('')}</div>
    </div>
  </section>
  ${CONCEPT_NOTE}`;
}

/* ---------------- Shop ---------------- */
function vShop() {
  return `
  ${heroShort('035', 'Official Shop', 'Wear it with pride', 'Browse here, buy on the club’s official store. Prices, stock and delivery are always shown by the store.', SAMPLE)}
  <section class="section" aria-labelledby="h-prod">
    ${sectionHead('Featured', '', '', 'h-prod')}
    <div class="tiles">
      <button class="tile press" style="min-height:250px;background:${BRAND.kit ? '#fff' : 'var(--ink-1)'}" type="button" data-act="product" data-id="kit">
        ${BRAND.kit ? '<span class="ph pkit" role="img" aria-label="The current away jersey and shorts: black with grey chevrons and gold trim (club product photo)" style="position:absolute;inset:0;background-size:cover;background-position:center top"></span>' : `<span class="kit-slot">${crest('lg')}</span>`}
        <span class="tile-body"><span class="h3">Away kit</span><span class="meta" style="display:block">Price on the official store</span></span>
      </button>
      ${`<button class="tile press" style="min-height:250px" type="button" data-act="product" data-id="scarf">${ph('036', { ratio: false, alt: false })}<span class="tile-body"><span class="h3">Supporter scarf</span><span class="meta" style="display:block">Price on the official store</span></span></button>`}
    </div>
  </section>
  <section class="section wrap">
    <button class="card flush press" style="width:100%;text-align:left;display:block" type="button" data-act="product" data-id="range">${ph('037', { alt: true, ratio: 'r169' })}<span class="card-body" style="display:block"><span class="h3">Browse the full range</span><span class="meta" style="display:block;margin-top:4px">Opens the official store. Pirates One never takes payment.</span></span></button>
  </section>
  <section class="section wrap"><div class="notice">${ic('passport')}<div><p><b>Passport points for shop orders</b></p><p class="body mt-6">Added only after the store confirms your order, and reversed if it is refunded.</p></div></div></section>
  ${CONCEPT_NOTE}`;
}

/* ---------------- Partners ---------------- */
function vPartners() {
  return `
  ${heroShort('054', 'Partner World', 'Useful, and clearly labelled', 'Partner offers are always marked as partner content. Partners see only combined results, never your personal details.', chip('Placeholder partner', 'dark', 'tag'))}
  <section class="section wrap">
    <div class="card">
      <div class="flex between"><p class="kicker">Partner offer · sample</p>${SAMPLE}</div>
      <h2 class="h2 mt-8">Matchday refreshment offer</h2>
      <p class="body mt-8">A placeholder to show how a partner offer looks. Not an approved partner, product or price.</p>
      <dl class="kv mt-16"><dt>Partner</dt><dd>Placeholder (not approved)</dd><dt>Eligibility</dt><dd>${chip('Set by the club', 'tbc')}</dd><dt>Valid</dt><dd>${chip('Not confirmed', 'tbc', 'info')}</dd></dl>
      <button class="btn block mt-16" type="button" data-act="offer">View offer (demo)</button>
    </div>
    <div class="notice mt-12">${ic('lock')}<div><p><b>Your data stays with the club</b></p><p class="body mt-6">Partners receive aggregated reports only, with small groups hidden so no one can be identified.</p></div></div>
  </section>
  ${CONCEPT_NOTE}`;
}

/* ---------------- Club Impact ---------------- */
function vImpact() {
  return `
  ${heroShort('052', 'Club Impact', 'More than ninety minutes', 'Community football, women and girls’ programmes and supporter stories, told with care.', SAMPLE)}
  <section class="section wrap stack" style="--gap:14px">
    ${[['052', 'Women and girls in community football', 'Programme details come from the club’s community team.'], ['053', 'Community football development', 'Coaching sessions run with local partners (sample story).'], ['055', 'Supporter stories across the country', 'Supporters share what the club means to them.']].map(([p, t, d]) => `<div class="card flush">${ph(p, { alt: true })}<div class="card-body"><h2 class="h3">${t}</h2><p class="meta mt-6">${d}</p></div></div>`).join('')}
    <div class="notice warn">${ic('shield')}<div><p><b>Children in stories</b></p><p class="body mt-6">Images of children appear only after the club’s safeguarding check and a guardian’s permission. The photos here are AI concept art, not real participants.</p></div></div>
  </section>
  ${CONCEPT_NOTE}`;
}

/* ---------------- Help / Ask Pirates ---------------- */
function vHelp() {
  return `
  ${heroShort('044', 'Ask Pirates', 'Help, from people who know', 'Answers come only from approved club content. Tickets, money, safety and personal data always go to a person.')}
  <section class="wrap mt-8">
    <form class="flex" id="askForm" role="search"><label class="sr" for="askQ">Ask a question</label><input class="input grow" id="askQ" placeholder="Ask about tickets, points, messages…" autocomplete="off"><button class="btn" type="submit" aria-label="Ask">${ic('search')}</button></form>
    <div class="chips mt-12">${FAQ.slice(0, 4).map((f) => `<button class="chip tbc" type="button" data-act="askChip" data-q="${esc(f.q)}" style="cursor:pointer">${esc(f.q)}</button>`).join('')}</div>
    <div class="mt-16" id="askOut" aria-live="polite"></div>
  </section>
  <section class="section wrap" aria-labelledby="h-routes">
    <h2 class="h2" id="h-routes">Talk to a person</h2>
    <div class="list mt-12">
      ${row({ act: 'route', data: 'data-r="ticket"', icon: 'ticket', title: 'Ticket problem', meta: 'The official seller’s support team' })}
      ${row({ act: 'route', data: 'data-r="entry"', icon: 'door', title: 'Problem at the gate', meta: 'Stewards and help points at the venue' })}
      ${row({ act: 'route', data: 'data-r="access"', icon: 'access', title: 'Accessibility assistance', meta: 'Before the match or on the day' })}
      ${row({ act: 'route', data: 'data-r="lost"', icon: 'search', title: 'Lost property', meta: 'Venue lost property' })}
      ${row({ act: 'route', data: 'data-r="privacy"', icon: 'lock', title: 'Privacy or your data', meta: 'The club’s information officer' })}
    </div>
  </section>
  <section class="section wrap">
    <div class="card flush">${ph('026', { alt: true })}<div class="card-body">
      <h2 class="h3">Safety and emergencies</h2>
      <p class="body mt-6">At the venue, speak to the nearest steward or go to a help point. In an emergency anywhere in South Africa, call <a class="textlink" href="tel:112">112</a> from a mobile or <a class="textlink" href="tel:10111">10111</a> for the police.</p>
    </div></div>
  </section>
  ${CONCEPT_NOTE}`;
}

/* ---------------- Profile & privacy ---------------- */
function vProfile() {
  return `
  ${pageHead('Account', 'Profile and privacy', 'Browse as a guest for as long as you like. You choose every message you get.')}
  <section class="section wrap"><div id="pfAccount"></div></section>
  <section class="section wrap" aria-labelledby="h-teamsf">
    <h2 class="h2" id="h-teamsf">Teams you follow</h2>
    <div class="list mt-12">${[['men', 'First team'], ['women', 'Women’s team'], ['academy', 'Academy']].map(([k, l]) => `<label class="row" style="cursor:pointer"><span class="row-main"><span class="h4">${l}</span></span><span class="switch"><input type="checkbox" data-team-follow="${k}" ${S.teams[k] ? 'checked' : ''} aria-label="Follow ${l}"><span></span></span></label>`).join('')}</div>
  </section>
  <section class="section wrap" aria-labelledby="h-msgs">
    <h2 class="h2" id="h-msgs">Messages</h2>
    <div class="notice mt-12">${ic('info')}<div><p><b>Service messages are separate</b></p><p class="body mt-6">Account and matchday service notices (like a changed kick-off) aren’t marketing. Everything below is marketing, and it’s all off until you turn it on.</p></div></div>
    <div class="mt-12" id="consentBox"></div>
    <label class="row list mt-12" style="cursor:pointer"><span class="row-main"><span class="h4">Quiet hours</span><span class="meta" style="display:block">No marketing between 21:00 and 07:00</span></span><span class="switch"><input type="checkbox" data-act="quiet" ${S.quietHours ? 'checked' : ''} aria-label="Quiet hours"><span></span></span></label>
    <p class="meta mt-12">Turning on marketing never earns Passport points, tickets or priority access.</p>
  </section>
  <section class="section wrap" aria-labelledby="h-log">
    <div class="flex between"><h2 class="h2" id="h-log">Consent record</h2><span class="chip tbc">${ic('lock')}Versioned</span></div>
    <p class="meta mt-6">Each change is recorded with the wording version, time, source, channel and purpose.</p>
    <div class="list ledger mt-12" id="consentLog"></div>
  </section>
  <section class="section wrap" aria-labelledby="h-rights">
    <h2 class="h2" id="h-rights">Your data</h2>
    <div class="list mt-12">
      ${row({ act: 'dataReq', data: 'data-k="export"', icon: 'download', title: 'Request a copy of your data' })}
      ${row({ act: 'dataReq', data: 'data-k="correct"', icon: 'edit', title: 'Correct your details' })}
      ${row({ act: 'dataReq', data: 'data-k="delete"', icon: 'trash', title: 'Ask us to delete your account' })}
    </div>
    <p class="meta mt-12">Requests follow the club’s privacy policy and legal retention duties under POPIA (policy to be supplied by the club).</p>
    <button class="btn line block mt-16" type="button" data-act="resetDemo">Reset this demo on this device</button>
  </section>
  ${CONCEPT_NOTE}`;
}

/* ---------------- Notifications ---------------- */
function vNotifications() {
  return `${pageHead('Inbox', 'Notifications', 'Service notices about your matches, and only the marketing you asked for.')}
  <section class="section wrap" id="notifList"></section>${CONCEPT_NOTE}`;
}

/* ---------------- Club console (preview) ---------------- */
function vConsole() {
  return `
  ${heroShort('057', 'Club console · preview', 'Behind the app', 'Moderation, publishing and reporting for club staff, with roles, second-person approval and an audit trail. The real console is a separate, secured web app.', `${SAMPLE}${chip('Demo roles', 'dark', 'lock')}`)}
  <div class="wrap mt-8"><div class="field"><label for="roleSel">Acting as</label><select class="input" id="roleSel">${ROLES.map((r) => `<option value="${r.id}" ${S.role === r.id ? 'selected' : ''}>${r.label}</option>`).join('')}</select></div></div>
  <section class="section wrap" aria-labelledby="h-health">
    <h2 class="h2" id="h-health">Provider health</h2>
    <div class="list mt-12">${[['Match data', 'Mock provider'], ['Ticketing', 'Mock provider · handoff only'], ['Membership', 'Mock provider'], ['Content (CMS)', 'Mock provider'], ['Venue records', 'Illustrative only']].map(([k, v]) => `<div class="row"><span class="row-main"><span class="h4">${k}</span><span class="meta" style="display:block">${v}</span></span>${chip('Healthy (mock)', 'ok', 'check')}</div>`).join('')}</div>
  </section>
  <section class="section wrap" id="vs-bigscreen" aria-labelledby="h-bsq">
    <div class="card flush"><div class="card-body"><h2 class="h2" id="h-bsq">Big screen queue</h2><p class="meta mt-6">Every booked moment is approved here before it can run. Approved moments join the matchday playlist. When one runs, the clip goes back to the supporter.</p></div>
      <div id="bsQueue"></div></div>
  </section>

  <section class="section wrap" aria-labelledby="h-mod">
    <div class="card flush">${ph('058', { alt: true, ratio: 'r21' })}<div class="card-body"><h2 class="h2" id="h-mod">Fan Moments queue</h2><p class="meta mt-6">Community moderators review every upload. A reason is required for each decision.</p></div>
    <div id="modQueue"></div></div>
  </section>
  <section class="section wrap" aria-labelledby="h-pub">
    <div class="card flush">${ph('056', { alt: true, ratio: 'r21' })}<div class="card-body"><h2 class="h2" id="h-pub">Publish a matchday notice</h2>
      <p class="meta mt-6">Drafted by one person, approved by another, then published with a timestamp and expiry.</p>
      <div class="field mt-16"><label for="ntTitle">Title</label><input class="input" id="ntTitle" value="Gates open time confirmed (sample)"></div>
      <div class="field mt-12"><label for="ntBody">Message</label><textarea class="input" id="ntBody">Sample notice text. In production this states the confirmed time from the venue.</textarea></div>
      <button class="btn block mt-16" type="button" data-act="ntDraft">Submit for approval</button>
      <div class="mt-16" id="ntDrafts"></div></div></div>
  </section>
  <section class="section wrap" aria-labelledby="h-camp">
    <div class="card flush">${ph('059', { alt: true, ratio: 'r21' })}<div class="card-body"><h2 class="h2" id="h-camp">Campaigns and reports</h2>
      <p class="meta mt-6">Audiences include only supporters who opted in to that channel and purpose. Partner reports are aggregated; groups under 10 are hidden.</p>
      <div class="kpis mt-16" id="kpis"></div></div></div>
  </section>
  <section class="section wrap" aria-labelledby="h-events">
    <h2 class="h2" id="h-events">Event log (this device)</h2>
    <p class="meta mt-6">Analytics events from the brief’s taxonomy. The full app records them as you use it; the tap-through preview counts only shared photos and bookings. Clicks are never counted as purchases or attendance.</p>
    <div class="card mt-12 audit" id="eventLog"></div>
  </section>
  <section class="section wrap" aria-labelledby="h-audit">
    <h2 class="h2" id="h-audit">Audit trail</h2>
    <div class="card mt-12 audit" id="auditLog"></div>
  </section>
  <section class="section wrap"><label class="row list" style="cursor:pointer"><span class="row-main"><span class="h4">Simulate offline</span><span class="meta" style="display:block">See how cached information is labelled</span></span><span class="switch"><input type="checkbox" data-act="simOffline" ${S.simOffline ? 'checked' : ''} aria-label="Simulate offline"><span></span></span></label></section>
  ${CONCEPT_NOTE}`;
}

/* ---------------- Asset library ---------------- */
function vAssets() {
  const flagged = MANIFEST.photos.filter((p) => p.flag).length;
  return `
  ${pageHead('Concept assets', 'Asset library', `${MANIFEST.photos.length} AI-generated concept photographs from the Pirates One photography prompt library${BRAND.kit ? ', plus the club-supplied crest and kit photo' : BRAND.crest ? ', plus the club-supplied crest' : ''}.`, `<div class="chips mt-12">${chip(`${MANIFEST.photos.length + (BRAND.crest ? 1 : 0) + (BRAND.kit ? 1 : 0)} assets`, 'tbc', 'image')}${chip(`${flagged} flagged for review`, 'warn', 'alert')}</div>`)}
  <p class="meta wrap mt-12">${esc(MANIFEST.model)}. ${esc(MANIFEST.status)} Tap a photo for its prompt, camera settings and review notes.</p>
  <div class="assets mt-16">
    ${BRAND.crest ? `<div class="asset"><span class="ph contain dark" style="background-image:none;display:grid;place-items:center"><span class="crest" style="width:80%;height:80%" role="img" aria-label="Orlando Pirates crest"></span></span><div class="a-body"><span class="kicker">Brand · supplied</span><span class="h4">Club crest</span><span class="meta">Used as supplied. Not redrawn. Confirm approval with the club.</span></div></div>` : ''}
    ${BRAND.kit ? `<div class="asset"><span class="ph pkit contain" role="img" aria-label="Away kit product photo, cropped to the jersey and shorts"></span><div class="a-body"><span class="kicker">Product · supplied</span><span class="h4">Away kit</span><span class="meta">Cropped to the kit. Shop use only. Confirm rights.</span></div></div>` : ''}
    ${MANIFEST.photos.map((p) => `<button class="asset press" type="button" data-act="asset" data-id="${p.id}" style="text-align:left;width:100%">${ph(p.id, { ratio: false, alt: true })}<span class="a-body"><span class="kicker">${p.id} · ${p.ratio} · ${p.width}×${p.height}</span><span class="h4">${esc(p.title)}</span><span class="meta">${esc(p.use)}</span>${p.flag ? `<span class="flag">${ic('alert')}<span>${esc(p.flag)}</span></span>` : ''}</span></button>`).join('')}
  </div>`;
}

/* ---------------- About ---------------- */
function vAbout() {
  const li = (a) => `<ul style="margin:10px 0 0;padding-left:20px;color:var(--text-2)">${a.map((x) => `<li style="margin:6px 0">${x}</li>`).join('')}</ul>`;
  return `
  ${pageHead('Concept status', 'About this concept', 'Pirates One is a working concept for discussion. It is not an official Orlando Pirates product and it is not connected to any club system.')}
  <section class="section wrap stack" style="--gap:12px">
    <div class="card"><h2 class="h3">Working in this prototype</h2>${li(['Five-tab navigation with a More area, on phones, tablets and desktop', 'Home, Match Centre with a sample live-match replay, and stale-feed states', 'Matchday: ticket handoff, private planner with safe sharing, illustrative venue guide', 'Passport: append-only ledger with idempotency keys, reversals and rule versions', 'Fan Zone, Fan Moments on the big screen (book, approve, show, clip) with moderation, community, media, shop handoff', 'Consent by channel and purpose, off by default, with a versioned record', 'Club console preview: roles, moderation, second-person publishing, audit trail', 'Offline banner, reduced motion, reduced transparency and high contrast support'])}</div>
    <div class="card"><h2 class="h3">Mocked (sample data)</h2>${li(['Fixtures, results, live events, line-ups and squad (fictional)', 'Ticketing, membership, shop and partner handoffs', 'Points, stamps and rewards', 'Venue maps and services (illustrative)', 'Accounts and sign-in (this device only)'])}</div>
    <div class="card"><h2 class="h3">Waiting on the club</h2>${li(['Approved crest use, CI manual, colour values and typefaces', 'Licensed match data, ticketing, membership and CMS providers', 'Venue records for each fixture', 'Privacy policy, consent wording and legal review', 'Photography rights, player likeness and safeguarding approvals'])}</div>
    <div class="card" id="shareCard">${shareCard()}</div>
    <div class="card"><h2 class="h3">Credits</h2><p class="meta mt-8">Concept by LegacyLeverage Creative Agency. Photography: AI-generated with GPT Image 2.5 from the Pirates One prompt library. Type: Barlow Condensed and Inter (SIL Open Font License 1.1), or your device’s system font. Crest and kit photo supplied for the concept; use requires club approval.</p></div>
  </section>`;
}

/* ---------------- Share and download (About) ---------------- */
function shareCard() {
  const text = `Pirates One: the Orlando Pirates fan app concept (sample data, not an official club product)${BUILD.appUrl ? `\n${BUILD.appUrl}` : ''}`;
  return `<h2 class="h3">Share and download</h2>
    ${BUILD.download ? `<a class="btn block mt-12" href="${esc(BUILD.download)}" download>${ic('download')}Download the app file (works offline)</a>` : ''}
    ${BUILD.appUrl ? `<a class="btn ghost block mt-8" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">${ic('share')}Share the link on WhatsApp</a>` : ''}
    <p class="meta mt-12">${BUILD.mode === 'single'
    ? 'This page is the whole app in one file: every photo, font and the metadata are inside it. Send it on WhatsApp as a document. On Android it opens in Chrome and works fully, even offline. On iPhone, WhatsApp and Files open it with scripts switched off: you can still tap through every screen, with sample details filled in.'
    : 'The app file holds every photo, font and the metadata, so it works offline once saved. Send it on WhatsApp as a document, or share the link.'}</p>`;
}
