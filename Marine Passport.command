#!/bin/bash
# Marine Passport launcher (macOS) — double-click this file in Finder.
# Always serves the app at the canonical origin http://localhost:8765,
# so your data never splits across browser origins / launch methods.
cd "$(dirname "$0")" || exit 1

if command -v python3 >/dev/null 2>&1; then
  exec python3 run.py
fi
if command -v python >/dev/null 2>&1; then
  exec python run.py
fi

echo "Python 3 is required for the local server."
echo "Install it with:  xcode-select --install"
echo "Opening the offline file copy instead (data stays on the file:// origin)."
open index.html 2>/dev/null || exit 1