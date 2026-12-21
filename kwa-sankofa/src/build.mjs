// Builds the Kwa Sankofa social showcase as one self-contained HTML file.
//
//   node build.mjs [--site-url https://example.com/kwa-sankofa/]
//
// Writes ../Kwa-Sankofa-Social-Showcase_V04.html and an upload-ready copy in
// ../site/ (index.html plus .htaccess). Run render-assets.mjs first: it makes
// site/og-image.jpg and src/apple-touch-icon.png.
//
// The page needs no JavaScript. Header choice and preview size are radio
// buttons styled with :has(), so they also work in WhatsApp's document viewer
// on iPhone, iOS Quick Look and Android HTML viewers, where scripts don't run.
// The one script only adds an in-page YouTube player when the page is served
// over http(s); opened as a file, the YouTube links open the app instead.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const arg = (name, dflt) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : dflt;
};
let siteUrl = arg('--site-url', 'https://paulmnisi.com/kwa-sankofa/');
if (siteUrl && !siteUrl.endsWith('/')) siteUrl += '/';

const yt = JSON.parse(readFileSync(join(here, 'youtube.json'), 'utf8'));
const LIST = yt.playlist.id;
const playlistUrl = `https://www.youtube.com/playlist?list=${LIST}`;
const watchUrl = (id, n) => `https://www.youtube.com/watch?v=${id}&list=${LIST}&index=${n}`;
const embedUrl = `https://www.youtube-nocookie.com/embed/${yt.episodes[0].id}?list=${LIST}&rel=0&autoplay=1`;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const b64 = (file) => readFileSync(join(here, file)).toString('base64');
const sha = (s) => createHash('sha256').update(s, 'utf8').digest('base64');

// ---- Images: each embedded once, as a CSS custom property ----------------
const images = {
  'h0': 'images/banner.webp',
  'h1': 'images/h1_heritage_portrait.webp',
  'h2': 'images/h2_culture_people_ideas.webp',
  'h3': 'images/h3_stories_bring_us_back.webp',
  'h4': 'images/h4_sankofa_symbol.webp',
  'h5': 'images/h5_living_heritage.webp',
  'avatar': 'images/avatar.webp',
  'portrait': 'images/portrait.webp',
  'guitar': 'images/guitar.webp',
  'culture': 'images/culture.webp',
};
const imageVars = Object.entries(images)
  .map(([k, f]) => `--img-${k}:url("data:image/webp;base64,${b64(f)}");`)
  .join('\n  ');
const logoUri = `data:image/webp;base64,${b64('images/logo.webp')}`;
const iconPath = join(here, 'apple-touch-icon.png');
const touchIcon = existsSync(iconPath) ? `data:image/png;base64,${b64('apple-touch-icon.png')}` : null;

// ---- Header directions (names and descriptions from V03) -----------------
const directions = [
  ['Current direction', 'The approved Paul Mnisi campaign artwork.'],
  ['Heritage portrait', 'A golden portrait and halo bring warmth and cultural presence.'],
  ['Culture, people, ideas', 'Paul Mnisi and a concise editorial theme share the stage.'],
  ['Stories that bring us back', 'A bold Sankofa symbol anchors the central message.'],
  ['Sankofa symbol', 'A quieter, identity-led composition puts the bird first.'],
  ['Living heritage', 'A portrait-led direction celebrates memory and legacy.'],
];
const num = (i) => String(i + 1).padStart(2, '0');

// CSS that follows the chosen radio button: banner image and its name.
const selectionCss = directions
  .slice(1)
  .map((_, j) => {
    const i = j + 1;
    return `:root:has(#hd-${i}:checked){--banner:var(--img-h${i})}\n` +
      `:root:has(#hd-${i}:checked) .seln>span{display:none}\n` +
      `:root:has(#hd-${i}:checked) .seln>.s${i}{display:inline}`;
  })
  .join('\n');

const css = readFileSync(join(here, 'styles.css'), 'utf8')
  .replace('/*@IMAGES@*/', imageVars)
  .replace('/*@SELECTION@*/', selectionCss)
  .trim();

// ---- Small inline icons (no icon fonts or emoji, so every phone draws them)
const svg = (vb, body, cls = '') =>
  `<svg${cls ? ` class="${cls}"` : ''} viewBox="${vb}" aria-hidden="true" focusable="false">${body}</svg>`;
const icon = {
  search: svg('0 0 24 24', '<circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'),
  menu: svg('0 0 24 24', '<path d="M4 6.5h16M4 12h16M4 17.5h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'),
  more: svg('0 0 24 24', '<circle cx="5" cy="12" r="2.2" fill="currentColor"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><circle cx="19" cy="12" r="2.2" fill="currentColor"/>'),
  play: svg('0 0 24 24', '<path d="M7 4.5v15L19.5 12z" fill="currentColor"/>'),
  ext: svg('0 0 12 12', '<path d="M3.5 2.5h6v6M9.5 2.5l-7 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>', 'ext'),
  yt: svg('0 0 28 20', '<rect width="28" height="20" rx="5" fill="#ff0033"/><path d="M11.2 5.6v8.8L18.6 10z" fill="#fff"/>'),
  li: svg('0 0 24 24', '<rect width="24" height="24" rx="4" fill="#0a66c2"/><path d="M6.2 9.6h2.6V18H6.2zM7.5 5.6a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM10.4 9.6h2.5v1.2c.4-.7 1.3-1.4 2.6-1.4 2.7 0 3.2 1.8 3.2 4.1V18h-2.6v-4c0-1 0-2.2-1.3-2.2s-1.6 1-1.6 2.1V18h-2.8z" fill="#fff"/>'),
};
const ext = `${icon.ext}<span class="sr-only"> (opens YouTube)</span>`;

// ---- Mock social profiles -------------------------------------------------
// Every control in the previews works without JavaScript, so it also works in
// WhatsApp's viewer: Subscribe, Follow and Like are checkboxes, Message shows a
// note, tabs are radio buttons that switch panels with sibling selectors (no
// :has() needed), and every tile, Comment and Share is a real link.
const NAME = 'Kwa Sankofa · Paul Mnisi';
const HANDLE = '@kwasankofa';
const BIO = 'Conversations / Culture / Creativity';
const samples = [
  'Explore the Kwa Sankofa playlist', 'Music and cultural storytelling', 'A moment of reflection',
  'From the listening room', 'Culture in conversation', 'Behind the sound',
  'Discover the archive', 'A closer look', 'Stories worth sharing',
];
const PL = esc(playlistUrl);
const OPEN = '<span class="sr-only">Open the House of Sankofa playlist on YouTube</span>';
const shareUrl = esc(`https://wa.me/?text=${encodeURIComponent(`${yt.playlist.title} on YouTube: ${playlistUrl}`)}`);
const toggle = (cls, off, on) =>
  `<label class="tog ${cls}"><input type="checkbox"><span class="off">${off}</span><span class="on">${on}</span></label>`;
const bar = (mark, search = true) =>
  `<div class="pbar" aria-hidden="true">${mark}${search ? '<span class="psearch">Search</span>' : ''}<span class="picons">${icon.search}${icon.menu}</span></div>`;
const banner = '<span class="pbanner" role="img" aria-label="Kwa Sankofa header, showing the selected direction"></span>';
const vgrid = (order) => `<div class="vgrid">${order.map((i) => `<a class="vt" href="${PL}"><span class="th t${i % 4}"></span><b>${samples[i]}</b><span>Concept content</span></a>`).join('')}</div>`;
const sgrid = (order, vertical = false) =>
  `<div class="sgrid${vertical ? ' vert' : ''}">${order.map((i) => `<a class="sq" href="${PL}"><span class="th t${i % 4}"></span>${OPEN}</a>`).join('')}</div>`;
const post = (i, meta) => `<div class="post"><div class="post-head"><span class="pav"></span><div><b>${NAME}</b><span>${meta}</span></div></div>` +
  `<p>${samples[i]}. Explore the music, stories and conversations that connect us.</p><a class="pmedia" href="${PL}"><span class="th t${i % 4}"></span>${OPEN}</a>` +
  `<div class="pacts">${toggle('act', 'Like', 'Liked')}<a class="act" href="${PL}">Comment<span class="sr-only"> on YouTube</span></a><a class="act" href="${shareUrl}">Share<span class="sr-only"> on WhatsApp</span></a></div></div>`;
const about = `<div class="pabout"><b>About Kwa Sankofa</b><p>Concept brand presence for Paul Mnisi, exploring music and cultural storytelling.</p><a href="${PL}">${esc(yt.playlist.title)} on YouTube</a></div>`;
const playlistCard = `<a class="plist" href="${PL}"><span class="th t0"></span><span class="plist-text"><b>${esc(yt.playlist.title)}</b><span>${yt.episodes.length} videos · ${esc(yt.playlist.channel.trim())}</span><span class="plink">View full playlist</span></span></a>`;
const note = (text) => `<p class="pnote">${text}</p>`;
const pad = (html, title) => `<div class="pbody">${title ? `<b class="psec">${title}</b>` : ''}${html}</div>`;
const tabset = (id, list) =>
  `<div class="tabset">${list.map((_, i) => `<input type="radio" name="${id}-tab" id="${id}-t${i}" class="t${i}"${i === 0 ? ' checked' : ''}>`).join('')}` +
  `<div class="ptabs">${list.map(([n], i) => `<label for="${id}-t${i}" class="l${i}">${n}</label>`).join('')}</div>` +
  `<div class="panels">${list.map(([, html], i) => `<div class="panel p${i}">${html}</div>`).join('')}</div></div>`;
const message = (id) =>
  `<input type="checkbox" id="${id}-msg" class="msg-tog"><div class="btnrow">${toggle('pbtn', 'Follow', 'Following')}<label for="${id}-msg" class="pbtn alt msg">Message</label></div>` +
  `<p class="msg-note">This is a concept profile, so messages aren't connected. <a href="${PL}">Watch ${esc(yt.playlist.title)} on YouTube</a></p>`;

const channels = [
  {
    id: 'youtube', name: 'YouTube', purpose: 'Channel banner and video library',
    screen: `<div class="screen yt">${bar(`<span class="pmark">${icon.yt}YouTube</span>`)}${banner}` +
      `<div class="pprof"><span class="pav"></span><div class="pid"><b>${NAME}</b><span>${HANDLE} · Concept profile</span></div>${toggle('pbtn', 'Subscribe', 'Subscribed')}</div>` +
      `<p class="pbio">${BIO}<br><a class="plink" href="${PL}">Explore the House of Sankofa playlist</a></p>` +
      tabset('youtube', [
        ['Home', pad(vgrid([0, 1, 2, 3, 4, 5]), 'Featured content')],
        ['Videos', pad(vgrid([6, 7, 8, 1, 2, 3]), 'Latest')],
        ['Shorts', sgrid([1, 2, 3, 5, 6, 7], true)],
        ['Playlists', pad(playlistCard, 'Created playlists')],
        ['About', pad(about)],
      ]) + '</div>',
  },
  {
    id: 'linkedin', name: 'LinkedIn', purpose: 'Professional profile and editorial updates',
    screen: `<div class="screen li">${bar(`<span class="pmark">${icon.li}</span>`)}<div class="card">${banner}` +
      `<div class="pprof lift"><span class="pav"></span>${toggle('pbtn', 'Follow', 'Following')}</div>` +
      `<div class="pprof"><div class="pid"><b>${NAME}</b><span>${BIO} · Concept page</span></div></div>` +
      `<p class="pbio"><a class="plink" href="${PL}">Music and cultural storytelling</a></p></div>` +
      tabset('linkedin', [
        ['Home', post(1, 'Concept post')],
        ['About', `<div class="card">${pad(about)}</div>`],
        ['Posts', post(5, 'Concept post') + post(7, 'Concept post')],
        ['Media', sgrid([1, 2, 3, 0, 2, 1])],
      ]) + '</div>',
  },
  {
    id: 'instagram', name: 'Instagram', purpose: 'Visual grid and short-form storytelling',
    screen: `<div class="screen ig">${bar(`<span class="pmark">kwasankofa</span>`, false)}` +
      `<div class="pprof"><span class="pav"></span><div class="pid"><b>${NAME}</b><span>Concept profile</span></div></div>` +
      `<p class="pbio">${BIO}</p>${message('instagram')}` +
      tabset('instagram', [
        ['Posts', sgrid([0, 1, 2, 3, 4, 5, 6, 7, 8])],
        ['Reels', sgrid([1, 3, 2, 5, 7, 6], true)],
        ['Tagged', note('Photos and videos that tag Kwa Sankofa would appear here.')],
      ]) + '</div>',
  },
  {
    id: 'x', name: 'X', purpose: 'Conversation and cultural commentary',
    screen: `<div class="screen xx">${bar(`<span class="pmark">X</span>`)}${banner}` +
      `<div class="pprof lift"><span class="pav"></span><div class="pid"></div>${toggle('pbtn', 'Follow', 'Following')}</div>` +
      `<div class="pprof"><div class="pid"><b>${NAME}</b><span>${HANDLE} · Concept profile</span></div></div>` +
      `<p class="pbio">${BIO}</p>` +
      tabset('x', [
        ['Posts', post(4, `${HANDLE} · Concept`)],
        ['Replies', post(8, `${HANDLE} · Concept reply`)],
        ['Media', sgrid([3, 1, 2, 0, 1, 3])],
      ]) + '</div>',
  },
  {
    id: 'facebook', name: 'Facebook', purpose: 'Community page and content feed',
    screen: `<div class="screen fb">${bar(`<span class="pmark">facebook</span>`)}<div class="card">${banner}` +
      `<div class="pprof lift"><span class="pav"></span><div class="pid"></div>${toggle('pbtn', 'Follow', 'Following')}</div>` +
      `<div class="pprof"><div class="pid"><b>${NAME}</b><span>Concept page · Music and culture</span></div></div>` +
      `<p class="pbio">${BIO}</p></div>` +
      tabset('facebook', [
        ['Posts', post(2, 'Concept post')],
        ['About', `<div class="card">${pad(about)}</div>`],
        ['Photos', sgrid([1, 3, 2, 0, 3, 1])],
        ['Videos', `<div class="card">${pad(vgrid([0, 4, 5, 6]))}</div>`],
      ]) + '</div>',
  },
  {
    id: 'tiktok', name: 'TikTok', purpose: 'Vertical video and discovery',
    screen: `<div class="screen tt">${bar(`<span class="pmark">TikTok</span>`, false)}` +
      `<div class="center"><span class="pav"></span><b>${HANDLE}</b><span>${NAME} · Concept profile</span></div>` +
      `${message('tiktok')}<p class="pbio">${BIO}</p>` +
      tabset('tiktok', [
        ['Videos', sgrid([1, 2, 3, 0, 1, 3], true)],
        ['Reposts', sgrid([3, 0, 2, 1, 3, 2], true)],
        ['Liked', note("This account's liked videos are private.")],
      ]) + '</div>',
  },
];

const channelHtml = channels.map((c, i) => `
<article class="channel" id="${c.id}" aria-labelledby="${c.id}-title">
<div class="channel-head"><p class="eyebrow">${num(i)} / 06</p><h3 id="${c.id}-title">${c.name}</h3><p>${c.purpose}</p></div>
<div class="device" role="group" aria-label="${c.name} concept profile, interactive preview">${c.screen}</div>
</article>`).join('');

const directionHtml = directions.map(([name, desc], i) => `
<label class="dir"><input type="radio" name="header" id="hd-${i}" value="${i}"${i === 0 ? ' checked' : ''}><span class="dir-img d${i}" aria-hidden="true"></span><span class="dir-text"><span class="dir-name"><span class="dir-num">${num(i)}</span>${esc(name)}</span><span class="dir-desc">${esc(desc)}</span><span class="dir-state" aria-hidden="true">Selected</span></span></label>`).join('');

const selName = `<span class="seln">${directions.map(([n], i) => `<span class="s${i}">${esc(n)}</span>`).join('')}</span>`;

// ---- Episodes -----------------------------------------------------------------
const isoDuration = (d) => {
  const p = d.split(':').map(Number);
  const [h, m, s] = p.length === 3 ? p : [0, ...p];
  return `PT${h ? `${h}H` : ''}${m}M${s}S`;
};
const episodes = yt.episodes.map((e) => {
  const parts = e.title.split('|').map((s) => s.trim()).filter(Boolean);
  return { ...e, guest: parts[0], topics: parts.slice(1).join(' · ') };
});
const episodeHtml = episodes.map((e, i) => `
<li><a href="${esc(watchUrl(e.id, i + 1))}"><span class="ep-num">${num(i)}</span><span class="ep-body"><span class="ep-top"><span class="ep-guest">${esc(e.guest)}</span><span class="ep-time"><span class="sr-only">Running time </span><time datetime="${isoDuration(e.duration)}">${e.duration}</time>${ext}</span></span><span class="ep-topics">${esc(e.topics)}</span></span></a></li>`).join('');

const checkedDate = new Date(`${yt.checked}T12:00:00Z`).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// ---- Script (optional extras; the page works without it) ---------------------
// Only when the page is the top-level window (a browser tab, not Claude's
// viewer or another frame): links to other sites open in a new tab, and over
// http(s) a "Play here" button can load the YouTube player in the page.
// Without the script, links are plain links, which WhatsApp's viewer, Quick
// Look and Claude's viewer all open outside the page.
const script = `(function(){if(window.top!==window.self)return;` +
  `document.querySelectorAll('a[href^="https:"]').forEach(function(a){a.target='_blank';a.rel='noopener';});` +
  `var p=document.getElementById('player');if(!p||!/^https?:$/.test(location.protocol)||!p.replaceChildren)return;` +
  `var row=document.createElement('div');row.className='player-actions';var b=document.createElement('button');b.type='button';b.className='btn btn-gold';b.textContent='Play here on this page';` +
  `b.addEventListener('click',function(){var w=document.createElement('div');w.className='video-wrap';var f=document.createElement('iframe');` +
  `f.src=${JSON.stringify(embedUrl)};f.title='House of Sankofa playlist, YouTube player';` +
  `f.setAttribute('allow','accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');f.setAttribute('allowfullscreen','');f.setAttribute('referrerpolicy','strict-origin-when-cross-origin');` +
  `w.appendChild(f);p.replaceChildren(w);row.remove();f.focus();});row.appendChild(b);p.after(row);})();`;

// ---- Metadata -------------------------------------------------------------------
const TITLE = 'Kwa Sankofa · Paul Mnisi | Social identity showcase';
const DESC = 'A heritage-led identity for Paul Mnisi: concept profiles on six social channels, six header directions and the House of Sankofa playlist on YouTube.';
const SEARCH = 'A concept social identity showcase for Kwa Sankofa and Paul Mnisi in charcoal, ivory and heritage gold. Mock profiles on YouTube, LinkedIn, Instagram, X, Facebook and TikTok update when you pick one of six header artworks, and their Follow buttons, tabs and tiles work. Ends with a linked list of the House of Sankofa podcast episodes on YouTube. Like a brand guidelines microsite or social media mock-up board.';
const OG_ALT = 'Kwa Sankofa campaign header for Paul Mnisi in charcoal and heritage gold, with the words Social identity showcase';
const ogImage = siteUrl ? `${siteUrl}og-image.jpg` : null;
const ld = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  name: TITLE,
  description: DESC,
  inLanguage: 'en-ZA',
  ...(siteUrl ? { url: siteUrl, image: ogImage } : {}),
  datePublished: '2026-12-21',
  isAccessibleForFree: true,
  about: { '@type': 'Person', name: 'Paul Mnisi' },
  mainEntity: { '@type': 'CreativeWork', name: 'Kwa Sankofa social identity showcase', creativeWorkStatus: 'Concept', genre: 'Brand identity' },
  relatedLink: [playlistUrl],
  hasPart: {
    '@type': 'ItemList',
    name: `${yt.playlist.title} (YouTube playlist by ${yt.playlist.channel.trim()})`,
    url: playlistUrl,
    numberOfItems: episodes.length,
    itemListElement: episodes.map((e, i) => ({ '@type': 'ListItem', position: i + 1, name: e.guest, url: watchUrl(e.id, i + 1) })),
  },
};
const favicon = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='12' fill='%23171717'/%3E%3Ctext x='32' y='43' text-anchor='middle' font-family='Arial' font-size='29' font-weight='700' fill='%23b99652'%3EKS%3C/text%3E%3C/svg%3E";

const head = [
  '<meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
  `<title>${esc(TITLE)}</title>`,
  `<meta name="claude:search" content="${esc(SEARCH)}">`,
  `<meta name="description" content="${esc(DESC)}">`,
  '<meta name="color-scheme" content="only light">',
  '<meta name="theme-color" content="#171717">',
  '<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">',
  '<meta name="application-name" content="Kwa Sankofa">',
  '<meta name="apple-mobile-web-app-title" content="Kwa Sankofa">',
  '<meta name="robots" content="noindex">',
  siteUrl && `<link rel="canonical" href="${esc(siteUrl)}">`,
  '<meta property="og:type" content="website">',
  '<meta property="og:site_name" content="Kwa Sankofa">',
  '<meta property="og:locale" content="en_ZA">',
  `<meta property="og:title" content="${esc(TITLE)}">`,
  `<meta property="og:description" content="${esc(DESC)}">`,
  siteUrl && `<meta property="og:url" content="${esc(siteUrl)}">`,
  ogImage && `<meta property="og:image" content="${esc(ogImage)}">`,
  ogImage && `<meta property="og:image:secure_url" content="${esc(ogImage)}">`,
  ogImage && '<meta property="og:image:type" content="image/jpeg">',
  ogImage && '<meta property="og:image:width" content="1200">',
  ogImage && '<meta property="og:image:height" content="630">',
  ogImage && `<meta property="og:image:alt" content="${esc(OG_ALT)}">`,
  `<meta name="twitter:card" content="${ogImage ? 'summary_large_image' : 'summary'}">`,
  `<meta name="twitter:title" content="${esc(TITLE)}">`,
  `<meta name="twitter:description" content="${esc(DESC)}">`,
  ogImage && `<meta name="twitter:image" content="${esc(ogImage)}">`,
  ogImage && `<meta name="twitter:image:alt" content="${esc(OG_ALT)}">`,
  `<link rel="icon" type="image/svg+xml" href="${favicon}">`,
  touchIcon && `<link rel="apple-touch-icon" sizes="180x180" href="${touchIcon}">`,
  `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`,
  `<style>${css}</style>`,
].filter(Boolean).join('\n');

const body = `<a class="skip" href="#main">Skip to content</a>
<header class="site-head"><div class="wrap"><img src="${logoUri}" width="550" height="250" alt="Kwa Sankofa · Paul Mnisi"><p>BRAND SYSTEM / DIGITAL APPLICATIONS</p></div></header>
<main id="main">
<section class="hero" aria-labelledby="page-title"><div class="wrap hero-grid">
<div>
<p class="eyebrow">Visual identity / Social experience</p>
<h1 id="page-title">Kwa Sankofa, across six social channels</h1>
<p class="lede">A heritage-led identity for Paul Mnisi in charcoal, ivory and heritage gold, shown as concept profiles on YouTube, LinkedIn, Instagram, X, Facebook and TikTok.</p>
<p class="concept-tag">Concept only · not connected to any social account</p>
<div class="cta-row"><a class="btn btn-dark" href="#directions">Choose a header</a><a class="btn btn-line" href="${esc(playlistUrl)}">Watch on YouTube${ext}</a></div>
</div>
<figure class="hero-art"><span class="art-banner" role="img" aria-label="The selected Kwa Sankofa header artwork"></span><figcaption>Selected header: ${selName}</figcaption></figure>
</div></section>
<nav class="jump" aria-label="On this page"><div class="wrap"><ul>
<li><a href="#directions">Header directions</a></li>${channels.map((c) => `<li><a href="#${c.id}">${c.name}</a></li>`).join('')}<li><a href="#watch">Watch &amp; listen</a></li><li><a href="#notes">Notes</a></li>
</ul></div></nav>

<section class="section" id="directions" aria-labelledby="directions-title"><div class="wrap">
<p class="eyebrow">Brand expression / Options</p>
<h2 id="directions-title">One identity. Six ways to tell the story.</h2>
<p class="section-lede"><span class="if-has">Choose a header direction. The header at the top of this page and the YouTube, LinkedIn, X and Facebook previews all switch to it. Instagram and TikTok profiles have no header image.</span><span class="if-no-has">Six header directions for the Kwa Sankofa channels. The previews below show the current direction.</span></p>
<fieldset class="dirs"><legend class="sr-only">Header direction</legend><div class="dir-list">${directionHtml}
</div></fieldset>
<p class="swipe-hint" aria-hidden="true">Swipe sideways for all six directions →</p>
</div></section>

<section class="section section-alt" id="channels" aria-labelledby="channels-title"><div class="wrap">
<p class="eyebrow">Channels / 06</p>
<h2 id="channels-title">Six platform-native concept views</h2>
<p class="section-lede">The approved campaign artwork and portrait, in each platform's own layout. Captions and editorial images are illustrative.</p>
<div class="preview-bar"><span class="pb-now"><span>Header: ${selName}</span><a href="#directions">Change header</a></span>
<fieldset class="view-toggle"><legend class="sr-only">Preview size</legend><span class="opts"><label><input type="radio" name="view" id="view-phone" checked>Phone view</label><label><input type="radio" name="view" id="view-wide">Wide view</label></span></fieldset></div>
<div class="devices">${channelHtml}
</div>
</div></section>

<section class="section watch" id="watch" aria-labelledby="watch-title"><div class="wrap">
<p class="eyebrow">Listen / Watch</p>
<h2 id="watch-title">${esc(yt.playlist.title)} on YouTube</h2>
<p class="section-lede">The supplied playlist: ${episodes.length} long-form conversations, published by ${esc(yt.playlist.channel.trim())}. Videos play on YouTube and need an internet connection.</p>
<div class="player" id="player"><a class="poster" href="${esc(playlistUrl)}"><span class="poster-art" aria-hidden="true"></span><span class="poster-row"><span class="play" aria-hidden="true">${icon.play}</span><span class="poster-text"><b>Play the playlist on YouTube${ext}</b><span>${episodes.length} episodes · ${esc(yt.playlist.channel.trim())}</span></span></span></a></div>
<h3 class="sr-only">Episodes</h3>
<ol class="episodes">${episodeHtml}
</ol>
<div class="watch-links"><a class="btn btn-gold" href="${esc(playlistUrl)}">Open the full playlist${ext}</a><a class="btn btn-line" href="${esc(yt.playlist.channelUrl)}">${esc(yt.playlist.channel.trim())} channel${ext}</a></div>
<p class="checked">Episode titles and running times as listed on YouTube on ${checkedDate}.</p>
</div></section>

<section class="section" id="notes" aria-labelledby="notes-title"><div class="wrap">
<p class="eyebrow">Notes</p>
<h2 id="notes-title">About this showcase</h2>
<div class="notes">
<article class="note"><p class="eyebrow">01 / Application</p><h3>Owned assets, native controls</h3><p>Charcoal, ivory and heritage gold are applied to owned brand assets, while each platform's own controls keep their native look.</p></article>
<article class="note"><p class="eyebrow">02 / Content source</p><h3>${esc(yt.playlist.title)} playlist</h3><p>Episode titles, running times and links come from the public ${esc(yt.playlist.title)} playlist on YouTube. The approved header and the supplied portrait are used throughout. Captions and editorial images in the profile previews are illustrative.</p></article>
<article class="note"><p class="eyebrow">03 / Opening this file</p><h3>Works on any phone or computer</h3><ul><li><b>WhatsApp:</b> send it as a document. It opens in WhatsApp's viewer with every image, and no internet is needed except for YouTube.</li><li><b>iPhone and iPad:</b> tap to preview, or Share → Save to Files.</li><li><b>Android:</b> open it with Chrome.</li><li><b>Computer:</b> open it in any browser, or print it to PDF.</li></ul></article>
</div>
</div></section>
</main>
<footer class="site-foot"><div class="wrap"><p>Kwa Sankofa · Paul Mnisi · Social identity showcase (concept) · Version 4 · December 2026</p><a href="#main">Back to top</a></div></footer>
<script>${script}</script>`;

const html = `<!DOCTYPE html>\n<html lang="en-ZA" dir="ltr">\n<head>\n${head}\n</head>\n<body>\n${body}\n</body>\n</html>\n`;

// ---- Content-Security-Policy for the hosted folder --------------------------------
const csp = [
  "default-src 'none'",
  "img-src 'self' data:",
  `style-src 'sha256-${sha(css)}'`,
  `script-src 'sha256-${sha(script)}'`,
  'frame-src https://www.youtube-nocookie.com',
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'self'",
].join('; ');
const htaccess = `# Kwa Sankofa showcase: settings for this folder only.
# The site-wide security policy blocks inline scripts and embedded players.
# This folder replaces it with a policy that lets this page's own style and
# script (matched by hash) run and allows the YouTube player.
# Rebuild with src/build.mjs after any change to the page: the hashes change.
<IfModule mod_headers.c>
  Header unset Content-Security-Policy
  Header always set Content-Security-Policy "${csp}"
</IfModule>
AddDefaultCharset UTF-8
DirectoryIndex index.html
`;

const outFile = join(root, 'Kwa-Sankofa-Social-Showcase_V04.html');
writeFileSync(outFile, html);
mkdirSync(join(root, 'site'), { recursive: true });
writeFileSync(join(root, 'site', 'index.html'), html);
writeFileSync(join(root, 'site', '.htaccess'), htaccess);
console.log(JSON.stringify({ outFile, bytes: Buffer.byteLength(html), siteUrl, touchIcon: !!touchIcon, csp }, null, 1));
