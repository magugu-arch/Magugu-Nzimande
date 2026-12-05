# The Heart of Creative Excellence (concept website)

A website for the Gauteng Provincial Flagship Creative Economy Programme
(2026/27 to 2028/29): eight pages, a one-file version for WhatsApp, and full
search and share metadata. It is a concept for approval. The footer says so,
and search engines are asked not to list it until the notice is switched off
(see [Switches](#switches)).

## What is here

| File | What it is |
| --- | --- |
| `site/` | The hosted website. Upload the contents of this folder to any web host. |
| `Gauteng_Creative_Economy.html` | The whole site in one 3 MB file: all pages, images and fonts inside, no JavaScript. Send it on WhatsApp or email; it opens offline on any phone or computer. A copy sits in `site/` for the footer's download link. Phone previewers (WhatsApp, Files, the Claude app) block link taps, so its page buttons are not links: each page has a hidden radio button and the buttons are its labels. A page opens over Home at its own top, and Home keeps its place. |
| `og-image.jpg` | 1200 × 630 share image for posts and slides. |
| `src/` | Source: `build.py`, `styles.css`, `config.json`, the page files in `pages/`, the 40 source images and the two open-licence fonts. |
| `tests/check.js` | Browser check run in CI (see [Testing](#testing)). |

## The pages

| Page | Address | What it covers |
| --- | --- | --- |
| Home | `/` | The programme, four doorways (events, opportunities, get seen, partner), the five corridors, Year 1 headline figures with their evidence status, disciplines, roadmap, channels |
| Corridors | `/corridors/` | East, Central, North, West, South: the Year 1 platform in each, and what each corridor hub will hold |
| Events | `/events/` | The five Year 1 platforms, what every event page will answer, access, culture for every generation |
| Opportunities | `/opportunities/` | Types of opportunity, status labels, how to apply, help and learning |
| Creatives | `/creatives/` | Disciplines, profiles, suppliers and traders, marketplace, the Digital Creative Passport |
| Impact | `/impact/` | Evidence labels, the Year 1 close-out table, nine objectives, the reporting cycle, the public dashboard rule |
| Partner | `/partner/` | Seven partnership pathways, how partnering works, legacy, contact |
| About | `/about/` | Programme facts, roadmap, accessibility, privacy, questions and answers, contact |

## Opening and sharing it

| Where | How |
| --- | --- |
| Android | Open the link in Chrome. Menu → Add to Home screen installs it with The Heart symbol icon (ivory on Heart Blue). Pages you have opened stay readable offline. |
| iPhone | Open the link in Safari. Share → Add to Home Screen. Text follows the phone's text-size setting. |
| WhatsApp | Paste the link: the preview shows the page title, description and picture. Or send `Gauteng_Creative_Economy.html` as a document; it opens in WhatsApp's viewer with a row of page buttons along the top. |
| Computer | Any current browser. Works with keyboard only and with screen readers. |

## Building

Needs Python 3.9 or later and Pillow (`pip install pillow`). From this folder:

```sh
python3 -I src/build.py                                  # uses site_url from config.json
python3 -I src/build.py --site-url https://example.gov.za/   # for another address
```

The build makes the responsive WebP images, share images, icons, the sitemap,
the one-file version and the hashed stylesheet, and warns if an image is used
twice or not at all.

## Publishing

1. Choose the address (a programme domain, a host such as Hostinger or Netlify,
   or GitHub Pages).
2. Rebuild with `--site-url` set to that address, ending in `/`. Canonical
   links, share previews, the sitemap and the 404 page all depend on it.
3. Upload the contents of `site/`. On Apache hosts (Hostinger included) the
   `.htaccess` file turns on HTTPS, caching, security headers and the 404 page.

The address in `config.json` now is
`https://magugu-arch.github.io/Magugu-Nzimande/gauteng-creative-economy/`.
This repo's GitHub Pages site is served from the `gh-pages` branch, so that
address works once `site/` is copied into a `gauteng-creative-economy/` folder
on that branch. It is not published there yet.

## Switches

All in `src/config.json`. Rebuild after any change.

| Key | Now | What it does |
| --- | --- | --- |
| `site_url` | GitHub Pages path | Public address used in canonical links, share tags and the sitemap. |
| `site_live` | `false` | When `true`, the one-file version's footer links to the live site. |
| `contact_email` | empty | Shows an email button in the Contact sections. Until it or `whatsapp_number` is set, those sections say contact details come at launch. |
| `whatsapp_number` | empty | Shows a WhatsApp chat button, e.g. `+27 82 000 0000`. |
| `concept_notice` | `true` | Shows the concept notice in the footer and asks search engines not to list the pages (`noindex`). Set to `false` once DSAC and Gauteng SACR approve, to remove the notice and open indexing. |

## Search and share metadata

Every page has a unique title and description, a canonical link, Open Graph and
Twitter card tags with its own 1200 × 630 image, and structured data
(WebSite, WebPage, breadcrumbs; the five Year 1 platforms as Events; the
questions and answers as an FAQ). `sitemap.xml` lists every page with its
images; `robots.txt` points to it. The web app manifest, icons and theme colour
cover Android, iPhone and desktop installs.

## Accessibility and performance

- Aims at WCAG 2.2 AA: contrast, visible focus, skip link, landmarks, one `h1`
  per page, alt text on every image, 44 px touch targets.
- No text under 13 px; body text is 17 px at weight 500. Text scales with the
  device's text-size setting.
- Movement switches off when the device asks for reduced motion; frosted
  surfaces turn solid for reduced transparency; contrast rises for high
  contrast.
- No cookies, trackers or third-party requests. The menu works without
  JavaScript. Images load at the size the screen needs.

## Images

All 40 supplied pictures are used, each exactly once across the site, so the
one-file version carries each picture only once. The sources in `src/images/`
are the original uploads saved as high-quality JPEG; the copies inside the
Visual Briefing were more heavily compressed. The briefing's slot 40 repeated
the basket maker (31); the separately uploaded 40th picture, a riverside craft
and food market, illustrates the South corridor (Vaal) on the Corridors page,
and the basket maker now appears on the Events page. The pictures are illustrative
concept images: the footer and the FAQ say they do not show real programme
participants, venues or events, and no caption names a real person. Four (27,
30, 32 and 38) are cropped to take out mountains that read as Cape Town rather
than Gauteng.

Image 17 (the digital artist, home page "Digital creativity") shows a flat-topped
mountain through the window that reads as Cape Town. Cropping it out would lose
the artist's screen, so it is unchanged; replace it with a Gauteng version when
one is available.

## Content notes

- Year 1 figures come from the close-out report and each carries its evidence
  status (Reported, Incomplete, Under reconciliation). Social media reach is not
  published until its definitions are agreed.
- Reporting discrepancies listed in the internal briefing are kept off the
  public site; they belong in the programme's internal reconciliation.
- The programme logo (The Heart of Creative Excellence) is in `src/brand/` as three SVGs: symbol, horizontal and stacked. They are rebuilt from the supplied brand guideline pages: the symbol traced from the artwork, the wordmark set in Bodoni Moda and Montserrat and kept as outlines, in the guide's colours (Heart Blue #324592, midnight #121B3C, gold #C1A366, ivory #F5F2EB). The header uses the horizontal lock-up in full colour, the footer the stacked lock-up reversed, and the icons the symbol reversed. Replace the three files with the official vector artwork when it is supplied; the build makes every other version from them.
- The three logos (DSAC, Gauteng SACR and Moratwe Consultants) are in `src/logos/`, cut whole from the supplied letterhead. They sit only on white, in full colour, as the Gauteng CI guide asks. Replace them with the official logo pack before publication.

## Testing

`tests/check.js` opens every page as an iPhone, an Android phone, a small
Android phone, a tablet and a desktop, and the one-file version with JavaScript
off. It fails on sideways scrolling, missing alt text, broken images, text under
13 px, more or fewer than one `h1`, broken in-page links, small touch targets,
a menu that will not open or close, and console or network errors. In the
one-file version it taps every page button and fails if one needs a link or does
not open its page at the top.

```sh
cd site && python3 -m http.server 8765 &
cd ../tests && npm install playwright && node check.js http://127.0.0.1:8765/ ../Gauteng_Creative_Economy.html shots chromium,webkit
```

The workflow `.github/workflows/gauteng-creative-check.yml` rebuilds the site and
runs this check in WebKit (Safari's engine) and Chromium on every push to this
branch that changes the source, and keeps the screenshots as a run artifact.

## Licences

Headings are set in Playfair Display, a high-contrast transitional serif, and text in
Inter. Both are under the SIL Open Font License; the licence texts are in
`src/fonts/`.
