<?php
/*
 * /sitemap.xml (see .htaccess). The site is one page whose sections are reached by #links, which
 * search engines treat as the same address, so the sitemap lists the home page alone. Where
 * the site is closed to search engines (pm_indexing in _site.php) there is no sitemap.
 */
declare(strict_types=1);
require __DIR__ . '/_site.php';

if (!pm_indexing()) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    exit("Not found\n");
}
$page = __DIR__ . '/index.html';
$modified = is_file($page) ? gmdate('Y-m-d', (int) filemtime($page)) : gmdate('Y-m-d');
header('Content-Type: application/xml; charset=utf-8');
header('Cache-Control: public, max-age=300');
echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
echo '  <url><loc>' . htmlspecialchars(pm_base_url() . '/', ENT_XML1) . '</loc><lastmod>' . $modified . "</lastmod></url>\n";
echo "</urlset>\n";
