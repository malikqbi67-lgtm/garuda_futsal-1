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

$status  = $_GET['status'] ?? '';
$tanggal = $_GET['tanggal'] ?? '';

if ($status !== '' && !in_array($status, ['Lunas', 'Belum Lunas'], true)) {
    gagal(400, 'Status harus Lunas atau Belum Lunas');
}
if ($tanggal !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $tanggal)) {
    gagal(400, 'Format tanggal harus YYYY-MM-DD');
}

$syarat = [];
$param  = [];
$tipe   = '';
if ($status !== '') {
    $syarat[] = 'p.status = ?';
    $param[]  = $status;
    $tipe    .= 's';
}
if ($tanggal !== '') {
    $syarat[] = 'b.tngl_main = ?';
    $param[]  = $tanggal;
    $tipe    .= 's';
}

$sql = "SELECT p.id_pembayaran, p.jenis_bayar, p.jumlah_bayar, p.status, p.tgl_dibuat,
               b.id_booking, b.nama, b.tngl_main, b.jam_mulai, b.jam_selesai,
               pr.nama_sesi,
               ROUND(TIME_TO_SEC(TIMEDIFF(b.jam_selesai, b.jam_mulai)) / 3600 * pr.harga) AS total
        FROM payment p
        JOIN booking b ON b.id_booking = p.id_booking
        JOIN produk pr ON pr.id_produk = b.id_produk";
if ($syarat) {
    $sql .= ' WHERE ' . implode(' AND ', $syarat);
}
$sql .= " ORDER BY (p.status = 'Belum Lunas') DESC, p.tgl_dibuat DESC, p.id_pembayaran DESC LIMIT 200";

$stmt = $koneksi->prepare($sql);
if ($param) {
    $stmt->bind_param($tipe, ...$param);
}
$stmt->execute();
$baris = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);

$hasil = [];
foreach ($baris as $r) {
    $hasil[] = [
        'id_pembayaran' => $r['id_pembayaran'],
        'jenis_bayar'   => $r['jenis_bayar'],
        'jumlah_bayar'  => $r['jumlah_bayar'],
        'status'        => $r['status'],
        'tgl_dibuat'    => $r['tgl_dibuat'],
        'total_booking' => (int)$r['total'],
        'booking'       => [
            'id_booking'   => $r['id_booking'],
            'kode'         => 'GF - ' . str_pad($r['id_booking'], 4, '0', STR_PAD_LEFT),
            'nama'         => $r['nama'],
            'tanggal_main' => $r['tngl_main'],
            'jam_mulai'    => substr($r['jam_mulai'], 0, 5),
            'jam_selesai'  => substr($r['jam_selesai'], 0, 5),
            'sesi'         => $r['nama_sesi'],
        ],
    ];
}

echo json_encode(['jumlah' => count($hasil), 'data' => $hasil], JSON_UNESCAPED_UNICODE);
