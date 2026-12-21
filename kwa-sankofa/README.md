# Kwa Sankofa · Paul Mnisi — social identity showcase (V04)

A heritage-led identity for Paul Mnisi shown as concept profiles on YouTube,
LinkedIn, Instagram, X, Facebook and TikTok, with six header directions and
the House of Sankofa playlist. Concept only: not connected to any social
account.

| File | What it is |
| --- | --- |
| `Kwa-Sankofa-Social-Showcase_V04.html` | The page as one file (970 KB). Every image, the icon and all metadata are embedded. Send it on WhatsApp, email it or open it in any browser. |
| `site/` | The same page ready to upload: `index.html`, `og-image.jpg` (the link-preview picture) and `.htaccess` (security settings for the folder). |
| `TESTING.md` | Device and viewer test results. |
| `src/` | Build scripts, the 11 images from V03 and the YouTube playlist data. |

## Opening and sharing it

| Where | What happens |
| --- | --- |
| WhatsApp (as a document) | Opens in WhatsApp's viewer on iPhone and Android with every image and section. No internet is needed except for YouTube. |
| iPhone and iPad | Tap to preview, or Share → Save to Files. Links open YouTube. |
| Android | Opens in Chrome, or any browser or HTML viewer. |
| Computer | Any browser. Print or save as PDF from the browser's print menu. |
| A web link | Upload `site/` (below). WhatsApp, Facebook, X and LinkedIn then show a preview card with the picture, title and description. |

The page needs no JavaScript. Choosing a header direction and switching
between phone and wide previews use plain HTML and CSS, so they also work in
viewers that don't run scripts (WhatsApp on iPhone, the Files app). The only
script adds a **Play here on this page** button for the YouTube player, and
only when the page is opened from a web address. Opened as a file, YouTube
links open the YouTube app or site instead, because YouTube refuses to play
embedded videos inside a page opened from a file.

## Hosting it as a link

The link tags point to **https://paulmnisi.com/kwa-sankofa/**. To publish it
there:

1. In Hostinger's File Manager, open `public_html` and create a folder named
   `kwa-sankofa`.
2. Upload the three files from `site/` into it: `index.html`, `og-image.jpg`
   and `.htaccess`. (If you upload the zip instead, check that the files end
   up directly in `public_html/kwa-sankofa/`, not in a folder inside it.)
3. Open https://paulmnisi.com/kwa-sankofa/ and paste the link into a WhatsApp
   chat to see the preview card.

The `.htaccess` is needed because paulmnisi.com's site-wide security policy
blocks inline scripts and embedded players. Without it the page still shows
in full; only the in-page player button is missing. paulmnisi.com also sends
`noindex`, and the page itself asks search engines not to index it, because it
shows mock profiles of a real person.

To host it somewhere else, rebuild with that address:

```sh
node src/build.mjs --site-url https://example.com/kwa-sankofa/
```

## Changes from V03

- Readable everywhere: V03 drew the logo, channel menu, previews and header
  options with JavaScript, so they were blank in WhatsApp's iPhone viewer and
  other viewers that don't run scripts. V04 is plain HTML and CSS.
- Accurate YouTube labels: the supplied link is the **House of Sankofa**
  playlist, published by **The Hustlers Corner SA Podcast** channel, not a
  Kwa Sankofa channel. The page now says so and lists all nine episodes, with
  guest, topics, running time and a link to each (checked on YouTube on
  21 December 2026).
- The YouTube player no longer shows an error when the page is opened as a
  file; it becomes a link that opens YouTube.
- All six channel previews show at once, each in a phone frame, with a wide
  view for desktop. Choosing a header updates the hero and every preview.
- A 1200 × 630 link-preview picture (`og-image.jpg`, 106 KB), a home-screen
  icon, and complete title, description, Open Graph, X card and schema.org
  metadata.
- Heavier, darker text, larger tap targets and descriptions for screen
  readers. axe-core finds no WCAG 2.2 AA issues.

## Rebuilding

From this folder, with Node and Playwright:

```sh
node src/render-assets.mjs   # og-image.jpg and the home-screen icon
node src/build.mjs           # the single file and site/
AXE_PATH=/path/to/node_modules/axe-core node tests/check.mjs
```

`src/youtube.json` holds the playlist's episode titles and running times. Edit
it if the playlist changes.
