/* Glass Theme — Dashboard graphics.
   Unraid paints the memory/boot/log/docker rings with conic-gradients built from a global
   `colors` array (two grays) and colours the percentages with fontColor(). The CPU and network
   graphs are Smoothie canvases (globals cpuchart / netchart). This swaps all of them for iOS
   system colours, follows light/dark changes, and gives the graphs a soft filled area. */
(function () {
  'use strict';
  if (!document.documentElement.classList.contains('glass-on')) return;

  const { onReady, coalesce } = window.GLASS.ui;
  let current;
  let context;

  function rgba(color, alpha) {
    // Resolve any CSS colour to rgba() with the given alpha, via a canvas
    if (!context) context = document.createElement('canvas').getContext('2d');
    if (!context) return color;
    context.fillStyle = color;
    const hex = context.fillStyle; // #rrggbb or rgba(...)
    if (hex.charAt(0) === '#') {
      const n = parseInt(hex.slice(1), 16);
      return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + alpha + ')';
    }
    return hex.replace(/rgba?\(([^)]+)\)/, function (m, p) {
      const a = p.split(',').slice(0, 3).join(',');
      return 'rgba(' + a + ',' + alpha + ')';
    });
  }

  function palette() {
    const style = getComputedStyle(document.documentElement);
    const token = (name, fallback) => style.getPropertyValue(name).trim() || fallback;
    return {
      accent: token('--g-accent', '#0a84ff'),
      track: token('--g-track', 'rgba(120,120,128,.2)'),
      green: token('--g-green', '#34c759'),
      orange: token('--g-orange', '#ff9500'),
      red: token('--g-red', '#ff3b30'),
      text: token('--g-text', '#1c1c1e'),
      dim: token('--g-dim', '#8e8e93'),
      sep: token('--g-sep', 'rgba(60,60,67,.12)')
    };
  }

  // iOS-ish extra slice colours for RAM breakdown (hook scripts can add slices)
  const EXTRA = ['#ff9f0a', '#ffd60a', '#ff453a', '#ff6482', '#bf5af2', '#5e5ce6', '#30d158', '#64d2ff', '#40c8e0', '#ac8e68'];

  function apply() {
    const p = palette();
    current = p;
    if (Array.isArray(window.colors)) {
      window.colors[0] = p.accent;
      window.colors[1] = p.track;
      for (let i = 2; i < window.colors.length; i++) window.colors[i] = EXTRA[(i - 2) % EXTRA.length];
    }
    if (typeof window.fontColor === 'function' && !window.fontColor.__glass) {
      const orig = window.fontColor;
      // Unraid calls this for every reading. Reuse the latest theme colors.
      const f = function (level, warning, critical) {
        const color = orig(level, warning, critical);
        if (color === '#f0000c') return current.red;
        if (color === '#e68a00') return current.orange;
        return current.text;
      };
      f.__glass = true;
      window.fontColor = f;
    }
    restyleChart(window.cpuchart, [p.accent], p);
    restyleChart(window.netchart, [p.green, p.accent], p);
  }

  function restyleChart(chart, lines, p) {
    if (!chart || !chart.options) return;
    const o = chart.options;
    o.grid = o.grid || {};
    o.grid.strokeStyle = p.sep;
    o.grid.fillStyle = 'transparent';
    o.grid.borderVisible = false;
    o.grid.millisPerLine = 0; // no vertical lines, iOS-style horizontal guides only
    o.grid.verticalSections = 3;
    o.labels = o.labels || {};
    o.labels.fillStyle = p.dim;
    o.labels.fontFamily = '-apple-system, BlinkMacSystemFont, Inter, system-ui, sans-serif';
    o.labels.fontSize = 11;
    o.interpolation = 'bezier';
    (chart.seriesSet || []).forEach(function (s, i) {
      const col = lines[i % lines.length];
      s.options.strokeStyle = col;
      s.options.lineWidth = 2;
      s.options.fillStyle = rgba(col, i === 0 ? 0.14 : 0.08);
    });
  }

  function start() {
    apply();
    // Re-colour when the mode or accent changes (class/style on <html>)
    new MutationObserver(coalesce(apply, 30))
      .observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] });
  }
  onReady(start);
})();
