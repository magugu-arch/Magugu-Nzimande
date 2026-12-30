/* ======================================================================
   Router, header, tab bar, parallax, offline, start-up.
   ====================================================================== */
const VIEWS = {
  home: { tab: 'home', render: vHome },
  match: { tab: 'match', title: 'Match Centre', render: vMatch },
  live: { tab: 'match', title: 'Live match', parent: 'match', render: vLive },
  matchday: { tab: 'matchday', title: 'Matchday', render: vMatchday },
  planner: { tab: 'matchday', title: 'Planner', parent: 'matchday', render: vPlanner },
  venue: { tab: 'matchday', title: 'Venue guide', parent: 'matchday', render: vVenue },
  passport: { tab: 'passport', title: 'Passport', render: vPassport },
  more: { tab: 'more', title: 'More', render: vMore },
  fanzone: { tab: 'more', title: 'Fan Zone', parent: 'more', render: vFanzone },
  moments: { tab: 'more', title: 'Fan Moments', parent: 'more', render: vMoments },
  community: { tab: 'more', title: 'Bucs Community', parent: 'more', render: vCommunity },
  media: { tab: 'more', title: 'TV and Audio', parent: 'more', render: vMedia },
  shop: { tab: 'more', title: 'Official Shop', parent: 'more', render: vShop },
  partners: { tab: 'more', title: 'Partner World', parent: 'more', render: vPartners },
  impact: { tab: 'more', title: 'Club Impact', parent: 'more', render: vImpact },
  help: { tab: 'more', title: 'Ask Pirates', parent: 'more', render: vHelp },
  profile: { tab: 'more', title: 'Profile', parent: 'more', render: vProfile },
  notifications: { tab: 'home', title: 'Notifications', parent: 'home', render: vNotifications },
  console: { tab: 'more', title: 'Club console', parent: 'more', render: vConsole },
  assets: { tab: 'more', title: 'Asset library', parent: 'more', render: vAssets },
  about: { tab: 'more', title: 'About', parent: 'more', render: vAbout },
};
const depth = (v) => (VIEWS[v].parent ? 1 : 0);

function renderAll() {
  $$('#main > :not(.view)').forEach((n) => n.remove()); // the script-free tap-through's own parts (static_app.js)
  Object.entries(VIEWS).forEach(([id, v]) => { $(`#v-${id}`).innerHTML = v.render(); });
  renderHomeDyn(); tickCountdown();
  segmented($('#mcSeg'), (val) => { mcTab = val; renderMcList(); })(mcTab, false);
  renderMcList();
  segmented($('#lvSeg'), (val) => { LV.tab = val; lvPanel(); })(LV.tab, false);
  lvRender(true);
  renderMatchdayDyn(); renderPlanner(); renderPassport();
  renderPrediction(); renderQuiz(); renderPoll(); renderMoments(); renderWatch();
  renderAccountBits(); renderConsent(); renderNotificationsPreview(); renderModQueue(); renderDrafts(); renderConsoleLogs();
  renderBookings(); renderBsQueue(); bsShow(0);
}
function renderNotificationsPreview() { // notifications render (and mark read) only when opened
  const el = $('#notifList'); if (el) el.innerHTML = '';
  const dot = $('#bellDot');
  if (dot) dot.hidden = !!S.seenNotices && S.seenNotices > Math.max(...NOTICES.map((n) => n.at), ...S.published.map((n) => n.at), ...S.inbox.map((n) => n.at), 0);
}

/* ---------- Header ---------- */
const appbar = $('#appbar');
appbar.classList.toggle('nocrest', !BRAND.crest); // no mark before the name, so "Concept" lines up further left
function setHeader(id) {
  const v = VIEWS[id];
  $('#backBtn').hidden = !v.parent;
  appbar.classList.toggle('named', id !== 'home'); appbar.classList.toggle('sub', !!v.parent);
  $('#hdrTitle').innerHTML = id === 'home'
    ? `${crest()}<span class="wordmark">Pirates One</span>`
    : `${v.parent ? mark() : crest()}<span class="h4">${esc(v.title)}</span>`;
  document.title = `${id === 'home' ? 'Pirates One' : `${v.title} · Pirates One`} (concept)`;
}
const hasHero = () => { const v = $('.view.on'); return !!(v && v.firstElementChild && v.firstElementChild.classList.contains('hero')); };
function onScroll() {
  const y = window.scrollY;
  const hero = hasHero();
  appbar.classList.toggle('over', hero && y < 40);
  appbar.classList.toggle('solid', !hero || y >= 40);
  appbar.classList.toggle('top', y < 40 && current !== 'home');
}

/* Parallax, reveals and the opening moment live in Motion (35-motion.js). */
window.addEventListener('scroll', onScroll, { passive: true });

/* ---------- Router ---------- */
const scrollMem = {};
let current = null;
const moveTab = slider($('#tabs'), $('#tabInd'), '.tab');
// A link to a section inside a screen (#view/section) or with a choice (#view?team=women) hands those
// over here, so the address stays a plain #view: the only kind of address every host of this page passes on.
let pendingSub = null;
function parseHash() {
  const raw = (location.hash || '#home').slice(1);
  const [path, query = ''] = raw.split('?');
  const [name, sub] = path.split('/');
  const view = VIEWS[name] ? name : 'home';
  const carried = pendingSub && pendingSub.view === view ? pendingSub : {};
  pendingSub = null;
  return { view, sub: carried.sub || sub, q: new URLSearchParams(carried.query || query) };
}
function route() {
  const { view, sub, q } = parseHash();
  const prev = current;
  if (prev) scrollMem[prev] = window.scrollY;
  if (prev === 'live' && view !== 'live' && LV.playing) lvPause();
  if (Sheet.isOpen) Sheet.close();
  $$('.view').forEach((el) => { el.classList.remove('on', 'enter-push', 'enter-pop', 'enter-fade'); });
  const el = $(`#v-${view}`);
  el.classList.add('on');
  if (prev && prev !== view) {
    const dir = depth(view) > depth(prev) || (VIEWS[view].parent === prev) ? 'push'
      : VIEWS[prev].parent === view ? 'pop' : 'fade';
    void el.offsetWidth; // restart the animation
    el.classList.add(`enter-${dir}`);
  }
  current = view;
  setHeader(view);
  const tab = VIEWS[view].tab;
  $$('.tab').forEach((t) => { if (t.dataset.tab === tab) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
  moveTab($(`.tab[data-tab="${tab}"]`));
  // Per-view entry work
  if (view === 'match' && q.get('team')) setTeam(q.get('team'));
  if (view === 'notifications') renderNotifications();
  if (view === 'passport') renderPassport();
  if (view === 'console') { renderModQueue(); renderBsQueue(); renderConsoleLogs(); }
  if (view === 'moments') { renderMoments(); renderBookings(); }
  bsAuto(view === 'moments');
  // Scroll: a section deep link, the remembered position for tab roots, or the top
  const target = sub && $(`#vs-${sub}`);
  if (target) requestAnimationFrame(() => target.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }));
  else window.scrollTo(0, !VIEWS[view].parent && prev && (VIEWS[prev].tab !== VIEWS[view].tab || VIEWS[prev].parent === view) ? (scrollMem[view] || 0) : 0);
  if (prev && prev !== view) $('#main').focus({ preventScroll: true });
  onScroll(); Motion.bind(el, prev !== view);
  // Sliding thumbs measure on the visible view
  requestAnimationFrame(() => $$(`#v-${view} .seg`).forEach(resyncSeg));
  if (view === 'match' || view === 'live') track('fixture_view', { view });
}
function resyncSeg(s) {
  const b = s.querySelector('button[aria-selected="true"]'), t = s.querySelector('.thumb');
  if (b && t) { t.style.width = b.offsetWidth + 'px'; t.style.transform = `translateX(${b.offsetLeft}px)`; }
}
function setTeam(team) {
  if (!FIXTURES[team]) return;
  mcTeam = team;
  $$('[data-team]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.team === team));
  renderMcList();
}
$('#backBtn').addEventListener('click', () => {
  const v = VIEWS[current];
  if (window.__navCount > 0) history.back();
  else location.hash = '#' + (v.parent || 'home');
});
window.__navCount = 0;
window.addEventListener('hashchange', () => { window.__navCount++; route(); });

/* ---------- Offline ---------- */
const savedAt = Date.now();
function updateOffline() {
  const off = !navigator.onLine || S.simOffline;
  $('#offlineBar').hidden = !off;
  $('#offlineText').textContent = off ? `You’re offline. Showing information saved at ${hm(savedAt)}. Scores, tickets and maps need a connection to be current.` : '';
}
window.addEventListener('online', updateOffline);
window.addEventListener('offline', updateOffline);

/* ---------- Delegated events ---------- */
document.addEventListener('click', (e) => {
  const sect = e.target.closest('a[href^="#"]');
  if (sect && /[/?]/.test(sect.getAttribute('href'))) {
    const [path, query = ''] = sect.getAttribute('href').slice(1).split('?');
    const [view, sub] = path.split('/');
    if (VIEWS[view]) {
      e.preventDefault(); pendingSub = { view, sub, query };
      if (location.hash === `#${view}`) route(); else location.hash = `#${view}`;
    }
  }
  const el = e.target.closest('[data-act]');
  if (el && el.tagName !== 'INPUT') {
    if (el.getAttribute('aria-disabled') === 'true') { e.preventDefault(); return; }
    const fn = ACT[el.dataset.act];
    // A link that opens another site carries on as a link; the action only notes the tap
    if (fn) { if (!(el.tagName === 'A' && el.target === '_blank')) e.preventDefault(); fn(el); }
  }
  const team = e.target.closest('[data-team]');
  if (team) { setTeam(team.dataset.team); haptic(6); }
  const mode = e.target.closest('[data-mode]');
  if (mode) { const p = plan(); const m = mode.dataset.mode; p.modes = p.modes.includes(m) ? p.modes.filter((x) => x !== m) : [...p.modes, m]; mode.setAttribute('aria-pressed', p.modes.includes(m)); }
  const arr = e.target.closest('[data-arrive]');
  if (arr) { plan().arrive = +arr.dataset.arrive; $$('[data-arrive]').forEach((b) => b.setAttribute('aria-pressed', b === arr)); }
  const fac = e.target.closest('[data-fac]');
  if (fac) {
    const on = fac.getAttribute('aria-pressed') !== 'true';
    $$('[data-fac]').forEach((b) => b.setAttribute('aria-pressed', on && b === fac));
    venueFilter(on ? fac.dataset.fac : null);
  }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.matches('[data-consent]')) {
    const key = t.dataset.consent, [ch, pu] = key.split(':');
    if (t.checked && !S.account) {
      t.checked = false;
      needAccount('Marketing messages need an account so we know where to send them and can honour your choices.');
      return;
    }
    S.consents[key] = t.checked;
    S.consentLog.unshift({ action: t.checked ? 'opt-in' : 'withdraw', channel: ch, purpose: pu, channelLabel: CHANNELS.find((c) => c.id === ch).label, purposeLabel: PURPOSES.find((p) => p.id === pu).label, version: CONSENT_VERSION, source: 'app · profile', at: Date.now() });
    save(); track(t.checked ? 'consent_opt_in' : 'consent_withdrawn', { channel: ch, purpose: pu });
    const box = t.closest('.card'); const c = box && box.querySelector('.chip');
    if (c) c.lastChild.textContent = PURPOSES.some((p) => S.consents[`${ch}:${p.id}`]) ? 'On for some' : 'All off';
    renderConsentLogOnly();
    toast(t.checked ? 'Saved. You can turn it off any time.' : 'Turned off. It takes effect immediately.');
  } else if (t.matches('[data-team-follow]')) {
    S.teams[t.dataset.teamFollow] = t.checked; save(); toast(t.checked ? 'Following.' : 'Unfollowed.');
  } else if (t.dataset.act === 'quiet') { S.quietHours = t.checked; save(); }
  else if (t.dataset.act === 'simDelay') {
    S.simDelay = t.checked; save();
    if (!t.checked) { LV.shown = LV.i; LV.at = LV.i >= 0 ? Date.now() : 0; }
    lvRender(true);
  } else if (t.dataset.act === 'simNoLineup') { S.simNoLineup = t.checked; save(); lvPanel(); }
  else if (t.dataset.act === 'simOffline') { S.simOffline = t.checked; save(); updateOffline(); }
  else if (t.id === 'roleSel') { S.role = t.value; save(); renderModQueue(); renderBsQueue(); renderConsoleLogs(); toast(`Acting as ${t.options[t.selectedIndex].text} (demo).`); }
  else if (t.id === 'venueSel') { $('#venueNote').textContent = VENUES[t.value].note; toast(`Showing ${VENUES[t.value].name}.`); }
  else if (t.id === 'plFixture') plan().fixture = t.value;
  else if (t.matches('[data-check]')) { const p = plan(); const i = +t.dataset.check; p.checks = t.checked ? [...new Set([...p.checks, i])] : p.checks.filter((x) => x !== i); }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'plTravel') plan().travel = e.target.value.replace(/[^\d]/g, '').slice(0, 6);
  if (e.target.id === 'plFood') plan().food = e.target.value.replace(/[^\d]/g, '').slice(0, 6);
});
document.addEventListener('submit', (e) => {
  if (e.target.id === 'planForm') {
    e.preventDefault(); plan().saved = Date.now(); save(); renderPlanner(); haptic(14); track('plan_saved');
    toast('Plan saved on this device. Only you can see it.');
  } else if (e.target.id === 'askForm') { e.preventDefault(); answer($('#askQ').value); }
});
function renderConsentLogOnly() {
  const log = $('#consentLog');
  if (log) log.innerHTML = S.consentLog.slice(0, 20).map((r) => `<div class="lrow"><span class="h4">${r.action === 'opt-in' ? 'Opted in' : 'Withdrawn'} · ${esc(r.channelLabel)}: ${esc(r.purposeLabel)}</span><span class="amt" style="font-size:16px">${r.action === 'opt-in' ? 'ON' : 'OFF'}</span><span class="lmeta">${iso(r.at)} · wording ${esc(r.version)} · source ${esc(r.source)} · ${r.action === 'withdraw' ? 'suppressed immediately' : 'policy v-sample'}</span></div>`).join('');
}
window.addEventListener('resize', () => { moveTab($('.tab[aria-current="page"]')); $$('.view.on .seg').forEach(resyncSeg); });

/* ---------- Start ---------- */
// The build records the app to make the script-free tap-through (src/static_crawl.js). It asks for the app's state here.
if (window.P1_RECORD) window.P1_RECORD({ S, QZ, LV, BSR, EVENTS, TICKS, ROLES, plan, renderPrediction, renderNotifications, renderPassport, renderMoments, renderBookings, renderBsQueue, renderModQueue, renderDrafts, renderConsoleLogs, match: () => [mcTeam, mcTab] });
Motion.splash();
renderAll();
route();
// Hosted as a Claude artifact, a new version reloads the page for everyone who has it open:
// hand the state over, and take it back, so nothing a visitor did is lost.
const HOT = window.claude && window.claude.hot;
if (HOT && HOT.snapshot) HOT.snapshot(() => ({ state: S }));
if (HOT && HOT.ready) HOT.ready((d) => { if (d && d.state) { Object.assign(S, d.state); save(); renderAll(); route(); renderAccountBits(); } });
updateOffline();
setInterval(tickCountdown, 1000);
track('app_open');
// Hosted build only (it links a manifest): keep the app available offline.
if ('serviceWorker' in navigator && /^https?:/.test(location.protocol) && document.querySelector('link[rel="manifest"]')) navigator.serviceWorker.register('sw.js').catch(() => {});
document.documentElement.classList.add('ready');
