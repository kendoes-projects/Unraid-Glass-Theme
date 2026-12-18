/* Glass Theme — command palette (Ctrl+K / Cmd+K, or "/" outside a text field).
 * Searches the top pages, every Settings and Tools page (from Unraid's page registry, plugins
 * included), the current page's tabs, and quick actions. Recent picks come first.
 * Other parts of Glass can add sources: GlassPalette.addSource(function () { return [items] }).
 */
(function () {
  'use strict';
  const G = window.GLASS;
  const { esc, icon, tabIcon, readShortcuts } = G.ui;
  if (G.palette === false) return;
  const root = document.documentElement;
  const RECENT_KEY = 'glass_palette_recent';
  const sources = [];
  let overlay, input, list;
  let items = [], shown = [], cursor = 0, lastFocus = null;

  /* ---- Items ---- */
  function pageItems() {
    return (G.pages || []).map(page => {
      const task = page.u.split('/')[1] || '';
      const topLevel = page.k === 'task';
      let glyph = icon(tabIcon(task));
      if (!topLevel && /^(icon-|fa-)/.test(page.i)) {
        const prefix = page.i.startsWith('fa-') ? 'fa ' : '';
        glyph = '<i class="' + prefix + esc(page.i) + '"></i>';
      }
      return {
        id: 'page:' + page.u,
        title: page.t,
        group: topLevel ? 'Pages' : page.g,
        hint: topLevel ? '' : task,
        glyph,
        run: () => { location.href = page.u; }
      };
    });
  }

  function tabItems() {
    return Array.from(document.querySelectorAll('nav.tabs button[role="tab"]'), function (b) {
      const title = b.textContent.trim();
      return { id: 'tab:' + location.pathname + ':' + title, title: title, group: 'On this page', glyph: icon('chevron'),
        run: function () { b.click(); b.scrollIntoView({ block: 'nearest' }); } };
    }).filter(function (i) { return i.title; });
  }

  function shortcutItems() {
    return readShortcuts('action').map(({ a, title, glyph }) => ({
      id: 'sc:' + title, title, group: 'Actions', glyph, run: () => a.click()
    }));
  }

  function actionItems() {
    const actions = [];
    function add(id, title, glyph, keywords, run) {
      actions.push({ id: 'act:' + id, title, group: 'Actions', glyph: icon(glyph), keywords, run });
    }
    const toggle = document.getElementById('glass-mode-toggle');
    const collapse = document.querySelector('#glass-side .gs-collapse');
    if (toggle) add('mode', 'Switch light / dark', 'moon', 'theme dark light appearance', () => toggle.click());
    if (collapse) add('side', 'Collapse / expand sidebar', 'collapse', 'sidebar rail', () => collapse.click());
    add('glass', 'Glass Theme settings', 'settings', 'theme appearance accent blur layout', () => {
      location.href = '/Settings/GlassThemeSettings';
    });
    add('reload', 'Reload page', 'restart', '', () => location.reload());
    return actions;
  }

  function collect() {
    const all = [...tabItems(), ...pageItems(), ...shortcutItems(), ...actionItems()];
    for (const source of sources) {
      try {
        const extra = source();
        if (Array.isArray(extra)) all.push(...extra);
        else if (extra) all.push(extra);
      } catch (e) {
        // A plugin source can fail while its page is still loading.
      }
    }
    const seen = new Set();
    return all.filter(item => {
      if (!item || !item.id || typeof item.title !== 'string' || typeof item.run !== 'function') return false;
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }

  /* ---- Matching: subsequence with bonuses for word starts and contiguous runs ------------------ */
  function score(item, q) {
    if (!q) return 0;
    const hay = (item.title + ' ' + (item.group || '') + ' ' + (item.hint || '') + ' ' + (item.keywords || '')).toLowerCase();
    const title = item.title.toLowerCase();
    if (title === q) return 1000;
    if (title.indexOf(q) === 0) return 800 - title.length;
    const at = title.indexOf(q);
    if (at > 0) return 600 - at;
    let s = 0, pos = -1, run = 0;
    for (let i = 0; i < q.length; i++) {
      const next = hay.indexOf(q[i], pos + 1);
      if (next < 0) return -1;
      run = next === pos + 1 ? run + 1 : 0;
      s += 10 + run * 6 + (next === 0 || /[\s\/\-_]/.test(hay[next - 1]) ? 12 : 0);
      pos = next;
    }
    return s - pos * 0.5;
  }

  function recent() {
    try {
      const ids = JSON.parse(localStorage.getItem(RECENT_KEY));
      return Array.isArray(ids) ? ids.slice(0, 8) : [];
    } catch (e) {
      return [];
    }
  }

  function remember(id) {
    const r = recent().filter(function (x) { return x !== id; });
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
          '<input type="text" role="combobox" aria-label="Search pages, settings and actions" aria-expanded="true" aria-controls="gpal-list" aria-autocomplete="list" placeholder="Search pages, settings and actions" spellcheck="false" autocomplete="off">' +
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
      const row = ev.target.closest('.gpal-item');
      if (row && +row.dataset.i !== cursor) { cursor = +row.dataset.i; highlight(); }
    });
    list.addEventListener('click', function (ev) {
      const row = ev.target.closest('.gpal-item');
      if (row) pick(shown[+row.dataset.i]);
    });
  }

  function initialItems() {
    const byId = new Map(items.map(item => [item.id, item]));
    const result = [];
    for (const id of recent()) {
      const item = byId.get(id);
      if (!item) continue;
      result.push({ ...item, group: 'Recent' });
      byId.delete(id);
    }
    for (const group of ['On this page', 'Pages', 'Actions']) {
      for (const item of byId.values()) {
        if (item.group === group) result.push(item);
      }
    }
    return result;
  }

  function matches(query) {
    return items.map(item => ({ item, score: score(item, query) }))
      .filter(match => match.score >= 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 40)
      .map(match => match.item);
  }

  function render() {
    const q = input.value.trim().toLowerCase();
    shown = q ? matches(q) : initialItems();
    if (cursor >= shown.length) cursor = Math.max(0, shown.length - 1);
    let html = '', group = null;
    shown.forEach(function (i, n) {
      if (!q && i.group !== group) { group = i.group; html += '<div class="gpal-group">' + esc(group) + '</div>'; }
      const hint = (q && i.group) || i.hint;
      html += '<div class="gpal-item" role="option" id="gpal-' + n + '" data-i="' + n + '">' +
        '<span class="gpal-glyph">' + (i.glyph || icon('page')) + '</span>' +
        '<span class="gpal-title">' + esc(i.title) + '</span>' +
        (hint ? '<span class="gpal-hint">' + esc(hint) + '</span>' : '') +
        '</div>';
    });
    list.innerHTML = html || '<div class="gpal-empty">No matches</div>';
    highlight();
  }

  function highlight() {
    if (!shown.length) input.removeAttribute('aria-activedescendant');
    list.querySelectorAll('.gpal-item').forEach(function (row) {
      const on = +row.dataset.i === cursor;
      row.classList.toggle('active', on);
      row.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) { row.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', row.id); }
    });
  }

  function move(delta) {
    if (!shown.length) return;
    cursor = (cursor + delta + shown.length) % shown.length;
    highlight();
  }

  function pick(item) {
    if (!item) return;
    remember(item.id);
    close();
    setTimeout(() => item.run(), 0);
  }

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
    const k = ev.key && ev.key.toLowerCase();
    if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && k === 'k') {
      ev.preventDefault();
      if (overlay && !overlay.hidden) close(); else open();
      return;
    }
    if (k === '/' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      const t = ev.target;
      const typing = t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName));
      if (!typing && (!overlay || overlay.hidden)) { ev.preventDefault(); open(); }
    }
  });

  window.GlassPalette = { open: open, close: close, addSource: function (fn) { sources.push(fn); } };
})();
