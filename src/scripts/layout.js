/* Glass Theme — layout engine.
 * Builds the sidebar and the one-row top bar from Unraid's own navigation, which
 * stays in the page (hidden) so every original handler keeps working: our buttons click the
 * original links. The layout follows the window size:
 *   sidebar layout:  ≥1100px full sidebar · 760–1099px icon rail · <760px top bar
 *   top layout:      one glass bar; tabs that do not fit move into "More"
 * It also keeps page content inside the window: wide tables scroll inside their card, iframes shrink.
 */
(function () {
  'use strict';
  const G = window.GLASS;
  const { esc, icon, tabIcon, readShortcuts, onReady, coalesce } = G.ui;
  const root = document.documentElement;
  const LOGO = 'M146.7,29.47H135l-3,9h-6.49L138.93,0h8l13.41,38.49h-7.09L142.62,6.93l-5.83,16.88h8ZM29.69,0V25.4c0,8.91-5.77,13.64-14.9,13.64S0,34.31,0,25.4V0H6.54V25.4c0,5.17,3.19,7.92,8.25,7.92s8.36-2.75,8.36-7.92V0ZM50.86,12v26.5H44.31V0h6.11l17,26.5V0H74V38.49H67.9ZM171.29,0h6.54V38.49h-6.54Zm51.07,24.69c0,9-5.88,13.8-15.17,13.8H192.67V0H207.3c9.18,0,15.06,4.78,15.06,13.8ZM215.82,13.8c0-5.28-3.3-8.14-8.52-8.14h-8.08V32.77h8c5.33,0,8.63-2.8,8.63-8.08ZM108.31,23.92c4.34-1.6,6.93-5.28,6.93-11.55C115.24,3.68,110.18,0,102.48,0H88.84V38.49h6.55V5.66h6.87c3.8,0,6.21,1.82,6.21,6.71s-2.41,6.76-6.21,6.76H98.88l9.21,19.36h7.53Z';

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function readTabs() {
    const links = document.querySelectorAll('#menu .nav-tile:not(.right) .nav-item > a');
    return Array.from(links, link => {
      const href = link.getAttribute('href') || '';
      const name = href.replace(/^\//, '').split('/')[0];
      return { href, name, text: link.textContent.trim(), active: link.parentElement.classList.contains('active') };
    });
  }

  function tabLink(tab, cls, content) {
    const link = el('a', cls + (tab.active ? ' active' : ''), content);
    link.href = tab.href;
    if (tab.active) link.setAttribute('aria-current', 'page');
    link.addEventListener('click', () => {
      // Keep ordinary link navigation available if the optional Unraid helper fails.
      try { if (window.initab) window.initab(tab.href); } catch (e) {}
    });
    return link;
  }

  function proxy(a) {
    return function (ev) {
      ev.preventDefault();
      a.click();
    };
  }

  /* ---- Sidebar -------------------------------------------------------------------------- */
  function buildSidebar(tabs) {
    const side = el('aside');
    side.id = 'glass-side';
    side.setAttribute('aria-label', 'Navigation');
    const s = G.server || {};
    side.innerHTML =
      '<div class="gs-head">' +
        '<a class="gs-brand" href="/Dashboard" aria-label="Dashboard"><svg viewBox="0 0 222.36 39.04" aria-hidden="true"><path d="' + LOGO + '"/></svg></a>' +
        '<button type="button" class="gs-collapse"></button>' +
      '</div>' +
      '<div class="gs-server"><span class="gs-avatar">' + icon('server') + '</span><span class="gs-server-text">' +
        '<span class="gs-name">' + esc(s.name || 'Unraid') + '</span>' +
        '<span class="gs-desc">' + esc([s.desc, s.version ? 'Unraid ' + s.version : ''].filter(Boolean).join(' · ')) + '</span></span></div>' +
      (G.palette ? '<button type="button" class="gs-search" aria-label="Search" data-glass-palette>' + icon('search') + '<span class="gs-label">Search</span><kbd>Ctrl K</kbd></button>' : '') +
      '<nav class="gs-nav" aria-label="Main"></nav>' +
      '<div class="gs-foot"><div class="gs-usage" hidden></div><div class="gs-shortcuts"></div></div>';
    const nav = side.querySelector('.gs-nav');
    tabs.forEach(function (t) {
      const label = '<span class="gs-label">' + esc(t.text) + '</span>';
      const link = tabLink(t, 'gs-link', icon(tabIcon(t.name)) + label);
      link.title = t.text;
      nav.appendChild(link);
    });

    const collapse = side.querySelector('.gs-collapse');
    function renderCollapse() {
      const collapsed = root.classList.contains('glass-side-collapsed');
      collapse.innerHTML = icon(collapsed ? 'expand' : 'collapse');
      collapse.title = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
      collapse.setAttribute('aria-label', collapse.title);
      collapse.setAttribute('aria-expanded', String(!collapsed));
    }
    renderCollapse();
    collapse.addEventListener('click', () => {
      const collapsed = root.classList.toggle('glass-side-collapsed');
      try { localStorage.setItem('glass_side_collapsed', collapsed ? '1' : '0'); } catch (e) {}
      renderCollapse();
    });
    document.body.appendChild(side);
    return side;
  }

  function renderShortcuts(host, shortcuts) {
    host.innerHTML = '';
    shortcuts.forEach(function (sc) {
      const b = el('button', 'gs-shortcut' + (sc.lock ? ' gs-lock' : ''), sc.glyph);
      b.type = 'button';
      b.title = sc.title;
      b.setAttribute('aria-label', sc.title);
      b.addEventListener('click', proxy(sc.a));
      host.appendChild(b);
    });
  }

  /* ---- Top bar (one row) ---------------------------------------------------------------- */
  function buildTopbar(tabs) {
    const bar = el('div');
    bar.id = 'glass-top';
    bar.innerHTML =
      '<nav class="gt-tabs" aria-label="Main"></nav>' +
      '<div class="gt-more-wrap" hidden><button type="button" class="gt-more" aria-haspopup="true" aria-expanded="false">More ' + icon('down') + '</button><div class="glass-pop gt-more-menu" role="menu" hidden></div></div>' +
      '<span class="gt-spacer"></span>' +
      '<div class="gt-usage" hidden></div>' +
      (G.palette ? '<button type="button" class="gt-icon" data-glass-palette aria-label="Search (Ctrl K)" title="Search (Ctrl K)">' + icon('search') + '</button>' : '') +
      '<div class="gt-sc-wrap"><button type="button" class="gt-icon gt-sc" aria-haspopup="true" aria-expanded="false" aria-label="Shortcuts" title="Shortcuts">' + icon('more') + '</button><div class="glass-pop gt-sc-menu" role="menu" hidden></div></div>';
    const nav = bar.querySelector('.gt-tabs');
    const links = tabs.map(tab => {
      const link = tabLink(tab, 'gt-link', '<span>' + esc(tab.text) + '</span>');
      link.dataset.name = tab.name;
      nav.appendChild(link);
      return link;
    });
    const moreMenu = bar.querySelector('.gt-more-menu');
    const closeMore = popover(bar.querySelector('.gt-more'), moreMenu);
    const closeShortcuts = popover(bar.querySelector('.gt-sc'), bar.querySelector('.gt-sc-menu'));
    const menu = document.getElementById('menu');
    menu.parentNode.insertBefore(bar, menu);
    function fit() {
      if (bar.offsetParent === null) {
        closeMore();
        closeShortcuts();
        return;
      }
      if (!fitTopbar(bar, nav, links, moreMenu)) closeMore();
    }
    return { bar, fit };
  }

  function popover(button, menu) {
    function close() {
      menu.hidden = true;
      button.setAttribute('aria-expanded', 'false');
      document.removeEventListener('click', outside, true);
      document.removeEventListener('keydown', escape);
    }
    function outside(ev) {
      if (!menu.contains(ev.target) && !button.contains(ev.target)) close();
    }
    function escape(ev) {
      if (ev.key !== 'Escape') return;
      close();
      button.focus();
    }
    button.addEventListener('click', () => {
      if (!menu.hidden) return close();
      menu.hidden = false;
      button.setAttribute('aria-expanded', 'true');
      document.addEventListener('click', outside, true);
      document.addEventListener('keydown', escape);
    });
    menu.addEventListener('click', close);
    return close;
  }

  function renderTopShortcuts(menu, shortcuts) {
    menu.innerHTML = '';
    shortcuts.forEach(function (sc) {
      const item = el('button', 'glass-pop-item', '<span class="gp-glyph">' + sc.glyph + '</span><span>' + esc(sc.title) + '</span>');
      item.type = 'button';
      item.setAttribute('role', 'menuitem');
      item.addEventListener('click', proxy(sc.a));
      menu.appendChild(item);
    });
  }

  /* Priority+ overflow: tabs that do not fit go into "More" (the active tab always stays). */
  function fitTopbar(bar, nav, links, menu) {
    const wrap = bar.querySelector('.gt-more-wrap');
    // Retain the original link order and handlers across narrow → wide resizes.
    if (menu.childElementCount) {
      links.forEach(link => link.removeAttribute('role'));
      nav.replaceChildren(...links);
    }
    wrap.hidden = true;
    function over() {
      return nav.scrollWidth > nav.clientWidth + 1 || bar.scrollWidth > bar.clientWidth + 1;
    }
    if (!over()) return false;
    wrap.hidden = false;
    for (let i = links.length - 1; i >= 0 && over(); i--) {
      const link = links[i];
      if (link.classList.contains('active')) continue;
      link.setAttribute('role', 'menuitem');
      menu.prepend(link);
    }
    wrap.hidden = !menu.childElementCount;
    return !wrap.hidden;
  }

  /* ---- Array usage meter (copied from Unraid's, kept live) ------------------------------- */
  function mirrorUsage(targets) {
    const src = document.querySelector('#menu .usage-bar');
    if (!src) return;
    function copy() {
      const span = src.querySelector('span');
      const pct = span ? span.textContent.trim() : '';
      const width = span ? span.style.width : '0';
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
    const box = document.getElementById('displaybox') || document.querySelector('.content');
    if (!box) return;
    const tables = box.querySelectorAll('table:not(.dashboard):not(table table)');
    tables.forEach(function (t) {
      const parent = t.parentElement;
      if (!parent || parent.classList.contains('glass-scroll') || parent.classList.contains('TableContainer')) return;
      if (t.scrollWidth > parent.clientWidth + 6) {
        const wrap = el('div', 'glass-scroll');
        parent.insertBefore(wrap, t);
        wrap.appendChild(t);
      }
    });
  }

  /* ---- Plugin pages: buttons classified by their label --------------------------------------
   * Plugins colour their own buttons (orange text, outlines). Primary actions ("+ Create", "Add",
   * "Apply", "Save") become the accent pill, destructive ones ("Delete", "Remove") red, the rest
   * the neutral fill, so every page matches. Unraid's own Stop / Reboot etc. are handled in CSS. */
  const PRIMARY = /^\s*(\+|add\b|create\b|new\b|apply\b|save\b|install\b|done\b)/i;
  const DANGER = /^\s*(delete|remove|uninstall|erase|format|wipe)\b/i;
  function classifyButtons() {
    const box = document.getElementById('displaybox');
    if (!box) return;
    box.querySelectorAll('button:not([class*="glass-btn"]):not(.gd-btn):not([role=tab]):not([role=switch]), a.button:not([class*="glass-btn"])').forEach(function (b) {
      if (b.closest('.unapi, .gd-actions, #gd-toolbar, .switch-button-background, .tile-header')) return;
      const text = (b.textContent || '').trim();
      if (!text || text.length > 40) return;
      b.classList.add(DANGER.test(text) ? 'glass-btn-danger' : PRIMARY.test(text) ? 'glass-btn-primary' : 'glass-btn-plain');
    });
  }

  // Main > Array Operation: Unraid prints its rows as several tables, some inside separate forms,
  // with paragraphs between. Gather that run of siblings into one wrapper so it is one card.
  function groupArrayOps() {
    const tables = document.querySelectorAll('#displaybox table.array_status');
    if (tables.length < 2 || document.querySelector('.glass-opgroup')) return;
    const box = tables[0].closest('.content');
    if (!box) return;
    function topLevel(node) {
      while (node && node.parentElement !== box) node = node.parentElement;
      return node;
    }
    const first = topLevel(tables[0]);
    const last = topLevel(tables[tables.length - 1]);
    if (!first || !last) return;
    const wrap = el('div', 'glass-opgroup');
    const stop = last.nextSibling;
    box.insertBefore(wrap, first);
    while (wrap.nextSibling !== stop) wrap.appendChild(wrap.nextSibling);
  }

  /* ---- Apps (Community Applications): keep its search inside the main column ----------------
   * Once CA has loaded its app list, its search bar can end up outside .mainArea, on top of the
   * category menu and the first heading. It is moved back as the first item of the main column. */
  function fixApps() {
    const main = document.querySelector('.mainArea');
    const search = document.querySelector('.searchArea');
    if (main && search && !main.contains(search)) main.insertBefore(search, main.firstChild);
  }

  /* ---- Prefetch on hover --------------------------------------------------------------------
   * Browsers with Speculation Rules (Chrome / Edge) are handled by the rules the loader writes.
   * Others get a <link rel=prefetch> when the pointer rests on a page link for 150 ms. */
  function prefetchFallback() {
    // Speculation rules (Chrome / Edge) handle this, but only on HTTPS pages. Over plain HTTP a
    // <link rel=prefetch> cannot help either: Unraid's pages are sent "no-store", so the browser
    // may not reuse them. Only browsers without speculation rules (such as Firefox) on HTTPS gain.
    if (!window.isSecureContext) return;
    if (window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) return;
    const done = new Set();
    let timer = null;
    document.addEventListener('pointerover', function (ev) {
      const a = ev.target.closest && ev.target.closest('#glass-side a[href^="/"], #glass-top a[href^="/"], div.Panel a[href^="/"], .gs-link');
      if (!a) return;
      const href = a.getAttribute('href');
      if (!href || done.has(href) || href === location.pathname || /logout/i.test(href)) return;
      clearTimeout(timer);
      timer = setTimeout(function () {
        done.add(href);
        const l = document.createElement('link');
        l.rel = 'prefetch';
        l.href = href;
        document.head.appendChild(l);
      }, 150);
    }, { passive: true });
  }

  /* ---- Start ------------------------------------------------------------------------------ */
  function start() {
    if (!document.getElementById('menu') || document.getElementById('glass-side')) return;
    const tabs = readTabs();
    if (!tabs.length) return; // Keep stock navigation if the menu structure is unfamiliar.
    const side = buildSidebar(tabs);
    const { bar, fit } = buildTopbar(tabs);

    function shortcuts() {
      const list = readShortcuts('more');
      renderShortcuts(side.querySelector('.gs-shortcuts'), list);
      renderTopShortcuts(bar.querySelector('.gt-sc-menu'), list);
    }
    shortcuts();
    const right = document.querySelector('#menu .nav-tile.right');
    if (right) new MutationObserver(shortcuts).observe(right, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'title'] });
    mirrorUsage([side.querySelector('.gs-usage'), bar.querySelector('.gt-usage')]);

    document.addEventListener('click', function (ev) {
      const t = ev.target.closest && ev.target.closest('[data-glass-palette]');
      if (t && window.GlassPalette) { ev.preventDefault(); window.GlassPalette.open(); }
    });

    root.classList.add('glass-nav-ready');
    prefetchFallback();
    function refreshContent() {
      fitContent();
      classifyButtons();
      fixApps();
      groupArrayOps();
    }
    function refit() {
      fit();
      refreshContent();
    }
    // Only a width change can change the layout; the page growing taller (lists loading) cannot.
    let width = -1;
    if (window.ResizeObserver) {
      new ResizeObserver(([entry]) => {
        if (entry.contentRect.width === width) return;
        width = entry.contentRect.width;
        refit();
      }).observe(document.body);
    } else window.addEventListener('resize', refit);
    refit();

    // Unraid can populate forms and tables after the initial page load.
    const content = document.getElementById('displaybox');
    if (content) {
      new MutationObserver(coalesce(refreshContent, 250))
        .observe(content, { childList: true, subtree: true });
    }
  }

  onReady(start);
})();
