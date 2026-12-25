"""Run from the repository root with python3 -m unittest discover -s tests."""
import shutil
import subprocess
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

import build
from tools.bundle import BUNDLES, SRC


class PluginTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        for name in ("tools", "src"):
            shutil.copytree(build.ROOT / name, self.root / name)
        for name in ("build.py", *build.LEGAL):
            shutil.copy(build.ROOT / name, self.root)
        self.plugin = self.root / "Glass-Theme.plg"

    def run_build(self, *args, success=True):
        result = subprocess.run(
            [sys.executable, "build.py", *args], cwd=self.root, capture_output=True, text=True
        )
        self.assertEqual(result.returncode == 0, success, result.stderr)
        return result

    def test_clean_build_and_check(self):
        for name in BUNDLES:
            (self.root / "src" / name).unlink()
        self.run_build("--check", success=False)
        self.assertFalse(self.plugin.exists())
        self.run_build(build.built_version())
        self.run_build("--check")
        self.assertEqual(self.plugin.read_bytes(), (build.ROOT / self.plugin.name).read_bytes())

    def test_source_change_is_detected_then_bundled_and_embedded(self):
        self.run_build()
        original = self.plugin.read_bytes()
        for name in ("scripts/glass.js", "styles/glass.css"):
            with (self.root / "src" / name).open("a", encoding="utf-8") as source:
                source.write("/* test change */\n")
        result = self.run_build("--check", success=False)
        self.assertEqual(self.plugin.read_bytes(), original)
        for name in BUNDLES:
            self.assertIn(Path(name).name, result.stderr)
            self.assertEqual((self.root / "src" / name).read_bytes(), (SRC / name).read_bytes())
        self.run_build()
        for name in BUNDLES:
            data = (self.root / "src" / name).read_bytes()
            self.assertIn(b"/* test change */", data)
            self.assertIn(data, self.plugin.read_bytes())

    def test_every_build_gets_a_new_version(self):
        self.run_build()
        version = ET.parse(self.plugin).getroot().get("version")
        self.assertRegex(version, r"^\d{4}\.\d\d\.\d\d\.\d{4}$")
        self.assertGreaterEqual(version, build.built_version())

    def test_local_files_are_excluded(self):
        self.run_build("1.0")
        original = self.plugin.read_bytes()
        for name in ("wallpaper.jpg", "default.cfg.bak", "scripts/temp.js"):
            (self.root / "src" / name).write_bytes(b"private test data")
        self.run_build("1.0")
        self.assertEqual(self.plugin.read_bytes(), original)

    def test_license_and_notices_ship_with_the_plugin(self):
        install = ET.parse(build.ROOT / self.plugin.name).findtext("FILE/INLINE")
        for name in build.LEGAL:
            self.assertIn((build.ROOT / name).read_text(encoding="utf-8"), install)
        self.assertIn("Copyright (c) 2026 Chris", install)

    def test_community_applications_listing_matches_the_plugin(self):
        plugin = ET.parse(build.ROOT / self.plugin.name).getroot()
        listing = ET.parse(build.ROOT / "plugins/glass-theme.xml").getroot()
        for tag, attribute in (("PluginURL", "pluginURL"), ("Support", "support"), ("MinVer", "min")):
            self.assertEqual(listing.findtext(tag), plugin.get(attribute))
        self.assertTrue(ET.parse(build.ROOT / "ca_profile.xml").findtext("Profile").strip())
        prefix = plugin.get("pluginURL").rsplit("/", 1)[0] + "/"
        for link in [listing.findtext("Icon"), listing.findtext("ReadMe"), *(s.text for s in listing.findall("Screenshot"))]:
            self.assertTrue((build.ROOT / link.removeprefix(prefix)).is_file(), link)

    def test_version_preserves_release_history(self):
        self.run_build("2026.12.01.1234")
        plugin = ET.parse(self.plugin).getroot()
        self.assertEqual(plugin.get("version"), "2026.12.01.1234")
        self.assertIn("Glass-Theme 2026.12.01.1234 is installed", plugin.findtext("FILE/INLINE"))
        self.assertEqual(plugin.findtext("CHANGES"), ET.parse(build.ROOT / self.plugin.name).findtext("CHANGES"))
        self.run_build("bad version", success=False)

    def test_unsafe_delimiters_or_missing_asset_leave_outputs_intact(self):
        self.run_build()
        original = self.plugin.read_bytes()
        path = self.root / "src/default.cfg"
        for marker in ("]]>", build.DELIMITER):
            path.write_text(marker, encoding="utf-8")
            self.run_build(success=False)
        path.unlink()
        self.run_build(success=False)
        self.assertEqual(self.plugin.read_bytes(), original)

    @unittest.skipUnless(shutil.which("bash"), "shell syntax check needs bash")
    def test_shell_syntax(self):
        self.run_build()
        scripts = ET.parse(self.plugin).findall("FILE/INLINE")
        self.assertEqual(len(scripts), 2)
        for script in scripts:
            subprocess.run(["bash", "-n"], input=script.text, text=True, check=True)


if __name__ == "__main__":
    unittest.main()
