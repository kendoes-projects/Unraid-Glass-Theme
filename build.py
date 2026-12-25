#!/usr/bin/env python3
"""Build or check the generated bundles and self-contained Unraid plugin."""
import argparse
import base64
import re
import sys
import time
from pathlib import Path

from tools.bundle import SRC, bundles

ROOT = SRC.parent
PLUGIN = ROOT / "Glass-Theme.plg"
EMHTTP = "/usr/local/emhttp/plugins/Glass-Theme"
DELIMITER = "GLASS_THEME_EOF"
BINARY = {".woff2", ".png"}

# Only ship these files and the generated bundles. A local wallpaper, editor
# backup or test fixture under src/ must never be embedded in the installer.
ASSETS = (
    "GlassTheme.page",
    "GlassThemeSettings.page",
    "default.cfg",
    "fonts/inter-LICENSE.txt",
    "fonts/inter-latin-ext-wght-normal.woff2",
    "fonts/inter-latin-wght-normal.woff2",
    "fonts/lucide-LICENSE.txt",
    "images/Glass-Theme.png",
    "include/login-head.php",
    "include/wallpaper.php",
    "scripts/dashboard.js",
    "scripts/docker.js",
    "styles/apps.css",
    "styles/icons.css",
    "styles/login.css",
)


# The license and the notices for adapted code must travel with every copy.
LEGAL = ("LICENSE", "THIRD-PARTY-NOTICES.txt")


def heredoc(target, data):
    """Write binary assets as base64 and literal text as a quoted shell heredoc."""
    if Path(target).suffix in BINARY:
        command = "base64 -d"
        body = base64.encodebytes(data).decode("ascii")
    else:
        command = "cat"
        body = data.decode("utf-8").replace("\r\n", "\n")
        if "]]>" in body or DELIMITER in body:
            raise ValueError(f"{target} contains a plugin or heredoc terminator")
        if not body.endswith("\n"):
            body += "\n"
    return f"{command} > {EMHTTP}/{target} <<'{DELIMITER}'\n{body}{DELIMITER}"


def render_plugin(version, generated):
    template = (ROOT / "tools/plugin.plg.in").read_text(encoding="utf-8")
    if template.count("@FILES@") != 1 or template.count("@VERSION@") != 2:
        raise ValueError("expected one file marker and two version markers in plugin.plg.in")
    files = {name: (SRC / name).read_bytes() for name in ASSETS}
    files.update({name: (ROOT / name).read_bytes() for name in LEGAL})
    files.update(generated)
    payload = "\n".join(heredoc(name, files[name]) for name in sorted(files))
    return template.replace("@VERSION@", version).replace("@FILES@", payload).encode("utf-8")


def built_version():
    """The version in the existing plugin file, so that --check compares content and not the clock."""
    found = re.search(r'version="([0-9.]+)"', PLUGIN.read_text(encoding="utf-8")) if PLUGIN.is_file() else None
    return found.group(1) if found else "0"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version", nargs="?", help="plugin version (default: the current time, YYYY.MM.DD.HHMM)")
    parser.add_argument("--check", action="store_true", help="report missing or stale outputs without writing")
    args = parser.parse_args()
    # Unraid only installs an update with a higher version, so every build gets a new one.
    args.version = args.version or (built_version() if args.check else time.strftime("%Y.%m.%d.%H%M"))
    # The version appears in both XML and a shell command.
    if not re.fullmatch(r"[0-9]+(?:\.[0-9]+)*", args.version):
        parser.error("version must contain only numbers separated by dots")

    try:
        generated = bundles()
        outputs = {SRC / name: data for name, data in generated.items()}
        outputs[PLUGIN] = render_plugin(args.version, generated)
        stale = False
        for path, data in outputs.items():
            name = path.relative_to(ROOT)
            if args.check:
                if not path.is_file() or path.read_bytes() != data:
                    print(f"missing or stale: {name}", file=sys.stderr)
                    stale = True
            else:
                path.write_bytes(data)
                print(f"wrote {name} ({len(data)} bytes)")
        if args.check and not stale:
            print(f"Bundles and plugin match source (version {args.version}).")
        return int(stale)
    except (OSError, ValueError) as error:
        parser.exit(1, f"Build failed: {error}\n")


if __name__ == "__main__":
    sys.exit(main())
