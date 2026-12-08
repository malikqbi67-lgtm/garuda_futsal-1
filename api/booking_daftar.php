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

$q       = trim($_GET['q'] ?? '');
$tanggal = $_GET['tanggal'] ?? '';
$sesi    = $_GET['sesi'] ?? '';
$status  = $_GET['status'] ?? '';

if ($tanggal !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $tanggal)) {
    gagal(400, 'Format tanggal harus YYYY-MM-DD');
}
if ($sesi !== '' && !in_array($sesi, ['Siang', 'Sore'], true)) {
    gagal(400, 'Sesi harus Siang atau Sore');
}
if ($status !== '' && !in_array($status, ['Lunas', 'DP', 'Belum Lunas'], true)) {
    gagal(400, 'Status harus Lunas, DP, atau Belum Lunas');
}

$syarat = [];
$param  = [];
$tipe   = '';

// الزبون يرى حجوزاته فقط
if (!adalah_staf()) {
    $syarat[] = 'id_user = ?';
    $param[]  = (int)$_SESSION['id_user'];
    $tipe    .= 'i';
}
if ($q !== '') {
    $syarat[] = '(nama LIKE ? OR no_telp LIKE ?)';
    $like = '%' . addcslashes($q, '%_\\') . '%';
    $param[] = $like;
    $param[] = $like;
    $tipe .= 'ss';
}
if ($tanggal !== '') {
    $syarat[] = 'tngl_main = ?';
    $param[] = $tanggal;
    $tipe .= 's';
}
if ($sesi !== '') {
    $syarat[] = 'nama_sesi = ?';
    $param[] = $sesi;
    $tipe .= 's';
}
if ($status !== '') {
    $syarat[] = "(CASE WHEN terbayar >= total THEN 'Lunas'
                       WHEN terbayar > 0 THEN 'DP'
                       ELSE 'Belum Lunas' END) = ?";
    $param[] = $status;
    $tipe .= 's';
}

$sql = "SELECT * FROM (
          SELECT b.id_booking, b.id_user, b.tngl_main, b.jam_mulai, b.jam_selesai,
                 b.nama, b.no_telp, b.tgl_booking, pr.nama_sesi,
                 ROUND(TIME_TO_SEC(TIMEDIFF(b.jam_selesai, b.jam_mulai)) / 3600 * pr.harga) AS total,
                 COALESCE((SELECT SUM(p.jumlah_bayar) FROM payment p
                           WHERE p.id_booking = b.id_booking AND p.status = 'Lunas'), 0) AS terbayar
          FROM booking b
          JOIN produk pr ON pr.id_produk = b.id_produk
        ) t";
if ($syarat) {
    $sql .= ' WHERE ' . implode(' AND ', $syarat);
}
$sql .= ' ORDER BY tngl_main DESC, jam_mulai LIMIT 200';

$stmt = $koneksi->prepare($sql);
if ($param) {
    $stmt->bind_param($tipe, ...$param);
}
$stmt->execute();
$baris = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);

$hasil = [];
foreach ($baris as $r) {
    $hasil[] = [
        'id_booking'   => $r['id_booking'],
        'kode'         => 'GF - ' . str_pad($r['id_booking'], 4, '0', STR_PAD_LEFT),
        'nama'         => $r['nama'],
        'no_telp'      => $r['no_telp'],
        'tanggal_main' => $r['tngl_main'],
        'jam_mulai'    => substr($r['jam_mulai'], 0, 5),
        'jam_selesai'  => substr($r['jam_selesai'], 0, 5),
        'sesi'         => $r['nama_sesi'],
        'tgl_booking'  => $r['tgl_booking'],
        'total'        => (int)$r['total'],
        'terbayar'     => (int)$r['terbayar'],
        'sisa'         => max(0, (int)$r['total'] - (int)$r['terbayar']),
        'status_bayar' => $r['terbayar'] >= $r['total'] ? 'Lunas' : ($r['terbayar'] > 0 ? 'DP' : 'Belum Lunas'),
    ];
}

echo json_encode(['jumlah' => count($hasil), 'data' => $hasil], JSON_UNESCAPED_UNICODE);
