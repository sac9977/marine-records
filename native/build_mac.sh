#!/bin/bash
# Build Marine Passport.app (+ .dmg) for macOS from the repo root.
# Zero dependencies beyond the Xcode command-line tools (swiftc, codesign, hdiutil) + python3.
#
# SHAREABLE (default) — no personal records bundled; recipients get a blank first-run app:
#   bash native/build_mac.sh
#   Output: dist/Marine Passport.app, dist/MarinePassport-<version>.dmg
#
# PERSONAL (opt-in) — bundles your gitignored seed.js with YOUR records. Never share:
#   bash native/build_mac.sh --with-seed
#   Output: dist/personal/Marine Passport.app, dist/personal/MarinePassport-<version>-PERSONAL-DO-NOT-SHARE.dmg
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# single source of truth for the version: version.json at the repo root
VER="$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$ROOT/version.json" | head -1)"
[ -n "$VER" ] || { echo "could not read version from version.json" >&2; exit 1; }

WITH_SEED=0
for arg in "$@"; do
  case "$arg" in
    --with-seed) WITH_SEED=1 ;;
    --clean)     WITH_SEED=0 ;;
    *) echo "unknown option: $arg (expected --clean or --with-seed)" >&2; exit 2 ;;
  esac
done

OUT="$ROOT/native/build"
APP="$OUT/Marine Passport.app"
if [ "$WITH_SEED" = "1" ]; then
  DIST="$ROOT/dist/personal"
  DMG="$DIST/MarinePassport-$VER-PERSONAL-DO-NOT-SHARE.dmg"
else
  DIST="$ROOT/dist"
  DMG="$DIST/MarinePassport-$VER.dmg"
fi

echo "==> cleaning"
rm -rf "$OUT"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources/web" "$DIST"

echo "==> compiling swift"
swiftc -O -o "$APP/Contents/MacOS/MarinePassport" "$ROOT/native/main.swift" \
  -framework Cocoa -framework WebKit

echo "==> bundling web assets"
for f in index.html app.js design3d.js earth.js ping.gif version.json; do
  cp "$ROOT/$f" "$APP/Contents/Resources/web/$f"
done
if [ "$WITH_SEED" = "1" ]; then
  # seed.js holds the user's data: it is gitignored and stays local-only;
  # bundled ONLY into explicit --with-seed builds.
  [ -f "$ROOT/seed.js" ] || { echo "seed.js not found — cannot build --with-seed" >&2; exit 1; }
  cp "$ROOT/seed.js" "$APP/Contents/Resources/web/seed.js"
  echo "WARNING: bundling seed.js — PERSONAL BUILD, do not share"
else
  # remove the <script src="seed.js"> tag so the clean bundle never requests it
  python3 - "$APP/Contents/Resources/web/index.html" <<'PY'
import sys
p = sys.argv[1]
s = open(p, encoding="utf-8").read()
tag = '<script src="seed.js"></script>'
assert tag in s, "expected seed.js script tag in index.html"
s = s.replace(tag + "\n", "").replace(tag, "")
assert "seed.js" not in s, "seed.js still referenced"
open(p, "w", encoding="utf-8").write(s)
PY
fi
cp "$ROOT/assets/AppIcon.icns" "$APP/Contents/Resources/AppIcon.icns"
cp "$ROOT/native/Info.plist" "$APP/Contents/Info.plist"
printf 'APPL????' > "$APP/Contents/PkgInfo"

echo "==> codesigning (ad-hoc)"
codesign --force --sign - "$APP"

echo "==> copying to dist/"
rm -rf "$DIST/Marine Passport.app"
cp -R "$APP" "$DIST/Marine Passport.app"

echo "==> building dmg"
STAGE="$OUT/dmg"
rm -rf "$STAGE"
mkdir -p "$STAGE"
cp -R "$DIST/Marine Passport.app" "$STAGE/"
ln -s /Applications "$STAGE/Applications"
rm -f "$DMG"
hdiutil create -volname "Marine Passport" -srcfolder "$STAGE" -ov -format UDZO \
  "$DMG" >/dev/null

echo "==> done"
ls -la "$DIST"
if [ "$WITH_SEED" = "1" ]; then echo "!! PERSONAL BUILD CONTAINS YOUR DATA — do not distribute"; else echo "clean build: contains no personal records (shareable)"; fi
