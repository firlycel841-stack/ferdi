"""charshape.py - character SHAPE measurements (V9: only `outline` is a pass/fail metric) on rendered frames (used by stylecheck.py and compare.py).

No OpenCV needed (numpy + Pillow). How it works:
  1. heads(): finds character heads = round ink rings (Hough voting along the ink-edge normals at 360 px width)
     whose centre is face-coloured; flags hooded heads (hood outline, or face opening inside a second ring).
  2. measure_head(): at 720 px width, measures relative to the head diameter d:
       outline  ink thickness of the head ring (left/right sides, hair sits on top)
       leg      median width of thin dark leg strokes 1.45-2.25 d below the head centre (built for the OLD thin black legs;
                not reported by stylecheck V9 - unreliable on the V9 puppets' thick coloured legs)
       body     width between the innermost ink pair at mid-torso (not for hoods; informational)
Heuristic: it can miss heads (tiny heads in wide shots, heavy occlusion) and needs >= 3 samples per metric.
"""
import numpy as np
from PIL import Image, ImageDraw

DARK = 52  # luma threshold for ink (ink #2a1513 ~ 27, hair #3a3d44 ~ 60)


def load(path, w):
    im = Image.open(path).convert('RGB')
    if im.width > im.height:   # V9.7 landscape (long video): scale to the HEIGHT a 9:16 frame of width w would have (h = w * 16/9), so head sizes in px match the references
        h = round(w * 16 / 9); im = im.resize((round(im.width * h / im.height), h), Image.BILINEAR)
    else:
        im = im.resize((w, round(im.height * w / im.width)), Image.BILINEAR)
    a = np.asarray(im).astype(np.float32)
    return im, a


def luma(a): return a[..., 0] * 0.299 + a[..., 1] * 0.587 + a[..., 2] * 0.114


def hsv(a):
    r, g, b = a[..., 0] / 255, a[..., 1] / 255, a[..., 2] / 255
    mx = np.maximum(np.maximum(r, g), b); mn = np.minimum(np.minimum(r, g), b); d = mx - mn + 1e-6
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    s = np.where(mx > 0, (mx - mn) / (mx + 1e-6), 0)
    return h, s, mx


def boundary(m):
    p = np.pad(m, 1, constant_values=False)
    nb = p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]
    return m & ~nb


def heads(a, rmin=14, rmax=178, step=1, nang=None):
    H, W = a.shape[:2]; L = luma(a); dark = L < DARK
    # gradient of a blurred dark mask: each boundary point votes along its normal (both directions)
    f = dark.astype(np.float32); p = np.pad(f, 2, mode='edge'); f = sum(p[i:i + H, j:j + W] for i in range(5) for j in range(5)) / 25
    gy, gx = np.gradient(f); g = np.hypot(gx, gy)
    ys, xs = np.nonzero(boundary(dark) & (g > 0.05))
    nx, ny = gx[ys, xs] / g[ys, xs], gy[ys, xs] / g[ys, xs]
    h_, s_, v_ = hsv(a)
    cands = []
    for r in range(rmin, rmax, step):
        cx = np.concatenate([xs + r * nx, xs - r * nx]).round().astype(int); cy = np.concatenate([ys + r * ny, ys - r * ny]).round().astype(int)
        ok = (cx >= 0) & (cx < W) & (cy >= 0) & (cy < H)
        q = max(2, round(0.1 * r)); Wq, Hq = W // q + 1, H // q + 1
        acc = np.bincount((cy[ok] // q * Wq + cx[ok] // q), minlength=Hq * Wq).reshape(Hq, Wq).astype(np.float32)
        p = np.pad(acc, 1); acc = sum(p[i:i + Hq, j:j + Wq] for i in range(2) for j in range(2)) / (2 * np.pi * r)
        yy, xx = np.nonzero(acc > 0.3)
        if not len(yy): continue
        order = np.argsort(-acc[yy, xx])[:20]
        for i in order: cands.append((float(acc[yy[i], xx[i]]), int(xx[i] * q), int(yy[i] * q), r))
    cands.sort(reverse=True)
    out = []; ang = np.linspace(0, 2 * np.pi, 72, endpoint=False); ca, sa = np.cos(ang), np.sin(ang)

    def ring(x, y, r):  # share of 72 rays with an ink pixel within r +- t
        t = max(2, int(0.07 * r)); rr = np.arange(r - t, r + t + 1)
        px = np.round(x + rr[None] * ca[:, None]).astype(int); py = np.round(y + rr[None] * sa[:, None]).astype(int)
        ok = (px >= 0) & (px < W) & (py >= 0) & (py < H)
        hit = np.zeros(px.shape, bool); hit[ok] = dark[py[ok], px[ok]]
        return hit.any(1).mean()
    for sc, x0, y0, r0 in cands[:120]:
        if any((x0 - o['x']) ** 2 + (y0 - o['y']) ** 2 < (max(r0, o['r']) * 0.9) ** 2 for o in out): continue
        q = max(2, round(0.1 * r0)); best = (-1, x0, y0, r0)
        for dx in range(-q, 2 * q + 1, max(1, q // 2)):
            for dy in range(-q, 2 * q + 1, max(1, q // 2)):
                for dr in (-4, -2, 0, 2, 4):
                    c_ = ring(x0 + dx, y0 + dy, r0 + dr)
                    if c_ > best[0]: best = (c_, x0 + dx, y0 + dy, r0 + dr)
        cov, x, y, r = best
        if cov < 0.62 or r < rmin: continue
        if any((x - o['x']) ** 2 + (y - o['y']) ** 2 < (max(r, o['r']) * 0.9) ** 2 for o in out): continue
        # interior (lower face band 0.2..0.65 r below centre, avoiding hair on top): mostly skin, not dark
        yy, xx = np.mgrid[-r:r + 1, -r:r + 1]; m = (xx ** 2 + (yy - 0.12 * r) ** 2 < (0.45 * r) ** 2)
        py, px = (yy[m] + y), (xx[m] + x); ok = (py >= 0) & (py < H) & (px >= 0) & (px < W)
        if ok.mean() < 0.8: continue
        py, px = py[ok], px[ok]
        dfrac = dark[py, px].mean()
        hh, ss, vv = h_[py, px], s_[py, px], v_[py, px]
        skin = (((hh < 50) | (hh > 340)) & (ss > 0.18) & (ss < 0.85) & (vv > 0.2) & (vv < 0.95)).mean()
        if dfrac > 0.35 or skin < 0.45: continue
        if 0.60 * H < y < 0.86 * H and r < 25: continue  # subtitle letters
        # hood? (a) the sides just inside the ring are not face-coloured (ring = hood outline), or
        #       (b) a second concentric ink ring sits outside (ring = face opening inside a hood)
        face = np.median(a[py, px], axis=0)
        aa = np.radians(np.r_[-20:21:5, 160:201:5]); rr = np.linspace(0.8 * r, 0.92 * r, 4)
        px2 = np.clip(np.round(x + rr[None] * np.cos(aa)[:, None]).astype(int), 0, W - 1); py2 = np.clip(np.round(y + rr[None] * np.sin(aa)[:, None]).astype(int), 0, H - 1)
        cloth = (np.linalg.norm(a[py2, px2] - face, axis=-1) > 55).mean()
        outer = max(ring(x, y, int(r * f_)) for f_ in (1.2, 1.3, 1.4, 1.5))
        out.append({'x': x, 'y': y, 'r': r, 'score': round(sc, 2), 'cov': round(cov, 2), 'skin': round(float(skin), 2), 'hood': bool(cloth > 0.5 or outer > 0.6)})
    return out


def runs(row):
    """(start, length) of True runs"""
    d = np.diff(np.concatenate([[0], row.astype(np.int8), [0]]))
    st = np.nonzero(d == 1)[0]; en = np.nonzero(d == -1)[0]
    return list(zip(st, en - st))


def measure_head(a, hd, k):
    """k = scale factor from detection resolution to measurement resolution"""
    H, W = a.shape[:2]; dark = luma(a) < DARK
    x, y, r = hd['x'] * k, hd['y'] * k, hd['r'] * k; d = 2 * r; res = {'d': round(d, 1)}
    # outline thickness on the upper-side half of the head ring (angles -160..-20 deg, i.e. top half)
    ts = []
    for ang in np.radians(np.r_[-35:36:7, 145:216:7]):  # left/right sides of the head (hair sits on top)
        seq = []; rr_ = np.arange(r * 0.85, r * 1.15, 0.5)
        for rr in rr_:
            px, py = int(round(x + rr * np.cos(ang))), int(round(y + rr * np.sin(ang)))
            seq.append(bool(0 <= px < W and 0 <= py < H and dark[py, px]))
        rs = runs(np.array(seq))
        if rs:  # the run closest to the fitted radius
            st, ln = min(rs, key=lambda q: abs(rr_[min(len(rr_) - 1, q[0] + q[1] // 2)] - r))
            if ln * 0.5 < 0.1 * d: ts.append(ln * 0.5)
    if len(ts) >= 6: res['outline'] = float(np.median(ts)) / d
    # legs: dark vertical strokes below the body, x within +-0.6 d
    if hd.get('hood'): return res  # hood/drape hides the body; long skirts hide legs
    y0, y1 = int(y + 1.45 * d), int(min(H, y + 2.25 * d)); x0, x1 = int(max(0, x - 0.6 * d)), int(min(W, x + 0.6 * d))
    rows = [yy for yy in range(y0, y1) if not (0.64 * H < yy < 0.80 * H)]  # skip the subtitle band
    if len(rows) > 0.25 * d and x1 - x0 > 4:
        lens = []; rows_with = 0
        for yy in rows:
            rl = [ln for st, ln in runs(dark[yy, x0:x1]) if 1 <= ln <= 0.2 * d]
            if rl: rows_with += 1; lens += rl
        if rows_with > 0.5 * len(rows) and lens: res['leg'] = float(np.median(lens)) / d
    # body width at mid torso (1.25 d from the top = y + 0.75 d): outermost dark runs that pair symmetrically
    ws = []
    for yy in range(int(y + 0.65 * d), int(y + 0.95 * d)):
        if yy >= H: break
        rl = runs(dark[yy, int(max(0, x - 0.75 * d)):int(min(W, x + 0.75 * d))]); off = int(max(0, x - 0.75 * d))
        L = [st + off + ln / 2 for st, ln in rl if st + off + ln / 2 < x - 0.15 * d]
        R = [st + off + ln / 2 for st, ln in rl if st + off + ln / 2 > x + 0.15 * d]
        L = [v for v in L if v < x - 0.22 * d]; R = [v for v in R if v > x + 0.22 * d]
        if L and R:
            l, rr_ = max(L), min(R)  # innermost ink pair = the body outline (arms hang outside it)
            if abs((x - l) - (rr_ - x)) < 0.15 * d and 0.4 < (rr_ - l) / d < 1.0: ws.append((rr_ - l) / d)
    if len(ws) > 5: res['body'] = float(np.median(ws))
    return res
