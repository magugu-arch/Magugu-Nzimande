<?php
/*
 * The answer to an address that does not exist (set in .htaccess as the 404 page).
 * A person who mistyped a link gets the site's own "page not found" page. A request for a missing
 * file, which is usually a bot trying addresses such as /wp-login.php, gets one line of text, so the
 * whole site is not sent each time.
 */
declare(strict_types=1);

http_response_code(404);
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');
$path = (string) parse_url((string) ($_SERVER['REDIRECT_URL'] ?? $_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH);
if (preg_match('/\.[a-z0-9]{1,8}$/i', $path) && !preg_match('/\.html?$/i', $path)) {
    header('Content-Type: text/plain; charset=utf-8');
    exit("Not found\n");
}
header('Content-Type: text/html; charset=utf-8');
readfile(__DIR__ . '/404.html');
