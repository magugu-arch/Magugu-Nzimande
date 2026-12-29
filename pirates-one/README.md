# Pirates One: concept prototype

**The Buccaneers. One home.** A supporter-first app concept for Orlando Pirates,
built from LegacyLeverage's product and delivery brief and the Pirates One
photography prompt library.

> Concept prototype. **Not an official Orlando Pirates product** and not
> connected to any club system. Fixtures, players, results, tickets, points,
> venues and partners are fictional and labelled SAMPLE in the app. The 74
> photographs are AI-generated concept art. Working name, design and features
> need club approval before any public use.

## What's here

| Path | What it is |
| --- | --- |
| `src/` | The app: `head.html`, `body.html`, `styles.css`, `js/*.js`, the build script, and the two scripts that make the script-free tap-through (`static_crawl.js` records the running app, `static_app.js` writes it into the page) |
| `photos/` | The 74 concept photographs as WebP (60 from the first library, 061 to 071 for Fan Moments on the big screen, 072 to 074 for the birthday story), plus `photos.json` (titles, alt text, where each is used, review flags) |
| `tests/e2e.js` | 114 end-to-end checks; results in [TESTING.md](./TESTING.md) |
| `tests/clickables.js` | Taps every link and button on every screen and in every sheet, as a file and inside a sandboxed frame |
| `tests/static.js` | The same with JavaScript off: checks every recorded state of the tap-through and taps through it with a finger |
| `tests/static_layout.js` | Compares the look of each screen with JavaScript off against the running app, piece of text by piece of text |
| `brand/` | Club-supplied crest and kit photo, and club-branded versions of library photos in `brand/photos/`. **Not in git** (see below) |
| `dist/` | Build output. **Not in git** (it embeds the brand files) |

## Opening it

**`dist/Pirates_One.html`** is the whole app in one file (about 6.7 MB, under
the 10 MB that sends comfortably as a WhatsApp document): all 74
photos, the crest and kit, both fonts and the metadata for every image (title,
alt text, where it is used, its generation prompt, camera and lens, size,
source file and review flags) are embedded. It loads nothing from the internet.

| Where | What happens |
| --- | --- |
| Android | Send the file on WhatsApp as a document. Tapping it opens it in Chrome, fully interactive, even offline. |
| iPhone | WhatsApp and the Files app open HTML with JavaScript switched off (Apple does that in its previews). The file carries a script-free tap-through of the app for that case: it opens on Home, the five tabs, the back button, links, buttons, sheets, filters, tick boxes and switches all answer a tap, and a booking can be sent and followed. Forms come with sample details filled in (typing needs scripts), the tap-through is signed in to a sample account, and after the first thing you do and keep on a screen, later steps start again from the screen as it first opened. A few taps deep in the demo tools open a short note that the step needs the full app. In Safari, or from a hosted link (below), it is the full app. |
| Computer | Open the file in any browser. On wide screens a side panel lists every screen. |

**`dist/site/`** is the hosted version: upload the folder to any web host for a
link that opens on any phone, installs to the home screen and keeps working
offline (web app manifest and service worker). It also carries
`Pirates_One.html`, offered by a **Download the app file** button in About. It
stays `noindex` until the club approves a public release.

**A hosted page in a frame** (a Claude artifact, or any viewer that shows the
page in a sandboxed frame): publish the single file as the page. It is built
for that: the address only ever holds a plain screen name (`#moments`), links
to other sites are plain links, Share falls back to copying when the share
sheet is refused, and nothing depends on saved storage. Which club artwork
goes to that host is a choice made at build time: `--no-brand` leaves all of
it out, `--no-kit` keeps the crest and the club-branded photos and leaves out
only the kit product photo (which shows sponsor marks). Without the kit photo
the Shop shows the crest on the kit tile.

## Building

Requires Python 3 with Pillow, and Node with Playwright (for the tap-through and the tests).

```sh
cd src
# 1. Photos (once, or when the masters change). Masters are the 1K PNGs from the prompt library.
python3 -I prepare_photos.py <masters_dir> --crest <crest.webp> --kit <kit.jpg>
# 1b. Photos added after the first library (061 onwards): masters and their text are listed in fan_moments_library.json
python3 -I add_photos.py <new_masters_dir>
#     Photo 071 is photo 070 extended to a tall frame; make_tall_hero.py cuts the two extended pictures to the masters add_photos.py reads
#     Photo 073 is the birthday greeting on the board: fix_board_line.py puts its small line of lettering back after the upscale,
#     then make_board_twins.py clears the generated crest corner (the committed photo) and sets the supplied crest there (the club twin)
# 1c. The crest on scarves and banners: make_scarf_twins.py sets the supplied crest into the photos listed in scarf_crests.json
#     and writes them to brand/photos/ (club twins, not in git)
python3 -I make_scarf_twins.py
# 2. Single file, then its script-free tap-through (records the running app: about two minutes)
python3 -I build.py ../dist
node static_app.js ../dist/Pirates_One.html --save-check ../dist/Pirates_One.states.json
# 3. Hosted site (also writes the single file into site/ for the download button); run static_app.js on a page the same way
python3 -I build.py ../dist/site --site --site-url https://your-host/pirates-one/
# Optional: --app-url <link> on the single-file build offers "Share the link on WhatsApp" in About
# Optional: --no-brand leaves the club artwork out even when brand/ is on disk; --no-kit leaves out only the kit product photo
python3 -I build.py ../dist/artifact --no-kit --out-name index.html
# 4. Tests
cd .. && node tests/e2e.js dist/Pirates_One.html
# 5. Tap everything: every link and button on every screen and in every sheet has to answer
node tests/clickables.js dist/Pirates_One.html            # as a file, phone-sized
node tests/clickables.js dist/Pirates_One.html --frame    # inside a sandboxed frame under a strict content policy
node tests/clickables.js dist/Pirates_One.html --frame --desktop # the same, in a computer-sized window
# 6. The same with JavaScript off: every state of the tap-through, then real taps through it
node tests/static.js dist/Pirates_One.html dist/Pirates_One.states.json
node tests/static_layout.js dist/Pirates_One.html dist/Pirates_One.states.json   # and it looks like the running app
```

### How it works with JavaScript off

iPhone's Files and WhatsApp previews show HTML without running scripts, and an
app drawn by scripts would be a blank page there. So after the build,
`static_app.js` opens the finished app in a browser, taps its way through it
(`static_crawl.js`: every screen, sheet, filter, switch and booking, from a
sample account, with the clock held still) and keeps what each tap led to. It
then writes those screens into the page as plain HTML, folded together so that
what two versions of a screen share is stored once.

Nothing in it needs a script or a page address. Each recorded state has a
hidden radio button, every control is a `<label>` for the state it leads to,
and a short generated style sheet shows the parts that belong to the state
whose button is on. Tick boxes, switches and one-of-a-set choices that change
nothing else are real inputs the browser keeps by itself. When scripts do run,
the app draws over all of it as it starts, so the two never meet.

What it cannot do: typing (forms carry sample details and say so), anything
the app only does once (the recording keeps the first thing done and kept on a
screen, and what is new after it; past that, a tap does what it did from the
screen as it first opened), and the countdown, which is left out because it
cannot tick. A tap that was never recorded opens a note saying the step needs
the full app; the build prints how many there are.

### Brand files stay out of this repository

This repository is public. The Orlando Pirates crest and the kit product photo
(which shows a real person and sponsor marks) are club property, and the brief
says not to publish club marks without approval. So `brand/` and `dist/` are
git-ignored. Put the supplied files in place with `prepare_photos.py --crest
--kit` before building. Without them the app shows a labelled placeholder
brand slot, the kit tile in the Shop shows that slot in place of the product
photo, and the brand entries leave the asset library.

A library photo can have a club-branded version in `brand/photos/NNN.webp`
(`add_photos.py` writes one when a master has a `_CLUB.png` twin). The build
uses it in place of the unbranded photo of the same number and says so on the
photo's review flag. Photos 070 and 071, the hand-painted question in the
stands (071 is 070 extended to a tall frame for the Home screen), each have
one: the committed version shows a plain black-and-white crowd, the branded one
shows the supplied crest on a supporter's flag. Photo 073, the birthday
greeting on the big screen, has one too: the committed version has a clear
corner on the board, the branded one carries the supplied crest there.

The main photos of supporters in scarves have one as well (002, 004, 014, 030,
035, 036, 037, 063, 065 to 069, 072 and 074): `make_scarf_twins.py` sets the
supplied crest into the scarf, or the branch banner in 068, at the places
listed in `scarf_crests.json`, shaded to follow the knit and the folds. The
committed photos keep plain scarves. Its `stamp()` takes a scale, so the same
placements can be set into a larger copy of a photo (a print master, a slide).

In a build with the crest, the crest also sits in the header of every screen,
beside each fixture, on the ticket card, the Passport card, club notices,
video tiles and verified branches (`mark()` in `js/00-core.js`). Those marks
are left out of a build without the crest.

The crest is used exactly as supplied (never redrawn). The kit photo is
cropped to the jersey and shorts, with no face, and appears only in the shop.

## Design

- Monochrome-led concept palette with one restrained red, all as tokens in
  `:root` (`src/styles.css`) so the club's CI can replace them without touching
  components. The values are placeholders, not the club's approved colours.
- Type: Barlow Condensed for headlines and scores, the device's system font for
  text (Inter where there is no good system face). Body text 17 px, nothing
  under 11.5 px.
- Motion follows Apple's fluid-interface guidance: press feedback on touch-down,
  springs with damping ratio and response, bottom sheets dragged 1:1 and
  released with the finger's velocity (projected, interruptible, rubber-banded),
  a spring-driven tab indicator and symmetric push and pop transitions. All of
  it respects Reduce Motion, Reduce Transparency and Increase Contrast.
- Parallax depth (`src/js/35-motion.js`, one rAF loop, transform and opacity
  only): hero photos sink at about a third of the scroll speed with a
  settle-in zoom, hero text drifts slower and fades, every card photo drifts
  inside its frame (up to 6%), story photos slide sideways as a rail scrolls,
  and on desktop the hero leans toward the mouse on separate X and Y springs.
  Blocks reveal as they arrive; the reveal is removed once played so taps stay
  instant.
- The big screen (`src/js/32-bigscreen.js`): the stadium board is a photograph
  of a blank screen (061 and 062) and the moment is drawn onto it as live
  markup, sized in container units from the board itself, so it stays on the
  board at every width and still shows with JavaScript off. The board changes
  by itself until you pick a moment, then it is yours to drive; the booking
  preview follows the keyboard one for one. Under Reduce Motion nothing moves
  by itself.
- Premium finish: metallic hairline edges on cards (like the crest's chrome
  ring), film grain and vignette on heroes, gradient display type, a lit
  primary button, glass secondary buttons and countdown, a floating glass tab
  bar, a sheen that travels across the match and membership cards, and a short
  opening moment with the crest. In the script-free tap-through (JavaScript
  off) none of the motion layers apply, so every screen still reads in full.

## Status

**Working in the prototype**
- Five tabs (Home, Match Centre, Matchday, Passport, More) and 21 screens on phone, tablet and desktop
- Match Centre: fixtures and results for men, women and academy, squad, a sample live-match replay with timeline, line-ups and stats, and delayed-feed and no-line-up states
- Matchday: ticket handoff (no entry codes, ever), linked-ticket summary, private planner with safe sharing, crew invites, multi-venue guide with an illustrative map
- Passport: append-only ledger with idempotency keys, rule versions, reversals and audit; attendance stamps; membership shown only when confirmed
- Fan Zone (no betting), community, TV and audio, shop and partner handoffs, Ask Pirates (routes money and safety to a person)
- Home opens on a Fan Moment: a supporter's proposal, pictured edge to edge (Spoko asks Sindi; example names), then the stadium board with the question signed “From Spoko”, then the four key moments as large picture tiles, the proposal first
- Fan Moments on the big screen: preview a moment on the stadium board, book it for a home match (birthday, proposal, anniversary, milestone, matric pass, baby on the way, branch, tribute), follow it from requested to approved to on screen, then watch and share the clip. A birthday is told as a story in three pictures (the stadium camera finds the supporter in the stand, the big screen wishes them well, their phone says they have won a ticket to the next home match); the booking takes their seat so the camera can find them, and when the moment runs the birthday supporter gets the ticket message. The ticket is the club's gift on the club's rule and is claimed through the official seller: the app never sells a ticket or shows an entry code. Matchday photos stay private until reviewed, with a safeguarding route for minors
- Guest browsing; consent by channel and purpose, off by default, with a versioned record; data requests
- Club console preview: roles, moderation with reasons, the big-screen queue (approve and schedule, decline, run), guardian permission, second-person publishing, aggregate-only partner reports, event log and audit trail
- Offline banner, installable hosted build, no-JS reading

**Mocked (sample data)**: match data, ticketing, membership, shop, partners, CMS
content, venue records, accounts (this device only), points and rewards.

**Waiting on the club**: approval to use the crest, the CI manual (colours,
typefaces, logo rules), licensed match data, ticketing, membership and CMS
providers, venue records, privacy policy and consent wording, photography
rights and safeguarding sign-off.

**Not tested**: real devices, Safari (WebKit) and Firefox, screen readers on
device. See [TESTING.md](./TESTING.md).

## From concept to production

The brief's production architecture (TypeScript monorepo: Expo and React Native
for mobile, Next.js for supporter web and the staff console, shared packages,
PostgreSQL, server-side permissions) is the next stage. This prototype proves
the experience first. Its sample data maps one-to-one onto the brief's provider
interfaces:

| Prototype data (`src/js/10-data.js`) | Production provider |
| --- | --- |
| `FIXTURES`, `RESULTS`, `REPLAY`, `SQUAD` | `MatchDataProvider` (licensed feed) |
| ticket handoff, linked ticket | `TicketingProvider` (official seller) |
| `VENUES`, venue guide facts | `VenueProvider` (versioned venue records) |
| membership card states | `MembershipProvider` |
| `STORIES`, `MEDIA`, `NOTICES` | CMS adapter |
| Passport ledger | Server-side append-only ledger |

## Photo review flags

`photos/photos.json` and the in-app asset library (tap any photo) flag 18
images. Ten have brand details to fix before approval: 006 (a national-team
style jersey); 015, 022, 028, 045 and 055 (stripes that resemble a sportswear
mark); 010 and 053 (small chest or jacket logos); 051 (tonal stripes on boots);
054 (sign-like lettering on a building). Three (018, 052 and 053) show
children: AI images, but any real-person version needs the club's safeguarding
check and guardian consent. Six of the Fan Moments photos carry notes: 066
(a matric-pass moment for a learner under 18 needs a guardian's consent), and
070 and 071 (the lettering on the sheet is painted on purpose, the name is an
example, and the crest version is kept out of this repository; 071 is 070
extended to a tall frame, so its upper stand and foot are generated fill), and
072 to 074, the birthday story (a broadcast camera and its operator in 072;
lettering on the board in 073 and on the phone in 074 by design, with Sipho
Mabope as an example name; 074 shows a sample message, not a ticket, and no
code). 072 to 074 were made with GPT Image 2.6 from photo 063 as the likeness
reference and enlarged with an upscale pass.

## Licences

Barlow Condensed and Inter: SIL Open Font License 1.1 (`src/fonts/`).
