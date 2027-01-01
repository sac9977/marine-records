#!/bin/sh
# Marine Passport launcher (Linux) — double-click or run from a terminal.
# Always serves the app at the canonical origin http://localhost:8765,
# so your data never splits across browser origins / launch methods.
cd "$(dirname "$0")" || exit 1

if command -v python3 >/dev/null 2>&1; then
  exec python3 run.py
fi
if command -v python >/dev/null 2>&1; then
  exec python run.py
fi

echo "Python 3 is required for the local server (sudo apt install python3)."
echo "Opening the offline file copy instead (data stays on the file:// origin)."
for b in xdg-open google-chrome chromium chromium-browser firefox; do
  if command -v "$b" >/dev/null 2>&1; then exec "$b" index.html; fi
done
exit 1