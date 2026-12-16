// puppet.js — V9 mandatory character layer for the 3D sets: every character is a 2D VECTOR PUPPET (puppet2d.js)
// standing upright in the Three.js set as a camera-facing (Y-axis) billboard, exactly like the three reference
// videos (flat cel-shaded drawings with a thick dark silhouette placed inside low-poly 3D environments).
//   import * as PP from './puppet.js';
//   const bu = PP.createPuppet(PP.CAST_EXAMPLES.ibuKos);         // { root, setPose, update, height, spec }
//   scene.add(bu.root); bu.root.position.set(x, 0, z);            // feet at the origin, metres
//   bu.setPose({ expr: 'suspicious', armR: 'phone', prop: 'phone', yaw: 0.4 }).update(t, seed);
// scene3d.createStage().actor(spec, { x, z, yaw }) wraps this and calls face(camera) before each render; if you use
// createPuppet without the stage, call puppet.face(camera) yourself before renderer.render(). Facing: `yaw` (world, radians, 0 = toward +z) is
// compared with the camera direction every frame -> view 'front' | 'q' (three-quarter, mirrored per side) | 'back'.
// Force a view with pose.view. Light: the drawing carries its own cel shadow (upper-left key, as in the
// references); the set grade tints it via setPuppetTint() (scene3d.setMode does this per mode).
// Contact shadow: soft dark ellipse on the floor (references: soft ellipse under the feet, no hard cast shadow).
import * as THREE from './lib/three.module.js';
import { drawPuppet, puppetBox, CAST_EXAMPLES, EXPR, ARM_POSES, BUILD } from './puppet2d.js';
export { CAST_EXAMPLES, EXPR, ARM_POSES, BUILD };

export const HEAD_M = 0.62;          // metres per d at scale 1 (adult ~1.45 m tall drawing incl. head; reads as ~1.65 m with the big head style)
export const TEX_K = 360;            // canvas px per d (close-ups at 1080x1920 stay sharp)
const MATS = new Set(); let TINT = '#ffffff';
// V9.4 anti Z-fighting: the contact shadow lies ~4 mm above the floor, so it is pulled toward the camera with polygonOffset
// (same values as DECAL in scene3d.js) instead of relying on the depth buffer to separate surfaces 4 mm apart.
const DECAL_PO = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
/** grade tint multiplied over every puppet (scene3d.setMode sets it from LIGHT[mode].tint) */
export function setPuppetTint(hex) { TINT = hex; MATS.forEach((m) => m.color.set(hex)); }

function contactShadow(rx = 0.42, rz = 0.16) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 6, 64, 64, 64); gr.addColorStop(0, 'rgba(25,18,22,0.42)'); gr.addColorStop(0.7, 'rgba(25,18,22,0.18)'); gr.addColorStop(1, 'rgba(25,18,22,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, ...DECAL_PO }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.004; m.renderOrder = 1; m.userData.noaudit = true; /* soft same-colour shadow: overlapping shadows blend identically in any order */ return m;
}

export function createPuppet(spec, opts = {}) {
  const box = puppetBox(spec), d = HEAD_M;
  const W = Math.ceil(box.w * TEX_K), H = Math.ceil(box.h * TEX_K);
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide, color: TINT });
  MATS.add(mat);
  // plane: width box.w*d, height box.h*d; bottom of the drawing's feet sits at y = 0
  const B = BUILD[spec.build ?? 'man'], s = spec.scale ?? 1;
  const feetPx = (box.top + B.total * s) * TEX_K, bottomGap = (H - feetPx) / TEX_K;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(box.w * d, box.h * d), mat);
  plane.position.y = (box.h / 2 - bottomGap) * d;
  const root = new THREE.Group(); root.name = opts.name ?? 'puppet'; root.userData.puppet = true;   // V9.2: frameShot occlusion rays ignore puppets
  const bill = new THREE.Group(); bill.add(plane); root.add(bill);
  const shadowMesh = contactShadow(0.5 * d * s, 0.2 * d * s); root.add(shadowMesh);
  plane.userData.noink = true;

  let pose = {}, key = '', yaw = 0, t0 = 0, seed0 = 0, curView = 'front', curDir = 1;
  const wp = new THREE.Vector3();
  function redraw() {
    const p = { ...pose, view: curView, dir: curDir };
    const k2 = JSON.stringify([p, Math.round((p.walk ?? 0) * 8)]);
    if (k2 === key) return; key = k2;
    ctx.clearRect(0, 0, W, H);
    drawPuppet(ctx, spec, p, { k: TEX_K, ox: W / 2, oy: box.top * TEX_K, shadow: false });
    tex.needsUpdate = true;
  }
  // face the camera around Y and choose the drawn view from the character's own yaw.
  // MUST run before renderer.render() (scene3d's stage.render() calls face() on every actor): matrices are
  // computed before onBeforeRender, so turning the billboard there would lag one frame (wrong facing on the
  // first frame after every hard cut).
  const wq = new THREE.Quaternion(), we = new THREE.Euler();
  function face(camera) {
    root.updateWorldMatrix(true, false); root.getWorldPosition(wp); root.getWorldQuaternion(wq); we.setFromQuaternion(wq, 'YXZ');
    camera.updateMatrixWorld(); const cp = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    const camYaw = Math.atan2(cp.x - wp.x, cp.z - wp.z);
    bill.rotation.y = camYaw - we.y;
    if (!pose.view) {
      let rel = yaw - camYaw; rel = Math.atan2(Math.sin(rel), Math.cos(rel)); const a = Math.abs(rel);
      curView = a < 0.3 ? 'front' : a < 2.2 ? 'q' : 'back'; curDir = rel >= 0 ? 1 : -1;
    } else { curView = pose.view; curDir = pose.dir ?? 1; }
    redraw(); return api;
  }
  function setPose(p = {}) { pose = { ...p }; yaw = p.yaw ?? opts.pose?.yaw ?? 0; delete pose.yaw; if (pose.view) { curView = pose.view; curDir = pose.dir ?? 1; } return api; }
  function update(t = 0, seed = 0) { // tiny idle sway (references: characters hold still, small head/body motion)
    t0 = t; seed0 = seed;
    bill.position.y = pose.walk == null ? Math.sin(t * 2.0 + seed) * 0.004 : 0;
    plane.rotation.z = Math.sin(t * 0.9 + seed * 2) * 0.012;
    redraw(); return api;
  }
  // V9.2: eye = height of the eyes above the feet (drawFace: eyes 0.58 d below the top of the head circle);
  // head = head-circle diameter in metres. scene3d.frameShot() uses both to place the eyes at ~0.40 H.
  const api = { root, setPose, update, face, height: B.total * s * d, eye: (B.total - 0.58) * s * d, head: s * d, spec, canvas, plane };
  setPose(opts.pose ?? {}); redraw();
  return api;
}
