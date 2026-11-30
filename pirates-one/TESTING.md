# Test record

Run on 2026-11-30 with Playwright in Chromium (desktop and phone emulation with touch). WebKit, the engine behind Safari, is not installed here, so iPhone behaviour is emulated in Chromium. Check once on a real iPhone and Android phone before a pitch.

**73 of 73 checks pass** on the single-file build (`Pirates_One.html`). The same suite also passes on the hosted site build (`site/index.html`).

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
| Home | kick-off countdown ticks | Pass | 05:09:37:51 → 05:09:37:50 |
| Motion | opening moment plays and gets out of the way | Pass |  |
| Motion | card and rail photos get a parallax layer | Pass | 21 layers on Home |
| Motion | photos drift inside their frames as cards scroll | Pass | -2.78% → -1.24% |
| Motion | hero photo sinks and hero text fades as you scroll | Pass | opacity 0 |
| Motion | story photos slide sideways as the rail scrolls | Pass | 1.02% → 4.55% |
| Motion | blocks reveal as they scroll into view | Pass | 6 revealed |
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
| Matchday | shared plan excludes ticket, seat, location and budget | Pass | Matchday plan: Pirates v Harbour Town FC, Sat, 05 Dec (sample fixture). Crew of 3. Getting |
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
| No JavaScript | screens read fully with JavaScript off (prerendered) | Pass | 28626 characters |
| File | one self-contained file under 6 MB | Pass | 4.56 MB |
| File | no external scripts, styles, fonts or images (works offline) | Pass |  |
| File | metadata for all 60 photos is embedded (title, alt text, use, prompt, camera, size, source) | Pass | 60/60 complete |
| File | brand files are embedded with notes | Pass |  |
| File | all 60 photos are embedded as data | Pass | 60 embedded |
| Static preview | iPhone (Safari, Files and WhatsApp preview: JavaScript off): every screen readable with a screen index | Pass | 21 screens, 21 index links, 28626 characters |
| Static preview | iPhone (Safari, Files and WhatsApp preview: JavaScript off): all 62 images show and nothing scrolls sideways | Pass | 62 images |
| Static preview | Android WhatsApp document (WebView: JavaScript off): every screen readable with a screen index | Pass | 21 screens, 21 index links, 28626 characters |
| Static preview | Android WhatsApp document (WebView: JavaScript off): all 62 images show and nothing scrolls sideways | Pass | 62 images |
| Phones | Android Chrome (opened from WhatsApp): interactive app, all routes, photo metadata sheet | Pass |  |
| Phones | iPhone Safari (hosted link): interactive app, all routes, photo metadata sheet | Pass |  |

Phones are emulated with Playwright's iPhone 13 and Pixel 7 profiles. The iPhone and WhatsApp document previews are tested with JavaScript off, which is how Apple's Quick Look shows HTML.

## Hosted site build

Served over http://localhost on a Pixel 7 profile, the hosted build (`site/`):

- passes the same 73 checks (its photos are files in `img/` rather than embedded)
- serves a web app manifest (standalone display, 3 icons), so it installs to the home screen
- registers its service worker, which controls the page after the first reload
- downloads the single app file from About (`Pirates_One.html`, 4.55 MB)
- reloads with the network switched off: the app opens, the offline banner shows, and the photos load from the cache
- has no page errors

## Not tested here

- Real devices (iPhone Safari, Android Chrome), VoiceOver and TalkBack
- Safari (WebKit) and Firefox engines
- Load, peak traffic and security scans: these belong to the production build, which has a backend
