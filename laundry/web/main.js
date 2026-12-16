// "Punya Mesin Cuci, Ibu Tetap ke Laundry Tiap Sabtu" — Ternyata… Short, 54 s @ 60 FPS, 1080x1920.
// Timeline follows the recorded VO (work/words.json). Three locations: home (x 0), laundry inside (x 100),
// laundry street front (x 200). Subtitles and the final fade are added by finish.sh.
import * as THREE from './lib/three.module.js';
import * as S from './scene3d.js';

export const FPS = 60;
const st = S.createStage();
const { scene } = st;

// ---------- cast (this story only) ----------
const CAST = {
  aku: { build: 'child', scale: 1.08, skin: '#c8875a', hair: 'short', hairColor: '#2a2226', top: { kind: 'tee', color: '#3fa39a', pattern: 'stripes', patternColor: '#e9f2ee' }, bottom: { kind: 'shorts', color: '#2f3f5f' }, shoes: '#3a3a44' },
  ibu: { build: 'woman', skin: '#c98a5c', headwear: { type: 'hijab', color: '#8e2f45' }, top: { kind: 'blouse', color: '#e2b04a', pattern: 'dots', patternColor: '#8e2f45' }, sleeves: 'long', bottom: { kind: 'skirt', color: '#6b4a34', pattern: 'batik', patternColor: '#d9a85a' } },
  buRah: { build: 'woman', skin: '#d29464', hair: 'bun', hairColor: '#2c2426', top: { kind: 'blouse', color: '#f0a2b4', pattern: 'plaid', patternColor: '#ffffff' }, sleeves: 'short', bottom: { kind: 'skirt', color: '#34507a' } },
  arisan1: { build: 'woman', skin: '#c4855a', headwear: { type: 'hijab', color: '#3f8f5a', long: true }, top: { kind: 'blouse', color: '#f4efe4', pattern: 'flowers', patternColor: '#d9606a' }, sleeves: 'long', bottom: { kind: 'skirt', color: '#2f6a50' } },
  arisan2: { build: 'woman', skin: '#cf9466', headwear: { type: 'hijab', color: '#7a5aa8' }, top: { kind: 'blouse', color: '#ee8a46', pattern: 'vstripes', patternColor: '#f6d29a' }, sleeves: 'long', bottom: { kind: 'skirt', color: '#4a3a5a', pattern: 'checker', patternColor: '#8a6ab0' } },
  arisan3: { build: 'elder', skin: '#c08458', hair: 'bun', grayHair: true, top: { kind: 'kebaya', color: '#7fb3d8', buttons: 3, buttonColor: '#eef4f8' }, sleeves: 'long', bottom: { kind: 'skirt', color: '#5a4436', pattern: 'stripes', patternColor: '#c9a46a' } },
};

// ---------- story props ----------
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
// plastic laundry bag (kresek): squashed body + two loop handles; tag = small nota stapled on the front
function kresek(parent, { x = 0, y = 0, z = 0, color = '#e98aa8', rotY = 0, tag = false, s = 1 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY; g.scale.setScalar(s); parent.add(g);
  const m = S.mat(color, { surface: 'grain' });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), m); body.scale.set(0.34, 0.36, 0.24); body.position.y = 0.17; body.castShadow = true; body.receiveShadow = true; g.add(body);
  [-0.07, 0.07].forEach((hx) => { const h = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 8, 16, Math.PI), m); h.position.set(hx, 0.33, 0); h.castShadow = true; g.add(h); });
  const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), S.mat('#5a7ab8', { surface: 'cloth' })); tuft.scale.set(0.16, 0.06, 0.1); tuft.position.y = 0.34; g.add(tuft);   // the same clothes peek out of every bag
  if (tag) {
    const t = canvasTex(128, 160, (c, w, h) => { c.fillStyle = '#fbf8ef'; c.fillRect(0, 0, w, h); c.fillStyle = '#c03a3a'; c.fillRect(0, 0, w, 30); c.fillStyle = '#fff'; c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.fillText('NOTA', w / 2, 23);
      c.fillStyle = '#333'; c.font = 'bold 28px sans-serif'; c.fillText(tag, w / 2, 78); c.fillRect(18, 100, 92, 5); c.fillRect(18, 116, 70, 5); c.fillRect(18, 132, 82, 5); });
    const tm = [S.mat('#eee'), S.mat('#eee'), S.mat('#eee'), S.mat('#eee'), new THREE.MeshLambertMaterial({ map: t }), S.mat('#eee')];
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.004), tm); p.position.set(0.02, 0.2, 0.135); p.rotation.z = -0.12; g.add(p);
  }
  return g;
}
// stack of nota slips (one box, striped edge texture); grows by scale.y
function notaStack(parent, { x = 0, y = 0, z = 0 } = {}) {
  const side = canvasTex(64, 256, (c, w, h) => { c.fillStyle = '#f6f1e2'; c.fillRect(0, 0, w, h); for (let i = 0; i < h; i += 32) { c.fillStyle = i % 96 ? '#ece3cc' : '#e4b4a8'; c.fillRect(0, i, w, 10); } });
  side.wrapS = side.wrapT = THREE.RepeatWrapping;
  const top = canvasTex(128, 96, (c, w, h) => { c.fillStyle = '#fbf8ef'; c.fillRect(0, 0, w, h); c.fillStyle = '#c03a3a'; c.fillRect(0, 0, w, 18); c.fillStyle = '#444'; for (let r = 0; r < 3; r++) c.fillRect(14, 32 + r * 20, 70 + (r % 2) * 25, 9); });
  const sm = new THREE.MeshLambertMaterial({ map: side }), tm = new THREE.MeshLambertMaterial({ map: top });
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.17, 1, 0.12), [sm, sm, tm, sm, sm, sm]); m.position.y = 0.5; m.castShadow = true; m.receiveShadow = true; g.add(m);
  g.setH = (h) => { g.scale.y = Math.max(0.004, h); side.repeat.set(1, Math.max(0.05, h)); };
  return g;
}
// front-loading washing machine with a spinning drum
function washer(parent, { x = 0, z = 0, rotY = 0, color = '#f2f2ee' } = {}) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; parent.add(g);
  S.box(g, 0.6, 0.85, 0.58, color, 0, 0.425, 0, { surface: 'metal' });
  S.box(g, 0.56, 0.1, 0.02, '#cfd4da', 0, 0.77, 0.3, { ink: false });
  [[-0.18, '#3a8ad0'], [-0.1, '#e0a030'], [0.16, '#d04040']].forEach(([bx, c]) => S.box(g, 0.04, 0.04, 0.015, c, bx, 0.77, 0.318, { ink: false }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 12, 40), S.mat('#8a929c', { surface: 'metal' })); ring.position.set(0, 0.4, 0.31); ring.castShadow = true; g.add(ring);
  const drumTex = canvasTex(256, 256, (c, w, h) => { const gr = c.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, '#5a7088'); gr.addColorStop(1, '#1c2632'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { c.fillStyle = `hsla(${(i * 47) % 360},65%,${45 + (i % 4) * 8}%,0.55)`; c.beginPath(); c.arc(128 + Math.cos(i * 2.3) * (20 + i * 2.2), 128 + Math.sin(i * 2.3) * (20 + i * 2.2), 8 + (i % 5) * 3, 0, 7); c.fill(); } const cols = ['#e04a5a', '#f0c040', '#4aa0e0', '#f4f4f0', '#5ab070'];
    for (let i = 0; i < 9; i++) { c.fillStyle = cols[i % cols.length]; c.beginPath(); c.ellipse(128 + Math.cos(i * 0.7) * 55, 128 + Math.sin(i * 0.7) * 55, 46, 24, i, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(190,225,255,0.25)'; c.beginPath(); c.ellipse(95, 80, 60, 28, -0.6, 0, 7); c.fill(); });
  const drum = new THREE.Mesh(new THREE.CircleGeometry(0.16, 40), new THREE.MeshLambertMaterial({ map: drumTex })); drum.position.set(0, 0.4, 0.305); g.add(drum);
  g.userData.drum = drum; return g;
}
// puppet prop: a kresek held by its handles
const bagProp = (color) => (g, { x, y, paint }) => {
  paint(g, () => { g.beginPath(); g.moveTo(x - 0.14, y + 0.12); g.quadraticCurveTo(x - 0.24, y + 0.62, x - 0.02, y + 0.66); g.lineTo(x + 0.1, y + 0.66); g.quadraticCurveTo(x + 0.3, y + 0.6, x + 0.16, y + 0.12); g.closePath(); }, color, { shadow: null });
  g.lineWidth = 0.035; g.strokeStyle = '#1d1a1f'; g.beginPath(); g.moveTo(x - 0.1, y + 0.14); g.quadraticCurveTo(x, y - 0.12, x + 0.12, y + 0.14); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(x - 0.06, y + 0.34, 0.04, 0.13, 0.2, 0, 7); g.fill();
};

// ---------- location 1: home, x = 0 ----------
const HOME = S.room(scene, { x: 0, z: 0, w: 4.4, d: 4.2, wall: '#efe2c6', side: '#a9cbd0', floor: '#d8d0c4', grunge: 0.3, seed: 11 });
const WM = washer(HOME, { x: -1.2, z: -1.7 });
S.box(HOME, 0.08, 0.12, 0.03, '#f6f4ee', -0.65, 0.55, -2.085, { ink: false });        // wall socket, 1.5 cm proud of the wall
S.box(HOME, 0.03, 0.03, 0.4, '#2a2a2a', -0.82, 0.5, -1.86, { ink: false });             // plug cord to the socket
const detergent = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.2, 16), S.mat('#3a7ad0')); detergent.position.set(-1.38, 0.96, -1.75); detergent.castShadow = true; HOME.add(detergent);
const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.21, 0.38, 20), S.mat('#3fb0a0', { surface: 'cloth' })); basket.position.set(-0.45, 0.19, -1.6); basket.castShadow = true; HOME.add(basket);
S.windowFrame(HOME, { x: 0.8, y: 1.7, z: -2.03, w: 1.1, h: 1.0, glass: '#bfe0f0' });
S.sunPatch(HOME, { x: 0.7, z: -0.8, w: 1.2, d: 1.0 });
S.shelf(HOME, { x: 1.85, z: -1.3, w: 0.8, h: 1.6, rotY: -Math.PI / 2, color: '#8a6446' });
S.calendar(HOME, { x: 0.0, y: 1.75, z: -2.075, w: 0.36, h: 0.48 });
S.sign(HOME, { x: -1.2, y: 1.55, z: -2.07, w: 0.5, h: 0.32, text: ['RUMAH', 'KITA'], bg: '#fdf3df', fg: '#8e2f45', frame: '#8a6446' });
S.plant(HOME, { x: 1.5, z: -1.85, s: 0.8, pot: '#c46a44' });
S.clothesline(HOME, { x: 0.9, z: -1.2, len: 1.6, h: 1.55, cloths: ['#d84a8a', '#4ab0e0', '#f2c93a', '#6ac06a', '#8a5ad8'], seed: 3 });   // indoor drying rack: the machine is used for other things
S.box(HOME, 1.4, 0.015, 0.9, '#3f7ad0', 0.2, 0.0085, 0.4, { surface: 'cloth', ink: false });   // rug
S.door(HOME, { x: -2.17, z: 0.6, rotY: Math.PI / 2, color: '#7a5038' });
S.box(HOME, 0.8, 0.02, 0.5, '#c94a3a', -1.3, 0.011, 0.6, { surface: 'cloth', ink: false });   // door mat
S.ground(scene, { x: 0, z: 5.1, w: 4.4, d: 6, kind: 'tiles', color: '#d8d0c4' });   // floor continues toward the camera
const aku = st.actor(CAST.aku, { x: -0.2, z: 0.2, yaw: 0.2 });
const ibuHome = st.actor(CAST.ibu, { x: 1.2, z: -0.4, yaw: -Math.PI / 2 });

// ---------- location 2: inside the laundry, x = 100 ----------
const L = S.room(scene, { x: 100, z: 0, w: 5.2, d: 4.6, wall: '#cfe6ea', side: '#f3d9df', floor: '#e6e2da', tile: 0.4, grunge: 0.25, seed: 21 });
// L is a group at x 100: children use local coordinates (back wall inner face z = -2.3, side walls x = +-2.6)
const counter = S.box(L, 0.6, 1.0, 1.9, '#c98a5a', 1.2, 0.5, -0.25, { surface: 'wood' });
S.box(L, 0.7, 0.04, 2.0, '#8a5a3a', 1.2, 1.02, -0.25, { surface: 'wood' });            // counter top
const COUNTER_TOP = 1.04;
const scaleM = S.box(L, 0.26, 0.06, 0.22, '#d8dde2', 1.25, COUNTER_TOP + 0.03, -0.95, { surface: 'metal' });
S.box(L, 0.12, 0.08, 0.02, '#2a3a2a', 1.25, COUNTER_TOP + 0.1, -1.07, { ink: false });   // scale display
[[-2.0, '#f2f2ee'], [-1.3, '#e8eef2'], [-0.6, '#f2f2ee']].forEach(([wx, c]) => washer(L, { x: wx, z: -1.95, color: c }));
S.sign(L, { x: -1.3, y: 2.75, z: -2.27, w: 2.0, h: 0.5, text: ['LAUNDRY WANGI'], bg: '#f6c2cf', fg: '#7a1f3a', frame: '#7a1f3a' });
S.sign(L, { x: 1.2, y: 2.15, z: -2.27, w: 1.0, h: 0.62, text: ['CUCI KERING', 'SETRIKA', 'Rp6.500 / KG'], bg: '#fffaf0', fg: '#2a4a7a', frame: '#2a4a7a' });
S.clock(L, { x: 0.3, y: 2.4, z: -2.255, r: 0.18, hours: 8, minutes: 40 });
S.box(L, 0.02, 1.15, 1.4, '#b8844e', -2.58, 1.55, -0.6, { surface: 'wood' });   // cork notice board, 1 cm off the wall
[[-1.08, 1.88, ['LES MENGAJI', 'SORE HARI'], '#e8f4d8', '#2f6a3a'], [-1.08, 1.22, ['DIJUAL', 'KUE BASAH'], '#ffe2a8', '#8a4a1a'], [-0.12, 1.88, ['SENAM', 'MINGGU PAGI'], '#d8e8ff', '#2a4a8a'], [-0.12, 1.22, ['KERJA BAKTI', 'RT 05'], '#ffd8e0', '#8a1f3a']].forEach(([fz, fy, tx, bg, fg]) =>
  S.sign(L, { x: -2.54, y: fy, z: fz, rotY: Math.PI / 2, w: 0.3, h: 0.24, text: tx, bg, fg, frame: fg }));
const KOP = S.sign(L, { x: -2.54, y: 1.55, z: -0.6, rotY: Math.PI / 2, w: 0.56, h: 0.74,
  text: ['KOPERASI MAJU BERSAMA', 'SYARAT PINJAMAN', 'MODAL USAHA:', 'MINIMAL 90 NOTA', 'SEBULAN'], bg: '#fbfaf4', fg: '#22324a', frame: '#c03a3a' });
S.sign(L, { x: -2.57, y: 1.7, z: 0.6, rotY: Math.PI / 2, w: 0.5, h: 0.36, text: ['HARAP', 'ANTRE'], bg: '#fff1c2', fg: '#7a3a1a', frame: '#7a3a1a' });
S.clothesline(L, { x: -1.3, z: -1.45, len: 2.3, h: 2.15, cloths: ['#e85a6a', '#f2c93a', '#4aa0d8', '#7ac06a', '#f4f4ee', '#c86ad8'], seed: 8 });   // dried orders hanging over the machines
S.sign(L, { x: -2.57, y: 2.25, z: 1.15, rotY: Math.PI / 2, w: 0.42, h: 0.3, text: ['WIFI', 'GRATIS'], bg: '#5ab0e0', fg: '#ffffff', frame: '#2a5a8a' });
S.calendar(L, { x: -2.583, y: 1.55, z: -1.65, rotY: Math.PI / 2, w: 0.34, h: 0.46 });
S.bunting(L, { a: [-2.55, 3.1, -1.2], b: [2.55, 3.1, -1.2], sag: 0.3, seed: 12 });   // grand-opening flags, still up after two months
S.shopShelf(L, { x: 2.35, z: -1.4, w: 1.2, h: 1.9, rows: 4, rotY: -Math.PI / 2, color: '#9a7050', seed: 13 });
S.plant(L, { x: 2.2, z: 1.6, s: 0.9, pot: '#5a7a9a' });
[[-2.2, 1.0], [-2.2, 1.6]].forEach(([cx, cz]) => S.chair(L, { x: cx, z: cz, rotY: Math.PI / 2, color: '#d04848' }));
// finished orders on the floor along the back wall (more every Saturday)
const PILE = []; const pcol = ['#e98aa8', '#eef0ee', '#6fa8dc', '#f0c86a'];
for (let i = 0; i < 12; i++) PILE.push(kresek(L, { x: -2.25 + (i % 6) * 0.36, y: 0, z: -1.25 + Math.floor(i / 6) * 0.32, color: pcol[i % 4], rotY: (i * 0.7) % 1 - 0.5, s: 0.9 }));
// Ibu's three bags on the counter, each with its own nota
const BAGS = [0, 1, 2].map((i) => kresek(L, { x: 1.2, y: COUNTER_TOP, z: -0.35 + i * 0.3, color: '#e98aa8', rotY: -Math.PI / 2 + 0.15 * (i - 1), tag: ['047', '048', '049'][i] }));
const NOTA = notaStack(L, { x: 1.2, y: COUNTER_TOP, z: 0.55 });
S.ground(scene, { x: 100, z: 5.3, w: 5.2, d: 6, kind: 'tiles', color: '#e6e2da' });
const buRah = st.actor(CAST.buRah, { x: 101.8, z: -0.25, yaw: -Math.PI / 2 });
const ibu = st.actor(CAST.ibu, { x: 100.35, z: -0.1, yaw: Math.PI / 2 });
const ar1 = st.actor(CAST.arisan1, { x: 99.55, z: 0.35, yaw: Math.PI / 2 - 0.2 });
const ar2 = st.actor(CAST.arisan2, { x: 98.8, z: 0.55, yaw: Math.PI / 2 - 0.15 });
const ar3 = st.actor(CAST.arisan3, { x: 98.05, z: 0.7, yaw: Math.PI / 2 - 0.1 });
[[99.55, 0.35], [98.8, 0.55], [98.05, 0.7]].forEach(([qx, qz], k) => [0, 1].forEach((j) => kresek(scene, { x: qx - 0.32 + j * 0.0, y: 0, z: qz - 0.32 - j * 0.3, color: pcol[(k + j) % 4], rotY: 0.3 * j, s: 0.85 })));
const akuL = st.actor(CAST.aku, { x: 98.4, z: 1.75, yaw: 0.9 });

// ---------- location 3: street front of the laundry, x = 200 ----------
S.ground(scene, { x: 200, z: -4, w: 40, d: 30, kind: 'paving' });
S.road(scene, { x: 200, z: 4.2, len: 40, w: 4.5, rotY: Math.PI / 2 });
S.box(scene, 6.2, 3.4, 0.3, '#f6d9de', 200, 1.7, -3.15, { cast: false, surface: 'plaster' });   // facade wall
S.box(scene, 1.3, 2.2, 0.06, '#2d3f52', 199.2, 1.1, -2.97, { ink: false });                       // open glass door
S.box(scene, 1.6, 1.2, 0.06, '#3a5068', 201.2, 1.4, -2.97, { ink: false });                       // shop window
S.windowFrame(scene, { x: 201.2, y: 1.4, z: -2.9, w: 1.6, h: 1.2, frame: '#f4f2ee', glass: '#3a5068' });
S.sign(scene, { x: 200, y: 2.85, z: -2.95, w: 3.6, h: 0.62, text: ['LAUNDRY WANGI BU RAH'], bg: '#f6c2cf', fg: '#7a1f3a', frame: '#7a1f3a' });
const awning = S.box(scene, 6.4, 0.06, 1.1, '#5aa0b8', 200, 3.35, -2.5, { surface: 'metal' }); awning.rotation.x = 0.22;
const PRICE = S.sign(scene, { x: 201.9, y: 1.15, z: -1.2, rotY: -0.25, w: 0.9, h: 0.7, text: ['KILOAN', 'Rp6.500', '/ KG'], bg: '#fffaf0', fg: '#c03a3a', frame: '#2a4a7a', post: 0.8 });
S.sign(scene, { x: 198.0, y: 1.7, z: -2.97, w: 0.6, h: 0.34, text: ['BUKA'], bg: '#e9f7e4', fg: '#2f7a3a', frame: '#2f7a3a' });
S.house(scene, { x: 206.6, z: -5.2, wall: '#e4ecd6', trim: '#6a8f4a' });
S.house(scene, { x: 193.2, z: -5.6, wall: '#f0e2c8', trim: '#c46a44' });
S.tree(scene, { x: 203.8, z: -1.9, s: 1.1 });
S.leafShadow(scene, { x: 203.3, z: -0.6, w: 4.5, d: 3.5, seed: 9 });
[[196.6, -2.2, '#c46a44'], [197.3, -2.3, '#5a7a9a'], [203.0, -2.6, '#c46a44']].forEach(([px, pz, p]) => S.plant(scene, { x: px, z: pz, s: 0.85, pot: p }));
S.bunting(scene, { a: [203.4, 2.6, -1.6], b: [206.0, 2.8, -1.0], sag: 0.2, seed: 6 });
S.lampPost(scene, { x: 196.0, z: 1.4 });
const ibuOut = st.actor(CAST.ibu, { x: 197.6, z: -1.0, yaw: Math.PI / 2 });

// ---------- shots (seconds, from the VO timeline) ----------
const bagPink = bagProp('#e98aa8');
const SH = [];
const shot = (a, b, o) => SH.push({ a, b, ...o });
const HOMEC = { mode: 'interior', center: [0, 0, -0.5], size: 5, sky: false };
const LAUC = { mode: 'interior', center: [100, 0, -0.3], size: 6, sky: false };
const OUTC = { mode: 'pagi', center: [200, 0, -1.5], size: 9 };

// 1 "Di rumahku ada mesin cuci." Ibu walks past the washer with a bag
let cam1 = null;   // static camera: a camera that follows the walk makes the floor grout shimmer
shot(0.0, 2.1, { ...HOMEC, cam: () => (cam1 ??= (() => { const p = ibuHome.root.position.clone(); ibuHome.root.position.set(0.35, 0, -0.6); const c = S.frameShot(ibuHome, 'full', { az: 0.15, fov: 44, x: 0.5, push: 0 }); ibuHome.root.position.copy(p); return c; })()),
  act: (t, u) => { ibuHome.root.position.set(0.35, 0, -0.6); ibuHome.setPose({ expr: 'neutral', armR: 'hold', prop: bagPink, yaw: -Math.PI / 2 }).update(t, 1);
    aku.root.position.set(-1.9, 0, 0.6); aku.setPose({ expr: 'suspicious', yaw: 0.9 }).update(t, 2); } });
// 2 "Masih bagus," insert washer
shot(2.1, 3.3, { ...HOMEC, focus: () => [WM], blur: 7, cam: { from: [-0.55, 1.0, -0.35], to: [-1.2, 0.5, -1.7], fov: 40, push: 0.1 } });
// 3 "tapi Ibu malah bayar orang buat mencuci." narrator to camera
shot(3.3, 5.9, { ...HOMEC, focus: () => [aku.root], blur: 4, cam: () => S.frameShot(aku, 'close', { az: 0.1, fov: 30, push: 0.08 }),
  act: (t) => { aku.root.position.set(-0.2, 0, 0.2); aku.setPose({ expr: t < 4.4 ? 'suspicious' : 'talk', armL: 'hip', armR: t < 4.4 ? 'down' : 'point', yaw: 0.1 }).update(t, 2); } });
// 4 "Tiap Sabtu, Ibu bawa cucian ke Laundry Wangi Bu Rah." street wide
shot(5.9, 9.4, { ...OUTC, cam: { from: [199.7, 1.5, 5.2], to: [200.0, 1.9, -3.0], fov: 46, push: 0.08 },
  act: (t, u) => { ibuOut.root.position.set(198.5 + u * 0.7, 0, -0.2 - u * 2.0); ibuOut.setPose({ expr: 'smile', armR: 'hold', prop: bagPink, walk: t * 7, yaw: Math.PI - 0.35 }).update(t, 3); } });
// 5 "Enam ribu lima ratus sekilo." insert price board on the street
shot(9.4, 11.5, { ...OUTC, cam: { from: [201.1, 1.35, 1.5], to: [201.8, 1.2, -1.4], fov: 40, push: 0.12 } });
// 6 "Aku sempat curiga mesinnya rusak." high angle, narrator by the washer
shot(11.5, 14.0, { ...HOMEC, cam: () => S.frameShot(aku, 'medium', { az: 0.5, elev: 0.4, fov: 36, push: 0.06 }),
  act: (t) => { aku.root.position.set(-0.6, 0, -1.2); aku.setPose({ expr: 'suspicious', armL: 'chin', armR: 'hip', yaw: -0.9 }).update(t, 2); } });
// 7 "Aku colok. Menyala. Berputar." low angle insert, the drum spins
shot(14.0, 16.0, { ...HOMEC, cam: { from: [-0.9, 0.3, -0.55], to: [-1.2, 0.42, -1.7], fov: 44, push: 0.08 },
  act: (t) => { WM.userData.drum.rotation.z = t > 14.9 ? -(t - 14.9) * 2.5 : 0; } });
// 8 "Normal." narrator shrugs
shot(16.0, 17.4, { ...HOMEC, focus: () => [aku.root], blur: 4, cam: () => S.frameShot(aku, 'close', { az: -0.35, fov: 30, push: 0.06 }),
  act: (t) => { WM.userData.drum.rotation.z = -(t - 14.9) * 2.5; aku.root.position.set(-0.6, 0, -1.2); aku.setPose({ expr: 'surprised', armL: 'open', armR: 'open', yaw: 0.2 }).update(t, 2); } });
// 9 "Ibu selalu bilang, dipisah ya, tiga plastik," two-shot at the counter
shot(17.4, 20.5, { ...LAUC, cam: () => S.frameShot([ibu, buRah], 'medium', { az: 0.35, fov: 34, push: 0.06 }),
  act: (t) => { ibu.setPose({ expr: Math.floor(t * 5) % 2 ? 'talk' : 'smile', armL: 'down', armR: 'point', yaw: Math.PI / 2 }).update(t, 4);
    buRah.setPose({ expr: 'smile', armL: 'clasp', armR: 'clasp', yaw: -Math.PI / 2 }).update(t, 5); } });
// 10 "padahal isinya baju yang sama." insert: three bags, the same clothes in each
shot(20.5, 22.8, { ...LAUC, focus: () => BAGS, blur: 8, cam: { from: [100.55, 1.5, 0.95], to: [101.2, 1.2, -0.05], fov: 40, push: 0.1 } });
// 11 "Ibu-ibu arisan juga antre di sana." wide on the queue
shot(22.8, 25.3, { ...LAUC, cam: () => S.frameShot([ar1, ar2, ar3], 'wide', { az: 0.2, fov: 44, elev: 0.12, push: 0.05 }),
  act: (t) => { [ar1, ar2, ar3].forEach((a, i) => a.setPose({ expr: ['smile', 'neutral', 'smile'][i], armR: 'hold', prop: bagProp(pcol[i]), yaw: Math.PI / 2 - 0.15 }).update(t, 6 + i)); } });
// 12 "Semuanya bawa tiga plastik." low angle along the queue
shot(25.3, 27.0, { ...LAUC, cam: () => S.frameShot([ar2, ar1], 'full', { az: 0.75, fov: 40, elev: -0.18, push: 0 }),
  act: (t) => { [ar1, ar2, ar3].forEach((a, i) => a.setPose({ expr: 'neutral', armR: 'hold', armL: 'hold', prop: bagProp(pcol[i]), propHand: i % 2 ? 'L' : 'R', yaw: Math.PI / 2 - 0.15 }).update(t, 6 + i)); } });
// 13 "Semuanya bilang, dipisah ya," over the shoulder on arisan1
shot(27.0, 29.3, { ...LAUC, focus: () => [ar1.root], blur: 5, cam: () => S.frameShot(ar1, 'close', { az: 1.0, fov: 30, x: 0.45, push: 0.06 }),
  act: (t) => { ar1.setPose({ expr: Math.floor(t * 5) % 2 ? 'talk' : 'smile', armL: 'down', armR: 'point', yaw: Math.PI / 2 - 0.15 }).update(t, 6);
    buRah.setPose({ expr: 'smile', armL: 'clasp', armR: 'clasp', yaw: -Math.PI / 2 }).update(t, 5); } });
// 14 "menempel di dinding, kertas dari koperasi." the paper in its corner of the wall
shot(29.3, 32.5, { ...LAUC, cam: { from: [98.6, 1.6, 0.9], to: [97.46, 1.5, -0.6], fov: 44, push: 0.1 } });
// 15 "Syarat pinjaman modal, minimal sembilan puluh nota sebulan." closer
shot(32.5, 36.5, { ...LAUC, cam: { from: [99.1, 1.85, 0.2], to: [97.46, 1.45, -0.62], fov: 42, push: 0.08 },   // over a reader's shoulder: the paper among the flyers
  act: (t) => { ar2.root.position.set(98.05, 0, 0.45); ar2.setPose({ expr: 'surprised', armL: 'down', armR: 'point', yaw: -Math.PI / 2 - 0.5 }).update(t, 7); } });
// 16 "Bu Rah baru buka dua bulan." Bu Rah behind the counter
shot(36.5, 38.5, { ...LAUC, cam: () => S.frameShot(buRah, 'medium', { az: 0.45, fov: 34, push: 0 }),
  act: (t) => buRah.setPose({ expr: 'worried', armL: 'clasp', armR: 'scratch', yaw: -Math.PI / 2 + 0.3 }).update(t, 5) });
// 17 "Notanya selalu kurang." high angle insert: a thin nota pad
shot(38.5, 40.1, { ...LAUC, focus: () => [NOTA], blur: 7, cam: { from: [100.8, 1.6, 1.25], to: [101.2, 1.05, 0.55], fov: 36, push: 0.08 },
  act: () => NOTA.setH(0.025) });
// 18 "Rupanya satu plastik itu satu nota." the tags on the bags
shot(40.1, 42.9, { ...LAUC, focus: () => BAGS, blur: 8, cam: { from: [100.55, 1.3, 0.05], to: [101.2, 1.22, -0.05], fov: 34, push: 0.14 } });
// 19 "Sepuluh ibu, tiga plastik, empat Sabtu." high wide on the busy shop
shot(42.9, 45.9, { ...LAUC, cam: () => S.frameShot([ar3, ibu], 'wide', { az: 0.1, elev: 0.5, fov: 46, push: 0.06 }),
  act: (t) => { [ar1, ar2, ar3].forEach((a, i) => a.setPose({ expr: 'smile', armR: 'hold', prop: bagProp(pcol[i]), yaw: Math.PI / 2 - 0.15 }).update(t, 6 + i));
    ibu.setPose({ expr: 'happy', armL: 'clasp', armR: 'clasp', yaw: Math.PI / 2 }).update(t, 4); buRah.setPose({ expr: 'happy', armL: 'hold', armR: 'hold', yaw: -Math.PI / 2 }).update(t, 5); } });
// 20 "Seratus dua puluh nota." the pile grows
shot(45.9, 47.6, { ...LAUC, focus: () => [NOTA], blur: 7, cam: { from: [100.6, 1.5, 1.4], to: [101.2, 1.18, 0.55], fov: 38, push: 0.08 },
  act: (t, u) => NOTA.setH(0.06 + Math.floor(u * 8) / 8 * 0.3) });   // grows in steps: a smoothly rising top face shimmers
// 21 "Jadi Ibu bukan bayar orang buat mencuci." narrator at the door understands
shot(47.6, 50.5, { ...LAUC, focus: () => [akuL.root], blur: 5, cam: () => S.frameShot(akuL, 'close', { az: 0.55, fov: 30, push: 0.07 }),
  act: (t) => akuL.setPose({ expr: t < 48.8 ? 'surprised' : 'smile', armL: 'down', armR: t < 48.8 ? 'mouth' : 'down', yaw: 0.9 }).update(t, 2) });
// 22 "Ibu bayar supaya temannya tidak tutup." the two friends laugh (finish.sh fades to black)
shot(50.5, 54.0, { ...LAUC, cam: () => S.frameShot([ibu, buRah], 'full', { az: 0.2, fov: 36, push: 0.08 }),
  act: (t) => { NOTA.setH(0.36); ibu.setPose({ expr: 'laugh', armL: 'open', armR: 'clasp', yaw: Math.PI / 2 }).update(t, 4); buRah.setPose({ expr: 'laugh', armL: 'mouth', armR: 'hold', yaw: -Math.PI / 2 }).update(t, 5); } });

export const TOTAL = Math.round(SH[SH.length - 1].b * FPS);
window.renderFrame = (f) => {
  const t = f / FPS, sh = SH.find((s) => t >= s.a && t < s.b) ?? SH[SH.length - 1], u = Math.min(1, (t - sh.a) / (sh.b - sh.a));
  if (t < 38.5) NOTA.setH(0.025);
  ibuHome.root.visible = t < 2.1;
  ar2.root.position.set(98.8, 0, 0.55);
  st.setMode(sh.mode, { center: sh.center, size: sh.size, sky: sh.sky ?? true });
  sh.act?.(t, u);
  S.shotCam(st.camera, typeof sh.cam === 'function' ? sh.cam() : sh.cam, u);
  st.render({ focus: sh.focus?.(), blur: sh.blur ?? 0 });
};
window.TOTAL = TOTAL;
window.renderFrame(0);
window.ready = true;
