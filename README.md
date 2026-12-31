# Marine Records

A self-contained, offline personal record keeper for seafarers: documents & renewals,
sailing experience (any rank or vessel type), travel history, and tax-residency /
NRE day counting — all in one HTML app that runs from `file://` with **zero external
dependencies** (no CDNs, no fonts, no build step).

## Run it

One canonical origin keeps your data in one place: **http://localhost:8765**.
Browsers keep *separate* data per launch method, so always launch the same way:

- **macOS:** double-click `Marine Records.command`
- **Windows:** double-click `Marine Records.bat`
- **Linux:** `./marine-records.sh`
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
  6 / 3 / 1-month early-expiry warnings; upload PDF/image attachments; every renewal
  keeps the previous version (and its file) in a per-document history.
- **Sailing experience** — universal voyage log (ship, type, IMO, official no.,
  call sign, rank, company — companies are user-addable), auto day counts,
  totals by rank / ship type / company in years-months-days.
- **Travel & tax residency** — entry/exit tracking with days-outside computed
  strictly between departure and arrival; contracts overlapping two financial years
  are split automatically per year; configurable rule (country, required days,
  year type Apr–Mar / Jan–Dec / Jul–Jun / Oct–Sep, entry-exit day policy) that can
  be disabled entirely; India NRE ≥ 184-days-outside counter with days-left meter.
- **Motion** — MailStrike-inspired 3D UI with a WebGL Earth (baked Natural Earth
  coastlines), pulse/relay network, isometric floor and spring animations.
  Top-bar **Motion** switch cycles On → Reduced → Off and is remembered locally.

## Files

| File | Purpose |
|---|---|
| `index.html` | Markup + full theme (single stylesheet) |
| `app.js` | All app logic, storage, rendering |
| `design3d.js` | Motion engine: WebGL Earth, network pulses, springs, hooks |
| `earth.js` | Baked world coastlines (Natural Earth 110m, public domain) |
| `run.py` | Local static server on the canonical port 8765 |
| `Marine Records.command` / `.bat` / `marine-records.sh` | Double-click launchers (macOS / Windows / Linux) |
| `ping.gif` | 42-byte probe image used by the `file://` storage-split guard |

## Privacy

This repository contains **no personal data**. A user's `seed.js`/`seed.json`
(real records) and the spreadsheet builder script are gitignored on purpose.
The app boots fine without them: `defaultState()` provides an empty profile and
Settings → **Start fresh (new user)** walks anyone through setup. Add your own
`seed.js` (`window.SEED_DATA = {...}`) if you want demo data on first run.
