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
function menit($jam) {
    [$h, $m] = explode(':', $jam);
    return $h * 60 + $m;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    gagal(405, 'Gunakan metode POST');
}

$in       = json_decode(file_get_contents('php://input'), true) ?? [];
$staf     = adalah_staf();
$idProduk = (int)($in['id_produk'] ?? 0);
$tanggal  = (string)($in['tanggal_main'] ?? '');
$mulai    = (string)($in['jam_mulai'] ?? '');
$selesai  = (string)($in['jam_selesai'] ?? '');
$hariIni  = date('Y-m-d');

if ($staf) {
    $nama   = trim((string)($in['nama'] ?? ''));
    $telp   = trim((string)($in['no_telp'] ?? ''));
    $idUser = null;
} else {
    // الزبون: الاسم والرقم من حسابه، وليس من الطلب
    $idUser = (int)$_SESSION['id_user'];
    $u = $koneksi->prepare('SELECT nama, username FROM pengguna WHERE id_user = ?');
    $u->bind_param('i', $idUser);
    $u->execute();
    $akun = $u->get_result()->fetch_assoc();
    if (!$akun) {
        gagal(401, 'Akun tidak ditemukan');
    }
    $nama = $akun['nama'];
    $telp = preg_match('/^62\d+$/', $akun['username']) ? '0' . substr($akun['username'], 2) : $akun['username'];
}

if ($nama === '' || mb_strlen($nama) > 50) {
    gagal(422, 'Nama pelanggan wajib diisi (maksimal 50 karakter)');
}
if (!preg_match('/^\+?[0-9]{8,20}$/', $telp)) {
    gagal(422, 'No telepon harus berupa angka (8-20 digit)');
}
if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $tanggal, $t) || !checkdate($t[2], $t[3], $t[1])) {
    gagal(422, 'Tanggal main harus berformat YYYY-MM-DD');
}
if (!preg_match('/^\d{2}:\d{2}$/', $mulai) || !preg_match('/^\d{2}:\d{2}$/', $selesai)) {
    gagal(422, 'Jam harus berformat HH:MM');
}

$durasi = menit($selesai) - menit($mulai);
if ($durasi <= 0 || $durasi % 60 !== 0) {
    gagal(422, 'Durasi harus kelipatan 1 jam dan jam selesai setelah jam mulai');
}

if (!$staf) {
    $sekarang = (int)date('G') * 60 + (int)date('i');
    if ($tanggal < $hariIni || ($tanggal === $hariIni && menit($mulai) <= $sekarang)) {
        gagal(422, 'Waktu booking sudah lewat');
    }
}

$stmt = $koneksi->prepare('SELECT nama_sesi, jam_buka, jam_tutup, harga FROM produk WHERE id_produk = ?');
$stmt->bind_param('i', $idProduk);
$stmt->execute();
$sesi = $stmt->get_result()->fetch_assoc();
if (!$sesi) {
    gagal(422, 'Sesi tidak ditemukan');
}
if (menit($mulai) < menit($sesi['jam_buka']) || menit($selesai) > menit($sesi['jam_tutup'])) {
    gagal(422, 'Jam di luar sesi ' . $sesi['nama_sesi']);
}

$mulaiSql   = $mulai . ':00';
$selesaiSql = $selesai . ':00';

try {
    $koneksi->begin_transaction();

    $cek = $koneksi->prepare(
        'SELECT COUNT(*) FROM booking
         WHERE tngl_main = ? AND jam_mulai < ? AND jam_selesai > ? FOR UPDATE'
    );
    $cek->bind_param('sss', $tanggal, $selesaiSql, $mulaiSql);
    $cek->execute();
    if ($cek->get_result()->fetch_row()[0] > 0) {
        $koneksi->rollback();
        gagal(409, 'Jam tersebut sudah dibooking');
    }

    $ins = $koneksi->prepare(
        'INSERT INTO booking (tngl_main, jam_mulai, jam_selesai, nama, tgl_booking, no_telp, id_produk, id_user)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $ins->bind_param('ssssssii', $tanggal, $mulaiSql, $selesaiSql, $nama, $hariIni, $telp, $idProduk, $idUser);
    $ins->execute();
    $id = $koneksi->insert_id;

    $koneksi->commit();
} catch (Throwable $e) {
    $koneksi->rollback();
    gagal(500, 'Gagal menyimpan booking');
}

$jam = intdiv($durasi, 60);
http_response_code(201);
echo json_encode([
    'id_booking'    => $id,
    'kode'          => 'GF - ' . str_pad($id, 4, '0', STR_PAD_LEFT),
    'sesi'          => $sesi['nama_sesi'],
    'jumlah_jam'    => $jam,
    'harga_per_jam' => $sesi['harga'],
    'total'         => $jam * $sesi['harga'],
], JSON_UNESCAPED_UNICODE);
