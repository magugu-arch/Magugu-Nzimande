<?php
/*
 * Shared by index.php, contact.php, robots.php and sitemap.php.
 *
 * The settings live outside public_html, in ../private/paul-mnisi.php, so the web server never
 * serves them and they are never part of the repository. Copy
 * paul-mnisi/server-settings.example.php there and fill it in (see paul-mnisi/DEPLOY.md).
 * Without that file the site still works: it stays hidden from search engines and the
 * forms say that nothing was sent.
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
        'indexing' => false,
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
    $loaded = is_file($file) ? include $file : [];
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
    $host = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));
    if (!preg_match('/^[a-z0-9.-]+(:\d{1,5})?$/', $host)) {
        $host = strtolower((string) ($_SERVER['SERVER_NAME'] ?? 'localhost'));
    }
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (int) ($_SERVER['SERVER_PORT'] ?? 0) === 443;
    return ($https ? 'https' : 'http') . '://' . $host;
}

function pm_indexing(): bool
{
    return pm_settings()['indexing'] === true;
}

/* The visitor's address. Forwarded headers count only from a proxy named in the settings. */
function pm_client_ip(): string
{
    $remote = (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
    if (in_array($remote, (array) pm_settings()['trusted_proxies'], true)) {
        $forwarded = trim(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? ''))[0]);
        if (filter_var($forwarded, FILTER_VALIDATE_IP)) {
            return $forwarded;
        }
    }
    return $remote;
}
