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
Medicines in dark mode.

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
- The service picker on Find care shrank to an empty pill; the hero headline
  sat on bright sky; the tab bar let text behind it read through; the hero's
  "Health info" button turned dark in dark mode. All fixed.

## Not covered

- Real iPhones and Android phones, Safari (WebKit) and Samsung Internet. The
  test uses Chromium's phone emulation only.
- Screen readers (VoiceOver, TalkBack) beyond the structure the test checks.
- The claude.ai copy's download prompt, which only runs inside the viewer.
