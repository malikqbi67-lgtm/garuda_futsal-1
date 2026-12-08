<?php
header('Content-Type: application/json; charset=utf-8');
require __DIR__ . '/../koneksi.php';
require __DIR__ . '/../auth.php';

$staf = adalah_staf();

$tanggal = $_GET['tanggal'] ?? date('Y-m-d');
if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $tanggal)) {
    http_response_code(400);
    echo json_encode(['error' => 'Format tanggal harus YYYY-MM-DD']);
    exit;
}

function menit($jam) {
    [$h, $m] = explode(':', $jam);
    return $h * 60 + $m;
}
function teksJam($menit) {
    return sprintf('%02d.%02d', intdiv($menit, 60), $menit % 60);
}
function statusBayar($b) {
    if ($b['terbayar'] >= $b['total']) {
        return 'Lunas';
    }
    return $b['terbayar'] > 0 ? 'DP' : 'Belum Lunas';
}

$sql = "SELECT b.id_booking, b.nama, b.no_telp, b.jam_mulai, b.jam_selesai,
               ROUND(TIME_TO_SEC(TIMEDIFF(b.jam_selesai, b.jam_mulai)) / 3600 * pr.harga) AS total,
               COALESCE((SELECT SUM(p.jumlah_bayar) FROM payment p
                         WHERE p.id_booking = b.id_booking AND p.status = 'Lunas'), 0) AS terbayar
        FROM booking b
        JOIN produk pr ON pr.id_produk = b.id_produk
        WHERE b.tngl_main = ?
        ORDER BY b.jam_mulai";
$stmt = $koneksi->prepare($sql);
$stmt->bind_param('s', $tanggal);
$stmt->execute();
$bookings = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);

$sesi = $koneksi->query(
    'SELECT id_produk, nama_sesi, jam_buka, jam_tutup, harga FROM produk ORDER BY jam_buka'
)->fetch_all(MYSQLI_ASSOC);

$slot = [];
$kosong = 0;
foreach ($sesi as $s) {
    for ($t = menit($s['jam_buka']); $t < menit($s['jam_tutup']); $t += 60) {
        $item = [
            'jam'    => teksJam($t) . ' - ' . teksJam($t + 60),
            'sesi'   => $s['nama_sesi'],
            'terisi' => false,
        ];
        foreach ($bookings as $b) {
            if (menit($b['jam_mulai']) < $t + 60 && menit($b['jam_selesai']) > $t) {
                $item['terisi'] = true;
                if ($staf) {
                    $item['kode']         = 'GF - ' . str_pad($b['id_booking'], 4, '0', STR_PAD_LEFT);
                    $item['nama']         = $b['nama'];
                    $item['no_telp']      = $b['no_telp'];
                    $item['status_bayar'] = statusBayar($b);
                }
                break;
            }
        }
        if (!$item['terisi']) {
            $kosong++;
        }
        $slot[] = $item;
    }
}

$statistik = [
    'booking_hari_ini' => count($bookings),
    'slot_kosong'      => $kosong,
];

if ($staf) {
    $dp = 0;
    foreach ($bookings as $b) {
        if (statusBayar($b) === 'DP') {
            $dp++;
        }
    }
    $q = $koneksi->prepare('SELECT COUNT(*) FROM kerusakan WHERE tngl_laporan = ?');
    $q->bind_param('s', $tanggal);
    $q->execute();
    $statistik['dp_berjalan']  = $dp;
    $statistik['laporan_baru'] = $q->get_result()->fetch_row()[0];
}

echo json_encode([
    'tanggal'   => $tanggal,
    'statistik' => $statistik,
    'sesi'      => $sesi,
    'slot'      => $slot,
], JSON_UNESCAPED_UNICODE);
