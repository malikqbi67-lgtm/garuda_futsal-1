<?php
require __DIR__ . '/auth.php';
header('Location: ' . (empty($_SESSION['id_user']) ? 'login.html' : 'index.html'));
