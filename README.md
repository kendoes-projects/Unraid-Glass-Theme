# Glass Theme for Unraid

Glass Theme adds a collapsible sidebar or top bar, a searchable command palette, Docker shortcuts, and light and dark glass surfaces to the Unraid webGUI. It targets Unraid 7.2 or newer with the Black or White Dynamix theme.

The installable file is `Glass-Theme.plg`. Open **Settings → User Utilities → Glass Theme** to change the layout or appearance. If the theme interferes with navigation, add `?glass=off` to a webGUI URL. Use `?glass=on` to enable it again in that browser.

## Build and check

Run these commands from the repository root with Python 3.8 or newer. The build uses the Python standard library.

```sh
python3 build.py
python3 build.py --check
python3 -m unittest discover -s tests -v
```

The build regenerates the CSS and JavaScript bundles and embeds them in the plugin. The check compares all three outputs with the current source without writing files. Run it before committing to catch stale or missing generated files.

For interactive checks, run `python3 -m http.server --bind 127.0.0.1` from the repository root and open [the browser checks](http://127.0.0.1:8000/tests/browser.html). The fixture uses simulated Unraid callbacks, local test storage, and 1245, 980, and 420 px viewports. It issues no Docker commands. Check the real webGUI separately before a release.

## Where to edit

| Change | Source |
| --- | --- |
| Navigation, command palette, theme switch, shared helpers | `src/scripts/layout.js`, `palette.js`, `glass.js`, `ui.js` |
| Docker actions or Dashboard graphics | `src/scripts/docker.js`, `dashboard.js` |
| Appearance and layout | `src/styles/glass.css`, `layout.css`, `material.css` |
| Settings and loading | `src/default.cfg`, `src/GlassThemeSettings.page`, `src/GlassTheme.page` |
| Bundle membership and load order | `BUNDLES` in `tools/bundle.py` |
| Standalone installed files and default version | `ASSETS` and `VERSION` in `build.py` |
| Release notes and install or removal scripts | `tools/plugin.plg.in` |

Keep the generated bundles and plugin in sync with the source. A new standalone file must appear in `ASSETS` to ship. The build skips local files such as test wallpapers.

For a release, update the version and release notes together. A one-off `python3 build.py YYYY.MM.DD.HHMM` with a numeric stamp sets the plugin version for that build only. It leaves the release history unchanged.

See [HANDOFF.md](HANDOFF.md) for webGUI integration details, theme settings, and compatibility notes.
