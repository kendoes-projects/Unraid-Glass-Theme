/* Glass Theme — layout engine.
 * Builds the sidebar (iPadOS style) and the one-row top bar from Unraid's own navigation, which
 * stays in the page (hidden) so every original handler keeps working: our buttons click the
 * original links. The layout follows the window size:
 *   sidebar layout:  ≥1100px full sidebar · 760–1099px icon rail · <760px top bar
 *   top layout:      one glass bar; tabs that do not fit move into "More"
 * It also keeps page content inside the window: wide tables scroll inside their card, iframes shrink.
 */
(function () {
  'use strict';
  var G = window.GLASS || { layout: 'sidebar', pages: [], server: {} };
  var root = document.documentElement;
  var TAB_ICONS = { dashboard: 'dashboard', main: 'main', usb: 'usb', shares: 'shares', users: 'users', settings: 'settings',
    plugins: 'plugins', docker: 'docker', vms: 'vms', apps: 'apps', tools: 'tools', stats: 'stats' };
  var LOGO = 'M146.7,29.47H135l-3,9h-6.49L138.93,0h8l13.41,38.49h-7.09L142.62,6.93l-5.83,16.88h8ZM29.69,0V25.4c0,8.91-5.77,13.64-14.9,13.64S0,34.31,0,25.4V0H6.54V25.4c0,5.17,3.19,7.92,8.25,7.92s8.36-2.75,8.36-7.92V0ZM50.86,12v26.5H44.31V0h6.11l17,26.5V0H74V38.49H67.9ZM171.29,0h6.54V38.49h-6.54Zm51.07,24.69c0,9-5.88,13.8-15.17,13.8H192.67V0H207.3c9.18,0,15.06,4.78,15.06,13.8ZM215.82,13.8c0-5.28-3.3-8.14-8.52-8.14h-8.08V32.77h8c5.33,0,8.63-2.8,8.63-8.08ZM108.31,23.92c4.34-1.6,6.93-5.28,6.93-11.55C115.24,3.68,110.18,0,102.48,0H88.84V38.49h6.55V5.66h6.87c3.8,0,6.21,1.82,6.21,6.71s-2.41,6.76-6.21,6.76H98.88l9.21,19.36h7.53Z';

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function icon(name) { return '<i class="gi gi-' + name + '" aria-hidden="true"></i>'; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---- Read Unraid's navigation --------------------------------------------------------- */
  function readTabs() {
    return Array.prototype.map.call(document.querySelectorAll('#menu .nav-tile:not(.right) .nav-item > a'), function (a) {
      var name = (a.getAttribute('href') || '').replace(/^\//, '').split('/')[0];
      return { a: a, href: a.getAttribute('href'), name: name, text: a.textContent.trim(),
        active: a.parentElement.classList.contains('active'), icon: TAB_ICONS[name.toLowerCase()] || 'page' };
    });
  }
  function readShortcuts() {
    return Array.prototype.map.call(document.querySelectorAll('#menu .nav-tile.right .nav-item.util > a'), function (a) {
      var glyph = a.querySelector('b, i, img');
      return { a: a, title: a.getAttribute('title') || a.textContent.trim(), glyph: glyph ? glyph.outerHTML : icon('more'),
        lock: a.parentElement.classList.contains('LockButton') };
    });
  }
  function proxy(a) { return function (ev) { ev.preventDefault(); a.click(); }; }

  /* ---- Sidebar -------------------------------------------------------------------------- */
  function buildSidebar(tabs) {
    var side = el('aside');
    side.id = 'glass-side';
    side.setAttribute('aria-label', 'Navigation');
    var s = G.server || {};
    side.innerHTML =
      '<div class="gs-head">' +
        '<a class="gs-brand" href="/Dashboard" aria-label="Dashboard"><svg viewBox="0 0 222.36 39.04" aria-hidden="true"><path d="' + LOGO + '"/></svg></a>' +
        '<button type="button" class="gs-collapse" aria-label="Collapse sidebar" title="Collapse sidebar">' + icon('collapse') + '</button>' +
      '</div>' +
      '<div class="gs-server"><span class="gs-avatar">' + icon('server') + '</span><span class="gs-server-text">' +
        '<span class="gs-name">' + esc(s.name || 'Unraid') + '</span>' +
        '<span class="gs-desc">' + esc([s.desc, s.version ? 'Unraid ' + s.version : ''].filter(Boolean).join(' · ')) + '</span></span></div>' +
      (G.palette ? '<button type="button" class="gs-search" data-glass-palette>' + icon('search') + '<span class="gs-label">Search</span><kbd>Ctrl K</kbd></button>' : '') +
      '<nav class="gs-nav" aria-label="Main"></nav>' +
      '<div class="gs-foot"><div class="gs-usage" hidden></div><div class="gs-shortcuts"></div></div>';
    var nav = side.querySelector('.gs-nav');
    tabs.forEach(function (t) {
      var link = el('a', 'gs-link' + (t.active ? ' active' : ''), icon(t.icon) + '<span class="gs-label">' + esc(t.text) + '</span>');
      link.href = t.href;
      link.title = t.text;
      if (t.active) link.setAttribute('aria-current', 'page');
      link.addEventListener('click', function () { if (window.initab) try { window.initab(t.href); } catch (e) {} });
      nav.appendChild(link);
    });
    side.querySelector('.gs-collapse').addEventListener('click', function () {
      var on = !root.classList.contains('glass-side-collapsed');
      root.classList.toggle('glass-side-collapsed', on);
      try { localStorage.setItem('glass_side_collapsed', on ? '1' : '0'); } catch (e) {}
      this.innerHTML = icon(on ? 'expand' : 'collapse');
      this.setAttribute('aria-label', on ? 'Expand sidebar' : 'Collapse sidebar');
      this.title = this.getAttribute('aria-label');
    });
    if (root.classList.contains('glass-side-collapsed')) side.querySelector('.gs-collapse').innerHTML = icon('expand');
    document.body.appendChild(side);
    return side;
  }

  function renderShortcuts(host, shortcuts) {
    host.innerHTML = '';
    shortcuts.forEach(function (sc) {
      var b = el('button', 'gs-shortcut' + (sc.lock ? ' gs-lock' : ''), sc.glyph);
      b.type = 'button';
      b.title = sc.title;
      b.setAttribute('aria-label', sc.title);
      b.addEventListener('click', proxy(sc.a));
      host.appendChild(b);
    });
  }

  /* ---- Top bar (one row) ---------------------------------------------------------------- */
  function buildTopbar(tabs) {
    var bar = el('div');
    bar.id = 'glass-top';
    bar.innerHTML =
      '<nav class="gt-tabs" aria-label="Main"></nav>' +
      '<div class="gt-more-wrap" hidden><button type="button" class="gt-more" aria-haspopup="true" aria-expanded="false">More ' + icon('down') + '</button><div class="glass-pop gt-more-menu" role="menu" hidden></div></div>' +
      '<span class="gt-spacer"></span>' +
      '<div class="gt-usage" hidden></div>' +
      (G.palette ? '<button type="button" class="gt-icon" data-glass-palette aria-label="Search (Ctrl K)" title="Search (Ctrl K)">' + icon('search') + '</button>' : '') +
      '<div class="gt-sc-wrap"><button type="button" class="gt-icon gt-sc" aria-haspopup="true" aria-expanded="false" aria-label="Shortcuts" title="Shortcuts">' + icon('more') + '</button><div class="glass-pop gt-sc-menu" role="menu" hidden></div></div>';
    var nav = bar.querySelector('.gt-tabs');
    tabs.forEach(function (t) {
      var link = el('a', 'gt-link' + (t.active ? ' active' : ''), '<span>' + esc(t.text) + '</span>');
      link.href = t.href;
      link.dataset.name = t.name;
      if (t.active) link.setAttribute('aria-current', 'page');
      link.addEventListener('click', function () { if (window.initab) try { window.initab(t.href); } catch (e) {} });
      nav.appendChild(link);
    });
    popover(bar.querySelector('.gt-more'), bar.querySelector('.gt-more-menu'));
    popover(bar.querySelector('.gt-sc'), bar.querySelector('.gt-sc-menu'));
    var menu = document.getElementById('menu');
    menu.parentNode.insertBefore(bar, menu);
    return bar;
  }

  function popover(button, menu) {
    function close() { menu.hidden = true; button.setAttribute('aria-expanded', 'false'); document.removeEventListener('click', outside, true); }
    function outside(ev) { if (!menu.contains(ev.target) && ev.target !== button && !button.contains(ev.target)) close(); }
    button.addEventListener('click', function () {
      var open = menu.hidden;
      document.querySelectorAll('.glass-pop').forEach(function (m) { m.hidden = true; });
      if (open) { menu.hidden = false; button.setAttribute('aria-expanded', 'true'); document.addEventListener('click', outside, true); }
      else close();
    });
    menu.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { close(); button.focus(); } });
  }

  function renderTopShortcuts(menu, shortcuts) {
    menu.innerHTML = '';
    shortcuts.forEach(function (sc) {
      var item = el('button', 'glass-pop-item', '<span class="gp-glyph">' + sc.glyph + '</span><span>' + esc(sc.title) + '</span>');
      item.type = 'button';
      item.setAttribute('role', 'menuitem');
      item.addEventListener('click', function (ev) { menu.hidden = true; proxy(sc.a)(ev); });
      menu.appendChild(item);
    });
  }

  /* Priority+ overflow: tabs that do not fit go into "More" (the active tab always stays). */
  function fitTopbar(bar) {
    if (!bar || bar.offsetParent === null) return;
    var nav = bar.querySelector('.gt-tabs');
    var wrap = bar.querySelector('.gt-more-wrap');
    var menu = bar.querySelector('.gt-more-menu');
    Array.prototype.forEach.call(menu.querySelectorAll('.gt-link'), function (l) { nav.appendChild(l); });
    Array.prototype.slice.call(nav.children).sort(function (a, b) { return a.dataset.order - b.dataset.order; }).forEach(function (l) { nav.appendChild(l); });
    wrap.hidden = true;
    function over() { return nav.scrollWidth > nav.clientWidth + 1 || bar.scrollWidth > bar.clientWidth + 1; }
    if (!over()) return;
    wrap.hidden = false;
    var links = Array.prototype.slice.call(nav.querySelectorAll('.gt-link'));
    for (var i = links.length - 1; i >= 0 && over(); i--) {
      if (links[i].classList.contains('active')) continue;
      menu.insertBefore(links[i], menu.firstChild);
    }
    Array.prototype.forEach.call(menu.querySelectorAll('.gt-link'), function (l) { l.setAttribute('role', 'menuitem'); });
  }

  /* ---- Array usage meter (copied from Unraid's, kept live) ------------------------------- */
  function mirrorUsage(targets) {
    var src = document.querySelector('#menu .usage-bar');
    if (!src) return;
    function copy() {
      var span = src.querySelector('span');
      var pct = span ? span.textContent.trim() : '';
      var width = span ? span.style.width : '0';
      targets.forEach(function (t) {
        t.hidden = false;
        t.innerHTML = '<span class="gu-label">Array</span><span class="gu-track"><span class="gu-fill" style="width:' + esc(width) + '"></span></span><span class="gu-pct">' + esc(pct) + '</span>';
      });
    }
    copy();
    new MutationObserver(copy).observe(src, { childList: true, subtree: true, characterData: true, attributes: true });
  }

  /* ---- Keep content inside the window ---------------------------------------------------- */
  function fitContent() {
    var box = document.getElementById('displaybox') || document.querySelector('.content');
    if (!box) return;
    var tables = box.querySelectorAll('table:not(.dashboard):not(table table)');
    Array.prototype.forEach.call(tables, function (t) {
      var parent = t.parentElement;
      if (!parent || parent.classList.contains('glass-scroll') || parent.classList.contains('TableContainer')) return;
      if (t.scrollWidth > parent.clientWidth + 6) {
        var wrap = el('div', 'glass-scroll');
        parent.insertBefore(wrap, t);
        wrap.appendChild(t);
      }
    });
  }

  /* ---- Plugin pages: buttons classified by their label --------------------------------------
   * Plugins colour their own buttons (orange text, outlines). Primary actions ("+ Create", "Add",
   * "Apply", "Save") become the accent pill, destructive ones ("Delete", "Remove") red, the rest
   * the neutral fill, so every page matches. Unraid's own Stop / Reboot etc. are handled in CSS. */
  var PRIMARY = /^\s*(\+|add\b|create\b|new\b|apply\b|save\b|install\b|done\b)/i;
  var DANGER = /^\s*(delete|remove|uninstall|erase|format|wipe)\b/i;
  function classifyButtons() {
    var box = document.getElementById('displaybox');
    if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll('button:not([class*="glass-btn"]):not(.gd-btn):not([role=tab]):not([role=switch]), a.button:not([class*="glass-btn"])'), function (b) {
      if (b.closest('.unapi, .gd-actions, #gd-toolbar, .switch-button-background, .tile-header')) return;
      var text = (b.textContent || '').trim();
      if (!text || text.length > 40) return;
      b.classList.add(DANGER.test(text) ? 'glass-btn-danger' : PRIMARY.test(text) ? 'glass-btn-primary' : 'glass-btn-plain');
    });
  }

  /* ---- Apps (Community Applications): keep its search inside the main column ----------------
   * Once CA has loaded its app list, its search bar can end up outside .mainArea, on top of the
   * category menu and the first heading. It is moved back as the first item of the main column. */
  // Main > Array Operation: Unraid prints its rows as several tables, some inside separate forms,
  // with paragraphs between. Gather that run of siblings into one wrapper so it is one card.
  function groupArrayOps() {
    var tables = document.querySelectorAll('#displaybox table.array_status');
    if (tables.length < 2 || document.querySelector('.glass-opgroup')) return;
    var box = tables[0].closest('.content'); if (!box) return;
    var top = function (el) { while (el && el.parentElement !== box) el = el.parentElement; return el; };
    var first = top(tables[0]), last = top(tables[tables.length - 1]);
    if (!first || !last) return;
    var wrap = document.createElement('div');
    wrap.className = 'glass-opgroup';
    box.insertBefore(wrap, first);
    for (var n = first, stop = last.nextSibling; n && n !== stop;) { var nx = n.nextSibling; wrap.appendChild(n); n = nx; }
  }

  function fixApps() {
    var main = document.querySelector('.mainArea');
    var search = document.querySelector('.searchArea');
    if (main && search && !main.contains(search)) main.insertBefore(search, main.firstChild);
  }

  /* ---- Prefetch on hover --------------------------------------------------------------------
   * Browsers with Speculation Rules (Chrome / Edge) are handled by the rules the loader writes.
   * Others get a <link rel=prefetch> when the pointer rests on a page link for 150 ms. */
  function prefetchFallback() {
    // Speculation rules (Chrome / Edge) handle this, but only on HTTPS pages. Over plain HTTP a
    // <link rel=prefetch> cannot help either: Unraid's pages are sent "no-store", so the browser
    // may not reuse them. Only browsers without speculation rules (Firefox, Safari) on HTTPS gain.
    if (!window.isSecureContext) return;
    if (window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) return;
    var done = {}, timer = null;
    document.addEventListener('pointerover', function (ev) {
      var a = ev.target.closest && ev.target.closest('#glass-side a[href^="/"], #glass-top a[href^="/"], div.Panel a[href^="/"], .gs-link');
      if (!a) return;
      var href = a.getAttribute('href');
      if (!href || done[href] || href === location.pathname || /logout/i.test(href)) return;
      clearTimeout(timer);
      timer = setTimeout(function () {
        done[href] = 1;
        var l = document.createElement('link');
        l.rel = 'prefetch';
        l.href = href;
        document.head.appendChild(l);
      }, 150);
    }, { passive: true });
  }

  /* ---- Start ------------------------------------------------------------------------------ */
  function start() {
    if (!document.getElementById('menu') || document.getElementById('glass-side')) return;
    var tabs = readTabs();
    tabs.forEach(function (t, i) { t.order = i; });
    var side = buildSidebar(tabs);
    var bar = buildTopbar(tabs);
    Array.prototype.forEach.call(bar.querySelectorAll('.gt-link'), function (l, i) { l.dataset.order = i; });

    function shortcuts() {
      var list = readShortcuts();
      renderShortcuts(side.querySelector('.gs-shortcuts'), list);
      renderTopShortcuts(bar.querySelector('.gt-sc-menu'), list);
    }
    shortcuts();
    var right = document.querySelector('#menu .nav-tile.right');
    if (right) new MutationObserver(shortcuts).observe(right, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'title'] });
    mirrorUsage([side.querySelector('.gs-usage'), bar.querySelector('.gt-usage')]);

    document.addEventListener('click', function (ev) {
      var t = ev.target.closest && ev.target.closest('[data-glass-palette]');
      if (t && window.GlassPalette) { ev.preventDefault(); window.GlassPalette.open(); }
    });

    root.classList.add('glass-nav-ready');
    prefetchFallback();
    var refit = function () { fitTopbar(bar); fitContent(); classifyButtons(); fixApps(); groupArrayOps(); };
    if (window.ResizeObserver) new ResizeObserver(refit).observe(document.body);
    else window.addEventListener('resize', refit);
    refit();
    // Content filled in later by Unraid (nchan / ajax) can be wider than the page.
    var content = document.getElementById('displaybox');
    if (content) {
      var pending = null;
      new MutationObserver(function () { if (!pending) pending = setTimeout(function () { pending = null; fitContent(); classifyButtons(); fixApps(); }, 250); })
        .observe(content, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
