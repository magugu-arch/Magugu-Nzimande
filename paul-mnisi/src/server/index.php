<?php
/*
 * Serves index.html with the few tags that need the site's full address: the canonical link,
 * og:url, the share image for WhatsApp, Facebook, LinkedIn and X, and the structured data.
 * It works on any domain, the Hostinger temporary address included, without editing a file.
 * Edit the page in paul-mnisi/src and rebuild; never edit index.html on the server by hand.
 * It also puts the web server's rules in place if .htaccess was left out of the upload.
 *
 * Until the settings say 'indexing' => true, the page keeps its "noindex" tag, so search
 * engines leave it out while it is a concept awaiting Paul's approval.
 */
declare(strict_types=1);
require __DIR__ . '/_site.php';
if (pm_install_rules()) {
    // New rules have just been written, but this answer would still go out under the old ones, which block the new
    // page's script. So the browser asks once more. The next request finds the rules in place, so it cannot go round.
    header('Cache-Control: no-store');
    header('Location: /' . ltrim((string) ($_SERVER['REQUEST_URI'] ?? '/'), '/\\'), true, 302);
    exit;
}

// The page has one address. /index.php/anything would show it with every picture missing.
if (stripos((string) parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH), '/index.php/') !== false) {
    require __DIR__ . '/404.php';
    exit;
}

$html = @file_get_contents(__DIR__ . '/index.html');
if ($html === false) {
    http_response_code(500);
    header('Content-Type: text/plain; charset=utf-8');
    exit("The page is missing: upload index.html beside index.php.\n");
}

$base = pm_base_url();
$attr = htmlspecialchars($base, ENT_QUOTES);

// Link previews ignore a relative image address, so the share image gets the full one.
$html = (string) preg_replace(
    '#(<meta (?:property="og:image"|name="twitter:image") content=")(?!https?:)([^"]+)"#',
    '${1}' . $attr . '/${2}"',
    $html
);
$html = (string) preg_replace(
    '#<meta property="og:type"#',
    '<link rel="canonical" href="' . $attr . '/">' . "\n" . '<meta property="og:url" content="' . $attr . '/">' . "\n" . '<meta property="og:type"',
    $html,
    1
);

// Structured data: every id, address and image becomes a full address. Only the JSON-LD block changes.
$html = (string) preg_replace_callback(
    '#(<script type="application/ld\+json">)(.*?)(</script>)#s',
    function (array $m) use ($base): string {
        $root = '"' . addcslashes($base, '"\\');                 // "https://example.com (no closing quote)
        $json = $m[2];
        $json = str_replace('"@id": "#website",', '"@id": ' . $root . '/#website",' . "\n      \"url\": " . $root . '/",', $json);
        $json = str_replace('"@id": "#home",', '"@id": ' . $root . '/#home",' . "\n      \"url\": " . $root . '/",', $json);
        $json = (string) preg_replace('#"@id": "\##', '"@id": ' . $root . '/#', $json);
        $json = (string) preg_replace('#"(image|contentUrl)": "(?!https?:)([^"]+)"#', '"$1": ' . $root . '/$2"', $json);
        return $m[1] . $json . $m[3];
    },
    $html,
    1
);

if (pm_indexing()) {
    $html = (string) preg_replace('#\s*<!--[^>]*?"index, follow"[^>]*?-->#', '', $html, 1);
    $html = str_replace('<meta name="robots" content="noindex, nofollow">', '<meta name="robots" content="index, follow">', $html);
} else {
    header('X-Robots-Tag: noindex, nofollow');
}

$etag = '"' . substr(hash('sha256', $html), 0, 32) . '"';
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
header('ETag: ' . $etag);
if (trim((string) ($_SERVER['HTTP_IF_NONE_MATCH'] ?? '')) === $etag) {
    http_response_code(304);
    exit;
}
echo $html;
