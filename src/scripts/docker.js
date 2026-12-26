/* Glass Theme — Docker actions and filters. The Dashboard only needs the palette source. */
(function () {
  'use strict';
  const { icon, onReady, coalesce } = window.GLASS.ui;
  const FILTER_KEY = 'glass_docker_filter';
  const TRIGGER = '[onclick*="addDockerContainerContext"]';
  const CHIPS = { all: 'All', running: 'Running', stopped: 'Stopped', updates: 'Updates' };

  // Read the literal arguments in Unraid's menu handler without evaluating any code.
  function parseArgs(source) {
    const match = /addDockerContainerContext\(([\s\S]*)\)\s*;?\s*$/.exec(source || '');
    if (!match) return null;
    const args = [];
    const input = match[1];
    let i = 0;
    while (i < input.length) {
      const ch = input[i++];
      if (ch === "'" || ch === '"') {
        let value = '';
        while (i < input.length && input[i] !== ch) {
          if (input[i] === '\\') i++;
          if (i >= input.length) return null;
          value += input[i++];
        }
        if (input[i++] !== ch) return null;
        args.push(value);
      } else if (/[\w.-]/.test(ch)) {
        const start = i - 1;
        while (i < input.length && /[\w.-]/.test(input[i])) i++;
        const token = input.slice(start, i);
        if (token === 'true' || token === 'false') args.push(token === 'true');
        else if (token === 'null' || token === 'undefined') args.push(null);
        else args.push(token);
      }
    }
    return args;
  }

  function info(trigger) {
    const args = parseArgs(trigger.getAttribute('onclick'));
    if (!args || !args[0] || args.length < 6) return null;
    const [name, , template, started, paused, update, , url = '', , , id] = args;
    const enabled = flag => flag === true || flag === '1' || flag === 'true';
    return {
      name, template, id, trigger,
      started: enabled(started),
      paused: enabled(paused),
      update: enabled(update),
      webui: typeof url === 'string' && !/\[(IP|PORT)/.test(url) && url !== '#' ? url : ''
    };
  }

  // Keys are also part of saved palette IDs. Both views call Unraid's own helpers.
  function actionsFor(c) {
    const actions = {};
    const running = c.started && !c.paused;
    const control = action => () => window.eventControl({ action, container: c.id }, 'loadlist');
    if (running && c.webui) {
      actions.web = {
        glyph: 'webui', label: 'WebUI', cls: 'gd-primary', title: 'Open ' + c.name + ' WebUI',
        command: 'open WebUI', run: () => window.open(c.webui, '_blank', 'noopener')
      };
    }
    if (c.update && typeof window.updateContainer === 'function') {
      actions.up = {
        glyph: 'update', cls: 'gd-update', title: 'Update ' + c.name,
        command: 'update', run: () => window.updateContainer(c.name)
      };
    }
    if (c.id && typeof window.eventControl === 'function') {
      if (c.started) {
        actions.stop = { glyph: 'stop', title: 'Stop ' + c.name, command: 'stop', run: control('stop') };
        if (c.paused) actions.resume = { glyph: 'play', title: 'Resume ' + c.name, run: control('resume') };
        else actions.rst = { glyph: 'restart', title: 'Restart ' + c.name, command: 'restart', run: control('restart') };
      } else {
        actions.start = { glyph: 'play', title: 'Start ' + c.name, command: 'start', run: control('start') };
      }
    }
    if (c.template && typeof window.editContainer === 'function') {
      actions.edit = {
        glyph: 'edit', title: 'Edit ' + c.name, command: 'edit',
        run: () => window.editContainer(c.name, c.template)
      };
    }
    if (typeof window.openTerminal === 'function') {
      actions.log = {
        glyph: 'logs', title: 'Logs for ' + c.name, command: 'logs',
        run: () => window.openTerminal('docker', c.name, '.log')
      };
    }
    actions.more = { glyph: 'more', title: 'More for ' + c.name, run: () => c.trigger.click() };
    return actions;
  }

  function paletteSource() {
    const seen = new Set();
    const items = [];
    for (const trigger of document.querySelectorAll(TRIGGER)) {
      const c = info(trigger);
      if (!c || seen.has(c.name)) continue;
      seen.add(c.name);
      const actions = actionsFor(c);
      for (const key of ['web', 'log', 'rst', 'stop', 'start', 'up', 'edit']) {
        const action = actions[key];
        if (!action) continue;
        items.push({
          id: 'ct-' + key + ':' + c.name,
          title: c.name + ': ' + action.command,
          group: 'Containers',
          keywords: 'docker container app',
          glyph: icon(action.glyph),
          run: action.run
        });
      }
    }
    return items;
  }

  function button(action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'gd-btn';
    if (action.cls) b.classList.add(action.cls);
    b.innerHTML = icon(action.glyph);
    if (action.label) b.appendChild(document.createElement('span')).textContent = action.label;
    b.title = action.title;
    b.setAttribute('aria-label', action.title);
    b.addEventListener('click', ev => {
      ev.preventDefault();
      ev.stopPropagation();
      action.run();
    });
    return b;
  }

  // Lets long volume paths wrap after a "/" (a <wbr>, so copied text is unchanged).
  function pathBreaks(cell) {
    if (!cell || cell.dataset.glassWbr) return;
    cell.dataset.glassWbr = '1';
    const walk = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walk.nextNode()) if (walk.currentNode.nodeValue.split('/').length > 2) nodes.push(walk.currentNode);
    for (const node of nodes) {
      const parts = node.nodeValue.split('/');
      node.replaceWith(...parts.flatMap((part, i) => i ? ['/', document.createElement('wbr'), part] : [part]));
    }
  }

  // Unraid may replace a row or update its existing menu handler in place.
  const rendered = new WeakMap();
  function enhanceRow(cell) {
    const row = cell.closest('tr');
    const trigger = cell.querySelector(TRIGGER);
    const source = trigger && trigger.getAttribute('onclick');
    const old = rendered.get(cell);
    if (old && old.trigger === trigger && old.source === source && cell.contains(old.bar)) return;

    const existing = cell.querySelector('.gd-actions');
    if (existing) existing.remove();
    const c = trigger && info(trigger);
    if (!c) {
      rendered.delete(cell);
      delete row.dataset.glassName;
      delete row.dataset.glassState;
      delete row.dataset.glassUpdate;
      row.classList.remove('gd-hidden');
      return;
    }

    row.dataset.glassName = c.name.toLowerCase();
    row.dataset.glassState = c.paused ? 'paused' : c.started ? 'running' : 'stopped';
    row.dataset.glassUpdate = c.update ? '1' : '0';
    pathBreaks(row.children[6]);
    row.closest('table').classList.add('gd-on');   // a class, not :has(): that restyled every row on each change

    const actions = actionsFor(c);
    const bar = document.createElement('div');
    bar.className = 'gd-actions';
    const power = actions.resume || actions.stop || actions.start;
    for (const action of [actions.web, actions.up, power, actions.rst, actions.edit, actions.log, actions.more]) {
      if (action) bar.appendChild(button(action));
    }
    const outer = cell.querySelector('.outer') || cell.firstChild;
    const anchor = outer && outer.parentNode === cell ? outer.nextSibling : null;
    cell.insertBefore(bar, anchor);
    rendered.set(cell, { trigger, source, bar });
  }

  function loadFilter() {
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem(FILTER_KEY)); } catch (e) {}
    return {
      q: typeof saved?.q === 'string' ? saved.q : '',
      chip: Object.keys(CHIPS).includes(saved?.chip) ? saved.chip : 'all'
    };
  }

  const state = loadFilter();
  function buildToolbar(table) {
    const bar = document.createElement('div');
    bar.id = 'gd-toolbar';
    bar.innerHTML =
      '<label class="gd-search">' + icon('search') + '<input type="search" placeholder="Filter containers" aria-label="Filter containers" spellcheck="false"></label>' +
      '<div class="gd-chips" role="group" aria-label="Show"></div>';
    const chips = bar.querySelector('.gd-chips');
    const input = bar.querySelector('input');

    function update() {
      state.q = input.value;
      try { sessionStorage.setItem(FILTER_KEY, JSON.stringify(state)); } catch (e) {}
      applyFilter(table, bar);
    }
    input.value = state.q;
    input.addEventListener('input', update);
    input.addEventListener('keydown', ev => {
      if (ev.key !== 'Escape') return;
      input.value = '';
      update();
    });
    for (const [key, label] of Object.entries(CHIPS)) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'gd-chip';
      chip.dataset.chip = key;
      chip.innerHTML = label + ' <span class="gd-count"></span>';
      chip.addEventListener('click', () => {
        state.chip = key;
        update();
      });
      chips.appendChild(chip);
    }
    const anchor = table.closest('.TableContainer, .glass-scroll') || table;
    anchor.before(bar);
    return bar;
  }

  function applyFilter(table, bar) {
    const counts = { all: 0, running: 0, stopped: 0, updates: 0 };
    const query = state.q.trim().toLowerCase();
    for (const row of table.querySelectorAll('tbody tr[data-glass-name]')) {
      // As in Unraid, paused containers are included in the running count.
      const group = row.dataset.glassState === 'stopped' ? 'stopped' : 'running';
      const update = row.dataset.glassUpdate === '1';
      counts.all++;
      counts[group]++;
      if (update) counts.updates++;
      const matches = state.chip === 'all' || state.chip === group || (state.chip === 'updates' && update);
      const hidden = !matches || !row.dataset.glassName.includes(query);
      row.classList.toggle('gd-hidden', hidden);
    }
    // Orphan images (advanced view) are not containers: only the unfiltered list shows them.
    for (const row of table.querySelectorAll('tbody tr.advanced')) {
      row.classList.toggle('gd-hidden', state.chip !== 'all' || !!query);
      // Unraid spans them over all ten columns; Glass hides some, so span what is left.
      const id = row.children[1];
      if (id) id.colSpan = 3;
      if (row.children[2]) row.children[2].colSpan = 6;
    }
    for (const chip of bar.querySelectorAll('.gd-chip')) {
      const key = chip.dataset.chip;
      const active = key === state.chip;
      chip.classList.toggle('active', active);
      chip.setAttribute('aria-pressed', String(active));
      const count = chip.querySelector('.gd-count');
      if (count.textContent !== String(counts[key])) count.textContent = counts[key];
      chip.classList.toggle('gd-has-updates', key === 'updates' && counts.updates > 0);
    }
  }

  function start() {
    if (window.GlassPalette) window.GlassPalette.addSource(paletteSource);
    const table = document.getElementById('docker_containers');
    if (!table) return;
    const bar = buildToolbar(table);
    function refresh() {
      table.querySelectorAll('tbody td.ct-name').forEach(enhanceRow);
      applyFilter(table, bar);
    }
    // The advanced view adds the CPU & Memory column: the table then needs more room (material.css).
    const $ = window.jQuery;
    const view = () => table.classList.toggle('gd-adv', !!$ && !!$.cookie && $.cookie('docker_listview_mode') === 'advanced');
    if ($) $('.advancedview').on('change', () => setTimeout(view));
    view();
    refresh();
    const schedule = coalesce(refresh, 60);
    new MutationObserver(records => {
      // Ignore live CPU and memory text changes outside the name cell.
      if (records.some(({ target }) => target.matches('table, tbody, tr') || target.closest('td.ct-name'))) schedule();
    }).observe(table, { childList: true, subtree: true, attributeFilter: ['onclick'] });
  }

  onReady(start);
})();
