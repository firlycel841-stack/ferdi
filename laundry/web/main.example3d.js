// V9 demo scene ("Ternyata…" style test, 10 s @ 60 FPS, 1080x1920 output): 2D vector PUPPETS (puppet2d.js via puppet.js / stage.actor)
// standing in low-poly 3D sets (scene3d.js), the look of the three V9 reference videos.
// Copy into web/ as main.js (with index.html) to see the contract: window.renderFrame(f) draws frame f into
// <canvas id="c">, window.ready = true when built. Render: node render.mjs frames 0-599  (then FPS=60 finish.sh).
// It is a REFERENCE for structure and look only — every story writes its own sets, cast, shots and timing.
// Shows the V9 vocabulary: hard cuts (~2 s shots), night corridor with warm bulbs + strong vignette (mode malam),
// HIGH-ANGLE insert with depth of field, WHITE SMOKE WIPE for a time jump (night -> morning), morning yard with
// banana trees / gravel / clothesline (pagi), close-up reaction, bright day wide (siang) and FADE TO BLACK at the end.
// Flashback = warm sepia, applied afterwards by finish.sh (e.g. FLASHBACK="6.2-8.0"), never drawn here.
import * as S from './scene3d.js';
import { CAST_EXAMPLES as C } from './puppet.js';

export const FPS = 60;
const st = S.createStage();
const { scene } = st;

// ---- location 1: kos corridor at night, around x = 0 ----
const R = S.room(scene, { x: 0, z: 0, w: 4.4, d: 5, wall: '#d9cdb4', side: '#9fb8b0', grunge: 0.55, dado: '#5f8f88', seed: 5 });
S.door(R, { x: -0.9, z: -2.45, color: '#6a4a34' }); S.door(R, { x: 1.2, z: -2.45, color: '#4f6a7a' });
S.stairs(R, { x: 1.7, z: 0.6, steps: 9, rotY: -Math.PI / 2 });
S.bulb(R, { x: -0.3, y: 2.9, z: -1.2, intensity: 4 });
const clk = S.clock(R, { x: 0.2, y: 2.25, z: -2.42, hours: 2, minutes: 10 });   // 02:10 - the clue
S.calendar(R, { x: -2.15, y: 1.6, z: -0.6, rotY: Math.PI / 2 });
const T = S.table(R, { x: -1.4, z: 0.2, w: 0.9, d: 0.6, color: '#8a6a4a' });
S.glass(T, { x: 0.1, y: T.userData.top, z: 0 });
// V9.2 set dressing (refs D/E/F: every set is full of small readable things - posters, boards, shelves, pots)
S.sign(R, { x: -0.9, y: 2.45, z: -2.43, w: 0.9, h: 0.32, text: ['KAMAR 3'], bg: '#f2ead8' });
S.sign(R, { x: -2.14, y: 2.2, z: 1.0, rotY: Math.PI / 2, w: 0.8, h: 0.55, text: ['JAM MALAM', 'PUKUL 22.00'], bg: '#fbf4e2', fg: '#8a2a24' });
S.cabinet(R, { x: 1.85, z: -1.9, w: 0.7, h: 1.1, d: 0.4, color: '#7a9ab0', drawers: 3 }); S.plant(R, { x: 1.85, z: -1.9 + 0.0, s: 0.6 }).position.y = 1.1;
S.cardboard(R, { x: -1.7, z: -1.9, w: 0.5, h: 0.35, d: 0.4 }); S.cardboard(R, { x: -1.6, z: -1.85, w: 0.35, h: 0.25, d: 0.3, rotY: 0.4 }).position.y = 0.35;
S.plant(R, { x: 0.6, z: -2.0, s: 0.8, pot: '#5a7a9a' });
S.windowFrame(R, { x: -2.17, y: 1.55, z: -1.5, w: 0.9, h: 1.0, rotY: Math.PI / 2, frame: '#e8e2d6', glass: '#2c4466' });   // night window
S.shelf(R, { x: 2.0, z: -0.95, w: 0.8, h: 1.5, rotY: -Math.PI / 2, color: '#8a6a4a' });                                    // books = small colour patches
S.sign(R, { x: 0.2, y: 1.66, z: -2.43, w: 0.62, h: 0.3, text: ['TAMU LAPOR', '1 x 24 JAM'], bg: '#fff6e0', fg: '#2a4a6a' });   // under the clock: the insert shows the clock IN CONTEXT
S.sign(R, { x: -1.75, y: 1.5, z: -2.43, w: 0.5, h: 0.62, text: ['JAGA', 'KEBERSIHAN'], bg: '#e9f1e4', fg: '#2f6a3a', frame: '#3f5f4a' });
S.box(R, 0.9, 0.02, 0.55, '#b0453a', -0.9, 0.01, -2.0, { surface: 'cloth', ink: false });                                 // door mat
const buKos = st.actor(C.ibuKos, { x: -0.6, z: 0.9, yaw: 0.5 });

// ---- location 2: kampung yard in the morning, around x = 100 ----
const X = 100;
S.ground(scene, { x: X, z: -6, w: 40, d: 30, kind: 'gravel' });
S.house(scene, { x: X - 3.8, z: -6.5, wall: '#e9dcc4', trim: '#5f8f88' }); S.house(scene, { x: X + 4.2, z: -8, wall: '#d7e2e6', trim: '#c46a44' });
S.banana(scene, { x: X - 1.6, z: -2.6, seed: 2 }); S.banana(scene, { x: X + 1.8, z: -3.4, s: 1.15, seed: 7 }); S.banana(scene, { x: X + 3.4, z: -1.8, s: 0.9, fruit: false, seed: 9 });
S.tree(scene, { x: X - 6, z: -9, s: 1.2 }); S.fence(scene, { x: X - 3.2, z: -0.4, len: 3.0 });
S.clothesline(scene, { x: X + 0.6, z: -1.2, len: 3.2 });
S.leafShadow(scene, { x: X + 0.5, z: 1.0, w: 7, d: 5, seed: 3 });            // V9.2: dappled shade on the ground (refs E/F)
S.bunting(scene, { a: [X - 3.5, 2.7, -2.2], b: [X + 3.8, 2.9, -2.6], sag: 0.35, seed: 2 });
S.sign(scene, { x: X - 2.2, y: 1.2, z: -3.0, w: 1.0, h: 0.45, text: ['JUAL PISANG'], bg: '#f6e7c8', post: 1.0 });
[[-2.8, -1.0, '#c46a44'], [-2.4, -0.8, '#5a7a9a'], [2.6, -0.6, '#c46a44']].forEach(([dx, dz, p], i) => S.plant(scene, { x: X + dx, z: dz, s: 0.7 + i * 0.1, pot: p }));
S.cardboard(scene, { x: X + 2.2, z: -1.6, w: 0.6, h: 0.4, d: 0.45, rotY: 0.3 });
const anak = st.actor(C.anakKos, { x: X - 0.4, z: 1.2, yaw: 1.2 });
const pemuda = st.actor(C.pemuda, { x: X + 1.0, z: 0.4, yaw: -0.4 });

// ---- location 3: bright day street, around x = 200 ----
const Z = 200;
S.ground(scene, { x: Z, z: -6, w: 40, d: 30, kind: 'paving' });
S.road(scene, { x: Z, z: -12, len: 40, w: 5, rotY: Math.PI / 2 });
S.house(scene, { x: Z - 4, z: -6, wall: '#f2e6d4', trim: '#d97a4a' }); S.house(scene, { x: Z + 4, z: -7, wall: '#cfe1ea', trim: '#3f6fa0' });
S.tree(scene, { x: Z + 6.5, z: -3, s: 1.1 }); S.leafShadow(scene, { x: Z + 1.5, z: 1.2, w: 8, d: 5, seed: 8 });
S.bunting(scene, { a: [Z - 4, 3.0, -2.5], b: [Z + 4, 3.1, -2.0], sag: 0.4, seed: 5 });
S.sign(scene, { x: Z - 1.6, y: 1.25, z: -2.6, w: 1.1, h: 0.5, text: ['GANG MAWAR', 'RT 03'], bg: '#2f6a8a', fg: '#ffffff', frame: '#1f3a4a', post: 1.0 });
S.fence(scene, { x: Z + 2.2, z: -2.4, len: 3.0 }); [[-3.0, -1.6], [3.6, -1.2]].forEach(([dx, dz], i) => S.plant(scene, { x: Z + dx, z: dz, s: 0.8, pot: i ? '#c46a44' : '#5a7a9a' })); S.banana(scene, { x: Z - 6, z: -2.5, seed: 4 }); S.lampPost(scene, { x: Z + 2.6, z: -1.4 });
const nenek = st.actor(C.nenek, { x: Z - 0.6, z: 0, yaw: 0.35 });
const gadis = st.actor(C.gadis, { x: Z + 0.6, z: 0.2, yaw: -0.35 });

// ---- shots: hard cuts, ~1.6-2.2 s each; smoke wipe ONLY for the time jump (cover at the cut, 4.0 s) ----
const SMOKE = { a: 3.65, b: 4.35 };   // ~0.7 s like ref B 0:06.9-0:07.5
const SHOTS = [
  // V9.2: character shots use S.frameShot(actor(s), size, { az, elev, fov }) -> eyes on the measured eye line,
  // head size per shot size (SHOT table). Hand-written { from, to } only for inserts without a character.
  { a: 0.0, b: 2.0, mode: 'malam', sky: false, center: [0, 0, 0],                                                    // 3/4 medium, night corridor
    cam: () => S.frameShot(buKos, 'medium', { az: 0.35, fov: 38, push: 0.1 }),
    act: (t) => buKos.setPose({ expr: t < 1.1 ? 'suspicious' : 'worried', armL: 'hip', armR: 'phone', prop: 'phone', yaw: 0.5 }).update(t, 1) },
  { a: 2.0, b: 4.0, mode: 'malam', sky: false, center: [0, 0, 0], // insert of a wall object: no blur (the wall is in the focus plane), wide enough to keep the wall around it
    cam: { from: [0.1, 1.6, 0.4], to: [0.2, 1.95, -2.42], fov: 46, push: 0.12 } },   // (a full-frame clock face measured 72 % flat blocks)
  { a: 4.0, b: 6.2, mode: 'pagi', center: [X, 0, -1],  size: 9,                                                       // morning yard, character walks in
    cam: () => S.frameShot(pemuda, 'full', { az: 0.1, fov: 44, x: 0.62, push: 0.06 }),
    act: (t, u) => { anak.root.position.set(X - 1.6 + u * 1.4, 0, 1.4); anak.setPose({ expr: 'happy', yaw: 1.4, walk: t * 8, prop: 'bag', armR: 'hold' }).update(t, 2);
      pemuda.setPose({ expr: 'neutral', armL: 'down', armR: 'scratch', yaw: -0.4 }).update(t, 3); } },
  { a: 6.2, b: 8.0, mode: 'pagi', center: [X, 0, -1], size: 9, focus: () => [pemuda.root], blur: 3,                  // close-up reaction, background blurred
    cam: () => S.frameShot(pemuda, 'close', { az: 0.25, fov: 30, push: 0.08 }),
    act: (t) => pemuda.setPose({ expr: t < 6.9 ? 'surprised' : 'shock', armL: 'open', armR: 'open', yaw: -0.4, sweat: true }).update(t, 3) },
  { a: 8.0, b: 10.0, mode: 'siang', center: [Z, 0, -1], size: 10,                                                     // bright day wide, two-shot
    cam: () => S.frameShot([nenek, gadis], 'full', { az: 0.05, fov: 36, push: 0.07 }),
    act: (t) => { nenek.setPose({ expr: 'smile', armL: 'clasp', armR: 'clasp', yaw: 0.35 }).update(t, 4); gadis.setPose({ expr: t < 9 ? 'talk' : 'laugh', armR: 'wave', yaw: -0.35 }).update(t, 5); } },
];
export const TOTAL = Math.round(SHOTS[SHOTS.length - 1].b * FPS);
const FADE = 0.5;   // seconds of fade to black at the end (refs A/C); or leave 0 here and use finish.sh FADE_OUT

window.renderFrame = (f) => {
  const t = f / FPS, sh = SHOTS.find((s) => t >= s.a && t < s.b) ?? SHOTS[SHOTS.length - 1], u = Math.min(1, (t - sh.a) / (sh.b - sh.a));
  st.setMode(sh.mode, { center: sh.center, size: sh.size ?? 7, sky: sh.sky ?? sh.mode !== 'interior' });
  sh.act?.(t, u);
  S.shotCam(st.camera, typeof sh.cam === 'function' ? sh.cam() : sh.cam, u);
  const smoke = t > SMOKE.a && t < SMOKE.b ? (t - SMOKE.a) / (SMOKE.b - SMOKE.a) : 0;
  const end = SHOTS[SHOTS.length - 1].b, fade = FADE ? Math.max(0, (t - (end - FADE)) / FADE) : 0;
  st.render({ focus: sh.focus?.(), blur: sh.blur ?? 0, smoke, fade });   // grade defaults to GRADE[mode]
};
window.TOTAL = TOTAL;
window.renderFrame(0);
window.ready = true;
