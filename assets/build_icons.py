#!/usr/bin/env python3
"""Build Marine Passport icon assets from assets/emblem.svg.

Renders the SVG with headless Chrome at every iconset size (vector-crisp,
transparent), assembles a macOS .iconset -> AppIcon.icns via iconutil, and
packs a Windows .ico (PNG-compressed entries, Vista+). No dependencies
beyond Chrome + macOS system tools. Run:  python3 assets/build_icons.py
"""
import os, shutil, struct, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SVG = os.path.join(HERE, "emblem.svg")
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TMP = os.path.join(HERE, "_icon_tmp")

# (pixel size, iconset filename)
ICONSET = [
    (16,   "icon_16x16.png"),
    (32,   "icon_16x16@2x.png"),
    (32,   "icon_32x32.png"),
    (64,   "icon_32x32@2x.png"),
    (128,  "icon_128x128.png"),
    (256,  "icon_128x128@2x.png"),
    (512,  "icon_256x256.png"),
    (512,  "icon_256x256@2x.png"),
    (1024, "icon_512x512@2x.png"),
]
ICO_SIZES = [16, 24, 32, 48, 64, 128, 256]


def render(size):
    # A standalone SVG document is shown at its intrinsic 1024px size and
    # CLIPPED to the viewport, so screenshotting file://emblem.svg at small
    # window sizes yields transparent scraps. Wrap it in an HTML page that
    # scales the vector to exactly `size` px instead.
    out = os.path.join(TMP, f"r{size}.png")
    page = os.path.join(TMP, f"wrap{size}.html")
    with open(page, "w") as f:
        f.write(
            "<!doctype html><meta charset=utf-8>"
            "<style>html,body{margin:0;background:transparent}"
            f"img{{display:block;width:{size}px;height:{size}px}}</style>"
            f'<img src="file://{SVG}">'
        )
    subprocess.run([
        CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
        f"--default-background-color=00000000",
        f"--window-size={size},{size}", f"--screenshot={out}",
        "file://" + page,
    ], check=True, capture_output=True)
    return out


def main():
    shutil.rmtree(TMP, ignore_errors=True)
    os.makedirs(TMP)
    rendered = {s: render(s) for s in sorted(set(n for n, _ in ICONSET))}

    # --- macOS .icns ---
    iconset = os.path.join(TMP, "AppIcon.iconset")
    os.makedirs(iconset)
    for size, name in ICONSET:
        shutil.copy2(rendered[size], os.path.join(iconset, name))
    icns = os.path.join(HERE, "AppIcon.icns")
    subprocess.run(["iconutil", "-c", "icns", iconset, "-o", icns], check=True)

    # --- Windows .ico (PNG-compressed entries) ---
    ico = os.path.join(HERE, "MarinePassport.ico")
    blobs = []
    for s in ICO_SIZES:
        src = rendered.get(s)
        if src is None:
            src = render(s)
        blobs.append((s, open(src, "rb").read()))
    with open(ico, "wb") as f:
        f.write(struct.pack("<HHH", 0, 1, len(blobs)))
        offset = 6 + 16 * len(blobs)
        for s, data in blobs:
            f.write(struct.pack("<BBBBHHII", s % 256, s % 256, 0, 0, 1, 32, len(data), offset))
            offset += len(data)
        for _, data in blobs:
            f.write(data)

    # --- 512 px PNG for README / DMG artwork ---
    shutil.copy2(rendered[512], os.path.join(HERE, "emblem-512.png"))
    shutil.rmtree(TMP, ignore_errors=True)
    print("wrote", icns, os.path.getsize(icns), "bytes")
    print("wrote", ico, os.path.getsize(ico), "bytes")


if __name__ == "__main__":
    main()