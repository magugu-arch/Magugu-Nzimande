/* ======================================================================
   Sample data. Everything here is fictional and labelled SAMPLE in the UI:
   opponents, players, scores, venues, offers and points. Dates are set
   relative to today so the concept always reads as current. In production
   each block comes from an approved provider (see README: provider map).
   ====================================================================== */
const CLUB = { name: 'Orlando Pirates', short: 'Pirates' };
const SAT = nextSat(2);
const FEED_SOURCE = 'Sample feed (mock)';
const FEED_UPDATED = sast(0, 9, 0) > Date.now() ? sast(-1, 9, 0) : sast(0, 9, 0);

const OPP = {
  HTF: { name: 'Harbour Town FC', abbr: 'HTF' }, HVA: { name: 'Highveld Athletic', abbr: 'HVA' },
  CLU: { name: 'Coastline United', abbr: 'CLU' }, KRR: { name: 'Karoo Rangers', abbr: 'KRR' },
  RVR: { name: 'Riverside Rovers', abbr: 'RVR' }, BVC: { name: 'Bushveld City', abbr: 'BVC' },
  LSF: { name: 'Lakeside FC', abbr: 'LSF' }, MDA: { name: 'Midlands Athletic', abbr: 'MDA' },
  MVF: { name: 'Mountain View FC', abbr: 'MVF' }, RVL: { name: 'Riverside Ladies', abbr: 'RVL' },
  HTW: { name: 'Harbour Town Women', abbr: 'HTW' }, CLY: { name: 'Coastline U-19', abbr: 'CLY' },
  MDY: { name: 'Midlands U-19', abbr: 'MDY' },
};

// Venues: multi-venue by design. Nothing here is a real venue plan.
const VENUES = {
  home: { id: 'home', name: 'Home venue', status: 'Not confirmed for this fixture', note: 'The club confirms the venue for each fixture. Gates, routes and services load from that venue’s approved record.' },
  demoA: { id: 'demoA', name: 'Demo Stadium A', status: 'Illustrative', note: 'An illustrative venue used to show how the guide works. Not a real stadium plan.' },
  demoB: { id: 'demoB', name: 'Demo Stadium B (away)', status: 'Illustrative', note: 'An illustrative away venue. Away information appears only when the host club publishes it.' },
};

const FIXTURES = {
  men: [
    { id: 'f1', opp: 'HTF', home: true, comp: 'League', ko: sast(SAT, 15, 30), koState: 'Provisional', venue: 'home', tickets: 'On sale with the official seller (demo)' },
    { id: 'f2', opp: 'HVA', home: false, comp: 'League', ko: sast(SAT + 8, 17, 30), koState: 'To be confirmed', venue: 'demoB', tickets: 'Away allocation not confirmed' },
    { id: 'f3', opp: 'CLU', home: true, comp: 'Cup', ko: sast(SAT + 11, 19, 30), koState: 'Provisional', venue: 'home', tickets: 'Not on sale yet' },
    { id: 'f4', opp: 'KRR', home: false, comp: 'League', ko: sast(SAT + 21, 15, 30), koState: 'To be confirmed', venue: 'demoB', tickets: 'Not on sale yet' },
    { id: 'f5', opp: 'RVR', home: true, comp: 'League', ko: sast(SAT + 28, 18, 0), koState: 'To be confirmed', venue: 'home', tickets: 'Not on sale yet' },
  ],
  women: [
    { id: 'w1', opp: 'RVL', home: true, comp: 'Women’s league', ko: sast(SAT + 1, 13, 0), koState: 'Provisional', venue: 'demoA', tickets: 'Entry details not confirmed' },
  ],
  academy: [
    { id: 'a1', opp: 'CLY', home: false, comp: 'U-19 league', ko: sast(SAT + 1, 10, 0), koState: 'To be confirmed', venue: 'demoB', tickets: 'Entry details not confirmed' },
  ],
};
const RESULTS = {
  men: [
    { id: 'r1', opp: 'BVC', home: true, comp: 'League', at: sast(SAT - 7, 15, 30), us: 2, them: 1, replay: true },
    { id: 'r2', opp: 'LSF', home: false, comp: 'League', at: sast(SAT - 14, 15, 30), us: 1, them: 1 },
    { id: 'r3', opp: 'MDA', home: true, comp: 'Cup', at: sast(SAT - 18, 19, 30), us: 3, them: 0 },
    { id: 'r4', opp: 'MVF', home: false, comp: 'League', at: sast(SAT - 21, 17, 30), us: 0, them: 1 },
  ],
  women: [{ id: 'wr1', opp: 'HTW', home: false, comp: 'Women’s league', at: sast(SAT - 6, 13, 0), us: 2, them: 0 }],
  academy: [{ id: 'ar1', opp: 'MDY', home: true, comp: 'U-19 league', at: sast(SAT - 6, 10, 0), us: 2, them: 2 }],
};
const NEXT = FIXTURES.men[0];

// Fictional squad. Names are invented for the concept and are not real players.
const SQUAD = [
  { n: 1, name: 'Tshepo Ramotsa', pos: 'Goalkeeper', x: 50, y: 92 },
  { n: 2, name: 'Lindo Khaphela', pos: 'Right back', x: 84, y: 72 },
  { n: 4, name: 'Kamogelo Seane', pos: 'Centre back', x: 62, y: 76, captain: true, photo: '015' },
  { n: 5, name: 'Musa Ndlela', pos: 'Centre back', x: 38, y: 76 },
  { n: 3, name: 'Ayanda Mhlaba', pos: 'Left back', x: 16, y: 72 },
  { n: 6, name: 'Thato Moepi', pos: 'Defensive midfield', x: 50, y: 58 },
  { n: 8, name: 'Lesedi Kgaje', pos: 'Central midfield', x: 72, y: 47 },
  { n: 10, name: 'Junior Mathebe', pos: 'Attacking midfield', x: 28, y: 47 },
  { n: 17, name: 'Tumelo Phakoe', pos: 'Right wing', x: 82, y: 25 },
  { n: 9, name: 'Karabo Ntsane', pos: 'Striker', x: 50, y: 18 },
  { n: 11, name: 'Lebo Mokgothu', pos: 'Left wing', x: 18, y: 25 },
];
const BENCH = [
  { n: 7, name: 'Neo Sekgota', pos: 'Winger' },
  { n: 14, name: 'Andile Ngcamu', pos: 'Midfield' },
  { n: 30, name: 'Bheki Khoza', pos: 'Goalkeeper' },
];

// Sample replay of result r1 (Pirates 2–1 Bushveld City). Not a live score.
const REPLAY = {
  result: 'r1',
  events: [
    { m: 0, t: 'ko', label: 'Kick-off', side: '' },
    { m: 9, t: 'save', label: 'Save by Ramotsa', detail: 'Low drive from the edge of the box tipped round the post', side: 'us', photo: '013' },
    { m: 23, t: 'goal', label: 'Goal · Karabo Ntsane', detail: 'Assist: Lesedi Kgaje', side: 'us', photo: '014' },
    { m: 34, t: 'card-y', label: 'Yellow card · Bushveld City #5', detail: 'Late challenge', side: 'them' },
    { m: 45, plus: 2, t: 'ht', label: 'Half-time', side: '' },
    { m: 58, t: 'goal', label: 'Goal · Bushveld City #9', detail: 'Header from a corner', side: 'them' },
    { m: 66, t: 'sub', label: 'Substitution', detail: 'Neo Sekgota on, Junior Mathebe off', side: 'us' },
    { m: 81, t: 'goal', label: 'Goal · Neo Sekgota', detail: 'Assist: Tumelo Phakoe', side: 'us', photo: '014' },
    { m: 90, plus: 4, t: 'ft', label: 'Full-time', side: '' },
  ],
  stats: [
    { k: 'Possession', us: 56, them: 44, pct: true },
    { k: 'Shots', us: 15, them: 8 },
    { k: 'On target', us: 6, them: 3 },
    { k: 'Corners', us: 7, them: 3 },
    { k: 'Fouls', us: 10, them: 13 },
    { k: 'Saves', us: 2, them: 4 },
  ],
};

const STORIES = [
  { id: 's1', photo: '002', kicker: 'Supporter stories', title: 'One club, many generations', dek: 'Some things are handed down: a scarf, a seat, a way of standing when the team walks out.',
    body: ['In a lot of homes the club arrives before the child can walk. It is in the photographs on the wall, the scarf on the back of the door, the way a grandparent goes quiet when a match is close.', 'Pirates One is built for every one of those supporters: the one who has followed the team for decades and the one following from a phone for the first time.'] },
  { id: 's2', photo: '004', kicker: 'Matchday', title: 'A match begins at home', dek: 'Scarves folded, a phone checked twice, juice poured for the road. The ritual starts long before kick-off.',
    body: ['Matchday starts in the kitchen and the living room: who is coming, how you are getting there, what time to leave.', 'The Matchday Planner keeps that in one private place: your crew, your travel and your checklist, shared only when and how you choose.'] },
  { id: 's3', photo: '003', kicker: 'Everyday', title: 'The supporter in everyday life', dek: 'Between matches the club still lives in a lunch break, a group chat, a moment with the scores.', body: ['Not every day is matchday. Stories, video and the Fan Zone give supporters a reason to check in between fixtures, without the noise.'] },
  { id: 's4', photo: '008', kicker: 'Editorial', title: 'A quiet moment before the noise', dek: 'An empty row, a held scarf, the minutes before the stands fill.', body: ['Some supporters arrive early for the quiet. This is a sample editorial portrait from the concept photography library.'] },
  { id: 's5', photo: '007', kicker: 'City', title: 'The club is part of the city', dek: 'Black and white on the pavement, all heading the same way.', body: ['On matchday the city changes colour. The app’s travel guidance only ever shows routes the venue or transport partner has confirmed.'] },
  { id: 's6', photo: '006', kicker: 'Abroad', title: 'The far-away Buccaneer', dek: 'Kick-off times in your own time zone, and a way to find other supporters nearby.', body: ['Supporters abroad see kick-off times converted to their own time zone and verified watch-party listings from approved branches.'] },
  { id: 's7', photo: '005', kicker: 'Family', title: 'The next generation of supporters', dek: 'A first match, a first chant, a memory that lasts.', body: ['Family features run through a guardian-led model: no unnecessary child data, and family plans stay private.'] },
  { id: 's8', photo: '016', kicker: 'Club news', title: 'Training ground intensity', dek: 'Sample club news story. Real news comes from the club’s content system.', body: ['This is a sample news card showing how training updates, previews and post-match coverage appear. Each published story carries its source, author, publish and expiry dates.'] },
  { id: 's9', photo: '017', kicker: 'Women’s team', title: 'Women’s football, first-class', dek: 'Fixtures, results and stories for the women’s team sit beside the men’s, not behind them.', body: ['Women’s football is a first-class category in Pirates One: its own fixtures filter, its own stories and its own notifications.'] },
  { id: 's10', photo: '018', kicker: 'Academy', title: 'Academy development', dek: 'Stories from the academy, published only with guardian permission.', body: ['Any image of youth players goes through the club’s safeguarding check and needs guardian permission before it appears. The photo here is AI concept art, not a real academy player.'] },
  { id: 's11', photo: '051', kicker: 'Pirates TV', title: 'The story behind the match', dek: 'Boots laced, the walk to the pitch, the minutes nobody sees.', body: ['Club-owned video and audio play here once rights are cleared, with captions on by default.'] },
];

const NOTICES = [
  { id: 'n1', kind: 'service', title: 'Kick-off time is provisional', body: `Saturday’s kick-off against ${OPP.HTF.name} (sample) is provisional. We’ll update this notice when the club confirms it.`, by: 'Match operator (sample)', at: FEED_UPDATED, expires: NEXT.ko },
  { id: 'n2', kind: 'service', title: 'Venue information not confirmed yet', body: 'Gates, routes and services for Saturday appear once the venue publishes them. Until then, the guide shows “Not confirmed”.', by: 'Match operator (sample)', at: FEED_UPDATED - 3600e3, expires: NEXT.ko },
];

const BRANCHES = [
  { name: 'Soweto Central Branch', region: 'Gauteng', members: 'Members: shown by the branch', verified: true },
  { name: 'Durban Coastal Branch', region: 'KwaZulu-Natal', members: 'Members: shown by the branch', verified: true },
  { name: 'Cape Town Branch', region: 'Western Cape', members: 'Members: shown by the branch', verified: false },
  { name: 'Buccaneers in London', region: 'United Kingdom', members: 'Members: shown by the branch', verified: true },
];
const WATCH = [
  { id: 'wp1', title: `Watch party: Pirates v ${OPP.HTF.name}`, where: 'Johannesburg (area only)', when: NEXT.ko - 3600e3, host: 'Soweto Central Branch' },
  { id: 'wp2', title: `Watch party: Pirates v ${OPP.HTF.name}`, where: 'London (area only)', when: NEXT.ko - 3600e3, host: 'Buccaneers in London' },
];

const MEDIA = {
  video: [
    { id: 'v1', photo: '049', title: 'In conversation', dur: '12:40', kicker: 'Interview' },
    { id: 'v2', photo: '051', title: 'The story behind the match', dur: '6:15', kicker: 'Feature' },
    { id: 'v3', photo: '016', title: 'Training ground', dur: '3:20', kicker: 'Training' },
    { id: 'v4', photo: '017', title: 'Women’s matchday', dur: '4:05', kicker: 'Women’s team' },
  ],
  audio: [
    { id: 'p1', title: 'Pirates Audio · Episode 1', dur: '32 min', dek: 'Matchday rituals, with supporters from three branches (sample)' },
    { id: 'p2', title: 'Pirates Audio · Episode 2', dur: '28 min', dek: 'What makes a good away day (sample)' },
  ],
};

const FAQ = [
  { q: 'How do I buy tickets?', k: ['buy', 'ticket', 'tickets', 'seat'], a: 'Tickets are sold by the club’s official ticket seller. Pirates One opens the seller’s page or app for you. It never sells tickets itself and never shows an entry code.', human: true },
  { q: 'Where is my ticket?', k: ['where', 'my ticket', 'qr', 'barcode', 'entry code'], a: 'Your ticket stays with the official seller. Open it in the seller’s app. Pirates One can show a summary only where the seller allows it.', human: true },
  { q: 'How do Passport points work?', k: ['points', 'passport', 'reward', 'rewards', 'stamp'], a: 'You earn points for things the club can verify, such as a gate-confirmed attendance or a confirmed membership renewal. You never earn points for agreeing to marketing, watching adverts or betting.' },
  { q: 'How do I get a message on the big screen?', k: ['big screen', 'screen', 'birthday', 'proposal', 'propose', 'marry', 'anniversary', 'matric', 'tribute', 'book a moment'], a: 'Open Fan Moments and choose Book a big-screen moment. Pick a home match, write the message and add a photo. Nothing runs without club approval, and a child’s moment needs a guardian’s consent. After it runs, the clip arrives in the app for you to keep and share.' },
  { q: 'Is my Fan Moment public?', k: ['moment', 'photo', 'upload', 'fan moment', 'public'], a: 'No. A Fan Moment stays private to you until a club moderator has reviewed it. You can remove it at any time.' },
  { q: 'How do I change the messages I get?', k: ['message', 'messages', 'notification', 'email', 'sms', 'unsubscribe', 'marketing'], a: 'Go to Profile and privacy. Each channel and each purpose has its own switch, and all marketing is off until you turn it on.' },
  { q: 'What time is kick-off?', k: ['kick', 'kick-off', 'time', 'when'], a: 'Kick-off times appear on the fixture once the club confirms them. A time marked provisional can still change.' },
];
const SENSITIVE = ['refund', 'money', 'payment', 'paid', 'charge', 'lost', 'stolen', 'safety', 'unsafe', 'emergency', 'injured', 'hurt', 'police', 'harass', 'id number', 'password', 'delete my', 'personal data'];

const CONSENT_VERSION = 'CW-2026.1 (sample wording)';
const CHANNELS = [
  { id: 'push', label: 'Push notifications' },
  { id: 'email', label: 'Email' },
  { id: 'sms', label: 'SMS' },
  { id: 'whatsapp', label: 'WhatsApp', disabled: 'Off until the club has an approved WhatsApp account, sender and message templates.' },
];
const PURPOSES = [
  { id: 'news', label: 'Club news and stories' },
  { id: 'matchday', label: 'Matchday reminders' },
  { id: 'offers', label: 'Shop and membership offers' },
  { id: 'partners', label: 'Partner offers' },
];

const RULE_VERSION = 'PP-R2026.1 (sample rules)';
const QUIZ = [
  { q: 'What year appears on the club crest?', opts: ['1937', '1957', '1970', '1995'], a: 0, note: 'It is on the crest at the top of this app.' },
  { q: 'How many players does each team start a match with?', opts: ['9', '10', '11', '12'], a: 2 },
  { q: 'How long is a standard match, before added time?', opts: ['80 minutes', '90 minutes', '100 minutes', '120 minutes'], a: 1 },
  { q: 'What does a referee show for a sending-off?', opts: ['A yellow card', 'A green card', 'A red card', 'A white card'], a: 2 },
];
const POTM = ['Karabo Ntsane', 'Neo Sekgota', 'Lesedi Kgaje', 'Tshepo Ramotsa'];

const ROLES = [
  { id: 'editor', label: 'Content editor' }, { id: 'operator', label: 'Match operator' },
  { id: 'moderator', label: 'Community moderator' }, { id: 'campaign', label: 'Campaign manager' },
  { id: 'partner', label: 'Partner manager' }, { id: 'analyst', label: 'Analyst' },
];

/* ---------- State: this device only (concept). Production keeps it server-side. ---------- */
const S = Object.assign({
  account: null,                 // null = guest
  supId: '',                     // this phone's sample supporter number, once there is one
  consents: {},                  // `${channel}:${purpose}` -> true
  consentLog: [],
  teams: { men: true, women: false, academy: false },
  quietHours: true,
  planner: null,
  ledger: null,
  attended: [],                  // fixture ids with verified attendance (sample)
  ticketLinked: false,
  membership: 'not-linked',
  moments: [], bookings: [], inbox: [],
  prediction: null,
  vote: null,
  quizBest: null,
  rsvps: [],
  role: 'moderator',
  drafts: [],
  audit: [],
  published: [],
  simOffline: false,
  simDelay: false,
  simNoLineup: false,
}, store.load());
const save = () => store.save(S);

// Seed the append-only ledger once (sample history).
if (!S.ledger) {
  const t0 = sast(SAT - 7, 17, 40);
  S.ledger = [
    { id: rid('TX'), type: 'earn', pts: 100, label: 'Verified attendance', src: `Gate scan callback · fixture ${RESULTS.men[0].id}`, rule: RULE_VERSION, key: `att:${RESULTS.men[0].id}:SUP-SAMPLE`, at: t0 },
    { id: rid('TX'), type: 'earn', pts: 100, label: 'Verified attendance', src: `Gate scan callback · fixture ${RESULTS.men[2].id}`, rule: RULE_VERSION, key: `att:${RESULTS.men[2].id}:SUP-SAMPLE`, at: sast(SAT - 18, 21, 40) },
    { id: rid('TX'), type: 'earn', pts: 150, label: 'Membership renewal confirmed', src: 'Membership provider callback (mock)', rule: RULE_VERSION, key: 'mem:renew:2026:SUP-SAMPLE', at: sast(SAT - 30, 10, 12) },
    { id: rid('TX'), type: 'earn', pts: 40, label: 'Club quiz completed', src: 'Server-validated quiz (mock)', rule: RULE_VERSION, key: 'quiz:w47:SUP-SAMPLE', at: sast(SAT - 10, 19, 5) },
    { id: rid('TX'), type: 'redeem', pts: -50, label: 'Redeemed: matchday drink voucher (sample)', src: 'Reward catalogue (sample)', rule: RULE_VERSION, key: 'rdm:drink:001:SUP-SAMPLE', at: sast(SAT - 7, 16, 2) },
  ];
  S.attended = [RESULTS.men[0].id, RESULTS.men[2].id];
}
const balance = () => S.ledger.reduce((a, t) => a + t.pts, 0);
