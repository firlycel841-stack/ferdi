// scene3d.js — V9 set + stage kit for the look of the three V9 reference videos (low-poly 3D sets + 2D vector
// puppet characters from puppet.js). Units: metres. Everything is plain Three.js r160.
//   import * as S from './scene3d.js';
//   const st = S.createStage();                                  // draws into <canvas id="c"> (1080x1920 short, 1920x1080 long; see FORMATS)
//   const room = S.room(st.scene, { x: 0, wall: '#e9dcc4', side: '#7fb8b0', grunge: 0.6 });  S.table(room, { x: 1, z: -0.9 }); ...
//   const bu = st.actor(CAST.ibuKos, { x: -0.5, z: 1, yaw: 0.3 });
//   window.renderFrame = (f) => { st.setMode('malam', { center: [0, 0, 0] }); S.shotCam(st.camera, shot, t01); st.render({ ...S.GRADE.malam }); };
// Look rules (SKILL 2.1, V9.2 measured on 6 references A-F): simple low-poly shapes (flat-shaded facets are fine:
// banana leaves, trees, goats), colours with soft light gradients AND fine surface detail on every surface (V9.2:
// mat() adds a detail map by default - grain / wood / plaster / metal / leaf / cloth; floors = tiles with grout or
// bricks with per-brick shade; old walls stained: room() grunge 0.35 by default), a thin dark ink outline around
// props (V9.2 INK, refs D/E/F; walls/floors/ground without outline), directional key light + soft shadows, soft
// bloom, practical lamps with a glow at night, mode-dependent vignette (strong only at night), inserts / close-ups
// with a blurred background (render({ focus, blur })). Camera: frameShot() (eyes on the measured eye line).
import * as THREE from './lib/three.module.js';
import * as PP from './puppet.js';

const EDGE = new THREE.LineBasicMaterial({ color: '#3b2a28', transparent: true, opacity: 0.12 }); // faint crease lines (roofs)
const mats = new Map();
// V9.4 anti Z-fighting. Surfaces that lie a few millimetres above another (floor decals, sun patches, leaf shadows, road
// on ground) are NOT separated by position alone: the 24-bit depth buffer resolves only ~z^2 / (near * 2^24) metres
// (0.3 mm at 15 m, 1.1 mm at 30 m, 4 mm at 60 m), so a 1-5 mm gap flickers in wide shots. Decals therefore also carry a
// polygonOffset that pulls them toward the camera (DECAL on top of ROADBED on top of the ground). Use `decal(material)`
// for any new flat sticker/decal laid on a surface; never place two visible same-facing faces at the same plane.
export const DECAL = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
export const ROADBED = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 };
export function decal(material, level = DECAL) { Object.assign(material, level); return material; }
const NEAR0 = 0.05;
const tex = (c, rx = 1, ry = 1) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; };
const cnv = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); return c; };
const rng = (seed) => { let r = seed * 7919 + 13; return () => (r = (r * 16807) % 2147483647) / 2147483647; };

// ---------- V9.2 surface detail (refs D/E/F 2026 uploads of the same channel: every surface carries fine detail;
// measured: flat 8x8 blocks 22-53 % on refs vs 58-67 % on our V9.0 results). Grey-white detail maps multiply the
// material colour, so any colour gets the same kind of detail. ----------
/** per-pixel grain (amount 0..1 of +-12 % luma) painted over a canvas: the "fine" texture every ref surface has */
function grain(g, w, h, amount = 0.5, seed = 9) {
  // luma grain + a little independent per-channel (chroma) jitter: the refs' surfaces vary in hue too, not only in
  // brightness (V9.2 demo test: luma-only grain left the palette at ~670 distinct colours vs refs >= 1279)
  const im = g.getImageData(0, 0, w, h), p = im.data, r = rng(seed), k = 30 * amount, kc = 12 * amount;
  for (let i = 0; i < p.length; i += 4) { const n = (r() - 0.5) * k; p[i] += n + (r() - 0.5) * kc; p[i + 1] += n + (r() - 0.5) * kc; p[i + 2] += n + (r() - 0.5) * kc; }
  g.putImageData(im, 0, 0);
}
export const DETAIL = {
  /** fine mottled grain: default on every untextured prop (paint, plastic, cloth) */
  grain: () => cnv(256, 256, (g, w) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, w); const r = rng(11); g.filter = 'blur(3px)';
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.06})`; g.beginPath(); g.ellipse(r() * w, r() * w, 6 + r() * 20, 4 + r() * 14, r() * 3, 0, 7); g.fill(); } g.filter = 'none'; grain(g, w, w, 0.45, 12); }),
  /** wood: long grain streaks + knots + plank seams (refs D desks, F warung walls/counter) */
  wood: () => cnv(256, 256, (g, w) => { g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, w, w); const r = rng(21);
    for (let i = 0; i < 70; i++) { const y = r() * w; g.strokeStyle = `rgba(60,30,10,${0.10 + r() * 0.14})`; g.lineWidth = 1 + r() * 2.5; g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x / 40 + i) * (2 + r() * 3)); g.stroke(); }
    for (let i = 0; i < 3; i++) { g.strokeStyle = 'rgba(60,30,10,0.25)'; g.lineWidth = 2; g.beginPath(); g.ellipse(r() * w, r() * w, 6 + r() * 5, 3 + r() * 2, 0, 0, 7); g.stroke(); }
    g.fillStyle = 'rgba(40,20,5,0.35)'; for (let y = 0; y < w; y += 64) g.fillRect(0, y, w, 2); grain(g, w, w, 0.35, 22); }),
  /** stained plaster: soft blotches + grain (ref D classroom walls, ref B corridor) */
  plaster: () => cnv(512, 512, (g, w) => { g.fillStyle = '#f6f6f6'; g.fillRect(0, 0, w, w); const r = rng(31); g.filter = 'blur(14px)';
    for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(90,70,50,${0.08 + r() * 0.10})`; g.beginPath(); g.ellipse(r() * w, r() * w, 30 + r() * 90, 20 + r() * 60, r() * 3, 0, 7); g.fill(); }
    g.filter = 'blur(2px)'; for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(80,60,40,${0.04 + r() * 0.06})`; g.beginPath(); g.ellipse(r() * w, r() * w, 2 + r() * 8, 2 + r() * 5, r() * 3, 0, 7); g.fill(); }
    // drip streaks below the top edge
    g.filter = 'blur(4px)'; for (let i = 0; i < 6; i++) { const x = r() * w; g.fillStyle = 'rgba(80,60,40,0.07)'; g.fillRect(x, 0, 6 + r() * 14, 60 + r() * 140); }
    g.filter = 'none'; grain(g, w, w, 0.3, 32); }),
  /** corrugated metal sheet (ref E lapak roof, ref F atap seng) */
  metal: () => cnv(256, 256, (g, w) => { for (let x = 0; x < w; x++) { const v = 200 + Math.sin(x / w * Math.PI * 24) * 40; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, w); }
    const r = rng(41); g.filter = 'blur(6px)'; for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(110,70,40,${0.08 + r() * 0.12})`; g.beginPath(); g.ellipse(r() * w, r() * w, 10 + r() * 30, 6 + r() * 20, 0, 0, 7); g.fill(); } g.filter = 'none'; grain(g, w, w, 0.3, 42); }),
  /** foliage: overlapping leaf clumps with dark gaps (refs E/F tree crowns) */
  leaf: () => cnv(256, 256, (g, w) => { g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, w, w); const r = rng(51);
    for (let i = 0; i < 420; i++) { const v = 180 + r() * 75 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(r() * w, r() * w, 5 + r() * 7, 3 + r() * 4, r() * 3, 0, 7); g.fill(); } grain(g, w, w, 0.3, 52); }),
  /** fabric weave (tarps, curtains, cloths) */
  cloth: () => cnv(128, 128, (g, w) => { g.fillStyle = '#f0f0f0'; g.fillRect(0, 0, w, w); g.fillStyle = 'rgba(0,0,0,0.05)'; for (let i = 0; i < w; i += 4) { g.fillRect(i, 0, 1, w); g.fillRect(0, i, w, 1); } grain(g, w, w, 0.4, 61); }),
};
const detailTex = new Map();
function detail(kind) { if (!detailTex.has(kind)) { const t = tex(DETAIL[kind]()); detailTex.set(kind, t); } return detailTex.get(kind); }

/** environment material: Lambert = soft gradients; flat: true = faceted low-poly shading (trees, leaves, rocks).
 *  V9.2: surface = 'grain' (default) | 'wood' | 'plaster' | 'metal' | 'leaf' | 'cloth' | 'none' adds a detail map. */
export function mat(color, extra = {}) {
  const { surface = 'grain', ...rest } = extra;
  const key = Object.keys(rest).length ? null : `${color}|${surface}`;
  if (key && mats.has(key)) return mats.get(key);
  const map = surface !== 'none' && !rest.map ? detail(surface) : undefined;
  const m = new THREE.MeshLambertMaterial({ color, ...(map ? { map } : {}), ...rest }); if (key) mats.set(key, m); return m;
}

// ---------- V9.2 set ink: refs D/E/F draw a thin dark outline around props (desks, fences, motorbikes, window
// frames, stalls); walls/floors/ground carry none. Inverted-hull outline = back faces of a slightly larger copy. ----------
export const INK = { on: true, width: 0.012, color: '#2a1f1d' };
const INK_MAT = new THREE.MeshBasicMaterial({ color: INK.color, side: THREE.BackSide });
export function setInk({ on = INK.on, width = INK.width, color = INK.color } = {}) { Object.assign(INK, { on, width, color }); INK_MAT.color.set(color); }
function addInk(m) {
  if (!INK.on) return; m.geometry.computeBoundingBox(); const s = new THREE.Vector3(); m.geometry.boundingBox.getSize(s);
  if (Math.min(s.x, s.y, s.z) < 1e-4) return;   // flat planes: no hull
  const c = new THREE.Vector3(); m.geometry.boundingBox.getCenter(c); if (c.length() > 1e-3) return;   // only centred primitives scale cleanly
  const hull = new THREE.Mesh(m.geometry, INK_MAT); hull.scale.set(1 + 2 * INK.width / s.x, 1 + 2 * INK.width / s.y, 1 + 2 * INK.width / s.z);
  hull.castShadow = false; hull.receiveShadow = false; hull.userData.ink = true; m.add(hull);
}

/** box mesh; cast = casts shadows AND gets the set ink outline (walls/floors pass cast: false = no outline);
 *  surface = detail map kind (see mat) */
export function box(parent, w, h, d, color, x = 0, y = 0, z = 0, { edges = false, cast = true, material, surface, ink = cast } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material ?? mat(color, surface ? { surface } : {})); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m);
  if (edges) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), EDGE); m.add(l); }
  if (ink) addInk(m);
  return m;
}
function mesh(parent, geo, material, x = 0, y = 0, z = 0, cast = true, ink = cast) { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); if (ink && geo.type !== 'PlaneGeometry' && geo.type !== 'CircleGeometry') addInk(m); return m; }
const group = (parent, x = 0, z = 0, rotY = 0) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; parent.add(g); return g; };

// ---------- textures ----------
export const TEX = {
  /** V9.2 ceramic floor (ref D classroom, ref A room): 2x2 tiles per texture, each tile a slightly different shade,
   *  soft grout, faint gloss streak and grain. One texture repeat = 2 tiles, so room(tile) still means tile size. */
  tiles: (base = '#dcdde2', line = '#9a9ca6', seed = 1) => cnv(256, 256, (g, w) => { const r = rng(seed), c = new THREE.Color(base), n = 2, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = c.clone().offsetHSL(0, 0, (r() - 0.5) * 0.05).getStyle(); g.fillRect(i * s, j * s, s, s);
      const gr = g.createLinearGradient(i * s, j * s, i * s + s, j * s + s); gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.05)'); g.fillStyle = gr; g.fillRect(i * s, j * s, s, s); }
    g.strokeStyle = line; g.lineWidth = 4; for (let k = 0; k <= n; k++) { g.beginPath(); g.moveTo(k * s, 0); g.lineTo(k * s, w); g.stroke(); g.beginPath(); g.moveTo(0, k * s); g.lineTo(w, k * s); g.stroke(); }
    grain(g, w, w, 0.35, seed + 3); }),
  /** V9.2 brick paving (ref F alley, ref E market): running bond, every brick its own shade, dark joints, grain */
  paving: (base = '#a89a94', line = '#6e605a', seed = 2) => cnv(512, 512, (g, w) => { const r = rng(seed), c = new THREE.Color(base), bw = 64, bh = 32;
    g.fillStyle = line; g.fillRect(0, 0, w, w);
    for (let y = 0; y < w; y += bh) for (let x = -bw; x < w; x += bw) { const ox = ((y / bh) % 2) * bw / 2; g.fillStyle = c.clone().offsetHSL((r() - 0.5) * 0.03, (r() - 0.5) * 0.08, (r() - 0.5) * 0.12).getStyle(); g.fillRect(x + ox + 2, y + 2, bw - 4, bh - 4); }
    grain(g, w, w, 0.45, seed + 5); }),
  /** V9.2 plank wall / floor (ref F warung): vertical boards with own shade, grain streaks, dark seams */
  planks: (base = '#9a6a44', line = '#5a3a22', seed = 4) => cnv(256, 256, (g, w) => { const r = rng(seed), c = new THREE.Color(base);
    for (let i = 0; i < 4; i++) { g.fillStyle = c.clone().offsetHSL(0, 0, (r() - 0.5) * 0.08).getStyle(); g.fillRect(i * 64, 0, 64, w);
      for (let k = 0; k < 14; k++) { const x = i * 64 + 4 + r() * 56; g.strokeStyle = `rgba(50,25,10,${0.08 + r() * 0.1})`; g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= w; y += 32) g.lineTo(x + Math.sin(y / 30 + k) * 2, y); g.stroke(); } }
    g.fillStyle = line; for (let i = 0; i <= 4; i++) g.fillRect(i * 64 - 2, 0, 4, w); grain(g, w, w, 0.35, seed + 1); }),
  roof: (base = '#d0683e', line = '#a64a28') => cnv(256, 256, (g, w) => { g.fillStyle = base; g.fillRect(0, 0, w, w); g.fillStyle = line; // terracotta scallop tiles (refs A rooftops)
    for (let r = 0; r < 8; r++) for (let c = 0; c < 9; c++) { const x = c * 32 + (r % 2) * 16, y = r * 32; g.beginPath(); g.arc(x, y + 30, 16, Math.PI, 0); g.lineTo(x + 16, y + 32); g.lineTo(x - 16, y + 32); g.fill(); g.fillStyle = base; g.beginPath(); g.arc(x, y + 32, 13, Math.PI, 0); g.fill(); g.fillStyle = line; } }),
  asphalt: () => cnv(256, 256, (g, w) => { g.fillStyle = '#7d7f86'; g.fillRect(0, 0, w, w); g.fillStyle = '#f2f2f2'; g.fillRect(w / 2 - 6, 30, 12, 110); }),
  /** V9 (ref B): old plaster with soft peeling/stain patches; amount 0..1 */
  plaster: (base = '#e6dcc8', amount = 0.6, seed = 3) => cnv(512, 512, (g, w) => { g.fillStyle = base; g.fillRect(0, 0, w, w); const r = rng(seed);
    g.filter = 'blur(2px)'; const dark = new THREE.Color(base).offsetHSL(0, -0.05, -0.22).getStyle();
    for (let i = 0; i < 26 * amount; i++) { g.fillStyle = dark; g.globalAlpha = 0.45 + r() * 0.35; g.beginPath(); const x = r() * w, y = r() * w, s = 20 + r() * 60; g.moveTo(x, y);
      for (let a = 0; a < 7; a++) { const ang = a / 7 * Math.PI * 2, rr = s * (0.5 + r() * 0.7); g.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr * 0.7); } g.closePath(); g.fill(); }
    g.globalAlpha = 0.18; g.filter = 'blur(10px)'; for (let i = 0; i < 8; i++) { g.fillStyle = dark; g.beginPath(); g.ellipse(r() * w, r() * w, 60 + r() * 80, 40 + r() * 60, r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; g.filter = 'none'; grain(g, w, w, 0.3, seed + 7); }),
  /** V9 (refs A alley walls): almost clean plaster with faint mottling */
  concrete: (base = '#dfe2e6', seed = 5) => cnv(256, 256, (g, w) => { g.fillStyle = base; g.fillRect(0, 0, w, w); const r = rng(seed); g.filter = 'blur(3px)';
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(90,100,120,${0.04 + r() * 0.05})`; g.beginPath(); g.ellipse(r() * w, r() * w, 4 + r() * 10, 3 + r() * 6, r() * 3, 0, 7); g.fill(); } g.filter = 'none'; grain(g, w, w, 0.35, seed + 2); }),
  /** V9 (ref C market): gravel / earth ground with many small light pebbles */
  gravel: (base = '#9a8a7a', seed = 7) => cnv(512, 512, (g, w) => { g.fillStyle = base; g.fillRect(0, 0, w, w); const r = rng(seed); const c = new THREE.Color(base);
    for (let i = 0; i < 1400; i++) { const k = c.clone().offsetHSL((r() - 0.5) * 0.06, (r() - 0.5) * 0.2, (r() - 0.35) * 0.3); g.fillStyle = k.getStyle(); g.beginPath(); g.ellipse(r() * w, r() * w, 3 + r() * 7, 2 + r() * 5, r() * 3, 0, 7); g.fill(); } grain(g, w, w, 0.3, seed + 3); }),
  /** V9.2 grass lawn (ref F verges): green with darker blade flecks */
  grass: (base = '#6aa84a', seed = 8) => cnv(256, 256, (g, w) => { g.fillStyle = base; g.fillRect(0, 0, w, w); const r = rng(seed), c = new THREE.Color(base);
    for (let i = 0; i < 900; i++) { g.strokeStyle = c.clone().offsetHSL((r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.18).getStyle(); g.lineWidth = 1.5; const x = r() * w, y = r() * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y - 3 - r() * 5); g.stroke(); } grain(g, w, w, 0.3, seed + 1); }),
  /** V9.2: gradient sky with soft drifting clouds (refs E/F skies are never a bare gradient); clouds = 0 for none */
  sky: (top, bottom, clouds = 1, seed = 6) => { const c = cnv(512, 512, (g, w) => { const gr = g.createLinearGradient(0, 0, 0, w); gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, w, w);
    const r = rng(seed); g.filter = 'blur(10px)'; for (let i = 0; i < 14 * clouds; i++) { const y = 40 + r() * w * 0.55, x = r() * w; g.fillStyle = `rgba(255,255,255,${0.18 + r() * 0.25})`;
      for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + (k - 2) * 26 + r() * 10, y + r() * 10, 30 + r() * 30, 12 + r() * 10, 0, 0, 7); g.fill(); } }
    g.filter = 'none'; grain(g, w, w, 0.12, seed); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; },
};

// ---------- modes (measured on the references; see references/VIDEO-STYLE-ANALYSIS.md §C) ----------
// siang      : sunny day outside, saturated blue sky, hard bright sun (ref A rooftop/pigeons, ref C market noon)
// pagi       : warm low morning/afternoon sun, yellow-peach sky, long soft shadows (refs A alley, C market)
// interior   : daylight indoors, soft window light, warm neutral walls (refs A room, C warung)
// malam      : night / before dawn: blue-grey ambient, warm practical bulbs with glow, strong vignette (ref B kos corridor)
export const SKY = { siang: ['#4a8fe0', '#cfe6fa'], pagi: ['#f2d27a', '#fbeed0'], interior: ['#dfe9f0', '#f4f2ec'], malam: ['#1c2438', '#3a4660'] };
export const LIGHT = {
  siang:    { hemiSky: '#ffffff', hemiGround: '#a8a49c', hemi: 1.5, sun: '#fffaf0', sunI: 2.6, dir: [-3, 6, 3], tint: '#ffffff' },
  pagi:     { hemiSky: '#f4ece0', hemiGround: '#9a8c80', hemi: 1.35, sun: '#ffd49a', sunI: 2.4, dir: [-5, 2.2, 2.5], tint: '#fff1de' },
  interior: { hemiSky: '#fffaf4', hemiGround: '#b8b0a8', hemi: 1.6, sun: '#fff4e4', sunI: 1.6, dir: [-3, 5, 4], tint: '#fffaf2' },
  malam:    { hemiSky: '#8a9ac0', hemiGround: '#3a4050', hemi: 0.9, sun: '#9fb0d8', sunI: 0.5, dir: [2, 6, 3], tint: '#c8d0e4' },
};
/** post grade per mode for st.render(): sat = saturation, vig = vignette strength 0..1 (corner darkening),
 *  warm = warm overlay alpha, bright = brightness multiplier. Measured corner/centre luma: A 1.16 (none),
 *  C 0.87 (mild), B 0.73 (strong, night). */
// V9.2 bloom = soft glow of the bright areas (refs D 0:26 window haze, F 0:37 bulb, E golden hour): alpha of a
// blurred, contrast-boosted copy screened over the frame. 0 = off.
export const GRADE = {
  siang:    { sat: 1.05, vig: 0.05, warm: 0.00, bright: 1.00, bloom: 0.12 },
  pagi:     { sat: 1.00, vig: 0.15, warm: 0.06, bright: 1.00, bloom: 0.20 },
  interior: { sat: 0.95, vig: 0.12, warm: 0.03, bright: 1.00, bloom: 0.14 },
  malam:    { sat: 0.90, vig: 0.45, warm: 0.00, bright: 0.92, bloom: 0.22 },
};

// ---------- 2D overlays used by render() ----------
function vignette(ctx, W, H, k) { if (!k) return; const g = ctx.createRadialGradient(W / 2, H * 0.46, H * 0.22, W / 2, H * 0.5, H * 0.78); g.addColorStop(0, 'rgba(10,8,16,0)'); g.addColorStop(1, `rgba(10,8,16,${Math.min(0.85, k * 1.4)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
/** V9 (ref B 0:06-0:08, 1:01-1:02): white smoke/fog wipe that rises from the bottom, covers the frame, then clears.
 *  p = 0..1 over the transition (~0.6-1.0 s); cover at p = 0.5 — cut to the next shot there. */
export function smoke(ctx, W, H, p, seed = 1) {
  if (p <= 0 || p >= 1) return; const r = rng(seed), cover = p < 0.5 ? p / 0.5 : (1 - p) / 0.5;
  ctx.save(); ctx.filter = `blur(${Math.round(W * 0.03)}px)`;
  for (let i = 0; i < 26; i++) { const x = r() * W, base = H * (1.15 - cover * 1.3) + r() * H * 0.25, rad = W * (0.18 + r() * 0.22);
    ctx.fillStyle = `rgba(244,246,248,${0.75 + r() * 0.25})`; ctx.beginPath(); ctx.arc(x, base, rad, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = `rgba(244,246,248,${Math.max(0, cover * 1.25 - 0.25)})`; ctx.fillRect(0, 0, W, H); ctx.restore();
}

// ---------- stage ----------
// V9.7: two output formats. short = 1080x1920 (9:16, Shorts, the default); long = 1920x1080 (16:9, 9-10 minute video).
// The format comes from the page URL (?fmt=long, added by tools/render.mjs / zfight.mjs when FORMAT=long) so the same
// main.js serves both; every style number is a ratio of the frame HEIGHT, which is why the look carries over.
export const FORMATS = { short: { W: 1080, H: 1920 }, long: { W: 1920, H: 1080 } };
export function formatName() { const q = globalThis.location?.search || ''; const m = /[?&]fmt=(short|long)\b/.exec(q); return m ? m[1] : 'short'; }
const stageAspect = () => (globalThis.__stage ? globalThis.__stage.W / globalThis.__stage.H : FORMATS[formatName()].W / FORMATS[formatName()].H);
export function createStage({ W = FORMATS[formatName()].W, H = FORMATS[formatName()].H, out = document.getElementById('c') } = {}) {
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
  const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  out.width = W; out.height = H; const ctx = out.getContext('2d');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, W / H, NEAR0, 400);
  const hemi = new THREE.HemisphereLight('#fff', '#ccc', 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff', 2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  // V9.2: normalBias 0.02 -> 0.05 and bias -0.0004 -> -0.0008: the old values left diagonal shadow-acne stripes on
  // walls/window frames at grazing sun angles (V9.0 result "telur" 0:09). radius 5 keeps the soft edge.
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05; sun.shadow.radius = 5; scene.add(sun); scene.add(sun.target);
  const fill = new THREE.PointLight('#fff2e6', 0, 0, 2); scene.add(fill);   // window glow / practical bulb
  [hemi, sun, fill].forEach((l) => l.layers.enableAll());
  let bgTex = null, curMode = 'interior'; const actors = [];
  function setMode(mode, { center = [0, 0, 0], size = 7, sky = mode !== 'interior', glow = null } = {}) {
    if (!LIGHT[mode]) throw new Error(`unknown mode ${mode}: use siang | pagi | interior | malam`); curMode = mode;
    const L = LIGHT[mode]; PP.setPuppetTint(L.tint);
    hemi.color.set(L.hemiSky); hemi.groundColor.set(L.hemiGround); hemi.intensity = L.hemi;
    sun.color.set(L.sun); sun.intensity = L.sunI;
    const [cx, cy, cz] = center, dir = new THREE.Vector3(...L.dir).normalize();
    sun.target.position.set(cx, cy, cz); sun.position.set(cx + dir.x * 20, cy + dir.y * 20, cz + dir.z * 20);
    Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 60 }); sun.shadow.camera.updateProjectionMatrix();
    if (glow) { fill.position.set(...glow.pos); fill.intensity = glow.intensity ?? 6; fill.color.set(glow.color ?? (mode === 'malam' ? '#ffcf8a' : '#fff2e6')); fill.distance = glow.distance ?? 0; } else fill.intensity = 0;
    const key = sky ? mode : null;
    if (key !== bgTex?.userData.key) { bgTex = sky ? TEX.sky(...SKY[mode], mode === 'malam' ? 0.35 : 1) : null; if (bgTex) bgTex.userData.key = key; }
    scene.background = bgTex ?? new THREE.Color(SKY[mode][1]);
  }
  /** render to the 2D output. Grade: sat, vig, warm, bright (defaults = GRADE[current mode]); focus = object(s) kept
   *  sharp while the rest is blurred `blur` px (inserts with depth of field); smoke = 0..1 smoke-wipe progress;
   *  fade = 0..1 fade to black (the final ~0.5 s of a video, refs A/C). */
  // V9.4 depth precision: far plane = just beyond the farthest piece of geometry seen from the camera (min 40 m, max 400 m)
  // instead of a fixed 400 m, which wastes precision (resolution ~ z^2 / near and the far plane stretches the ratio).
  // Nothing visible is clipped: far is measured from the real scene bounds. __DEPTH_PROBE is used ONLY by
  // tools/zfight.mjs (it renders a frame twice with different near/far; a surface that changes is Z-fighting).
  const _bx = new THREE.Box3(), _v = new THREE.Vector3(); let _bn = -1;
  function fitDepth() {
    let n = 0; scene.traverse(() => { n++; });
    if (n !== _bn) { _bn = n; _bx.setFromObject(scene); }
    let far = 400;
    if (!_bx.isEmpty()) { far = 0; for (let i = 0; i < 8; i++) { _v.set(i & 1 ? _bx.max.x : _bx.min.x, i & 2 ? _bx.max.y : _bx.min.y, i & 4 ? _bx.max.z : _bx.min.z); far = Math.max(far, _v.distanceTo(camera.position)); } far = Math.min(400, Math.max(40, far + 10)); }
    const P = globalThis.__DEPTH_PROBE;
    camera.near = NEAR0 * (P?.nearScale ?? 1); camera.far = far * (P?.farScale ?? 1); camera.updateProjectionMatrix();
  }
  function render(opts = {}) {
    const Gd = GRADE[curMode]; const { sat = Gd.sat, vig = Gd.vig, warm = Gd.warm, bright = Gd.bright, bloom = Gd.bloom ?? 0, focus = null, blur = 0, smoke: sp = 0, fade = 0 } = opts;
    const filt = `saturate(${sat}) brightness(${bright})`;
    camera.updateMatrixWorld(); fitDepth();
    actors.forEach((a) => a.face(camera));   // billboards turn BEFORE the matrices are computed (no 1-frame lag after cuts)
    ctx.save(); ctx.clearRect(0, 0, W, H);
    if (focus && blur > 0) {
      const list = Array.isArray(focus) ? focus : [focus];
      list.forEach((o) => o.traverse((c) => c.layers.enable(2)));
      camera.layers.set(0); renderer.render(scene, camera);
      ctx.filter = `blur(${blur}px) ${filt}`; ctx.drawImage(gl, 0, 0);
      const bg = scene.background; scene.background = null; renderer.setClearColor(0x000000, 0);
      camera.layers.set(2); renderer.render(scene, camera); scene.background = bg; camera.layers.set(0);
      ctx.filter = filt; ctx.drawImage(gl, 0, 0);
      list.forEach((o) => o.traverse((c) => c.layers.disable(2)));
    } else { renderer.render(scene, camera); ctx.filter = filt; ctx.drawImage(gl, 0, 0); }
    ctx.filter = 'none';
    if (bloom > 0) { ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = Math.min(0.6, bloom);
      ctx.filter = `blur(${Math.round(W * 0.025)}px) brightness(0.85) contrast(1.8)`; ctx.drawImage(out, 0, 0); ctx.restore(); }
    if (warm) { ctx.fillStyle = `rgba(255,190,120,${warm})`; ctx.globalCompositeOperation = 'soft-light'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; }
    vignette(ctx, W, H, vig);
    if (sp) smoke(ctx, W, H, sp, 3);
    if (fade) { ctx.fillStyle = `rgba(6,6,10,${Math.min(1, fade)})`; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
  }
  function actor(spec, { x = 0, z = 0, yaw = 0, pose = {}, parent = scene } = {}) {
    const a = PP.createPuppet(spec, { pose: { ...pose, yaw } }); a.root.position.set(x, 0, z); parent.add(a.root); actors.push(a); return a;
  }
  const api = { renderer, scene, camera, sun, hemi, fill, setMode, render, actor, W, H, out, ctx };
  globalThis.__stage = api;   // lets tools/zfight.mjs reach the live scene for auditDepth()
  return api;
}

/** camera for one shot: from/to = [x,y,z]; push = fraction of the distance moved toward `to` over the shot (slow push-in) */
export function shotCam(cam, { from, to, fov = 32, push = 0.08, dutch = 0 }, t01 = 0) {
  const e = t01 * t01 * (3 - 2 * t01), f = new THREE.Vector3(...from), tg = new THREE.Vector3(...to);
  cam.position.copy(f.lerp(tg, push * e)); cam.fov = fov; cam.updateProjectionMatrix(); cam.up.set(Math.sin(dutch), Math.cos(dutch), 0); cam.lookAt(tg);
}

// ---------- V9.2 automatic framing (measured on 6 references, see references/VIDEO-STYLE-ANALYSIS.md §I) ----------
/** head size (head-circle diameter / frame height) and eye line per shot size. Eyes sit at eyeLine * H from the
 *  top in every shot size, so the subtitle (centre 0.70 H) lands on the chest/body and never on the eyes. */
// Measured (6 refs, close-ups = head >= 0.20 H): eye line median 0.41-0.42 (A/B/C) and 0.455-0.494 (D/E/F, the
// channel's 2026 uploads); heads > 0.42 H in 0-7 % of samples; subtitle on the face in 0-17 % of close-ups.
// V9.0 results: eye line 0.485-0.536, heads > 0.42 H in 9-22 %, subtitle on the face up to 37 %.
export const SHOT = {
  wide:   { head: 0.10, eyeLine: 0.47 },   // whole body + plenty of set (establishing / crowd shots)
  full:   { head: 0.14, eyeLine: 0.46 },   // head to feet (refs E 0:28, F 0:05)
  medium: { head: 0.19, eyeLine: 0.45 },   // knees / waist up (refs D 0:09, F 0:24)
  close:  { head: 0.25, eyeLine: 0.44 },   // chest up, shoulders visible (refs F 0:37, D 0:16)
  ecu:    { head: 0.36, eyeLine: 0.44 },   // face fills the frame: max 2 per video (refs D 0:60, E 0:39)
};
/** camera spec for shotCam() that frames actor(s) by shot size. who = actor or [actors] (eyes of all are framed,
 *  the camera centres between them); opts: az = horizontal angle around the subject (0 = camera on +z side),
 *  elev = vertical angle (+ = camera above eye level, radians; refs mostly 0..0.15), fov, push, dutch, x = horizontal
 *  eye position 0..1 (0.5 = centre), eyeLine / head = override SHOT[size]. The eye line is exact at t01 = 0; a push
 *  of 0.08 moves it by < 0.01 H. Wider shots back off automatically when two actors would not fit (80% width). */
export function frameShot(who, size = 'medium', { az = 0, elev = 0.05, fov = 32, push = 0.06, dutch = 0, x = 0.5, eyeLine, head, aspect = stageAspect(), avoid = true, maxFov = 70 } = {}) {
  const S = SHOT[size]; if (!S) throw new Error(`frameShot: unknown size ${size}: use ${Object.keys(SHOT).join(' | ')}`);
  const list = Array.isArray(who) ? who : [who];
  const eyes = list.map((a) => { a.root.updateWorldMatrix(true, false); const p = new THREE.Vector3(); a.root.getWorldPosition(p); p.y += a.eye ?? a.height * 0.75; return p; });
  const c = eyes.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / eyes.length);
  const headM = list.reduce((m, a) => Math.max(m, a.head ?? a.height / 2.3), 0);
  const hf = head ?? S.head;
  let v = THREE.MathUtils.degToRad(fov), tv = Math.tan(v / 2), th = tv * aspect;
  let D = headM / (2 * hf * tv);
  const right = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az));
  const spread = eyes.length > 1 ? Math.max(...eyes.map((p) => Math.abs(p.clone().sub(c).dot(right)))) * 2 + headM : 0;
  if (spread) D = Math.max(D, spread / (2 * th * 0.8));           // two-shot: keep both heads inside 80% of the width
  const ny = 1 - 2 * (eyeLine ?? S.eyeLine), nx = 2 * x - 1;          // NDC of the eye point
  const pitch = -elev;                                                 // camera looks down when above the eyes
  const dirOf = (a) => new THREE.Vector3(Math.sin(a) * Math.cos(elev), Math.sin(elev), Math.cos(a) * Math.cos(elev)); // subject -> camera
  let dir = dirOf(az);
  // V9.2 occlusion guard (test render "telur": in small rooms / yards the computed distance put the camera behind a
  // wall, a pillar, a banana plant or under the floor). Rays from the eyes and the chest of every framed actor toward
  // the camera (floor hits ignored: the floor is handled by a height limit). If the path is blocked, nearby angles
  // (az +-0.3, +-0.6, +-0.9) are tried first; if all are blocked, the clearest one is used, the camera moves in front
  // of the obstacle and the lens widens (up to maxFov) so head size and eye line stay the same. When even maxFov is
  // not enough, the head gets bigger than asked: stylecheck "huge" flags it - choose another az/size then.
  if (avoid) {
    const roots = new Set(list.map((a) => a.root)); let top = list[0].root; while (top.parent) top = top.parent;
    top.updateMatrixWorld(true);
    const meshes = []; top.traverse((o) => { if (!o.isMesh || !o.visible || o.userData.ink || o.userData.noink) return;
      for (let p = o; p; p = p.parent) if (roots.has(p) || p.userData?.puppet) return; meshes.push(o); });
    const rc = new THREE.Raycaster();
    const starts = []; list.forEach((a, i) => { starts.push(eyes[i]); starts.push(eyes[i].clone().add(new THREE.Vector3(0, -(a.head ?? 0.6) * 0.9, 0))); });
    const clear = (d3) => { let hit = Infinity;
      starts.forEach((s0) => { rc.set(s0, d3); rc.far = D; const h = rc.intersectObjects(meshes, false).find((q) => q.point.y > 0.06); if (h) hit = Math.min(hit, h.distance); });
      if (d3.y < 0) hit = Math.min(hit, (c.y - 0.15) / -d3.y + 0.15);   // camera stays >= 0.15 m above the floor
      return hit; };
    let best = { a: az, hit: clear(dir) };
    if (best.hit < D) for (const da of [0.3, -0.3, 0.6, -0.6, 0.9, -0.9]) { const h = clear(dirOf(az + da)); if (h > best.hit + 1e-3) best = { a: az + da, hit: h }; if (h >= D) break; }
    if (best.a !== az) { az = best.a; dir = dirOf(az); }
    if (best.hit < D) {
      const nd = Math.max(0.5, best.hit - 0.15);
      const need = 2 * Math.atan(D * tv / nd), cap = THREE.MathUtils.degToRad(maxFov);
      v = Math.min(need, cap); tv = Math.tan(v / 2); th = tv * aspect; D = nd; fov = THREE.MathUtils.radToDeg(v);
    }
  }
  const pos = c.clone().addScaledVector(dir, D);
  // aim: rotate the optical axis away from the eye ray so the eyes land at (nx, ny)
  const aimPitch = pitch - Math.atan(ny * tv), aimYaw = Math.atan(nx * th);
  const fwd = new THREE.Vector3(-Math.sin(az + aimYaw) * Math.cos(aimPitch), Math.sin(aimPitch), -Math.cos(az + aimYaw) * Math.cos(aimPitch));
  const to = pos.clone().addScaledVector(fwd, D);
  return { from: pos.toArray(), to: to.toArray(), fov, push, dutch, size };
}
/** where an actor's eyes land on screen (0..1 from the top-left) and its head size / H — for checks and QC logs */
export function eyeOnScreen(camera, a) {
  camera.updateMatrixWorld(); a.root.updateWorldMatrix(true, false);
  const p = new THREE.Vector3(); a.root.getWorldPosition(p); p.y += a.eye ?? a.height * 0.75;
  const q = p.clone().project(camera), dist = p.distanceTo(camera.position);
  return { x: (q.x + 1) / 2, y: (1 - q.y) / 2, head: (a.head ?? a.height / 2.3) / (2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)), behind: q.z > 1 };
}

// ---------- interior ----------
/** open-front room: floor tiles, back + side walls (walls do not block the key light), skirting.
 *  V9: grunge 0..1 = peeling/stained plaster (ref B old boarding house); dado = lower wall band colour (ref B green dado) */
export function room(parent, { x = 0, z = 0, w = 5, d = 4.5, h = 3.6, wall = '#e6dcc8', side = '#9cc4c0', floor = '#dcdde2', tile = 0.5, grunge = 0.35, dado = null, seed = 3 } = {}) {
  // V9.2: grunge default 0.35 (refs D/B: every old wall carries soft stains); 0 = clean wall that still has the
  // plaster detail map (never a perfectly flat fill).
  const g = group(parent, x, z);
  const fm = mat('#ffffff', { map: tex(TEX.tiles(floor, undefined, seed), w / (2 * tile), d / (2 * tile)) });
  const fl = mesh(g, new THREE.PlaneGeometry(w, d), fm, 0, 0, 0, false); fl.rotation.x = -Math.PI / 2;
  const wm = (c, s) => (grunge > 0 ? mat('#ffffff', { map: tex(TEX.plaster(c, grunge, s), 1, 1) }) : mat(c, { surface: 'plaster' }));
  box(g, w, h, 0.12, wall, 0, h / 2, -d / 2 - 0.06, { cast: false, material: wm(wall, seed) });
  box(g, 0.12, h, d, side, -w / 2 - 0.06, h / 2, 0, { cast: false, material: wm(side, seed + 1) });
  box(g, 0.12, h, d, wall, w / 2 + 0.06, h / 2, 0, { cast: false, material: wm(wall, seed + 2) });
  if (dado) { box(g, w, 1.0, 0.02, dado, 0, 0.5, -d / 2 + 0.01, { cast: false }); box(g, 0.02, 1.0, d - 0.02, dado, -w / 2 + 0.01, 0.5, 0, { cast: false }); box(g, 0.02, 1.0, d - 0.02, dado, w / 2 - 0.01, 0.5, 0, { cast: false }); }   // side bands end 1 cm short of the open front: their end faces never share a plane with the wall's
  // V9.4: skirting 4 cm thick (front face 3 cm proud of the wall) so it never shares a plane with the 2 cm dado band behind it
  // (before: both fronts at 2 cm = coplanar, red/green Z-fighting strip along the wall foot).
  box(g, w, 0.1, 0.04, '#f4efe8', 0, 0.05, -d / 2 + 0.01, { cast: false });
  box(g, 0.04, 0.1, d - 0.04, '#f4efe8', -w / 2 + 0.01, 0.05, 0, { cast: false });   // 2 cm short of the front: not coplanar with the dado/wall end faces
  g.userData = { w, d, h }; return g;
}
export function windowFrame(parent, { x = 0, y = 1.5, z = 0, w = 1.2, h = 1.2, rotY = 0, frame = '#f4f2ee', glass = '#bfe2f4' } = {}) {
  const g = group(parent, x, z, rotY); g.position.y = y;
  const t = 0.07;
  box(g, w, t, 0.1, frame, 0, h / 2, 0); box(g, w, t, 0.1, frame, 0, -h / 2, 0); box(g, t, h, 0.1, frame, -w / 2, 0, 0); box(g, t, h, 0.1, frame, w / 2, 0, 0);
  box(g, t * 0.7, h, 0.08, frame, 0, 0, 0); box(g, w, t * 0.7, 0.08, frame, 0, 0, 0);
  mesh(g, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: glass }), 0, 0, -0.01, false);
  return g;
}
export function door(parent, { x = 0, z = 0, rotY = 0, color = '#8a5a3a', frame = '#f4f2ee', open = 0 } = {}) {
  const g = group(parent, x, z, rotY);
  box(g, 1.0, 0.08, 0.14, frame, 0, 2.1, 0); box(g, 0.08, 2.1, 0.14, frame, -0.5, 1.05, 0); box(g, 0.08, 2.1, 0.14, frame, 0.5, 1.05, 0);
  const hinge = new THREE.Group(); hinge.position.set(-0.46, 0, 0.02); hinge.rotation.y = -open; g.add(hinge);
  box(hinge, 0.92, 2.04, 0.05, color, 0.46, 1.02, 0, { surface: 'wood' }); mesh(hinge, new THREE.SphereGeometry(0.035, 12, 8), mat('#d8c070'), 0.82, 1.0, 0.05);
  return g;
}
export function table(parent, { x = 0, z = 0, w = 1.2, d = 0.7, h = 0.75, color = '#9a6a44', rotY = 0 } = {}) {
  const g = group(parent, x, z, rotY), W = { surface: 'wood' }; box(g, w, 0.05, d, color, 0, h, 0, W);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(g, 0.05, h, 0.05, color, a * (w / 2 - 0.06), h / 2, b * (d / 2 - 0.06), W));
  g.userData.top = h + 0.025; return g;
}
export function chair(parent, { x = 0, z = 0, rotY = 0, color = '#7a5a40' } = {}) {
  const g = group(parent, x, z, rotY), W = { surface: 'wood' }; box(g, 0.45, 0.05, 0.45, color, 0, 0.46, 0, W); box(g, 0.45, 0.5, 0.05, color, 0, 0.72, -0.2, W);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(g, 0.04, 0.46, 0.04, color, a * 0.19, 0.23, b * 0.19, W)); return g;
}
export function cabinet(parent, { x = 0, z = 0, w = 0.9, h = 1.6, d = 0.45, color = '#5b8fc4', rotY = 0, drawers = 4 } = {}) {
  const g = group(parent, x, z, rotY); box(g, w, h, d, color, 0, h / 2, 0);
  for (let i = 0; i < drawers; i++) { const y = h * (i + 0.5) / drawers; box(g, w * 0.88, h / drawers * 0.8, 0.02, color, 0, y, d / 2 + 0.01); mesh(g, new THREE.SphereGeometry(0.025, 10, 8), mat('#e8e8e8'), 0, y, d / 2 + 0.035); }
  return g;
}
export function shelf(parent, { x = 0, z = 0, w = 1.0, h = 1.8, d = 0.32, color = '#a87a52', rotY = 0 } = {}) {
  const g = group(parent, x, z, rotY), W = { surface: 'wood' }; const cols = ['#d9534f', '#5b8fc4', '#f0c04c', '#6aa86a', '#efe6d8'];
  box(g, 0.04, h, d, color, -w / 2, h / 2, 0, W); box(g, 0.04, h, d, color, w / 2, h / 2, 0, W); box(g, w, 0.04, d, color, 0, h, 0, W);
  for (let i = 0; i < 4; i++) { const y = 0.1 + i * (h - 0.1) / 4; box(g, w, 0.035, d, color, 0, y, 0, W);
    let px = -w / 2 + 0.08; for (let k = 0; k < 5; k++) { const bw = 0.05 + ((i * 7 + k * 3) % 4) * 0.02, bh = 0.2 + ((i + k) % 3) * 0.05; if (px + bw > w / 2 - 0.05) break; box(g, bw, bh, d * 0.7, cols[(i + k) % cols.length], px + bw / 2, y + 0.018 + bh / 2, 0); px += bw + 0.015; } }
  return g;
}
export function sofa(parent, { x = 0, z = 0, w = 1.8, color = '#6f8fa8', rotY = 0 } = {}) {
  const g = group(parent, x, z, rotY), C = { surface: 'cloth' }; box(g, w, 0.42, 0.8, color, 0, 0.21, 0, C); box(g, w, 0.5, 0.2, color, 0, 0.6, -0.3, C);
  box(g, 0.2, 0.62, 0.8, color, -w / 2 + 0.1, 0.31, 0, C); box(g, 0.2, 0.62, 0.8, color, w / 2 - 0.1, 0.31, 0, C); return g;
}
export function plant(parent, { x = 0, z = 0, s = 1, pot = '#c46a44', leaf = '#5d9c4a' } = {}) {
  const g = group(parent, x, z); mesh(g, new THREE.CylinderGeometry(0.16 * s, 0.12 * s, 0.3 * s, 24), mat(pot), 0, 0.15 * s, 0);
  [[0, 0.5, 0, 0.22], [0.12, 0.62, 0.04, 0.16], [-0.1, 0.66, -0.03, 0.15]].forEach(([a, b, c, r]) => mesh(g, new THREE.SphereGeometry(r * s, 24, 16), mat(leaf), a * s, b * s, c * s));
  return g;
}
export function cardboard(parent, { x = 0, z = 0, w = 0.5, h = 0.4, d = 0.4, rotY = 0 } = {}) {
  const g = group(parent, x, z, rotY); box(g, w, h, d, '#c9a06a', 0, h / 2, 0); box(g, w * 0.15, 0.005, d + 0.005, '#e6d2a6', 0, h + 0.002, 0, { edges: false }); return g;
}
/** wall clock (y = centre height); hours/minutes set the hands */
export function clock(parent, { x = 0, y = 2.1, z = 0, rotY = 0, r = 0.2, hours = 12, minutes = 5 } = {}) {
  const c = cnv(256, 256, (g) => { g.fillStyle = '#fbfbf8'; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill(); g.strokeStyle = '#2f5d9a'; g.lineWidth = 18; g.stroke();
    g.fillStyle = '#333'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.fillRect(128 + Math.sin(a) * 95 - 3, 128 - Math.cos(a) * 95 - 8, 6, 16); }
    g.strokeStyle = '#222'; g.lineCap = 'round'; const hand = (a, l, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(a) * l, 128 - Math.cos(a) * l); g.stroke(); };
    hand((hours % 12 + minutes / 60) * Math.PI / 6, 55, 10); hand(minutes * Math.PI / 30, 85, 6); });
  const g = group(parent, x, z, rotY); g.position.y = y;
  // body: plain cylinder; face: a separate circle facing +z with standard UVs (the cylinder cap's UVs mirror
  // the dial after rotation -> the clock showed the wrong time, found in the V9 test render)
  const m = mesh(g, new THREE.CylinderGeometry(r, r, 0.05, 40), mat('#2f5d9a'), 0, 0, 0); m.rotation.x = Math.PI / 2;
  // dial self-lit a little: in `malam` the white face otherwise renders dark slate and the hands become hard to
  // read (V9 test render); refs keep clock faces light and legible in dark rooms.
  const dial = tex(c);
  mesh(g, new THREE.CircleGeometry(r * 0.999, 40), mat('#ffffff', { map: dial, emissive: '#ffffff', emissiveMap: dial, emissiveIntensity: 0.45 }), 0, 0, 0.0255, false);
  return g;
}
/** wall calendar as a real thin 3D object (never a flat full-screen card) */
export function calendar(parent, { x = 0, y = 1.6, z = 0, rotY = 0, w = 0.45, h = 0.6, year = '2026' } = {}) {
  const c = cnv(256, 340, (g) => { g.fillStyle = '#fafaf6'; g.fillRect(0, 0, 256, 340); g.fillStyle = '#c9302c'; g.fillRect(0, 0, 256, 70); g.fillStyle = '#fff'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.fillText(year, 128, 50);
    g.fillStyle = '#444'; for (let r = 0; r < 5; r++) for (let k = 0; k < 7; k++) g.fillRect(16 + k * 33, 95 + r * 46, 22, 26); });
  const g = group(parent, x, z, rotY); g.position.y = y; box(g, w, h, 0.012, '#fafaf6', 0, 0, 0, { material: [mat('#eee'), mat('#eee'), mat('#eee'), mat('#eee'), mat('#ffffff', { map: tex(c) }), mat('#eee')] });
  return g;
}
export function money(parent, { x = 0, y = 0.78, z = 0, rotY = 0, label = '10.000', color = '#8a6fc4' } = {}) {
  const c = cnv(256, 120, (g) => { g.fillStyle = color; g.fillRect(0, 0, 256, 120); g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(190, 60, 44, 40, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 4; g.strokeRect(8, 8, 240, 104); g.fillStyle = '#fff'; g.font = 'bold 34px sans-serif'; g.fillText(label, 20, 52); g.fillRect(20, 70, 100, 6); g.fillRect(20, 84, 80, 6); });
  const g = group(parent, x, z, rotY); g.position.y = y;
  box(g, 0.16, 0.003, 0.075, color, 0, 0, 0, { edges: false, material: [mat(color), mat(color), mat('#ffffff', { map: tex(c) }), mat(color), mat(color), mat(color)] });
  return g;
}
export function glass(parent, { x = 0, y = 0.78, z = 0 } = {}) {
  const g = group(parent, x, z); g.position.y = y;
  mesh(g, new THREE.CylinderGeometry(0.04, 0.034, 0.12, 24), mat('#dff0f4', { transparent: true, opacity: 0.7 }), 0, 0.06, 0);
  mesh(g, new THREE.CylinderGeometry(0.036, 0.032, 0.07, 24), mat('#c98a4a'), 0, 0.04, 0); return g;
}

/** V8.1 sunlight patch: the window-shaped light the low sun throws on the floor/wall (signature of the reference interiors
 *  and golden-hour rooms). Lies on the floor (or on a wall with wall: true), skewed away from the window.
 *  panes = [cols, rows]; skew = shear along z (light falls at an angle). */
export function sunPatch(parent, { x = 0, y = 0.004, z = 0, w = 1.3, d = 1.1, rotY = 0, skew = 0.45, panes = [2, 2], color = '#fff3dc', opacity = 0.5, wall = false } = {}) {
  const c = cnv(256, 256, (g) => { g.filter = 'blur(4px)'; g.fillStyle = color; const [cx, cy] = panes, gap = 14, pw = (256 - gap * (cx + 1)) / cx, ph = (256 - gap * (cy + 1)) / cy;
    for (let i = 0; i < cx; i++) for (let j = 0; j < cy; j++) g.fillRect(gap + i * (pw + gap), gap + j * (ph + gap), pw, ph); });
  const geo = new THREE.PlaneGeometry(w, d); { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + p.getY(i) * skew); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity, depthWrite: false, blending: THREE.NormalBlending, ...DECAL }));
  m.userData.noink = true; m.renderOrder = 1; const g = group(parent, x, z, rotY); g.position.y = y; g.add(m); if (!wall) m.rotation.x = -Math.PI / 2; return g;
}
/** V9.2 dappled leaf shadows on the ground (refs E 0:12-0:16 market, F alley): soft dark blotches with light gaps,
 *  lying on the floor under a tree/awning. Not a real shadow: place it where the tree's shadow falls. */
export function leafShadow(parent, { x = 0, z = 0, w = 6, d = 6, rotY = 0, opacity = 0.35, seed = 5 } = {}) {
  const c = cnv(512, 512, (g, s) => { const r = rng(seed); g.filter = 'blur(8px)';
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(20,16,30,${0.5 + r() * 0.5})`; g.beginPath(); g.ellipse(r() * s, r() * s, 20 + r() * 60, 10 + r() * 30, r() * 3, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'destination-out'; g.filter = 'blur(3px)'; for (let i = 0; i < 90; i++) { g.beginPath(); g.ellipse(r() * s, r() * s, 4 + r() * 10, 3 + r() * 7, r() * 3, 0, 7); g.fill(); } });
  const t = new THREE.CanvasTexture(c); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity, depthWrite: false, ...DECAL }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 1; m.userData.noink = true; const g = group(parent, x, z, rotY); g.position.y = 0.006; g.add(m); return g;
}
/** V8.1 shop shelf (warung): goods are sized to FIT their bay (never poking through boards) - boxes, bottles, jars, sacks. */
export function shopShelf(parent, { x = 0, z = 0, w = 1.6, h = 1.9, d = 0.42, rows = 4, rotY = 0, color = '#a87a52', seed = 1 } = {}) {
  const g = group(parent, x, z, rotY); const cols = ['#d9534f', '#5b8fc4', '#f0c04c', '#6aa86a', '#efe6d8', '#e98a3a', '#8a6fc4'];
  const W = { surface: 'wood' };
  box(g, 0.04, h, d, color, -w / 2, h / 2, 0, W); box(g, 0.04, h, d, color, w / 2, h / 2, 0, W); box(g, w + 0.04, 0.04, d, color, 0, h, 0, W); box(g, w, h, 0.02, '#c9a27a', 0, h / 2, -d / 2, { edges: false, surface: 'wood', ink: false });
  const bay = (h - 0.06) / rows; let r = seed;
  const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < rows; i++) { const y = 0.04 + i * bay; box(g, w, 0.03, d, color, 0, y, 0, W);
    const maxH = bay - 0.07; let px = -w / 2 + 0.05;
    while (true) { const kind = rnd(), col = cols[Math.floor(rnd() * cols.length)];
      if (kind < 0.5) { const bw = 0.09 + rnd() * 0.08, bh = Math.min(maxH, 0.14 + rnd() * 0.16); if (px + bw > w / 2 - 0.05) break; box(g, bw, bh, d * 0.6, col, px + bw / 2, y + 0.015 + bh / 2, 0); px += bw + 0.02; }
      else if (kind < 0.8) { const rr = 0.035, bh = Math.min(maxH, 0.2 + rnd() * 0.06); if (px + 2 * rr > w / 2 - 0.05) break; mesh(g, new THREE.CylinderGeometry(rr, rr, bh, 16), mat(col), px + rr, y + 0.015 + bh / 2, 0); mesh(g, new THREE.CylinderGeometry(rr * 0.5, rr * 0.5, 0.03, 12), mat('#f2f2f2'), px + rr, y + 0.03 + bh, 0); px += 2 * rr + 0.02; }
      else { const sw = 0.16, sh = Math.min(maxH, 0.18); if (px + sw > w / 2 - 0.05) break; const s = mesh(g, new THREE.SphereGeometry(0.5, 20, 14), mat('#e8dcc4'), px + sw / 2, y + 0.015 + sh / 2, 0); s.scale.set(sw, sh, d * 0.5); px += sw + 0.02; } } }
  return g;
}

// ---------- exterior ----------
/** ground: kind 'paving' | 'gravel' (ref C market earth with pebbles) | 'concrete' (ref A alley) | 'tiles' */
export function ground(parent, { x = 0, z = 0, w = 40, d = 40, kind = 'paving', color, paving } = {}) {
  const g = group(parent, x, z); const c = color ?? paving;
  const t = kind === 'gravel' ? tex(TEX.gravel(c ?? '#9a8a7a'), w / 2.5, d / 2.5) : kind === 'concrete' ? tex(TEX.concrete(c ?? '#c8ccd2'), w / 2, d / 2) : kind === 'tiles' ? tex(TEX.tiles(c ?? '#dcdde2'), w / 1.0, d / 1.0) : kind === 'grass' ? tex(TEX.grass(c ?? '#6aa84a'), w / 2, d / 2) : tex(TEX.paving(c ?? '#a89a94'), w / 2.4, d / 2.4);
  const fl = mesh(g, new THREE.PlaneGeometry(w, d), mat('#ffffff', { map: t }), 0, 0, 0, false); fl.rotation.x = -Math.PI / 2; return g;
}
export function road(parent, { x = 0, z = 0, len = 40, w = 5, rotY = 0 } = {}) {
  const g = group(parent, x, z, rotY); const r = mesh(g, new THREE.PlaneGeometry(w, len), mat('#ffffff', { map: tex(TEX.asphalt(), 1, len / 4), ...ROADBED }), 0, 0.005, 0, false); r.rotation.x = -Math.PI / 2; return g;
}
/** house: walls, windows, door, red tile gable roof (smooth, Indonesian row-house style) */
export function house(parent, { x = 0, z = 0, w = 6, d = 5, h = 3, wall = '#f2e6d4', trim = '#d97a4a', roof = '#c0472f', rotY = 0 } = {}) {
  const g = group(parent, x, z, rotY);
  box(g, w, h, d, wall, 0, h / 2, 0, { surface: 'plaster' }); box(g, w + 0.1, 0.25, d + 0.1, trim, 0, 0.125, 0);
  const shape = new THREE.Shape(); shape.moveTo(-w / 2 - 0.4, 0); shape.lineTo(0, 1.5); shape.lineTo(w / 2 + 0.4, 0); shape.lineTo(-w / 2 - 0.4, 0);
  const rg = new THREE.ExtrudeGeometry(shape, { depth: d + 0.8, bevelEnabled: false }); rg.translate(0, 0, -(d + 0.8) / 2);
  const rm = mesh(g, rg, mat('#ffffff', { map: tex(TEX.roof(roof), 0.6, 0.6) }), 0, h, 0, true, false); rm.add(new THREE.LineSegments(new THREE.EdgesGeometry(rg, 30), EDGE));
  windowFrame(g, { x: -w / 4, y: 1.6, z: d / 2 + 0.05, w: 1.2, h: 1.0, glass: '#2f3e52' });
  windowFrame(g, { x: w / 4 + 0.6, y: 1.6, z: d / 2 + 0.05, w: 1.0, h: 1.0, glass: '#2f3e52' });
  door(g, { x: w / 4 - 0.7, z: d / 2 + 0.04, color: '#d97a4a' });
  return g;
}
/** iron fence with vertical bars (optional gate with a latch) */
export function fence(parent, { x = 0, z = 0, len = 4, h = 1.25, rotY = 0, color = '#3a3b42', post = '#e8e2d8' } = {}) {
  const g = group(parent, x, z, rotY);
  box(g, 0.25, h + 0.2, 0.25, post, -len / 2, (h + 0.2) / 2, 0); box(g, 0.25, h + 0.2, 0.25, post, len / 2, (h + 0.2) / 2, 0);
  box(g, len, 0.05, 0.05, color, 0, h, 0, { edges: false }); box(g, len, 0.05, 0.05, color, 0, 0.15, 0, { edges: false });
  const bm = mat(color); for (let bx = -len / 2 + 0.12; bx < len / 2 - 0.1; bx += 0.12) mesh(g, new THREE.CylinderGeometry(0.015, 0.015, h, 8), bm, bx, h / 2, 0);
  return g;
}
/** V9 low-poly tree (refs A/C: faceted, flat-shaded crowns): trunk + overlapping icosahedrons */
export function tree(parent, { x = 0, z = 0, s = 1, leaf = '#5d9c4a' } = {}) {
  const g = group(parent, x, z); mesh(g, new THREE.CylinderGeometry(0.12 * s, 0.16 * s, 2.2 * s, 7), mat('#7a5638', { flatShading: true }), 0, 1.1 * s, 0);
  const l2 = new THREE.Color(leaf).offsetHSL(0, 0, 0.05).getStyle();
  // V9.2: crowns = smoother icosahedrons (detail 1) with the leaf-clump detail map (refs E/F puffy textured crowns)
  [[0, 2.7, 0, 1.0], [0.7, 2.4, 0.2, 0.75], [-0.65, 2.45, -0.1, 0.7], [0.1, 3.3, -0.1, 0.7]].forEach(([a, b, c, r], i) => mesh(g, new THREE.IcosahedronGeometry(r * s, 1), mat(i % 2 ? l2 : leaf, { flatShading: true, map: detail('leaf') }), a * s, b * s, c * s));
  return g;
}
/** V9 banana plant (ref C): green trunk + flat leaf blades, optional hanging bunch with a dark red heart */
export function banana(parent, { x = 0, z = 0, s = 1, h = 3.2, fruit = true, seed = 2 } = {}) {
  const g = group(parent, x, z); const r = rng(seed), green = '#7cb040', leafC = '#8cc448';
  mesh(g, new THREE.CylinderGeometry(0.16 * s, 0.24 * s, h * s, 10), mat(green), 0, h * s / 2, 0);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + r(), L = (1.4 + r() * 0.6) * s;
    const leaf = mesh(g, new THREE.BoxGeometry(0.34 * s, 0.02, L), mat(i % 2 ? leafC : '#6aa036', { flatShading: true }), Math.sin(a) * L / 2, h * s + 0.1, Math.cos(a) * L / 2);
    leaf.rotation.y = a; leaf.rotation.x = -0.45 - r() * 0.3; }
  if (fruit) { const st = mesh(g, new THREE.CylinderGeometry(0.03, 0.03, 0.9 * s, 6), mat(green), 0.3 * s, h * s - 0.3, 0.1); st.rotation.z = 0.3;
    for (let i = 0; i < 6; i++) mesh(g, new THREE.BoxGeometry(0.3 * s, 0.07, 0.07), mat('#9acc50', { flatShading: true }), 0.36 * s, h * s - 0.1 - i * 0.12 * s, 0.1);
    const heart = mesh(g, new THREE.ConeGeometry(0.1 * s, 0.32 * s, 7), mat('#6a2a24', { flatShading: true }), 0.42 * s, h * s - 0.95 * s, 0.1); heart.rotation.x = Math.PI; }
  return g;
}
/** V9 practical light (ref B corridor bulbs, ref A wall lamp): glowing bulb + warm halo sprite + a point light */
export function bulb(parent, { x = 0, y = 2.8, z = 0, color = '#ffd9a0', intensity = 3, distance = 6, halo = 0.9, cord = 0.4 } = {}) {
  const g = group(parent, x, z); g.position.y = y;
  if (cord) mesh(g, new THREE.CylinderGeometry(0.006, 0.006, cord, 6), mat('#222'), 0, cord / 2 + 0.06, 0, false);
  mesh(g, new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff6dc' }), 0, 0, 0, false);
  const c = cnv(128, 128, (q) => { const gr = q.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(255,240,200,0.9)'); gr.addColorStop(0.3, 'rgba(255,214,150,0.35)'); gr.addColorStop(1, 'rgba(255,214,150,0)'); q.fillStyle = gr; q.fillRect(0, 0, 128, 128); });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.set(halo, halo, 1); g.add(sp);
  const p = new THREE.PointLight(color, intensity, distance, 2); g.add(p);
  return g;
}
/** V9 clothesline with hanging cloths (ref A rooftop jemuran) */
export function clothesline(parent, { x = 0, z = 0, len = 3, h = 1.8, rotY = 0, cloths = ['#5aa0a8', '#f2c93a', '#e9eef2', '#d0683e'], seed = 4 } = {}) {
  const g = group(parent, x, z, rotY); const r = rng(seed);
  [-1, 1].forEach((sg) => mesh(g, new THREE.CylinderGeometry(0.025, 0.025, h, 6), mat('#8a8c92'), sg * len / 2, h / 2, 0));
  const line = mesh(g, new THREE.CylinderGeometry(0.006, 0.006, len, 4), mat('#ddd'), 0, h, 0, false); line.rotation.z = Math.PI / 2;
  let px = -len / 2 + 0.15; let i = 0; while (px < len / 2 - 0.3) { const w = 0.35 + r() * 0.35, hh = 0.5 + r() * 0.5;
    box(g, w, hh, 0.01, cloths[i++ % cloths.length], px + w / 2, h - hh / 2, 0, { cast: true }); px += w + 0.06; }
  return g;
}
/** V9.2 bunting: a sagging string of triangle flags between two points (refs E market, F alley; D classroom has
 *  paper chains). a / b = [x, y, z] world-ish points in the parent's space; sag = dip at the middle in metres. */
export function bunting(parent, { a = [-2, 2.6, 0], b = [2, 2.6, 0], sag = 0.25, size = 0.22, colors = ['#d9534f', '#f0c04c', '#3f8fd0', '#5aa84a', '#f2f2ee'], seed = 3 } = {}) {
  const g = new THREE.Group(); parent.add(g); const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), n = Math.max(3, Math.round(L / (size * 1.25)));
  const pt = (u) => A.clone().lerp(B, u).add(new THREE.Vector3(0, -sag * 4 * u * (1 - u), 0));
  // V9.4: the flags hang 1.2 cm BELOW the cord. With the flag edge exactly on the cord line the line and the triangle edge Z-fought (flicker along the whole string).
  const pts = []; for (let i = 0; i <= 24; i++) pts.push(pt(i / 24));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#2a2a2a' })); g.add(line);
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-size / 2, -0.012, 0, size / 2, -0.012, 0, 0, -size * 1.1, 0], 3)); tri.computeVertexNormals();
  const yaw = Math.atan2(B.x - A.x, B.z - A.z) - Math.PI / 2, r = rng(seed);
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, p = pt(u), m = new THREE.Mesh(tri, mat(colors[Math.floor(r() * colors.length)], { side: THREE.DoubleSide, surface: 'cloth' }));
    m.position.copy(p); m.rotation.y = yaw; m.rotation.x = (r() - 0.5) * 0.2; m.castShadow = true; g.add(m); }
  return g;
}
/** V9.2 sign board with readable text (ref E "LEWAT JAM 5 SORE WAJIB CAPING", F shop boards): a thin board with a
 *  dark frame and outline; text lines are drawn on the front face. Text in the story world, never a flat card. */
export function sign(parent, { x = 0, y = 2, z = 0, rotY = 0, w = 1.2, h = 0.6, text = ['TULISAN'], bg = '#f4e6d8', fg = '#3a2a24', frame = '#6a4a34', post = 0 } = {}) {
  const lines = Array.isArray(text) ? text : [text];
  const c = cnv(512, Math.round(512 * h / w), (g, W, Hc) => { g.fillStyle = bg; g.fillRect(0, 0, W, Hc); g.strokeStyle = frame; g.lineWidth = 18; g.strokeRect(9, 9, W - 18, Hc - 18);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const fs = Math.min(Hc * 0.7 / lines.length, W * 1.5 / Math.max(...lines.map((s) => s.length)));
    g.font = `bold ${Math.round(fs)}px sans-serif`; lines.forEach((s, i) => g.fillText(s, W / 2, Hc * (i + 0.5) / lines.length)); grain(g, W, Hc, 0.25, 7); });
  const gr = group(parent, x, z, rotY); gr.position.y = y;
  box(gr, w, h, 0.04, bg, 0, 0, 0, { material: [mat(frame), mat(frame), mat(frame), mat(frame), mat('#ffffff', { map: tex(c) }), mat(frame)] });
  if (post) { box(gr, 0.06, post, 0.06, frame, -w * 0.35, -h / 2 - post / 2, -0.03, { surface: 'wood' }); box(gr, 0.06, post, 0.06, frame, w * 0.35, -h / 2 - post / 2, -0.03, { surface: 'wood' }); }
  return gr;
}
/** V9 straight concrete stairs with a steel rail (ref A alley stairs) */
export function stairs(parent, { x = 0, z = 0, steps = 12, w = 1.0, rise = 0.2, run = 0.28, rotY = 0, color = '#3a4658', rail = '#2f5f6a' } = {}) {
  const g = group(parent, x, z, rotY);
  for (let i = 0; i < steps; i++) box(g, w, rise, run, color, 0, rise * (i + 0.5), -run * i);
  const L = Math.hypot(steps * rise, steps * run), ang = Math.atan2(steps * rise, steps * run);
  [-1, 1].forEach((sg) => { const r = mesh(g, new THREE.BoxGeometry(0.04, 0.04, L), mat(rail), sg * w / 2, steps * rise / 2 + 0.9, -steps * run / 2 + run / 2); r.rotation.x = ang; });
  return g;
}
export function lampPost(parent, { x = 0, z = 0, on = false, rotY = 0 } = {}) {
  const g = group(parent, x, z, rotY); mesh(g, new THREE.CylinderGeometry(0.05, 0.07, 4.2, 16), mat('#8a8c92'), 0, 2.1, 0);
  box(g, 0.8, 0.06, 0.06, '#8a8c92', 0.4, 4.15, 0, { edges: false });
  mesh(g, new THREE.SphereGeometry(0.13, 20, 12), on ? new THREE.MeshBasicMaterial({ color: '#fff3c4' }) : mat('#f2f2ee'), 0.78, 4.05, 0);
  if (on) { const p = new THREE.PointLight('#ffd9a0', 6, 8, 2); p.position.set(0.78, 3.9, 0); g.add(p); }
  return g;
}

// ---------- V9.4 depth audit (anti Z-fighting) ----------
/** depth-buffer resolution in metres at distance z (perspective, `bits`-bit buffer): ~ z^2 / (near * 2^bits) */
export const depthResolution = (z, near = NEAR0, bits = 24) => (z * z) / (near * 2 ** bits);

/** Static geometry audit. Finds pairs of visible, SAME-FACING flat faces (box sides, planes) whose planes are closer than
 *  a few depth-buffer steps and whose areas overlap: these are the Z-fighting (texture flicker) candidates.
 *  Only BoxGeometry / PlaneGeometry meshes are examined (ink hulls, hidden and back-side meshes are skipped).
 *   root        : the scene (or a location group)
 *   dist        : distance (m) at which the buffer must still separate the faces (default 40 = wide shot; pass the
 *                 farthest camera distance of the video when known, or `camera` to use that camera's distance)
 *   minOverlap  : m^2 of overlap that matters (default 0.0004 = 2 cm x 2 cm)
 *  Returns [{ severity: 'fail' | 'warn' | 'info', kind, gap, overlap, a, b, note }]:
 *   fail = coplanar or within the buffer resolution and NOT separated by polygonOffset (fix the placement: move one
 *          face >= 1 cm away, shrink/inset it, or use decal());
 *   warn = within 4x the resolution; or two coplanar transparent faces with the same renderOrder (blend order flips);
 *   info = already separated by polygonOffset (decals) - listed for transparency. */
export function auditDepth(root, { camera = null, dist = 40, minOverlap = 0.0004, near = NEAR0 } = {}) {
  root.updateMatrixWorld(true);
  const faces = [], P = new THREE.Vector3(), N = new THREE.Vector3(), nm = new THREE.Matrix3();
  const label = (m) => { const p = new THREE.Vector3().setFromMatrixPosition(m.matrixWorld); return `${m.userData.label ?? m.name ?? ''}${m.parent?.name ? `<${m.parent.name}` : ''} ${m.geometry.type.replace('Geometry', '')}@(${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}) ${m.material?.color ? `#${m.material.color.getHexString()}` : ''}`.trim(); };
  const addFace = (m, centre, normal, du, dv, double) => {
    // du, dv = half-extent vectors (local) along the face; build 4 world corners
    const pts = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => centre.clone().addScaledVector(du, a).addScaledVector(dv, b).applyMatrix4(m.matrixWorld));
    nm.getNormalMatrix(m.matrixWorld); N.copy(normal).applyMatrix3(nm).normalize();
    const n = N.clone(); const d = n.dot(pts[0]);
    const mt = m.material; const po = !!mt.polygonOffset; const tr = !!mt.transparent;
    const sig = `${mt.color ? mt.color.getHexString() : ''}|${mt.map ? mt.map.uuid : ''}|${mt.opacity ?? 1}`;
    const f = { m, n, d, sig, pts, po, poF: mt.polygonOffsetFactor ?? 0, poU: mt.polygonOffsetUnits ?? 0, tr, ro: m.renderOrder, dw: mt.depthWrite !== false, lbl: null };
    f.min = new THREE.Vector3(Infinity, Infinity, Infinity); f.max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    pts.forEach((p) => { f.min.min(p); f.max.max(p); }); faces.push(f);
    if (double) { const f2 = { ...f, n: n.clone().negate(), d: -d }; faces.push(f2); }
  };
  root.traverse((m) => {
    if (!m.isMesh || m.userData.ink || m.userData.noaudit || !m.visible) return;
    const mt = Array.isArray(m.material) ? m.material[0] : m.material; if (!mt || mt.side === THREE.BackSide) return;
    let anc = m, hidden = false; while (anc) { if (anc.visible === false) hidden = true; anc = anc.parent; } if (hidden) return;
    const g = m.geometry, pr = g.parameters || {}, double = mt.side === THREE.DoubleSide;
    if (g.type === 'BoxGeometry') {
      const hx = pr.width / 2, hy = pr.height / 2, hz = pr.depth / 2, X = new THREE.Vector3(hx, 0, 0), Y = new THREE.Vector3(0, hy, 0), Z = new THREE.Vector3(0, 0, hz);
      [[X, Y, Z], [Y, Z, X], [Z, X, Y]].forEach(([ax, u, v]) => [1, -1].forEach((s) => {
        addFace(m, ax.clone().multiplyScalar(s), ax.clone().normalize().multiplyScalar(s), u, v, false); }));
    } else if (g.type === 'PlaneGeometry') {
      addFace(m, new THREE.Vector3(), new THREE.Vector3(0, 0, 1), new THREE.Vector3(pr.width / 2, 0, 0), new THREE.Vector3(0, pr.height / 2, 0), double);
    }
  });
  faces.forEach((f) => { f.lbl = label(f.m); });
  // A face buried inside another opaque box (back of a skirting board inside the wall, drawer back in a cabinet) or resting on
  // the ground (a bottom face at y = 0) can never be seen, so it can never Z-fight: skip it.
  const solids = []; root.traverse((m) => { if (m.isMesh && !m.userData.ink && m.geometry.type === 'BoxGeometry' && m.visible) { const mt = Array.isArray(m.material) ? m.material[0] : m.material;
    if (mt && !mt.transparent) solids.push({ m, inv: new THREE.Matrix4().copy(m.matrixWorld).invert(), h: [m.geometry.parameters.width / 2, m.geometry.parameters.height / 2, m.geometry.parameters.depth / 2] }); } });
  const _c = new THREE.Vector3();
  const buried = (f) => { if (f.buried !== undefined) return f.buried;
    _c.set(0, 0, 0); f.pts.forEach((p) => _c.add(p)); _c.multiplyScalar(0.25);
    if (f.n.y < -0.99 && _c.y < 0.003) return (f.buried = true);
    _c.addScaledVector(f.n, 0.001); let hit = false;
    for (const sd of solids) { if (sd.m === f.m) continue; const q = _c.clone().applyMatrix4(sd.inv); if (Math.abs(q.x) < sd.h[0] && Math.abs(q.y) < sd.h[1] && Math.abs(q.z) < sd.h[2]) { hit = true; break; } }
    return (f.buried = hit); };
  if (camera) { P.setFromMatrixPosition(camera.matrixWorld); }
  const res = depthResolution(dist, near), gapFail = res * 1.5, gapWarn = res * 4;
  // in-plane polygon clip (Sutherland-Hodgman) -> overlap area; basis from the face normal
  const basis = (n) => { const a = Math.abs(n.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); const u = new THREE.Vector3().crossVectors(n, a).normalize(); return [u, new THREE.Vector3().crossVectors(n, u)]; };
  const clipArea = (A, B) => {
    let poly = A; const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const orient = B.reduce((s, p, i) => s + (p[0] * B[(i + 1) % 4][1] - B[(i + 1) % 4][0] * p[1]), 0) > 0 ? 1 : -1;
    for (let i = 0; i < 4 && poly.length; i++) {
      const a = B[i], b = B[(i + 1) % 4], out = [];
      poly.forEach((p, j) => { const q = poly[(j + 1) % poly.length], sp = orient * cross(a, b, p) >= 0, sq = orient * cross(a, b, q) >= 0;
        if (sp) out.push(p);
        if (sp !== sq) { const t = cross(a, b, p) / (cross(a, b, p) - cross(a, b, q)); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } });
      poly = out;
    }
    return Math.abs(poly.reduce((s, p, i) => s + (p[0] * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * p[1]), 0)) / 2;
  };
  const out = [];
  for (let i = 0; i < faces.length; i++) for (let j = i + 1; j < faces.length; j++) {
    const a = faces[i], b = faces[j]; if (a.m === b.m || a.m.parent === b.m && a.m.userData.ink) continue;
    if (a.n.dot(b.n) < 0.99995) continue;
    const gap = Math.abs(a.d - b.d); if (gap > gapWarn) continue;
    if (a.min.x > b.max.x + gapWarn || b.min.x > a.max.x + gapWarn || a.min.y > b.max.y + gapWarn || b.min.y > a.max.y + gapWarn || a.min.z > b.max.z + gapWarn || b.min.z > a.max.z + gapWarn) continue;
    if (buried(a) || buried(b)) continue;
    const [u, v] = basis(a.n), pr = (f) => f.pts.map((p) => [p.dot(u), p.dot(v)]);
    const ov = clipArea(pr(a), pr(b)); if (ov < minOverlap) continue;
    const sep = (a.po || b.po) && (a.poF !== b.poF || a.poU !== b.poU);   // one face carries a (different) polygonOffset
    const same = a.sig === b.sig;   // identical colour + texture: the overlap is invisible (door-frame corners, skirting corners)
    if (same && ov < 0.01) continue;
    const sameBlend = a.tr && b.tr && a.ro === b.ro && gap < gapFail;
    let severity, kind, note;
    if (same) { severity = 'warn'; kind = 'same-material-overlap'; note = `identical material overlapping over ${ov.toFixed(3)} m2: the texture can flicker where the two UV layouts differ; merge into one box or inset one`; }
    else if (sameBlend) { severity = 'warn'; kind = 'transparent-coplanar'; note = 'two transparent faces at the same plane and renderOrder: blend order flips with camera distance; give them different renderOrder or move one >= 1 cm'; }
    else if (gap <= gapFail) { if (sep) { severity = 'info'; kind = 'decal-offset'; note = 'separated by polygonOffset'; } else { severity = 'fail'; kind = gap < 1e-4 ? 'coplanar' : 'near-coplanar'; note = `same-facing faces ${(gap * 1000).toFixed(2)} mm apart (buffer resolves ${(res * 1000).toFixed(2)} mm at ${dist} m): move one >= 1 cm, inset it, or use decal()`; } }
    else { if (sep) continue; severity = 'warn'; kind = 'close'; note = `${(gap * 1000).toFixed(2)} mm apart, within 4x the buffer resolution at ${dist} m: may shimmer in wide shots`; }
    out.push({ severity, kind, gap: +gap.toFixed(5), overlap: +ov.toFixed(4), a: a.lbl, b: b.lbl, note });
  }
  const rank = { fail: 0, warn: 1, info: 2 };
  return out.sort((x, y) => rank[x.severity] - rank[y.severity] || x.gap - y.gap);
}
