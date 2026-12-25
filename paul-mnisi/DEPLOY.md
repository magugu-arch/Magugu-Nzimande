# Putting Paul Mnisi's website on Hostinger

**Do not publish before Paul has approved the concept photographs and copy.** Until then the site
can go on Hostinger's temporary address with search engines kept out (the default, see step 6).

## What the site is

A static site with a small PHP part. There is no Node.js, no framework, no database and no build on
the server.

| Part | What it is |
| --- | --- |
| The page | `hosted/index.html`: one page with its own router. Every "page" is a `#` address (`/#about`, `/#book`), so a refresh or a shared link always loads `/` and the page opens where it should. |
| Photographs, icons | `hosted/img/*.webp`, `hosted/*.png`, `manifest.webmanifest`, `paul-mnisi-share.jpg`. Each is named in the page with a fingerprint (`?v=...`), so browsers and the CDN keep it for a year and still fetch a new one the day it changes. |
| `index.php` | Serves the page with its full address filled in: canonical link, link-preview image, structured data. Keeps the page out of search engines until launch. |
| `contact.php` | Takes the four forms (Culture List, Book Paul, Partner, Contact) and emails each one to Paul's team over SMTP. Checks every field again, turns bots away, limits how many can come from one connection, and never emails anyone but the team. |
| `.htaccess` | HTTPS and one address, security headers (a Content-Security-Policy that allows only the page's own scripts), caching, compression, `robots.txt`, `sitemap.xml`, the 404 page, and blocks for files nobody should fetch. |
| `htaccess.txt` | The same rules under a name phones and computers do not hide. If `.htaccess` was left out of an upload, or is an old one, `index.php` writes it from this file the first time the page is opened. Nobody can fetch it. Leave it where it is. |
| `404.php`, `404.html` | A mistyped address gets the site's own "page not found" page, with status 404. |
| `robots.php`, `sitemap.php` | `robots.txt` and `sitemap.xml` for whatever address the site is on. Crawlers are kept out until launch. |
| `_site.php` | Shared by the PHP files: reads the settings file. |

The settings, with the mailbox password, live in **one file outside `public_html`**, never in the
repository and never where the web server can serve it.

## The settings to use

| Setting | Value |
| --- | --- |
| Plan | **Web Hosting, Business**. Its CDN puts copies of the site in Johannesburg and further afield, and it has daily backups. **Premium** is enough if hPanel shows the CDN on it too: the site needs nothing else Business adds. No VPS, no Node.js plan. |
| Server location | **United Kingdom** (or, if not offered, the Netherlands or France). Hostinger has no data centre in Africa; Europe is the closest well-connected choice for South Africa and is close for Europe and the US. The CDN then serves South Africa from Johannesburg, and Asia and Australia from their own points. The list on offer depends on the plan and is shown in hPanel when the site is set up. |
| Build command | `python3 paul-mnisi/src/build.py`, run on your own computer (Python 3.9 or later, with Pillow: `pip install pillow`). Nothing is built on Hostinger. |
| Start command | None. It is not a Node.js app; Hostinger's web server serves the files and runs the PHP. |
| Publish directory | The **contents** of `paul-mnisi/hosted/` go into `public_html/`. If the hidden `.htaccess` gets left out, the site writes it itself from `htaccess.txt`. |
| PHP version | 8.1 or later (8.3 tested). Hostinger's default is fine. |
| Package manager | None on the server. |
| Environment variables | Not needed. On Hostinger's web hosting, the PHP part reads its settings from `private/paul-mnisi.php` beside `public_html`. If a plan offers environment variables to PHP, `PM_SMTP_USER` and `PM_SMTP_PASS` are read instead of the file's values. |
| Database | None. Form messages go by email; nothing is stored apart from an hour's count per connection for the rate limit, kept in `private/`, with each IP address hashed. |
| Domain | Paul's own domain, pointed at Hostinger (the plan's free domain, or Hostinger's nameservers for one he has). The site answers on the bare domain; `www.` is sent there. |
| SSL / HTTPS | Hostinger's free certificate, set up in hPanel > Security > SSL. `.htaccess` sends every `http://` request to `https://` and adds HSTS. |
| Email | A mailbox on the domain for the site to send from, such as `website@<domain>` (hPanel > Emails). Booking enquiries go to Paul's own booking address, the one that manages his bookings; the other forms go there too until other addresses are chosen. That address is set only in the private settings file (step 6), never in this public repository. |

## What the plan cannot do, and what the site does instead

- **Nothing in the site needs more than web hosting.** There is no Node.js, server-side rendering,
  database, background job or WebSocket.
- **Hostinger limits mail sent by PHP's `mail()`** to 10 a minute and 100 a day, so the forms send
  through the mailbox over SMTP instead. Each mailbox has its own daily limit too. The site caps
  itself at 80 forms a day and 5 an hour from one connection; change both in the settings. A send that
  fails because the mail server is down is not counted.
- **The Culture List is not a mailing list yet.** A sign-up is emailed to the team, who add the
  address to whatever mailing service Paul chooses (Mailchimp, Brevo and others ask the person to
  confirm). A service of his own can replace this later without changing the page.
- **Git deployment** in hPanel copies a whole repository branch into `public_html`. This repository
  holds other projects too, so it must not be connected as it is (see "Updating", option B).

## Steps

1. **Buy the plan** with the domain, and choose the server location above when asked.
2. **Point the domain** at Hostinger if it is registered elsewhere, and wait until hPanel shows it as
   connected. Until then the site can use the temporary `*.hostingersite.com` address hPanel gives.
3. **Turn on SSL** (hPanel > Security > SSL) for the domain. Leave the certificate checks folder,
   `public_html/.well-known/`, alone: `.htaccess` lets it through.
4. **Turn on the CDN** (hPanel > Performance > CDN), if the plan has it.
5. **Build and package** on your computer:

   ```sh
   python3 paul-mnisi/src/build.py
   (cd paul-mnisi/hosted && zip -r ~/paul-mnisi-public_html.zip .)
   unzip -l ~/paul-mnisi-public_html.zip | grep htaccess    # lists .htaccess and htaccess.txt
   ```

   The zip is made outside the repository so it is never committed. On Windows, zip the folder's
   contents with 7-Zip, or upload them in File Manager. A hidden `.htaccess` left behind does no harm:
   the site writes it from `htaccess.txt`.
6. **Write the settings.** In hPanel > Files > File Manager, open `domains/<domain>/` (the folder
   that holds `public_html`). Make a folder named `private` beside `public_html`, not inside it.
   Upload the prepared settings file `paul-mnisi.php` into it (sent privately on 10 December 2026,
   with Paul's booking address already in `mail_to`; it is kept out of this public repository). Without
   that file, upload `paul-mnisi/server-settings.example.php`, rename it `paul-mnisi.php` and put Paul's
   booking address in `mail_to`. Then fill in:
   - `site_url`: `https://<domain>` (or leave it empty while on the temporary address);
   - `mail_to`: who gets each form (in the prepared file, bookings and, for now, every other form go to
     Paul's booking address);
   - `mail_from` and `smtp.user`: the website mailbox; `smtp.pass`: its password;
   - leave `indexing` at `false` until Paul has approved the site.

   Without this file the site still works: the forms say nothing was sent, and it stays out of search.
7. **Upload the site.** In File Manager, open `public_html`. Delete Hostinger's placeholder page
   (`default.php` or `index.html`) if there is one. Upload `paul-mnisi-public_html.zip` and use **Extract**,
   choosing `public_html` itself as the destination. If Extract makes a sub-folder, move its contents up
   a level. `public_html` should hold `index.php`, `htaccess.txt` and `img/` directly. Then open the
   site once: that puts `.htaccess` in place if it is missing.
8. **Check it** (see "Checks after each upload" below) on the temporary address or the domain.
9. **At launch**, once Paul has approved the photographs and copy:
   - set `'indexing' => true` in `private/paul-mnisi.php`. The page then invites search engines in,
     `robots.txt` opens and `sitemap.xml` appears;
   - in `src/body.html`, update the privacy notice: name Hostinger as the host and email provider,
     say that each IP address is kept, hashed, for an hour to stop abuse of the forms, and add the
     retention periods and Information Officer it already says will be added. Then rebuild and upload;
   - clear the CDN's cache, so the change shows at once;
   - submit `https://<domain>/sitemap.xml` in Google Search Console.

## Checks after each upload

From any computer (replace the domain):

```sh
curl -sI https://<domain>/ | grep -iE "^HTTP|content-security|strict-transport|x-robots"
curl -sI http://<domain>/ | grep -iE "^HTTP|^location"          # 301 to https://
curl -sI https://www.<domain>/ | grep -iE "^HTTP|^location"     # 301 to the bare domain
curl -s  https://<domain>/robots.txt                             # Disallow until launch
curl -s -o /dev/null -w "%{http_code}\n" https://<domain>/no-such-page    # 404
curl -s -o /dev/null -w "%{http_code}\n" https://<domain>/_site.php       # 403
```

Then, in a browser on a phone and a computer:

1. Every menu item opens its page, and a refresh leaves you on the same page.
2. `https://<domain>/anything` shows the site's own "page not found" page.
3. Send each of the four forms once, with your own email address. Each arrives in the chosen inbox,
   and Reply answers the person who filled it in. If a form says it "isn't connected to an inbox
   yet", the settings file is missing, misnamed or has a typing mistake in it (a missing comma, say; the
   error log gives the line, and the rest of the site carries on); if it says something went wrong, the mailbox
   address or password is wrong: hPanel's error log (Advanced > Error logs) names the step that failed.
   If it says the website has reached its limit for today, the day's cap was used up; it starts again at
   02:00 South African time. If a form's place says "This form needs JavaScript" in a browser that runs
   scripts, `.htaccess` belongs to another build: see *Rolling back*.
4. Share the address in WhatsApp: the preview shows Paul's photograph and the title.
5. The browser's console shows no errors (the Content-Security-Policy reports any it blocks there).

## Updating the site

**Option A, by hand (works now).** Change the files in `paul-mnisi/src/`, rebuild, and upload the
new `hosted/` contents over the old ones (zip and Extract, overwriting), then open the site once.
`.htaccess` carries the security policy's fingerprints of the page's scripts, and an old one would block
the new page's script: opening the site brings it up to date from `htaccess.txt`. The settings file in `private/` is never part of an upload, so it is never overwritten.
If the CDN is on, clear its cache afterwards (hPanel > Performance > CDN > Purge cache), so visitors
get the new page at once. Do the same after changing the settings file, the launch switch included.

**Option B, from GitHub (optional).** hPanel > Advanced > Git can deploy a branch into
`public_html` and redeploy on every push. Because this repository holds other projects, it needs a
branch that holds only the contents of `paul-mnisi/hosted/`, published from it after each build, for
example with `git subtree split --prefix paul-mnisi/hosted`. That branch, and any automation for it,
is to be agreed before it is made. A Git deploy never touches `private/`, so the settings survive it.

## Rolling back

Re-upload the previous build: every commit of `paul-mnisi/hosted/` is a complete site. Hostinger's
backups (hPanel > Files > Backups) can also restore `public_html` as it was.

Builds from 23 December 2026 on put their own `.htaccess` in place. An older one does not. Upload it as
its zip and use Extract in File Manager, so its hidden `.htaccess` comes too; do not unzip it on your
own device first. If its forms say "This form needs JavaScript", the newer build's `.htaccess` is still
there and blocks the older page's script. Delete `.htaccess` in `public_html` (after the upload, not
before, or the newer site writes it back), then open the site again. Uploading the newest build
again also puts everything right.

## Security notes

- The mailbox password exists only in `private/paul-mnisi.php` on the server (or an environment
  variable). Nothing in the page, the repository or `public_html` holds a secret.
- `contact.php` accepts posts only from the site's own pages, checks every field against the same
  rules as the page, refuses line breaks in one-line fields (so nothing can be added to the email's
  headers), quotes the sender's name, and sends only to the addresses in the settings.
- The Content-Security-Policy lets the page run only its own scripts (by hash), load only its own
  files, and send forms only to itself; the page cannot be framed by another site.
- Directory listings are off, and `.htaccess`, `htaccess.txt`, `_site.php`, `404.html` and hidden files are not served.
- `index.php` may write one file in `public_html`: `.htaccess`, and only with the text of `htaccess.txt`.
- Keep the Hostinger account itself safe: two-factor sign-in in hPanel, and the mailbox password
  used nowhere else.
