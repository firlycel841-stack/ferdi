#!/usr/bin/env python3
"""compare.py — V9 automatic comparison sheet: one of the three reference videos vs a render.

Usage:
  python kit/tools/compare.py REFERENCE.mp4 final.mp4 -o compare.jpg [--fps 1] [--render-fps 2]
  (either input may also be a folder of PNG/JPG frames)

The sheet has three parts:
  1. six evenly spaced frames of each video (same size, side by side rows) - grade, sets, framing;
  2. CHARACTER CROPS AT THE SAME HEAD SIZE (d = 120 px) from both videos, with guide lines at the head top,
     1.0 d, 1.5 d, 2.0 d and 2.5 d below it - compare body length/width, limb and outline thickness by eye;
  3. the stylecheck numbers of both videos (colour + shape) against the targets.
The reference videos are the user's files (not shipped in this skill; stills are in references/video-style-ref-*.jpg). Show the sheet to the user and
say honestly what still differs; a PASS from stylecheck does not replace this look.
Needs Pillow + numpy and ffmpeg (for videos). Takes ~1-2 s per sampled frame.
"""
import argparse, os, sys, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import stylecheck as SC  # noqa: E402


def font(size):
    for f in ('arial.ttf', 'DejaVuSans.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/System/Library/Fonts/Helvetica.ttc'):
        try: return ImageFont.truetype(f, size)
        except OSError: pass
    try: return ImageFont.load_default(size)
    except TypeError: return ImageFont.load_default()


def analyse(src, fps, tmp):
    files = SC.frames_from(src, fps, tmp)
    if not files: sys.exit(f'compare: no frames in {src}')
    rows = [SC.measure(f) for f in files]; colour = [r for r in rows if not SC.is_flashback(r)] or rows
    avg = {k: sum(r[k] for r in colour) / len(colour) for k in ('luma', 'sat')}
    hues = [sum(r['hues'][i] for r in colour) / len(colour) for i in range(5)]
    avg['dominant'] = max(hues); avg['cool'] = sum(hues[2:])
    chars, summ = SC.shape_measure(files)
    return files, avg, chars, summ


def crop_char(c, D=120):
    im = Image.open(c['path']).convert('RGB'); W, H = im.size
    k = (H / 1280) if W > H else (W / 720)   # V9.7: measured coordinates are in the 720-wide (portrait) or 1280-high (landscape) working size
    x, y, r = c['x'] * k, c['y'] * k, c['r'] * k; d = 2 * r; s = D / d
    box = (int(x - 0.9 * d), int(y - 0.6 * d), int(x + 0.9 * d), int(y + 2.5 * d))
    t = Image.new('RGB', (box[2] - box[0], box[3] - box[1]), (30, 30, 34))
    sx0, sy0 = max(0, box[0]), max(0, box[1]); sx1, sy1 = min(W, box[2]), min(H, box[3])
    t.paste(im.crop((sx0, sy0, sx1, sy1)), (sx0 - box[0], sy0 - box[1]))
    t = t.resize((round(t.width * s), round(t.height * s)), Image.LANCZOS)
    dr = ImageDraw.Draw(t); f = font(11)
    for frac, lab in ((0.0, 'top'), (1.0, '1.0d'), (1.5, '1.5d'), (2.0, '2.0d'), (2.5, '2.5d')):
        yy = round((0.1 + frac) * D); dr.line([(0, yy), (t.width, yy)], fill=(0, 200, 255), width=1); dr.text((2, yy + 1), lab, fill=(0, 200, 255), font=f)
    txt = ' '.join(f"{k} {c[k]:.3f}" for k in ('outline', 'leg', 'body') if k in c) + (' hood' if c['hood'] else '')
    dr.rectangle([0, t.height - 15, t.width, t.height], fill=(0, 0, 0)); dr.text((2, t.height - 14), txt, fill=(255, 255, 0), font=f)
    return t


def fit(im, tw, th):
    """V9.7: letterbox into a tw x th tile without distorting (a landscape long-video frame next to a portrait reference)."""
    s = min(tw / im.width, th / im.height); r = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    t = Image.new('RGB', (tw, th), (16, 16, 20)); t.paste(r, ((tw - r.width) // 2, (th - r.height) // 2)); return t


def pick(chars, files, n=6):
    for c in chars: c['path'] = next(f for f in files if os.path.basename(f) == c['frame'])
    bare = sorted([c for c in chars if not c['hood']], key=lambda c: (-('leg' in c), -c['score']))
    hood = sorted([c for c in chars if c['hood']], key=lambda c: -c['score'])
    out = []
    same = lambda c, o: abs(c['x'] - o['x']) < 0.6 * o['r'] and abs(c['y'] - o['y']) < 0.6 * o['r'] and abs(c['r'] - o['r']) < 0.2 * o['r']
    for c in bare[:n - 2] + hood[:2] + bare[n - 2:]:
        if any(same(c, o) for o in out): continue  # same character in the same framing (next frames of one shot)
        out.append(c)
        if len(out) == n: break
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('reference'); ap.add_argument('render'); ap.add_argument('-o', '--out', default='compare.jpg')
    ap.add_argument('--fps', type=float, default=1.0, help='frames/second sampled from the reference')
    ap.add_argument('--render-fps', type=float, default=2.0, help='frames/second sampled from the render (short renders need more)')
    a = ap.parse_args()
    with tempfile.TemporaryDirectory() as t1, tempfile.TemporaryDirectory() as t2:
        print('analysing reference ...', file=sys.stderr); R = analyse(a.reference, a.fps, t1)
        print('analysing render ...', file=sys.stderr); X = analyse(a.render, a.render_fps, t2)
        TW, TH, CW = 200, 356, 216
        rows = []
        for name, (files, *_rest) in (('ACUAN / REFERENCE', R), ('HASIL / RENDER', X)):
            idx = np.linspace(0, len(files) - 1, 6).round().astype(int)
            row = Image.new('RGB', (TW * 6, TH + 24), (16, 16, 20)); d = ImageDraw.Draw(row); d.text((6, 3), name + ' - frames', fill=(255, 255, 255), font=font(16))
            for i, j in enumerate(idx): row.paste(fit(Image.open(files[j]).convert('RGB'), TW, TH), (i * TW, 24))
            rows.append(row)
        for name, (files, _avg, chars, _s) in (('ACUAN - characters at the same head size', R), ('HASIL - characters at the same head size', X)):
            cs = [crop_char(c) for c in pick(chars, files)]
            h = max([c.height for c in cs] + [60]); row = Image.new('RGB', (TW * 6, h + 24), (16, 16, 20)); d = ImageDraw.Draw(row)
            d.text((6, 3), name + ('' if cs else ' - none detected'), fill=(255, 255, 255), font=font(16))
            x = 0
            for c in cs:
                if x + c.width > row.width: break
                row.paste(c, (x, 24)); x += c.width + 4
            rows.append(row)
        # numbers
        f = font(15); lines = [('metric', 'target', 'reference', 'render')]
        for k, (lo, hi) in SC.TARGETS.items():
            st = lambda v: f"{v:.3f} {'ok' if lo <= v <= hi else 'X'}"
            lines.append((k, f'{lo:.2f}-{hi:.2f}', st(R[1][k]), st(X[1][k])))
        for k, (lo, hi) in list(SC.SHAPE_TARGETS.items()) + list(SC.SHAPE_INFO.items()):
            def st(s):
                if s[k]['median'] is None: return 'n=0'
                flag = 'info' if k in SC.SHAPE_INFO else ('SKIP' if s[k]['n'] < 3 else ('ok' if lo <= s[k]['median'] <= hi else 'X'))
                return f"{s[k]['median']:.3f} n={s[k]['n']} {flag}"
            lines.append((k + ' /d', f'{lo:.3f}-{hi:.3f}', st(R[3]), st(X[3])))
        tab = Image.new('RGB', (TW * 6, 26 + 22 * len(lines)), (16, 16, 20)); d = ImageDraw.Draw(tab)
        d.text((6, 3), 'stylecheck numbers (X = outside target)', fill=(255, 255, 255), font=font(16))
        for i, ln in enumerate(lines):
            for j, cell in enumerate(ln):
                col = (255, 90, 90) if cell.endswith(' X') else (255, 255, 255)
                d.text((8 + j * 290, 26 + i * 22), cell, fill=col, font=f)
        rows.append(tab)
        sheet = Image.new('RGB', (TW * 6, sum(r.height for r in rows)), (0, 0, 0)); y = 0
        for r in rows: sheet.paste(r, (0, y)); y += r.height
        sheet.save(a.out, quality=90)
    print(f'compare: wrote {a.out}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
