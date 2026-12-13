/* Glass Theme — command palette (Ctrl+K / Cmd+K, or "/" outside a text field).
 * Searches the top pages, every Settings and Tools page (from Unraid's page registry, plugins
 * included), the current page's tabs, and quick actions. Recent picks come first.
 * Other parts of Glass can add sources: GlassPalette.addSource(function () { return [items] }).
 */
(function () {
  'use strict';
  var G = window.GLASS || { pages: [] };
  if (G.palette === false) return;
  var root = document.documentElement;
  var RECENT_KEY = 'glass_palette_recent';
  var sources = [];
  var overlay, input, list, items = [], shown = [], cursor = 0, lastFocus = null;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function icon(name) { return '<i class="gi gi-' + name + '" aria-hidden="true"></i>'; }

  /* ---- Items -------------------------------------------------------------------------------- */
  var TAB_ICONS = { dashboard: 'dashboard', main: 'main', usb: 'usb', shares: 'shares', users: 'users', settings: 'settings',
    plugins: 'plugins', docker: 'docker', vms: 'vms', apps: 'apps', tools: 'tools', stats: 'stats' };

  function pageItems() {
    return (G.pages || []).map(function (p) {
      var task = p.u.split('/')[1] || '';
      var glyph = p.i && /^(icon-|fa-)/.test(p.i) ? '<i class="' + (p.i.indexOf('fa-') === 0 ? 'fa ' : '') + esc(p.i) + '"></i>'
        : icon(TAB_ICONS[task.toLowerCase()] || 'page');
      return { id: 'page:' + p.u, title: p.t, group: p.k === 'task' ? 'Pages' : p.g, hint: p.k === 'task' ? '' : task,
        glyph: p.k === 'task' ? icon(TAB_ICONS[task.toLowerCase()] || 'page') : glyph,
        run: function () { location.href = p.u; } };
    });
  }

  function tabItems() {
    return Array.prototype.map.call(document.querySelectorAll('nav.tabs button[role="tab"]'), function (b) {
      var title = b.textContent.trim();
      return { id: 'tab:' + location.pathname + ':' + title, title: title, group: 'On this page', glyph: icon('chevron'),
        run: function () { b.click(); b.scrollIntoView({ block: 'nearest' }); } };
    }).filter(function (i) { return i.title; });
  }

  function shortcutItems() {
    return Array.prototype.map.call(document.querySelectorAll('#menu .nav-tile.right .nav-item.util > a'), function (a) {
      var title = a.getAttribute('title') || a.textContent.trim();
      var glyph = a.querySelector('b, i, img');
      return { id: 'sc:' + title, title: title, group: 'Actions', glyph: glyph ? glyph.outerHTML : icon('action'),
        run: function () { a.click(); } };
    });
  }

  function actionItems() {
    var out = [];
    var toggle = document.getElementById('glass-mode-toggle');
    if (toggle) out.push({ id: 'act:mode', title: 'Switch light / dark', group: 'Actions', glyph: icon('moon'), keywords: 'theme dark light appearance', run: function () { toggle.click(); } });
    if (document.getElementById('glass-side')) out.push({ id: 'act:side', title: 'Collapse / expand sidebar', group: 'Actions', glyph: icon('collapse'), keywords: 'sidebar rail', run: function () { var b = document.querySelector('#glass-side .gs-collapse'); if (b) b.click(); } });
    out.push({ id: 'act:glass', title: 'Glass Theme settings', group: 'Actions', glyph: icon('settings'), keywords: 'theme appearance accent blur layout', run: function () { location.href = '/Settings/GlassThemeSettings'; } });
    out.push({ id: 'act:reload', title: 'Reload page', group: 'Actions', glyph: icon('restart'), run: function () { location.reload(); } });
    return out;
  }

  function collect() {
    var all = [].concat(tabItems(), pageItems(), shortcutItems(), actionItems());
    sources.forEach(function (fn) { try { all = all.concat(fn() || []); } catch (e) {} });
    var seen = {};
    return all.filter(function (i) { if (seen[i.id]) return false; seen[i.id] = 1; return true; });
  }

  /* ---- Matching: subsequence with bonuses for word starts and contiguous runs ------------------ */
  function score(item, q) {
    if (!q) return 0;
    var hay = (item.title + ' ' + (item.group || '') + ' ' + (item.hint || '') + ' ' + (item.keywords || '')).toLowerCase();
    var title = item.title.toLowerCase();
    if (title === q) return 1000;
    if (title.indexOf(q) === 0) return 800 - title.length;
    var at = title.indexOf(q);
    if (at > 0) return 600 - at;
    var s = 0, pos = -1, run = 0;
    for (var i = 0; i < q.length; i++) {
      var next = hay.indexOf(q[i], pos + 1);
      if (next < 0) return -1;
      run = next === pos + 1 ? run + 1 : 0;
      s += 10 + run * 6 + (next === 0 || /[\s\/\-_]/.test(hay[next - 1]) ? 12 : 0);
      pos = next;
    }
    return s - pos * 0.5;
  }

  function recent() { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); } catch (e) { return []; } }
  function remember(id) {
    var r = recent().filter(function (x) { return x !== id; });
    r.unshift(id);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(r.slice(0, 8))); } catch (e) {}
  }

  /* ---- UI ------------------------------------------------------------------------------------- */
  function build() {
    overlay = document.createElement('div');
    overlay.id = 'glass-palette';
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="gpal-box" role="dialog" aria-modal="true" aria-label="Search">' +
        '<div class="gpal-input">' + icon('search') +
          '<input type="text" role="combobox" aria-expanded="true" aria-controls="gpal-list" aria-autocomplete="list" placeholder="Search pages, settings and actions" spellcheck="false" autocomplete="off">' +
          '<kbd>Esc</kbd></div>' +
        '<div class="gpal-list" id="gpal-list" role="listbox"></div>' +
        '<div class="gpal-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>Ctrl K</kbd> toggle</span></div>' +
      '</div>';
    document.body.appendChild(overlay);
    input = overlay.querySelector('input');
    list = overlay.querySelector('.gpal-list');
    overlay.addEventListener('mousedown', function (ev) { if (ev.target === overlay) close(); });
    input.addEventListener('input', function () { cursor = 0; render(); });
    input.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowDown') { ev.preventDefault(); move(1); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); move(-1); }
      else if (ev.key === 'Enter') { ev.preventDefault(); pick(shown[cursor]); }
      else if (ev.key === 'Escape') { ev.preventDefault(); close(); }
      else if (ev.key === 'Tab') { ev.preventDefault(); move(ev.shiftKey ? -1 : 1); }
    });
    list.addEventListener('mousemove', function (ev) {
      var row = ev.target.closest('.gpal-item');
      if (row && +row.dataset.i !== cursor) { cursor = +row.dataset.i; highlight(); }
    });
    list.addEventListener('click', function (ev) {
      var row = ev.target.closest('.gpal-item');
      if (row) pick(shown[+row.dataset.i]);
    });
  }

  function render() {
    var q = input.value.trim().toLowerCase();
    if (!q) {
      var r = recent();
      var byId = {};
      items.forEach(function (i) { byId[i.id] = i; });
      var rec = r.map(function (id) { return byId[id]; }).filter(Boolean).map(function (i) { return Object.assign({}, i, { group: 'Recent' }); });
      shown = rec.concat(items.filter(function (i) { return i.group === 'On this page'; }), items.filter(function (i) { return i.group === 'Pages'; }), items.filter(function (i) { return i.group === 'Actions'; }));
    } else {
      shown = items.map(function (i) { return { i: i, s: score(i, q) }; })
        .filter(function (x) { return x.s >= 0; })
        .sort(function (a, b) { return b.s - a.s; })
        .slice(0, 40)
        .map(function (x) { return x.i; });
    }
    if (cursor >= shown.length) cursor = Math.max(0, shown.length - 1);
    var html = '', group = null;
    shown.forEach(function (i, n) {
      if (!q && i.group !== group) { group = i.group; html += '<div class="gpal-group">' + esc(group) + '</div>'; }
      html += '<div class="gpal-item" role="option" id="gpal-' + n + '" data-i="' + n + '">' +
        '<span class="gpal-glyph">' + (i.glyph || icon('page')) + '</span>' +
        '<span class="gpal-title">' + esc(i.title) + '</span>' +
        (q && i.group ? '<span class="gpal-hint">' + esc(i.group) + '</span>' : (i.hint ? '<span class="gpal-hint">' + esc(i.hint) + '</span>' : '')) +
        '</div>';
    });
    list.innerHTML = html || '<div class="gpal-empty">No matches</div>';
    highlight();
  }

  function highlight() {
    Array.prototype.forEach.call(list.querySelectorAll('.gpal-item'), function (row) {
      var on = +row.dataset.i === cursor;
      row.classList.toggle('active', on);
      row.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) { row.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', row.id); }
    });
  }
  function move(d) { if (!shown.length) return; cursor = (cursor + d + shown.length) % shown.length; highlight(); }
  function pick(item) { if (!item) return; remember(item.id); close(); setTimeout(function () { item.run(); }, 0); }

  function open() {
    if (!overlay) build();
    items = collect();
    lastFocus = document.activeElement;
    overlay.hidden = false;
    root.classList.add('glass-palette-open');
    input.value = '';
    cursor = 0;
    render();
    input.focus();
  }
  function close() {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    root.classList.remove('glass-palette-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  document.addEventListener('keydown', function (ev) {
    var k = ev.key && ev.key.toLowerCase();
    if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && k === 'k') {
      ev.preventDefault();
      if (overlay && !overlay.hidden) close(); else open();
      return;
    }
    if (k === '/' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      var t = ev.target;
      var typing = t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName));
      if (!typing && (!overlay || overlay.hidden)) { ev.preventDefault(); open(); }
    }
  });

  window.GlassPalette = { open: open, close: close, addSource: function (fn) { sources.push(fn); } };
})();
