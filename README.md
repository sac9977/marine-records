# Marine Passport

A self-contained, offline personal record keeper for seafarers: documents & renewals,
sailing experience (any rank or vessel type), travel history, and tax-residency /
NRE day counting — all in one HTML app that runs from `file://` with **zero external
dependencies** (no CDNs, no fonts, no build step).

## Run it

One canonical origin keeps your data in one place: **http://localhost:8765**.
Browsers keep *separate* data per launch method, so always launch the same way:

- **macOS:** double-click `Marine Passport.command`
- **Windows:** double-click `Marine Passport.bat`
- **Linux:** `./marine-passport.sh`
- **Any OS with Python 3:** `python3 run.py`

Every launcher above serves the app at http://localhost:8765 and opens your
browser there. Opening `index.html` straight from disk (`file://`) still works
offline, but it is a *different* browser origin with its own (empty or stale)
data — the app detects that, jumps to the live origin when the server is up,
and shows an explanatory banner when it isn't.

Works offline, on every OS. All data stays in your browser (`localStorage` +
IndexedDB for attached files). Use **Settings → Export backup** to move data
between devices — the JSON export embeds attached files as base64.

## Features

- **Documents** — CDC/passport/license etc. with issue, validity and expiry;
  6 / 3 / 1-month early-expiry warnings; live text **Search** (name, number, notes,
  dates, status — combinable with the status filter); upload PDF/image attachments;
  every renewal keeps the previous version (and its file) in a per-document history.
- **Contract (sea service)** — one row per contract on board (ship, type, IMO,
  official no., call sign, rank, company — companies are user-addable), auto day
  counts, totals by rank / ship type / company in years-months-days. Stored in
  `state.voyages` (field name unchanged for backup compatibility).
- **Travel & tax residency** — entry/exit tracking with days-outside computed
  strictly between departure and arrival; contracts overlapping two financial years
  are split automatically per year; configurable rule (country, required days,
  year type Apr–Mar / Jan–Dec / Jul–Jun / Oct–Sep, entry-exit day policy) that can
  be disabled entirely; India NRE ≥ 184-days-outside counter with days-left meter.
- **Motion** — MailStrike-inspired 3D UI with a WebGL Earth (baked Natural Earth
  coastlines), pulse/relay network, isometric floor and spring animations.
  Top-bar **Motion** switch cycles On → Reduced → Off and is remembered locally.

## Packaged executables

**Builds are CLEAN (no personal records) by default — safe to distribute.**

| Target | Command (clean, shareable) | Output |
|---|---|---|
| macOS `.app` / `.dmg` | `bash native/build_mac.sh` | `dist/Marine Passport.app`, `dist/MarinePassport-<ver>.dmg` |
| Windows `.exe` (portable zip) | `bash native/build_win.sh` | `dist/MarinePassport-<ver>-windows-x64.zip` |

Clean bundles contain `index.html`, `app.js`, `design3d.js`, `earth.js`,
`ping.gif`, `version.json` and `assets/` — **never `seed.js`**, and the
`<script src="seed.js">` tag is stripped from the bundled `index.html`.
A recipient who unzips a clean package starts with an empty app, a
"New setup" banner and Settings → name, country and tax/residency rule
(disableable), or Settings → Import backup.

### Personal builds (include YOUR records — never share)

To bake your local `seed.js` into an installer for yourself (e.g. to
pre-populate a second machine you own):

```
bash native/build_mac.sh --with-seed
bash native/build_win.sh --with-seed
```

These write ONLY into `dist/personal/` and name artifacts
`*-PERSONAL-DO-NOT-SHARE` (zip/dmg), so a personal package can never be
mistaken for a shareable one in `dist/`. Both folders are gitignored.

### Important: files vs. data on a machine that already ran the app

A clean package contains no data, but replacing its files does **not** wipe
records that are already saved on that machine: data is stored by the
browser/WebKit store of the origin (`http://localhost:8765` for Windows and
the browser, `marinepassport://local/` for the macOS app), not in the files.
So on a computer where you tested a personal build, you will still see your
own records until you erase them there — Settings → **Start fresh (new
user)** inside the app, or clearing site data for `http://localhost:8765` in
the browser. To verify a clean build truly starts empty, test on a machine
or browser profile that has never run it.

macOS wrapper is native AppKit + WKWebView (`marinepassport://local/` custom
origin); needs only Xcode CLT. Windows cross-compiles `native/win/server.c`
(zero-dependency Win32+Winsock static server on http://localhost:8765) with
mingw-w64 (`brew install mingw-w64`).

### macOS code signing & notarization

`native/build_mac.sh` uses a **Developer ID Application** identity from the
keychain if one is installed (hardened runtime + secure timestamp, signing
both the `.app` and the `.dmg`), and falls back to ad-hoc signing if not.
Override with `CODESIGN_IDENTITY="..."` or `--identity "..."` / `--ad-hoc`.

A Developer ID signature alone still shows a Gatekeeper warning on **other**
Macs for downloaded files. For distribution, also **notarize + staple**:

```
# once, stores your notarization credentials in Keychain (hidden password prompt):
xcrun notarytool store-credentials marine-passport \
  --apple-id "you@example.com" --team-id "6D4AVHSA25"
# (prompts for an app-specific password from https://appleid.apple.com)

# then build + sign + notarize + staple both .app and .dmg:
bash native/build_mac.sh --notarize marine-passport
```

Verify: `spctl -a -vv "dist/Marine Passport.app"` → `accepted source=Notarized Developer ID`,
and `xcrun stapler validate dist/MarinePassport-<ver>.dmg`.

## Files

| File | Purpose |
|---|---|
| `index.html` | Markup + full theme (single stylesheet) |
| `app.js` | All app logic, storage, rendering |
| `design3d.js` | Motion engine: WebGL Earth, network pulses, springs, hooks |
| `earth.js` | Baked world coastlines (Natural Earth 110m, public domain) |
| `run.py` | Local static server on the canonical port 8765 |
| `Marine Passport.command` / `.bat` / `marine-passport.sh` | Double-click launchers (macOS / Windows / Linux) |
| `ping.gif` | 42-byte probe image used by the `file://` storage-split guard |
| `native/main.swift`, `native/build_mac.sh` | macOS native wrapper (AppKit + WKWebView) → `.app`/`.dmg` |
| `native/win/server.c`, `native/build_win.sh` | Windows single-file static server + build script → `.exe` |
| `assets/emblem.svg`, `assets/build_icons.py` | Emblem master + icon pipeline (`.icns`, `.ico`) |

## Privacy

This repository contains **no personal data**. A user's `seed.js`/`seed.json`
(real records) and the spreadsheet builder script are gitignored on purpose.
The default build scripts omit `seed.js` entirely, so packaged installers in
`dist/` are shareable as-is; only `--with-seed` bundles it, into `dist/personal/`
with a DO-NOT-SHARE file name.

The app boots fine without a seed: `defaultState()` provides an empty profile
and a "New setup" banner pointing to Settings (name, country, disableable tax
rule); the "Load seed data" button is hidden when no seed is bundled.
Add your own `seed.js` (`window.SEED_DATA = {...}`) if you want demo data on
first run in the un-packaged web copy.
