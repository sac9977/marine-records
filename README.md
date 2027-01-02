# Marine Passport

Offline, private marine records for seafarers — **documents & renewals**, sea-service **contracts**,
travel history and **tax-residency / NRE day counting** — all in one app on your own computer.

- **No cloud, no account, no external servers.** Your records never leave your device unless you export a backup file yourself.
- **Ready-to-run downloads contain no personal data.** Every fresh install starts empty and walks you through setup (or importing a JSON backup).
- **Latest version: 1.1.0** — adds live **Search** on the Documents tab and renames *Sailing Experience / Voyages* to **Contract**.

---

## Download & install (current release: v1.1.0)

> **Important:** use the **Releases** page for ready-to-run apps. The green **Code → Download ZIP** button on GitHub downloads *source code*, not the packaged Mac/Windows apps.

Download from **[Releases → Marine Passport 1.1.0](https://github.com/sac9977/marine-records/releases/tag/v1.1.0)** (or [Latest release](https://github.com/sac9977/marine-records/releases/latest)):

| Platform | File to download | Requirements |
|---|---|---|
| **macOS — Apple silicon** (M1, M2, M3, M4, …) | `MarinePassport-1.1.0.dmg` | macOS **13 Ventura or later**, **Apple silicon (`arm64`)**. Signed with Apple **Developer ID** and **notarized by Apple**. |
| **Windows 10 / 11 (x64)** | `MarinePassport-1.1.0-windows-x64.zip` | 64-bit Windows 10 or 11 and a modern browser (Edge, Chrome, Firefox). Portable — no installer needed. |
| **Intel Macs** | *(build from source)* | The prebuilt `.dmg` above is `arm64` only. On an Intel Mac, run `bash native/build_mac.sh` from a source checkout — it compiles natively for your Mac (see [Building from source](#building-from-source-developers)). |

You do **not** need Python, Xcode or a terminal to run the prebuilt packages.

### macOS — using `MarinePassport-1.1.0.dmg`

1. Double-click `MarinePassport-1.1.0.dmg` to open it.
2. Drag **`Marine Passport.app`** onto the **`Applications`** folder shortcut in the window.
3. Open **Marine Passport** from **Applications** (or Launchpad).
   - Because the app and DMG are signed and **notarized by Apple**, it opens normally — **no "unidentified developer" warning**. (macOS may briefly show "verifying" on first launch.)
4. The app opens in its **own native window** (AppKit + WKWebView). It does **not** use your browser, does **not** open a `localhost` page, and has **no terminal/console window**.
5. **First run (empty app):** you will see a **"New setup"** banner. Do one of:
   - **Start fresh:** open **Settings**, enter your **name, country and tax/residency rule** (leave the tax rule disabled if none applies to you), click **Save settings**, then add your records in **Documents**, **Contract** and **Travel / NRE Days**; **or**
   - **Restore from a backup:** click **Import backup** in the top-right bar and choose your exported `.json` file.

**Where macOS stores your data:** in the app's own WebKit storage at `~/Library/WebKit/com.sac9977.marinepassport/` (origin `marinepassport://local/`) — **not** inside `Marine Passport.app` and **not** in Safari/Chrome.

### Windows — using `MarinePassport-1.1.0-windows-x64.zip`

1. **Extract the whole zip** (right-click → **Extract All…**).
   - Keep **`MarinePassport.exe`** and the **`web\`** folder **together** in the same folder. Do not copy just the `.exe` to your Desktop on its own — it needs `web\` next to it.
2. Double-click **`MarinePassport.exe`**.
   - **Windows SmartScreen:** the Windows executable is **not code-signed**, so SmartScreen may show *"Windows protected your PC"*. Click **More info → Run anyway**.
3. Your default browser opens **`http://localhost:8765`** with a fresh, empty app.
4. A small **console window** opens alongside it — this **is** the local server.
   - **Leave the console window open while you use Marine Passport.**
   - Close that console window (or press `Ctrl+C` inside it) when you are finished. Closing just the browser tab leaves the server running until you close the console.
5. **First run (empty app):** follow the **"New setup"** banner to **Settings** (enter name, country and optional tax rule, then **Save settings**), or click **Import backup** in the top-right bar to load an existing `.json` backup.

**Where Windows stores your data:** in your browser's `localStorage` (plus IndexedDB for file handling) for the site **`http://localhost:8765`** on that PC — not inside the zip folder.

### One computer = one way of launching (why this matters)

Browsers and WebKit keep **completely separate data for each origin**:

| How you run Marine Passport | Storage location |
|---|---|
| macOS packaged app (`Marine Passport.app`) | WebKit storage for `marinepassport://local/` (independent of any browser) |
| Windows packaged app (`MarinePassport.exe`) | Browser storage for `http://localhost:8765` |
| Source checkout via launcher / `run.py` | Browser storage for `http://localhost:8765` (same store as Windows `.exe` on that PC & browser) |
| Double-clicking `index.html` directly (`file://`) | A separate `file://` origin with its own (empty) data — **avoid this** |

Always launch the packaged app the normal way above. On Windows, stick to `http://localhost:8765` (which `MarinePassport.exe` opens for you automatically), not `127.0.0.1:8765`. If you ever run a source copy on `http://localhost:8765` and open the Windows `.exe` in the **same browser profile** on the **same PC**, they share that browser's store.

---

## Updating to a newer version

**Marine Passport never contacts GitHub or any update server.** Being fully offline is deliberate, so:

- The in-app **Settings → About & Updates → Check for updates** button checks **only the `version.json` bundled inside your installed copy** — it **cannot** tell you that a newer version was published on GitHub after your version was released. Older installed versions therefore **do not** pop up automatic update alerts for new GitHub releases.
- Instead, check the **[GitHub Releases page](https://github.com/sac9977/marine-records/releases)** yourself for new versions.

**To update an existing installation (keeping your records):**

1. In the app, click **Export backup** (top-right) to save a JSON backup first, just in case.
2. Download the new `.dmg` or `-windows-x64.zip` from the **Releases** page.
3. Install on the **same computer, using the same launch method**:
   - **macOS:** quit Marine Passport, then replace `Marine Passport.app` in **Applications** with the one from the new `.dmg` (authenticate if macOS asks). Your data lives in WebKit storage outside the `.app`, so it stays in place. Open the app normally.
   - **Windows:** close the old console window, extract the new zip over your old Marine Passport folder (or into a new folder — your data is in the browser, not the folder), and double-click `MarinePassport.exe`. Your records on `http://localhost:8765` in that browser remain in place.
4. Confirm your records are showing. If anything ever looks wrong, click **Import backup** and pick the JSON file from step 1.

**Note on replacing files vs. erasing data:** replacing app files never wipes data already saved on a machine. If you want to *erase* data on a computer (for example before giving the computer to someone else), use **Settings → Data → Start fresh (new user)**, or clear site data for `http://localhost:8765` in the browser (Windows).

## Backups & moving between devices

Records do **not** sync between Mac and Windows automatically, and the macOS app and your browser do not share storage. Use JSON backup files to move data:

1. On the source device: click **Export backup** (top-right) or **Settings → Data → Export backup (JSON)**.
   - The `.json` file includes all documents, contracts, travel entries, settings and any attached PDF/image files (embedded as base64).
2. Copy the `.json` file to the target device (USB stick, AirDrop, cloud drive you trust, etc.).
3. On the target device: click **Import backup** (top-right) and select the `.json` file.

> **Tip:** export a backup after adding important renewals and keep a copy off the computer (e.g. an external drive). Clearing browser site data or using **Start fresh (new user)** permanently removes unsaved records.

## Features (v1.1.0)

- **Documents** — passport/CDC/license etc. with issue date, validity and expiry; 6 / 3 / 1-month early-expiry warnings; **live Search** (matches name, number, notes, dates and status; works with multiple words and combines with the status filter; includes a **Clear search** button); PDF/image attachments; every renewal keeps the previous version (and its file) in **History**.
- **Contract** (sea service; renamed from *Sailing Experience / Voyages*) — one row per contract on board: ship, ship type, IMO, official number, call sign, rank, company (companies are user-addable in Settings), sign-on/sign-off with automatic inclusive day counts (can be overridden), plus totals by rank, ship type and company in years–months–days. (Stored internally in `state.voyages`, so older JSON backups still import unchanged.)
- **Travel / NRE Days** — entry/exit tracking with days-outside counted strictly between departure and arrival; trips overlapping two tax years are split automatically per year; configurable tax rule (country, required days, year type Apr–Mar / Jan–Dec / Jul–Jun / Oct–Sep, day-counting policy) that can be disabled entirely; India NRE **≥ 184 days outside** counter with days-left meter.
- **Dashboard** — expiry alerts, total sea days, latest contract summary, NRE day counter, UTC ship's clock, and update/setup banners.
- **Offline 3D interface** — WebGL globe with baked Natural Earth coastlines, network animations and spring effects, all bundled locally (zero CDNs or web fonts). Top-bar **Motion** switch cycles **On → Reduced → Off** and remembers your choice locally.

---

## Building from source (developers)

The sections below are for building the app from a source checkout instead of downloading from Releases. Builds are **clean (no personal data) by default**.

### Run from source in a browser (`localhost:8765`)

Cloning the repo and running via `http://localhost:8765` is an alternative to the packaged apps. It requires **Python 3** and keeps browser data in one canonical origin (`http://localhost:8765`):

- **macOS:** double-click `Marine Passport.command` (or run `python3 run.py`)
- **Windows:** double-click `Marine Passport.bat` (or run `py -3 run.py`)
- **Linux:** run `./marine-passport.sh`
- **Any OS with Python 3:** `python3 run.py`

`run.py` serves the folder on `127.0.0.1:8765` and opens `http://localhost:8765/index.html` (if port 8765 is already serving, it just opens the existing one rather than starting a second server). Keep the terminal/console window open while using it.

Opening `index.html` directly from disk (`file://`) still runs offline, but uses a **different origin** with separate (empty) storage. The app detects `file://`, redirects to `http://localhost:8765` if a server is running there, and otherwise shows an explanatory banner.

### Build the packaged apps yourself

Requires **Xcode Command Line Tools** on macOS (`xcode-select --install` — provides `swiftc`, `codesign`, `hdiutil`, `notarytool`), and **mingw-w64** (`brew install mingw-w64`) + `windres` for cross-compiling Windows on a Mac.

| Target | Clean command (no personal data — shareable) | Output |
|---|---|---|
| macOS `.app` / `.dmg` | `bash native/build_mac.sh` | `dist/Marine Passport.app`, `dist/MarinePassport-<ver>.dmg` |
| Windows `.exe` (portable zip) | `bash native/build_win.sh` | `dist/MarinePassport-<ver>-windows-x64.zip` |

Notes:
- `build_mac.sh` compiles for the **host Mac's CPU architecture** (`arm64` on Apple silicon, `x86_64` on Intel) and sets minimum macOS to **13.0** (`native/Info.plist`).
- Clean bundles contain `index.html`, `app.js`, `design3d.js`, `earth.js`, `ping.gif`, `version.json` and `assets/` — **never `seed.js`**, and the `<script src="seed.js">` tag is stripped from the bundled `index.html`.
- Clean builds start empty ("New setup" banner), with the **Load seed data** button hidden.

### Personal builds (include YOUR local `seed.js` — never share)

Only if you want to pre-populate a build for yourself on a second machine you own:

```bash
bash native/build_mac.sh --with-seed
bash native/build_win.sh --with-seed
```

These write **only** into `dist/personal/` and name artifacts `*-PERSONAL-DO-NOT-SHARE` (`.dmg` / `.zip`), so they can never be confused with shareable files in `dist/`. Both `dist/` and `dist/personal/` are gitignored.

### macOS code signing & notarization

`native/build_mac.sh` automatically uses a **Developer ID Application** identity from the keychain if present (hardened runtime + secure timestamp, signing both the `.app` and the `.dmg`), and falls back to ad-hoc signing otherwise. Override with `--identity "..."`, `CODESIGN_IDENTITY="..."` or `--ad-hoc`.

A Developer ID signature alone still triggers Gatekeeper warnings on **other** Macs unless the app is **notarized and stapled** by Apple:

```bash
# once — stores your credentials in Keychain (hidden password prompt; use an app-specific
# password from https://appleid.apple.com, never your main Apple ID password):
xcrun notarytool store-credentials marine-passport \
  --apple-id "you@example.com" --team-id "YOURTEAMID"

# build + sign + notarize + staple both .app and .dmg:
bash native/build_mac.sh --notarize marine-passport
```

Verify after building:
- `spctl -a -vv "dist/Marine Passport.app"` → `accepted  source=Notarized Developer ID`
- `spctl -a -vv -t open --context context:primary-signature dist/MarinePassport-<ver>.dmg`

## Files (source repository)

| File | Purpose |
|---|---|
| `index.html` | Markup + full stylesheet (no external CSS/fonts) |
| `app.js` | App logic, storage, backup import/export, search & rendering |
| `design3d.js` | Motion engine: WebGL Earth, network pulses, springs, UI hooks |
| `earth.js` | Baked world coastlines (Natural Earth 110m, public domain) |
| `version.json` | Bundled version metadata (read locally by **Check for updates**) |
| `run.py` + `.command` / `.bat` / `.sh` | Optional source-checkout launchers on `http://localhost:8765` |
| `ping.gif` | Tiny probe image used by the `file://` storage-split guard |
| `native/main.swift`, `native/Info.plist`, `native/build_mac.sh` | Native macOS AppKit + WKWebView wrapper (`marinepassport://local/`) → `.app` / `.dmg` |
| `native/win/server.c`, `native/build_win.sh`, `native/win/app.rc` | Zero-dependency Win32/Winsock static server + build script → `MarinePassport.exe` |
| `assets/` | App emblem SVG, icon pipeline (`build_icons.py`) and generated `.icns` / `.ico` / PNGs |

## Privacy & personal data

- This public repository and its published Releases contain **no personal records**. Your local `seed.js` / `seed.json` and `build_seed.py` are **gitignored** and must never be committed.
- Published `.dmg` and `.zip` builds are verified to contain no `seed.js`, no personal record strings and no attached personal files — fresh first run starts with 0 records and `window.SEED_DATA` undefined.
- The signed macOS binary embeds the signer's **Apple Developer ID certificate** (developer name and Team ID) inside its code signature — that is required by Apple for signing/notarization and contains **no marine records**.
- The app itself makes no network calls to external services; all data stays in your local browser or WebKit store until you export a JSON backup.
