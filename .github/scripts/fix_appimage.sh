#!/bin/sh
# Usage: ./fix_appimage.sh path/to/unidesk.AppImage [output.AppImage]
# Without an output path, the input AppImage is replaced in place.
set -e

SRC="$(realpath "${1:?usage: $0 path/to/app.AppImage [output.AppImage]}")"
DST="$(realpath -m "${2:-$SRC}")"

command -v appimagetool >/dev/null || { echo "appimagetool not found on PATH" >&2; exit 1; }

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

chmod +x "$SRC"
(cd "$WORK" && "$SRC" --appimage-extract >/dev/null)

find "$WORK/squashfs-root" -name QtWebEngineProcess -exec chmod +x {} +

# mktemp dirs are 0700; appimagetool refuses to pack unless others can read/execute
chmod -R a+rX "$WORK/squashfs-root"
chmod a+rx "$WORK/squashfs-root/AppRun"

ARCH="${ARCH:-x86_64}" appimagetool --no-appstream "$WORK/squashfs-root" "$WORK/out.AppImage"

mv "$WORK/out.AppImage" "$DST"
chmod +x "$DST"
echo "Done: $DST"
