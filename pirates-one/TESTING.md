# Test record

Run on 2026-12-30 with Playwright in Chromium (desktop and phone emulation with touch), and in WebKit, the engine behind Safari and the viewers in WhatsApp, Mail and Files on an iPhone (WebKitGTK 2.52.6 on Linux). That is the same engine, not the same phone: check once on a real iPhone and Android phone before a pitch.

**114 of 114 checks pass** on the single-file build (`Pirates_One.html`, 6.88 MB).

The 37 checks in the Big screen area cover Fan Moments on the big screen: Home opens on the proposal (Spoko asks Sindi) with the way in on the first screen, the key-moment pictures run edge to edge, a proposal is signed “From …” on the board, the message sits on the stadium board at every width, the preview follows typing, betting words are refused, a child's moment needs a guardian's consent, only a moderator can approve, and a moment that runs sends the clip and a notice back to the supporter. The birthday story is checked too: its three pictures (the camera finds him, the big screen wishes him well, he wins a ticket) show large and in order, a birthday booking takes the seat for the camera, and a birthday that runs sends the message that a ticket to the next home match is won, claimed through the official seller with no ticket issued and no entry code shown.

Run it yourself: `node tests/e2e.js dist/Pirates_One.html`

| Area | Check | Result | Detail |
|---|---|---|---|
| Navigation | all 21 routes render at 320px with no sideways scroll | Pass |  |
| Navigation | all 21 routes render at 390px with no sideways scroll | Pass |  |
| Navigation | all 21 routes render at 768px with no sideways scroll | Pass |  |
| Navigation | all 21 routes render at 1280px with no sideways scroll | Pass |  |
| Navigation | five primary tabs | Pass | Home / Match Centre / Matchday / Passport / More |
| Navigation | back button returns from Fan Zone to More | Pass |  |
| Navigation | Match tab is marked current on Match Centre | Pass |  |
| Brand | supplied crest is shown in the header | Pass |  |
| Content | every visible photo has a loaded image | Pass |  |
| Content | no page errors on start | Pass |  |
| Home | next match is labelled SAMPLE with provisional kick-off and unconfirmed venue | Pass |  |
| Home | kick-off countdown ticks | Pass | 03:23:59:32 → 03:23:59:31 |
| Motion | opening moment plays and gets out of the way | Pass |  |
| Motion | card and rail photos get a parallax layer | Pass | 25 layers on Home |
| Motion | photos drift inside their frames as cards scroll | Pass | -0.70% → 0.85% |
| Motion | hero photo sinks and hero text fades as you scroll | Pass | opacity 0 |
| Motion | story photos slide sideways as the rail scrolls | Pass | 0.81% → 4.76% |
| Motion | blocks reveal as they scroll into view | Pass | 11 revealed |
| Motion | Reduce Motion: no opening animation, no parallax, no hero movement | Pass | {"splash":false,"py":0,"hero":""} |
| Ticketing | handoff sheet opens and says no entry code is shown | Pass |  |
| Ticketing | no QR code or barcode anywhere in the app | Pass |  |
| Interaction | bottom sheet closes on a downward flick | Pass |  |
| Interaction | Escape closes the sheet | Pass |  |
| Ticketing | handoff is a demo and never counted as a purchase | Pass | Demo: this would open the official seller. Nothing was bought. |
| Match Centre | sample replay advances the score and clock | Pass | 1–0 |
| Match Centre | replay is labelled as not a live score | Pass |  |
| Match Centre | delayed feed keeps the last confirmed score and says so | Pass | 1–0 → 1–0 |
| Match Centre | unpublished line-ups show an empty state, not a guessed team | Pass |  |
| Match Centre | leaving the live screen pauses the replay | Pass |  |
| Match Centre | women’s team filter shows women’s fixtures | Pass |  |
| Matchday | planner saves locally | Pass |  |
| Matchday | shared plan excludes ticket, seat, location and budget | Pass | Matchday plan: Pirates v Harbour Town FC, Sat, 02 Jan (sample fixture). Crew of 3. Getting |
| Matchday | venue map is labelled illustrative | Pass |  |
| Matchday | venue facts show “Not confirmed” instead of invented details | Pass | 16 unconfirmed facts |
| Consent | all marketing consent is off by default | Pass |  |
| Consent | WhatsApp marketing is disabled until the club has an approved account | Pass |  |
| Consent | a guest turning on marketing is asked to create an account first (switch stays off) | Pass |  |
| Consent | opt-in and withdrawal are both recorded with wording version and source | Pass |  |
| Consent | withdrawal takes effect immediately | Pass |  |
| Passport | attendance award is idempotent (same key never pays twice) | Pass | 6 → 6 transactions |
| Passport | reversal is a new entry and the original stays (append-only) | Pass |  |
| Passport | every transaction carries source, rule version, idempotency key and time | Pass |  |
| Passport | unverified membership is not shown as active | Pass |  |
| Big screen | every sample moment sits on the stadium board and fits it at 320px | Pass | 8 moments |
| Big screen | every sample moment sits on the stadium board and fits it at 390px | Pass | 8 moments |
| Big screen | every sample moment sits on the stadium board and fits it at 1280px | Pass | 8 moments |
| Big screen | Home opens on the question: Spoko asks Sindi, pictured edge to edge, with the way in on... | Pass | picture 390×460px, heading ends at 422px and the button at 583px of 844px |
| Big screen | the board comes next on Home, with the question and who is asking | Pass | SINDI WILL YOU MARRY ME? FROM SPOKO |
| Big screen | the key moments follow on Home as large pictures, the proposal first | Pass | 245px wide tiles |
| Big screen | the Fan Moments screen opens on the stadium board with the proposal showing | Pass | SINDI WILL YOU MARRY ME? FROM SPOKO |
| Big screen | the question leads the Fan Moments screen, and Spoko and Sindi are named | Pass | vs-proposal vs-birthday vs-milestone vs-branch |
| Big screen | every key-moment picture runs edge to edge and stands at least 280px tall | Pass | story 390×293, moments 390×487, 390×488, 390×488, 390×293 |
| Big screen | the birthday story follows in three large pictures: the camera finds him, the big scree... | Pass | pictures 390×260, 390×351, 390×488 |
| Big screen | the story says the ticket is the club’s gift, claimed through the official seller, and ... | Pass |  |
| Big screen | the board moves to the next moment by itself | Pass | HAPPY BIRTHDAY SIPHO MABOPE amaBhakaniya wishes you a blessed day. |
| Big screen | a moment you pick stays on the board | Pass | SINDI WILL YOU MARRY ME? FROM SPOKO |
| Big screen | the name is the biggest line, the question reads “Will you marry me?” and it is signed ... | Pass | 43px name, 19px question, 12.5px signature |
| Big screen | booking asks for an account first | Pass |  |
| Big screen | the preview board follows what you type | Pass | SINDI WILL YOU MARRY ME? FROM SIPHO |
| Big screen | a proposal is signed: your account name first, then the name you type | Pass | SINDI WILL YOU MARRY ME? FROM SPOKO |
| Big screen | cannot book without a photo and consent | Pass |  |
| Big screen | betting words are refused | Pass |  |
| Big screen | a booking waits for club approval and nothing runs before it | Pass |  |
| Big screen | a child’s moment needs a guardian’s consent and goes to a consent check | Pass |  |
| Big screen | non-moderators cannot approve a moment (buttons disabled) | Pass |  |
| Big screen | a birthday booking takes the seat, so the stadium camera can find them, and the club se... | Pass |  |
| Big screen | a child’s moment cannot be approved before guardian consent is confirmed | Pass |  |
| Big screen | an approved moment is scheduled, with the reason in the audit trail | Pass |  |
| Big screen | a declined moment leaves the queue with a recorded reason | Pass |  |
| Big screen | when a moment runs the supporter is told (bell and notice) | Pass |  |
| Big screen | the console counts big-screen bookings | Pass |  0 Marketing opt-ins 0 Big-screen bookings 2 Big-screen clips shared 0 |
| Big screen | after it runs the booking shows the clip is ready | Pass |  |
| Big screen | the clip plays the moment on the board and can be shared | Pass |  |
| Big screen | the clip notice is in Notifications | Pass |  |
| Big screen | bookings are kept on the device after a reload | Pass |  |
| Big screen | a birthday that runs wins a ticket to the next home match; a proposal does not | Pass | BIRTHDAY TICKET · WON Happy birthday, Zinhle! You have won a ticket to our next home match: Pira |
| Big screen | the birthday ticket is the club’s gift, claimed with the official seller: no entry code... | Pass |  |
| Big screen | claiming hands over to the seller and issues nothing in the app | Pass |  |
| Big screen | the birthday ticket message is in Notifications | Pass |  |
| Big screen | Reduce Motion: the board does not change by itself | Pass |  |
| Fan Moments | cannot submit without rights and consent confirmations | Pass |  |
| Fan Moments | new submission is private and pending review, not in the public gallery | Pass |  |
| Fan Moments | photos showing a minor go to the safeguarding check | Pass |  |
| Console | non-moderators cannot approve (buttons disabled) | Pass |  |
| Console | a minor’s photo cannot be approved before guardian permission | Pass |  |
| Console | approved moment appears in the public gallery | Pass |  |
| Console | moderation decision is in the audit trail with a reason | Pass |  |
| Console | the author cannot approve their own notice | Pass |  |
| Console | a second person’s approval publishes the notice to supporters | Pass |  |
| Console | partner role sees only aggregates, with small groups hidden | Pass |  |
| Fan Zone | no betting language beyond the “no betting” rule | Pass |  |
| Fan Zone | quiz marks the correct answer | Pass |  |
| Help | money and safety questions route to a person | Pass |  |
| Help | unknown questions get “I don’t know”, not a guess | Pass |  |
| Accessibility | reduced motion turns off hero parallax | Pass |  |
| Accessibility | every visible button and link has a name | Pass |  |
| Accessibility | no text smaller than 11.5px on Home | Pass |  |
| Offline | offline banner explains cached information is not live | Pass |  |
| No JavaScript | every screen is in the file with JavaScript off (the tap-through) | Pass | 305585 characters |
| File | one self-contained file under 10 MB, small enough to send as a WhatsApp document | Pass | 6.88 MB |
| File | no external scripts, styles, fonts or images (works offline) | Pass |  |
| File | metadata for all 74 photos is embedded (title, alt text, use, prompt, camera, size, sou... | Pass | 74/74 complete |
| File | brand files are embedded with notes | Pass |  |
| File | all 74 photos are embedded as data | Pass | 74 embedded |
| Tap-through | iPhone (Files and WhatsApp preview: JavaScript off): it opens on Home, on the Sindi pic... | Pass | 390×460px picture, 5 tabs |
| Tap-through | iPhone (Files and WhatsApp preview: JavaScript off): all 21 screens and all 76 images a... | Pass | 21 screens, 76 images |
| Tap-through | iPhone (Files and WhatsApp preview: JavaScript off): tabs, buttons, a sheet, its close ... | Pass | 6 taps |
| Tap-through | iPhone (Files and WhatsApp preview: JavaScript off): the big screen shows one moment, o... | Pass | 1 showing |
| Tap-through | Android WhatsApp document (WebView: JavaScript off): it opens on Home, on the Sindi pic... | Pass | 412×486px picture, 5 tabs |
| Tap-through | Android WhatsApp document (WebView: JavaScript off): all 21 screens and all 76 images a... | Pass | 21 screens, 76 images |
| Tap-through | Android WhatsApp document (WebView: JavaScript off): tabs, buttons, a sheet, its close ... | Pass | 6 taps |
| Tap-through | Android WhatsApp document (WebView: JavaScript off): the big screen shows one moment, o... | Pass | 1 showing |
| Phones | Android Chrome (opened from WhatsApp): interactive app, all routes, photo metadata sheet | Pass |  |
| Phones | iPhone Safari (hosted link): interactive app, all routes, photo metadata sheet | Pass |  |

Phones are emulated with Playwright's iPhone 13 and Pixel 7 profiles. The iPhone and WhatsApp document previews are tested with JavaScript off, which is how Apple's Quick Look shows HTML. The nine checks in the No JavaScript and Tap-through areas are the short version; the next section is the full one.

## With JavaScript off: the tap-through

The file carries a script-free version of the app for viewers that run no scripts. `src/static_crawl.js` records the running app and `src/static_app.js` writes it in; the README says how it works.

**In five places** (`tests/static.js`, 2026-12-30): WebKit as WhatsApp's viewer on an iPhone opens the file (a line of its own above the page, so the page is read by a browser's older rules; no scripts; the page's own fonts refused), WebKit with JavaScript off, Chromium on an iPhone 13 profile both ways, and Chromium on a Pixel 7 profile. 71 of 71 checks pass (14 in each place, and one more with Reduce Motion on). In each place:

| Check | Result |
|---|---|
| Opens on Home with its picture, the header and the five tabs | Pass |
| The page itself does not scroll or slide; each screen scrolls inside the app | Pass |
| All 1,683 recorded states show the right screens and sheets, word for word as the running app showed them | Pass |
| All 303 messages appear when they should | Pass |
| Every control on show can be tapped: 24,066 tap targets in 1,396 versions of the screens and sheets, none dead, none covered by something else | Pass |
| No screen scrolls sideways, no two versions of one thing show at once | Pass |
| A finger tap on every control of all 21 screens as they first open (432 taps) does what it says | Pass |
| Every switch in Profile goes on and off again and leaves the others alone | Pass |
| A 400-tap walk through the app never missed | Pass |
| A screen or a sheet that is opened again starts at its top; a link to a section lands there, twice running | Pass |
| The page address never changed (no link was followed, nothing reloaded) | Pass |

**Beside the running app** (`tests/lockstep.js --walks 210 --steps 80 --seed 7`): the same random taps in the tap-through and in the running app, comparing every word, every control and what is chosen or switched on after each one. 16,478 taps in 210 walks, on 125 different screens and sheets and 633 different controls: no difference. What it allows for is listed at the top of the test.

**The look** (`tests/static_layout.js`): 129,154 pieces of text, pictures, icons, switches and boxes, and 2,832 chips, in 1,461 versions of the screens and sheets: none differs. Position, size, colour, type, background, lines and underlines are compared. What is different on purpose is listed by the test: the countdown is left out, a picker's choices show as chips, and forms carry a line saying the details are samples.

**A line above the page** (`tests/quirks.js`): 245,950 boxes on 1,396 screens and sheets keep their look, place and width when the page is read by the older rules, in both engines. One known difference is allowed for: a line that holds only small labels comes out a few pixels shorter.

Found by hand and by review on the way, and now covered by these tests: in the club console, a reason chosen in one decision could be recorded for another; the words in a chosen pill jumped to its top edge; the first answer of a vote or a quiz lost its top line; and points were paid a second time to someone who signed out and made another account.

Limits, by design: nothing can be typed (forms carry sample details), it is signed in to a sample account, and it follows one booking, one photo and one notice at a time, one redemption and one reversal. Asked for more, it says so in a message. Choices in a form stay as they were left, Back from a second screen in a row may land on Home, and several messages in quick succession stand one above the other until they fade.

On an iPhone older than iOS 18.2, a link to a section opens the right screen at its top with a message to scroll, and a screen or sheet opened again starts where it was last scrolled to. This was seen on an altered copy of the file with those parts taken out, not on such a phone.

Run it yourself: `node tests/static.js dist/Pirates_One.html dist/Pirates_One.states.json` (`--only webkit-whatsapp` for one place), and the others the same way; `tests/static_layout.js` also takes the recording that `src/static_app.js --save-map` keeps.

## Every link and button

Run on 2026-12-30 with `tests/clickables.js`. It taps each link and button on all 21 screens, and inside every sheet a screen opens, the way a finger would, and records how each one answered. Anything that moves by itself (the kick-off countdown) is learnt first and never counted as an answer.

| Where | Tapped | Answered | Page errors |
|---|---|---|---|
| The app file, phone-sized | 410 | 410 | 0 |
| Inside a sandboxed frame, phone-sized | 410 | 410 | 0 |
| Inside a sandboxed frame, computer-sized window (with the side panel of screens) | 427 | 427 | 0 |

The sandboxed frame is how a hosted viewer shows the page: saved storage is refused, script cannot open pop-ups, and a strict content policy lets nothing load from the internet. This time it was run on the single app file itself.

How the 410 answered, in the file run: 153 opened a sheet, 69 closed one, 118 changed the page, 51 went to another screen, 13 asked for a required field that was still empty, and 5 changed a setting. One of them, “Reset this device”, starts the page again on purpose.

Not tapped, and why: 4 links that leave the app (add to calendar, share on WhatsApp, and the two emergency numbers), which were checked to be plain links that open outside it; 3 buttons the acting role is not allowed to use, which are switched off; 3 pickers, which open the phone's own list; and 1 link to the screen already open.

Two cases are checked on their own. Where the phone's share sheet is refused, Share copies the message and says so. A link to a section inside a screen lands at the top of that section and leaves a plain address (`#moments`), the only kind every host passes on.

Run it yourself: `node tests/clickables.js dist/Pirates_One.html`, with `--frame` or `--frame --desktop` for the other rows.

Two other builds passed the suite as it stood before the tap-through replaced the read-only preview, and have not been built or run again since: the one with the crest and without the kit product photo (`--no-kit`), where the Shop shows the crest on the kit tile, and the one without any club artwork (`--no-brand`), with the labelled crest slot in place of the crest.

## Hosted site build

The hosted build (`site/`):

- passed the 114 checks as they stood before the tap-through, on 2026-12-29 (its photos are files in `img/` rather than embedded); it has not been built or run again with the tap-through

Last checked on 2026-11-30, served over http://localhost on a Pixel 7 profile, and not run again since (the manifest and service worker have not changed):

- serves a web app manifest (standalone display, 3 icons), so it installs to the home screen
- registers its service worker, which controls the page after the first reload
- downloads the single app file from About (`Pirates_One.html`, 6.0 MB at the time)
- reloads with the network switched off: the app opens, the offline banner shows, and the photos load from the cache
- has no page errors

## Not tested here

- Real devices: an iPhone (Safari, WhatsApp, Files, Mail), an Android phone, VoiceOver and TalkBack. What WhatsApp's viewer does to the page was read off a screenshot from an iPhone and copied in `tests/viewers.js`
- The Firefox engine, and the running app (scripts on) in WebKit
- Load, peak traffic and security scans: these belong to the production build, which has a backend
