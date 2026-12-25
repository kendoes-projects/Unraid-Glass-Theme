<?php
// Glass Theme on the login page. The plugin's install script adds one line to Unraid's login page
// (.login.php, and the first-time password page .set-password.php) that includes this file just
// before </head>. Files below /plugins are not served before login, so the stylesheet and font
// are written into the page. Nothing is written when the theme is off, when ?glass=off is used,
// or when a file is missing, so the stock login page always remains.
// Adapted from MIT-licensed code: see THIRD-PARTY-NOTICES.txt.
(function () {
    $dir = '/usr/local/emhttp/plugins/Glass-Theme';
    $cfg = array_merge((array) @parse_ini_file("$dir/default.cfg"), (array) @parse_ini_file('/boot/config/plugins/Glass-Theme/Glass-Theme.cfg'));
    if (($cfg['enabled'] ?? 'yes') !== 'yes') return;
    $switch = $_GET['glass'] ?? '';
    if ($switch === 'off') {
        echo "<script>document.cookie='glass_off=1; path=/; max-age=31536000; SameSite=Lax';</script>\n";
        return;
    }
    if ($switch === 'on') echo "<script>document.cookie='glass_off=; path=/; max-age=0; SameSite=Lax';</script>\n";
    elseif (!empty($_COOKIE['glass_off'])) return;

    $css = @file_get_contents("$dir/styles/login.css");
    if ($css === false) return;
    $font = @file_get_contents("$dir/fonts/inter-latin-wght-normal.woff2");
    $css = str_replace('@@INTER@@', $font === false ? '' : 'data:font/woff2;base64,' . base64_encode($font), $css);

    $mode = in_array($cfg['mode'] ?? 'auto', ['light', 'dark']) ? $cfg['mode'] : '';
    $accent = preg_match('/^#?([0-9a-fA-F]{6})$/', (string) ($cfg['accent'] ?? ''), $m) ? '#' . $m[1] : '';
    echo '<style id="glass-login">' . "\n" . str_ireplace('</style', '<\/style', $css) . "\n";
    if ($accent) echo "html{--g-user-accent:$accent}\n";
    echo "</style>\n";
    // Browser choice (header switch) first, then the plugin setting.
    echo "<script>(function(){var d=document.documentElement,m=(document.cookie.match(/(?:^|; )glass_mode=(light|dark)/)||[])[1]||" . json_encode($mode) . ";if(m)d.classList.add('glass-'+m);})();</script>\n";
    // "Successfully logged out" is not an error: shown in green.
    echo "<script>document.addEventListener('DOMContentLoaded',function(){var e=document.getElementById('error');if(e&&/logged out/i.test(e.textContent))e.classList.add('glass-ok');});</script>\n";
})();
