#!/bin/bash
# Build Marine Passport.app (+ .dmg) for macOS from the repo root.
# Zero dependencies beyond the Xcode command-line tools (swiftc, iconutil, codesign, hdiutil).
# Run:  bash native/build_mac.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# single source of truth for the version: version.json at the repo root
VER="$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$ROOT/version.json" | head -1)"
[ -n "$VER" ] || { echo "could not read version from version.json" >&2; exit 1; }
OUT="$ROOT/native/build"
APP="$OUT/Marine Passport.app"
DIST="$ROOT/dist"

echo "==> cleaning"
rm -rf "$OUT"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources/web" "$DIST"

echo "==> compiling swift"
swiftc -O -o "$APP/Contents/MacOS/MarinePassport" "$ROOT/native/main.swift" \
  -framework Cocoa -framework WebKit

echo "==> bundling web assets"
# seed.js holds the user's data: it is gitignored and stays local-only,
# but it MUST ship inside the .app so first launch shows the real record.
for f in index.html app.js design3d.js earth.js seed.js ping.gif version.json; do
  cp "$ROOT/$f" "$APP/Contents/Resources/web/$f"
done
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
rm -f "$DIST/MarinePassport-$VER.dmg"
hdiutil create -volname "Marine Passport" -srcfolder "$STAGE" -ov -format UDZO \
  "$DIST/MarinePassport-$VER.dmg" >/dev/null

echo "==> done"
ls -la "$DIST"