<?php
/*
 * Receives the site's four forms (Culture List, Book Paul, Partner, Contact) and emails each one
 * to Paul's team. Called by app.js; answers in JSON.
 *
 *   200 {"ok":true}                                sent (or a bot was quietly turned away)
 *   422 {"error":"invalid","field":..,"message":..} a field the browser should have caught
 *   429 {"error":"rate_limited"}                    too many from one address in the last hour
 *   429 {"error":"day_limit"}                       the day's cap reached
 *   503 {"error":"not_configured"}                  no settings file yet: the page says nothing was sent
 *   502 {"error":"send_failed"}                     the mail server refused or could not be reached: nothing was sent
 *   504 {"error":"no_answer"}                       it took the message and then said nothing: it may have been sent
 *   400, 403, 405, 413                              not a request from the site's own forms
 *
 * Nothing is stored apart from a count per hashed IP address for the rate limit, kept outside
 * public_html. No copy is emailed to the visitor, so the form cannot be used to send mail to
 * someone who did not ask for it. Settings: see _site.php and paul-mnisi/DEPLOY.md.
 */
declare(strict_types=1);
require __DIR__ . '/_site.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

function pm_reply(int $status, array $body): void
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/* ----- What each form may send ------------------------------------------------------------ */

const PM_TURNED_DOWN = 1; // the code of an error where the mail server itself refused the message
const PM_NO_ANSWER = 2;   // ... and where it was handed the whole message and never answered
const PM_TYPES = ['Conference or summit', 'Corporate event', 'Government event', 'Festival or concert', 'Launch', 'Awards', 'Private event', 'Recording or broadcast', 'Online event', 'Other'];
const PM_AUDIENCES = ['Under 100 people', '100 to 500 people', '500 to 2,000 people', 'More than 2,000 people', 'Not sure yet'];
const PM_SERVICES = ['MC and hosting', 'Panel moderation', 'Speaking', 'Voice-over', 'DJ set or live performance', 'Live recording', 'Something else'];
const PM_FORMATS = ['Series sponsorship', 'Branded storytelling', 'Live recording', 'Commissioned content', 'Institutional partnership', 'Music', 'Not sure yet'];

// field => [label in the email, kind, required, limit or choices]
const PM_FORMS = [
    'list' => [
        'title' => 'Culture List sign-up',
        'anchor' => 'home',
        'fields' => [
            'email' => ['Email address', 'email', true, 254],
        ],
    ],
    'book' => [
        'title' => 'Booking enquiry',
        'anchor' => 'book',
        'fields' => [
            'service' => ['Service', 'choice', true, PM_SERVICES],
            'date' => ['Event date', 'date', true, 0],
            'city' => ['City or venue', 'text', true, 200],
            'type' => ['Event type', 'choice', true, PM_TYPES],
            'audience' => ['Expected audience', 'choice', true, PM_AUDIENCES],
            'brief' => ["Paul's role and the brief", 'long', true, 5000],
            'budget' => ['Budget indication', 'text', false, 200],
            'name' => ['Name', 'text', true, 200],
            'organisation' => ['Organisation', 'text', false, 200],
            'email' => ['Email address', 'email', true, 254],
            'phone' => ['Phone', 'text', false, 120],
            'notes' => ['Accessibility or logistics notes', 'long', false, 5000],
        ],
    ],
    'partner' => [
        'title' => 'Partnership enquiry',
        'anchor' => 'partner',
        'fields' => [
            'organisation' => ['Organisation', 'text', true, 200],
            'name' => ['Name', 'text', true, 200],
            'email' => ['Email address', 'email', true, 254],
            'format' => ['Interested in', 'choice', true, PM_FORMATS],
            'message' => ['What they have in mind', 'long', true, 5000],
        ],
    ],
    'contact' => [
        'title' => 'Message',
        'anchor' => 'contact',
        'fields' => [
            'name' => ['Name', 'text', true, 200],
            'email' => ['Email address', 'email', true, 254],
            'subject' => ['Subject', 'text', true, 200],
            'message' => ['Message', 'long', true, 5000],
        ],
    ],
];

/* ----- Only the site's own forms, by POST ------------------------------------------------- */

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    pm_reply(405, ['ok' => false, 'error' => 'method']);
}
if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 32768) {
    pm_reply(413, ['ok' => false, 'error' => 'too_large']);
}
// A browser says where a request comes from. Another site's page may not post here.
$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
if ($origin !== '') {
    $own = [strtolower((string) parse_url(pm_base_url(), PHP_URL_HOST)), strtolower((string) preg_replace('/:\d+$/', '', (string) ($_SERVER['HTTP_HOST'] ?? '')))];
    $from = strtolower((string) parse_url($origin, PHP_URL_HOST));
    if ($from === '' || !in_array($from, $own, true)) {
        pm_reply(403, ['ok' => false, 'error' => 'origin']);
    }
} elseif (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') !== 'same-origin') {
    pm_reply(403, ['ok' => false, 'error' => 'origin']);
}

$formKey = $_POST['form'] ?? '';
if (!is_string($formKey) || !isset(PM_FORMS[$formKey])) {
    pm_reply(400, ['ok' => false, 'error' => 'form']);
}
$form = PM_FORMS[$formKey];

$settings = pm_settings();
$recipients = pm_recipients($settings, $formKey);
$configured = $recipients && filter_var($settings['mail_from'], FILTER_VALIDATE_EMAIL)
    && (($settings['transport'] === 'smtp' && $settings['smtp']['host'] !== '') || $settings['transport'] === 'mail');
if (!$configured) {
    pm_reply(503, ['ok' => false, 'error' => 'not_configured']);
}

// The hidden "website" box is left empty by people; bots fill it in. Thank them and send nothing.
$trap = $_POST['website'] ?? '';
if (!is_string($trap) || trim($trap) !== '') {
    pm_reply(200, ['ok' => true]);
}

/* ----- Check every field, as the page already did ----------------------------------------- */

$values = [];
foreach ($form['fields'] as $name => [$label, $kind, $required, $rule]) {
    $raw = $_POST[$name] ?? '';
    if (!is_string($raw)) {
        pm_reply(422, ['ok' => false, 'error' => 'invalid', 'field' => $name, 'message' => 'Check this answer and try again.']);
    }
    $value = pm_clean($raw, $kind === 'long');
    if ($value === '') {
        if ($required) {
            pm_reply(422, ['ok' => false, 'error' => 'invalid', 'field' => $name, 'message' => $kind === 'choice' ? 'Choose one of the options.' : 'This field is required.']);
        }
        continue;
    }
    $limit = is_int($rule) ? $rule : 200;
    if ($limit > 0 && mb_strlen($value, 'UTF-8') > $limit) {
        pm_reply(422, ['ok' => false, 'error' => 'invalid', 'field' => $name, 'message' => "Shorten this to {$limit} characters or fewer."]);
    }
    if ($kind === 'email' && (!filter_var($value, FILTER_VALIDATE_EMAIL) || preg_match('/[\r\n,;<>"]/', $value))) {
        pm_reply(422, ['ok' => false, 'error' => 'invalid', 'field' => $name, 'message' => 'Enter an email address in the format name@example.com.']);
    }
    if ($kind === 'choice' && !in_array($value, $rule, true)) {
        pm_reply(422, ['ok' => false, 'error' => 'invalid', 'field' => $name, 'message' => 'Choose one of the options.']);
    }
    if ($kind === 'date') {
        $day = DateTimeImmutable::createFromFormat('!Y-m-d', $value, new DateTimeZone('UTC'));
        // A day's slack either side of today, for visitors in other time zones.
        $earliest = new DateTimeImmutable('yesterday', new DateTimeZone('UTC'));
        $latest = new DateTimeImmutable('+10 years', new DateTimeZone('UTC'));
        if (!$day || $day->format('Y-m-d') !== $value || $day < $earliest) {
            pm_reply(422, ['ok' => false, 'error' => 'invalid', 'field' => $name, 'message' => 'Choose a date from today onwards.']);
        }
        if ($day > $latest) {
            pm_reply(422, ['ok' => false, 'error' => 'invalid', 'field' => $name, 'message' => 'Choose a date within the next ten years.']);
        }
        $value = $day->format('l j F Y');
    }
    $values[$name] = [$label, $value];
}
if (($_POST['consent'] ?? '') === '') {
    pm_reply(422, ['ok' => false, 'error' => 'invalid', 'field' => 'consent', 'message' => 'Tick the box to agree before sending.']);
}

/* ----- Rate limit: a few an hour from one address, and a cap for the day ------------------ */

$limit = pm_rate_check($settings);
if ($limit !== '') {
    // The day's count starts again at midnight UTC, the hour's a little at a time.
    header('Retry-After: ' . ($limit === 'day' ? (string) (86400 - time() % 86400) : '900'));
    pm_reply(429, ['ok' => false, 'error' => $limit === 'day' ? 'day_limit' : 'rate_limited']);
}

/* ----- Write and send the email ----------------------------------------------------------- */

$visitor = $values['email'][1];
$who = isset($values['name']) ? $values['name'][1] : $visitor;
$subjectBits = [$form['title']];
foreach (['service', 'organisation', 'subject', 'name'] as $k) {
    if (isset($values[$k]) && count($subjectBits) < 3) {
        $subjectBits[] = $values[$k][1];
    }
}
$subject = implode(' · ', $subjectBits);
if (mb_strlen($subject, 'UTF-8') > 150) {
    $subject = mb_substr($subject, 0, 149, 'UTF-8') . '…';
}

$tz = new DateTimeZone('Africa/Johannesburg');
$lines = [$form['title'] . ' from the website', str_repeat('=', 40), ''];
foreach ($values as [$label, $value]) {
    if (strpos($value, "\n") !== false) {
        $lines[] = $label . ':';
        foreach (explode("\n", $value) as $l) {
            $lines[] = $l === '' ? '' : '    ' . $l;
        }
        $lines[] = '';
    } else {
        $lines[] = $label . ': ' . $value;
    }
}
$lines[] = '';
$lines[] = '--';
$lines[] = 'Sent from ' . pm_base_url() . '/#' . $form['anchor'] . ' on ' . (new DateTimeImmutable('now', $tz))->format('l j F Y \a\t H:i') . ' (South African time).';
$lines[] = $formKey === 'list'
    ? 'They agreed to receive the Culture List. Add them to the mailing list, which asks them to confirm.'
    : 'Reply to this email to answer ' . $who . ' directly.';
$body = implode("\r\n", $lines) . "\r\n";

$domain = (string) substr((string) strrchr($settings['mail_from'], '@'), 1);
$headers = [
    'Date' => (new DateTimeImmutable('now', $tz))->format(DATE_RFC2822),
    'From' => pm_address($settings['mail_from'], (string) $settings['mail_from_name']),
    'To' => implode(', ', $recipients),
    'Reply-To' => pm_address($visitor, isset($values['name']) ? $values['name'][1] : ''),
    'Subject' => pm_header_words($subject),
    'Message-ID' => '<' . bin2hex(random_bytes(12)) . '@' . $domain . '>',
    'MIME-Version' => '1.0',
    'Content-Type' => 'text/plain; charset=UTF-8',
    'Content-Transfer-Encoding' => 'base64',
];

try {
    if ($settings['transport'] === 'smtp') {
        pm_smtp_send($settings, $recipients, $headers, $body);
    } else {
        pm_mail_send($settings, $recipients, $headers, $body);
    }
} catch (Throwable $e) {
    error_log('Paul Mnisi website, ' . $formKey . ' form: ' . $e->getMessage());
    // Perhaps it went out, so it counts, and the page says that it can't tell.
    if ($e->getCode() === PM_NO_ANSWER) {
        pm_reply(504, ['ok' => false, 'error' => 'no_answer']);
    }
    // Nothing went out, so it is not counted, and trying again as the page suggests is not refused. A message
    // the mail server itself turned down still counts, or it could be sent at it over and over.
    if ($e->getCode() !== PM_TURNED_DOWN) {
        pm_rate_check($settings, true);
    }
    pm_reply(502, ['ok' => false, 'error' => 'send_failed']);
}
pm_reply(200, ['ok' => true]);

/* ----- Helpers ---------------------------------------------------------------------------- */

/** @return string[] */
function pm_recipients(array $settings, string $form): array
{
    $to = $settings['mail_to'];
    if (is_string($to)) {
        $to = [$to];
    } elseif (is_array($to) && (isset($to[$form]) || isset($to['default']))) {
        $to = (array) ($to[$form] ?? $to['default']);
    }
    $out = [];
    foreach ((array) $to as $address) {
        if (is_string($address) && filter_var($address, FILTER_VALIDATE_EMAIL) && !preg_match('/[\r\n,;<>"]/', $address)) {
            $out[] = $address;
        }
    }
    return $out;
}

/* Trimmed text with no control characters; line breaks are kept only in the long answers. */
function pm_clean(string $raw, bool $multiline): string
{
    if (!mb_check_encoding($raw, 'UTF-8')) {
        return '';
    }
    $text = str_replace(["\r\n", "\r"], "\n", $raw);
    // Control characters go (in a one-line answer, line breaks and tabs become spaces).
    $text = (string) preg_replace($multiline ? '/[^\P{Cc}\n\t]/u' : '/\p{Cc}/u', $multiline ? '' : ' ', $text);
    if ($multiline) {
        $text = (string) preg_replace("/\n{3,}/", "\n\n", $text);
    }
    return trim($text);
}

/* A header value in UTF-8, as RFC 2047 encoded words where it is not plain ASCII. */
function pm_header_words(string $text): string
{
    if (!preg_match('/[^\x20-\x7E]/', $text)) {
        return $text;
    }
    $words = [];
    $chunk = '';
    foreach (preg_split('//u', $text, -1, PREG_SPLIT_NO_EMPTY) as $char) {
        if (strlen($chunk . $char) > 45) {
            $words[] = '=?UTF-8?B?' . base64_encode($chunk) . '?=';
            $chunk = '';
        }
        $chunk .= $char;
    }
    if ($chunk !== '') {
        $words[] = '=?UTF-8?B?' . base64_encode($chunk) . '?=';
    }
    return implode("\r\n ", $words);
}

/* "Name" <address>. The name is quoted (or encoded), so nothing in it, such as "Bcc: someone@example.com",
   can be read by a mail program as another address. */
function pm_address(string $email, string $name): string
{
    $name = trim((string) preg_replace('/[\r\n"\\\\]+/', ' ', $name));
    if ($name === '') {
        return $email;
    }
    return (preg_match('/[^\x20-\x7E]/', $name) ? pm_header_words($name) : '"' . $name . '"') . ' <' . $email . '>';
}

function pm_header_block(array $headers, array $skip = []): string
{
    $out = '';
    foreach ($headers as $k => $v) {
        if (!in_array($k, $skip, true)) {
            $out .= $k . ': ' . $v . "\r\n";
        }
    }
    return $out;
}

/*
 * Counts kept outside public_html, in the settings' data_dir. If they cannot be kept, sending goes on.
 * With $giveBack the visitor's last count is taken back instead.
 *
 * Behind a content network such as Hostinger's, the calling address can be the network's own, shared by many
 * visitors. So the few an hour are counted for that address together with the one it says it speaks for. That
 * second address can be made up by whoever calls the server directly, so each calling address also has a
 * ceiling of its own, five times as high.
 */
function pm_rate_check(array $settings, bool $giveBack = false): string
{
    $dir = (string) $settings['data_dir'];
    if (!is_dir($dir) && !@mkdir($dir, 0700, true)) {
        error_log('Paul Mnisi website: cannot create ' . $dir . ' for the form rate limit');
        return '';
    }
    $fh = @fopen($dir . '/form-rate.json', 'c+');
    if (!$fh) {
        error_log('Paul Mnisi website: cannot write the form rate limit in ' . $dir);
        return '';
    }
    flock($fh, LOCK_EX);
    $state = json_decode((string) stream_get_contents($fh), true);
    if (!is_array($state) || !isset($state['salt'])) {
        $state = ['salt' => bin2hex(random_bytes(16)), 'day' => '', 'count' => 0, 'ips' => []];
    }
    $now = time();
    $today = gmdate('Y-m-d', $now);
    if ($state['day'] !== $today) {
        $state['day'] = $today;
        $state['count'] = 0;
    }
    $ip = pm_client_ip();
    $keys = [substr(hash('sha256', $state['salt'] . $ip . '|' . pm_forwarded_ip()), 0, 24) => 1, substr(hash('sha256', $state['salt'] . $ip), 0, 24) => 5];
    foreach ($state['ips'] as $k => $times) {
        $state['ips'][$k] = array_values(array_filter((array) $times, function ($t) use ($now) { return $t > $now - 3600; }));
        if (!$state['ips'][$k]) {
            unset($state['ips'][$k]);
        }
    }
    $verdict = '';
    if ($giveBack) {
        $state['count'] = max(0, $state['count'] - 1);
        foreach ($keys as $key => $times) {
            if (!empty($state['ips'][$key])) {
                array_pop($state['ips'][$key]);
            }
        }
    } elseif ($state['count'] >= (int) $settings['limits']['per_day']) {
        $verdict = 'day';
    } else {
        foreach ($keys as $key => $times) {
            if (count($state['ips'][$key] ?? []) >= $times * (int) $settings['limits']['per_ip_hour']) {
                $verdict = 'hour';
            }
        }
        if ($verdict === '') {
            $state['count']++;
            foreach ($keys as $key => $times) {
                $state['ips'][$key][] = $now;
            }
        }
    }
    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, (string) json_encode($state));
    fflush($fh);
    flock($fh, LOCK_UN);
    fclose($fh);
    return $verdict;
}

function pm_mail_send(array $settings, array $to, array $headers, string $body): void
{
    $ok = mail(
        implode(', ', $to),
        $headers['Subject'],
        chunk_split(base64_encode($body), 76, "\r\n"),
        rtrim(pm_header_block($headers, ['To', 'Subject']), "\r\n"),
        '-f' . $settings['mail_from']
    );
    if (!$ok) {
        throw new RuntimeException('mail() returned false');
    }
}

/* A small SMTP client: implicit TLS (port 465) or STARTTLS (587), AUTH LOGIN, one message. */
function pm_smtp_send(array $settings, array $to, array $headers, string $body): void
{
    $s = $settings['smtp'];
    $host = (string) $s['host'];
    $secure = (string) $s['secure'];
    // The page waits 15 seconds for an answer (SEND_WAIT in app.js). The whole conversation ends before that, so
    // the page never says that nothing was sent while the message is still on its way.
    $deadline = microtime(true) + 12;
    $timeout = min(12, max(3, (int) $s['timeout']));
    $ssl = ['verify_peer' => true, 'verify_peer_name' => true, 'peer_name' => $host];
    if (!empty($s['cafile'])) {
        $ssl['cafile'] = (string) $s['cafile'];
    }
    $context = stream_context_create(['ssl' => $ssl]);
    $remote = ($secure === 'ssl' ? 'ssl://' : 'tcp://') . $host . ':' . (int) $s['port'];
    $fp = @stream_socket_client($remote, $errno, $errstr, $timeout, STREAM_CLIENT_CONNECT, $context);
    if (!$fp) {
        throw new RuntimeException("SMTP connect to $remote failed: $errstr ($errno)");
    }
    stream_set_timeout($fp, $timeout);
    try {
        $talk = function (?string $line, array $expect, string $step) use ($fp, $timeout, $deadline): string {
            $left = min($timeout, $deadline - microtime(true));
            if ($left <= 0) {
                throw new RuntimeException("SMTP $step: out of time");
            }
            stream_set_timeout($fp, (int) $left, (int) (($left - (int) $left) * 1000000));
            if ($line !== null) {
                fwrite($fp, $line . "\r\n");
            }
            $reply = '';
            while (($got = fgets($fp, 1024)) !== false) {
                $reply .= $got;
                if (strlen($got) < 4 || $got[3] !== '-') {
                    break;
                }
            }
            $code = (int) substr($reply, 0, 3);
            if (!in_array($code, $expect, true)) {
                throw new RuntimeException("SMTP $step: " . ($reply === '' ? 'no answer' : trim($reply)), $step !== 'message' ? 0 : ($reply !== '' ? PM_TURNED_DOWN : PM_NO_ANSWER));
            }
            return $reply;
        };
        $helo = (string) (parse_url(pm_base_url(), PHP_URL_HOST) ?: 'localhost');
        $talk(null, [220], 'greeting');
        $talk('EHLO ' . $helo, [250], 'EHLO');
        if ($secure === 'tls') {
            $talk('STARTTLS', [220], 'STARTTLS');
            if (!stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | (defined('STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT') ? STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT : 0))) {
                throw new RuntimeException('SMTP STARTTLS failed');
            }
            $talk('EHLO ' . $helo, [250], 'EHLO');
        }
        if ((string) $s['user'] !== '') {
            $talk('AUTH LOGIN', [334], 'AUTH');
            $talk(base64_encode((string) $s['user']), [334], 'AUTH user');
            $talk(base64_encode((string) $s['pass']), [235], 'AUTH password');
        }
        $talk('MAIL FROM:<' . $settings['mail_from'] . '>', [250], 'MAIL FROM');
        foreach ($to as $rcpt) {
            $talk('RCPT TO:<' . $rcpt . '>', [250, 251], 'RCPT TO ' . $rcpt);
        }
        $talk('DATA', [354], 'DATA');
        // Base64 lines never start with a dot, so the message needs no dot-stuffing.
        $talk(pm_header_block($headers) . "\r\n" . chunk_split(base64_encode($body), 76, "\r\n") . '.', [250], 'message');
        try {
            $talk('QUIT', [221], 'QUIT');
        } catch (Throwable $ignored) {
            // The message was accepted; a server that hangs up without a goodbye changes nothing.
        }
    } finally {
        fclose($fp);
    }
}
