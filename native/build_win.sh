#!/usr/bin/env bash
# Build MarinePassport.exe for Windows x64 — cross-compiled from macOS/Linux with mingw-w64.
# Requires network once:
#   macOS:  brew install mingw-w64
#   Debian: apt-get install mingw-w64-x86-64-dev
#
# SHAREABLE (default) — no personal records bundled; recipients get a blank first-run app:
#   bash native/build_win.sh
#   Output: dist/MarinePassport-<version>-windows-x64.zip
#
# PERSONAL (opt-in) — bundles your gitignored seed.js with YOUR records. Never share:
#   bash native/build_win.sh --with-seed
#   Output: dist/personal/MarinePassport-<version>-windows-x64-PERSONAL-DO-NOT-SHARE.zip
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$(pwd)
X86_64_WINDRES=${X86_64_WINDRES:-x86_64-w64-mingw32-windres}
CC=${CC:-x86_64-w64-mingw32-gcc}
STRIP=${STRIP:-x86_64-w64-mingw32-strip}

WITH_SEED=0
for arg in "$@"; do
  case "$arg" in
    --with-seed) WITH_SEED=1 ;;
    --clean)     WITH_SEED=0 ;;
    *) echo "unknown option: $arg (expected --clean or --with-seed)" >&2; exit 2 ;;
  esac
done

if ! command -v "$CC" >/dev/null 2>&1; then
  echo "mingw-w64 not found. Install it (brew install mingw-w64) and re-run." >&2
  exit 1
fi

# single source of truth for the version: version.json at the repo root
VER="$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$ROOT/version.json" | head -1)"
[ -n "$VER" ] || { echo "could not read version from version.json" >&2; exit 1; }

STAGE="$ROOT/native/build/win-stage"
rm -rf "$STAGE"
mkdir -p "$STAGE/web"

# --- 1. compile the server exe -------------------------------------------------
"$CC" -O2 -Wall -o "$STAGE/MarinePassport.exe" native/win/server.c \
  -DUNICODE -D_UNICODE -DPORT=8765 -lws2_32
"$STRIP" "$STAGE/MarinePassport.exe" 2>/dev/null || true

# icon (optional; skipped gracefully if windres missing)
if command -v "$X86_64_WINDRES" >/dev/null 2>&1 && [ -f assets/MarinePassport.ico ]; then
  if "$X86_64_WINDRES" -O coff native/win/app.rc native/win/app.res 2>/dev/null; then
    "$CC" -O2 -Wall -o "$STAGE/MarinePassport.exe" native/win/server.c \
      native/win/app.res -DUNICODE -D_UNICODE -DPORT=8765 -lws2_32
    "$STRIP" "$STAGE/MarinePassport.exe" 2>/dev/null || true
    echo "icon embedded"
  fi
fi

# --- 2. bundle the web payload (seed.js ONLY for explicit personal builds) ----
cp index.html app.js design3d.js earth.js version.json "$STAGE/web/"
cp -R assets "$STAGE/web/assets"

if [ "$WITH_SEED" = "1" ]; then
  [ -f seed.js ] || { echo "seed.js not found — cannot build --with-seed" >&2; exit 1; }
  cp seed.js "$STAGE/web/"
  OUT_DIR="$ROOT/dist/personal"
  OUT="$OUT_DIR/MarinePassport-$VER-windows-x64-PERSONAL-DO-NOT-SHARE.zip"
  cat > "$STAGE/README.txt" <<'TXT'
Marine Passport — Windows  (PERSONAL BUILD — DO NOT SHARE)
==========================================================
WARNING: this folder contains the owner's personal seed records (web\seed.js).
Do NOT send this zip to anyone else.

1. Double-click MarinePassport.exe
2. Your browser opens http://localhost:8765 with your records loaded.
3. Leave the console window open while using the app (it is the local server).
   Close it (or Ctrl+C) when done.

Data is stored in the browser on http://localhost:8765 on THIS machine. Note
that re-installing or replacing the files does NOT clear data already saved in
a browser on a machine where the app has run.
TXT
  echo "WARNING: building PERSONAL package containing seed.js (do not share)"
else
  # remove the <script src="seed.js"> tag so the clean bundle never even requests it
  python3 - "$STAGE/web/index.html" <<'PY'
import sys
p = sys.argv[1]
s = open(p, encoding="utf-8").read()
tag = '<script src="seed.js"></script>'
assert tag in s, "expected seed.js script tag in index.html"
s = s.replace(tag + "\n", "").replace(tag, "")
assert "seed.js" not in s, "seed.js still referenced"
open(p, "w", encoding="utf-8").write(s)
PY
  OUT_DIR="$ROOT/dist"
  OUT="$OUT_DIR/MarinePassport-$VER-windows-x64.zip"
  cat > "$STAGE/README.txt" <<'TXT'
Marine Passport — Windows  (clean build — no preloaded personal data)
=====================================================================
1. Double-click MarinePassport.exe
2. Your browser opens http://localhost:8765 — a fresh, empty app.
3. Leave the console window open while using the app (it is the local server).
   Close it (or Ctrl+C) when done.

First run: open Settings and enter your name, country and tax/residency rule
(or turn the rule off if none applies), then add your documents, contracts and
travel. You can also import an existing backup (Settings > Import backup).

All data is stored locally by the browser on http://localhost:8765 on this
machine. To move to another PC: use Settings > Export backup (JSON), then
Settings > Import backup on the other machine (do NOT copy browser profile folders).

To erase data on a machine where you tried the app: Settings > "Start fresh
(new user)", or clear site data for http://localhost:8765 in the browser.
TXT
fi

mkdir -p "$OUT_DIR"
rm -f "$OUT"
(cd "$STAGE" && zip -qr "$OUT" .)
echo "built: $OUT"
if [ "$WITH_SEED" = "1" ]; then echo "!! PERSONAL BUILD CONTAINS YOUR DATA — do not distribute"; else echo "clean build: contains no personal records (shareable)"; fi
