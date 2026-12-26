<?php
/*
 * /robots.txt (see .htaccess). On the site's own domain it lets every crawler in and names the sitemap. On any
 * other address, or with 'hide_from_search' => true in the settings, it asks them all to stay out.
 */
declare(strict_types=1);
require __DIR__ . '/_site.php';

header('Content-Type: text/plain; charset=utf-8');
header('Cache-Control: public, max-age=300');
if (pm_indexing()) {
    echo "User-agent: *\nAllow: /\n\nSitemap: " . pm_base_url() . "/sitemap.xml\n";
} else {
    echo "User-agent: *\nDisallow: /\n";
}
