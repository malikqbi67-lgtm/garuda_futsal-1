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

$id = (int)($_GET['id'] ?? 0);
if ($id <= 0) {
    gagal(400, 'Parameter id wajib diisi');
}

$stmt = $koneksi->prepare(
    "SELECT b.id_booking, b.id_user, b.nama, b.no_telp, b.tngl_main, b.jam_mulai, b.jam_selesai,
            b.tgl_booking, pr.nama_sesi, pr.harga,
            TIME_TO_SEC(TIMEDIFF(b.jam_selesai, b.jam_mulai)) AS detik
     FROM booking b
     JOIN produk pr ON pr.id_produk = b.id_produk
     WHERE b.id_booking = ?"
);
$stmt->bind_param('i', $id);
$stmt->execute();
$b = $stmt->get_result()->fetch_assoc();
if (!$b) {
    gagal(404, 'Booking tidak ditemukan');
}
// الزبون لا يرى إلا حجزه
if (!adalah_staf() && (int)$b['id_user'] !== (int)$_SESSION['id_user']) {
    gagal(404, 'Booking tidak ditemukan');
}

$stmt = $koneksi->prepare(
    'SELECT id_pembayaran, jenis_bayar, jumlah_bayar, status, tgl_dibuat
     FROM payment WHERE id_booking = ? ORDER BY id_pembayaran'
);
$stmt->bind_param('i', $id);
$stmt->execute();
$pembayaran = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);

$terbayar = 0;
foreach ($pembayaran as $p) {
    if ($p['status'] === 'Lunas') {
        $terbayar += $p['jumlah_bayar'];
    }
}

$detik = (int)$b['detik'];
$jam   = $detik % 3600 === 0 ? intdiv($detik, 3600) : round($detik / 3600, 2);
$total = (int)round($detik / 3600 * $b['harga']);
$sisa  = max(0, $total - $terbayar);

echo json_encode([
    'id_booking'    => $b['id_booking'],
    'kode'          => 'GF - ' . str_pad($b['id_booking'], 4, '0', STR_PAD_LEFT),
    'no_booking'    => '#' . str_pad($b['id_booking'], 4, '0', STR_PAD_LEFT),
    'nama'          => $b['nama'],
    'no_telp'       => $b['no_telp'],
    'tanggal_main'  => $b['tngl_main'],
    'jam_mulai'     => substr($b['jam_mulai'], 0, 5),
    'jam_selesai'   => substr($b['jam_selesai'], 0, 5),
    'jumlah_jam'    => $jam,
    'sesi'          => $b['nama_sesi'],
    'harga_per_jam' => $b['harga'],
    'lapangan'      => 'Lapangan Futsal',
    'tgl_booking'   => $b['tgl_booking'],
    'total'         => $total,
    'terbayar'      => $terbayar,
    'sisa'          => $sisa,
    'status_bayar'  => $terbayar >= $total ? 'Lunas' : ($terbayar > 0 ? 'DP' : 'Belum Lunas'),
    'pembayaran'    => $pembayaran,
], JSON_UNESCAPED_UNICODE);
