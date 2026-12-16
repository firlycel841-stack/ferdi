#!/usr/bin/env python3
"""V9.4 QC on the FINAL MP4 (or any video): temporal texture flicker / Z-fighting / shimmer detector.

  python3 flicker.py out/title.mp4 [--out out/flicker] [--threshold 18] [--min-pixels 40] [--min-run 3] [--json]

Why temporal: when the camera pushes in or a character moves, a Z-fighting surface (two faces at the same depth) or a
shimmering texture changes pattern from frame to frame. Real motion is monotonic (a pixel goes dark -> darker ->
dark, or an edge sweeps across it); flicker is a FLIP-FLOP: pixel t differs from BOTH neighbours (t-1 and t+1) in
the SAME direction while those two neighbours agree with each other. The detector looks only at that signature, so
camera moves, character motion, fades, smoke wipes and subtitle pop-ins (all monotonic) are not flagged.

Pipeline: ffmpeg decodes the video at its own frame rate (all frames, 60 fps for V9.3 output) to grey 360 px wide
(area-averaged: kills compression noise, keeps real flicker), hard cuts are skipped (frame-difference spike),
flip-flop pixels are counted per frame, and a clip FAILS when >= --min-run consecutive frames each have >=
--min-pixels flip-flop pixels (default 3 frames = 50 ms at 60 fps).

Limits (be honest in the report): a Z-fighting surface under a completely static camera and static scene produces a
STABLE pattern and no temporal flicker - the static audit and depth probe in tools/zfight.mjs cover that case, and
this tool covers moving shots and aliasing shimmer. Run both.
With burned-in subtitles run it with --mask-subs (found in the V9.7 test: subtitle card swaps are flip-flop pixels; the band 0.60-0.80 H is then not
covered by this tool - tools/zfight.mjs checks the whole frame before the final render).
Exit code 0 = PASS, 1 = FAIL, 2 = error. Writes an annotated JPG per failing run to --out.
"""
import argparse, json, os, subprocess, sys
import numpy as np

W = 360


def probe(src):
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate,nb_read_frames',
                        '-of', 'json', src], capture_output=True, text=True)
    s = json.loads(r.stdout)['streams'][0]
    n, d = s['r_frame_rate'].split('/'); return int(s['width']), int(s['height']), float(n) / float(d)


def frames(src, w, h):
    H = max(2, round(h * W / w)); H -= H % 2
    cmd = ['ffmpeg', '-v', 'error', '-i', src, '-vf', f'scale={W}:{H}:flags=area,format=gray', '-f', 'rawvideo', '-pix_fmt', 'gray', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    size = W * H
    while True:
        buf = p.stdout.read(size)
        if len(buf) < size: break
        yield np.frombuffer(buf, np.uint8).reshape(H, W).astype(np.int16)
    p.wait()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src'); ap.add_argument('--out', default='out/flicker')
    ap.add_argument('--threshold', type=int, default=18, help='min luma step (0-255) of the flip-flop at 360 px width')
    ap.add_argument('--min-pixels', type=int, default=40, help='flip-flop pixels per frame that count as flicker')
    ap.add_argument('--min-run', type=int, default=3, help='consecutive flickering frames that fail the clip')
    ap.add_argument('--cut', type=float, default=14.0, help='mean abs frame difference that marks a hard cut (skipped)')
    ap.add_argument('--mask-subs', action='store_true', help='V9.7: ignore the subtitle band (rows 0.60-0.80 H). Use it when subtitles are burned in: a card swap (old card fading out while the next one pops in) is a legitimate flip-flop that otherwise FAILS every video with subtitles')
    ap.add_argument('--json', action='store_true')
    a = ap.parse_args()
    if not os.path.exists(a.src): print(f'ERROR: file not found: {a.src}'); sys.exit(2)
    try: w, h, fps = probe(a.src)
    except Exception as e: print(f'ERROR: ffprobe failed: {e}'); sys.exit(2)
    prev2 = prev1 = None; idx = 0; rows = []   # rows: (frame_index_of_middle, flip_pixels, mask)
    keep = {}
    for cur in frames(a.src, w, h):
        if prev2 is not None:
            d01 = np.abs(prev1 - prev2).mean(); d12 = np.abs(cur - prev1).mean()
            if d01 < a.cut and d12 < a.cut:
                a_ = prev1 - prev2; b_ = prev1 - cur   # middle frame vs both neighbours
                same = (a_ * b_ > 0) & (np.minimum(np.abs(a_), np.abs(b_)) >= a.threshold)
                agree = np.abs(cur - prev2) <= 0.5 * np.minimum(np.abs(a_), np.abs(b_))
                m = same & agree
                if a.mask_subs: m[int(0.60 * m.shape[0]):int(0.80 * m.shape[0]), :] = False
                n = int(m.sum()); rows.append((idx - 1, n))
                if n >= a.min_pixels: keep[idx - 1] = (prev1.copy(), m)
            else: rows.append((idx - 1, 0))
        prev2, prev1 = prev1, cur; idx += 1
    if idx < 3: print('ERROR: fewer than 3 frames decoded'); sys.exit(2)
    flag = [n >= a.min_pixels for _, n in rows]; runs = []; i = 0
    while i < len(rows):
        if flag[i]:
            j = i
            while j + 1 < len(rows) and flag[j + 1]: j += 1
            if j - i + 1 >= a.min_run: runs.append((rows[i][0], rows[j][0], max(n for _, n in rows[i:j + 1])))
            i = j + 1
        else: i += 1
    os.makedirs(a.out, exist_ok=True)
    try:
        from PIL import Image
        for s, e, peak in runs[:20]:
            f = max((k for k in range(s, e + 1) if k in keep), key=lambda k: int(keep[k][1].sum()))
            g, m = keep[f]; rgb = np.stack([g, g, g], -1).clip(0, 255).astype(np.uint8)
            ys, xs = np.nonzero(m); rgb[m] = (255, 0, 51)
            Image.fromarray(rgb).resize((W * 2, rgb.shape[0] * 2), Image.NEAREST).save(os.path.join(a.out, f'flicker_f{f:04d}.jpg'), quality=88)
    except ImportError: pass
    res = {'frames': idx, 'fps': fps, 'flicker_frames': int(sum(flag)), 'runs': [{'start_frame': s, 'end_frame': e, 'start_s': round(s / fps, 2), 'end_s': round(e / fps, 2), 'peak_pixels': p} for s, e, p in runs],
           'threshold': a.threshold, 'min_pixels': a.min_pixels, 'min_run': a.min_run, 'pass': not runs}
    if a.json: print(json.dumps(res, indent=1))
    else:
        print(f'frames={idx} fps={fps:g} flicker-frames={res["flicker_frames"]} failing-runs={len(runs)}')
        for r in res['runs'][:30]: print(f'  FLICKER frames {r["start_frame"]}-{r["end_frame"]} ({r["start_s"]}-{r["end_s"]} s), peak {r["peak_pixels"]} px  -> {a.out}')
        print('RESULT: ' + ('PASS - no texture flicker / Z-fighting detected in motion' if not runs else 'FAIL - flicker found: locate the surface at that time (zfight.mjs), fix, re-render those frames'))
    sys.exit(0 if not runs else 1)


if __name__ == '__main__':
    main()
