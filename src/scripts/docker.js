/* Glass Theme — Docker.
 * 1. Docker tab: visible actions on every container (WebUI, Update, Start/Stop, Restart, Edit, Logs,
 *    and "⋯" for Unraid's full menu), calling the same functions as that menu.
 * 2. Docker tab: a toolbar with a name filter and All / Running / Stopped / Updates chips with counts.
 * 3. Docker tab and Dashboard: containers in the command palette (WebUI, logs, restart, start/stop, edit).
 * Everything is re-applied when Unraid reloads the list.
 */
(function () {
  'use strict';
  var FILTER_KEY = 'glass_docker_filter';

  function icon(name) { return '<i class="gi gi-' + name + '" aria-hidden="true"></i>'; }

  /* Parses the argument list of addDockerContainerContext('a','b',0,true,...) without eval. */
  function parseArgs(src) {
    var m = /addDockerContainerContext\(([\s\S]*)\)\s*;?\s*$/.exec(src || '');
    if (!m) return null;
    var s = m[1], out = [], i = 0;
    while (i < s.length) {
      var c = s[i];
      if (c === "'" || c === '"') {
        var q = c, v = '';
        i++;
        while (i < s.length && s[i] !== q) { if (s[i] === '\\' && i + 1 < s.length) { i++; } v += s[i]; i++; }
        out.push(v); i++;
      } else if (/[\w.-]/.test(c)) {
        var t = '';
        while (i < s.length && /[\w.-]/.test(s[i])) t += s[i++];
        out.push(t === 'true' ? true : t === 'false' ? false : isNaN(+t) ? t : +t);
      } else i++;
    }
    return out;
  }

  /* One container's data from its menu trigger. */
  function info(trigger) {
    var a = parseArgs(trigger.getAttribute('onclick'));
    if (!a) return null;
    var webui = a[7] || '';
    return { name: String(a[0]), template: a[2], started: !!a[3], paused: !!a[4], update: a[5] == 1,
      webui: /\[(IP|PORT)/.test(webui) || webui === '#' ? '' : webui, shell: a[9] || 'sh', id: a[10], trigger: trigger };
  }

  var act = {
    webui: function (c) { window.open(c.webui, '_blank', 'noopener'); },
    update: function (c) { window.updateContainer(c.name); },
    start: function (c) { window.eventControl({ action: 'start', container: c.id }, 'loadlist'); },
    stop: function (c) { window.eventControl({ action: 'stop', container: c.id }, 'loadlist'); },
    resume: function (c) { window.eventControl({ action: 'resume', container: c.id }, 'loadlist'); },
    restart: function (c) { window.eventControl({ action: 'restart', container: c.id }, 'loadlist'); },
    edit: function (c) { window.editContainer(c.name, c.template); },
    logs: function (c) { window.openTerminal('docker', c.name, '.log'); },
    console: function (c) { window.openTerminal('docker', c.name, c.shell); }
  };
  function can(fn) { return typeof window[fn] === 'function'; }

  function button(cls, label, glyph, onClick, title) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'gd-btn ' + cls;
    b.innerHTML = glyph + (label ? '<span>' + label + '</span>' : '');
    b.title = title || label;
    b.setAttribute('aria-label', title || label);
    b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); onClick(ev); });
    return b;
  }

  /* Lets long volume paths wrap after a "/" (a <wbr>, so copied text is unchanged). */
  function pathBreaks(td) {
    if (!td || td.dataset.glassWbr) return;
    td.dataset.glassWbr = '1';
    var walk = document.createTreeWalker(td, NodeFilter.SHOW_TEXT), nodes = [];
    while (walk.nextNode()) if (walk.currentNode.nodeValue.split('/').length > 2) nodes.push(walk.currentNode);
    nodes.forEach(function (n) {
      var frag = document.createDocumentFragment();
      n.nodeValue.split('/').forEach(function (part, i) {
        if (i) { frag.appendChild(document.createTextNode('/')); frag.appendChild(document.createElement('wbr')); }
        frag.appendChild(document.createTextNode(part));
      });
      n.parentNode.replaceChild(frag, n);
    });
  }

  /* ---- Row actions ---------------------------------------------------------------------------- */
  function enhanceRows() {
    var rows = document.querySelectorAll('#docker_containers tbody tr');
    Array.prototype.forEach.call(rows, function (tr) {
      var cell = tr.querySelector('td.ct-name');
      if (!cell) return;
      var trigger = cell.querySelector('[onclick*="addDockerContainerContext"]');
      var c = trigger && info(trigger);
      if (!c) return;
      tr.dataset.glassName = c.name.toLowerCase();
      tr.dataset.glassState = c.paused ? 'paused' : c.started ? 'running' : 'stopped';
      tr.dataset.glassUpdate = c.update ? '1' : '0';
      pathBreaks(tr.children[6]);
      if (cell.querySelector('.gd-actions')) return;
      var bar = document.createElement('div');
      bar.className = 'gd-actions';
      if (c.webui && c.started && !c.paused) bar.appendChild(button('gd-primary', 'WebUI', icon('webui'), function () { act.webui(c); }, 'Open ' + c.name + ' WebUI'));
      if (c.update && can('updateContainer')) bar.appendChild(button('gd-update', '', icon('update'), function () { act.update(c); }, 'Update ' + c.name));
      if (can('eventControl') && c.id) {
        if (c.started) bar.appendChild(button('', '', icon(c.paused ? 'play' : 'stop'), function () { (c.paused ? act.resume : act.stop)(c); }, (c.paused ? 'Resume ' : 'Stop ') + c.name));
        else bar.appendChild(button('', '', icon('play'), function () { act.start(c); }, 'Start ' + c.name));
        if (c.started && !c.paused) bar.appendChild(button('', '', icon('restart'), function () { act.restart(c); }, 'Restart ' + c.name));
      }
      if (c.template && can('editContainer')) bar.appendChild(button('', '', icon('edit'), function () { act.edit(c); }, 'Edit ' + c.name));
      if (can('openTerminal')) bar.appendChild(button('', '', icon('logs'), function () { act.logs(c); }, 'Logs for ' + c.name));
      bar.appendChild(button('', '', icon('more'), function () { c.trigger.click(); }, 'More for ' + c.name));
      tr.closest('table').classList.add('gd-on');   // a class, not :has(): that restyled every row on each change
      var outer = cell.querySelector('.outer') || cell.firstChild;
      cell.insertBefore(bar, outer ? outer.nextSibling : null);
    });
  }

  /* ---- Toolbar: name filter and state chips ---------------------------------------------------- */
  var state = (function () { try { return JSON.parse(sessionStorage.getItem(FILTER_KEY)) || {}; } catch (e) { return {}; } })();
  state.q = state.q || '';
  state.chip = state.chip || 'all';
  function save() { try { sessionStorage.setItem(FILTER_KEY, JSON.stringify(state)); } catch (e) {} }

  function buildToolbar(table) {
    if (document.getElementById('gd-toolbar')) return document.getElementById('gd-toolbar');
    var bar = document.createElement('div');
    bar.id = 'gd-toolbar';
    bar.innerHTML =
      '<label class="gd-search">' + icon('search') + '<input type="search" placeholder="Filter containers" aria-label="Filter containers" spellcheck="false"></label>' +
      '<div class="gd-chips" role="group" aria-label="Show">' +
        ['all:All', 'running:Running', 'stopped:Stopped', 'updates:Updates'].map(function (x) {
          var p = x.split(':');
          return '<button type="button" class="gd-chip" data-chip="' + p[0] + '" aria-pressed="false">' + p[1] + ' <span class="gd-count"></span></button>';
        }).join('') +
      '</div>';
    var anchor = table.closest('.TableContainer, .glass-scroll') || table;
    anchor.parentNode.insertBefore(bar, anchor);
    var input = bar.querySelector('input');
    input.value = state.q;
    input.addEventListener('input', function () { state.q = input.value; save(); applyFilter(); });
    input.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { input.value = ''; state.q = ''; save(); applyFilter(); } });
    bar.addEventListener('click', function (ev) {
      var chip = ev.target.closest('.gd-chip');
      if (!chip) return;
      state.chip = chip.dataset.chip;
      save();
      applyFilter();
    });
    return bar;
  }

  function applyFilter() {
    var bar = document.getElementById('gd-toolbar');
    var rows = Array.prototype.filter.call(document.querySelectorAll('#docker_containers tbody tr'), function (tr) { return tr.dataset.glassName; });
    var counts = { all: rows.length, running: 0, stopped: 0, updates: 0 };
    var q = state.q.trim().toLowerCase();
    rows.forEach(function (tr) {
      var st = tr.dataset.glassState, up = tr.dataset.glassUpdate === '1';
      if (st === 'running' || st === 'paused') counts.running++; else counts.stopped++;
      if (up) counts.updates++;
      var ok = (!q || tr.dataset.glassName.indexOf(q) >= 0) &&
        (state.chip === 'all' || (state.chip === 'running' && st !== 'stopped') || (state.chip === 'stopped' && st === 'stopped') || (state.chip === 'updates' && up));
      tr.classList.toggle('gd-hidden', !ok);
      // Unraid keeps a details row (advanced view) right after some rows; hide it with its container.
      var next = tr.nextElementSibling;
      if (next && !next.dataset.glassName && !next.querySelector('td.ct-name')) next.classList.toggle('gd-hidden', !ok);
    });
    if (!bar) return;
    Array.prototype.forEach.call(bar.querySelectorAll('.gd-chip'), function (chip) {
      var on = chip.dataset.chip === state.chip;
      chip.classList.toggle('active', on);
      chip.setAttribute('aria-pressed', on ? 'true' : 'false');
      chip.querySelector('.gd-count').textContent = counts[chip.dataset.chip];
      chip.classList.toggle('gd-has-updates', chip.dataset.chip === 'updates' && counts.updates > 0);
    });
  }

  /* ---- Containers in the command palette (Docker tab and Dashboard) ---------------------------- */
  function paletteSource() {
    var seen = {}, out = [];
    Array.prototype.forEach.call(document.querySelectorAll('[onclick*="addDockerContainerContext"]'), function (t) {
      var c = info(t);
      if (!c || seen[c.name]) return;
      seen[c.name] = 1;
      var g = 'Containers', kw = 'docker container app';
      if (c.webui && c.started && !c.paused) out.push({ id: 'ct-web:' + c.name, title: c.name + ': open WebUI', group: g, keywords: kw, glyph: icon('webui'), run: function () { act.webui(c); } });
      if (can('openTerminal')) out.push({ id: 'ct-log:' + c.name, title: c.name + ': logs', group: g, keywords: kw, glyph: icon('logs'), run: function () { act.logs(c); } });
      if (can('eventControl') && c.id) {
        if (c.started && !c.paused) out.push({ id: 'ct-rst:' + c.name, title: c.name + ': restart', group: g, keywords: kw, glyph: icon('restart'), run: function () { act.restart(c); } });
        out.push(c.started
          ? { id: 'ct-stop:' + c.name, title: c.name + ': stop', group: g, keywords: kw, glyph: icon('stop'), run: function () { act.stop(c); } }
          : { id: 'ct-start:' + c.name, title: c.name + ': start', group: g, keywords: kw, glyph: icon('play'), run: function () { act.start(c); } });
      }
      if (c.update && can('updateContainer')) out.push({ id: 'ct-up:' + c.name, title: c.name + ': update', group: g, keywords: kw, glyph: icon('update'), run: function () { act.update(c); } });
      if (c.template && can('editContainer')) out.push({ id: 'ct-edit:' + c.name, title: c.name + ': edit', group: g, keywords: kw, glyph: icon('edit'), run: function () { act.edit(c); } });
    });
    return out;
  }

  function start() {
    if (window.GlassPalette) window.GlassPalette.addSource(paletteSource);
    var table = document.getElementById('docker_containers');
    if (!table) return;
    var run = function () { enhanceRows(); buildToolbar(table); applyFilter(); };
    run();
    var pending = null;
    new MutationObserver(function () { if (!pending) pending = setTimeout(function () { pending = null; run(); }, 60); })
      .observe(table, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
