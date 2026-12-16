// Motion helpers: smooth, continuous, "animated" movement for cameras and cards.
// Import in story.js:  import { M } from './motion.js';
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
export const ramp = (f, a, b) => clamp((f - a) / (b - a));
export const M = {
  smooth: (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); },           // smootherstep (glides)
  easeOut: (t) => 1 - Math.pow(1 - clamp(t), 3),                                          // fast start, soft land (reference "burst" moves)
  easeIn: (t) => Math.pow(clamp(t), 3),
  back: (t, s = 1.7) => { t = clamp(t) - 1; return t * t * ((s + 1) * t + s) + 1; },        // overshoot then settle (pops, arrivals)
  anticip: (t, s = 0.12) => { t = clamp(t); return t < 0.25 ? -s * Math.sin(t / 0.25 * Math.PI) : M.back((t - 0.25) / 0.75); }, // wind-up then go
  spring: (t, freq = 3, damp = 5) => { t = Math.max(0, t); return 1 - Math.exp(-damp * t) * Math.cos(freq * 2 * Math.PI * t); },  // settle wobble (t in s)
};
/** Centripetal Catmull-Rom through 3D points; u in [0,1] over the whole path (constant-ish speed). */
export const spline = (pts, u) => {
  const n = pts.length - 1, x = clamp(u) * n, i = Math.min(n - 1, Math.floor(x)), t = x - i;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
  return p1.map((_, k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t));
};
/** Camera from keys {f,pos,look,fov,roll,ease?}. 3+ keys inside one glide use a spline (no corners).
 *  Optional creep can add a subtle push-in; it is off by default so holds remain intentional. */
export const camFromKeys = (K, f, { creep = 0, kicks = [] } = {}) => {
  let c;
  if (f <= K[0].f) c = { ...K[0] };
  else if (f >= K[K.length - 1].f) c = { ...K[K.length - 1] };
  else {
    const i = K.findIndex((k, j) => f >= k.f && f <= K[j + 1].f), a = K[i], b = K[i + 1];
    const ease = M[b.ease || 'smooth'], t = ease((f - a.f) / (b.f - a.f));
    if (b.path) { // optional via-points for curved moves: b.path = [[x,y,z], ...]
      const pts = [a.pos, ...b.path, b.pos]; c = { pos: spline(pts, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll || 0, b.roll || 0, t) };
    } else c = { pos: lerp3(a.pos, b.pos, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll || 0, b.roll || 0, t) };
  }
  c.fov *= 1 - creep * Math.max(0, f - K[0].f) * 0.15; // gentle push-in during holds
  for (const k of kicks) { const d = f - k.f; if (d >= 0 && d < 7) { const s = (d % 2 ? -1 : 1) * k.a * (1 - d / 7); c.look = [c.look[0], c.look[1] + s * 3, c.look[2] + s * 2]; c.roll = (c.roll || 0) + s * 20; } }
  return c;
};
/** Default push-in (reference video): FOV multiplier that narrows by `amount` (0.05-0.12)
 *  across a shot [f0,f1] with an ease-in-out curve. Usage: cam.fov *= pushIn(f, s.f0, s.f1, 0.08). */
export const pushIn = (f, f0, f1, amount = 0.08) => 1 - amount * M.smooth((f - f0) / Math.max(1, f1 - f0));
/** V9 grade presets for the legacy main.js renderer (reads sat, vig, gain, lift); same mode names as scene3d.js
 *  (siang | pagi | interior | malam), measured on the three V9 reference videos. Vignette is mode dependent:
 *  none in bright day, mild in warm morning/interiors, strong at night. Flashback SEPIA is applied in finish.sh. */
export const GRADE = {
  siang:    { sat: 1.05, vig: 0.05, gain: '#ffffff', lift: '#000000' },   // saturated blue sky, bright sun (ref A rooftop)
  pagi:     { sat: 1.00, vig: 0.15, gain: '#fff2e0', lift: '#060302' },   // warm low sun, yellow-peach sky (refs A alley, C market)
  interior: { sat: 0.95, vig: 0.12, gain: '#fbf6ee', lift: '#000000' },   // daylight indoors, warm neutral walls
  malam:    { sat: 0.90, vig: 0.45, gain: '#c8d0e4', lift: '#04050a' },   // night: blue-grey ambient, warm bulbs, strong vignette (ref B)
};
/** Idle life for a card: breathing bob + small sway, deterministic per seed. Use on EVERY on-screen character. */
export const idle = (f, seed = 1, fps = 60) => {   // motion is authored on a 30-fps scale and converted, so it lasts the same seconds at 60 fps
  const f30 = f * 30 / fps;
  return {
    bob: 0.006 * Math.sin((f30 + seed * 11) * 0.11),
    tilt: 1.2 * Math.sin((f30 + seed * 7) * 0.05),
    headTilt: 1.5 * Math.sin((f30 + seed * 5) * 0.037 + 1),
  };
};
/** Blink: preserve the reference blink rhythm (authored at 30 fps) at any output FPS; default = output rate 60. */
export const blinkAt = (f, seed, fps = 60) => {
  const scale = fps / 30, per = Math.round((38 + (seed * 17) % 31) * scale);
  const ph = (f + Math.round(seed * 13 * scale)) % per, shut = Math.max(2, Math.round(4 * scale));
  return ph < shut / 2 ? 0.5 : ph < shut ? 1 : 0;
};
/** Walk: phase for step cycles + planted travel. Frame inputs use fps=60 (output rate) unless overridden. */
export const walk = (f, f0, speed = 1.1, stride = 0.8, fps = 60) => { const t = Math.max(0, f - f0) / fps; return { dist: t * speed, phase: (t * speed / (2 * stride)) % 1 }; };
/** Round values used in card keys so canvas redraws happen only when the pose visibly changes. */
export const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
