# Glass Theme for Unraid — handoff

An iOS 27 / Apple "Liquid Glass" theme plugin for the Unraid webGUI, built in the style of the
Aurora Theme plugin: it reshapes navigation and adds features (sidebar, command palette, Docker
tools, dashboard graphics, wallpapers), not just colours. Light and dark.

- **Owner / author:** Ken-Lee Sterling
- **Target server:** "Homeserver", Unraid 7.4.1, PHP 8.4, opened over plain HTTP at `http://homeserver.local`
- **Current build:** `Glass-Theme.plg` version **2026.11.26.1218** (minimum Unraid 7.2.0)
- **Installed by:** Plugins → Install Plugin → the `.plg` file (all files are embedded in it). Then hard-refresh (Ctrl+Shift+R).
- **Emergency off switch:** add `?glass=off` to any webGUI URL (cookie `glass_off`); `?glass=on` turns it back on.

---

## 1. Where things live

```
glass-theme/
├── build.py                    builds Glass-Theme.plg (version = YYYY.MM.DD.HHMM, changelog in CHANGES)
├── Glass-Theme.plg             the installable plugin (generated)
├── HANDOFF.md                  this file
├── art/icon.svg                source of the plugin icon
├── src/                        everything installed to /usr/local/emhttp/plugins/Glass-Theme/
│   ├── GlassTheme.page         loader: Menu="Buttons", runs in <head> of every page
│   ├── GlassThemeSettings.page Settings → Utilities → Glass Theme
│   ├── default.cfg             default settings
│   ├── images/Glass-Theme.png  plugin icon (original; three stacked glass discs)
│   ├── include/
│   │   ├── login-head.php      injected into Unraid's login page (glass login card)
│   │   └── wallpaper.php       upload / remove the custom wallpaper (chunked)
│   ├── fonts/                  Inter (OFL) + licence files; Lucide licence (ISC)
│   ├── styles/
│   │   ├── glass.css           tokens (light/dark), Unraid variable mapping, base components
│   │   ├── layout.css          sidebar, top bar, popovers, palette, Docker toolbar/buttons
│   │   ├── material.css        Liquid Glass material, wallpapers, fluid type, no-cut-off fixes
│   │   ├── ui-icons.css        Glass's own UI icons (generated)
│   │   ├── icons.css           150 Unraid icons → Lucide (generated; "Apple-style icons" setting)
│   │   ├── apps.css            Community Applications page
│   │   ├── login.css           login page
│   │   └── glass.bundle.css    = glass + layout + material + ui-icons (generated, what is loaded)
│   └── scripts/
│       ├── glass.js            light/dark toggle button in the header
│       ├── layout.js           sidebar / top bar, priority overflow, table wrapping, button
│       │                       classes, Apps fixes, Array Operation grouping
│       ├── palette.js          command palette (Ctrl/Cmd+K or "/")
│       ├── glass.bundle.js     = glass + layout + palette (generated, what is loaded)
│       ├── docker.js           Docker page + Dashboard container tools (loaded on those pages)
│       └── dashboard.js        iOS colours for rings and graphs (Dashboard only)
└── tools/
    ├── bundle.py               builds the two bundles
    ├── gen-icons.mjs           regenerates icons.css / ui-icons.css from lucide-static
    └── sim/                    local test harness running the real Unraid webGUI (see §6)
```

Settings file on the server: `/boot/config/plugins/Glass-Theme/Glass-Theme.cfg`.
User CSS (optional, inlined last): `/boot/config/plugins/Glass-Theme/custom.css`.
Uploaded wallpaper: `/boot/config/plugins/Glass-Theme/wallpaper.jpg` (copied to the plugin folder on install and on upload).

Reference sources used during development (not shipped): `unraid/webgui` (master), Community Applications, the Aurora Theme (MIT; its test sim was adapted).

---

## 2. How it works

**Loading.** `GlassTheme.page` has `Menu="Buttons"` with `Link="nav-user"`, so Unraid evaluates it inside `<head>` on every page without showing a button. It:
1. reads settings with `parse_plugin_cfg('Glass-Theme')`;
2. builds a page index from Unraid's `$site` registry (for the palette) and server info from `$var`;
3. prints a tiny pre-paint script that sets classes on `<html>` before first paint:
   `glass-on`, `glass-light`/`glass-dark`, `glass-solid`, `glass-icons`, `glass-layout-sidebar|top`, `glass-side-collapsed`, `glass-bg-<name>`;
4. loads `glass.bundle.css` (+ `icons.css`), an inline `#glass-user-vars` block (accent, blur, wallpaper, background blur/dim), and custom.css;
5. sets `window.GLASS = {layout, palette, pages, server}` and loads `glass.bundle.js`;
6. per page: `apps.css` on Apps; `docker.js` on Docker and Dashboard; `dashboard.js` on Dashboard;
7. outputs a speculation-rules block (link prefetch). It only works over HTTPS; see §8.

**Theming approach.** Glass maps Unraid's own CSS variables (`--text-color`, `--background-color`, `--dashstats-*`, `--dynamix-*`, the Vue `.unapi` HSL variables, etc.) to its tokens (`--g-*`), then restyles components. Unraid 7.4 markup it relies on:
- header `#header.unraid-consolidated-header > unraid-header > #UnraidHeader`; nav `#menu .nav-tile`; tabs `nav.tabs button[role=tab]`;
- dashboard tiles `table.dashboard > tbody` with `.tile-header`; rings `div.pie` (conic-gradient set inline by `DashStats.page`); CPU/network graphs are Smoothie canvases (`cpuchart`, `netchart`);
- Docker rows `#docker_containers td.ct-name` with `addDockerContainerContext(...)` arguments (update==1 means an update is available); global helpers `eventControl`, `editContainer`, `openTerminal`, `updateContainer`;
- dialogs are SweetAlert `.sweet-alert` (centred by Unraid 7.4 with `left/top:50%` + `translate`).

**Liquid Glass material (`material.css` §1).** Translucent tint + a specular sheen (`--g-sheen`) + rim highlights (`--g-rim`, inset shadows) + soft shadow. Applied with `:where(...)` on purpose, so the specificity stays low and specific rules can switch it off.

**Backgrounds (`material.css` §2).** `html::before` is the picture (ambient gradients, five built-in CSS wallpapers: Aurora, Sunrise, Ocean, Bloom, Graphite, or the user's photo), blurred with `filter: blur(var(--g-bg-blur))`; `html::after` is the dim/wash. Over any wallpaper, content cards get real backdrop blur, the glass gets thicker, and titles get a halo (`--g-halo`) so text reads on any picture.

**Wallpaper upload.** The browser resizes the image to ≤2560 px JPEG, then sends it as base64 in **400 KB pieces** (`begin` → `chunk`… → `finish`) to `include/wallpaper.php`. Unraid's nginx keeps the **1 MB default request limit**, so a single POST fails on a real server (the sim has no limit; this is why the first version "didn't work"). Unraid's `local_prepend.php` checks `csrf_token` on every POST. After a successful upload the settings form is applied automatically.

---

## 3. Features (done)

- **Layouts:** iPadOS-style sidebar (collapsible to an icon rail, auto-rail at 760–1099 px) or a one-row top bar with a "More" overflow menu. Server card, usage meter, quick-action icons.
- **Light / dark / match Unraid theme**, sun/moon toggle in the header (cookie `glass_mode`). Accent colour, blur strength, "Reduce transparency" (solid) mode.
- **Command palette** (Ctrl/Cmd+K or `/`): every page incl. plugin Settings/Tools pages, on-page tabs, Docker containers, quick actions; fuzzy search, recents. Other scripts can add sources with `GlassPalette.addSource(fn)`.
- **Docker:** per-row buttons (WebUI, Update, Start/Stop/Resume, Restart, Edit, Logs, Console, ⋯), filter box + chips (All / Running / Stopped / Updates, with counts, remembered per tab), containers in the palette. The table fits its card: as space shrinks, LAN IP:Port, then Version, then Container IP, then Uptime step aside (container queries).
- **Dashboard:** Activity-style rings with a clear centre (masked copy of Unraid's gradient), iOS system colours with orange/red at the user's warning levels, smooth CPU/network graphs with a soft fill, tile headers that wrap instead of truncating, drop-downs that size to their text.
- **Settings pages:** each form is an iOS grouped list on a glass card.
- **Main:** Array Operation gathered into one card with dividers and equal-width buttons (`groupArrayOps()` in layout.js), device descriptions wrap.
- **No cut-off content:** fluid type (`clamp()`), Unraid's forced 1000 px table width removed on desktop (kept 800 px on phones so wide tables scroll), dashboard pseudo-columns wrap, command output (`pre`) scrolls inside its box.
- **iOS switches** (51 px), knob positioned from the on/off state (Unraid's script only moves it 13 px).
- **Apple-style icons:** 150 Unraid icons mapped to Lucide masks.
- **Community Applications** restyled (search pill, glass cards, sheet sidebar).
- **Login page** restyled (inline Inter font, mode + accent).
- **Fonts:** SF Pro on Apple devices (built in), Inter elsewhere. SF Pro itself is **not** bundled (Apple's licence forbids it).
- **Plugin icon:** original three-disc glass icon, inspired by Apple's layered app-icon template (no Apple artwork shipped).

---

## 4. Settings (`default.cfg`)

| Key | Values | Default |
|---|---|---|
| `enabled` | yes / no | yes |
| `layout` | sidebar / top | sidebar |
| `palette` | yes / no | yes |
| `mode` | auto (match Display Settings) / light / dark | auto |
| `icons` | apple / unraid | apple |
| `accent` | hex colour or empty | "" |
| `blur` | px | 28 |
| `solid` | yes / no (Reduce transparency) | no |
| `bg` | ambient / aurora / sunrise / ocean / bloom / graphite / image | ambient |
| `wallsrc` | upload / url | upload |
| `wallpaper` | image URL (used when `wallsrc=url` or no upload) | "" |
| `bgblur` | 0–80 px | 40 |
| `bgdim` | 0–70 % | 15 |

New keys only need adding to `default.cfg`: `parse_plugin_cfg` merges defaults.

---

## 5. Build and release

```bash
cd glass-theme
python3 tools/bundle.py     # rebuild glass.bundle.css / glass.bundle.js after editing CSS/JS
python3 build.py            # bundles + writes Glass-Theme.plg (new version stamp, CHANGES text)
bash /tmp/plgtest.sh        # install/uninstall test in a namespace (recreate if missing, see below)
```

- Add release notes at the top of `CHANGES` in `build.py` (`###{version}` heading; older notes under `###Earlier`).
- Install script: copies files, creates the config from `default.cfg` if missing, copies the saved wallpaper, and adds a one-line PHP include before `</head>` in Unraid's `.login.php` / `.set-password.php` (sed, idempotent). Remove script: deletes the hook, the plugin folder and the config folder.
- `plgtest.sh` checked: hook appears exactly once, installed files are identical to `src/`, `.login.php` is restored byte-for-byte on removal. It lived in `/tmp`, so recreate it if needed.
- Regenerate icons: `cd tools && LUCIDE=<path>/node_modules/lucide-static/icons node gen-icons.mjs`.
- Never commit/ship test leftovers: the sim symlinks the plugin folder to `src/`, so an upload test writes `src/wallpaper.jpg`. Delete it before building.

---

## 6. Test harness (`tools/sim`)

Runs the real Unraid webGUI (needs an `unraid/webgui` checkout) with PHP inside an unshared namespace, a fake 7.4 state (disks, shares, users, containers, VMs), an nchan relay on `/var/run/nginx.socket`, and Glass symlinked in. Served at `http://127.0.0.1:8080`.

```bash
cd tools/sim
WEBGUI_DIR=<path to unraid/webgui> ./ensure.sh       # start if not running (sim stops between sessions)
W=1245 node snap.mjs /tmp/shots/x '^(main|docker)$'  # screenshots + page overflow report
W=1245 node probe.mjs /Docker "<js expression>" [--shot file.png]
node apply.mjs …                                     # switch theme settings
```

- Config inside the sim: `nsenter -t <pid> -m` then edit `/boot/config/plugins/Glass-Theme/Glass-Theme.cfg`.
- Useful one-off checks written during development (in `/tmp`, recreate as needed): `clip.mjs` (finds clipped text and narrow selects on every page), `wide.mjs` (tables wider than their card), `dash.mjs` (dashboard rings with injected data), `settings.mjs` (wallpaper upload).
- Test at the user's real window width **1245 px**, plus 980 px and 420 px (phone).
- Known sim gaps: no memory stats (rings need injected data), no CA feed (Apps content empty), `.unapi` Vue components not rendered, **no nginx 1 MB body limit** (real servers have one).

---

## 7. Lessons / gotchas (each cost a bug)

- `:xxx_help:` markdown blocks inside a settings `.page` broke the page ("unexpected endif"); use plain `>` blockquotes.
- Settings buttons stretch unless wrapped in `<span class="inline-block">`.
- Unraid gives buttons `margin: 10px 12px; min-width: 86px` and nav tiles a fixed 4rem height and 1.8 px letter-spacing; Glass resets these.
- `--dashstats-pie-after-bg-color` needs `:root:root` weight.
- `overflow-wrap: anywhere` inside auto-layout tables collapses columns to one letter; use `break-word` (only long tokens such as paths get `anywhere`).
- `:is()` takes the specificity of its strongest selector (an id makes the whole rule id-strength); shared "apply to many components" rules use `:where()`.
- SweetAlert: don't set `margin-left`; Unraid 7.4 already centres with `translate`.
- jQuery switchButton moves the knob by a fixed `left` offset; override `left` from `.checked`.
- Unraid PHP pages send `Cache-Control: no-store`: no bfcache, and link prefetch can't be reused. Speculation-rules prefetch/prerender only work over HTTPS (`PrefetchNotEligibleSchemeIsNotHttps`).
- nginx's 1 MB default body limit applies to plugin POSTs. Send uploads in chunks.
- Unraid's Array Operation is several tables across separate forms with `<p>` between them; only JS can group them.

---

## 8. Open items / next steps

**Waiting on the user**
- **Page speed:** the user asked to "5×" load speed. Server page generation dominates (Glass adds ~40–90 ms). Proposed: switch speculation rules from prefetch to **prerender on hover** (excluding logout, action links, `onclick*=confirm`, `target=_blank`), which makes hovered pages appear near-instantly. Prerequisite: the user turns on HTTPS (Settings → Management Access → Use SSL/TLS). Not implemented yet; awaiting the go-ahead.
- Offered a one-click **"Performance mode"** (less blur, Ambient background, no card blur). Not implemented.
- Earlier recommendation list (clickable ports, notification centre, etc.): the user never chose which to fold in.

**Planned phases (not started)**
- Phase 2: Dashboard rebuild (summary strip, CPU core grid, container sheet) + Settings search & favourites.
- Phase 3: Docker groups, detail sheet, bulk actions; VMs page with the same tools as Docker.
- Phase 4: Main as disk cards with health chips; Users as cards.
- Phase 5: Stats tab.

**Verify on the real server**
- Wallpaper upload after the chunking fix (the sim can't reproduce the 1 MB limit).
- Apps page with real CA content; `.unapi` (Vue) components; 45Drives Drive Map (its own error, not Glass).
- Unassigned Devices switches and headers after the switch fixes.

**Not used, and why**
- SF Pro font, macOS pointers, Apple kits (watchOS / tvOS / App Clips / Sign in with Apple / Live Activities): Apple's design-resource licence covers mockups only, so nothing from them is shipped. Their colour values already match Glass's tokens (e.g. dark: blue #0091FF, green #30D158, orange #FF9230, red #FF4245).

---

## 9. Release history (short)

| Build | Main changes |
|---|---|
| Early builds | Skin → deep plugin: sidebar/top bar, palette, Docker buttons + filters, Apple icons, login page, Apps fixes, many fixes from Homeserver screenshots |
| 2026.11.26.1128 | Liquid Glass material, wallpapers + photo upload, fluid type, no-cut-off pass, Docker table fits its card, dashboard rings/graphs, settings cards, plugin icon |
| 2026.11.26.1205 | Chunked upload (nginx 1 MB limit) + auto-apply, dialogs centred, Array Operation as one card, switch labels aligned, Docker autostart layout, `pre` scrolls, SF Pro on Apple devices |
| 2026.11.26.1218 | Switch knobs slide fully on/off |
