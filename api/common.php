<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/config.php';

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

function jsonResponse(array $data, int $status = 200): never {
    http_response_code($status); echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); exit;
}
function inputJson(): array {
    $raw = file_get_contents('php://input');
    if ($raw === '' || $raw === false) return $_POST ?: [];
    $data = json_decode($raw, true);
    if (!is_array($data)) jsonResponse(['success'=>false,'message'=>'Body harus berupa JSON yang valid.'], 400);
    return $data;
}
function method(): string { return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET'); }
function bearerToken(): ?string {
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (preg_match('/Bearer\s+(.+)/i', $header, $m)) return trim($m[1]);
    return null;
}
function currentUser(bool $required = true): ?array {
    $token = bearerToken();
    if (!$token) { if ($required) jsonResponse(['success'=>false,'message'=>'Token Bearer diperlukan.'], 401); return null; }
    $stmt = db()->prepare('SELECT u.id,u.username,u.role,m.id AS member_id,m.full_name FROM api_tokens t JOIN users u ON u.id=t.user_id LEFT JOIN members m ON m.user_id=u.id WHERE t.token_hash=? AND t.expires_at > NOW() LIMIT 1');
    $stmt->execute([hash('sha256', $token)]); $user = $stmt->fetch();
    if (!$user) { if ($required) jsonResponse(['success'=>false,'message'=>'Token tidak valid atau sudah kedaluwarsa.'], 401); return null; }
    if ($user['role'] !== 'admin') { if ($required) jsonResponse(['success'=>false,'message'=>'Akses hanya untuk pengurus koperasi.'], 403); return null; }
    return $user;
}
function requireAdmin(): array { $u=currentUser(); if ($u['role'] !== 'admin') jsonResponse(['success'=>false,'message'=>'Akses hanya untuk admin.'],403); return $u; }
function requiredString(array $data, string $key, int $max = 255): string {
    $v = trim((string)($data[$key] ?? ''));
    if ($v === '' || mb_strlen($v) > $max) jsonResponse(['success'=>false,'message'=>"Field {$key} wajib diisi (maksimal {$max} karakter)."],422);
    return $v;
}
function money($value): float {
    if (!is_numeric($value) || (float)$value < 0) jsonResponse(['success'=>false,'message'=>'Nilai harga/jumlah harus angka dan tidak negatif.'],422);
    return round((float)$value, 2);
}
set_exception_handler(function(Throwable $e) {
    error_log((string)$e);
    jsonResponse(['success'=>false,'message'=>'Terjadi kesalahan server. Periksa konfigurasi database dan log PHP.'],500);
});
