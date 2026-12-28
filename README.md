# Marine Records

A self-contained, offline personal record keeper for seafarers: documents & renewals,
sailing experience (any rank or vessel type), travel history, and tax-residency /
NRE day counting — all in one HTML app that runs from `file://` with **zero external
dependencies** (no CDNs, no fonts, no build step).

## Run it

- **Simplest:** open `index.html` in any modern browser (Chrome, Edge, Safari, Firefox).
- **Optional local server:** `python3 run.py` → http://127.0.0.1:8765
  (some browsers restrict `localStorage`/IndexedDB on `file://`; the app degrades
  gracefully either way).

Works offline, on every OS. All data stays in your browser (`localStorage` +
IndexedDB for attached files). Use **Settings → Export backup** to move data between
devices — the JSON export embeds attached files as base64.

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
| `run.py` | Optional local static server |

## Privacy

This repository contains **no personal data**. A user's `seed.js`/`seed.json`
(real records) and the spreadsheet builder script are gitignored on purpose.
The app boots fine without them: `defaultState()` provides an empty profile and
Settings → **Start fresh (new user)** walks anyone through setup. Add your own
`seed.js` (`window.SEED_DATA = {...}`) if you want demo data on first run.
