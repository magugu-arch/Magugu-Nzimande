(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const root = document.documentElement;
  /* What happened before this script arrived, kept by the short script in the head of the page. */
  const boot = window.__pm || {};
  /* So little arrived for so long that the head of the page gave up and showed the plain page, which needs no
     script. It stays that way for this visit: changing the page under someone a second time helps nobody. */
  if (boot.plain) return;
  boot.begun = true;
  /* The page controls that stand in for this script where none runs (see views.py). */
  $$('.v, .tap, .view-end').forEach((el) => el.remove());

  /* build.py writes the image sizes and alt text, and the icon set, over these two empty
     objects. They are written this way so the file is valid JavaScript before it is built. */
  const IMG = /*{{IMG_META}}*/ {};
  const ICON = /*{{ICON_JSON}}*/ {};

  /* Images travel inside this file, each already in the <img> that shows it, so they
     appear even where no script runs (a phone's file preview). Anything the script draws
     later (the gallery, the lightbox, story cards) borrows the same data by name. */
  const SRC = {};
  (function loadImages() {
    const dataEl = document.getElementById('img-data');
    const raw = dataEl ? JSON.parse(dataEl.textContent) : {};
    if (dataEl) dataEl.remove();
    $$('img[data-k][src]').forEach((img) => { if (!SRC[img.dataset.k]) SRC[img.dataset.k] = img.getAttribute('src'); });
    const hero = document.getElementById('hero-img');
    if (hero) SRC['paul-mnisi-home-hero'] = hero.getAttribute('src');
    for (const k in raw) if (!SRC[k]) SRC[k] = raw[k];
  })();

  const mqMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let RM = mqMotion.matches;
  if (mqMotion.addEventListener) mqMotion.addEventListener('change', (e) => { RM = e.matches; });

  /* ---------------------------------------------------------------------------
     Springs, set by damping ratio (overshoot) and response (seconds to settle).
     Each starts from the value on screen and keeps its velocity when
     re-targeted, so any motion can be caught and redirected mid-flight.
  --------------------------------------------------------------------------- */
  const running = new Set();
  let rafId = 0;
  let lastT = 0;
  function tick(t) {
    const dt = lastT ? Math.min(0.064, (t - lastT) / 1000) : 1 / 60;
    lastT = t;
    for (const s of Array.from(running)) s.advance(dt);
    if (running.size) rafId = requestAnimationFrame(tick);
    else { rafId = 0; lastT = 0; }
  }
  class Spring {
    constructor(value, opts = {}) {
      this.value = value;
      this.target = value;
      this.velocity = 0;
      this.precision = opts.precision ?? 0.5;
      this.onUpdate = opts.onUpdate || null;
      this.onRest = null;
      this.configure(opts.damping ?? 1, opts.response ?? 0.4);
    }
    configure(damping, response) {
      this.damping = damping;
      this.response = response;
      this.k = Math.pow((2 * Math.PI) / response, 2);
      this.c = (4 * Math.PI * damping) / response;
    }
    get active() { return running.has(this); }
    to(target, o = {}) {
      if (o.damping !== undefined || o.response !== undefined) this.configure(o.damping ?? this.damping, o.response ?? this.response);
      if (o.velocity !== undefined) this.velocity = o.velocity;
      this.target = target;
      this.onRest = o.onRest || null;
      running.add(this);
      if (!rafId) rafId = requestAnimationFrame(tick);
      return this;
    }
    set(v) {
      running.delete(this);
      this.value = this.target = v;
      this.velocity = 0;
      this.onRest = null;
      if (this.onUpdate) this.onUpdate(v);
      return this;
    }
    stop() {
      running.delete(this);
      this.onRest = null;
      this.velocity = 0;
      return this.value;
    }
    advance(dt) {
      const n = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / n;
      for (let i = 0; i < n; i++) {
        const a = -this.k * (this.value - this.target) - this.c * this.velocity;
        this.velocity += a * h;
        this.value += this.velocity * h;
      }
      if (Math.abs(this.value - this.target) < this.precision && Math.abs(this.velocity) < this.precision * 10) {
        this.value = this.target;
        this.velocity = 0;
        running.delete(this);
        if (this.onUpdate) this.onUpdate(this.value);
        const r = this.onRest;
        this.onRest = null;
        if (r) r();
        return;
      }
      if (this.onUpdate) this.onUpdate(this.value);
    }
  }

  // Velocity from the last ~100ms of pointer samples.
  class Tracker {
    constructor() { this.s = []; }
    reset() { this.s = []; }
    add(x, y, t) {
      this.s.push({ x, y, t });
      while (this.s.length > 2 && t - this.s[0].t > 100) this.s.shift();
    }
    velocity() {
      const s = this.s;
      if (s.length < 2) return { x: 0, y: 0 };
      const a = s[0], b = s[s.length - 1];
      const dt = (b.t - a.t) / 1000;
      if (dt <= 0) return { x: 0, y: 0 };
      return { x: (b.x - a.x) / dt, y: (b.y - a.y) / dt };
    }
  }
  // Where a flick would come to rest, using scroll-view deceleration.
  const project = (v, d = 0.998) => ((v / 1000) * d) / (1 - d);
  // Progressive resistance past a boundary.
  const rubberband = (o, dim, c = 0.55) => (o * dim * c) / (dim + c * Math.abs(o));

  /* ---------------------------------------------------------------------------
     Content. Local fixtures shaped like the CMS records they will become.
  --------------------------------------------------------------------------- */
  const SERIES = {
    'culture-files': { name: 'The Culture Files', principle: 'Understand', blurb: 'Long-form conversations that reveal the people, decisions and ideas behind culture. One guest a month, 25 to 40 minutes.' },
    origins: { name: 'The Origins', principle: 'Remember', blurb: 'Researched cultural-history stories and archive-led features, with sources and permissions noted on every page.' },
    'next-voice': { name: 'The Next Voice', principle: 'Advance', blurb: 'Emerging South African creatives, presented as collaborators, with proper credits and links to their work.' },
  };
  const CHAPTERS = {
    'culture-files': [['Cold open', 'One moment from the conversation, before any introductions.'], ['The conversation', 'The guest’s story, told in order.'], ['The Origins', 'The story behind one moment that shaped their work.'], ['The Untold Story', 'The decision or detail that rarely makes the headline.'], ['The Next Voice', 'An emerging creative worth following.']],
    origins: [['The moment', 'What happened, and why it still matters.'], ['The people', 'Who made it happen, in their own words where possible.'], ['The sources', 'Archive material, with permissions and credits.'], ['What came next', 'How it shaped the culture that followed.']],
    'next-voice': [['Introduction', 'Who they are and what they make.'], ['The work', 'A close look at one piece.'], ['The process', 'How it was made, and who helped.'], ['What’s next', 'Where to find them and what they’re working on.']],
  };
  const STORIES = [
    { slug: 'culture-files-pilot-01', series: 'culture-files', short: 'Pilot 01', title: 'Pilot 01: Where the story really starts', excerpt: 'A long-form conversation with a guest whose work shaped a moment in South African culture, told from the first decision onwards.', img: 'culture-files-on-the-sofa', pos: '40% 40%', format: 'Video and audio', tags: ['Conversation', 'Pilot'] },
    { slug: 'origins-sound-to-scene', series: 'origins', short: 'Sound to scene', title: 'How a sound becomes a scene', excerpt: 'A researched look at the people, places and broadcasts that turn a new sound into a movement.', img: 'origins-record-shop', pos: '58% 30%', format: 'Feature', tags: ['Music history', 'Archive'] },
    { slug: 'next-voice-first-release', series: 'next-voice', short: 'First release', title: 'The work before the first release', excerpt: 'An emerging creative talks through the choices behind a first major release, and who helped along the way.', img: 'next-voice-first-release', pos: '83% 30%', format: 'Profile and video', tags: ['Emerging talent', 'Music'] },
    { slug: 'culture-files-pilot-02', series: 'culture-files', short: 'Pilot 02', title: 'Pilot 02: The decision nobody saw', excerpt: 'The Untold Story segment in focus: the private decision behind a public moment.', img: 'culture-files-listening-closeup', pos: '50% 10%', format: 'Video and audio', tags: ['Conversation', 'Pilot'] },
    { slug: 'origins-before-the-playlist', series: 'origins', short: 'Before the playlist', title: 'Before the playlist', excerpt: 'How presenters once chose, broke and championed records on air, and what that meant for the artists.', img: 'paul-mnisi-radio-heritage', pos: '40% 30%', format: 'Feature', tags: ['Radio', 'Archive'] },
    { slug: 'next-voice-behind-the-camera', series: 'next-voice', short: 'Behind the camera', title: 'Behind the camera', excerpt: 'A young director on building a crew, a visual style and a first screen credit.', img: 'paul-mnisi-behind-the-scenes', pos: '35% 30%', format: 'Profile', tags: ['Film', 'Emerging talent'] },
  ];
  const STORY = Object.fromEntries(STORIES.map((s) => [s.slug, s]));
  const MADE = 'Picture made with AI';
  const GALLERY = [
    // Every photograph on the site, once each. The order is the layout: each run of frames closes
    // into full rows of the four-column grid (two wides; a wide and two portraits; two wides and two
    // portraits beside the tall promo; a pano; the tall still life beside two wides). Check every
    // filter after reordering. pos keeps Paul's hat in the frame where the tile crops the picture.
    { img: 'paul-mnisi-culture-connector', cat: 'portraits', title: 'The Culture Connector', credit: MADE, pos: '70% 35%' },
    { img: 'culture-files-interview-master', cat: 'conversations', title: 'The Culture Files set', credit: MADE, pos: '60% 20%' },
    { img: 'paul-mnisi-on-air', cat: 'broadcast', title: 'On air', credit: MADE, pos: '45% 40%' },
    { img: 'paul-mnisi-about-lead', cat: 'portraits', title: 'Blue frames', credit: MADE, pos: '50% 20%' },
    { img: 'paul-mnisi-booking-portrait', cat: 'live', title: 'On the mic', credit: MADE, pos: '50% 15%' },
    { img: 'paul-mnisi-on-stage', cat: 'live', title: 'Festival stage', credit: MADE, pos: '45% 10%' },
    { img: 'the-next-voice-feature', cat: 'conversations', title: 'A Next Voice session', credit: MADE, pos: '52% 25%' },
    { img: 'culture-files-vertical-promo', cat: 'conversations', title: 'Episode promo frame', credit: MADE, pos: '50% 25%' },
    { img: 'paul-mnisi-live-moderation', cat: 'live', title: 'Live conversation', credit: MADE, pos: '35% 25%' },
    { img: 'culture-files-listening-closeup', cat: 'conversations', title: 'Listening', credit: MADE, pos: '50% 25%' },
    { img: 'origins-record-shop', cat: 'broadcast', title: 'In the crates', credit: MADE, pos: '60% 20%' },
    { img: 'paul-mnisi-about-portrait', cat: 'portraits', title: 'Red beanie', credit: MADE, pos: '50% 15%' },
    { img: 'paul-mnisi-home-hero', cat: 'portraits', title: 'Studio portrait', credit: MADE, pos: '65% 25%' },
    { img: 'paul-mnisi-behind-the-scenes', cat: 'live', title: 'On set', credit: MADE, pos: '35% 15%' },
    { img: 'studio-microphone', cat: 'studio', title: 'Before the red light', credit: MADE, pos: '72% 50%' },
    { img: 'paul-mnisi-live-set', cat: 'live', title: 'Garden set', credit: MADE, pos: '50% 15%' },
    { img: 'paul-mnisi-press-portrait', cat: 'portraits', title: 'Press portrait', credit: MADE, pos: '50% 25%' },
    { img: 'paul-mnisi-green-door', cat: 'portraits', title: 'The green door', credit: MADE, pos: '45% 10%' },
    { img: 'culture-files-on-the-sofa', cat: 'conversations', title: 'Between takes', credit: MADE, pos: '40% 30%' },
    { img: 'paul-mnisi-radio-heritage', cat: 'broadcast', title: 'At the radio desk', credit: MADE, pos: '40% 30%' },
    { img: 'paul-mnisi-partnership-workshop', cat: 'live', title: 'Creative workshop', credit: MADE, pos: '80% 20%' },
    { img: 'paul-mnisi-studio-visit', cat: 'portraits', title: 'Studio visit', credit: MADE, pos: '35% 5%' },
    { img: 'listening-still-life', cat: 'studio', title: 'Field kit', credit: MADE, shape: 'tall' },
    { img: 'paul-mnisi-contact-background', cat: 'portraits', title: 'Low light', credit: MADE, pos: '100% 25%' },
    { img: 'tonearm-closeup', cat: 'studio', title: 'Needle to the record', credit: MADE },
    { img: 'paul-mnisi-partner-table', cat: 'live', title: 'Working session', credit: MADE, pos: '40% 12%' },
    { img: 'paul-mnisi-on-the-decks', cat: 'live', title: 'On the decks', credit: MADE, pos: '50% 12%' },
    { img: 'the-origins-archive', cat: 'broadcast', title: 'From the archive', credit: MADE, pos: '60% 20%' },
    { img: 'next-voice-first-release', cat: 'conversations', title: 'First release', credit: MADE, pos: '70% 25%' },
    { img: 'stage-before-doors', cat: 'live', title: 'Before the doors', credit: MADE },
    { img: 'reel-to-reel-archive', cat: 'studio', title: 'Reels and notebooks', credit: MADE, pos: '92% 50%' },
    { img: 'analogue-studio', cat: 'studio', title: 'The analogue room', credit: MADE, pos: '89% 50%' },
  ];
  const META = {
    home: ['Paul Mnisi · The Culture Connector', 'Paul Mnisi: South African broadcaster, host and music maker. On air since 1995, connecting the culture that shaped South Africa with the people making what comes next.'],
    stories: ['Stories · Paul Mnisi', 'The Culture Files, The Origins and The Next Voice: conversations and cultural stories from Paul Mnisi.'],
    music: ['Mnisi We Mvula · Paul Mnisi', 'We don’t play music. We pray music. Paul Mnisi’s music: Azanian Pulse, remixes, DJ sets and live performance.'],
    about: ['About Paul · Paul Mnisi', 'Born in Katlehong and on air since 1995: Paul Mnisi’s career across radio, television, print, music and live events.'],
    events: ['Events · Paul Mnisi', 'Live conversations, appearances and DJ sets with Paul Mnisi.'],
    book: ['Book Paul Mnisi · Host, MC, moderator, speaker and DJ', 'Send an enquiry to book Paul Mnisi for hosting, panel moderation, speaking, voice-over, DJ sets and live recordings.'],
    partner: ['Partner with Paul · Paul Mnisi', 'Series sponsorship, branded storytelling and live recordings with Paul Mnisi.'],
    gallery: ['Gallery · Paul Mnisi', 'Portraits, conversations and production moments with Paul Mnisi.'],
    press: ['Press and media kit · Paul Mnisi', 'Biographies, facts and portraits of Paul Mnisi.'],
    contact: ['Contact · Paul Mnisi', 'Get in touch with Paul Mnisi’s team, or find him on Instagram, X and YouTube.'],
    policies: ['Policies · Paul Mnisi', 'Privacy, cookies, terms and accessibility for the Paul Mnisi website.'],
    notfound: ['Page not found · Paul Mnisi', 'This page could not be found.'],
  };

  function pic(name, o = {}) {
    const m = IMG[name];
    // A photograph fetched from its own address (the hosted page) waits until it is near the screen;
    // one carried inside the file is already here, and is left as it was.
    const lazy = /^data:/.test(SRC[name]) ? '' : ' loading="lazy"';
    // No decoding="async", here or in build.py: in a frame that drifts (.px), Chrome then left some photographs blank.
    return `<picture><img src="${SRC[name]}" width="${m.w}" height="${m.h}" alt="${o.deco ? '' : esc(m.alt)}"${lazy}${o.pos ? ` style="object-position:${o.pos}"` : ''}></picture>`;
  }

  function storyCard(s) {
    const se = SERIES[s.series];
    return `<article class="card">
      <div class="media px r-16x9">${pic(s.img, { pos: s.pos })}</div>
      <div class="card-body">
        <p class="card-meta"><span>${se.name}</span><span class="tag tag-sample">Sample</span></p>
        <h3 class="h3"><a href="#${s.slug}">${esc(s.title)}</a></h3>
        <p class="card-excerpt">${esc(s.excerpt)}</p>
      </div>
    </article>`;
  }

  /* Selection pill for chip groups: x and width are independent springs. */
  function makePill(group) {
    const pill = $('.pill', group);
    const px = new Spring(0, { precision: 0.3, onUpdate: (v) => pill.style.setProperty('--x', v + 'px') });
    const pw = new Spring(0, { precision: 0.3, onUpdate: (v) => pill.style.setProperty('--w', v + 'px') });
    let placed = false, on = null, at = '';
    const where = (el) => `${el.offsetLeft} ${el.offsetWidth}`;
    const api = {
      moveTo(el, instant) {
        if (!el || !group.offsetParent) return;
        const x = el.offsetLeft, w = el.offsetWidth;
        on = el;
        at = where(el);
        if (instant || RM || !placed) { px.set(x); pw.set(w); placed = true; }
        else { px.to(x, { damping: 1, response: 0.35 }); pw.to(w, { damping: 1, response: 0.35 }); }
        const gr = group.getBoundingClientRect(), er = el.getBoundingClientRect();
        if (er.left < gr.left || er.right > gr.right) group.scrollTo({ left: x - 16, behavior: RM ? 'auto' : 'smooth' });
      },
      reset() { placed = false; },
    };
    // The labels change width when their font arrives, or when the visitor enlarges the text. The pill follows.
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(() => { if (on && group.offsetParent && where(on) !== at) api.moveTo(on, true); });
      $$('.chip', group).forEach((c) => ro.observe(c));
    }
    // Tab brings a filter fully into its row. A press does not: the row would move from under the finger.
    group.addEventListener('focusin', (e) => {
      const el = e.target.closest('.chip');
      if (!el || root.classList.contains('by-hand')) return;
      const gr = group.getBoundingClientRect(), er = el.getBoundingClientRect();
      if (er.left < gr.left || er.right > gr.right) group.scrollTo({ left: er.left < gr.left ? el.offsetLeft - 16 : el.offsetLeft + el.offsetWidth + 16 - group.clientWidth, behavior: RM ? 'auto' : 'smooth' });
    });
    return api;
  }

  /* ---------------------------------------------------------------------------
     Pages
  --------------------------------------------------------------------------- */
  $('#latest-grid').innerHTML = [STORIES[0], STORIES[1], STORIES[2]].map((s) => storyCard(s)).join('');

  // These three ids are the filters' addresses too. With scripts the list is not shown, and the browser, looking for
  // the place an address names, would take the keyboard there and then on to the foot of the page.
  $$('.series-list [id]').forEach((li) => li.removeAttribute('id'));
  const storiesPill = makePill($('#stories-chips'));
  function renderStories(filter) {
    const list = filter === 'all' ? STORIES : STORIES.filter((s) => s.series === filter);
    $('#stories-grid').innerHTML = list.length
      ? list.map((s) => storyCard(s)).join('')
      : '<div class="panel"><p class="muted">No stories in this series yet. New episodes appear here as soon as they are published.</p></div>';
    const intro = $('#series-intro');
    $('#stories-all-title').hidden = filter !== 'all';
    if (filter === 'all') intro.hidden = true;
    else {
      const se = SERIES[filter];
      intro.hidden = false;
      intro.innerHTML = `<div class="stack"><p class="eyebrow">${se.principle}</p><h2 class="h2">${se.name}</h2></div><p class="muted">${esc(se.blurb)}</p>`;
    }
    let sel = null;
    $$('#stories-chips .chip').forEach((a) => {
      if (a.dataset.filter === filter) { a.setAttribute('aria-current', 'true'); sel = a; }
      else a.removeAttribute('aria-current');
    });
    storiesPill.moveTo(sel);
  }

  function renderStory(s) {
    const se = SERIES[s.series];
    const related = STORIES.filter((x) => x.slug !== s.slug && x.series === s.series)
      .concat(STORIES.filter((x) => x.series !== s.series)).slice(0, 3);
    $('#story-root').innerHTML = `
      <header class="page-head f-wine" style="padding-bottom:clamp(28px,4vw,56px)">
        <div class="wrap"><div class="stack" style="max-width:60rem">
          <nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="#home">Home</a></li><li><a href="#stories">Stories</a></li><li><a href="#stories-${s.series}">${se.name}</a></li><li aria-current="page">${esc(s.short)}</li></ol></nav>
          <div class="note"><span class="tag tag-sample">Sample</span><p>This page shows the episode layout. The title, summary, media and credits are placeholders until the episode is recorded and approved.</p></div>
          <p class="eyebrow"><span>${se.name} <span class="cue">· ${se.principle}</span></span></p>
          <h1 class="h1 page-title" tabindex="-1">${esc(s.title)}</h1>
          <p class="lead">${esc(s.excerpt)}</p>
          <dl class="meta-row"><div><dt>Guest</dt><dd>To be announced</dd></div><div><dt>Published</dt><dd>On release</dd></div><div><dt>Format</dt><dd>${esc(s.format)}</dd></div></dl>
        </div></div>
      </header>
      <div class="f-wine player-field"><div class="wrap">
        <figure class="player"><div class="media px r-16x9">${pic(s.img, { pos: s.pos })}</div>
          <figcaption class="player-note"><span class="tag tag-status">Player</span><span>The episode plays here once it is published, with captions on by default.</span></figcaption>
        </figure>
      </div></div>
      <div class="f-cream"><div class="wrap story-body">
        <div class="story-main">
          <h2 class="h3">In this episode</h2>
          <ol class="chapters">${CHAPTERS[s.series].map(([t, d]) => `<li><span class="tc">--:--</span><span><strong>${esc(t)}</strong><span class="d">${esc(d)}</span></span></li>`).join('')}</ol>
          <h2 class="h3">Transcript</h2>
          <p class="muted">A reviewed transcript appears here. Machine transcripts are checked by the team before they are published.</p>
        </div>
        <aside class="story-aside" aria-label="Episode details">
          <h2 class="eyebrow">Credits</h2>
          <dl class="credits">
            <div><dt>Host</dt><dd>Paul Mnisi</dd></div>
            <div><dt>Guest</dt><dd>To be announced</dd></div>
            <div><dt>Production</dt><dd>To be confirmed</dd></div>
            <div><dt>Sponsor</dt><dd>None. Any sponsor is named here.</dd></div>
          </dl>
          <div class="taglist">${s.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
          <div class="row"><button class="btn btn-quiet btn-sm" type="button" data-copy="url">${ICON.copy}<span>Copy link</span></button>${shareHref() ? `<a class="btn btn-quiet btn-sm" data-share href="${shareHref()}" target="_blank" rel="noopener">${ICON.share}<span>${shareLabel()}</span></a>` : ''}</div>
        </aside>
      </div></div>
      <section class="band f-ink" aria-labelledby="related-title"><div class="wrap">
        <div class="sec-head"><div class="stack"><p class="eyebrow">Keep exploring</p><h2 class="h2" id="related-title">More stories</h2></div></div>
        <div class="cards">${related.map((r) => storyCard(r)).join('')}</div>
      </div></section>`;
  }

  /* Gallery */
  const galleryPill = makePill($('#gallery-chips'));
  let galleryCat = 'all';
  let galleryList = GALLERY;
  // Where a view's frames leave one gap in the grid, the monogram closes it. The dense grid
  // places this last tile in the first space it fits.
  const GALLERY_FILL = { all: 'portrait', conversations: 'portrait' };
  const galleryMark = ($('#g-brand-tpl') || { innerHTML: '' }).innerHTML;
  function renderGallery() {
    galleryList = galleryCat === 'all' ? GALLERY : GALLERY.filter((g) => g.cat === galleryCat);
    $('#gallery-grid').innerHTML = galleryList.map((g, i) => {
      const m = IMG[g.img];
      const shape = g.shape || (m.h > m.w * 1.5 ? 'vertical' : m.h > m.w ? 'portrait' : m.w > m.h * 2 ? 'pano' : 'wide');
      return `<li class="g-item ${shape}"><button class="g-btn" type="button" data-index="${i}" aria-label="View ${esc(g.title)}, image ${i + 1} of ${galleryList.length}">${pic(g.img, { pos: g.pos })}</button><p class="g-cap" aria-hidden="true">${esc(g.title)}</p></li>`;
    }).join('') + (GALLERY_FILL[galleryCat] ? `<li class="g-item g-brand ${GALLERY_FILL[galleryCat]}" aria-hidden="true">${galleryMark}</li>` : '');
    $$('#gallery-chips .chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === galleryCat)));
    galleryPill.moveTo($(`#gallery-chips .chip[data-cat="${galleryCat}"]`));
  }
  $('#gallery-chips').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b || b.dataset.cat === galleryCat) return;
    galleryCat = b.dataset.cat;
    renderGallery();
  });
  $('#gallery-grid').addEventListener('click', (e) => {
    const b = e.target.closest('.g-btn');
    if (!b) return;
    const btns = $$('#gallery-grid .g-btn');
    openLightbox(galleryList.map((g, i) => ({ ...g, thumb: btns[i] })), Number(b.dataset.index));
  });

  /* ---------------------------------------------------------------------------
     On air. Radio 2000's schedule, worked out in South African time wherever
     the visitor is, so the tally light is right in Durban or in Detroit.
  --------------------------------------------------------------------------- */
  const SHOWS = [
    { id: 'drive', name: 'The Drive Connection', days: [1, 2, 3, 4, 5], start: 15 * 60, end: 18 * 60 },
  ];
  // Space and Time, Paul's Saturday show, is not on Radio 2000's line-up (checked 9 December 2026), so it
  // shows as past episodes and never lights up. Put it back here, with its card's status, if it returns.
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const hhmm = (min) => String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
  function sastNow() {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Johannesburg', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
      const get = (t) => (parts.find((p) => p.type === t) || {}).value;
      const d = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
      const h = Number(get('hour')) % 24, m = Number(get('minute'));
      if (d >= 0 && !Number.isNaN(h) && !Number.isNaN(m)) return { d, min: h * 60 + m };
    } catch (_) { /* fall through to a fixed offset: South Africa keeps UTC+2 all year */ }
    const t = new Date(Date.now() + 2 * 3600e3);
    return { d: t.getUTCDay(), min: t.getUTCHours() * 60 + t.getUTCMinutes() };
  }
  function showState(s, now) {
    if (s.days.includes(now.d) && now.min >= s.start && now.min < s.end) return { live: true };
    for (let k = 0; k < 8; k++) {
      const day = (now.d + k) % 7;
      if (s.days.includes(day) && (k > 0 || now.min < s.start)) {
        // Today and Tomorrow only where they are true on the visitor's own calendar too: 02:30 on Wednesday in
        // Johannesburg is still Tuesday evening in Detroit. Anywhere else the day has its name.
        const wait = k * 1440 + s.start - now.min;
        const midnight = (t) => new Date(t.getFullYear(), t.getMonth(), t.getDate());
        const own = Math.round((midnight(new Date(Date.now() + wait * 60000)) - midnight(new Date())) / 864e5) === k;
        return { live: false, wait, label: own && k === 0 ? 'Today' : own && k === 1 ? 'Tomorrow' : DAYS[day] };
      }
    }
    return { live: false, wait: Infinity, label: '' };
  }
  function updateOnAir() {
    const now = sastNow();
    let live = null, next = null;
    SHOWS.forEach((s) => {
      const st = showState(s, now);
      const card = $(`.show[data-show="${s.id}"]`);
      if (card) {
        card.classList.toggle('is-live', st.live);
        $('[data-status]', card).textContent = st.live ? `On air now · until ${hhmm(s.end)}` : `Next: ${st.label} ${hhmm(s.start)}`;
      }
      if (st.live) live = s;
      else if (!next || st.wait < next.st.wait) next = { s, st };
    });
    root.classList.toggle('on-air', !!live); // head.html set this for the first moments
    $$('[data-onair-chip]').forEach((chip) => {
      chip.classList.toggle('is-live', !!live);
      $('[data-onair-text]', chip).textContent = live ? 'Live now on Radio 2000' : `On air next · ${next.st.label} ${hhmm(next.s.start)}`;
    });
    $$('[data-clock]').forEach((c) => { c.textContent = `SAST ${hhmm(now.min)}`; });
  }
  updateOnAir();
  setInterval(updateOnAir, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) updateOnAir(); });

  /* ---------------------------------------------------------------------------
     Router: plain #tokens, so every page, series and section has a link.

     Where the visitor is comes from the page's address, unless it has none of its own. Chat, mail and
     preview apps often show a file in a frame whose address is about:srcdoc or blob:. There the browser's
     answer to a #link is to do nothing, or to load the app's own page in place of the site, so the site
     keeps the place itself. The same goes for a viewer that turns down a change of address: noticed on the
     first link that leads nowhere, and handled here from then on.
  --------------------------------------------------------------------------- */
  let place = boot.inside ? boot.want || '' : null; // '#music' and so on while the site keeps the place itself, otherwise null
  let first = place || ''; // where the visitor was before the site began to keep the place, for the Back button
  const here = () => (place === null ? location.hash : place);
  function moved(back) {
    if (menuDlg.open) closeMenu(0);
    dropLightbox();
    render(false, back);
  }
  function goInside(href) {
    if (place === null) first = location.hash;
    place = href;
    linkAt = -Infinity;
    try { history.pushState({ pm: href }, ''); } catch (_) { /* no Back button here, only the site's own links */ }
    moved(false);
  }
  const pages = Object.fromEntries($$('[data-route]').map((el) => [el.dataset.route, el]));
  const ALIAS = {
    'culture-list': { page: 'home', anchor: 'culture-list' },
    'on-air': { page: 'home', anchor: 'on-air' },
    intro: { page: 'home', anchor: 'intro' },
    now: { page: 'about', anchor: 'now' },
    stages: { page: 'about', anchor: 'stages' },
    // The presets land on the form itself. Without the anchor that depended on the browser retrying its own jump.
    'book-dj': { page: 'book', preset: 'DJ set or live performance', anchor: 'booking-form-title' },
    'book-voice': { page: 'book', preset: 'Voice-over', anchor: 'booking-form-title' },
    privacy: { page: 'policies', anchor: 'privacy' },
    cookies: { page: 'policies', anchor: 'cookies' },
    terms: { page: 'policies', anchor: 'terms' },
    accessibility: { page: 'policies', anchor: 'accessibility' },
  };
  function resolve() {
    let h = here().slice(1);
    try { h = decodeURIComponent(h); } catch (_) { /* keep raw */ }
    if (!h || h === 'home' || h === 'main') return { page: 'home' }; // #main: the skip link, pressed before this script arrived
    const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    // The 'All stories' chip points at #stories-all, not #stories: #stories is the id of the page itself, so
    // the browser jumped to the top of the page for that one chip while the others left the visitor in place.
    if (h === 'stories' || h === 'stories-all') return { page: 'stories', filter: 'all' };
    if (h.startsWith('stories-') && has(SERIES, h.slice(8))) return { page: 'stories', filter: h.slice(8) };
    if (has(STORY, h)) return { page: 'story', slug: h };
    if (has(ALIAS, h)) return { ...ALIAS[h] };
    if (has(pages, h) && h !== 'story' && h !== 'notfound') return { page: h };
    return { page: 'notfound' };
  }
  function setMeta(sel, attr, val) { const el = $(sel); if (el) el.setAttribute(attr, val); }
  function applyMeta(r) {
    let [title, desc] = META[r.page] || META.home;
    if (r.page === 'story') { const s = STORY[r.slug]; title = `${s.title} · ${SERIES[s.series].name} · Paul Mnisi`; desc = s.excerpt; }
    document.title = title;
    setMeta('meta[name="description"]', 'content', desc);
    setMeta('meta[property="og:title"]', 'content', title);
    setMeta('meta[property="og:description"]', 'content', desc);
    setMeta('meta[name="twitter:title"]', 'content', title);
    setMeta('meta[name="twitter:description"]', 'content', desc);
    refreshShare();
  }

  let current = null;
  let firstRender = true;
  let pendingFocus = null;
  // Back and Forward return the visitor to where they were on that page, as a browser does between
  // separate pages. A link clicked in the page starts the next page at the top, or at its section.
  const scrollMemory = new Map(); // address -> how far down the visitor was when they left it
  let hereKey = here(); // the address the current scroll position belongs to
  let linkAt = -Infinity; // when a link in the page was last clicked
  window.addEventListener('scroll', () => { if (here() === hereKey) scrollMemory.set(hereKey, window.scrollY); }, { passive: true });
  document.addEventListener('click', (e) => { if (e.target.closest('a[href^="#"]')) linkAt = performance.now(); }, true);
  // Newer browsers say what kind of move each one is, and only Back and Forward are a 'traverse'. Where a
  // browser does not say (older versions of Safari and Firefox), the clock above decides instead.
  let told = null;
  if (window.navigation) window.navigation.addEventListener('navigate', (e) => { told = { url: e.destination.url, traverse: e.navigationType === 'traverse' }; });
  const routeSpring = new Spring(1, { precision: 0.002 });
  function animateIn(el) {
    routeSpring.onUpdate = (v) => {
      el.style.opacity = v;
      el.style.transform = RM ? '' : `translate3d(0, ${(1 - v) * 18}px, 0)`;
    };
    routeSpring.set(0);
    routeSpring.to(1, { damping: 1, response: RM ? 0.25 : 0.42, onRest: () => { el.style.opacity = ''; el.style.transform = ''; } });
  }

  function render(again = false, back = false, stay = false) {
    const r = resolve();
    const el = pages[r.page];
    const changed = current !== el || r.page === 'story';
    // The logo reveal plays once: after the first visit to Home it stays drawn.
    if (current === pages.home && el !== pages.home) root.classList.add('settled');
    if (current && current !== el) { current.hidden = true; current.style.opacity = ''; current.style.transform = ''; }
    // Opened straight on an inner page (a shared link): Home is visible in the markup, so hide it. Until now
    // the class 'deep' did that (head.html).
    if (!current) Object.values(pages).forEach((p) => { if (p !== el) p.hidden = true; });
    root.classList.remove('deep');
    if (r.page === 'story') renderStory(STORY[r.slug]);
    el.hidden = false;
    if (r.page === 'stories') { if (current !== el) storiesPill.reset(); renderStories(r.filter); }
    if (r.page === 'gallery' && current !== el) { galleryPill.reset(); renderGallery(); }
    // A link to a form opens the form, not the answer to the one before (unless that came while the visitor was on
    // another page, and is still to be read). What could not be sent is still in the form.
    if (!back && !firstRender && FORM_PAGES.has(r.page)) $$('form[data-form]', el).forEach((f) => { if (f.hidden) { if (f.dataset.unread) f.dataset.unread = ''; else if (f.dataset.sent) clearForm(f); else reopen(f); } });
    // On Back or Forward the visitor may have chosen something else since, and that choice stands.
    if (r.preset && !(back && $('#book-form input[name="service"]:checked'))) {
      const radio = $(`#book-form input[name="service"][value="${r.preset}"]`);
      if (radio && !radio.checked) { radio.checked = true; radio.dispatchEvent(new Event('change', { bubbles: true })); }
    }
    applyMeta(r);
    // The form pages have no dock, so their footer does not leave room for one (see .site-footer in styles.css).
    root.classList.toggle('no-dock', FORM_PAGES.has(r.page));
    // On Home itself the footer's way back home has nowhere to go. Without scripts every page is one long
    // page, and the button takes the visitor back to its top.
    $('#foot-home').hidden = r.page === 'home';
    const navKey = r.page === 'story' ? 'stories' : r.page;
    $$('[data-nav]').forEach((a) => (a.dataset.nav === navKey ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    const kept = back ? scrollMemory.get(here()) : undefined;
    const target = r.anchor && !stay ? document.getElementById(r.anchor) : null;
    if (kept !== undefined) {
      window.scrollTo(0, kept);
    } else if (target) {
      requestAnimationFrame(() => target.scrollIntoView({ behavior: RM || changed ? 'auto' : 'smooth', block: 'start' }));
    } else if (changed && !firstRender) {
      window.scrollTo(0, 0);
      // Once more on the next frame: a glide that was still running on the last page would carry on over this one.
      requestAnimationFrame(() => { if (current === el) window.scrollTo(0, 0); });
    } else if (again) {
      window.scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' });
    }
    if (changed && !firstRender) animateIn(el);
    // Focus goes to the page title, or to the heading of the section a link points at, so a screen
    // reader says where the visitor has landed. Before, a link to a section left the focus on the
    // body, because the link that was followed had disappeared with its page.
    if (!firstRender && (changed || target)) {
      let h = $('.page-title', el);
      if (target) {
        const head = target.matches('h1, h2, h3') ? target : document.getElementById(target.getAttribute('aria-labelledby') || '');
        if (head) { if (!head.hasAttribute('tabindex')) head.tabIndex = -1; h = head; }
      }
      if (h) {
        if (menuDlg.open) pendingFocus = h;
        else h.focus({ preventScroll: true });
      }
    }
    current = el;
    firstRender = false;
    hereKey = here();
    parallax.scan();
    tone.watch();
    observeReveals();
    onScroll();
  }
  window.addEventListener('hashchange', () => {
    // Back and Forward put the visitor where they were. The browser's own word is taken where it gives one;
    // otherwise no link clicked just before means Back, Forward or an address typed by hand.
    const back = told && told.url === location.href ? told.traverse : performance.now() - linkAt > 1000;
    told = null;
    linkAt = -Infinity;
    place = null; // the address does change here, so it says where the visitor is
    moved(back);
  });
  window.addEventListener('popstate', (e) => {
    if (lbStep || (lbHeld && lb.open)) setTimeout(() => { history.scrollRestoration = 'auto'; }, 300);
    if (lbStep) { lbStep = false; return; } // the lightbox taking back its own step
    if (lbHeld && lb.open) { lbHeld = false; closeLightbox(0); return; } // Back with a photograph open closes it
    if (place === null) return;
    place = (e.state && e.state.pm) || first;
    moved(true);
  });
  // A link to the page you are already on still does something: back to the top, or to its section.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const href = a.getAttribute('href');
    if (href === '#' || a.hasAttribute('data-skip')) return;
    const same = href === here() || (href === '#home' && !here());
    if (!same) {
      if (place !== null) { e.preventDefault(); goInside(href); return; }
      // A link that leaves for another address (the hosted 404 page's do) is the browser's to follow.
      if (a.href.split('#')[0] !== location.href.split('#')[0]) return;
      setTimeout(() => { if (place === null && location.hash !== href && linkAt > 0) goInside(href); }, 350);
      return;
    }
    e.preventDefault();
    if (a.classList.contains('chip')) return; // a filter that is already chosen stays where it is
    if (menuDlg.open) closeMenu(0);
    render(true);
  });
  $('[data-skip]').addEventListener('click', (e) => { e.preventDefault(); const h = current && $('.page-title', current); (h || $('#main')).focus(); });

  /* ---------------------------------------------------------------------------
     Scroll: the bar's material fades in only once content passes under it, the
     hero image drifts slower than the page, and the phone dock arrives after
     the hero has had its moment.
  --------------------------------------------------------------------------- */
  const topbar = $('#topbar');
  const heroImg = $('#hero-img');
  const dock = $('#dock');
  const wide = matchMedia('(min-width: 720px)');
  const upright = matchMedia('(max-width: 56.1875em), (max-aspect-ratio: 1/1), (max-height: 411px)'); // the photograph stands above the words here: less drift, so the T-shirt stays off them
  const FORM_PAGES = new Set(['book', 'partner', 'contact']);
  let scrollQueued = false;
  let heroRevealing = false;
  function onScroll() {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(() => {
      scrollQueued = false;
      const y = window.scrollY;
      topbar.style.setProperty('--edge', clamp(y / 72, 0, 1).toFixed(3));
      const hero = current && $('.hero', current);
      if (hero && !RM && y < hero.offsetHeight * 1.3) {
        const img = $('.hero-media img', hero);
        if (img && !(img === heroImg && heroRevealing)) img.style.transform = `translate3d(0, ${(y * (upright.matches ? 0.1 : 0.22)).toFixed(1)}px, 0)`;
        const copy = $('.hero-copy', hero);
        if (copy && wide.matches) {
          // The words fade as the last of them nears the bar, not before: on a phone held sideways they begin low
          // in a cover taller than the screen.
          const left = copy.lastElementChild.getBoundingClientRect().bottom - topbar.offsetHeight;
          copy.style.transform = `translate3d(0, ${(-y * 0.1).toFixed(1)}px, 0)`;
          copy.style.opacity = clamp(left / (innerHeight * 0.3), 0, 1).toFixed(3);
        } else if (copy) { copy.style.transform = ''; copy.style.opacity = ''; }
      }
      if (dock && current) {
        const route = current.dataset.route;
        const limit = route === 'home' && hero ? hero.offsetHeight * 0.7 : 320;
        // Nor over the sign-up form, whose button it would cover.
        const signUp = route === 'home' && $('#list-form').getClientRects()[0];
        const show = !FORM_PAGES.has(route) && y > limit && !(signUp && signUp.top < innerHeight && signUp.bottom > 0);
        dock.classList.toggle('is-shown', show);
        dock.inert = !show;
      }
      parallax.update();
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  /* The bar and the dock take their tone from the section passing under them: light glass over the light sections,
     smoked glass over the dark ones and over photographs (.on-light in styles.css). Each watches one line across the
     window, through its own middle, and goes by the innermost coloured section on that line. */
  const tone = (() => {
    const FIELDS = '.f-cream, .f-orange, .f-ochre, .f-ink, .f-green, .f-wine, .scene, .hero, .foot-sky, .site-footer';
    const LIGHT = '.f-cream, .f-orange, .f-ochre';
    const lines = [topbar && $('.topbar-inner', topbar), dock].filter(Boolean).map((el) => ({ el, on: new Set(), io: null, at: -1 }));
    const middle = (l) => (l.el === dock ? innerHeight - 10 - dock.offsetHeight / 2 : l.el.getBoundingClientRect().top + l.el.offsetHeight / 2);
    function set(l) {
      let top = null;
      l.on.forEach((el) => { if (el.isConnected && (!top || top.contains(el) || (top.compareDocumentPosition(el) & 4 && !el.contains(top)))) top = el; });
      l.el.classList.toggle('on-light', !!top && top.matches(LIGHT));
    }
    function watch() {
      if (!('IntersectionObserver' in window)) return;
      lines.forEach((l) => {
        if (l.io) l.io.disconnect();
        l.on.clear();
        const y = Math.round(clamp(middle(l), 1, innerHeight - 2));
        // Measured against this page. With no root named, a browser measures against the window of the app that
        // shows the page in a frame, and the line is lost.
        const seen = (list) => { list.forEach((e) => (e.isIntersecting ? l.on.add(e.target) : l.on.delete(e.target))); set(l); };
        const line = { rootMargin: `${-y}px 0px ${-(innerHeight - y - 1)}px 0px` };
        try { l.io = new IntersectionObserver(seen, { root: document, ...line }); } catch (_) { l.io = new IntersectionObserver(seen, line); }
        $$(FIELDS, $('#main')).concat($$('.site-footer, .foot-sky')).forEach((el) => l.io.observe(el));
      });
    }
    let wait = 0;
    window.addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(watch, 150); }, { passive: true });
    return { watch };
  })();

  /* Image parallax. Each framed photo is drawn a little larger than its frame and
     shifted against the scroll, so it moves slower than the page around it. The
     small overlapping photo on the home page moves faster, for a second plane. */
  const parallax = (() => {
    const visible = new Set();
    const watched = new Set();
    const io = 'IntersectionObserver' in window
      ? new IntersectionObserver((entries) => {
          entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
          onScroll();
        }, { rootMargin: '20% 0px 20% 0px' })
      : null;
    function scan() {
      $$('.px, .px-float').forEach((el) => {
        if (watched.has(el)) return;
        watched.add(el);
        if (io) io.observe(el); else visible.add(el);
      });
      watched.forEach((el) => { if (!el.isConnected) { watched.delete(el); visible.delete(el); if (io) io.unobserve(el); } });
    }
    function update() {
      if (RM) return;
      const vh = innerHeight;
      const reads = [];
      visible.forEach((el) => {
        const frame = el.classList.contains('px-float') ? el.parentElement : el;
        reads.push([el, frame.getBoundingClientRect(), el.getBoundingClientRect().height]);
      });
      for (const [el, r, h] of reads) {
        const p = clamp((r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2), -1, 1);
        if (el.classList.contains('px')) {
          const picEl = el.querySelector('picture');
          const s = 1.05; // as .px picture in the style sheet: any more, and the frame trims hats and hands
          const range = h * (s - 1) / 2 * 0.92;
          if (picEl) picEl.style.transform = `translate3d(0, ${(-p * range).toFixed(1)}px, 0) scale(${s})`;
        }
        if (el.classList.contains('px-float')) el.style.transform = `translate3d(0, ${(p * 56).toFixed(1)}px, 0)`;
      }
    }
    return { scan, update };
  })();

  /* Reveal on scroll, and the departures board flipping in. Content stays
     visible when the browser can't observe, or when motion is reduced. */
  const revealIO = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
        entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 })
    : null;
  const revealSeen = new WeakSet();
  function observeReveals() {
    $$('.rv, .board, .unveil').forEach((el) => {
      if (revealSeen.has(el)) return;
      revealSeen.add(el);
      if (revealIO && !RM) revealIO.observe(el); else el.classList.add('in');
    });
  }

  /* Hero: the photograph comes into focus as the name is set. */
  function revealHero() {
    if (!heroImg || RM || (here().slice(1) && here().slice(1) !== 'home')) return;
    heroRevealing = true;
    const p = new Spring(0, {
      precision: 0.001,
      onUpdate: (v) => {
        heroImg.style.filter = v < 0.999 ? `blur(${((1 - v) * 14).toFixed(2)}px) brightness(${(0.6 + 0.4 * v).toFixed(3)})` : '';
        heroImg.style.transform = `scale(${(1.08 - 0.08 * v).toFixed(4)})`;
      },
    });
    heroImg.style.willChange = 'filter, transform';
    p.set(0);
    p.to(1, { damping: 1, response: 1.3, onRest: () => { heroRevealing = false; heroImg.style.willChange = ''; heroImg.style.transform = ''; onScroll(); } });
  }

  /* ---------------------------------------------------------------------------
     Menu. A panel that drops from the top bar, follows the finger, rubber-bands
     when pulled down, and can be thrown back up to close.
  --------------------------------------------------------------------------- */
  const menuDlg = $('#menu');
  const panel = $('#menu-panel');
  const menuScrim = $('.menu-scrim', menuDlg);
  const menuBody = $('.menu-body', panel);
  const menuBtn = $('#menu-btn');
  let panelH = 800;
  const panelY = new Spring(-800, {
    precision: 0.5,
    onUpdate: (v) => {
      panel.style.transform = `translate3d(0, ${v.toFixed(2)}px, 0)`;
      menuScrim.style.opacity = clamp(1 + v / panelH, 0, 1).toFixed(3);
    },
  });
  // The page stays where it is while the menu or a photograph is open over it, whatever the wheel or the keys do.
  function holdPage() { root.classList.toggle('held', menuDlg.open || $('#lightbox').open); }
  menuDlg.addEventListener('close', holdPage);
  // Turning the phone lays the page out again behind an open menu, and the visitor would close it somewhere else, often
  // in the footer. So what was in the middle of the window is kept there.
  let spot = null, spotW = 0;
  function markSpot() {
    spotW = innerWidth;
    spot = null;
    if (scrollY < 40) return; // at the top, the top is the place
    for (const [x, y] of [[.5, .5], [.5, .4], [.5, .6], [.3, .5], [.7, .5], [.5, .3], [.5, .7]]) {
      const el = document.elementsFromPoint(innerWidth * x, innerHeight * y).find((n) => n.closest('main, .site-footer'));
      if (el && el.offsetHeight && el.offsetHeight < innerHeight * .6) { spot = el; return; }
    }
  }
  function keepInView(el) {
    if (innerWidth === spotW) return; // only the height changed: a phone's toolbar or keyboard
    spotW = innerWidth;
    if (el && el.isConnected) el.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
  window.addEventListener('resize', () => { if (menuDlg.open) keepInView(spot); });
  function openMenu() {
    if (menuDlg.open) return;
    // A browser with no <dialog> (iOS before 15.4) goes to the page list in the footer instead.
    if (!menuDlg.showModal) { $('.foot-grid').scrollIntoView({ block: 'start' }); return; }
    markSpot();
    menuDlg.showModal();
    holdPage();
    menuBtn.setAttribute('aria-expanded', 'true');
    panelH = panel.offsetHeight + panel.offsetTop + 24; // the sheet floats below the safe area; clear it and its shadow
    menuBody.scrollTop = 0;
    const scrolls = menuBody.scrollHeight > menuBody.clientHeight + 1;
    menuBody.style.touchAction = scrolls ? 'pan-y' : 'none';
    if (RM) {
      panelY.set(0);
      menuDlg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
    } else {
      panelY.set(-panelH);
      panelY.to(0, { damping: 0.9, response: 0.42 });
    }
    const cur = $('.menu-list a[aria-current="page"]', panel) || $('.menu-list a', panel);
    cur.focus({ preventScroll: true });
    onScroll();
  }
  function closeMenu(v = 0) {
    if (!menuDlg.open) return;
    const done = () => {
      menuDlg.close();
      menuBtn.setAttribute('aria-expanded', 'false');
      if (pendingFocus) { pendingFocus.focus({ preventScroll: true }); pendingFocus = null; }
      else menuBtn.focus({ preventScroll: true });
    };
    if (RM) {
      menuDlg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-in' }).onfinish = done;
      return;
    }
    panelY.to(-panelH, { velocity: Math.min(0, v), damping: 1, response: 0.32, onRest: done });
  }
  menuBtn.addEventListener('click', openMenu);
  // Safari draws the keyboard's focus ring round whatever a script gives the focus to, even after a tap. While the
  // visitor is using a finger or a mouse, the menu and the photographs go without it (.by-hand in styles.css).
  document.addEventListener('pointerdown', () => root.classList.add('by-hand'), true);
  document.addEventListener('keydown', () => root.classList.remove('by-hand'), true);
  menuDlg.addEventListener('cancel', (e) => { e.preventDefault(); closeMenu(0); });
  menuDlg.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeMenu(0); });

  const menuTrack = new Tracker();
  let md = null;
  let suppressClick = false;
  panel.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (menuBody.contains(e.target) && menuBody.style.touchAction === 'pan-y' && e.pointerType !== 'mouse') return;
    if (e.pointerType === 'mouse' && !panelY.active) return; // A mouse clicks; fingers throw.
    md = { id: e.pointerId, y0: e.clientY, x0: e.clientX, start: panelY.value, active: false };
    menuTrack.reset();
    menuTrack.add(e.clientX, e.clientY, e.timeStamp);
    if (panelY.active) {
      // Caught mid-flight: the panel stops under the finger. It becomes a drag only once the
      // finger moves; a press that does not move is still a tap on whatever is under it. Before,
      // a link or Close pressed in the half second after opening was swallowed as a drag.
      md.start = panelY.stop();
      md.caught = true;
    }
  });
  panel.addEventListener('pointermove', (e) => {
    if (!md || e.pointerId !== md.id) return;
    menuTrack.add(e.clientX, e.clientY, e.timeStamp);
    if (!md.active) {
      const dy = e.clientY - md.y0, dx = e.clientX - md.x0;
      if (Math.abs(dy) < (md.caught ? 4 : 10) || Math.abs(dy) < Math.abs(dx)) return;
      md.active = true;
      md.y0 = e.clientY;
      panel.setPointerCapture(e.pointerId);
    }
    let y = md.start + (e.clientY - md.y0);
    if (y > 0) y = rubberband(y, panelH);
    panelY.set(y);
  });
  function endMenuDrag(e) {
    if (!md || e.pointerId !== md.id) return;
    const wasActive = md.active, caught = md.caught;
    md = null;
    if (!wasActive) {
      // A tap on the moving panel: it finishes its journey, and the tap goes through.
      if (caught) { if (panelY.value < -panelH * 0.4) closeMenu(0); else panelY.to(0, { damping: 1, response: 0.32 }); }
      return;
    }
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 0);
    menuTrack.add(e.clientX, e.clientY, e.timeStamp);
    const v = menuTrack.velocity().y;
    const landing = panelY.value + project(v);
    if (landing < -panelH * 0.4) closeMenu(v);
    else panelY.to(0, { velocity: v, damping: Math.abs(v) > 300 ? 0.8 : 1, response: 0.32 });
  }
  panel.addEventListener('pointerup', endMenuDrag);
  panel.addEventListener('pointercancel', endMenuDrag);
  panel.addEventListener('click', (e) => { if (suppressClick) { e.preventDefault(); e.stopPropagation(); } }, true);

  /* ---------------------------------------------------------------------------
     Lightbox. The image is one object: it grows out of its thumbnail, pages
     with momentum, rubber-bands at the ends, and can be flicked away, flying
     back into the grid along the path it came from.
  --------------------------------------------------------------------------- */
  const lb = $('#lightbox');
  const lbStage = $('#lb-stage');
  const lbTrack = $('#lb-track');
  const lbScrim = $('.lb-scrim', lb);
  const GAP = 32;
  const REST = { dx: 0, dy: 0, s: 1, ix: 0, iy: 0, px: 0.5, py: 0.5, r: 0, o: 1 };
  let items = [], idx = 0, slides = [], step = 0, closing = false;
  // An open photograph is a step of its own for the Back button (lbHeld). Closed any other way, it takes that
  // step back itself (lbStep), so Back never has to be pressed twice.
  let lbHeld = false, lbStep = false;
  // Not in a frame an app has written this page into (it carries that app's own address): there Chrome answers a step
  // back by loading the app's page in place of the site.
  const written = (() => { try { return !boot.inside && window !== window.parent && window.parent.location.href.split('#')[0] === location.href.split('#')[0]; } catch (_) { return false; } })();

  const lbX = new Spring(0, { precision: 0.5, onUpdate: (v) => { lbTrack.style.transform = `translate3d(${v.toFixed(2)}px, 0, 0)`; } });
  const lbY = new Spring(0, {
    precision: 0.5,
    onUpdate: (v) => {
      const img = curImg();
      if (img) applyGeo(img, { ...REST, dy: v, s: dragScale(v) });
      lbScrim.style.opacity = scrimFor(v).toFixed(3);
    },
  });
  const lbP = new Spring(1, { precision: 0.001 });

  const H = () => lb.clientHeight || innerHeight;
  const dragScale = (y) => 1 - Math.min(Math.abs(y) / H(), 1) * 0.22;
  const scrimFor = (y) => 1 - Math.min(Math.abs(y) / (H() * 0.55), 1);
  const curImg = () => (slides[idx] ? slides[idx].firstElementChild : null);
  const lerp = (a, b, p) => { const o = {}; for (const k in a) o[k] = a[k] + (b[k] - a[k]) * p; return o; };

  function applyGeo(img, g) {
    img.style.transform = `translate3d(${g.dx.toFixed(2)}px, ${g.dy.toFixed(2)}px, 0) scale(${g.s.toFixed(4)})`;
    // ix and iy are half of what the tile crops away; px and py share it between the two sides,
    // as object-position does, so the picture grows out of the very crop the tile shows.
    const x = Math.max(0, g.ix) * 2, y = Math.max(0, g.iy) * 2;
    img.style.clipPath = x > 1 || y > 1 || g.r > 0.5 ? `inset(${(y * g.py).toFixed(2)}px ${(x * (1 - g.px)).toFixed(2)}px ${(y * (1 - g.py)).toFixed(2)}px ${(x * g.px).toFixed(2)}px round ${g.r.toFixed(2)}px)` : '';
    img.style.opacity = g.o.toFixed(3);
  }
  function thumbGeo(i) {
    const t = items[i] && items[i].thumb;
    const F = slides[i] && slides[i]._rect;
    if (!t || !F || !t.isConnected) return { ...REST, s: 0.94, o: 0 };
    const r = t.getBoundingClientRect();
    if (r.width < 2 || r.bottom < 0 || r.top > innerHeight) return { ...REST, s: 0.94, o: 0 };
    const s0 = Math.max(r.width / F.w, r.height / F.h);
    const ix = (F.w - r.width / s0) / 2, iy = (F.h - r.height / s0) / 2;
    const [px, py] = (items[i].pos || '50% 50%').split(' ').map((v) => parseFloat(v) / 100);
    return {
      dx: r.left + r.width / 2 - (F.x + F.w / 2) - (px * 2 - 1) * ix * s0,
      dy: r.top + r.height / 2 - (F.y + F.h / 2) - (py * 2 - 1) * iy * s0,
      s: s0,
      ix,
      iy,
      px,
      py,
      r: 2 / s0,
      o: 1,
    };
  }
  function layoutLightbox() {
    const vw = lb.clientWidth, vh = lb.clientHeight;
    // A phone held sideways has no height to spare: the counter and Close stand beside the photograph there, and
    // the caption takes one line (styles.css).
    const low = vh < 520 && vw > vh;
    const top = low ? 12 : 76, bottom = low ? 56 : Math.max(vw < 700 ? 142 : 108, $('.lb-caption', lb).offsetHeight + 8), side = low ? 104 : vw < 700 ? 0 : 88;
    step = vw + GAP;
    slides.forEach((sl, i) => {
      sl.style.transform = `translate3d(${i * step}px, 0, 0)`;
      const m = IMG[items[i].img];
      const aw = vw - side * 2, ah = vh - top - bottom;
      const f = Math.min(aw / m.w, ah / m.h, 1.25);
      const w = Math.round(m.w * f), h = Math.round(m.h * f);
      const img = sl.firstElementChild;
      img.style.width = w + 'px';
      img.style.height = h + 'px';
      img.style.left = Math.round((vw - w) / 2) + 'px';
      img.style.top = Math.round(top + (ah - h) / 2) + 'px';
      sl._rect = { x: Math.round((vw - w) / 2), y: Math.round(top + (ah - h) / 2), w, h };
    });
    lbX.set(-idx * step);
  }
  function loadNear(i) {
    for (let j = i - 1; j <= i + 1; j++) {
      const sl = slides[j];
      if (!sl || sl._loaded) continue;
      sl.firstElementChild.src = SRC[items[j].img];
      sl._loaded = true;
    }
  }
  function setThumbHidden(i, hidden) { const t = items[i] && items[i].thumb; if (t) t.style.visibility = hidden ? 'hidden' : ''; }
  function updateCaption() {
    $('#lb-count').textContent = `${idx + 1} of ${items.length}`;
    $('#lb-title').textContent = items[idx].title;
    $('#lb-credit').textContent = items[idx].credit || '';
    // A button about to switch off hands the focus on first. Left on a disabled button, the focus
    // fell out of the lightbox and the arrow keys stopped at the first and last photograph.
    const prev = $('#lb-prev'), next = $('#lb-next');
    const first = idx === 0, last = idx === items.length - 1;
    if (first && document.activeElement === prev) (last ? $('#lb-close') : next).focus();
    if (last && document.activeElement === next) (first ? $('#lb-close') : prev).focus();
    prev.disabled = first;
    next.disabled = last;
    slides.forEach((sl, i) => sl.setAttribute('aria-hidden', String(i !== idx)));
  }
  function setChrome(on) { lb.classList.toggle('ui-hidden', !on); }

  function openLightbox(list, i) {
    if (!lb.showModal) return; // no <dialog> in this browser: the grid stays as it is
    items = list;
    idx = i;
    closing = false;
    g = null;
    lbTrack.innerHTML = items.map((it) => `<div class="lb-slide"><img alt="${esc(IMG[it.img].alt)}" width="${IMG[it.img].w}" height="${IMG[it.img].h}" draggable="false"></div>`).join('');
    slides = Array.from(lbTrack.children);
    spotW = innerWidth;
    lb.showModal();
    holdPage();
    // Taking the step back must not move the page: the phone may have been turned since, and the old place is then
    // somewhere else on the page.
    if (!written) {
      try {
        history.scrollRestoration = 'manual';
        history.pushState({ pm: here(), lb: 1 }, '');
        lbHeld = true;
      } catch (_) { /* no Back button here */ }
      history.scrollRestoration = 'auto';
    }
    layoutLightbox();
    loadNear(idx);
    updateCaption();
    setChrome(true);
    lbY.set(0);
    const img = curImg();
    if (RM) {
      applyGeo(img, REST);
      lbScrim.style.opacity = 1;
      lb.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
      setThumbHidden(idx, true);
      return;
    }
    const from = thumbGeo(idx);
    setThumbHidden(idx, true);
    lbP.onUpdate = (p) => { applyGeo(img, lerp(from, REST, p)); lbScrim.style.opacity = p.toFixed(3); };
    lbP.set(0);
    lbP.to(1, { damping: 1, response: 0.42 });
  }

  function closeLightbox(vy = 0) {
    if (closing || !lb.open) return;
    closing = true;
    if (lbHeld) { lbHeld = false; lbStep = true; history.back(); }
    lbX.set(-idx * step);
    setChrome(false);
    const img = curImg();
    const finish = () => {
      setThumbHidden(idx, false);
      lb.close();
      lbScrim.style.opacity = 0;
      closing = false;
    };
    if (RM) {
      lb.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-in' }).onfinish = finish;
      return;
    }
    const y = lbY.stop();
    const start = { ...REST, dy: y, s: dragScale(y) };
    const end = thumbGeo(idx);
    const scrim0 = scrimFor(y);
    const dist = end.dy - start.dy;
    const pv = dist && Math.sign(dist) === Math.sign(vy) ? Math.min(vy / dist, 6) : 0;
    lbP.onUpdate = (p) => { applyGeo(img, lerp(start, end, p)); lbScrim.style.opacity = (scrim0 * (1 - p)).toFixed(3); };
    lbP.set(0);
    lbP.to(1, { velocity: pv, damping: 1, response: 0.38, onRest: finish });
  }

  // The address changed while a photograph was open (Back, on a phone usually an edge swipe). The
  // lightbox goes at once, so the page behind it and the picture in front of it never disagree.
  function dropLightbox() {
    if (!lb.open) return;
    lbHeld = false;
    lbP.stop(); lbX.stop(); lbY.stop();
    closing = false;
    lb.close(); // its close listener puts the thumbnail back
    lbScrim.style.opacity = 0;
  }

  function goTo(i, v = 0) {
    i = clamp(i, 0, items.length - 1);
    if (i !== idx) {
      setThumbHidden(idx, false);
      const prev = curImg();
      if (prev) applyGeo(prev, REST);
      idx = i;
      setThumbHidden(idx, true);
      loadNear(idx);
      updateCaption();
    }
    if (RM) {
      lbX.set(-idx * step);
      curImg().animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 160 });
      return;
    }
    lbX.to(-idx * step, { velocity: v, damping: 1, response: 0.4 });
  }

  $('#lb-close').addEventListener('click', () => closeLightbox(0));
  $('#lb-prev').addEventListener('click', () => goTo(idx - 1));
  $('#lb-next').addEventListener('click', () => goTo(idx + 1));
  lb.addEventListener('cancel', (e) => { e.preventDefault(); closeLightbox(0); });
  lb.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(idx - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); goTo(idx + 1); }
  });
  lb.addEventListener('close', () => {
    holdPage();
    setThumbHidden(idx, false);
    if (!closing) return;
    // Escape twice: the browser closed the viewer itself while the photograph was still on its way back, and found
    // nothing to give the focus to.
    lbP.stop();
    closing = false;
    lbScrim.style.opacity = 0;
    if (items[idx].thumb) items[idx].thumb.focus({ preventScroll: true });
  });
  window.addEventListener('resize', () => {
    if (lb.open) keepInView(items[idx].thumb);
    if (lb.open && !closing) { layoutLightbox(); const img = curImg(); if (img) applyGeo(img, REST); lbY.set(0); }
    // Only the pill moves. Rebuilding the cards here replaced them every time a phone's toolbar
    // collapsed or the phone was turned, dropping the keyboard focus and each picture's drift.
    if (current === pages.stories) storiesPill.moveTo($('#stories-chips .chip[aria-current="true"]'), true);
    if (current === pages.gallery) galleryPill.moveTo($(`#gallery-chips .chip[data-cat="${galleryCat}"]`), true);
  });

  const lbTrk = new Tracker();
  const fingers = new Set();
  const lift = (e) => fingers.delete(e.pointerId);
  window.addEventListener('pointerup', lift, true);
  window.addEventListener('pointercancel', lift, true);
  let g = null;
  lbStage.addEventListener('pointerdown', (e) => {
    if (e.isPrimary) fingers.clear();
    fingers.add(e.pointerId);
    if (fingers.size > 1) {
      // A second finger: neither a swipe nor a flick. The photograph goes back to its place and waits for both to lift.
      if (g && !closing) {
        g = null;
        setChrome(true);
        goTo(idx);
        if (lbY.value) lbY.to(0, { damping: 1, response: 0.35 });
      }
      return;
    }
    if (e.button !== 0 || closing || lbP.active) return;
    const caught = lbX.active || lbY.active;
    g = { id: e.pointerId, x0: e.clientX, y0: e.clientY, sx: lbX.stop(), sy: lbY.stop(), axis: null, caught };
    lbTrk.reset();
    lbTrk.add(e.clientX, e.clientY, e.timeStamp);
    lbStage.setPointerCapture(e.pointerId);
  });
  lbStage.addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return;
    lbTrk.add(e.clientX, e.clientY, e.timeStamp);
    if (!g.axis) {
      const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
      if (Math.hypot(dx, dy) < 10 && !g.caught) return;
      if (Math.hypot(dx, dy) < 4) return;
      g.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      g.x0 = e.clientX;
      g.y0 = e.clientY;
      if (g.axis === 'y') setChrome(false);
    }
    if (g.axis === 'x') {
      const min = -(items.length - 1) * step, max = 0;
      let x = g.sx + (e.clientX - g.x0);
      if (x > max) x = max + rubberband(x - max, lb.clientWidth);
      else if (x < min) x = min + rubberband(x - min, lb.clientWidth);
      lbX.set(x);
    } else {
      lbY.set(g.sy + (e.clientY - g.y0));
    }
  });
  function endLb(e) {
    if (!g || e.pointerId !== g.id) return;
    lbTrk.add(e.clientX, e.clientY, e.timeStamp);
    const v = lbTrk.velocity();
    const axis = g.axis, caught = g.caught;
    g = null;
    if (axis === 'x') {
      const landing = lbX.value + project(v.x);
      const target = clamp(Math.round(-landing / step), idx - 1, idx + 1);
      goTo(target, v.x);
    } else if (axis === 'y') {
      const landing = lbY.value + project(v.y);
      if (Math.abs(landing) > H() * 0.22) closeLightbox(v.y);
      else { setChrome(true); lbY.to(0, { velocity: v.y, damping: Math.abs(v.y) > 300 ? 0.8 : 1, response: 0.35 }); }
    } else if (caught) {
      goTo(Math.round(-lbX.value / step));
      if (lbY.value) lbY.to(0, { damping: 1, response: 0.35 });
    } else if (e.type === 'pointerup' && e.pointerType === 'mouse') {
      // A mouse has no use for a bare photograph, and nothing would tell it how to get the buttons back. A click
      // beside the photograph closes it.
      const r = curImg().getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeLightbox(0);
    } else if (e.type === 'pointerup') {
      lb.classList.toggle('ui-hidden');
    }
  }
  lbStage.addEventListener('pointerup', endLb);
  lbStage.addEventListener('pointercancel', endLb);

  /* ---------------------------------------------------------------------------
     Forms: inline validation as people go, an error summary on submit, and an
     honest result. On the website each form goes to contact.php, which emails it
     to Paul's team (src/server/). Opened as a file, or on a host where that is
     not set up yet, nothing is sent, and the result says so.
  --------------------------------------------------------------------------- */
  // The hosted build names its form handler here; the single file has none beside it, so it never posts.
  const FORM_URL = /*{{FORM_URL}}*/ '';
  // The site's own address, held only by the single file: its forms cannot send, so they point to the ones that can.
  const SITE = /*{{SITE_URL}}*/ '';
  const ONLINE = FORM_URL !== '' && /^https?:$/.test(location.protocol);
  const SEND_WAIT = 15000; // after this long with no answer the visitor is told, and can try again

  // Resolves with the server's answer: { status, body }; status 0 when no answer came at all. `source` is true where
  // the host sent contact.php back as text instead of running it.
  function post(form) {
    const data = new FormData(form);
    data.set('form', form.dataset.form);
    const ctrl = window.AbortController ? new AbortController() : null;
    const timer = ctrl && setTimeout(() => ctrl.abort(), SEND_WAIT);
    return fetch(FORM_URL, { method: 'POST', body: data, credentials: 'same-origin', headers: { Accept: 'application/json' }, signal: ctrl ? ctrl.signal : undefined })
      .then((res) => res.text().then((text) => {
        let body = null;
        try { body = JSON.parse(text); } catch (_) { /* cut short, or not from contact.php */ }
        return { status: res.status, body, source: /^\s*<\?php/.test(text) };
      }, () => ({ status: res.status, body: null })))
      .catch(() => ({ status: 0, body: null }))
      .finally(() => clearTimeout(timer));
  }
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const today = new Date();
  const todayISO = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  $$('input[type="date"]').forEach((d) => { d.min = todayISO; });

  function messageFor(c) {
    if (c.dataset.v === 'group') return $$('input', c).some((i) => i.checked) ? '' : c.dataset.required;
    if (c.type === 'checkbox') return c.checked ? '' : c.dataset.required;
    const v = c.value.trim();
    if (!v) return !c.required ? '' : c.dataset.required || (c.type === 'email' ? 'Enter your email address.' : 'This field is required.');
    const max = c.type === 'tel' ? 120 : c.type === 'email' ? 254 : c.tagName === 'TEXTAREA' ? 5000 : 200; // as in contact.php
    if ([...v].length > max) return `Shorten this to ${max} characters or fewer.`;
    if (c.type === 'email' && !EMAIL.test(v)) return 'Enter an email address in the format name@example.com.';
    if (c.type === 'date' && c.min && v < c.min) return 'Choose a date from today onwards.';
    return '';
  }
  function showError(c, msg) {
    const err = document.getElementById(c.id + '-err');
    if (err) { err.textContent = msg; err.hidden = !msg; }
    if (c.dataset.v === 'group') $$('input', c).forEach((i) => (msg ? i.setAttribute('aria-invalid', 'true') : i.removeAttribute('aria-invalid')));
    else if (msg) c.setAttribute('aria-invalid', 'true');
    else c.removeAttribute('aria-invalid');
  }
  function labelFor(c) {
    if (c.dataset.label) return c.dataset.label;
    const l = c.id && $(`label[for="${c.id}"]`);
    return l ? l.textContent.trim() : c.name;
  }

  $$('form[data-form]').forEach((form) => {
    const controls = $$('[data-v]', form);
    const summary = $('.error-summary', form);
    const summaryHead = $('h3', summary);
    const checkThese = summaryHead.textContent;
    const result = document.getElementById(form.dataset.result);
    const submit = $('button[type="submit"]', form);
    const submitText = [...submit.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
    const submitLabel = submitText.textContent;
    let attempted = false;
    let sending = false;

    // problems: [control or null, message]. A control gets a link that takes the visitor to it.
    function listProblems(problems, heading = checkThese) {
      summaryHead.textContent = heading;
      $('ul', summary).innerHTML = problems.map(([c, m]) => (c ? `<li><button type="button" data-target="${c.id}">${esc(m)}</button></li>` : `<li>${esc(m)}</li>`)).join('');
      summary.hidden = false;
      // The whole list in view, clear of the bar. Left to itself, Firefox can leave its first lines behind the bar.
      summary.focus({ preventScroll: true });
      const r = summary.getBoundingClientRect();
      if (r.top < $('.topbar-inner').getBoundingClientRect().bottom + 12 || r.bottom > innerHeight - 12) summary.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
    function busy(on) {
      sending = on;
      submitText.textContent = on ? 'Sending… ' : submitLabel;
      if (on) { submit.setAttribute('aria-disabled', 'true'); form.setAttribute('aria-busy', 'true'); }
      else { submit.removeAttribute('aria-disabled'); form.removeAttribute('aria-busy'); }
    }

    controls.forEach((c) => {
      const check = () => showError(c, messageFor(c));
      if (c.dataset.v === 'group') c.addEventListener('change', check);
      else {
        c.addEventListener('blur', () => { if (attempted || (c.value && c.value.trim())) check(); });
        c.addEventListener('input', () => { if (c.getAttribute('aria-invalid') === 'true') check(); });
        c.addEventListener('change', () => { if (attempted || c.type === 'checkbox' || c.tagName === 'SELECT') check(); });
      }
    });

    summary.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-target]');
      if (!b) return;
      const c = document.getElementById(b.dataset.target);
      const focusEl = c.dataset.v === 'group' ? $('input', c) : c;
      focusEl.focus({ preventScroll: true });
      c.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' });
    });

    // Start again hands back a fresh form: no errors until the next attempt to send.
    form.addEventListener('reset', () => { attempted = false; summary.hidden = true; summaryHead.textContent = checkThese; });

    const send = (e) => {
      e.preventDefault();
      if (sending) return;
      attempted = true;
      const hp = $('.hp', form);
      const errs = controls.map((c) => [c, messageFor(c)]).filter(([, m]) => m);
      controls.forEach((c) => showError(c, messageFor(c)));
      if (errs.length) { listProblems(errs); return; }
      summary.hidden = true;
      // The hidden box, filled in: a bot, or a password manager that puts something in every box. A person is told, and
      // the next press sends. Bots that post straight to contact.php are caught there.
      if (hp && hp.value) {
        hp.value = '';
        listProblems([[null, 'Your browser or password manager filled in a hidden box that keeps spam out, so nothing was sent. The box is empty again: press the button once more.']], 'This hasn’t been sent');
        return;
      }
      if (!ONLINE) { showResult(form, result, false); return; }
      busy(true);
      const offline = navigator.onLine === false;
      post(form).then(({ status, body, source }) => {
        busy(false);
        if (status === 200 && body && body.ok) { showResult(form, result, true); return; }
        // A field the server would not take (the page checks the same things, so this is rare).
        if (status === 422 && body && body.field) {
          const c = controls.find((x) => x.name === body.field || (x.dataset.v === 'group' && $(`input[name="${body.field}"]`, x)));
          if (c) showError(c, body.message);
          listProblems([[c || null, body.message || 'One of the answers can’t be sent as it is. Check them and try again.']]);
          return;
        }
        // No form handler here: a host without PHP, or the settings file not in place yet. Nothing was sent.
        if ((status === 503 && body && body.error === 'not_configured') || (!body && (source || [404, 405, 501].includes(status)))) { showResult(form, result, false); return; }
        const notSent = 'This hasn’t been sent';
        if (status === 429 && body && body.error === 'day_limit') listProblems([[null, 'The website has reached its limit of messages for today, so nothing was sent. Please try again tomorrow.']], notSent);
        else if (status === 413) listProblems([[null, 'This is too long to send, so nothing was sent. Shorten your message and try again.']], notSent);
        else if (status === 429) listProblems([[null, 'A lot has been sent from your connection in the last hour. Please try again a little later.']], notSent);
        else if (offline && !status) listProblems([[null, 'You’re offline, so nothing was sent. Check your connection and try again.']], notSent);
        // No answer, or one cut short: the form may have reached the team before the connection went.
        else if (!status || [200, 504, 524].includes(status)) listProblems([[null, 'The connection dropped or took too long, so we can’t tell whether this reached the team. Check that you’re online and send it again. It’s fine if they get it twice.']], 'This may not have been sent');
        else listProblems([[null, 'Something went wrong on our side, so nothing was sent. Please try again in a minute.']], notSent);
      });
    };
    form.addEventListener('submit', send);
    // Some apps show the page in a frame that may not send forms. There a press on the button never becomes a
    // 'submit', so the press itself does the work. It cancels the browser's own submit: nothing runs twice.
    submit.addEventListener('click', send);
  });

  // Shown where nothing could be sent: the file opened on its own, or a host not set up for the forms yet.
  const RESULT_COPY = {
    book: ['Your enquiry is ready', 'This concept preview isn’t connected to an inbox yet, so nothing was sent. At launch, this step sends the enquiry to Paul’s bookings team. An enquiry is not a confirmed booking.'],
    partner: ['Your partnership enquiry is ready', 'This concept preview isn’t connected to an inbox yet, so nothing was sent. At launch, this step sends it to Paul’s partnerships team.'],
    contact: ['Your message is ready', 'This concept preview isn’t connected to an inbox yet, so nothing was sent. At launch, this step delivers your message to Paul’s team.'],
    list: ['Your sign-up is ready', 'This concept preview isn’t connected to a mailing list yet, so your address wasn’t saved. At launch, you’ll get an email asking you to confirm your sign-up.'],
  };
  // Shown in the single file, with a button to the same form on the website.
  const AWAY = 'This copy of the site can’t send forms, so nothing was sent. ';
  const AWAY_COPY = {
    book: ['One more step to send this', AWAY + 'Send your enquiry with the booking form on paulmnisi.com. It goes straight to Paul’s bookings team.'],
    partner: ['One more step to send this', AWAY + 'Send your enquiry with the partnership form on paulmnisi.com. It goes straight to Paul’s partnerships team.'],
    contact: ['One more step to send this', AWAY + 'Send your message with the contact form on paulmnisi.com. It goes straight to Paul’s team.'],
    list: ['One more step to join', AWAY + 'Join with the sign-up form on paulmnisi.com.'],
  };
  // Shown once contact.php has emailed the form to Paul's team.
  const SENT_COPY = {
    book: ['Your enquiry has been sent', 'Paul’s bookings team will reply by email. An enquiry is not a confirmed booking.'],
    partner: ['Your partnership enquiry has been sent', 'Paul’s partnerships team will reply by email.'],
    contact: ['Your message has been sent', 'Paul’s team will reply by email.'],
    list: ['You’re on the list', 'Your address has gone to Paul’s team, who will add you to the Culture List.'],
  };
  function showResult(form, result, sent) {
    const away = !sent && SITE !== '';
    form.dataset.sent = sent ? 'yes' : '';
    const [title, body] = away ? AWAY_COPY[form.dataset.form] : (sent ? SENT_COPY : RESULT_COPY)[form.dataset.form];
    const rows = [];
    $$('input, select, textarea', form).forEach((c) => {
      if (c.classList.contains('hp') || c.type === 'checkbox' || !c.name) return;
      if (c.type === 'radio') { if (c.checked) rows.push([c.closest('fieldset').dataset.label, c.value]); return; }
      const v = c.value.trim();
      if (v) rows.push([labelFor(c).replace(/\s*\(optional\)\s*$/i, ''), c.type === 'date' ? new Date(v + 'T12:00:00').toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : v]);
    });
    result.innerHTML = `
      <span class="result-icon" aria-hidden="true">${away ? ICON.ne : ICON.check}</span>
      <h3 class="h3">${title}</h3>
      <p class="muted">${body}</p>
      ${rows.length ? `<dl class="summary-list">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}
      <div class="row">${away ? `<a class="btn btn-primary btn-sm" href="${SITE}/#${form.dataset.form === 'list' ? 'culture-list' : form.dataset.form}" target="_blank" rel="noopener">Open the form ${ICON.ne}</a>` : ''}<button class="btn btn-quiet btn-sm" type="button" data-reset>Start again</button>${form.dataset.form === 'list' ? '' : `<a class="btn btn-quiet btn-sm" href="#home">${ICON.left}<span>Back to home</span></a>`}</div>`;
    form.hidden = true;
    result.hidden = false;
    form.dataset.unread = result.getClientRects().length ? '' : 'yes';
    result.focus({ preventScroll: true });
    // A panel taller than the screen is shown from its top, where the message is, not from its foot.
    result.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: result.offsetHeight > innerHeight - 220 ? 'start' : 'nearest' });
    if (!RM) result.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
    $('[data-reset]', result).addEventListener('click', () => {
      clearForm(form);
      const first = $('input:not(.hp), select, textarea', form);
      if (first) first.focus();
    });
  }
  function clearForm(form) {
    form.reset();
    $$('[aria-invalid]', form).forEach((c) => c.removeAttribute('aria-invalid'));
    $$('.err', form).forEach((er) => { er.hidden = true; });
    reopen(form);
  }
  function reopen(form) {
    document.getElementById(form.dataset.result).hidden = true;
    form.hidden = false;
  }

  /* Buttons and glass catch the light where the pointer is, or where a finger lands. Only two
     custom properties change; the highlight itself is drawn in CSS. */
  const LIT = '.btn, .menu-btn, .icon-btn, .onair-chip';
  function light(e) {
    const el = e.target instanceof Element && e.target.closest(LIT);
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(0)}px`);
    el.style.setProperty('--my', `${(e.clientY - r.top).toFixed(0)}px`);
  }
  document.addEventListener('pointerdown', light, { passive: true });
  if (matchMedia('(hover: hover)').matches) document.addEventListener('pointermove', light, { passive: true });

  /* LENS. The edge of thick glass bends what is behind it. For each pane this draws a map of that bend, the size
     of the pane, with a rounded lip where the picture behind is drawn inwards, and hands it to the browser as an
     SVG filter on the pane's backdrop. The backdrop is frosted first and bent second, so the glass is frosted right
     to its rim and the bend only moves soft light. Only Chrome and Edge can filter a backdrop this way (others accept the line
     and then draw nothing, so it asks which browser this is), and only a computer has the power to spare: phones,
     Safari and Firefox keep the glass as styles.css draws it. */
  const brands = (navigator.userAgentData && navigator.userAgentData.brands) || [];
  const plainGlass = matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active), (hover: none), (max-width: 999px)');
  if (brands.some((b) => b.brand === 'Chromium') && 'ResizeObserver' in window) {
    // For each kind of pane: how wide its lip is, how far it bends, how much it blurs, and whether its frost is a
    // layer of its own in styles.css (a pane that carries words). The colour, the evening-out and the dimming are
    // --rich, --soft and --dim in styles.css.
    const BENT = { '.topbar-inner': [20, 30, 24], '.hero .onair-chip, .hero .btn-line': [14, 20, 12], '.onair-grid .show': [20, 40, 24, 1], '.doors .door': [20, 40, 24, 1] };
    const NS = 'http://www.w3.org/2000/svg';
    const make = (tag, at, into) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); into.append(n); return n; };
    const defs = make('svg', { class: 'ci-sprite', 'aria-hidden': 'true', focusable: 'false' }, document.body);
    const maps = new Map(); // size -> the picture of the bend, so panes of one size share it
    const bendMap = (w, h, r, lip) => {
      const key = [w, h, r, lip].join();
      if (maps.has(key)) return maps.get(key);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'); const img = g.createImageData(w, h); const px = img.data;
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
        // Distance in from the rounded edge, and the direction of the nearest point on it.
        const ax = x + .5 - w / 2; const ay = y + .5 - h / 2;
        const qx = Math.abs(ax) - (w / 2 - r); const qy = Math.abs(ay) - (h / 2 - r);
        let nx = 0; let ny = 0; let d;
        if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy); d = r - l; nx = qx / l; ny = qy / l; } else if (qx > qy) { d = r - qx; nx = 1; } else { d = r - qy; ny = 1; }
        const t = clamp(1 - d / lip, 0, 1); const f = d < 0 ? 0 : t * t * t;
        px[i] = 128 - nx * Math.sign(ax) * f * 127; px[i + 1] = 128 - ny * Math.sign(ay) * f * 127; px[i + 2] = 128; px[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      const url = c.toDataURL();
      maps.set(key, url);
      return url;
    };
    const panes = new Map(); let n = 0;
    const bend = (el) => {
      const p = panes.get(el); const w = Math.round(el.offsetWidth); const h = Math.round(el.offsetHeight);
      if (plainGlass.matches || !w || !h) { el.style.backdropFilter = ''; el.classList.remove('lensed'); p.size = ''; return; }
      if (p.size === `${w}x${h}`) return;
      p.size = `${w}x${h}`;
      const style = getComputedStyle(el);
      const [lip, pull, blur, layered] = p.how;
      const r = Math.min(parseFloat(style.borderTopLeftRadius) || 0, w / 2, h / 2);
      if (!p.filter) {
        p.id = `lens-${n += 1}`;
        p.filter = make('filter', { id: p.id, 'color-interpolation-filters': 'sRGB', filterUnits: 'userSpaceOnUse', x: 0, y: 0 }, defs);
        p.image = make('feImage', { x: 0, y: 0, result: 'bend', preserveAspectRatio: 'none' }, p.filter);
        p.parts = [p.filter, p.image];
        make('feDisplacementMap', { in: 'SourceGraphic', in2: 'bend', scale: pull, xChannelSelector: 'R', yChannelSelector: 'G' }, p.filter);
      }
      for (const part of p.parts) { part.setAttribute('width', w); part.setAttribute('height', h); }
      p.image.setAttribute('href', bendMap(w, h, Math.round(r), Math.min(lip, h / 2)));
      el.style.backdropFilter = `blur(${blur}px) url(#${p.id}) saturate(var(--rich, 150%)) contrast(var(--soft, 1)) brightness(var(--dim, .8))`;
      el.classList.toggle('lensed', !!layered);
    };
    const watch = new ResizeObserver((list) => list.forEach((e) => bend(e.target)));
    const lens = () => { for (const sel in BENT) $$(sel).forEach((el) => { if (!panes.has(el)) { panes.set(el, { how: BENT[sel], size: '' }); watch.observe(el); } }); };
    plainGlass.addEventListener('change', () => panes.forEach((p, el) => { p.size = ''; bend(el); }));
    ('requestIdleCallback' in window ? requestIdleCallback : setTimeout)(lens);
  }

  /* Copy buttons: immediate status feedback, with a select-the-text fallback. */
  const copyRest = new WeakMap(); // button -> its resting label and the timer that brings it back
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    const key = b.dataset.copy;
    const srcEl = key === 'url' ? null : document.getElementById(key);
    const text = key === 'url' ? (pageUrl() || location.href) : srcEl.textContent.trim();
    const label = $('span', b);
    // The resting label is read once. Read on every press, a second press caught "Copied" as the
    // label to go back to, and the button said "Copied" for good.
    if (!copyRest.has(b)) copyRest.set(b, { text: label ? label.textContent : '', timer: 0 });
    const rest = copyRest.get(b);
    const done = (msg) => { if (!label) return; label.textContent = msg; clearTimeout(rest.timer); rest.timer = setTimeout(() => { label.textContent = rest.text; }, 1800); };
    // Where the Clipboard API is refused (some framed previews), select the text and try the older
    // copy command. If that fails too, the text stays selected, and the label says so in words that
    // suit a phone as well as a keyboard.
    const fallback = () => {
      if (!srcEl) { done('Copy from the address bar'); return; }
      const r = document.createRange(); r.selectNodeContents(srcEl);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      let copied = false;
      try { copied = document.execCommand('copy'); } catch (_) { copied = false; }
      if (copied) { sel.removeAllRanges(); done('Copied'); } else done('Selected. Now copy it');
    };
    try {
      navigator.clipboard.writeText(text).then(() => done('Copied'), fallback);
    } catch (_) { fallback(); }
  });

  $('#year').textContent = String(new Date().getFullYear());

  /* Share. A real address exists only once the file is hosted (or a canonical
     link is set); a framed preview or a file opened from a phone has none. */
  function pageUrl() {
    const canonical = $('link[rel="canonical"]');
    if (canonical) return canonical.href.split('#')[0] + here();
    if (window.top !== window.self || !/^https?:$/.test(location.protocol)) return null;
    return location.href;
  }
  function shareHref() {
    const url = pageUrl();
    return url ? 'https://wa.me/?text=' + encodeURIComponent(`${document.title} ${url}`) : null;
  }
  /* The share links carry the page's title and address, so they are rebuilt each time the page changes:
     a story is drawn before its title is set, and the footer's link was otherwise fixed at the first page.
     A long press or "open in new tab" uses the link as it stands, without the click handler below. */
  function refreshShare() {
    const href = shareHref();
    if (href) $$('#share-link, [data-share]').forEach((a) => { a.href = href; });
  }
  function shareLabel() { return navigator.share ? 'Share' : 'Share on WhatsApp'; }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('#share-link, [data-share]');
    if (!a) return;
    const url = pageUrl();
    if (!url) { e.preventDefault(); return; }
    a.href = shareHref();
    if (navigator.share) {
      e.preventDefault();
      navigator.share({ title: document.title, text: $('meta[name="description"]').content, url }).catch(() => {});
    }
  });
  const shareLink = $('#share-link');
  if (pageUrl()) {
    shareLink.href = shareHref();
    $('span', shareLink).textContent = shareLabel();
    shareLink.hidden = false;
  }

  /* Start. On a slow connection this script arrives long after the first screen is up. By then the head of
     the page has let the sections show without their entrance, and may have told the visitor that the menu
     or a page will open when the site is ready. What has been on screen stays as it is, the visitor stays
     where they are unless they asked to go somewhere, and what they asked for now opens. */
  clearTimeout(boot.timer);
  clearInterval(boot.watch);
  const late = root.classList.contains('waiting');
  if (late) {
    const foot = window.innerHeight;
    $$('.rv, .board, .unveil').forEach((el) => {
      if (el.getClientRects().length && el.getBoundingClientRect().top < foot) { el.classList.add('in', 'seen'); revealSeen.add(el); }
    });
    root.classList.add('snap');
    root.classList.remove('waiting');
    root.getBoundingClientRect(); // the change is applied before the fades are allowed back
    root.classList.remove('snap');
  }
  const went = !!boot.link; // a link to another page was pressed while the site was arriving
  // Home has been on screen all this time, so a move to another page now is a move from Home: top of the page, title in focus.
  if (late || went) { current = pages.home; firstRender = false; }
  render(false, false, late && !went && resolve().page === 'home');
  if (!late) revealHero();
  boot.ready = true;
  root.classList.add('ready');
  // Reloaded with a photograph open: it is closed now, so its step for the Back button goes too.
  const spare = () => { if (history.state && history.state.lb && !lb.open) { lbStep = true; history.back(); } };
  if (document.readyState === 'complete') spare(); else window.addEventListener('load', () => setTimeout(spare, 0), { once: true });
  const waitNote = $('#wait-note');
  if (waitNote) waitNote.textContent = '';
  if (boot.ask === 'menu') openMenu();
  // When the file has finished arriving the browser makes its own jump to the address, and drops the focus as
  // it does. Whatever was given the focus just now (the new page's title, or the menu) gets it back.
  const landed = document.activeElement;
  if ((late || went) && landed && landed !== document.body && document.readyState !== 'complete') {
    window.addEventListener('load', () => { if (document.activeElement === document.body && landed.isConnected) landed.focus({ preventScroll: true }); }, { once: true });
  }
})();
