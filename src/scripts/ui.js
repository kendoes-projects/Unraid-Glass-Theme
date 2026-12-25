/* Shared by the main bundle and the deferred Docker and Dashboard scripts. */
(function () {
  'use strict';
  const tabs = new Set([
    'dashboard', 'main', 'usb', 'shares', 'users', 'settings',
    'plugins', 'docker', 'vms', 'apps', 'tools', 'stats'
  ]);
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function esc(value) {
    return String(value).replace(/[&<>"']/g, ch => entities[ch]);
  }

  function icon(name) {
    return '<i class="gi gi-' + esc(name) + '" aria-hidden="true"></i>';
  }

  function tabIcon(name) {
    const key = name.toLowerCase();
    return tabs.has(key) ? key : 'page';
  }

  function readShortcuts(fallback) {
    const links = document.querySelectorAll('#menu .nav-tile.right .nav-item.util > a');
    return Array.from(links, a => {
      const glyph = a.querySelector('b, i, img');
      return {
        a,
        title: a.getAttribute('title') || a.textContent.trim(),
        glyph: glyph ? glyph.outerHTML : icon(fallback),
        lock: a.parentElement.classList.contains('LockButton')
      };
    });
  }

  function onReady(start) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }

  // A burst of DOM updates should only schedule one pass, even on a busy dashboard.
  function coalesce(run, delay) {
    let pending = false;
    return function () {
      if (pending) return;
      pending = true;
      setTimeout(() => {
        pending = false;
        run();
      }, delay);
    };
  }

  const glass = window.GLASS = window.GLASS || {};
  glass.ui = { esc, icon, tabIcon, readShortcuts, onReady, coalesce };
})();
