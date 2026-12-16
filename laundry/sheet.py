#!/usr/bin/env python3
"""Create a contact sheet, sampling frames every SAMPLE_SECONDS (default 2s; use 10 for a 9-10 minute video) at FPS (default 60, the V9.3 output rate).
Portrait (Shorts) and landscape (long video) frames are detected automatically (V9.7)."""
import sys, glob, os, math
from PIL import Image

if len(sys.argv) < 3:
    raise SystemExit("Usage: python3 sheet.py <frames_dir> <output.jpg> [columns]")
d, out = sys.argv[1], sys.argv[2]
cols = int(sys.argv[3]) if len(sys.argv) > 3 else 7
fps = int(os.environ.get("FPS", "60"))
interval = float(os.environ.get("SAMPLE_SECONDS", "2"))
if cols < 1: raise SystemExit("columns must be >= 1")
if fps < 1 or interval <= 0: raise SystemExit("FPS and SAMPLE_SECONDS must be positive")
files = sorted(glob.glob(os.path.join(d, "f*.jpg")))
if not files: raise SystemExit(f"No f*.jpg frames found in {d}")
step = max(1, round(fps * interval))
selected = files[::step]
if selected[-1] != files[-1]: selected.append(files[-1])
w0, h0 = Image.open(selected[0]).size
TW, TH = (480, 270) if w0 > h0 else (270, 480)   # V9.7: landscape (long video) thumbnails are 480x270
thumbs = [Image.open(f).convert("RGB").resize((TW, TH)) for f in selected]
rows = math.ceil(len(thumbs) / cols)
sheet = Image.new("RGB", (TW * min(cols, len(thumbs)), TH * rows))
for i, im in enumerate(thumbs): sheet.paste(im, ((i % cols) * TW, (i // cols) * TH))
sheet.save(out, quality=88)
print(f"{out}: {len(thumbs)} thumbnails sampled every ~{interval:g}s from {len(files)} frames")
