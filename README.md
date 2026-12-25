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

## Build

`Glass-Theme.plg` is generated from `src/`; edit the files there, not the `.plg`.

```bash
python3 build.py            # bundles the CSS and JS, then writes Glass-Theme.plg
python3 build.py 2026.12.24 # the same with a chosen version (default: the current date and time)
```

Release notes go at the top of `CHANGES` in `build.py`. Fonts: Inter (SIL Open Font License) and Lucide icons (ISC), with their licences in `src/fonts/`.
