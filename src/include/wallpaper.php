<?php
/* Glass Theme — save or remove the uploaded wallpaper.
   Unraid's local_prepend.php has already checked the csrf_token on this POST (and the webGUI
   session), so this only validates the picture.
   Unraid's nginx keeps its default 1 MB request limit, so the browser sends the JPEG (as base64)
   in pieces of about 400 KB: begin -> chunk (repeated) -> finish. The pieces are collected in
   /tmp (RAM); the finished picture is kept on the flash drive and served from the plugin folder. */
header('Content-Type: application/json');

$keep  = '/boot/config/plugins/Glass-Theme/wallpaper.jpg';
$serve = '/usr/local/emhttp/plugins/Glass-Theme/wallpaper.jpg';
$parts = '/tmp/glass-theme-wallpaper.b64';
$limit = 12 * 1024 * 1024;   // base64 text, ~9 MB picture

function glass_done($ok, $msg = '', $extra = []) {
  echo json_encode(['ok' => $ok, 'message' => $msg] + $extra);
  exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') glass_done(false, 'POST only');

switch ($_POST['action'] ?? '') {
case 'remove':
  @unlink($keep);
  @unlink($serve);
  glass_done(true, 'Wallpaper removed');

case 'begin':
  if (@file_put_contents($parts, '') === false) glass_done(false, 'Cannot write to /tmp');
  glass_done(true);

case 'chunk':
  $piece = (string) ($_POST['data'] ?? '');
  if ($piece === '' || !preg_match('#^[A-Za-z0-9+/=]+$#', $piece)) glass_done(false, 'Damaged piece');
  clearstatcache();
  if (!is_file($parts)) glass_done(false, 'Upload not started');
  if (filesize($parts) + strlen($piece) > $limit) { @unlink($parts); glass_done(false, 'Picture is too large'); }
  if (@file_put_contents($parts, $piece, FILE_APPEND) === false) glass_done(false, 'Cannot write to /tmp');
  glass_done(true);

case 'finish':
  $bin = is_file($parts) ? base64_decode((string) file_get_contents($parts), true) : false;
  @unlink($parts);
  if ($bin === false || strlen($bin) < 1024) glass_done(false, 'Picture data is damaged');
  if (substr($bin, 0, 3) !== "\xFF\xD8\xFF") glass_done(false, 'Not a JPEG file');
  $info = @getimagesizefromstring($bin);
  if (!$info || ($info['mime'] ?? '') !== 'image/jpeg' || $info[0] < 16 || $info[1] < 16 || $info[0] > 8192 || $info[1] > 8192) {
    glass_done(false, 'Not a valid picture');
  }
  @mkdir(dirname($keep), 0777, true);
  $tmp = $keep.'.tmp';
  if (@file_put_contents($tmp, $bin) !== strlen($bin) || !@rename($tmp, $keep)) {
    @unlink($tmp);
    glass_done(false, 'Could not write to the flash drive');
  }
  if (!@copy($keep, $serve)) glass_done(false, 'Saved to flash, but could not copy it to the web folder');
  glass_done(true, 'Wallpaper saved', ['url' => '/plugins/Glass-Theme/wallpaper.jpg?v='.time(), 'width' => $info[0], 'height' => $info[1]]);
}
glass_done(false, 'Unknown action');
