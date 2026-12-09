<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function reply(int $status, array $data): void {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function field($value, int $max, bool $required = true): ?string {
    if (!is_string($value)) return null;
    $clean = trim(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/u', ' ', $value) ?? '');
    if (strlen($clean) > $max || ($required && $clean === '')) return null;
    return $clean;
}

function choices($value, int $maxItems): ?array {
    if (!is_array($value) || count($value) > $maxItems) return null;
    $result = [];
    foreach ($value as $item) {
        $clean = field($item, 90);
        if ($clean === null) return null;
        $result[] = $clean;
    }
    return array_values(array_unique($result));
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') reply(405, ['ok' => false]);
if (!empty($_SERVER['HTTP_ORIGIN']) && $_SERVER['HTTP_ORIGIN'] !== 'https://cloud.everestdigital.com.br') {
    reply(403, ['ok' => false]);
}
if (strpos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) reply(415, ['ok' => false]);
$raw = file_get_contents('php://input', false, null, 0, 16385);
if ($raw === false || strlen($raw) > 16384) reply(413, ['ok' => false]);
$request = json_decode($raw, true);
if (!is_array($request) || !is_array($request['lead'] ?? null)) reply(400, ['ok' => false]);
$input = $request['lead'];
$id = field($input['id'] ?? null, 36);
if ($id === null || !preg_match('/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i', $id)) {
    reply(400, ['ok' => false]);
}
if (!empty($request['website'])) reply(200, ['ok' => false]);
$status = $request['status'] ?? null;
$etapa = $request['etapa'] ?? null;
$revision = $request['revision'] ?? null;
if (!in_array($status, ['Em andamento', 'Concluído'], true) || !is_int($etapa) || $etapa < 1 || $etapa > 5 ||
    !is_int($revision) || $revision < 1 || $revision > 100000) reply(400, ['ok' => false]);

$lead = [
    'id' => $id,
    'nome' => field($input['nome'] ?? '', 120, false),
    'empresa' => field($input['empresa'] ?? '', 180, false),
    'email' => field($input['email'] ?? '', 254, false),
    'telefone' => field($input['telefone'] ?? '', 32, false),
    'frente' => choices($input['frente'] ?? [], 5),
    'ambiente' => choices($input['ambiente'] ?? [], 7),
    'motivo' => choices($input['motivo'] ?? [], 7),
    'cargo' => field($input['cargo'] ?? '', 120, false),
    'faturamento' => field($input['faturamento'] ?? '', 90, false),
    'cenario' => field($input['cenario'] ?? '', 2000, false),
];
if (in_array(null, $lead, true)) reply(400, ['ok' => false]);
if ($status === 'Concluído' && ($lead['nome'] === '' || $lead['empresa'] === '' ||
    !filter_var($lead['email'], FILTER_VALIDATE_EMAIL) ||
    !preg_match('/^\d{10,11}$/', preg_replace('/\D/', '', $lead['telefone'])) ||
    !$lead['frente'] || !$lead['ambiente'] || !$lead['motivo'] ||
    $lead['cargo'] === '' || $lead['faturamento'] === '')) {
    reply(400, ['ok' => false]);
}

$configPath = getenv('EVEREST_LEAD_CONFIG') ?: dirname(__DIR__) . '/everest-cloud-lead-config.php';
if (!is_file($configPath)) reply(503, ['ok' => false]);
$config = require $configPath;
if (!is_array($config) || !preg_match('~^https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec$~', $config['url'] ?? '') ||
    !is_string($config['secret'] ?? null) || strlen($config['secret']) < 32 || !function_exists('curl_init')) {
    reply(503, ['ok' => false]);
}

$curl = curl_init($config['url']);
curl_setopt_array($curl, [
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => json_encode(['secret' => $config['secret'], 'lead' => $lead, 'status' => $status, 'etapa' => $etapa, 'revision' => $revision], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
    CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FOLLOWLOCATION => true,
    CURLOPT_MAXREDIRS => 3,
    CURLOPT_CONNECTTIMEOUT => 5,
    CURLOPT_TIMEOUT => 18,
    CURLOPT_SSL_VERIFYPEER => true,
    CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
    CURLOPT_REDIR_PROTOCOLS => CURLPROTO_HTTPS,
]);
$response = curl_exec($curl);
$status = curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
curl_close($curl);
$result = is_string($response) ? json_decode($response, true) : null;
if ($status !== 200 || !is_array($result) || ($result['ok'] ?? false) !== true || ($result['id'] ?? '') !== $id) {
    reply(502, ['ok' => false]);
}
reply(200, ['ok' => true, 'id' => $id]);
