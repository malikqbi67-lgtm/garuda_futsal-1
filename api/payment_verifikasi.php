<?php
header('Content-Type: application/json; charset=utf-8');
require __DIR__ . '/../koneksi.php';
require __DIR__ . '/../auth.php';
wajib_staf();

function gagal($kode, $pesan) {
    http_response_code($kode);
    echo json_encode(['error' => $pesan], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    gagal(405, 'Gunakan metode POST');
}

$in     = json_decode(file_get_contents('php://input'), true) ?? [];
$id     = (int)($in['id_pembayaran'] ?? 0);
$status = $in['status'] ?? '';

if (!in_array($status, ['Lunas', 'Belum Lunas'], true)) {
    gagal(422, 'Status harus Lunas atau Belum Lunas');
}

$cek = $koneksi->prepare('SELECT id_pembayaran FROM payment WHERE id_pembayaran = ?');
$cek->bind_param('i', $id);
$cek->execute();
if (!$cek->get_result()->fetch_assoc()) {
    gagal(404, 'Pembayaran tidak ditemukan');
}

$upd = $koneksi->prepare('UPDATE payment SET status = ? WHERE id_pembayaran = ?');
$upd->bind_param('si', $status, $id);
$upd->execute();

echo json_encode(['id_pembayaran' => $id, 'status' => $status], JSON_UNESCAPED_UNICODE);
