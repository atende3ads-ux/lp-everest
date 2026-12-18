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
    $clean = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/u', ' ', $value) ?? '';
    $clean = preg_replace('/^[\s\x{FEFF}]+|[\s\x{FEFF}]+$/u', '', $clean) ?? '';
    if (strlen($clean) > $max || ($required && $clean === '')) return null;
    return $clean;
}

function validPhone(string $value): bool {
    if (!preg_match('/^\+?[0-9() -]+$/D', $value)) return false;
    $digits = preg_replace('/[^0-9]/', '', $value);
    if (strlen($digits) > 11 && strpos($digits, '55') === 0) {
        $digits = substr($digits, 2);
    } elseif (strpos($value, '+') === 0) {
        return false;
    }
    return preg_match('/^(?:1[1-9]|[2-9]\d)9?\d{8}$/', $digits) && !preg_match('/^(\d)\1+$/', $digits);
}

function validEmail(string $value): bool {
    $parts = explode('@', $value);
    if (count($parts) !== 2) return false;
    [$user, $domain] = $parts;
    return strlen($user) <= 64 && preg_match('/^[a-z0-9.!#$%&\'*+\/=?^_`{|}~-]+$/iD', $user)
        && !preg_match('/^\.|\.\.|\.$/', $user)
        && preg_match('/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/iD', $domain);
}

function choices($value, array $allowed, bool $partial): ?array {
    if (!is_array($value) || count($value) > count($allowed)) return null;
    $result = [];
    foreach ($value as $item) {
        $clean = field($item, 90);
        if ($clean === null || !in_array($clean, $allowed, true)) {
            if ($partial) continue;
            return null;
        }
        $result[] = $clean;
    }
    return array_values(array_unique($result));
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') reply(405, ['ok' => false]);
if (!empty($_SERVER['HTTP_ORIGIN']) && $_SERVER['HTTP_ORIGIN'] !== 'https://cloud.everestdigital.com.br') {
    reply(403, ['ok' => false]);
}
if (strpos($_SERVER['CONTENT_TYPE'] ?? '', 'text/plain') !== 0) reply(415, ['ok' => false]);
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

$partial = $status === 'Em andamento';
$allowed = [
    'frente' => ['Cloud Computing', 'Serviços Gerenciados', 'Observabilidade e Monitoramento', 'Inteligência Artificial', 'Outro'],
    'ambiente' => ['AWS', 'Azure', 'Google Cloud', 'VMware', 'Data Center próprio', 'Colocation', 'Outro'],
    'motivo' => ['Custo', 'Disponibilidade / incidente', 'Fim ou renovação de contrato', 'Renovação VMware',
        'Auditoria / compliance', 'Expansão do ambiente', 'Outro'],
    'faturamento' => ['Até R$ 50 milhões por ano', 'De R$ 50 milhões a R$ 300 milhões por ano',
        'De R$ 300 milhões a R$ 1 bilhão por ano', 'Acima de R$ 1 bilhão por ano', 'Prefiro não informar'],
];
$lead = [];
$limits = ['nome' => 120, 'empresa' => 180, 'email' => 254, 'telefone' => 32,
    'cargo' => 120, 'faturamento' => 90, 'cenario' => 2000];
foreach ($limits as $key => $limit) {
    $value = field($input[$key] ?? '', $limit, $key !== 'cenario');
    $valid = $value !== null;
    if ($valid && $key === 'nome') $valid = (bool) preg_match('/\p{L}.*\p{L}/su', $value);
    if ($valid && ($key === 'empresa' || $key === 'cargo')) {
        $valid = (bool) (preg_match('/^.{2}/su', $value) && preg_match('/[\p{L}\p{N}]/u', $value));
    }
    if ($valid && $key === 'telefone') $valid = validPhone($value);
    if ($valid && $key === 'email') $valid = validEmail($value);
    if ($valid && $key === 'faturamento') $valid = in_array($value, $allowed['faturamento'], true);
    if (!$valid && !$partial) reply(400, ['ok' => false]);
    $lead[$key] = $valid ? $value : '';
}
foreach (['frente', 'ambiente', 'motivo'] as $key) {
    $selected = choices($input[$key] ?? [], $allowed[$key], $partial);
    if (!$selected && !$partial) reply(400, ['ok' => false]);
    $lead[$key] = $selected ?? [];
}
// A primeira informação válida já é capturada, mesmo sem contato completo.
if ($partial) {
    $hasData = false;
    foreach ($lead as $value) {
        if (is_array($value) ? count($value) > 0 : $value !== '') {
            $hasData = true;
            break;
        }
    }
    if (!$hasData) reply(200, ['ok' => true, 'id' => $id, 'skipped' => true]);
}

$lead['id'] = $id;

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
