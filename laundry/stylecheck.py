#!/usr/bin/env python3
"""stylecheck.py — V9.2 check of a render against the reference videos: COLOUR + TEXTURE + FRAMING + CHARACTER SHAPE.

Usage:
  python kit/tools/stylecheck.py final.mp4 --fps 2    # video: 2 frames/second (recommended: framing needs samples)
  python kit/tools/stylecheck.py frames_folder/       # or a folder of PNG/JPG frames
  python kit/tools/stylecheck.py final.mp4 --fps 2 --json
  python kit/tools/stylecheck.py final.mp4 --no-shape # colour + texture only (fast; no framing, no shape)

TEXTURE and FRAMING (V9.2) are explained at TEXTURE_TARGETS / FRAMING_TARGETS below (six references A-F).

COLOUR (V7.2), per frame (subtitle band 62-84 % of the height ignored), averaged over non-flashback frames
(flashback = grayscale OR warm sepia: >92 % of coloured pixels orange/yellow and saturation < 0.32;
HEURISTIC: on the refs it also skips ~2 warm non-flashback frames per video (stained wall, end fade); harmless for the averages):
  luma / sat                     mean brightness / saturation 0..1
  dominant                       largest hue-family share (red/pink, orange/yellow, green, blue/cyan, purple)
  cool                           green + blue/cyan + purple share

SHAPE (kit/tools/charshape.py), relative to the head diameter d of every detected character:
  outline   ink thickness of the head outline
  (leg      NOT reported in V9: the detector was built for the old thin black legs; on the three references it
            returned 0.04-0.07 d for legs that are visibly ~0.15 d thick, i.e. it measures the wrong feature)
  body      body width at mid-torso (INFO only: children and costumes vary; not part of PASS)
A shape metric with fewer than 3 samples is reported as SKIP (not enough characters seen) and the result
is INCOMPLETE, never PASS. The detector is heuristic: always also look at compare.py's sheet.

Targets were measured on the three V9 reference videos A/B/C (1 frame/s each) — see references/VIDEO-STYLE-ANALYSIS.md.
Exit code 0 = everything measured passes, 1 = a metric fails or shape is incomplete, 2 = input error.
Needs Pillow + numpy (pip install pillow numpy) and, for a video, ffmpeg on PATH.
"""
import argparse, json, os, shutil, subprocess, sys, tempfile

try:
    from PIL import Image
except ImportError:
    sys.exit('stylecheck: Pillow is missing - run: pip install pillow')

# Colour targets (V9.2): range spanned by all SIX references (2 fps, flashbacks skipped) plus a small margin.
#   A "Ibu yang Anaknya Pulang Lewat Atap":   luma 0.538 sat 0.288 dominant 0.402 cool 0.397 (bright day)
#   B "Ibu Kos yang Tahu Jam Pulang ...":     luma 0.395 sat 0.318 dominant 0.424 cool 0.528 (mostly night)
#   C "Empat Puluh Tahun Berbuah ...":        luma 0.484 sat 0.409 dominant 0.543 cool 0.323 (warm morning)
#   D "Wali Kelas ... Menoleh ke Jendela":    luma 0.525 sat 0.410 dominant 0.745 cool 0.168 (warm classroom)
#   E "Pasar ... Caping Tiap Jam Lima Sore":  luma 0.408 sat 0.550 dominant 0.411 cool 0.202 (saturated market)
#   F "Gang ... Membawa Kantong Kresek":      luma 0.417 sat 0.521 dominant 0.441 cool 0.282 (saturated alley)
# The V9.0 limits (sat <= 0.44, dominant <= 0.62, cool >= 0.22) came from A/B/C only and failed D, E and F.
TARGETS = {
    'luma':     (0.37, 0.58),
    'sat':      (0.24, 0.58),
    'dominant': (0.00, 0.78),
    'cool':     (0.15, 1.00),
}
# Shape target (median over detected characters): V9 puppets have a very thick dark silhouette ink.
#   references: outline/d A 0.048, B 0.060, C 0.043  (old V8.2.2 toon models ~0.035 = too thin for V9)
SHAPE_TARGETS = {
    'outline': (0.038, 0.065),
}
SHAPE_INFO = {'body': (0.68, 0.90)}   # 'leg' is no longer reported: on the refs it gave 0.04-0.07 for visibly ~0.15 d legs (wrong feature)

# V9.2 TEXTURE targets (360x640 luma, subtitle band 58-82 % masked, median over frames). Measured on SIX references
# (A/B/C + D "Wali Kelas ... Jendela", E "Pasar ... Caping", F "Gang ... Kresek") vs the three V9.0 results:
#   flat  = share of 8x8 blocks with luma std < 1.2   refs 22.3-51.3 %   results 57.8-67.2 %
#   fine  = mean |L - blur3x3| on non-edge pixels      refs 0.84-1.41     results 0.51-0.61
#   edges = share of pixels with gradient > 18        refs 6.9-10.1 %    results 3.97-5.40 %
#   colors= distinct 5-bit colours                     refs 1255-2420     results 733-1028
#   (refs = this script at --fps 2; results = first measurement of the three V9.0 videos)
# Limits = the weakest reference value with a small margin, so every reference passes and every V9.0 result fails.
TEXTURE_TARGETS = {'flat': (0.0, 0.56), 'fine': (0.75, 9.9), 'edges': (0.062, 1.0), 'colors': (1150, 99999)}
# V9.2 FRAMING targets (largest detected head per frame; close-up = head diameter >= 0.20 H; eye = centre + 0.08 d):
#   close_eye   median eye line of close-ups / H     refs 0.413-0.494   results 0.485-0.536
#   huge        heads larger than 0.42 H (too tight)  refs 0.0-7.8 %     results 9.1-22.2 %
#   face_sub    close-ups whose face overlaps the subtitle band 0.64-0.76 H   refs 0-18.8 %   results 1.9-36.7 %
FRAMING_TARGETS = {'close_eye': (0.30, 0.50), 'huge': (0.0, 0.085), 'face_sub': (0.0, 0.22)}


def texture_measure(path):
    import numpy as np
    im = Image.open(path).convert('RGB'); im = im.resize((360, max(1, round(im.height * 360 / im.width))), Image.BICUBIC)
    a = np.asarray(im).astype(np.float32); H, W = a.shape[:2]
    L = a[..., 0] * 0.299 + a[..., 1] * 0.587 + a[..., 2] * 0.114
    keep = np.ones((H, W), bool); keep[int(0.58 * H):int(0.82 * H)] = False
    gy, gx = np.gradient(L); edge = np.hypot(gx, gy) > 18
    p = np.pad(L, 1, mode='edge'); b3 = sum(p[i:i + H, j:j + W] for i in range(3) for j in range(3)) / 9
    Hb, Wb = H // 8, W // 8; blocks = L[:Hb * 8, :Wb * 8].reshape(Hb, 8, Wb, 8).std(axis=(1, 3)); kb = keep[:Hb * 8:8, :Wb * 8:8]
    q = (a[keep] // 8).astype(np.int32)
    return {'flat': float((blocks[kb] < 1.2).mean()), 'fine': float(np.abs(L - b3)[keep & ~edge].mean()),
            'edges': float(edge[keep].mean()), 'colors': int(len(np.unique(q[:, 0] * 1024 + q[:, 1] * 32 + q[:, 2])))}


def framing_measure(files):
    """largest head per frame -> close-up eye line, too-tight share, subtitle-on-face share"""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import charshape as CS
    import numpy as np
    F = []
    for f in files:
        _, a = CS.load(f, 360); H = a.shape[0]
        hs = [h for h in CS.heads(a, rmin=10, rmax=170, step=2) if not (0.60 * H < h['y'] < 0.86 * H and h['r'] < 25)]
        if not hs: continue
        h = max(hs, key=lambda h: h['r']); y, d = h['y'] / H, 2 * h['r'] / H
        F.append({'y': y, 'd': d, 'on_sub': y + 0.25 * d > 0.64 and y - 0.25 * d < 0.76})
    close = [f for f in F if f['d'] >= 0.20]
    out = {'n': len(F), 'n_close': len(close)}
    out['close_eye'] = round(float(np.median([f['y'] + 0.08 * f['d'] for f in close])), 3) if len(close) >= 5 else None
    out['huge'] = round(float(np.mean([f['d'] > 0.42 for f in F])), 3) if len(F) >= 5 else None
    out['face_sub'] = round(float(np.mean([f['on_sub'] for f in close])), 3) if len(close) >= 5 else None
    return out
FAMILIES = ['red/pink', 'orange/yellow', 'green', 'blue/cyan', 'purple']


def family(h):  # h in degrees
    if h < 20 or h >= 330: return 0
    if h < 65: return 1
    if h < 170: return 2
    if h < 260: return 3
    return 4


def measure(path):
    im = Image.open(path).convert('RGB')
    w = 180; im = im.resize((w, max(1, round(im.height * w / im.width))))
    hsv = im.convert('HSV'); lum = im.convert('L')
    H = hsv.height; y0, y1 = int(H * 0.62), int(H * 0.84)
    hp, lp = hsv.load(), lum.load()
    n = 0; ls = ss = 0.0; fam = [0] * 5; col = 0
    for y in range(H):
        if y0 <= y < y1: continue
        for x in range(w):
            h, s, v = hp[x, y]; n += 1; ls += lp[x, y]; ss += s
            if s > 46 and v > 38:
                fam[family(h * 360 / 256)] += 1; col += 1
    shares = [f / col if col else 0 for f in fam]
    return {'luma': ls / n / 255, 'sat': ss / n / 255, 'hues': shares,
            'dominant': max(shares), 'cool': shares[2] + shares[3] + shares[4]}


def is_flashback(r):
    """grayscale, or warm sepia (V9 flashback): nearly all coloured pixels orange/yellow at low saturation"""
    return r['sat'] < 0.06 or (r['hues'][1] > 0.92 and r['sat'] < 0.32)


def frames_from(src, fps, tmp, width=720):   # fps = SAMPLES per second, not the video's FPS. Frames are shrunk to width 720 so the thresholds
                                              # (measured on 720x1280 references) stay valid for 1080x1920 output (V9.3).
    if os.path.isdir(src):
        return sorted(os.path.join(src, f) for f in os.listdir(src) if f.lower().endswith(('.png', '.jpg', '.jpeg')))
    if not shutil.which('ffmpeg'):
        sys.exit('stylecheck: ffmpeg not found on PATH')
    # V9.7: landscape (long video, 1920x1080) is normalised to HEIGHT 1280 (= the height of a 720-wide 9:16 frame) because every
    # threshold is a ratio of the frame height (head size d/H, eye line y/H, subtitle band) and the pixel scale of the references.
    p = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', src], capture_output=True, text=True)
    try: sw, sh = (int(x) for x in p.stdout.strip().split(',')[:2])
    except ValueError: sw, sh = 0, 1
    sc = f'scale=-2:{round(width * 16 / 9)}' if sw > sh else f'scale={width}:-2'
    subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-vf', f'fps={fps},{sc}', os.path.join(tmp, 'f%04d.png')], check=True)
    return sorted(os.path.join(tmp, f) for f in os.listdir(tmp))


def shape_measure(files, progress=True):
    """returns (per-character list, summary {metric: {median, n, ...}})"""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import charshape as CS
    import numpy as np
    chars = []
    for i, f in enumerate(files):
        _, a = CS.load(f, 360); _, b = CS.load(f, 720)
        if is_flashback(measure(f)): continue  # flashback (sepia/grayscale): skin test cannot work
        for h in CS.heads(a):
            m = CS.measure_head(b, h, 2); m.update(frame=os.path.basename(f), x=h['x'] * 2, y=h['y'] * 2, r=h['r'] * 2, hood=h['hood'], score=h['score'])
            chars.append(m)
        if progress and (i + 1) % 10 == 0: print(f'  shape: {i + 1}/{len(files)} frames, {len(chars)} characters', file=sys.stderr)
    summ = {}
    for k in list(SHAPE_TARGETS) + list(SHAPE_INFO):
        v = [c[k] for c in chars if k in c]
        summ[k] = {'n': len(v), 'median': round(float(np.median(v)), 4) if v else None,
                   'p25': round(float(np.percentile(v, 25)), 4) if v else None, 'p75': round(float(np.percentile(v, 75)), 4) if v else None}
    return chars, summ


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('src'); ap.add_argument('--fps', type=float, default=1.0); ap.add_argument('--json', action='store_true')
    ap.add_argument('--no-shape', action='store_true', help='colour/brightness only')
    a = ap.parse_args()
    if not os.path.exists(a.src):
        print(f'stylecheck: not found: {a.src}', file=sys.stderr); return 2
    with tempfile.TemporaryDirectory() as tmp:
        files = frames_from(a.src, a.fps, tmp)
        if not files:
            print('stylecheck: no frames', file=sys.stderr); return 2
        rows = [measure(f) for f in files]
        tex = [texture_measure(f) for f, r in zip(files, rows) if not is_flashback(r)]
        shape = None if a.no_shape else shape_measure(files, progress=not a.json)
        fr = None if a.no_shape else framing_measure(files)
    colour = [r for r in rows if not is_flashback(r)]
    if not colour:
        print('stylecheck: every frame looks like a flashback (sepia/grayscale)', file=sys.stderr); return 2
    import numpy as np
    tres = {}
    for k, (lo, hi) in TEXTURE_TARGETS.items():
        v = float(np.median([t[k] for t in tex])); tres[k] = {'value': round(v, 4), 'target': (lo, hi), 'status': 'PASS' if lo <= v <= hi else 'FAIL'}
    fres = {}
    if fr:
        for k, (lo, hi) in FRAMING_TARGETS.items():
            v = fr[k]; fres[k] = {'value': v, 'target': (lo, hi), 'status': 'SKIP' if v is None else ('PASS' if lo <= v <= hi else 'FAIL')}
    ok_tex = all(v['status'] == 'PASS' for v in tres.values())
    ok_frame = all(v['status'] == 'PASS' for v in fres.values()) if fres else None
    frame_skip = any(v['status'] == 'SKIP' for v in fres.values())
    avg = {k: sum(r[k] for r in colour) / len(colour) for k in ('luma', 'sat')}
    avg['hues'] = [sum(r['hues'][i] for r in colour) / len(colour) for i in range(5)]
    avg['dominant'] = max(avg['hues']); avg['cool'] = sum(avg['hues'][2:])
    res = {k: {'value': round(avg[k], 3), 'target': TARGETS[k], 'pass': TARGETS[k][0] <= avg[k] <= TARGETS[k][1]} for k in TARGETS}
    ok_colour = all(v['pass'] for v in res.values())
    sres = {}; ok_shape = None; incomplete = False
    if shape:
        chars, summ = shape
        for k, (lo, hi) in SHAPE_TARGETS.items():
            s = summ[k]
            if s['n'] < 3: sres[k] = {**s, 'target': (lo, hi), 'status': 'SKIP'}; incomplete = True
            else: sres[k] = {**s, 'target': (lo, hi), 'status': 'PASS' if lo <= s['median'] <= hi else 'FAIL'}
        for k, (lo, hi) in SHAPE_INFO.items():
            s = summ[k]; sres[k] = {**s, 'target': (lo, hi), 'status': 'INFO'}
        ok_shape = all(v['status'] == 'PASS' for k, v in sres.items() if k in SHAPE_TARGETS)
    ok = ok_colour and ok_tex and (ok_shape is None or ok_shape) and (ok_frame is None or ok_frame)
    any_fail = any(v['status'] == 'FAIL' for v in list(sres.values()) + list(fres.values()))
    verdict = 'PASS' if ok else ('INCOMPLETE' if ok_colour and ok_tex and (incomplete or frame_skip) and not any_fail else 'FAIL')
    if a.json:
        print(json.dumps({'frames': len(rows), 'flashback_frames': len(rows) - len(colour), 'metrics': res,
                          'hues': dict(zip(FAMILIES, [round(x, 3) for x in avg['hues']])), 'texture': tres,
                          'framing': fres or None, 'heads': fr,
                          'shape': sres or None, 'characters': len(shape[0]) if shape else None, 'result': verdict}, indent=2))
    else:
        print(f'frames: {len(rows)} (flashback sepia/grayscale skipped: {len(rows) - len(colour)})')
        labels = {'luma': 'brightness', 'sat': 'saturation', 'dominant': 'dominant hue share', 'cool': 'cool accent share'}
        for k, v in res.items():
            print(f"  {'PASS' if v['pass'] else 'FAIL'}  {labels[k]:<20} {v['value']:.3f}   target {v['target'][0]:.2f}-{v['target'][1]:.2f}")
        print('  hue families: ' + ', '.join(f'{n} {x:.0%}' for n, x in zip(FAMILIES, avg['hues'])))
        tl = {'flat': 'flat blocks share', 'fine': 'fine detail', 'edges': 'edge pixels share', 'colors': 'distinct colours'}
        th = {'flat': 'too many perfectly flat areas: use textured materials (mat surface, room grunge, TEX tiles/paving/planks)',
              'fine': 'surfaces too smooth: keep the detail maps on (mat surface default grain), textured floors/walls',
              'edges': 'too few lines: tile grout, plank seams, set ink (INK.on), props/set dressing',
              'colors': 'palette too poor: per-tile/per-brick shades, more props and set dressing'}
        print('texture (V9.2):')
        for k, v in tres.items():
            print(f"  {v['status']:<4}  {tl[k]:<20} {v['value']:.3f}   target {v['target'][0]}-{v['target'][1]}")
            if v['status'] == 'FAIL': print('        hint: ' + th[k])
        if fres:
            print(f"framing (V9.2): heads found in {fr['n']} frames, close-ups {fr['n_close']}")
            fl = {'close_eye': 'close-up eye line', 'huge': 'heads > 0.42 H', 'face_sub': 'subtitle on face'}
            fh = {'close_eye': 'eyes too low in close-ups: use S.frameShot(actor, "close") (eye line 0.44 H)',
                  'huge': 'shots too tight: use frameShot sizes close/medium; ecu at most 2 per video',
                  'face_sub': 'subtitle covers faces: raise the eyes (frameShot) or use a wider size'}
            for k, v in fres.items():
                val = '  -  ' if v['value'] is None else f"{v['value']:.3f}"
                print(f"  {v['status']:<4}  {fl[k]:<20} {val}   target {v['target'][0]}-{v['target'][1]}")
                if v['status'] == 'FAIL': print('        hint: ' + fh[k])
        if shape:
            print(f'characters measured: {len(shape[0])} (hooded: {sum(c["hood"] for c in shape[0])})')
            sl = {'outline': 'head outline / d', 'leg': 'leg thickness / d', 'body': 'body width / d'}
            for k, v in sres.items():
                val = f"{v['median']:.3f}" if v['median'] is not None else '  -  '
                print(f"  {v['status']:<4}  {sl[k]:<20} {val}   target {v['target'][0]:.3f}-{v['target'][1]:.3f}   (n={v['n']})")
            hints = {'outline': ('silhouette ink too thin: raise OUT in puppet2d.js (or the puppet is drawn too small/far)', 'ink too thick: lower OUT in puppet2d.js')}
            for k, v in sres.items():
                if v['status'] == 'FAIL':
                    print('  hint: ' + (hints[k][0] if v['median'] < v['target'][0] else hints[k][1]))
        msg = {'PASS': 'PASS - colour, texture, framing and character shape are inside the reference range (still check compare.py sheet by eye)',
               'INCOMPLETE': 'INCOMPLETE - colour and texture pass, but too few characters/close-ups were measurable; check compare.py sheet by eye',
               'FAIL': 'FAIL - fix the failing items before the final render'}[verdict]
        if not shape and verdict == 'PASS': msg = 'PASS - colour/brightness only (shape not checked: --no-shape)'
        print('RESULT: ' + msg)
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
