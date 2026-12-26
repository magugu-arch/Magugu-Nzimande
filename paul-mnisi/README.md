# Paul Mnisi — website

The personal website for **Paul Mnisi**, South African broadcaster, host, producer
and DJ, presenter of *The Drive Connection* on Radio 2000. Positioned as **The
Culture Connector**: the stories that shaped South African culture, and the people
making what comes next.

This replaces the earlier site. The old stage name is gone everywhere,
including the page copy, metadata, structured data, file names and image alt text.
Paul is not to be called that any more.

- **Hosting on Hostinger:** [DEPLOY.md](DEPLOY.md). The `hosted/` folder is the site for
  a web address, with the server's part (security headers, form sending, 404 page).
- **Website:** `Paul_Mnisi_Website.html`, about 8 MB. One self-contained file with
  every font, image and script inside it. It opens offline from email, WhatsApp, a
  phone's Files app or a USB stick, and can be uploaded to any host as `index.html`.
- **Link-preview image:** `paul-mnisi-share.jpg` (1200 × 630), used by WhatsApp,
  LinkedIn, X and Facebook when the site link is shared.
- **Source:** `src/`

## What's in it

| Page | What it does |
| --- | --- |
| **Home** | A cover: Paul's signature writes itself beside his portrait, with an on-air light, the running order of six planned formats, three ways into the work, the latest stories, the Mnisi We Mvula music, events and the Culture List sign-up. |
| **On air** | Where to hear Paul this week. The light comes on while *The Drive Connection* (weekdays 15:00–18:00) is live, in South African time, whatever the visitor's time zone. *Space and Time* is shown as past episodes. |
| **Stories** | The Culture Files, The Origins and The Next Voice, with filters, and a full story page. The six stories are examples marked "Coming soon", to be replaced as the first episodes are recorded. |
| **Music** | Mnisi We Mvula: the Azanian Pulse albums, the remixes, the musicians he has played with and the stages, with a link to book a DJ set. |
| **About** | Paul's story from his first broadcast in 1995 to now, a departures board of international stages, awards, and the people he has shared a stage with. |
| **Book Paul** | Services and an enquiry form that offers each of them, plus *Something else*. `#book-dj` and `#book-voice` open the form with the service already chosen. |
| **Partner** | The six formats for brands and institutions, and a partnership enquiry form. |
| **Gallery, Press kit, Contact, Events, Policies** | Lightbox gallery, short and long bios with copy buttons, a fact file, socials, contact form, and privacy, cookie, terms and accessibility notes. |

**The way home.** Besides the logo in the bar, every page other than Home opens with a **‹ Home**
link above its title (story pages start their trail with *Home*), ends with a **Back to home**
button in the footer, and the booking, partnership and contact forms offer **Back to home** once
an enquiry is sent. The footer button is hidden on Home itself; without scripts it returns to the
top of the long page.

It works with a keyboard and a screen reader, respects reduced motion and higher
contrast settings, and prints cleanly. It follows Reduce Transparency too, in browsers
that pass that setting on to websites (Chrome and Edge do; at the time of writing Safari
and Firefox do not, so there the glass stays as designed). Every page passes
html-validate and an axe-core check against WCAG 2.2 AA, with scripts on and off.
Text set over a photograph is measured separately, against the picture behind it: small
text clears 4.5:1, and headlines 3:1, on phones, tablets and desktops. On a phone held sideways the menu shows
all eight pages at once, in two columns. Back and Forward return to the place the
visitor left on each page, so a half-filled form is still in view after a look at the
privacy notice; a link followed in the page opens the next page at the top. An address
typed by hand opens at the top too, or at its section, in browsers that tell a page
which kind of move it is (Chrome and Edge do, and so does the current WebKit that
Safari is built on); in a browser that does not, a typed address for a page already
seen reopens it where it was left.

The pages were also run in WebKit, the engine family behind Safari, and in Firefox, at
phone and desktop widths: every page, the menu, the photo viewer, the forms, and Back and
Forward. The WebKit run uses WebKit on Linux, which is close to Safari but is not Safari
itself, so a look on a real iPhone is still worth five minutes before launch. Open the
hosted address (or the artifact link) in Safari, then in Chrome on an Android phone, and
check:

1. Home: the signature writes itself, the photograph fills the screen, and the bar at the
   top and the dock at the foot sit clear of the notch and the home indicator.
2. **Menu** opens and closes, and a page chosen from it opens at its top.
3. On Stories, the series chips scroll sideways with a finger and the pill follows.
4. A photo in the Gallery opens full screen, swipes to the next, and closes with Back.
5. On Book, tapping a field does not zoom the page, and the keyboard does not hide the
   field being typed in.
6. On Contact, the Instagram and X links open Paul's profiles (two underscores).
7. Turn the phone sideways once: nothing runs off the screen, the cover shows Paul from the beret to the
   beads on his wrist with the words below him, and a Gallery photo fills the height.

In a Windows high-contrast theme (or any setting that swaps in the visitor's own colours)
the glass becomes plain solid surfaces with drawn edges, in those colours. The filter in
use takes the theme's selection colours, a form field in use gets a solid ring, the logo
and the small drawn marks take the colour of the text around them, and on a phone the
cover photograph ends above the logo instead of fading out behind it. This was checked with
a dark and a light theme in Chrome's emulation of that setting, not on a Windows machine.

On a slow connection the first screen is up long before the whole file has arrived: the
script that runs the site comes last, after the photographs. Until it arrives, the sections
show without their entrance, and a press on **Menu**, on a link to another page or on a form's
button gets a short line under the bar saying that the site is still loading. The menu or the
page then opens by itself when it is ready, and nobody is moved who did not ask to be. If the
script never arrives, cannot run, or the connection goes quiet for half a minute, the page
becomes the plain version that needs no script, with a line asking for a reload if part of
the file is missing. This was checked in Chrome, WebKit and Firefox, with the file sent at a
fixed slow speed and with the connection cut part-way, not over a real mobile network.
Measured on an emulated mid-range phone (processor slowed four times) over slow mobile data
(1.6 Mbit/s): the bar is up at about 2 seconds, the cover photograph at about 3 and its words
at about 3.5; the whole 8 MB file takes about 41 seconds, and only then is everything
running. Over ordinary 4G (9 Mbit/s) the whole file takes about 7.9 seconds. The cover's words
come before its photograph in the file, so they do not wait for the picture to arrive.
Scrolling stayed at full speed on the slowed processor. The hosted version (see *Hosting*
under Before launch) costs 0.8 MB to open instead of 8: on the same slow connection the
whole cover, words and photograph, shows at about 2.5 seconds and the site is running at
about 3.5; over ordinary 4G, at about 0.8 and 1 second.

On a phone, a link reached with the keyboard is scrolled clear of the dock at the foot of the
screen. The dock stands down on short screens (a phone held sideways, or a desktop browser
zoomed to 400%), where it and the top bar took half the height, and on a screen that is
narrow as well as short the menu lists its pages in one column. With the browser's text at
two and a half times its usual size on a phone, or a phone's page zoom at 200%, no words run
off the side of the screen and nothing scrolls sideways; at normal sizes the layout is
unchanged. On a computer the page links in the top bar fold into **Menu** when large text
leaves them no room. At three times the usual text size on a phone, some pages scroll
sideways by a few pixels.

## Opening it on a phone or from WhatsApp

Send the file as a **Document** in WhatsApp, not as a photo, so it arrives whole.

- **iPhone.** Tapping the file in WhatsApp, Mail, Files or a chat app opens it in a viewer
  that shows web pages without running scripts, and some of them refuse embedded font
  files too. The file is built for that: every page appears in turn as one long page,
  and every photograph is written into its own image tag. **Menu** opens the same glass sheet
  as on the site, a press on any link opens that page on its own, and a photograph on the
  Gallery page opens to the whole screen. None of that needs a script or follows a link: many
  of these viewers do nothing when a link is pressed, or put the app's own page in place of
  the site, so each link has a label over it that ticks a hidden radio button, and the style
  sheet shows the page that belongs to it (`src/views.py`). With scripts off, once a tap has
  opened a page on its own, change page by tapping: pressing Enter on a link changes the
  address but not the page on show.
  The lettering is in the file twice: as fonts, and drawn as shapes for viewers that
  refuse fonts (`src/svgfonts.py`). Links to other sites do not ask for a new tab until a
  script runs, because some viewers ignore a link that asks. The gallery shows its photographs as a grid, and the
  three series stand in for the story cards. The things that need scripts
  (filters, lightbox, forms, copy buttons, the on-air light) are hidden in that view.
  Where a form would be, a card has a button to the same form on paulmnisi.com. In a
  browser the file shows its forms, with a line above each that leads to the one that sends.
- **Inside another app's frame.** Where a viewer does run scripts but the page has no address
  of its own (`about:srcdoc`, `blob:`), or turns down a change of address, the site keeps track
  of the page itself (see the router in `src/app.js`), so links, Back and Forward still work.
- **Old mode.** Some viewers drop the file's first line (`<!doctype html>`). The browser then lays the page
  out by its oldest rules, and Safari takes a height of 100% to mean the height of the screen, which blew
  photographs up to several times their size. So a photograph in a `.media` frame is pinned to the frame's
  edges, not sized as a share of it. Test a layout change with that line removed as well as with it.
- **Android.** Opening the file in Chrome or another browser gives the full site. A
  plain HTML viewer shows the same long page as the iPhone.
- **The full site** (one page at a time, the menu panel, forms) needs a browser that
  runs scripts: a desktop browser, Chrome on Android, or the hosted address once the
  site is live.
- **Mac.** Double-clicking the file opens the full site in Safari or Chrome; pressing the
  space bar on it in Finder or Mail shows the same long page as the iPhone.
- **What travels with it.** The file holds its photographs, fonts, title, description and
  home-screen icons inside itself, so nothing is lost when it is forwarded on its own.
- **Link previews** (the picture card under a link) appear in WhatsApp only for a web
  address: WhatsApp fetches the preview picture from that address and never reads one from
  a file. A file sent as a Document shows as a file card with its name and size. So the
  preview needs a web address. The file names the website's own share picture in full
  (`SITE_URL` in `src/build.py`), so the card works wherever the file is put online. The
  picture is deliberately not stored inside the file: it would sit ahead of the page and
  hold back the first screen by about two seconds on slow mobile data, for no gain. See
  *Share image and address* under Before launch.

## Build

```bash
cd paul-mnisi/src
python3 build.py          # writes ../Paul_Mnisi_Website.html and ../hosted/ (needs Pillow)
node make_assets.mjs      # only after a design change: icons and the share image (needs Playwright and Python 3)
```

Edit `head.html`, `body.html`, `styles.css` and `app.js`, then run `build.py`. It
builds the page twice from the same templates: the single file for sharing, and the
`hosted/` folder for the web address, where the photographs, icons and manifest are files
beside the page, each named with a fingerprint of its contents (`?v=...`) so it can be
cached for a year. The build also copies the server files from `src/server/` into
`hosted/` and writes its `.htaccess` (and `htaccess.txt`, the same text under a name that is not hidden,
from which `index.php` restores a missing or old `.htaccess`), with a Content-Security-Policy that names the page's
scripts by their hashes, and `404.html`. Never edit either output by hand; both are rebuilt each time. The
build stops if any template placeholder is left unfilled, if a photograph's file is not
the size `IMAGES` declares for it, or if `app.js` names a photograph that is not in
`IMAGES`. `app.js` is valid JavaScript
before it is built (its two build-time values are marker comments beside empty objects),
so the repository's lint check on GitHub can read it. Photographs are in
`src/assets/`, with their sizes and alt text in `IMAGES` in `build.py`. The build
writes each photograph into every image tag that shows it, so phone previews that run
no scripts still show it; the script reuses those for the gallery and story pages.
Body ids match the link addresses (`#music`, `#now`, `#on-air`), so links work with
scripts off too. Keep them matched when adding a page or section. The `claude:search`
line straight after the title in `head.html` describes the page for the hosted preview;
keep it there, and update it if the site's purpose or look changes.

The cover photograph has a second copy for upright screens and phones held sideways, `paul-mnisi-home-hero-tall.webp`, which goes
on softly below Paul's hand so it can fade out under the signature. If the cover photograph is replaced,
run `python3 upright.py` in `src/` before `build.py`.

## Identity

The site follows Paul's corporate identity (C.I.) board of December 2026. It replaces the
earlier *Paul Mnisi · We Mvula* identity on every page. The board itself is not stored in this
repository; every mark is redrawn as vector artwork in `src/brand.py`, and the signature's
outlines, traced from the board, are in `src/brand/signature.json`.

- **The idea: the board's own colours, whole.** Each section stands on one flat colour from edge to
  edge: ink, cream, orange, ochre, green or wine (the C.I. red in shade, `#982221`). A page opens on
  its own colour: Stories wine, Music orange, About and Partner green, Events ochre, Book wine. A soft
  light falls across each from one corner (`--glow`), so a large field never looks flat. One colour at a time, with open space around the words, is what keeps it calm. Glass is used only where
  there is a photograph behind it.
- **How a section takes its colour.** Put `f-ink`, `f-cream`, `f-orange`, `f-ochre`, `f-green` or
  `f-wine` on it. The class sets every colour inside it: headline, text, label, the turn of phrase,
  lines, cards, fields and buttons (*Colour fields* in `styles.css`). Nothing inside a section names a
  colour of its own, so a section can change field by changing one word.
- **The beadwork down the left** is on every page, as on the board's invitation, poster and stage
  backdrop: rows of small glass beads in zigzags of the C.I. colours, with a folded edge. `beads.py`
  draws it bead by bead into two repeating pictures, `scenes/beads-wide.webp` and `beads-slim.webp`.
  It is fixed to the window, so it stays while the page moves, and it passes under the glass bar.
  `--beads` in `styles.css` sets its width: 96 px on a wide screen, 26 px on a phone.
- **Two scenes**: strands of beads behind the three doors on Home, and the sky at dusk that closes
  every page. Both were made as pictures in December 2026 and show no real place.
- **The marks, and where each one goes.**
  - *Primary badge* (the woven name between two bead strips): the foot of every page.
  - *The same badge, small*, with fewer and larger beads: the top bar and the menu.
  - *Signature*: the Home cover, the link preview, and the Live Performance banner on the Music page.
  - *PM monogram*: the tile that closes the gallery grid; its letters alone, on black, for the
    app and browser icons.
- **The cover** is one photograph across the whole screen, with the signature and the opening words on
  the wall beside Paul. On phones and small tablets the portrait goes on top.
- **The signature writes itself** on first load, stroke after stroke, then the brush line is
  drawn and the three rays go up. With Reduce Motion on, it fades in over 300 ms instead.
- **Colour.** Orange `#E75B22`, yellow `#E9A832`, black `#171512`, cream `#F5EBDD`, green
  `#174A38` and red `#B52B2A`. Orange is the main button, except on orange and ochre sections, where
  it is ink. The turn of phrase in a headline takes the field's own second colour: ochre on ink, green
  and wine, cream on orange, red on cream, oxblood on ochre.
- **Shades worked from the palette**, only where type would be hard to read in the flat colour: burnt
  orange `#A93C0E` for labels on cream, a paler orange for labels on ink, a lighter ochre for labels on
  green and wine.
- **Type.** **Playfair Display**, the headline face of the C.I. board, for headlines, quotes and
  figures: weight 520 at large sizes, 570 on small titles, so both look the same strength. The copy
  here is trimmed to the letters the site uses, and the font's licence keeps its name for the
  untouched file, so in the code it is called *PM Headline*.
  **Figtree** for everything else, from Medium (500) to ExtraBold (800). It was the clearest at small
  sizes of ten faces set side by side, and its round letters stay close to the board's Montserrat. To
  go back, put the Montserrat file in `src/fonts/`, name it in `font_faces()` in `build.py`, and change
  `--font-body` and `--font-label` in `styles.css`. Running text is 19 px and small text 18 px. Nothing
  is lighter than 500 or smaller than 13 px, and labels are in sentence case. Both faces are under the
  SIL Open Font License; the licences are in `src/fonts/`.
- **Lines.** Lists and tables are separated by hairlines and space, not boxes.
- *Mnisi We Mvula* stays in the text as the name of Paul's music project. The Music page's
  caption no longer describes the old monogram.
- **Typographer's quotes.** `build.py` turns straight quotes and apostrophes in the page
  text into curly ones (*don’t*, *Paul’s*). In Playfair Display, straight marks look like typewriter
  ticks. Attributes and scripts are left as written. Safari also hangs quotation marks
  outside the text edge.

## Glass

One material, in the manner of Apple's Liquid Glass: a clear, frosted pane with one C.I. colour in it.
It blurs what lies behind it, keeps that picture's colours and light, and catches light along its rim.
The frost is even and runs right to the rim: nothing behind a pane shows sharp, anywhere on it. What comes
through is soft light and colour, never a shape.
It is used only over a photograph, because over a flat colour there is nothing to see through it.

- **Coloured panes** hold the on-air cards over the studio and the three doors over the bead strands.
  Side by side they run ember, honey and emerald, all with light words, and the show that is on air
  turns red. The colour (`--tint`) is an even wash through the whole pane, a little deeper towards the
  foot. `--wash` sets how strong it is, and `--veil` is a thin smoke under it that keeps the pane calm.
- **Keeping words readable on clear glass.** Two settings do it, both in `styles.css`. `--soft` evens out
  the picture behind the frost: bright spots calm down and shadows lift, as real frosted glass does.
  `--dim` turns the picture down, and is lower for the panes that stand in front of something bright
  (the lamp, the white room). `--frosting` is how strongly the glass blurs, and `--rich` how much of the
  picture's colour it keeps. After any change, or a new photograph, check the contrast again with the
  brightest part of the picture behind the words.
- **Check glass in a browser that draws it as a phone does.** The plain headless test browser composites in
  software, and its blur goes thin along the right and bottom of every pane, which a real device never
  shows. Start it with hardware-style compositing (ANGLE on SwiftShader, new headless) before judging an edge.
- **Studio lights.** Behind the on-air panes, three soft lights in orange, gold and green are laid over the
  photograph (`.cinema .scene-media::after`), so the glass has something to hold.
- **The frost** is a very fine, faint grain (`frost()` in `beads.py`, `--frost` in `head.html`) laid over
  every pane. It should be felt, not seen: if it reads as speckle on a phone, it is too strong.
- **Arriving.** A pane rises as clear glass, then its frost, its rim and its words clear one by one. It never
  fades as a whole: while a pane is fading, a browser cannot frost what is behind it.
- **On a phone or tablet** the panes are real glass too. The photograph stands still behind the section
  while the panes slide over it, so each one changes as it passes the light.
- **On a flat colour** (biographies, current work, the empty events list) the card is solid, a step
  lighter than the section.
- **Captions on photographs** (the three story tiles, the note on the player) are frosted bands that sit
  flush with the foot of the picture, edge to edge, with one lit line along the top. They are not set
  in from the edge: a thin strip of sharp picture around a frosted plate reads as a fault.
- **The bend at the edge.** In Chrome and Edge on a computer, the rim also refracts what is
  behind it, as thick glass does (*LENS* in `app.js`). Other browsers and phones have the same
  glass without the bend. In a scrolling test the typical frame took the same time as before (16.7 ms).
- **The bar and the dock take their tone from the page**, as Apple's do: smoked glass with light words
  over the dark sections and the photographs, milk glass with dark words over cream, orange and ochre
  (*tone* in `app.js` sets `.on-light`). The bar is held off the edges of the screen and reaches out over
  the beads, so they colour its left-hand end.
- **The menu** is a thicker sheet of the same glass that grows down out of the bar, with the
  same edges and corners. *Close* lands exactly where *Menu* was. On a phone you can still
  throw the menu back up.
- **The phone dock**, the story and gallery filters, the on-air chip and the lightbox controls
  are glass too. Each has a fine lit rim, brightest at the top left. The selected filter is
  orange.
- **Room under the dock.** On phones and tablets the footer ends with extra space, so the
  closing badge scrolls clear of the dock. The form pages, which have no dock, keep the
  plain footer, and so do screens under 481px tall, where the dock stands down. That rule has to stay after the footer's own padding in `styles.css`; put
  before it, it does nothing and the dock covers the badge.
- **Buttons.** One shape: a capsule in sentence case. The main action (*Enter the stories*, *Book
  Paul* in the menu and the footer, the form buttons) is orange with black lettering, or ink on an orange or ochre section. Every
  other button is outlined or clear. *Book Paul* in the top bar is ochre.
- **Light follows the pointer.** A soft highlight moves with the pointer across the buttons and
  the glass. On a phone it appears where the finger lands.
- **Forms.** Fields are white wells on cream, with an edge that darkens when in use. The booking
  choices fill when chosen.
- **The footer actions** stand as one even column of full-width buttons on a phone, each on
  one line (on a very narrow layout, a button may take two).
- Glass becomes solid when Reduce Transparency is on (in the browsers that report it,
  see above), when printing, and in a browser that cannot blur what lies behind the glass
  (Opera Mini and some older Android browsers), where the page's own text would otherwise
  show straight through the bar, the dock and the menu. With Increase
  Contrast on it becomes solid with a clear outline, and with Reduce Motion on the dock fades
  in instead of rising.
- **The dock is out of reach while it is out of sight.** Before it has risen, and with
  scripts off, its two buttons are hidden outright, so the Tab key never stops on something
  nobody can see.

## Photography

- **The concept set.** Twenty-seven pictures, made in December 2026 at 2K from photographs
  Paul supplied, so they follow how he looks and dresses: berets and beanies in green, red
  and black, bucket hats and flat caps, embroidered and woven tops, patterned knitwear,
  bracelets, an ankh pendant and a printed T-shirt. Twenty-six show Paul; the twenty-seventh is an empty theatre
  stage. They replace the earlier set of fifteen, under the same file names where a picture
  took over an existing place. Each is kept at the size it was made at (2688 × 1520;
  1792 × 2240 for the portraits; 1520 × 2688 for the vertical promo), so it stays sharp on
  high-density screens, in the full-width bands and in the gallery lightbox. The dark, smooth
  pictures are saved at higher quality so their shadows do not band.
- **They are not photographs of real events.** The scenes and every guest in them are
  invented. Paul's own photographs are not stored in this repository, and neither is the
  earlier site's "RP" logo: it belonged to the name Paul has retired.
- **One picture, one place.** No picture appears twice across the pages and stories, and the
  gallery shows each one once. `check_sources` in `build.py` stops the build if a picture is
  repeated, is missing from the gallery, or is on no page.
- **Link preview.** `paul-mnisi-share.jpg` is made from `paul-mnisi-culture-connector`: Paul in
  a green beret and a woven kente shirt. Rebuild it with `make_assets.mjs` if that picture changes.
- **The home cover.** Paul wears what he wore in one of his own photographs: the green beret,
  the white T-shirt with its printed line drawing, the neck cord and three bracelets. The
  shades in `styles.css` (`.hero-home .hero-shade`) stop short of the print and the beads. On
  phones and tablets the picture is cropped from the beret to the bracelets and the words start
  below the T-shirt, so nothing sits on the print (`--pic` sets the picture's height).
- **Crops follow the faces.** Each placement's focal point (in `body.html`, and `pos` in
  `STORIES` and `GALLERY` in `app.js`) is set to where Paul is in that picture. The photo viewer
  opens from the same crop. Recheck them if a photograph is replaced with one framed differently.
- Every other photograph's crop is the `x% y%` in its `{{PIC:…}}` token (`body.html`) or its `pos` (`app.js`). Where a
  frame changes shape with the screen, the style sheet moves the crop too: `.spread-media`, `.split .on-talk` and
  `.on-table`, `.pillar .on-voices`. The rule they keep: at every width from 320 to 2560 a head, hat and all, is whole
  in its frame, clear of the glass panel under it, and a second person is either whole or not in the picture at all.
- On the two cover photographs (Home and Contact) the hat must also stand clear of the menu bar. `--under-bar` in
  `styles.css` says where a hat may start, and the photograph is placed from it. On a window wider than 17:10 the Home
  cover shows the whole photograph at the right instead of cropping it.
- **Five studio still lifes** (no faces in frame) set the atmosphere where a page had
  no photograph of its own:

  | Image | Where |
  | --- | --- |
  | `studio-microphone` | Home, behind the *On air* heading |
  | `tonearm-closeup` | Home, the music section |
  | `listening-still-life` | Stories, beside the page title |
  | `analogue-studio` | Music, a full-width band before the liner notes |
  | `reel-to-reel-archive` | About, beside the career timeline |

  All five also sit in the gallery under *Studio*.
- **Gallery order is the layout.** The order of `GALLERY` in `app.js` makes every
  filter close into full rows; recheck the grid after adding or moving a photograph.
- Photographs develop in as their section scrolls into view (opacity and scale only).
  With Reduce Motion on, and in print, they are simply there.
- **Words over photographs.** The home page's photo cards and the story player carry a
  shade tied to the words themselves (`.pillar-copy::before`, `.player-note::before` in
  `styles.css`), not to a fixed share of the picture. However many lines the copy wraps
  to, the label above the title stays readable and the face above it stays in the light.
  On a phone the player's note sits under its picture, because over it the note covered faces.
  Recheck the contrast if a photograph is replaced with a brighter one.

## Before launch

### Inputs needed from Paul or the team

1. **Pictures: approved by the client on 23 December 2026.** The captions are plain titles. The
   site does not say how the pictures were made (the owner's choice, 26 December 2026), but the Gallery
   still says that the scenes and guests are staged, not real events: keep that line, and never caption
   one as a real event or a real guest. The one photograph from Paul's official profile was too small
   (508 × 326) to use sharply; ask for the original high-resolution file if Paul wants a real portrait
   on the Press page (same file names in `src/assets/`, sizes in `build.py`, then rebuild).
2. **Social links.** Paul's handles have two underscores: Instagram `@mnisi__wemvula`
   (profile name "Paul Mnisi", broadcaster bio) and X `@Mnisi__weMvula` (bio "Broadcaster
   @Radio2000_ZA"; Radio 2000's own account tags it on The Drive Connection posts). Earlier
   drafts linked one-underscore handles, which are not the profiles found. In most typefaces the two
   underscores run into one line, so the page spaces them slightly (`.uu` in `styles.css`);
   copied text is still the exact handle. The YouTube links go to the *House of Sankofa*
   playlist on The Hustlers Corner SA Podcast channel, DJ Sbu's channel. Its nine episodes,
   and a tenth found by searching the channel (Dr Tu Nokwe), say "House of Sankofa" and
   were published from 6 October to 22 December 2022, about weekly. Read on
   9 December 2026, the channel posts almost daily but has published no House of Sankofa
   episode since. The House of Sankofa channel named in the descriptions
   (`youtube.com/channel/UCoIYWYAXFQElox2-ahEnCBA`) no longer opens (other channels open by
   the same kind of address), `@HouseOfSankofa` does not exist, and Vision View's House of
   Sankofa page (watch.visionview.tv) fails for every visitor with a Cloudflare error. The
   latest sign of it found is a post of Paul's on X tagged #HouseofSankofa, on 19 September
   2024. So the site treats it as a 2022 series, as Space and Time is treated as past work:
   "Podcast · past episodes" on its card, a 2022 entry in the timeline, "His 2022 podcast"
   in the short bio, and "2022 episodes" in the ticker. If a new season is being made,
   send its address and put it back in the timeline's Now entry. The copy follows Paul's
   profile, which says he hosts it; one episode's title names DJ Sbu beside Paul. If DJ Sbu
   co-hosts and Paul wants him credited, add "with DJ Sbu" to the timeline entry, both bios
   and the press facts in `body.html`. There is no Facebook link: no official
   page could be confirmed, and the earlier link, a Facebook search, showed logged-out
   desktop visitors an error page (HTTP 400). `facebook.com/paulweMvula` is a candidate, but
   Facebook would not show it without a login, and a web search finds only other people
   named Mnisi WeMvula. Once Paul sends his page's address, add it beside Instagram and X
   in the two `socials` lists and the footer's Follow list in `body.html`, and to `sameAs`
   in `head.html`.
3. **Schedule.** Radio 2000's Shows page, read on 9 December 2026, lists *The Drive
   Connection* on weekdays from 15:00 to 18:00 with Paul, Lonwabo Miso and Isaac Gampu, and
   no *Space and Time*: Saturday from 12:00 to 15:00 is now another presenter's show. The
   site therefore gives The Drive Connection as Paul's show, and Space and Time as past
   episodes on Radio 2000's podcast page; the on-air light follows the weekday show only
   (`SHOWS` in `app.js`); its podcast feed (below) stops in March 2026 too. Put Space and
   Time back in `SHOWS` (and on its card) if it returns. Each show's link goes to its own page on radio2000.co.za,
   and the About page's link to his presenter page there ("Meet Paul Mnisi", which lists
   The Drive Connection, Monday to Friday, 15:00 to 18:00); all three were opened and name
   Paul. The presenter page is also in the page's search-engine data (`sameAs` in
   `head.html`). Space and Time's last episodes on its podcast feed (omny.fm) date from
   March 2026; The Drive Connection's run to the day before this check. The timeline
   follows the SABC's own line-up statements: from 1 April 2022 (statement of 31 March
   2022) Paul presented *Classic Society* on Fridays 19:00 to 22:00, *Space and Time* on
   Saturdays 12:00 to 15:00 and *Indaba Ye Ngoma* on Sundays 22:00 to 00:00; from
   1 April 2023 (statement of 30 March 2023) he took over the weekday afternoon drive with
   The Drive Connection, 15:00 to 18:00, and kept Space and Time. His profile's "2023"
   was the year of The Drive Connection, not of his start at the station. The SABC billed
   the Sunday show as *Indaba Ye Ngoma*; the site keeps *Indaba Yengoma*, the spelling in
   Paul's own profile and the standard conjunctive isiZulu form. Radio 2000's site no
   longer lists the show. If Paul prefers the station's billing, change it in the timeline
   and the long bio in `body.html`.
4. **Pukkelpop.** The profile places it in Brussels. The festival is held in Hasselt,
   so the site gives the country (Belgium) only. Confirm the city.
5. **Spellings.** These names were corrected from the profile: Zim Ngqawana, Pops
   Mohamed, Sibongile Khumalo, Vinolia Mashego, Würzburg. The 2002 film is given as
   *A Lion's Trail*; the profile has "The Lion's Trial". The Power FM breakfast show is
   given as the profile spells it, "Powerburo"; confirm the name. Check they all match
   what Paul wants.
6. **Approval.** Paul to sign off the copy, the timeline, the services and the
   formats. The six formats on Home are marked "Planned" (the owner's choice, 26 December 2026): give a
   format its days again only once it runs. The six story titles and summaries are invented examples, shown as "Coming soon":
   replace them with the real episodes, in `STORIES` in `src/app.js`.
7. **Identity check.** Ask whoever designed the C.I. board for the original logo files. The marks
   here are redrawn from the picture of the board, so compare them with the originals, or swap
   those in through `src/brand.py`. Ask them to approve the changes listed under *Identity*: the
   small cuts, the shades worked from the palette, and Figtree in place of
   Montserrat.

### Technical steps

1. **Forms.** On Hostinger the booking, partner, contact and Culture List forms are sent
   by `contact.php`, which emails each one to the addresses in the server's settings file
   (see [DEPLOY.md](DEPLOY.md)). Until that file is in place they
   say honestly that nothing was sent; in the single file each leads to the same form on
   the website. A Culture List sign-up goes to the team, who add it
   to the mailing tool. Test each form with a password manager and the browser's autofill
   switched on: each has a hidden anti-spam field (`name="website"`), and a form does
   nothing if that field is filled.
2. **Search engines.** Open since December 2026, on paulmnisi.com only: there `index.php`
   changes the page's robots tag, and `robots.txt` and `sitemap.xml` follow. The single file and
   any other address stay out. `'hide_from_search' => true` in the settings file closes the site again.
3. **Share image and address.** On Hostinger, `index.php` fills in the full `https://`
   address of `paul-mnisi-share.jpg`, `og:url` and `<link rel="canonical">` from the
   address the site is on, so `head.html` needs no edit. The single file carries
   paulmnisi.com in the same places; change `SITE_URL` in `src/build.py` if the domain changes.
4. **Policies.** The privacy, cookie, terms and accessibility notes describe what the site does, but no
   lawyer has read them. They still lack an Information Officer's name and set retention periods.
5. **Hosting.** For Hostinger, follow [DEPLOY.md](DEPLOY.md): the plan and server location,
   the settings file, SSL, the CDN, uploading the contents of `hosted/` (its `.htaccess`,
   PHP files and `img/` included), and the checks after each upload. That
   page is the same site as the single file, made for a web address: each photograph is its
   own file, fetched only as the visitor nears it, so opening Home costs 0.8 MB rather than
   8 MB, and the site is running about twelve times sooner on slow mobile data and eight times
   sooner on ordinary 4G. The cover photograph
   is named at the top of the page so it arrives with the words. With all its photographs
   in, every page was checked to look the same as the single file, pixel for pixel, with
   scripts on and off. The only addition is the **Share on WhatsApp** button, which shows
   wherever the page has a real web address. A visitor with scripts off gets every photograph
   at once, as browsers do not hold photographs back then. Chrome fetches any photograph
   still waiting before it prints; other browsers were not checked for that. Keep sending
   the single file for sharing: it is the one that opens offline and in WhatsApp.
