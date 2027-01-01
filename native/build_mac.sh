#!/bin/bash
# Build Marine Passport.app (+ .dmg) for macOS from the repo root.
# Zero dependencies beyond the Xcode command-line tools (swiftc, codesign, hdiutil, notarytool) + python3.
#
# SHAREABLE (default) — no personal records bundled; recipients get a blank first-run app:
#   bash native/build_mac.sh
#   Output: dist/Marine Passport.app, dist/MarinePassport-<version>.dmg
#
# PERSONAL (opt-in) — bundles your gitignored seed.js with YOUR records. Never share:
#   bash native/build_mac.sh --with-seed
#   Output: dist/personal/Marine Passport.app, dist/personal/MarinePassport-<version>-PERSONAL-DO-NOT-SHARE.dmg
#
# SIGNING:
#   - By default uses "Developer ID Application: ..." from the keychain if present (with hardened
#     runtime + secure timestamp), and signs the .dmg as well. Override with CODESIGN_IDENTITY="...".
#   - Falls back to ad-hoc signing ("-") if no Developer ID identity is installed (others building
#     from the public repo), or force with CODESIGN_IDENTITY="-" / --ad-hoc.
#
# NOTARIZATION (optional, requires a stored notarytool keychain profile):
#   xcrun notarytool store-credentials marine-passport   # once, interactive
#   NOTARIZE=1 NOTARY_PROFILE=marine-passport bash native/build_mac.sh
#   (or: bash native/build_mac.sh --notarize marine-passport)
#   Notarizes and staples both the .app and the .dmg so Gatekeeper opens them offline too.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# single source of truth for the version: version.json at the repo root
VER="$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$ROOT/version.json" | head -1)"
[ -n "$VER" ] || { echo "could not read version from version.json" >&2; exit 1; }

WITH_SEED=0
NOTARIZE="${NOTARIZE:-0}"
NOTARY_PROFILE="${NOTARY_PROFILE:-}"
SIGN_IDENTITY="${CODESIGN_IDENTITY:-}"

while [ "$#" -gt 0 ]; do
  case "$1" in
    --with-seed) WITH_SEED=1 ;;
    --clean)     WITH_SEED=0 ;;
    --ad-hoc)    SIGN_IDENTITY="-" ;;
    --identity)  shift; [ "$#" -gt 0 ] || { echo "--identity needs a value" >&2; exit 2; }; SIGN_IDENTITY="$1" ;;
    --notarize)
      NOTARIZE=1
      if [ "$#" -gt 1 ] && [ "${2#--}" = "$2" ]; then shift; NOTARY_PROFILE="$1"; fi
      ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
  shift
done

# pick signing identity: explicit > Developer ID Application in keychain > ad-hoc
if [ -z "$SIGN_IDENTITY" ]; then
  SIGN_IDENTITY="$(security find-identity -v -p codesigning 2>/dev/null | sed -n 's/.*"\(Developer ID Application: [^"]*\)"/\1/p' | head -1 || true)"
  SIGN_IDENTITY="${SIGN_IDENTITY:--}"
fi

if [ "$NOTARIZE" = "1" ]; then
  if [ "$SIGN_IDENTITY" = "-" ]; then
    echo "cannot notarize an ad-hoc signed app — provide a Developer ID identity" >&2
    exit 1
  fi
  if [ -z "$NOTARY_PROFILE" ]; then
    # fall back to notarytool's default keychain item (notarytool handles it when --keychain-profile omitted)
    echo "==> notarization requested (using notarytool default credentials)"
  fi
fi

echo "==> signing identity: $SIGN_IDENTITY"

if [ "$WITH_SEED" = "1" ]; then
  DIST="$ROOT/dist/personal"
  DMG="$DIST/MarinePassport-$VER-PERSONAL-DO-NOT-SHARE.dmg"
else
  DIST="$ROOT/dist"
  DMG="$DIST/MarinePassport-$VER.dmg"
fi
APP_NAME="Marine Passport.app"
OUT="$ROOT/native/build"
APP="$OUT/$APP_NAME"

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

notary_submit() {
  if [ -n "$NOTARY_PROFILE" ]; then
    xcrun notarytool submit "$1" --keychain-profile "$NOTARY_PROFILE" --wait
  else
    xcrun notarytool submit "$1" --wait
  fi
}

echo "==> codesigning"
if [ "$SIGN_IDENTITY" = "-" ]; then
  codesign --force --sign - "$APP"
else
  # sign app bundle with Developer ID, hardened runtime and secure timestamp
  codesign --force --sign "$SIGN_IDENTITY" --options runtime --timestamp "$APP"
fi
codesign --verify --deep --strict --verbose=2 "$APP"

# notarize + staple the app BEFORE packing the dmg so the dmg carries the stapled app
if [ "$NOTARIZE" = "1" ]; then
  echo "==> notarizing app"
  ZIP="$OUT/notarize-app.zip"
  ditto -c -k --keepParent "$APP" "$ZIP"
  notary_submit "$ZIP"
  xcrun stapler staple "$APP"
  xcrun stapler validate "$APP"
fi

echo "==> copying to dist/"
rm -rf "$DIST/$APP_NAME"
cp -R "$APP" "$DIST/$APP_NAME"
DIST_APP="$DIST/$APP_NAME"

echo "==> building dmg"
STAGE="$OUT/dmg"
rm -rf "$STAGE"
mkdir -p "$STAGE"
cp -R "$DIST_APP" "$STAGE/"
ln -s /Applications "$STAGE/Applications"
rm -f "$DMG"
hdiutil create -volname "Marine Passport" -srcfolder "$STAGE" -ov -format UDZO \
  "$DMG" >/dev/null

if [ "$SIGN_IDENTITY" != "-" ]; then
  echo "==> signing dmg"
  codesign --force --sign "$SIGN_IDENTITY" --timestamp "$DMG"
  codesign --verify --strict --verbose=2 "$DMG"
fi

if [ "$NOTARIZE" = "1" ]; then
  echo "==> notarizing dmg"
  notary_submit "$DMG"
  xcrun stapler staple "$DMG"
  xcrun stapler validate "$DMG"
fi

echo "==> done"
ls -la "$DIST"
if [ "$WITH_SEED" = "1" ]; then echo "!! PERSONAL BUILD CONTAINS YOUR DATA — do not distribute"; else echo "clean build: contains no personal records (shareable)"; fi
echo "signed as: $SIGN_IDENTITY$([ "$NOTARIZE" = "1" ] && echo ' (notarized + stapled)' || echo ' (not notarized)')"
