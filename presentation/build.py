#!/usr/bin/env python3
"""Build the self-contained Sejel presentation.

Inlines the UAT screenshots as base64 into the HTML source so the deck is a
single file with no external requests (works from file://, a USB stick, or
email). Screenshots are downscaled to keep the file around ~700 KB.

    python3 build.py                 # writes desktop + mobile HTML files next to this file
    python3 build.py --shots DIR     # use screenshots from another folder
"""
import argparse
import base64
import io
import pathlib
import sys

DEFAULT_SHOTS = pathlib.Path("/tmp/sejel-verify-shots")
HERE = pathlib.Path(__file__).resolve().parent

TOKENS = {
    "__IMG_RECORD__": "uat-deposit-balance-record.png",
    "__IMG_BULK__": "uat-bulk-shipments-form.png",
    "__IMG_SIMPLE__": "uat-simple-mode-mobile.png",
    "__IMG_TOUR__": "uat-tour-simple-actions.png",
    "__IMG_DASH__": "uat-dashboard-balance.png",
}


def encode(path, max_width=1100, max_height=None):
    try:
        from PIL import Image
    except ImportError:
        return "data:image/png;base64," + base64.b64encode(path.read_bytes()).decode()
    img = Image.open(path)
    if max_height and img.height > max_height:
        img = img.crop((0, 0, img.width, max_height))
    if img.width > max_width:
        ratio = max_width / img.width
        img = img.resize((max_width, int(img.height * ratio)), Image.LANCZOS)
    buf = io.BytesIO()
    img.convert("RGB").save(buf, format="JPEG", quality=82, optimize=True)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--shots", default=str(DEFAULT_SHOTS))
    args = ap.parse_args()

    shots = pathlib.Path(args.shots)
    sources = [
        ("sejel-presentation.src.html", "sejel-presentation.html"),
        ("sejel-presentation-mobile.src.html", "sejel-presentation-mobile.html"),
    ]
    encoded = {}
    for token, name in TOKENS.items():
        img = shots / name
        if not img.exists():
            print(f"! missing screenshot {img}", file=sys.stderr)
            encoded[token] = ""
            continue
        encoded[token] = encode(img, max_height=1050 if token == "__IMG_BULK__" else None)
        print(f"  inlined {name} ({img.stat().st_size // 1024} KB)")

    for src_name, out_name in sources:
        src = (HERE / src_name).read_text(encoding="utf-8")
        for token, data in encoded.items():
            src = src.replace(token, data)
        out = HERE / out_name
        out.write_text(src, encoding="utf-8")
        print(f"✓ {out} ({out.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
