#!/usr/bin/env python3
"""Builds Glass-Theme.plg, a self-contained Unraid plugin file, from src/.

Run: python3 build.py [version]   (version defaults to the current time, YYYY.MM.DD.HHMM)
It rebuilds the bundles (tools/bundle.py) first.
"""
import base64
import pathlib
import subprocess
import sys
import time

OLD_VERSION = "2026.11.26.1218"  # the version the HEAD and TAIL text was written with
VERSION = sys.argv[1] if len(sys.argv) > 1 else time.strftime("%Y.%m.%d.%H%M")
ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "src"
EMHTTP = "/usr/local/emhttp/plugins/Glass-Theme"
DELIMITER = "GLASS_THEME_EOF"
BINARY = {".woff2", ".png"}

# Everything before the installed files: the header, the release notes and the start of the install script.
# The version is written in here as the placeholder 2026.11.26.1218 and replaced by VERSION.
HEAD = r'''<?xml version='1.0' standalone='yes'?>
<!DOCTYPE PLUGIN>

<PLUGIN name="Glass-Theme"
        author="kendoes-projects"
        version="2026.11.26.1218"
        pluginURL="https://raw.githubusercontent.com/kendoes-projects/Unraid-Glass-Theme/main/Glass-Theme.plg"
        launch="Settings/GlassThemeSettings"
        icon="paint-brush"
        min="7.2.0">

<CHANGES>
###2026.12.24 (4)
- Clearer names in Settings > Glass Theme: the layout is called "Sidebar" and the icon set "Line icons". Your saved choices keep working.
- The bundled Inter font is used on every device.

###2026.12.24 (3)
- Photo upload can no longer hang on "Preparing…": pictures are read a more dependable way, every step has a 30-second limit, and the message says which step it is on and what went wrong.

###2026.12.24 (2)
Custom wallpapers and speed:
- Background settings can be saved: choosing a wallpaper, entering an image URL, moving the blur or dim slider, or removing a photo now enables the Apply button (it stayed gray).
- A newly uploaded photo is shown sharp instead of heavily blurred. "Photo blur" can still soften it. If your photo is still blurred from before, set Photo blur to 0.
- HEIC photos in a browser that cannot open them: the message now says what to do.
- Pages appear sooner: no full-page blur behind the built-in wallpapers or sharp photos, about half the styling work on the Docker page, lighter icons.

###2026.12.24
Fixes and polish:
- Docker: the "Yes, update it!" button in the update dialog shows again (it only appeared on hover). Dialog buttons sit side by side, Cancel on the left.
- Docker: each container's buttons fit on one line; Update is a round orange button. Volume paths wrap after a "/" instead of in the middle of a name.
- Dashboard: containers and VMs fill their tiles in a grid (only one per row fitted next to the sidebar). "All Apps" / "All VMs" are shown beside their switches again. Column headings such as Security and Utilization no longer break mid-word. The System tile keeps its memory sizes on one line and shows the rings two by two when it is narrow.
- Main: device names such as Boot(Flash) are no longer cut off; the Writes and Errors headings fit at tablet widths.
- Settings pages: a divider between every setting. All wallpapers fit on one row. The blue-violet wallpaper is now called Twilight: if it was your background, pick it again.
- Updates: the plugin now tells Unraid where new versions are published, so the Plugins page can show and install updates.
- The layout is only recalculated when the window width changes, not every time a list loads.

###2026.11.26.1218
Fixes from Homeserver screenshots:
- Photo upload works on real servers: the picture is sent in small pieces (Unraid's web server refuses anything over 1 MB in one request), and the setting is applied automatically when the upload finishes. Errors are now shown in plain words.
- Pop-ups (e.g. Apps "Updating Content") centred again on Unraid 7.4.
- Array Operation is one balanced card with dividers; all action buttons the same width in one column.
- Switch labels (Unassigned Devices, Docker "Basic View") line up with their switches, in Title Case.
- Switches: the knob now slides all the way to the right when on (it stopped in the middle before); Docker autostart has "wait [ 0 ]" neatly underneath.
- Command output (btrfs balance status, SMART, logs) scrolls inside its box instead of running past it.

###Earlier
Glass material, wallpapers, and nothing cut off:
- Glass material: every bar, card, menu and dialog now has a specular sheen and a bright rim along its edge; selected tabs and chips look like small glass lenses.
- Backgrounds: Ambient, five built-in wallpapers (Twilight, Sunrise, Ocean, Bloom, Graphite) or your own photo. Upload it in Settings > Glass Theme; it is resized in the browser and kept on the flash drive. Blur and dim sliders with live preview. Cards are frosted over wallpapers, and titles get a soft halo so they read on any picture.
- Settings pages: each form is a grouped list on a glass card.
- Text scales smoothly with the window size.
- Nothing cut off: dashboard drop-downs size to their text, tile headers wrap, dashboard columns wrap instead of "…", Main device names wrap. Every table fits its card at desktop sizes (Unraid's fixed 1000 px table width removed; phones still scroll wide tables).
- Docker table fits its card: as the window narrows, LAN IP:Port, then Version (shown by the Update button and chip instead), then Container IP step aside. Smaller action buttons.
- Dashboard: thin rings with a clear centre, new colours (red / orange at your warning levels), smooth CPU and network graphs with a soft fill.
- New plugin icon.

###Earlier
Fixes from Homeserver screenshots, and Docker tools:
- Docker: filter box and All / Running / Stopped / Updates chips with counts (remembered); orange Update button on containers with an update; containers in the Ctrl+K palette (open WebUI, logs, restart, start/stop, update, edit) on the Docker tab and Dashboard.
- Pop-ups wide enough for their content (System Information no longer cut off; Community Applications' progress pop-up fits).
- Dashboard plugin tiles (GPU Statistics etc.) no longer squeezed; tile titles stay beside their icon.
- Unraid API settings (Management Access): gradient and outlined buttons, cards and fields match the theme.
- Plugin pages (e.g. Docker Networks): buttons coloured by their label: Create / Add / Apply blue, Delete / Remove red, others neutral.
- Shares and other tables: no stray scrollbar when a table only overflows by a few pixels.
- Apps: Community Applications' search kept in the main column (no longer over the category menu).

Faster page switches:
- Pages load in the background when you hover a tab or a Settings / Tools tile (Chrome / Edge); clicking then skips Unraid's server time.
- Styles and scripts bundled into one file each; content cards no longer blurred (floating bars, menus and dialogs still are); background moved to its own layer so scrolling never repaints it.
- No content jump when the sidebar appears; short cross-fade between pages.

Phase 1 of the deep rebuild:
- New layouts: sidebar (server card, search, tabs with icons, array meter, shortcuts; collapsible) or a one-row top bar. Settings > Glass Theme > Layout.
- Fully responsive: sidebar becomes an icon rail below 1100px and a top bar below 760px; top-bar tabs that do not fit move into "More".
- Command palette: Ctrl+K (or /) searches every page, Settings and Tools page (plugins included), the current page's tabs and quick actions.
- Docker: WebUI, Start/Stop, Restart, Edit, Logs and a full menu button on every container.
- Apps (Community Applications) restyled: glass cards, pill buttons, grouped category menu, pill search.
- Fixes: Unraid logo invisible in the 7.4 header; tables and plugin pages (USB Manager, Unassigned Devices) cut off at the right edge, they now scroll inside their card; iframes kept inside the page; button spacing.

- "Glass" look for the Black (dark) and White (light) Dynamix themes, Unraid 7.2+ (built against 7.4).
- Header, nav tabs and shortcut buttons as floating glass pills; in-page tabs as segmented controls; frosted status bar.
- Every table, dashboard tile, dialog, menu, tooltip and notice as a glass card; rounded buttons, fields, drop-downs and switches.
- Main: slim usage bars, Array Operation with blue / red / gray actions. Docker and VMs: clean autostart switches.
- Glass login page (light and dark).
- Line icons (Lucide) in the nav, Settings, Tools, tiles and section titles; can be switched off.
- Settings: on/off, light / dark / follow Display Settings, accent colour, blur, reduce transparency, wallpaper, icons.
- Light / dark switch in the header. Bundled Inter font. Your own CSS in /boot/config/plugins/Glass-Theme/custom.css.
- Emergency switch: add ?glass=off to any address (?glass=on to undo).
</CHANGES>

<!-- Install. Generated by build.py from src/; edit the sources, not this file. -->
<FILE Run="/bin/bash">
<INLINE>
<![CDATA[
rm -rf /usr/local/emhttp/plugins/Glass-Theme
mkdir -p /usr/local/emhttp/plugins/Glass-Theme /usr/local/emhttp/plugins/Glass-Theme/fonts /usr/local/emhttp/plugins/Glass-Theme/images /usr/local/emhttp/plugins/Glass-Theme/include /usr/local/emhttp/plugins/Glass-Theme/scripts /usr/local/emhttp/plugins/Glass-Theme/styles /boot/config/plugins/Glass-Theme'''

# Everything after the installed files: the end of the install script, the remove script and the footer.
TAIL = r'''# Settings: kept across updates; new keys come from default.cfg.
[ -f /boot/config/plugins/Glass-Theme/Glass-Theme.cfg ] || cp /usr/local/emhttp/plugins/Glass-Theme/default.cfg /boot/config/plugins/Glass-Theme/Glass-Theme.cfg
# Uploaded wallpaper: kept on the flash drive, served from the plugin folder.
if [ -f /boot/config/plugins/Glass-Theme/wallpaper.jpg ]; then cp /boot/config/plugins/Glass-Theme/wallpaper.jpg /usr/local/emhttp/plugins/Glass-Theme/wallpaper.jpg; fi
# Login page: one include line before </head> (removed again on uninstall).
for page in /usr/local/emhttp/plugins/dynamix/include/.login.php /usr/local/emhttp/plugins/dynamix/include/.set-password.php; do
  [ -f "$page" ] || continue
  grep -q '/usr/local/emhttp/plugins/Glass-Theme/include/login-head.php' "$page" && continue
  sed -i '0,/<\/head>/s#</head>#<?php @include "/usr/local/emhttp/plugins/Glass-Theme/include/login-head.php"; ?></head>#' "$page"
done
echo ""
echo "Glass-Theme 2026.11.26.1218 is installed. Hard-refresh the browser (Ctrl+Shift+R)."
echo "Settings: Settings > User Utilities > Glass Theme   |   Emergency off: add ?glass=off to any address"
echo ""
]]>
</INLINE>
</FILE>

<!-- Remove: plugin files, the login hook and settings (including custom.css). -->
<FILE Run="/bin/bash" Method="remove">
<INLINE>
<![CDATA[
for page in /usr/local/emhttp/plugins/dynamix/include/.login.php /usr/local/emhttp/plugins/dynamix/include/.set-password.php; do
  [ -f "$page" ] && sed -i 's#<?php @include "/usr/local/emhttp/plugins/Glass-Theme/include/login-head.php"; ?>##' "$page"
done
rm -rf /usr/local/emhttp/plugins/Glass-Theme
rm -rf /boot/config/plugins/Glass-Theme
echo ""
echo "Glass-Theme has been removed. Hard-refresh the browser."
echo ""
]]>
</INLINE>
</FILE>

</PLUGIN>'''


# Source parts of the two bundles: they are installed inside glass.bundle.js / .css instead.
BUNDLE_PARTS = {
    "scripts/glass.js", "scripts/layout.js", "scripts/palette.js",
    "styles/glass.css", "styles/layout.css", "styles/material.css", "styles/ui-icons.css",
}


def installed_files():
    """Each file in src/ that the plugin installs, with its installed path, in sorted order."""
    for path in sorted(p for p in SRC.rglob("*") if p.is_file()):
        rel = path.relative_to(SRC).as_posix()
        if rel not in BUNDLE_PARTS:
            yield rel, path


def heredoc(target, path):
    if path.suffix in BINARY:
        encoded = base64.encodebytes(path.read_bytes()).decode("ascii")
        return f"base64 -d > {EMHTTP}/{target} <<'{DELIMITER}'\n{encoded}{DELIMITER}"
    text = path.read_text(encoding="utf-8")
    if "]]>" in text or DELIMITER in text:
        sys.exit(f"{path}: contains ']]>' or the delimiter, which would break the .plg")
    if not text.endswith("\n"):
        text += "\n"
    return f"cat > {EMHTTP}/{target} <<'{DELIMITER}'\n{text}{DELIMITER}"


def main():
    subprocess.run([sys.executable, str(ROOT / "tools" / "bundle.py")], check=True)
    files =[heredoc(target, path) for target, path in installed_files()]
    plg = "\n".join([HEAD] + files + [TAIL]) + "\n"
    # Only the plugin's version attribute and the install message take the new version; the
    # release notes keep their own headings.
    plg = plg.replace(f'version="{OLD_VERSION}"', f'version="{VERSION}"')
    plg = plg.replace(f"Glass-Theme {OLD_VERSION} is installed", f"Glass-Theme {VERSION} is installed")
    out = ROOT / "Glass-Theme.plg"
    out.write_text(plg, encoding="utf-8")
    print(f"wrote {out} ({len(plg)} bytes, {len(files)} files, version {VERSION})")


if __name__ == "__main__":
    main()
