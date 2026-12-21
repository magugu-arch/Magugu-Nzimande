# Device and viewer test results

Run on 21 December 2026 with `tests/check.mjs`: 34 of 34 checks pass.

The checks use Playwright's Chromium with each device's screen, touch input and
browser identity. They are not physical phones. WebKit (Safari's engine) is not
installed in the build environment, so the iPhone rows are emulated in
Chromium; open the file once on a real iPhone before a client sees it.

- **No JavaScript** stands in for WhatsApp's document viewer on iPhone, the
  Files app (Quick Look) and Android HTML viewers, which don't run scripts.
- **Offline** runs block every network request and record any attempt.
- **Hosted** runs serve `site/` locally with the Content-Security-Policy from
  `site/.htaccess`, so a policy that blocked the page would show up here.

| Where | Check | Result | Detail |
| --- | --- | --- | --- |
| iPhone · WhatsApp document / Files (no JavaScript, offline) | Logo and every artwork panel show | Pass | 45 panels |
| iPhone · WhatsApp document / Files (no JavaScript, offline) | Six channel previews, six header directions, nine episode links | Pass | 6 · 6 · 9 |
| iPhone · WhatsApp document / Files (no JavaScript, offline) | No sideways scroll | Pass | 0 px |
| iPhone · WhatsApp document / Files (no JavaScript, offline) | No in-page player button without JavaScript | Pass |  |
| iPhone · WhatsApp document / Files (no JavaScript, offline) | Choosing a header updates every preview banner (CSS only) | Pass | 6 banners → Stories that bring us back |
| iPhone · WhatsApp document / Files (no JavaScript, offline) | No network requests (everything embedded) | Pass | 0 requests |
| iPhone · WhatsApp document / Files (no JavaScript, offline) | Page identical with and without JavaScript when opened as a file | Pass |  |
| iPhone · WhatsApp document / Files (no JavaScript, offline) | axe-core: no WCAG 2.2 A/AA or best-practice violations | Pass | 0 violations |
| Every width 320–1440 px | No sideways scroll | Pass | 320, 360, 390, 414, 768, 1024, 1280, 1440 |
| Android · Chrome opening the file (offline) | Logo and every artwork panel show | Pass | 45 panels |
| Android · Chrome opening the file (offline) | Six channel previews, six header directions, nine episode links | Pass | 6 · 6 · 9 |
| Android · Chrome opening the file (offline) | No script errors; YouTube opens as a link (no player from a file) | Pass | 0 errors |
| Android · Chrome opening the file (offline) | No network requests | Pass | 0 requests |
| iPhone · Safari (hosted link) | Styles and script allowed by the folder policy | Pass | no policy errors |
| iPhone · Safari (hosted link) | Logo and every artwork panel show | Pass | 45 panels |
| iPhone · Safari (hosted link) | Six channel previews, six header directions, nine episode links | Pass | 6 · 6 · 9 |
| iPhone · Safari (hosted link) | No sideways scroll | Pass | 0 px |
| iPhone · Safari (hosted link) | "Play here" loads the YouTube player in the page | Pass | https://www.youtube-nocookie.com/embed/quDhbHfBBtU?list=PLEx_zhfCFhtMr |
| Android · Chrome / WhatsApp in-app browser (hosted link) | Styles and script allowed by the folder policy | Pass | no policy errors |
| Android · Chrome / WhatsApp in-app browser (hosted link) | Logo and every artwork panel show | Pass | 45 panels |
| Android · Chrome / WhatsApp in-app browser (hosted link) | Six channel previews, six header directions, nine episode links | Pass | 6 · 6 · 9 |
| Android · Chrome / WhatsApp in-app browser (hosted link) | No sideways scroll | Pass | 0 px |
| Android · Chrome / WhatsApp in-app browser (hosted link) | "Play here" loads the YouTube player in the page | Pass | https://www.youtube-nocookie.com/embed/quDhbHfBBtU?list=PLEx_zhfCFhtMr |
| Desktop browser (hosted link) | Styles and script allowed by the folder policy | Pass | no policy errors |
| Desktop browser (hosted link) | Logo and every artwork panel show | Pass | 45 panels |
| Desktop browser (hosted link) | Six channel previews, six header directions, nine episode links | Pass | 6 · 6 · 9 |
| Desktop browser (hosted link) | No sideways scroll | Pass | 0 px |
| Desktop browser (hosted link) | "Play here" loads the YouTube player in the page | Pass | https://www.youtube-nocookie.com/embed/quDhbHfBBtU?list=PLEx_zhfCFhtMr |
| Desktop browser (hosted link) | Wide view shows each preview at full width | Pass | 1 column · 1100 px |
| Desktop browser (hosted link) | axe-core: no WCAG 2.2 A/AA or best-practice violations | Pass | 0 violations |
| WhatsApp · link preview tags | Title, description and absolute image address | Pass | Kwa Sankofa · Paul Mnisi \| Social identity showcase · https://paulmnisi.com/kwa-sankofa/og-image.jpg |
| WhatsApp · link preview tags | Preview image is a JPEG under 300 KB | Pass | 106 KB |
| Single file | Self-contained file size | Pass | 970 KB |
| Computer · Print / Save as PDF | Prints with artwork | Pass | 7891 KB PDF |

Also checked: the HTML validates with html-validate (recommended rules), and
the header choice, wide view and in-page player were checked by eye in
screenshots at 390 px and 1280 px.
