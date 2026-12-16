// V9.4 QC: Z-fighting / texture-flicker check for a story scene (run BEFORE the full render; ~1-4 minutes).
//   usage: node zfight.mjs [outdir=out/zfight] [step=30] [dist=40]
//   env  : WEB=web (folder with index.html + main.js), ZF_FRAMES="a-b" (frame range, default 0..window.TOTAL-1),
//          ZF_CELLS=3 (flagged 24-px cells that fail a frame), ZF_DELTA=28 (min channel change that counts)
// Two checks, both automatic:
//  1) STATIC GEOMETRY AUDIT  (scene3d.auditDepth): same-facing flat faces that are coplanar / within the depth-buffer
//     resolution and overlap -> listed with both objects and their position.
//  2) DEPTH PROBE: every sampled frame is rendered twice, the 2nd time with a different near/far (other depth
//     quantisation, identical geometry). A correct surface does not change; a Z-fighting surface changes pattern.
//     Changed 24x24 px cells are counted; frames above ZF_CELLS fail, an annotated JPG is written to outdir.
// Exit code 0 = PASS, 1 = FAIL (Z-fighting found), 2 = usage/environment error. WARN items never fail the run.
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const [, , outArg = 'out/zfight', stepArg = '30', distArg = '40'] = process.argv;
const fail = (m) => { console.error(`ERROR: ${m}`); process.exit(2); };
const step = Number(stepArg), dist = Number(distArg);
if (!Number.isInteger(step) || step < 1) fail('step must be a positive integer (frames between samples; 30 = every 0.5 s at 60 fps).');
if (!(dist > 0)) fail('dist must be a positive number of metres.');
const CELLS = Number(process.env.ZF_CELLS || 3), DELTA = Number(process.env.ZF_DELTA || 28);
const root = path.resolve(process.env.WEB || 'web');
if (!fs.existsSync(path.join(root, 'index.html'))) fail(`web root does not contain index.html: ${root}`);
fs.mkdirSync(outArg, { recursive: true });

const mime = { '.js': 'text/javascript; charset=utf-8', '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  let p; try { p = path.resolve(root, decodeURIComponent((req.url || '/').split('?')[0]).replace(/^[/\\]+/, '')); } catch { res.writeHead(400); res.end(); return; }
  if (p !== root && !p.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
  if (!fs.existsSync(p) || !fs.statSync(p).isFile()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': mime[path.extname(p).toLowerCase()] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r, j) => { server.once('error', j); server.listen(0, '127.0.0.1', r); });
// V9.7: FORMAT=short (default, 1080x1920) | long (1920x1080). Passed to the page as ?fmt= (scene3d.js reads it).
const FORMAT = process.env.FORMAT || 'short';
if (!['short', 'long'].includes(FORMAT)) { console.error('ERROR: FORMAT must be short or long.'); process.exit(2); }
const VIEW = FORMAT === 'long' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 };
let browser, exit = 0;
try {
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: VIEW });
  page.on('pageerror', (e) => console.log('ERR', e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?fmt=${FORMAT}`, { waitUntil: 'commit', timeout: 300000 });
  await page.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
  const pe = await page.evaluate(() => window.err || null); if (pe) throw new Error(pe);
  if (!(await page.evaluate(() => !!globalThis.__stage))) throw new Error('scene3d.createStage() was not used: no stage to audit (the check supports scene3d stages only).');

  // ---- 1) static geometry audit (camera positions of every sampled frame are not needed: worst-case dist is used)
  const issues = await page.evaluate(async (d) => { const S = await import('./scene3d.js'); return S.auditDepth(globalThis.__stage.scene, { dist: d }); }, dist);
  const by = (s) => issues.filter((i) => i.severity === s);
  console.log(`STATIC AUDIT @ ${dist} m: fail=${by('fail').length} warn=${by('warn').length} info=${by('info').length}`);
  for (const i of [...by('fail'), ...by('warn')].slice(0, 40)) console.log(`  ${i.severity.toUpperCase()} ${i.kind} gap=${(i.gap * 1000).toFixed(2)}mm overlap=${i.overlap}m2\n    A: ${i.a}\n    B: ${i.b}\n    -> ${i.note}`);
  if (issues.length > 40) console.log(`  ... ${issues.length - 40} more in zfight-report.json`);

  // ---- 2) depth probe on sampled frames
  const total = await page.evaluate(() => window.TOTAL || 0);
  let a = 0, b = total ? total - 1 : 0;
  if (process.env.ZF_FRAMES) { const m = /^(\d+)-(\d+)$/.exec(process.env.ZF_FRAMES); if (!m) fail('ZF_FRAMES must look like 0-599'); a = +m[1]; b = +m[2]; }
  if (!b && !total) fail('window.TOTAL is not set by main.js and ZF_FRAMES was not given.');
  const frames = []; for (let f = a; f <= b; f += step) frames.push(f); if (frames[frames.length - 1] !== b) frames.push(b);
  const bad = [];
  for (const f of frames) {
    const r = await page.evaluate(([f, delta]) => {
      const cv = document.getElementById('c'), W = cv.width, H = cv.height, g = cv.getContext('2d', { willReadFrequently: true });
      globalThis.__DEPTH_PROBE = null; window.renderFrame(f); const A = g.getImageData(0, 0, W, H).data;
      globalThis.__DEPTH_PROBE = { nearScale: 1.5, farScale: 1.5 }; window.renderFrame(f); const B = g.getImageData(0, 0, W, H).data;
      globalThis.__DEPTH_PROBE = null; window.renderFrame(f);   // leave the canvas as the normal render
      const C = 24, cw = Math.ceil(W / C), ch = Math.ceil(H / C), cnt = new Uint16Array(cw * ch);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4;
        if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > delta) cnt[((y / C) | 0) * cw + ((x / C) | 0)]++; }
      const cells = []; for (let k = 0; k < cnt.length; k++) if (cnt[k] >= 12) cells.push([(k % cw) * C, ((k / cw) | 0) * C, C]);
      let url = null;
      if (cells.length >= 1) { const o = document.createElement('canvas'); o.width = W; o.height = H; const q = o.getContext('2d'); q.drawImage(cv, 0, 0); q.lineWidth = 4; q.strokeStyle = '#ff0033';
        cells.forEach(([x, y, c]) => q.strokeRect(x, y, c, c)); url = o.toDataURL('image/jpeg', 0.85); }
      return { cells: cells.length, box: cells.length ? [Math.min(...cells.map((c) => c[0])), Math.min(...cells.map((c) => c[1])), Math.max(...cells.map((c) => c[0] + c[2])), Math.max(...cells.map((c) => c[1] + c[2]))] : null, url };
    }, [f, DELTA]);
    if (r.cells >= 1) {
      const fl = r.cells >= CELLS;
      if (fl) bad.push({ frame: f, t: +(f / 60).toFixed(2), cells: r.cells, box: r.box });
      if (r.url) fs.writeFileSync(path.join(outArg, `zf_f${String(f).padStart(4, '0')}${fl ? '' : '_minor'}.jpg`), Buffer.from(r.url.split(',')[1], 'base64'));
    }
  }
  const report = { dist, step, sampled: frames.length, staticIssues: issues, flaggedFrames: bad, cellsToFail: CELLS, delta: DELTA };
  fs.writeFileSync(path.join(outArg, 'zfight-report.json'), JSON.stringify(report, null, 1));
  console.log(`DEPTH PROBE: ${frames.length} frames sampled (every ${step}), flagged=${bad.length}`);
  bad.slice(0, 30).forEach((x) => console.log(`  FRAME ${x.frame} (${x.t}s): ${x.cells} changed cells, area x0=${x.box[0]} y0=${x.box[1]} x1=${x.box[2]} y1=${x.box[3]}  -> ${path.join(outArg, `zf_f${String(x.frame).padStart(4, '0')}.jpg`)}`));
  const failed = by('fail').length > 0 || bad.length > 0;
  console.log(`RESULT: ${failed ? 'FAIL - Z-fighting found: move/inset the listed surfaces (>= 1 cm apart), use decal(), then run again' : 'PASS - no Z-fighting detected'}`);
  exit = failed ? 1 : 0;
} catch (e) { console.error(`ERROR: ${e.message}`); exit = 2; }
finally { if (browser) await browser.close(); await new Promise((r) => server.close(r)); }
process.exit(exit);
