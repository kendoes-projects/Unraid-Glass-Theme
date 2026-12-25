<img src="src/images/Glass-Theme.png" alt="Glass Theme logo" width="112">

# Glass Theme for Unraid

A translucent "glass" theme plugin for the Unraid webGUI, in light and dark. It restyles the pages and adds a sidebar, a command palette, Docker shortcuts, Dashboard graphics and wallpapers.

![Dashboard, dark](docs/screenshots/dashboard.webp)

## Install

In Unraid, go to **Plugins → Install Plugin**, paste this address and click **Install**:

```
https://raw.githubusercontent.com/kendoes-projects/Unraid-Glass-Theme/main/Glass-Theme.plg
```

Then hard-refresh the browser (Ctrl+Shift+R). Needs Unraid 7.2 or newer. Glass styles the Black and White themes from **Settings → Display Settings**; Azure and Gray are left as they are. Settings are under **Settings → User Utilities → Glass Theme**.

If a page ever looks wrong, add `?glass=off` to any address to switch Glass off in that browser. `?glass=on` turns it back on.

## What it does

- **Layout:** a sidebar that collapses to icons, or a one-row top bar with a "More" menu.
- **Command palette:** Ctrl+K (or Cmd+K) or `/` searches every page, every Settings and Tools page (plugins too), tabs, containers and quick actions.
- **Docker:** WebUI, Update, Start/Stop, Restart, Edit and Logs buttons on every container, plus a filter box and All / Running / Stopped / Updates chips.
- **Dashboard:** ring gauges, smooth CPU and network graphs, container and VM tiles.
- **Look:** light, dark or follow Display Settings; accent colour; blur strength; "Reduce transparency"; six built-in wallpapers or your own photo; line icons.
- **Your own CSS:** `/boot/config/plugins/Glass-Theme/custom.css` loads last and survives updates.

## Screenshots

These come from a test server with demo data.

| | |
|---|---|
| ![Docker containers](docs/screenshots/docker.webp) | ![Main](docs/screenshots/main.webp) |
| ![Command palette](docs/screenshots/palette.webp) | ![Update dialog](docs/screenshots/update-dialog.webp) |
| ![Glass Theme settings](docs/screenshots/settings.webp) | ![Dashboard, light](docs/screenshots/dashboard-light.webp) |
| ![Docker containers, light](docs/screenshots/docker-light.webp) | |

## Build and check

Run these commands from the repository root with Python 3.8 or newer. The build uses the Python standard library.

```sh
python3 build.py
python3 build.py --check
python3 -m unittest discover -s tests -v
```

`Glass-Theme.plg` and the two bundles are generated; edit the files in the table below instead. The build regenerates the CSS and JavaScript bundles, embeds them in the plugin and gives it a new version (the current date and time). The check compares all three outputs with the current source without writing files. Run it before committing to catch stale or missing generated files.

For interactive checks, run `python3 -m http.server --bind 127.0.0.1` from the repository root and open [the browser checks](http://127.0.0.1:8000/tests/browser.html). The fixture uses simulated Unraid callbacks, local test storage, and 1245, 980, and 420 px viewports. It issues no Docker commands. Check the real webGUI separately before a release.

## Where to edit

| Change | Source |
| --- | --- |
| Navigation, command palette, theme switch, shared helpers | `src/scripts/layout.js`, `palette.js`, `glass.js`, `ui.js` |
| Docker actions or Dashboard graphics | `src/scripts/docker.js`, `dashboard.js` |
| Appearance and layout | `src/styles/glass.css`, `layout.css`, `material.css` |
| Settings and loading | `src/default.cfg`, `src/GlassThemeSettings.page`, `src/GlassTheme.page` |
| Bundle membership and load order | `BUNDLES` in `tools/bundle.py` |
| Standalone installed files | `ASSETS` in `build.py` |
| Release notes and install or removal scripts | `tools/plugin.plg.in` |
| Community Applications listing and profile | `plugins/glass-theme.xml`, `ca_profile.xml` |

Keep the generated bundles and plugin in sync with the source. A new standalone file must appear in `ASSETS` to ship. The build skips local files such as test wallpapers.

For a release, add notes at the top of `CHANGES` in `tools/plugin.plg.in`, then build. `python3 build.py YYYY.MM.DD.HHMM` sets a version of your own.

## License

Copyright (c) 2026 kendoes-projects. Licensed under the [GNU General Public License](LICENSE), version 2 or (at your option) any later version (`GPL-2.0-or-later`): you may use, change and share it, and if you share a changed version, you must share its source under the same license.

Adapted code, the Inter font and the Lucide icons keep their own licenses: see [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).

Unraid is a trademark of Lime Technology, Inc. This project is not affiliated with or endorsed by Lime Technology.
