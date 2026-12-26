<?php
/*
 * Shared by index.php, contact.php, robots.php and sitemap.php.
 *
 * The settings live outside public_html, in ../private/paul-mnisi.php, so the web server never
 * serves them and they are never part of the repository. Copy
 * paul-mnisi/server-settings.example.php there and fill it in (see paul-mnisi/DEPLOY.md).
 * Without that file the site still works: the forms say that nothing was sent.
 */
declare(strict_types=1);

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === basename(__FILE__)) {
    http_response_code(404);
    exit;
}

function pm_settings(): array
{
    static $settings = null;
    if ($settings !== null) {
        return $settings;
    }
    $defaults = [
        'site_url' => '',
        'hide_from_search' => false,
        'mail_to' => [],
        'mail_from' => '',
        'mail_from_name' => 'Paul Mnisi website',
        'transport' => 'smtp',
        'smtp' => ['host' => 'smtp.hostinger.com', 'port' => 465, 'secure' => 'ssl', 'user' => '', 'pass' => '', 'timeout' => 10],
        'limits' => ['per_ip_hour' => 5, 'per_day' => 80],
        'trusted_proxies' => [],
        'data_dir' => '',
    ];
    $file = getenv('PM_SETTINGS') ?: dirname(__DIR__) . '/private/paul-mnisi.php';
    ob_start();                                                  // nothing typed above its first line reaches the page
    try {
        $loaded = is_file($file) ? include $file : [];
    } catch (Throwable $e) {
        // A slip in the file, such as a missing comma. The site carries on as if it were not there: the
        // page still opens, and the forms say that nothing was sent. PHP's own
        // words for it can quote the file, password and all, so the log gets only the line.
        error_log('Paul Mnisi website: the settings file has a mistake on or just before line ' . $e->getLine() . ' and was not used');
        $loaded = [];
    }
    ob_end_clean();
    $settings = array_replace($defaults, is_array($loaded) ? $loaded : []);
    $settings['smtp'] = array_replace($defaults['smtp'], (array) ($settings['smtp'] ?? []));
    $settings['limits'] = array_replace($defaults['limits'], (array) ($settings['limits'] ?? []));
    // Secrets may come from the environment instead of the file, where a plan offers that.
    foreach (['PM_SMTP_USER' => 'user', 'PM_SMTP_PASS' => 'pass'] as $env => $key) {
        $value = getenv($env);
        if (is_string($value) && $value !== '') {
            $settings['smtp'][$key] = $value;
        }
    }
    if ($settings['data_dir'] === '') {
        $settings['data_dir'] = dirname($file) . '/paul-mnisi-data';
    }
    $settings['_file_found'] = is_file($file);
    return $settings;
}

/* The site's own address, such as https://paulmnisi.co.za, with no slash at the end. */
function pm_base_url(): string
{
    $set = rtrim(strtolower(trim((string) pm_settings()['site_url'])), '/');
    if (preg_match('#^https?://[a-z0-9.-]+(:\d{1,5})?$#', $set)) {
        return $set;
    }
    if (pm_on_domain()) {
        return 'https://' . PM_DOMAIN;
    }
    $host = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));
    if (!preg_match('/^[a-z0-9.-]+(:\d{1,5})?$/', $host)) {
        $host = strtolower((string) ($_SERVER['SERVER_NAME'] ?? 'localhost'));
    }
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (int) ($_SERVER['SERVER_PORT'] ?? 0) === 443;
    return ($https ? 'https' : 'http') . '://' . $host;
}

/*
 * Puts the web server's rules in place. Their file, .htaccess, starts with a dot, so phones and
 * computers hide it and it is easily left behind in an upload. htaccess.txt carries the same text
 * under a visible name: when .htaccess is missing, or holds an older version of these rules (whose
 * script fingerprints would block a newer page), it is written from there. Rules in .htaccess that
 * are not the site's own are kept. If the folder cannot be written to, the site works without them.
 */
function pm_install_rules(string $dir = __DIR__): bool
{
    $begin = '# BEGIN Paul Mnisi website';
    $end = '# END Paul Mnisi website';
    $rules = trim((string) @file_get_contents($dir . '/htaccess.txt'));
    if (strpos($rules, $begin) !== 0 || substr($rules, -strlen($end)) !== $end) {
        return false;                                            // not there, or cut short in the upload
    }
    $file = $dir . '/.htaccess';
    $now = '';
    if (file_exists($file) || is_link($file)) {
        $now = is_link($file) || !is_writable($file) ? false : @file_get_contents($file);
        if ($now === false) {
            return false;
        }
    }
    $from = strpos($now, $begin);
    $to = $from === false ? false : strpos($now, $end, $from);
    if ($from !== false && $to !== false) {
        $new = substr($now, 0, $from) . $rules . substr($now, $to + strlen($end));
    } elseif (preg_match('/^# Paul Mnisi website: rules for .*?^  AddOutputFilterByType DEFLATE [^\n]*\n<\/IfModule>/ms', $now, $old, PREG_OFFSET_CAPTURE)) {
        // The rules as they were before they had BEGIN and END lines.
        $new = substr($now, 0, $old[0][1]) . $rules . substr($now, $old[0][1] + strlen($old[0][0]));
    } else {
        $new = (trim($now) === '' ? '' : rtrim($now) . "\n\n") . $rules . "\n";
    }
    if ($new === $now) {
        return false;
    }
    // Written beside it first and then swapped in, so the server never reads half a file.
    $tmp = $dir . '/.htaccess.' . bin2hex(random_bytes(6));
    if (@file_put_contents($tmp, $new) === strlen($new) && @chmod($tmp, 0644) && @rename($tmp, $file)) {
        return true;
    }
    @unlink($tmp);
    return false;
}

/*
 * Whether search engines may list the page. The site was opened to them in December 2026, on its own domain
 * only: on any other address, such as Hostinger's temporary one, it stays out, so no second copy is listed.
 * 'hide_from_search' => true in the settings closes it again. The older 'indexing' setting is no longer read.
 */
const PM_DOMAIN = 'paulmnisi.com';

function pm_on_domain(): bool
{
    $host = (string) preg_replace('/:\d+$/', '', strtolower((string) ($_SERVER['HTTP_HOST'] ?? '')));
    return in_array($host, [PM_DOMAIN, 'www.' . PM_DOMAIN], true);
}

function pm_indexing(): bool
{
    return pm_on_domain() && pm_settings()['hide_from_search'] !== true;
}

/* The visitor's address. Forwarded headers count only from a proxy named in the settings. */
function pm_client_ip(): string
{
    $remote = (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
    if (in_array($remote, (array) pm_settings()['trusted_proxies'], true)) {
        $forwarded = pm_forwarded_ip();
        if ($forwarded !== '') {
            return $forwarded;
        }
    }
    return $remote;
}

/* The address the last proxy says it was called from, or ''. Earlier entries are whatever the visitor sent. */
function pm_forwarded_ip(): string
{
    $entries = explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['HTTP_X_REAL_IP'] ?? ''));
    $last = trim((string) end($entries));
    return filter_var($last, FILTER_VALIDATE_IP) ? $last : '';
}
