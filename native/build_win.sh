#!/usr/bin/env bash
# Build MarinePassport.exe for Windows x64 — cross-compiled from macOS/Linux with mingw-w64.
# Requires network once:
#   macOS:  brew install mingw-w64
#   Debian: apt-get install mingw-w64-x86-64-dev
# Then run: bash native/build_win.sh
# Output: dist/MarinePassport-<version>-windows-x64.zip (version read from version.json;
#         portable zip containing MarinePassport.exe + web\)
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$(pwd)
X86_64_WINDRES=${X86_64_WINDRES:-x86_64-w64-mingw32-windres}
CC=${CC:-x86_64-w64-mingw32-gcc}
STRIP=${STRIP:-x86_64-w64-mingw32-strip}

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
"$CC" -O2 -Wall -municode -o "$STAGE/MarinePassport.exe" native/win/server.c \
  -DUNICODE -D_UNICODE -DPORT=8765 -lws2_32
"$STRIP" "$STAGE/MarinePassport.exe" 2>/dev/null || true

# icon (optional; skipped gracefully if windres missing)
if command -v "$X86_64_WINDRES" >/dev/null 2>&1 && [ -f assets/MarinePassport.ico ]; then
  if "$X86_64_WINDRES" -O coff native/win/app.res native/win/app.rc 2>/dev/null; then
    "$CC" -O2 -Wall -municode -o "$STAGE/MarinePassport.exe" native/win/server.c \
      native/win/app.res -DUNICODE -D_UNICODE -DPORT=8765 -lws2_32
    "$STRIP" "$STAGE/MarinePassport.exe" 2>/dev/null || true
    echo "icon embedded"
  fi
fi

# --- 2. bundle the web payload ------------------------------------------------
cp index.html app.js design3d.js earth.js seed.js version.json "$STAGE/web/"
cp -R assets "$STAGE/web/assets"

# --- 3. README + zip -----------------------------------------------------------
cat > "$STAGE/README.txt" <<'TXT'
Marine Passport — Windows
==========================
1. Double-click MarinePassport.exe
2. Your browser opens http://localhost:8765 with all data present.
3. Leave the console window open while using the app (it is the local server).
   Close it (or Ctrl+C) when done.

All data is stored by the browser on http://localhost:8765 — one origin on
this machine, forever. To move to another PC: copy the whole folder, or use
Settings > Backup (JSON) inside the app.
TXT

OUT="$ROOT/dist/MarinePassport-$VER-windows-x64.zip"
mkdir -p "$ROOT/dist"
rm -f "$OUT"
(cd "$STAGE" && zip -qr "$OUT" .)
echo "built: $OUT"