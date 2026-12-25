/* Glass Theme — light/dark switch in the header. */
(function () {
  'use strict';
  var root = document.documentElement;
  // Icon for each top tab, shared by the sidebar (layout.js) and the palette (palette.js).
  (window.GLASS = window.GLASS || {}).tabIcons = { dashboard: 'dashboard', main: 'main', usb: 'usb', shares: 'shares', users: 'users',
    settings: 'settings', plugins: 'plugins', docker: 'docker', vms: 'vms', apps: 'apps', tools: 'tools', stats: 'stats' };
  var MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  var SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';

  function isDark() {
    if (root.classList.contains('glass-dark')) return true;
    if (root.classList.contains('glass-light')) return false;
    return root.classList.contains('Theme--black');
  }

  function render(btn) {
    var dark = isDark();
    btn.innerHTML = dark ? SUN : MOON;
    btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    btn.title = btn.getAttribute('aria-label');
  }

  function toggle(btn) {
    var next = isDark() ? 'light' : 'dark';
    root.classList.remove('glass-light', 'glass-dark');
    root.classList.add('glass-' + next);
    document.cookie = 'glass_mode=' + next + '; path=/; max-age=31536000; SameSite=Lax';
    render(btn);
  }

  function mount() {
    if (document.getElementById('glass-mode-toggle')) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'glass-mode-toggle';
    btn.addEventListener('click', function () { toggle(btn); });
    render(btn);
    // 7.4+: <unraid-header> renders #UnraidHeader a moment after load (Vue), so wait for it.
    // 7.2/7.3: no such element; fall back to the classic #header after a few seconds.
    function place() {
      var uh = document.getElementById('UnraidHeader');
      if (uh) { if (btn.parentNode !== uh) uh.appendChild(btn); return true; }
      return false;
    }
    // Kept running: if the header re-renders and drops the button, it is put back.
    place();
    var obs = new MutationObserver(place);
    obs.observe(document.getElementById('header') || document.body, { childList: true, subtree: true });
    setTimeout(function () {
      if (btn.parentNode) return;
      obs.disconnect();   // no 7.4 header here
      var host = document.getElementById('header');
      if (host) host.appendChild(btn);
      else { btn.style.cssText = 'position:fixed;top:16px;right:16px;z-index:10000'; document.body.appendChild(btn); }
    }, 4000);
  }

  // Array meter in the nav: its percentage is drawn beside the slim track.
  function labelUsage() {
    document.querySelectorAll('#menu .usage-bar').forEach(function (bar) {
      var span = bar.querySelector('span');
      var text = span ? span.textContent.trim() : '';
      var value = JSON.stringify(text);
      if (bar.style.getPropertyValue('--g-usage-label') !== value) bar.style.setProperty('--g-usage-label', value);
    });
  }

  function start() {
    mount();
    labelUsage();
    var menu = document.getElementById('menu');
    if (menu) new MutationObserver(labelUsage).observe(menu, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
