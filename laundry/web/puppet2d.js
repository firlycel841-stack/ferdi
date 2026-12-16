// puppet2d.js — V9 character painter (pure Canvas 2D, no Three.js). Measured from the three V9 reference videos
// (references/VIDEO-STYLE-ANALYSIS.md, references/CHARACTER-SPEC-V9.md). The reference characters are 2D VECTOR
// PUPPETS standing in 3D sets: one very thick dark silhouette ink, thinner inner part lines, flat colours with ONE
// soft cel shadow tone (light from the upper left), a big round head, small brown nose, black oval eyes with one
// white glint, thick rounded brows, pink blush, ears, glossy hair band, a rounded-rectangle body, thick tube arms
// with skin mitten hands, short thick legs with dark rounded shoes.
//   import { drawPuppet, puppetBox, CAST_EXAMPLES } from './puppet2d.js';
//   const box = puppetBox(spec);                       // {w, h, top} in d (d = head diameter)
//   drawPuppet(ctx, spec, pose, { k: 300, ox: cx, oy: topY });   // k = px per d, (ox, oy) = centre/top of the drawing
// pose: { face: { eyes, brows: [tilt, raise], mouth }, expr, armL, armR, view: 'front'|'q'|'back', dir: 1|-1,
//         look: [x, y], prop, propHand: 'L'|'R', sweat, tears, walk }
// Unit d = head diameter. x to the viewer's right, y down from the top of the head circle.

export const INK = '#1d1a1f';
export const OUT = 0.042;   // silhouette ink width per side (d)  — reference 0.043-0.060 d (stylecheck heuristic)
export const LINE = 0.022;  // inner part lines (d)
export const ARM_W = 0.17;  // arm tube thickness (d)

// body plans (d from the top of the head circle; man measured on refs A 0:17 and C 0:12, total ~2.3 d)
export const BUILD = {
  man:   { total: 2.30, bodyTop: 0.90, bodyBot: 1.80, wTop: 0.80, wBot: 0.84, shoulderY: 1.02, legW: 0.21, legGap: 0.03 },
  woman: { total: 2.26, bodyTop: 0.90, bodyBot: 1.72, wTop: 0.76, wBot: 0.84, shoulderY: 1.02, legW: 0.19, legGap: 0.03 },
  child: { total: 2.06, bodyTop: 0.88, bodyBot: 1.58, wTop: 0.70, wBot: 0.74, shoulderY: 0.98, legW: 0.18, legGap: 0.03 },
  elder: { total: 2.22, bodyTop: 0.90, bodyBot: 1.72, wTop: 0.76, wBot: 0.84, shoulderY: 1.02, legW: 0.19, legGap: 0.03 },
};

// arm poses: [elbow, hand] offsets from the shoulder in d; x OUTWARD (+) / toward the centre (-), y down (+)
export const ARM_POSES = {
  down:    [[0.06, 0.36], [0.07, 0.70]],
  hip:     [[0.30, 0.28], [0.03, 0.56]],
  clasp:   [[0.08, 0.36], [-0.27, 0.56]],   // hands together in front of the belly (ref A 0:05)
  hold:    [[0.05, 0.36], [-0.22, 0.46]],   // forearm forward, carrying (bucket, basket)
  point:   [[0.30, 0.10], [0.62, 0.06]],
  wave:    [[0.30, -0.02], [0.34, -0.38]],
  up:      [[0.14, -0.32], [0.18, -0.66]],
  open:    [[0.30, 0.16], [0.58, 0.00]],    // arms spread (ref A 1:13)
  chin:    [[0.10, 0.36], [-0.20, -0.06]],
  mouth:   [[0.10, 0.34], [-0.30, -0.22]],  // hand over the mouth (holding back a laugh, ref A 0:19)
  eyes:    [[0.12, 0.30], [-0.24, -0.42]],  // hand over the eyes / rubbing an eye (ref B 0:53)
  scratch: [[0.34, -0.10], [0.12, -0.52]],
  cross:   [[0.06, 0.32], [-0.44, 0.34]],
  phone:   [[0.06, 0.34], [-0.20, 0.20]],
  ear:     [[0.30, 0.10], [0.06, -0.28]],
};

// expression shortcuts (compose freely with face: {...}; nothing = calm neutral)
export const EXPR = {
  neutral:   { eyes: 'open', brows: [0, 0], mouth: 'line' },
  smile:     { eyes: 'open', brows: [0, 0.01], mouth: 'smile' },
  happy:     { eyes: 'closed', brows: [-0.02, 0.02], mouth: 'grin' },
  laugh:     { eyes: 'happy', brows: [-0.03, 0.03], mouth: 'open' },
  sad:       { eyes: 'open', brows: [-0.07, 0.02], mouth: 'frown' },
  worried:   { eyes: 'open', brows: [-0.06, 0.03], mouth: 'wavy' },
  surprised: { eyes: 'wide', brows: [-0.02, 0.05], mouth: 'o' },
  shock:     { eyes: 'wide', brows: [-0.04, 0.06], mouth: 'shout' },
  angry:     { eyes: 'open', brows: [0.08, -0.01], mouth: 'frown' },
  suspicious:{ eyes: 'lidded', brows: [0.04, 0], mouth: 'line' },
  smug:      { eyes: 'lidded', brows: [0.02, 0.01], mouth: 'smirk' },
  shout:     { eyes: 'squint', brows: [0.07, 0], mouth: 'shout' },
  sleepy:    { eyes: 'closed', brows: [-0.02, -0.01], mouth: 'line' },
  talk:      { eyes: 'open', brows: [0, 0.01], mouth: 'open' },
};

// ---------- colour helpers ----------
function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export function shade(hex, f) { // f < 0 darker, f > 0 lighter
  const c = hex2rgb(hex).map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f));
  return '#' + c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
}

// ---------- path helpers (all in d units; the context is already scaled) ----------
function rrect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); }
function trap(g, cx, y0, y1, w0, w1, r) { // rounded trapezoid, width w0 at y0, w1 at y1
  const p = [[cx - w0 / 2, y0], [cx + w0 / 2, y0], [cx + w1 / 2, y1], [cx - w1 / 2, y1]];
  g.beginPath(); g.moveTo(cx, y0);
  for (let i = 1; i <= 4; i++) { const a = p[i % 4], b = p[(i + 1) % 4]; g.arcTo(a[0], a[1], b[0], b[1], r); }
  g.closePath();
}
let PX = 300; // px per d of the current drawing (for blur radii)
function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); }
function ell(g, x, y, rx, ry, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); }

/** fill the current path + soft cel shadow (light from the upper left) + inner line */
function paint(g, path, color, { shadow = 'right', line = LINE, pattern = null, gloss = 0 } = {}) {
  path(); g.fillStyle = color; g.fill();
  g.save(); path(); g.clip();
  if (pattern) pattern(g);
  if (shadow) { // one soft darker tone, like the references
    g.fillStyle = 'rgba(40,20,30,0.13)'; g.filter = 'none';
    if (shadow === 'right') { g.beginPath(); g.rect(0.12, -9, 9, 18); g.fill(); }
    else if (shadow.circle) { const [x, y, r] = shadow.circle; g.beginPath(); g.rect(-9, -9, 18, 18); g.arc(x, y, r, 0, Math.PI * 2, true); g.fill('evenodd'); }
  }
  if (gloss) { g.fillStyle = `rgba(255,255,255,${gloss})`; g.beginPath(); g.ellipse(-0.18, -0.25, 0.32, 0.16, -0.5, 0, Math.PI * 2); g.fill(); }
  g.restore();
  if (line) { path(); g.lineWidth = line; g.strokeStyle = INK; g.stroke(); }
}
function ink(g, path) { path(); g.lineWidth = OUT * 2; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke(); g.fillStyle = INK; g.fill(); }

// ---------- patterns ----------
const PATTERNS = {
  plaid: (c) => (g) => { g.globalAlpha = 0.55; g.fillStyle = c; for (let x = -2; x < 2; x += 0.16) g.fillRect(x, -9, 0.045, 18); for (let y = -1; y < 4; y += 0.16) g.fillRect(-9, y, 18, 0.045); g.globalAlpha = 1; },
  checker: (c) => (g) => { g.fillStyle = c; for (let y = 0; y < 4; y += 0.15) for (let x = -1.5; x < 1.5; x += 0.15) if ((Math.round(x / 0.15) + Math.round(y / 0.15)) % 2 === 0) g.fillRect(x + 0.03, y + 0.03, 0.075, 0.075); },
  batik: (c) => (g) => { g.strokeStyle = c; g.lineWidth = 0.022; for (let y = 0; y < 4; y += 0.17) for (let x = -1.5; x < 1.5; x += 0.17) { g.beginPath(); g.ellipse(x, y, 0.05, 0.03, 0, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.ellipse(x + 0.085, y + 0.085, 0.03, 0.05, 0, 0, Math.PI * 2); g.stroke(); } },
  stripes: (c) => (g) => { g.fillStyle = c; for (let y = 0; y < 4; y += 0.1) g.fillRect(-9, y, 18, 0.04); },
  vstripes: (c) => (g) => { g.fillStyle = c; for (let x = -1.5; x < 1.5; x += 0.12) g.fillRect(x, -9, 0.05, 18); },
  dots: (c) => (g) => { g.fillStyle = c; let i = 0; for (let y = 0; y < 4; y += 0.12) for (let x = -1.5 + (i++ % 2) * 0.06; x < 1.5; x += 0.12) { g.beginPath(); g.arc(x, y, 0.018, 0, 7); g.fill(); } },
  flowers: (c) => (g) => { let i = 0; for (let y = 0; y < 4; y += 0.16) for (let x = -1.5 + (i++ % 2) * 0.08; x < 1.5; x += 0.16) { g.fillStyle = c; for (let q = 0; q < 5; q++) { const a = q * 1.2566; g.beginPath(); g.arc(x + Math.cos(a) * 0.02, y + Math.sin(a) * 0.02, 0.014, 0, 7); g.fill(); } g.fillStyle = '#f0c04c'; g.beginPath(); g.arc(x, y, 0.009, 0, 7); g.fill(); } },
};
const pat = (spec) => (spec?.pattern && PATTERNS[spec.pattern] ? PATTERNS[spec.pattern](spec.patternColor ?? shade(spec.color ?? '#888', -0.3)) : null);

/** bounding box of a character in d: width, height, top offset (hood/peci/bun stick out above the head circle) */
export function puppetBox(spec) {
  const B = BUILD[spec.build ?? 'man'];
  const hw = spec.headwear?.type;
  const top = hw === 'hijab' ? 0.45 : hw === 'caping' ? 0.5 : hw === 'peci' ? 0.14 : spec.hair === 'bun' ? 0.24 : 0.04;
  return { w: 2.3, h: B.total * (spec.scale ?? 1) + top + 0.12, top };
}

// ---------- the character ----------
export function drawPuppet(g, spec, pose = {}, { k = 300, ox = 0, oy = 0, shadow = false } = {}) {
  const build = spec.build ?? 'man', B = BUILD[build];
  const view = pose.view ?? 'front', dir = pose.dir ?? 1, back = view === 'back', q = view === 'q';
  const skin = spec.skin ?? '#c98a5c', hw = spec.headwear?.type, hij = hw === 'hijab';
  const top = spec.top ?? { kind: 'tee', color: '#e8e4dc' }, bottom = spec.bottom ?? { kind: 'pants', color: '#4a6a9a' };
  const sleeves = spec.sleeves ?? (top.kind === 'tee' ? 'short' : 'long');
  const sleeveCol = top.sleeveColor ?? top.color ?? '#ddd';
  const walk = pose.walk ?? null, bob = walk == null ? 0 : Math.abs(Math.sin(walk)) * 0.025;
  const s = spec.scale ?? 1;

  PX = k * s;
  g.save();
  g.translate(ox, oy); g.scale(k * s, k * s);
  if (q && dir < 0) g.scale(-1, 1); // three-quarter facing left = mirrored
  g.lineCap = 'round'; g.lineJoin = 'round';

  if (shadow) { g.fillStyle = 'rgba(30,20,25,0.28)'; ell(g, 0, B.total - 0.02, 0.55, 0.09); g.fill(); }
  g.translate(0, -bob);

  // ---------- geometry ----------
  const hc = { x: q ? 0.02 : 0, y: 0.5 };                // head centre
  const bodyCx = 0, y0 = B.bodyTop, y1 = B.bodyBot;
  const longBottom = bottom.kind === 'sarong' || bottom.kind === 'skirt' || top.kind === 'dress';
  const bodyPath = () => trap(g, bodyCx, y0, y1, B.wTop * (q ? 0.94 : 1), B.wBot * (q ? 0.94 : 1), 0.13);
  const sx = B.wTop / 2 - 0.05;
  const shoulders = { L: [-sx, B.shoulderY], R: [sx, B.shoulderY] };
  const arm = (side) => { // returns polyline [shoulder, elbow, hand]
    const name = side === 'L' ? (pose.armL ?? 'down') : (pose.armR ?? 'down');
    const [e, h] = ARM_POSES[name] ?? ARM_POSES.down, sg = side === 'L' ? -1 : 1, [x, y] = shoulders[side];
    const sw = walk == null ? 0 : Math.sin(walk + (side === 'L' ? 0 : Math.PI)) * 0.05;
    return { name, pts: [[x, y], [x + sg * e[0] + sw * 0.3, y + e[1]], [x + sg * h[0] + sw, y + h[1]]] };
  };
  const A = { L: arm('L'), R: arm('R') };
  const legY = y1 - 0.08, footY = B.total;
  const legs = [-1, 1].map((sg, i) => { const lift = walk == null ? 0 : Math.max(0, Math.sin(walk + i * Math.PI)) * 0.07; return { x: sg * (B.legW / 2 + B.legGap / 2), lift }; });
  const handFront = (a) => a.pts[2][1] < B.shoulderY - 0.05 || ['clasp', 'hold', 'cross', 'phone', 'chin', 'mouth', 'eyes'].includes(a.name);
  // in 3/4 view the far arm (viewer's left after mirroring) goes behind the body
  const farArm = q ? A.L : null;

  const armPath = (a) => () => { g.beginPath(); g.moveTo(...a.pts[0]); g.lineTo(...a.pts[1]); g.lineTo(...a.pts[2]); };
  const handPath = (a) => () => { const [hx, hy] = a.pts[2], [ex, ey] = a.pts[1]; const ang = Math.atan2(hy - ey, hx - ex) - Math.PI / 2; g.beginPath(); g.ellipse(hx + Math.cos(ang + Math.PI / 2) * 0.03, hy + Math.sin(ang + Math.PI / 2) * 0.03, 0.1, 0.115, ang, 0, Math.PI * 2); };
  const headPath = () => circle(g, hc.x, hc.y, 0.5);
  const hoodPath = () => { // bell-shaped hood (refs A/C): round top, near-straight sides, flat rounded bottom
    const L = spec.headwear.long ? 0.78 : 0.56, w = 0.74, cx = hc.x;
    g.beginPath(); g.moveTo(cx - w, hc.y + L - 0.12); g.lineTo(cx - w + 0.04, hc.y - 0.15);
    g.bezierCurveTo(cx - w + 0.06, hc.y - 1.02, cx + w - 0.06, hc.y - 1.02, cx + w - 0.04, hc.y - 0.15);
    g.lineTo(cx + w, hc.y + L - 0.12); g.quadraticCurveTo(cx + w, hc.y + L, cx + w - 0.12, hc.y + L);
    g.lineTo(cx - w + 0.12, hc.y + L); g.quadraticCurveTo(cx - w, hc.y + L, cx - w, hc.y + L - 0.12); g.closePath();
  };
  const bottomPath = () => longBottom ? trap(g, 0, Math.min(y1 - 0.22, 1.55), footY - 0.08, B.wBot * 0.96, B.wBot * 0.98, 0.06) : null;

  // ---------- pass 1: silhouette ink ----------
  const limbInk = (a) => { armPath(a)(); g.lineWidth = ARM_W + OUT * 2; g.strokeStyle = INK; g.stroke(); ink(g, handPath(a)); };
  legs.forEach((l) => ink(g, () => rrect(g, l.x - B.legW / 2, legY - l.lift, B.legW, footY - legY - 0.08, 0.05)));
  legs.forEach((l) => ink(g, () => rrect(g, l.x - 0.13 + 0.02, footY - 0.15 - l.lift, 0.27, 0.15, 0.07)));
  if (longBottom) ink(g, bottomPath);
  ink(g, bodyPath); limbInk(A.L); limbInk(A.R);
  if (hij) ink(g, hoodPath); else ink(g, headPath);
  if (!hij && !back && !q) { ink(g, () => circle(g, hc.x - 0.5, hc.y + 0.08, 0.1)); ink(g, () => circle(g, hc.x + 0.5, hc.y + 0.08, 0.1)); }
  if (!hij && q && !back) ink(g, () => circle(g, hc.x - 0.46, hc.y + 0.08, 0.1));
  if (hw === 'peci') ink(g, pecPath(g, hc)); if (hw === 'caping') ink(g, capingPath(g, hc));
  if (spec.hair === 'bun' && !hij) ink(g, () => circle(g, hc.x + (back ? 0 : 0), hc.y - 0.6, 0.17));

  // ---------- pass 2: colour, back to front ----------
  const drawArm = (a) => {
    const col = sleeves === 'long' ? sleeveCol : skin;
    armPath(a)(); g.lineWidth = ARM_W; g.strokeStyle = col; g.stroke();
    g.save(); g.translate(0.04, 0); armPath(a)(); g.lineWidth = ARM_W * 0.42; g.strokeStyle = 'rgba(40,20,30,0.10)'; g.stroke(); g.restore(); // cel shadow on the right half
    if (sleeves === 'short') { // puff sleeve over the upper arm (ref A 0:17)
      const [p0, p1] = a.pts, mx = p0[0] + (p1[0] - p0[0]) * 0.55, my = p0[1] + (p1[1] - p0[1]) * 0.55;
      g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(mx, my); g.lineWidth = ARM_W * 1.32 + LINE * 2; g.strokeStyle = INK; g.stroke();
      g.lineWidth = ARM_W * 1.32; g.strokeStyle = sleeveCol; g.stroke();
    }
    if (sleeves === 'long') { const [hx, hy] = a.pts[2], [ex, ey] = a.pts[1], t = 0.8; g.beginPath(); g.moveTo(ex + (hx - ex) * t - 0.07, ey + (hy - ey) * t); g.lineTo(ex + (hx - ex) * t + 0.07, ey + (hy - ey) * t); g.lineWidth = LINE; g.strokeStyle = INK; g.stroke(); }
    paint(g, handPath(a), skin, { shadow: null });
    const [hx, hy] = a.pts[2]; g.beginPath(); g.moveTo(hx - 0.02, hy + 0.02); g.lineTo(hx - 0.02, hy + 0.08); g.moveTo(hx + 0.03, hy + 0.03); g.lineTo(hx + 0.03, hy + 0.08); g.lineWidth = LINE * 0.8; g.strokeStyle = shade(skin, -0.45); g.stroke(); // finger marks
  };
  if (farArm && !back) drawArm(farArm);
  legs.forEach((l) => {
    paint(g, () => rrect(g, l.x - B.legW / 2, legY - l.lift, B.legW, footY - legY - 0.08, 0.05), bottom.kind === 'shorts' ? skin : (bottom.legColor ?? bottom.color ?? '#4a6a9a'));
    paint(g, () => rrect(g, l.x - 0.13 + 0.02, footY - 0.15 - l.lift, 0.27, 0.15, 0.07), spec.shoes ?? '#4a3028', { shadow: null, gloss: 0.18 });
  });
  if (bottom.kind === 'shorts') legs.forEach((l) => paint(g, () => rrect(g, l.x - B.legW / 2 - 0.02, legY - 0.02, B.legW + 0.04, 0.2, 0.04), bottom.color ?? '#3c5a8a'));
  if (longBottom) paint(g, bottomPath, top.kind === 'dress' ? top.color : bottom.color ?? '#7a5a3a', { pattern: pat(top.kind === 'dress' ? top : bottom) });
  paint(g, bodyPath, top.color ?? '#ddd', { pattern: pat(top) });
  // clothing details
  if (!back) {
    if (top.kind === 'kebaya' || top.kind === 'shirt') { g.beginPath(); g.moveTo(-0.1, y0 + 0.02); g.lineTo(0, y0 + 0.2); g.lineTo(0.1, y0 + 0.02); g.lineWidth = LINE; g.strokeStyle = INK; g.stroke(); }
    if (top.buttons) for (let i = 0; i < top.buttons; i++) { paint(g, () => circle(g, 0, y0 + 0.28 + i * 0.12, 0.028), top.buttonColor ?? shade(top.color, 0.5), { shadow: null, line: LINE * 0.7 }); }
    if (top.apron) paint(g, () => rrect(g, -0.22, y0 + 0.3, 0.44, y1 - y0 - 0.28, 0.06), top.apron, { shadow: null });
    if (top.pocket) paint(g, () => rrect(g, 0.08, y0 + 0.26, 0.16, 0.14, 0.03), top.color, { shadow: null });
    // two soft fold lines (refs: sweaters/shirts show curved folds)
    g.beginPath(); g.moveTo(-0.12, y1 - 0.25); g.quadraticCurveTo(-0.02, y1 - 0.18, 0.1, y1 - 0.24); g.lineWidth = LINE * 0.7; g.strokeStyle = 'rgba(30,20,30,0.35)'; g.stroke();
  }
  if (!back) { [A.L, A.R].forEach((a) => { if (a !== farArm && !handFront(a)) drawArm(a); }); }
  else { [A.L, A.R].forEach((a) => drawArm(a)); }

  // ---------- head ----------
  drawHead(g, spec, pose, hc, { skin, hij, hw, back, q });

  if (!back) [A.L, A.R].forEach((a) => { if (a !== farArm && handFront(a)) drawArm(a); });

  // ---------- prop ----------
  if (pose.prop && !back) {
    const a = (pose.propHand ?? 'R') === 'L' ? A.L : A.R; const [hx, hy] = a.pts[2];
    if (typeof pose.prop === 'function') pose.prop(g, { x: hx, y: hy, INK, LINE, paint, shade });
    else drawProp(g, pose.prop, hx, hy);
  }
  g.restore();
}

function pecPath(g, hc) { return () => { const y0 = hc.y - 0.64, y1 = hc.y - 0.16; trap(g, hc.x, y0, y1, 0.8, 0.9, 0.08); }; }
function capingPath(g, hc) { return () => { g.beginPath(); g.moveTo(hc.x - 0.85, hc.y - 0.22); g.lineTo(hc.x, hc.y - 1.0); g.lineTo(hc.x + 0.85, hc.y - 0.22); g.quadraticCurveTo(hc.x, hc.y - 0.12, hc.x - 0.85, hc.y - 0.22); g.closePath(); }; }

function drawHead(g, spec, pose, hc, { skin, hij, hw, back, q }) {
  const hairCol = spec.hairColor ?? (spec.grayHair ? '#c4c4ca' : '#1f1d22');
  const headShadow = { circle: [hc.x - 0.07, hc.y - 0.11, 0.53] };   // lit disc offset to the upper left -> shadow crescent lower right
  if (hij) {
    const hood = spec.headwear.color ?? '#8a5a3a';
    const hoodPath = () => { const L = spec.headwear.long ? 0.78 : 0.56, w = 0.74, cx = hc.x; g.beginPath(); g.moveTo(cx - w, hc.y + L - 0.12); g.lineTo(cx - w + 0.04, hc.y - 0.15); g.bezierCurveTo(cx - w + 0.06, hc.y - 1.02, cx + w - 0.06, hc.y - 1.02, cx + w - 0.04, hc.y - 0.15); g.lineTo(cx + w, hc.y + L - 0.12); g.quadraticCurveTo(cx + w, hc.y + L, cx + w - 0.12, hc.y + L); g.lineTo(cx - w + 0.12, hc.y + L); g.quadraticCurveTo(cx - w, hc.y + L, cx - w, hc.y + L - 0.12); g.closePath(); };
    paint(g, hoodPath, hood, { shadow: { circle: [hc.x - 0.12, hc.y - 0.2, 0.78] }, gloss: 0.16, line: 0 });
    if (back) { circle(g, hc.x, hc.y, 0.47); g.lineWidth = LINE; g.strokeStyle = INK; g.stroke(); return; } // ref C 0:56 (ring still visible from behind)
    const fx = q ? 0.1 : 0;
    paint(g, () => circle(g, hc.x + fx, hc.y, 0.47), skin, { shadow: { circle: [hc.x + fx - 0.07, hc.y - 0.1, 0.5] } });
    g.lineWidth = LINE * 1.2; circle(g, hc.x + fx, hc.y, 0.47); g.strokeStyle = INK; g.stroke();
    if (spec.headwear.brooch !== false) paint(g, () => circle(g, hc.x + fx, hc.y + 0.5, 0.035), spec.headwear.brooch ?? '#e8b830', { shadow: null, line: LINE * 0.8 });
    drawFace(g, spec, pose, { x: hc.x + fx, y: hc.y }, 0.94, skin, q);
    return;
  }
  // ears (behind the head, front/3-4 only)
  const ear = (x) => { paint(g, () => circle(g, x, hc.y + 0.08, 0.1), skin, { shadow: null }); g.beginPath(); g.arc(x, hc.y + 0.08, 0.045, -1, 1.6); g.lineWidth = LINE * 0.8; g.strokeStyle = shade(skin, -0.4); g.stroke(); };
  if (!back && !q) { ear(hc.x - 0.5); ear(hc.x + 0.5); }
  if (!back && q) ear(hc.x - 0.46);
  paint(g, () => circle(g, hc.x, hc.y, 0.5), skin, { shadow: headShadow });
  // hair
  const hair = spec.hair ?? (spec.build === 'elder' ? 'bun' : 'short');
  if (hair !== 'bald' && hair !== 'none') {
    g.save(); circle(g, hc.x, hc.y, 0.5); g.clip();
    g.fillStyle = hairCol;
    if (back) { g.fillRect(-2, -2, 4, 4); }
    else {
      // hairline ~0.3 d below the top of the head in the middle, down to ear level at the sides (refs A 0:17, B 0:26)
      const mid = hair === 'short' ? -0.2 : -0.16, sideY = hair === 'long' ? 0.32 : 0.02, cx = hc.x + (q ? 0.1 : 0);
      g.beginPath(); g.moveTo(hc.x - 0.6, hc.y + sideY); g.lineTo(hc.x - 0.44, hc.y + sideY);
      g.bezierCurveTo(hc.x - 0.42, hc.y - 0.12, cx - 0.2, hc.y + mid, cx, hc.y + mid);
      g.bezierCurveTo(cx + 0.2, hc.y + mid, hc.x + 0.42, hc.y - 0.12, hc.x + 0.44, hc.y + sideY);
      g.lineTo(hc.x + 0.6, hc.y + sideY); g.lineTo(hc.x + 0.6, hc.y - 0.7); g.lineTo(hc.x - 0.6, hc.y - 0.7); g.closePath(); g.fill();
      // sideburns (refs: short dark bars beside the eyes)
      [-1, 1].forEach((sg) => { if (q && sg < 0) return; g.fillRect(hc.x + sg * 0.42 - 0.025, hc.y - 0.02, 0.05, 0.15); });
      if (hair === 'bun' || hair === 'ponytail') { g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 0.015; g.beginPath(); g.moveTo(hc.x, hc.y - 0.5); g.lineTo(hc.x, hc.y - 0.18); g.stroke(); }
    }
    // glossy band (refs: a light rounded strip across the top of the hair)
    g.fillStyle = 'rgba(255,255,255,0.22)'; rrect(g, hc.x - 0.26, hc.y - 0.44, 0.52, 0.07, 0.035); g.fill();
    g.restore();
    circle(g, hc.x, hc.y, 0.5); g.lineWidth = LINE; g.strokeStyle = INK; g.stroke();
    if (hair === 'bun') paint(g, () => circle(g, hc.x, hc.y - 0.6, 0.17), spec.grayHair ? '#c8c8cc' : hairCol, { shadow: null, gloss: 0.1 });
    if (hair === 'ponytail' && !back) { paint(g, () => ell(g, hc.x - 0.5, hc.y - 0.05, 0.14, 0.26, 0.5), hairCol, { shadow: null }); paint(g, () => circle(g, hc.x - 0.4, hc.y - 0.22, 0.04), spec.hairTie ?? '#d9573a', { shadow: null, line: LINE * 0.6 }); }
    if (hair === 'long' && !back) { /* long hair falls behind the shoulders: drawn as side panels */ }
  }
  if (spec.grayHair && hw === 'peci') { g.save(); circle(g, hc.x, hc.y, 0.5); g.clip(); g.fillStyle = '#c8c8cc'; [-1, 1].forEach((sg) => { g.beginPath(); g.ellipse(hc.x + sg * 0.45, hc.y - 0.05, 0.08, 0.2, 0, 0, 7); g.fill(); }); g.restore(); }
  if (hw === 'peci') { paint(g, pecPath(g, hc), spec.headwear.color ?? '#1e1c22', { shadow: null, gloss: 0 }); g.fillStyle = 'rgba(255,255,255,0.18)'; rrect(g, hc.x - 0.3, hc.y - 0.6, 0.6, 0.05, 0.025); g.fill(); }
  if (hw === 'caping') paint(g, capingPath(g, hc), spec.headwear.color ?? '#e8c98a', { shadow: null });
  if (hw === 'cap') { paint(g, () => { g.beginPath(); g.arc(hc.x, hc.y - 0.05, 0.5, Math.PI, 0); g.closePath(); }, spec.headwear.color ?? '#2f8f4e', { shadow: null }); if (!back) paint(g, () => ell(g, hc.x + 0.25, hc.y - 0.06, 0.32, 0.06), spec.headwear.color ?? '#2f8f4e', { shadow: null }); }
  if (!back) drawFace(g, spec, pose, { x: hc.x + (q ? 0.12 : 0), y: hc.y }, 1, skin, q);
}

function drawFace(g, spec, pose, c, s, skin, q) {
  const F = { ...EXPR.neutral, ...(pose.expr ? EXPR[pose.expr] : {}), ...(pose.face ?? {}) };
  const [lx, ly] = pose.look ?? [0, 0];
  const ex = 0.14 * s, ey = c.y + 0.08 * s, brY = c.y - 0.1 * s + (F.brows?.[1] ? -F.brows[1] : 0);
  const near = q ? 1.08 : 1, far = q ? 0.82 : 1;
  // blush
  if (spec.blush !== false) { g.save(); g.filter = `blur(${(PX * 0.02).toFixed(1)}px)`; g.fillStyle = 'rgba(240,130,130,0.30)'; [-1, 1].forEach((sg) => { ell(g, c.x + sg * 0.27 * s, c.y + 0.24 * s, 0.075 * s, 0.045 * s); g.fill(); }); g.restore(); }
  // eyes
  [-1, 1].forEach((sg) => {
    const sc = sg < 0 ? far : near, x = c.x + sg * ex * (q ? 0.95 : 1), y = ey;
    const w = 0.055 * s * sc, h = 0.068 * s;
    g.fillStyle = INK; g.strokeStyle = INK; g.lineWidth = 0.035 * s;
    switch (F.eyes) {
      case 'wide': paint(g, () => ell(g, x, y, w * 1.45, h * 1.3), '#ffffff', { shadow: null, line: LINE }); circle(g, x + lx * 0.03, y + ly * 0.03, w * 0.7); g.fillStyle = INK; g.fill(); circle(g, x + lx * 0.03 + w * 0.25, y - h * 0.25, w * 0.22); g.fillStyle = '#fff'; g.fill(); break;
      case 'happy': g.beginPath(); g.arc(x, y + h * 0.4, w * 1.1, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); break;
      case 'closed': g.beginPath(); g.moveTo(x - w * 1.2, y + h * 0.1); g.quadraticCurveTo(x, y + h * 0.5, x + w * 1.2, y + h * 0.1); g.stroke(); break;
      case 'squint': g.beginPath(); g.moveTo(x - sg * w, y - h * 0.6); g.lineTo(x + sg * w, y); g.lineTo(x - sg * w, y + h * 0.6); g.stroke(); break;
      case 'lidded': g.save(); g.beginPath(); g.rect(x - w * 2, y - h * 0.45, w * 4, h * 3); g.clip(); ell(g, x + lx * 0.02, y, w, h); g.fill(); g.restore(); g.beginPath(); g.moveTo(x - w * 1.4, y - h * 0.45); g.lineTo(x + w * 1.4, y - h * 0.45); g.lineWidth = 0.03 * s; g.stroke(); circle(g, x + w * 0.3, y - h * 0.05, w * 0.3); g.fillStyle = '#fff'; g.fill(); break;
      case 'dots': circle(g, x, y, w * 0.5); g.fill(); break;
      default: ell(g, x + lx * 0.02, y + ly * 0.02, w, h); g.fill(); circle(g, x + lx * 0.02 + w * 0.32, y + ly * 0.02 - h * 0.36, w * 0.36); g.fillStyle = '#fff'; g.fill();
    }
  });
  // brows: thick rounded bars, tilt > 0 = inner ends down (angry), < 0 = inner ends up (sad/worried)
  const [tilt, raise] = F.brows ?? [0, 0];
  [-1, 1].forEach((sg) => {
    const sc = sg < 0 ? far : near, xi = c.x + sg * 0.05 * s, xo = c.x + sg * 0.25 * s * sc;
    g.beginPath(); g.moveTo(xi, brY + tilt * s); g.quadraticCurveTo((xi + xo) / 2, brY - 0.04 * s, xo, brY + 0.01 * s - tilt * 0.3 * s);
    g.lineWidth = 0.058 * s; g.strokeStyle = spec.browColor ?? INK; g.stroke();
  });
  // nose: small brown curve (refs: every adult has one)
  const nx = c.x + (q ? 0.06 : 0);
  g.beginPath(); g.arc(nx, c.y + 0.2 * s, 0.035 * s, 0.2, Math.PI - 0.2); g.lineWidth = 0.025 * s; g.strokeStyle = shade(skin, -0.42); g.stroke();
  // mustache
  if (spec.mustache) { g.beginPath(); g.moveTo(c.x - 0.13 * s, c.y + 0.31 * s); g.quadraticCurveTo(c.x, c.y + 0.23 * s, c.x + 0.13 * s, c.y + 0.31 * s); g.lineWidth = 0.04 * s; g.strokeStyle = spec.grayHair ? '#7a7a80' : INK; g.stroke(); }
  // mouth
  const my = c.y + 0.33 * s, mw = (F.mouthW ?? 0.09) * s, mouthCol = '#3a1f1c';
  g.lineWidth = 0.03 * s; g.strokeStyle = mouthCol; g.fillStyle = mouthCol;
  switch (F.mouth) {
    case 'smile': g.beginPath(); g.moveTo(c.x - mw, my - 0.02 * s); g.quadraticCurveTo(c.x, my + 0.06 * s, c.x + mw, my - 0.02 * s); g.stroke(); break;
    case 'grin': case 'open': { const o = F.mouth === 'open'; g.beginPath(); g.moveTo(c.x - mw * 1.3, my - 0.03 * s); g.quadraticCurveTo(c.x, my + (o ? 0.13 : 0.1) * s, c.x + mw * 1.3, my - 0.03 * s); g.closePath(); g.fill();
      g.save(); g.clip(); g.fillStyle = '#ffffff'; g.fillRect(c.x - mw * 1.4, my - 0.04 * s, mw * 2.8, 0.035 * s); if (o) { g.fillStyle = '#c0504a'; ell(g, c.x, my + 0.08 * s, mw * 0.6, 0.035 * s); g.fill(); } g.restore(); break; }
    case 'o': ell(g, c.x, my + 0.01 * s, 0.035 * s, 0.045 * s); g.fill(); break;
    case 'shout': ell(g, c.x, my + 0.02 * s, 0.06 * s, 0.07 * s); g.fill(); g.fillStyle = '#c0504a'; ell(g, c.x, my + 0.05 * s, 0.035 * s, 0.025 * s); g.fill(); break;
    case 'frown': g.beginPath(); g.moveTo(c.x - mw, my + 0.03 * s); g.quadraticCurveTo(c.x, my - 0.04 * s, c.x + mw, my + 0.03 * s); g.stroke(); break;
    case 'wavy': g.beginPath(); g.moveTo(c.x - mw, my); g.quadraticCurveTo(c.x - mw / 2, my - 0.03 * s, c.x, my); g.quadraticCurveTo(c.x + mw / 2, my + 0.03 * s, c.x + mw, my); g.stroke(); break;
    case 'smirk': g.beginPath(); g.moveTo(c.x - mw, my + 0.01 * s); g.quadraticCurveTo(c.x + mw * 0.3, my + 0.03 * s, c.x + mw, my - 0.04 * s); g.stroke(); break;
    case 'none': break;
    default: g.beginPath(); g.moveTo(c.x - mw * 0.8, my); g.lineTo(c.x + mw * 0.8, my); g.lineWidth = 0.034 * s; g.stroke(); // line
  }
  if (pose.sweat) { [[0.36, -0.12], [0.42, 0.02]].forEach(([dx, dy]) => paint(g, () => { const x = c.x + dx * s, y = c.y + dy * s; g.beginPath(); g.moveTo(x, y - 0.06 * s); g.quadraticCurveTo(x + 0.04 * s, y + 0.01 * s, x, y + 0.03 * s); g.quadraticCurveTo(x - 0.04 * s, y + 0.01 * s, x, y - 0.06 * s); }, '#bfe6f6', { shadow: null, line: LINE * 0.6 })); }
  if (pose.tears) { [-1, 1].forEach((sg) => paint(g, () => ell(g, c.x + sg * 0.15 * s, ey + 0.11 * s, 0.022 * s, 0.05 * s), '#9fd3f0', { shadow: null, line: LINE * 0.5 })); }
}

function drawProp(g, kind, x, y) {
  const P = (path, col, o) => paint(g, path, col, { shadow: 'right', line: LINE, ...o });
  if (kind === 'phone') { ink(g, () => rrect(g, x - 0.07, y - 0.2, 0.14, 0.24, 0.03)); P(() => rrect(g, x - 0.07, y - 0.2, 0.14, 0.24, 0.03), '#f4f2ee'); P(() => rrect(g, x - 0.05, y - 0.18, 0.1, 0.17, 0.015), '#3c4660', { shadow: null, line: 0 }); }
  if (kind === 'cup') { ink(g, () => rrect(g, x - 0.1, y - 0.22, 0.2, 0.22, 0.03)); P(() => rrect(g, x - 0.1, y - 0.22, 0.2, 0.22, 0.03), '#f6f4f0'); g.beginPath(); g.arc(x + 0.12, y - 0.12, 0.05, -1.5, 1.5); g.lineWidth = 0.03; g.strokeStyle = INK; g.stroke(); }
  if (kind === 'bucket') { const p = () => trap(g, x + 0.12, y - 0.12, y + 0.26, 0.5, 0.4, 0.05); ink(g, p); P(() => circle(g, x + 0.04, y - 0.12, 0.13), '#f4f2ee', { shadow: null }); P(() => circle(g, x + 0.2, y - 0.13, 0.11), '#5aa0a8', { shadow: null }); P(p, '#5b86b8'); }
  if (kind === 'paper') { ink(g, () => rrect(g, x - 0.16, y - 0.28, 0.32, 0.28, 0.02)); P(() => rrect(g, x - 0.16, y - 0.28, 0.32, 0.28, 0.02), '#f8f4e8', { shadow: null }); }
  if (kind === 'bag') { ink(g, () => rrect(g, x - 0.16, y, 0.32, 0.3, 0.06)); P(() => rrect(g, x - 0.16, y, 0.32, 0.3, 0.06), '#c47a3a'); }
}

/** example casts in the measured reference style — the costumes are FREE per story; only the drawing style is locked */
export const CAST_EXAMPLES = {
  ibuKerudung: { build: 'woman', skin: '#c98a5c', headwear: { type: 'hijab', color: '#8f5a36' }, top: { kind: 'blouse', color: '#b8763e', pattern: 'batik', patternColor: '#f0c070' }, sleeves: 'long', bottom: { kind: 'skirt', color: '#d9a35a', pattern: 'checker', patternColor: '#9a5a30' } },
  ibuMuda: { build: 'woman', skin: '#c98a5c', headwear: { type: 'hijab', color: '#f0a43a', long: true }, top: { kind: 'blouse', color: '#6cc0c8' }, sleeves: 'long', bottom: { kind: 'skirt', color: '#6a4a30', pattern: 'stripes', patternColor: '#e0b060' } },
  bapakPeci: { build: 'man', skin: '#c88b5e', headwear: { type: 'peci' }, grayHair: true, mustache: true, top: { kind: 'shirt', color: '#efe4d2' }, sleeves: 'long', bottom: { kind: 'sarong', color: '#8fb0d8', pattern: 'checker', patternColor: '#4a6aa0' } },
  ibuKos: { build: 'woman', skin: '#cd8c5a', hair: 'bun', hairColor: '#3a3a40', top: { kind: 'blouse', color: '#7cc8cc', pattern: 'plaid', patternColor: '#d88c6a' }, sleeves: 'short', bottom: { kind: 'skirt', color: '#7cc0c0' } },
  pemuda: { build: 'man', skin: '#c98a5c', hair: 'short', top: { kind: 'sweater', color: '#8a8c92' }, sleeves: 'long', bottom: { kind: 'pants', color: '#4a6a9a' }, shoes: '#f2f2f2' },
  anakKos: { build: 'child', skin: '#c98a5c', hair: 'short', top: { kind: 'tee', color: '#f2c93a' }, bottom: { kind: 'pants', color: '#4a6a9a' } },
  gadis: { build: 'child', skin: '#c98a5c', hair: 'ponytail', top: { kind: 'tee', color: '#f2c93a' }, bottom: { kind: 'pants', color: '#3c4a6a' } },
  nenek: { build: 'elder', skin: '#c88b5e', hair: 'bun', grayHair: true, top: { kind: 'kebaya', color: '#e8d8c0', buttons: 3, buttonColor: '#f0e4cc' }, sleeves: 'long', bottom: { kind: 'skirt', color: '#5a4030', pattern: 'stripes', patternColor: '#d8a860' } },
};
