<?php
header('Content-Type: application/json; charset=utf-8');
require __DIR__ . '/../koneksi.php';
require __DIR__ . '/../auth.php';
wajib_login();

function gagal($kode, $pesan) {
    http_response_code($kode);
    echo json_encode(['error' => $pesan], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    gagal(405, 'Gunakan metode POST');
}

$in        = json_decode(file_get_contents('php://input'), true) ?? [];
$idBooking = (int)($in['id_booking'] ?? 0);
$jenis     = $in['jenis_bayar'] ?? '';
$jumlah    = (int)($in['jumlah_bayar'] ?? 0);

if (!in_array($jenis, ['DP', 'Lunas'], true)) {
    gagal(422, 'Jenis bayar harus DP atau Lunas');
}

$stmt = $koneksi->prepare(
    'SELECT (TIME_TO_SEC(b.jam_selesai) - TIME_TO_SEC(b.jam_mulai)) AS detik, pr.harga, b.id_user
     FROM booking b JOIN produk pr ON pr.id_produk = b.id_produk
     WHERE b.id_booking = ?'
);
$stmt->bind_param('i', $idBooking);
$stmt->execute();
$row = $stmt->get_result()->fetch_assoc();
if (!$row) {
    gagal(404, 'Booking tidak ditemukan');
}
// الزبون يدفع لحجزه فقط
if (!adalah_staf() && (int)$row['id_user'] !== (int)$_SESSION['id_user']) {
    gagal(404, 'Booking tidak ditemukan');
}
$total = (int)round($row['detik'] / 3600 * $row['harga']);

$stmt = $koneksi->prepare('SELECT COALESCE(SUM(jumlah_bayar), 0) FROM payment WHERE id_booking = ?');
$stmt->bind_param('i', $idBooking);
$stmt->execute();
$sudah = (int)$stmt->get_result()->fetch_row()[0];
$sisa  = $total - $sudah;

if ($sisa <= 0) {
    gagal(409, 'Booking ini sudah terbayar penuh');
}

if ($jenis === 'Lunas') {
    $jumlah = $sisa;
} else {
    $min = $sudah === 0 ? (int)ceil($total * 0.5) : 1;
    if ($jumlah < $min) {
        gagal(422, 'DP minimal Rp' . number_format($min, 0, ',', '.'));
    }
    if ($jumlah > $sisa) {
        gagal(422, 'Jumlah melebihi sisa tagihan');
    }
}

$ins = $koneksi->prepare(
    'INSERT INTO payment (id_booking, jenis_bayar, jumlah_bayar) VALUES (?, ?, ?)'
);
$ins->bind_param('isi', $idBooking, $jenis, $jumlah);
$ins->execute();

http_response_code(201);
echo json_encode([
    'id_pembayaran' => $koneksi->insert_id,
    'status'        => 'Belum Lunas',
    'total_tagihan' => $total,
    'jumlah_bayar'  => $jumlah,
    'sisa_tagihan'  => $sisa - $jumlah,
], JSON_UNESCAPED_UNICODE);
