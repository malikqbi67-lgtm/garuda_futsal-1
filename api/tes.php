<?php
header('Content-Type: application/json; charset=utf-8');
require __DIR__ . '/../koneksi.php';

$hasil = $koneksi->query('SELECT * FROM produk');
echo json_encode($hasil->fetch_all(MYSQLI_ASSOC), JSON_UNESCAPED_UNICODE);
