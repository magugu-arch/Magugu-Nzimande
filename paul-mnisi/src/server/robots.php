<?php
/*
 * /robots.txt (see .htaccess). While the site is a concept ('indexing' is not true in the settings)
 * it asks every crawler to stay out, AI crawlers included, so the concept photographs of Paul are not
 * collected before he approves them. At launch it lets them in and names the sitemap.
 */
declare(strict_types=1);
require __DIR__ . '/_site.php';

header('Content-Type: text/plain; charset=utf-8');
header('Cache-Control: public, max-age=3600');
if (pm_indexing()) {
    echo "User-agent: *\nAllow: /\n\nSitemap: " . pm_base_url() . "/sitemap.xml\n";
} else {
    echo "User-agent: *\nDisallow: /\n";
}
