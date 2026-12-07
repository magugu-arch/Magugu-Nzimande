# Testing

Run on 7 December 2026 with `node src/test.js <file> [screenshot folder]`
(Chromium with Playwright's device emulation). Both final builds pass every
check: `Health_SA_One_Concept_App.html` and `site/index.html`.

| Device | Checks | Result |
| --- | --- | --- |
| iPhone 13 (390 × 664) | every icon resolves; all 13 screens parse inside the app and open from their links; no sideways overflow; no blank photo frames; 82 sheets open with a title and close; appointment request flow ends in "Request received" and lists the new request; feedback flow; no page errors | Pass |
| Android, Galaxy S9+ at 360 × 740 | the same checks | Pass |
| Desktop (1280 wide) | sidebar navigation shown | Pass |
| iPhone 13 with JavaScript off (how iPhone Files and WhatsApp document previews show the file) | all 13 screens readable on one page; the home, appointments, medicines, messages and family lists filled in; 87 photos shown; no sideways overflow | Pass |

Also checked by eye from screenshots: every screen in light mode on both
phones, the facility, visit, request and settings sheets, and Home and
Medicines in dark mode, and the Liquid Glass controls, tab bar, sheets and
desktop sidebar in light and dark.

## Type

| Check | Result |
| --- | --- |
| The embedded Inter font is the one drawing the text (Chrome's font report: custom font, not a system fallback) | Pass |
| Body text 17 px, page titles 34 px (30 px on phones narrower than 390 px) | Pass |
| In-app Text size: Larger gives 19 px body, Largest 21 px, with no sideways overflow on any screen at 320 px wide | Pass |
| iPhone text size, simulated by setting the root to the system body size: 17 px root gives 17 px body, 23 px root gives 23 px body | Pass |
| Tab bar labels stay on one line at every text size | Pass |
| Floating tab bar: labels fit their tabs from 320 to 430 px wide | Pass |
| Home hero buttons sit on one row from 360 px wide (they stack on 320 px) | Pass |

## Parallax

| Check | Result |
| --- | --- |
| Home hero photo layer moves 3 px → 71 px as the page scrolls 0 → 450 px; the headline lifts 0 → 36 px and fades to 25% | Pass |
| Same with scroll-driven animations switched off, so the script fallback for older iPhones drives it | Pass |
| Home carousel photos drift sideways as the carousel is swiped (both paths) | Pass |
| Reduce Motion: no movement or fading at any scroll position | Pass |
| No gap shows at the top or bottom of any photo frame while scrolling (Home, Find care, Image library) | Pass |
| JavaScript off: photos and parallax render in a phone-sized view | Pass |

Chromium's single full-page capture of the 108,000-pixel JavaScript-off page
drops some layers (one hero lost its shading and the list under it). The same
place renders correctly when scrolled to in a phone-sized view, so this is a
limit of the capture, not of the page.

## Fixed during testing

- The prerender step cut the Home "Next" card in half (its pattern stopped at
  the first nested `</div>`), which pushed the rest of the page outside the app
  and made it 16 px too wide on phones. It now matches the container's own
  closing tag, and the test checks that all 13 screens parse inside the app.
- The overflow check compared against `innerWidth`, which grows with wide
  content in mobile mode; it now compares against the screen width.
- Screens sliding in could widen the page for a moment; the app now clips
  sideways overflow.
- Page titles showed a focus ring after navigation (focus moves to the title
  for screen readers); the ring is now kept for controls only.
- On iPhone, starting from the phone's text size made 1 rem 17 px, so body
  text would have been 18 px, and the in-app Text size setting replaced the
  phone's setting instead of adding to it. Sizes now use one scale unit that
  corrects for both.
- Capsule buttons are wider, which pushed the hero's "Health info" button onto
  a second row on iPhone; the hero buttons now use slightly less padding.
- At the largest text size the tab bar labels wrapped ("Find / care"). The
  tab bar now stays one size, as it does on iOS.
- With Liquid Glass, the search field's glass painted over its magnifier
  icon; the icon now sits above it. Danger buttons would have had dark text
  in dark mode, and the dark sidebar's current page had white text on light
  teal; both fixed.
- Photo frames hid their overflow, which makes them scroll containers and
  would have stalled the parallax timeline; they now clip instead. Image
  library titles were underlined like web links; the underline is gone.
- Blurs of 28 px and more let sharp text show through the tab bar in
  Chromium; glass blur is now capped at 24 px, and the tab bar's glass is
  denser than the small controls' so its labels stay clear over text.
- The service picker on Find care shrank to an empty pill; the hero headline
  sat on bright sky; the tab bar let text behind it read through; the hero's
  "Health info" button turned dark in dark mode. All fixed.

## Not covered

- Real iPhones and Android phones, Safari (WebKit) and Samsung Internet. The
  test uses Chromium's phone emulation only, so San Francisco and the phone's
  own text-size setting were not seen on a real iPhone; the type was checked in
  Inter, and the iPhone sizing by simulation.
- Screen readers (VoiceOver, TalkBack) beyond the structure the test checks.
- The claude.ai copy's download prompt, which only runs inside the viewer.
