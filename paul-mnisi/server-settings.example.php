<?php
/*
 * Settings for the Paul Mnisi website on Hostinger. A template: it holds no real address or password.
 *
 * Copy this file to the server OUTSIDE public_html, as
 *     domains/<your-domain>/private/paul-mnisi.php
 * so that it sits beside public_html, never inside it. The web server cannot serve it from there,
 * and it never goes into the Git repository. Fill in the values below in hPanel's File Manager.
 * See paul-mnisi/DEPLOY.md, step 6.
 *
 * Without this file the site still works: it stays hidden from search engines, and the forms
 * tell visitors that nothing was sent.
 */
return [
    // The site's address, with https:// and no slash at the end. Leave empty to use whatever address
    // the visitor typed (handy on the temporary *.hostingersite.com address before the domain is live).
    'site_url' => 'https://example.com',

    // false while the site is a concept: search engines and crawlers are asked to stay away.
    // Set to true once Paul has approved the photographs and copy, to launch the site to search.
    'indexing' => false,

    // Who receives each form. One list for every form:
    //     'mail_to' => ['bookings@example.com'],
    // or a list per form ('list', 'book', 'partner', 'contact'), with 'default' for the rest:
    'mail_to' => [
        'default' => ['hello@example.com'],
        'book' => ['bookings@example.com'],
        'partner' => ['partnerships@example.com'],
    ],

    // The mailbox the website sends from: create it in hPanel > Emails, on the site's own domain
    // (for example website@example.com). Replies go to the visitor, not to this address.
    'mail_from' => 'website@example.com',
    'mail_from_name' => 'Paul Mnisi website',

    // 'smtp' (recommended): sends through the mailbox above, so mail is signed for the domain and
    // reaches inboxes. 'mail': PHP's mail(), which Hostinger limits to 100 messages a day.
    'transport' => 'smtp',
    'smtp' => [
        'host' => 'smtp.hostinger.com',
        'port' => 465,          // 465 with 'ssl', or 587 with 'tls'
        'secure' => 'ssl',
        'user' => 'website@example.com',
        'pass' => '',           // the mailbox password; or leave empty and set PM_SMTP_PASS where the plan offers environment variables
        'timeout' => 10,
    ],

    // Rate limits: forms from one visitor's address in an hour, and forms in a day in all.
    'limits' => ['per_ip_hour' => 5, 'per_day' => 80],

    // Only if the site sits behind a proxy you run yourself that passes the visitor's address on:
    // that proxy's IP addresses. Leave empty on Hostinger.
    'trusted_proxies' => [],

    // Where the rate-limit counts are kept. Empty means a folder beside this file.
    'data_dir' => '',
];
