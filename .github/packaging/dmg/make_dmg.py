import argparse
import importlib.util
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SETTINGS = Path(__file__).resolve().with_name("dmg_settings.py")
ASSETS = ROOT / ".github" / "assets"
BACKGROUND = ASSETS / "dmg-background.png"


def fail(msg):
    sys.exit(f"error: {msg}")


def main():
    parser = argparse.ArgumentParser(description="Build a DMG from a macOS .app bundle")
    parser.add_argument("app", type=Path, help="path to the .app bundle")
    parser.add_argument("name", nargs="?", help="volume and DMG name (default: app name)")
    args = parser.parse_args()

    if sys.platform != "darwin":
        fail("DMG packaging is only supported on macOS")
    if importlib.util.find_spec("dmgbuild") is None:
        fail("dmgbuild is not installed; run `uv sync` on macOS")

    app = args.app.resolve()
    if not app.is_dir():
        fail(f"app bundle not found: {app}")
    for asset in (BACKGROUND, ASSETS / "icon.icns"):
        if not asset.is_file():
            fail(f"missing asset: {asset}")

    name = args.name or app.stem
    output = app.parent / f"{name}.dmg"
    output.unlink(missing_ok=True)

    cmd = [
        sys.executable, "-m", "dmgbuild",
        "-s", str(SETTINGS),
        "-D", f"app={app}",
        "-D", f"background={BACKGROUND}",
        name, str(output),
    ]
    try:
        subprocess.run(cmd, check=True)
    except subprocess.CalledProcessError as exc:
        fail(f"dmgbuild failed with exit code {exc.returncode}")
    print(f"created {output}")


if __name__ == "__main__":
    main()
