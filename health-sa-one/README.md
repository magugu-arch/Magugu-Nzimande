# Health SA One (concept prototype)

A working concept for one patient-facing front door to South Africa's public
health services: find a facility, request and prepare for appointments, see
records a clinic has released, follow repeat medicines, help family members,
read secure messages and trusted health information.

**This is not an official Department of Health product.** It was prepared by
LegacyLeverage Creative Agency as a concept. Every facility, person, visit,
medicine and message in it is sample data, and the photographs are concept
visuals supplied with the briefing. It carries no coat of arms, departmental logo or
government wordmark, and it collects no ID numbers or passwords ("Continue
with the demo profile" is the only sign-in).

## Files and links

| What | Where |
| --- | --- |
| Interactive app on claude.ai | https://claude.ai/artifact/HLCDzDS5LaiiVbfv48oEWN (private until the owner shares it: Share → anyone with the link) |
| Single-file app | `Health_SA_One_Concept_App.html` (3 MB). All 40 images, the typeface, icons and metadata are embedded; it works offline. |
| Installable site build | `site/`: the app as `index.html` with a web app manifest, an offline service worker and home-screen icons. Upload the folder to any web host to get a public link. |
| Social preview image | `og-image.jpg` (1200 × 630) |
| The 40 photographs | `photos/hsa-01.jpg` … `hsa-40.jpg`, with titles and sources in `photos/photos.json` |
| Test results | `TESTING.md` |

## Opening and sharing it

| Where | How |
| --- | --- |
| iPhone | Open the link in Safari, then Share → Add to Home Screen. A downloaded file opens in Files as a static preview: every screen, list and image shows, but tapping through needs the link. |
| Android | Open the link in Chrome, then ⋮ → Add to Home screen. The downloaded file also opens in Chrome and is fully interactive. |
| WhatsApp | Use **Share on WhatsApp** (More → About this concept), which sends the app link, or send the HTML file as a document. |

The claude.ai link only opens for other people once it is shared. For rich
link previews in WhatsApp (title, picture), host `site/` on a public address
and rebuild with `--site-url` set to it.

## What is in it

Thirteen screens, each with its own link (`#home`, `#find-care`,
`#appointments`, `#my-health`, `#more`, `#medicines`, `#messages`, `#family`,
`#health-info`, `#help`, `#health-workers`, `#about`, `#image-library`):

- **Home:** greeting, next visit, quick actions, notices, care by life stage.
- **Find care:** search, facility type, service, step-free access and
  "takes requests" filters; facility sheets with services and access.
- **Appointments:** a five-step request flow that ends in **Request received**
  (never "Confirmed" until a clinic confirms), visit details, calendar file,
  change and cancel with confirmation.
- **My Health:** locked until the demo sign-in; records show where they came from.
- **Medicines:** repeat-request status; a repeat request is not a prescription.
- **Messages:** the secure inbox. Outside the app, notifications only ever say
  "You have a new secure update".
- **Family:** people you help, each with their own limits and an access log.
- **Health information, Help & feedback, For health workers, About, Image library.**
- **Settings sheet:** 11 official languages plus South African Sign Language
  (English only is written; the rest are marked as needing approved
  translation), text size, light/dark, data saver (hides photos).

## The 40 images

The briefing document embeds all 40 numbered assets. The 40 uploads
(IMG_8488 to IMG_8527) are higher-resolution copies of the same pictures;
`src/prepare_photos.py` matched each upload to its briefing asset by comparing
the pictures, and every one matched ASSET 01 to 40 in order. Each image is
embedded once, with its title, description, where it is used and its source in
the page's image manifest and JSON-LD. The photos carry no badge or caption
on screen. The Image library screen lists all 40 and saves any image or its
metadata.
Two briefing captions did not fit their pictures, so the toddler image (18) is
used for "As children grow" and the newborn image (21) for "New parents".

## Design

Built on Apple's fluid-interface principles, for the web:

- Sheets follow the finger 1:1, rubber-band past the top, use the release
  velocity to decide whether to close, and can be grabbed mid-animation.
- Screens slide in and out with critically damped springs; tabs fade up in place.
- Buttons respond on touch-down.
- Controls and bars are Liquid Glass, as in iOS 26: a frosted, translucent
  material lit along its rim (bright on top, softer underneath), with a faint
  sheen and a soft shadow. Content (cards, lists, photos) stays solid so it
  reads first, and a faint wash of colour behind the page gives the glass
  something to bend.
  - Clear glass: secondary buttons, round buttons, chips, the search field,
    pickers, the Back button and the quick actions.
  - Coloured glass: the main action in the app's green, "Find a facility" in
    gold, and the selected chip. Over photos, buttons use a clearer glass.
  - The tab bar floats as a glass capsule with the current tab in a lit glass
    pill; the segmented controls slide a glass thumb along a glass track.
  - The navigation bar has no divider. A frosted edge fades in only when
    content scrolls under it.
  - On desktop the sidebar is a glass panel with the current page in coloured
    glass; sheets and toasts are thicker glass.
  - Glass turns solid when the phone asks for reduced transparency, and gains
    a defined edge when it asks for more contrast. Blur stays at 24 px or less,
    since larger blurs let sharp text show through in Chromium.
- Parallax: every photo sits on a slightly larger layer inside its frame and
  drifts against the scroll, so pictures move slower than the page and read as
  further back. Hero headlines lift and fade a little faster as they leave, so
  they read as nearer, and photos in the Home carousel drift sideways as it is
  swiped. The scroll position drives it directly (CSS scroll-driven
  animations), so it never lags the finger and also runs in the
  JavaScript-off preview. Browsers without them (iOS 18 and earlier) get the
  same effect from a small script. It turns off with Reduce Motion and Hide
  photos.
- Capsule buttons and search field; sheets with large, phone-like corners.
  Icon tiles use Apple's corner ratio with a faint top light, and cards sit on
  a hairline edge with a soft shadow rather than a border.
- Reduced motion turns the movement off. Dark mode, three text sizes, and a
  data saver. 44 px touch targets and visible keyboard focus.
- With JavaScript off (iPhone Files, WhatsApp document preview) the page reads
  as one long document with every screen and list filled in.

### Type

- **San Francisco on iPhone, iPad and Mac** (the system font, through
  `-apple-system`), and **Inter** everywhere else. Inter is embedded in the file
  as one 73 KB variable font (Latin, weights 100 to 900, optical sizes), so
  Android, Windows and WhatsApp's preview show the same face offline. Its
  licence (SIL Open Font License 1.1) is in `src/fonts/Inter-OFL.txt`.
- Sizes follow the iOS text styles: large title 34, title 2 22, title 3 20,
  body 17, callout 16, subheadline 15, footnote 13, caption 12. Nothing in the
  app is smaller than 12.
- Tracking is set per size, as Apple does: tighter as text grows, slightly open
  at caption size. San Francisco and Inter each get their own values.
- Body text is weight 500, headings 600 to 700, with tight leading on titles
  and 1.47 on body copy. Numbers and times use tabular figures; headings are
  balanced across lines so no word is left alone.
- Dates, counts and reference numbers that are the point of a card use SF Pro
  Rounded on Apple devices, as Apple Health does. Home opens with the date in
  small capitals over the greeting, as in Apple's Today views.
- On iPhone the app follows the phone's own text size (Settings → Display &
  Brightness → Text Size), and the in-app Text size setting adds to it. All
  spacing is in `rem`, so larger text reflows rather than overflows.

## Rebuilding

From `src/`:

```sh
# 1. photos (only when the briefing or uploads change)
python3 -I prepare_photos.py <briefing.docx> --hires <folder of IMG_*.png>

# 2. single file
python3 -I build.py .. --app-url https://claude.ai/artifact/HLCDzDS5LaiiVbfv48oEWN
node prerender.js ../Health_SA_One_Concept_App.html

# 3. installable site
python3 -I build.py ../site --pwa --out-name index.html --app-url <link> --site-url <public address>
node prerender.js ../site/index.html

# 4. claude.ai copy (uses the viewer's download prompt)
python3 -I build.py ../dist/viewer --viewer-host claude --app-url <link>
node prerender.js ../dist/viewer/Health_SA_One_Concept_App.html
python3 -I make_artifact.py ../dist/viewer/Health_SA_One_Concept_App.html ../dist/artifact/index.html

# 5. test
node test.js ../Health_SA_One_Concept_App.html [screenshot folder]
```

`make_graphics.js` redraws the icons and the social preview image. `dist/` is
generated and not committed. The briefing document is not stored in this
repository.

## Before a real release

- A public web address for `site/`, then rebuild with `--site-url` and switch
  `robots` to `index, follow`.
- The Department's own identity, approved wording, and translations.
- Real facility data from the Master Health Facility List, and live services
  behind sign-in, appointments, records, medicines and messages.
- Usability testing with patients, carers and clinic staff.
