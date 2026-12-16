// usage: node render.mjs <outdir> <frames: "a-b" or "1,2,3"> [step] [quality]
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const [, , outdir, spec, stepArg = '1', qualityArg = '0.96'] = process.argv;
const fail = (message) => { console.error(`ERROR: ${message}`); process.exitCode = 2; };

if (!outdir || !spec) {
  fail('Usage: node render.mjs <outdir> <frames: a-b or 1,2,3> [step] [quality]');
  process.exit();
}
const step = Number(stepArg);
const quality = Number(qualityArg);
if (!Number.isInteger(step) || step < 1) { fail('step must be a positive integer.'); process.exit(); }
if (!Number.isFinite(quality) || quality <= 0 || quality > 1) { fail('quality must be greater than 0 and at most 1.'); process.exit(); }

const frames = [];
for (const part of spec.split(',')) {
  if (/^\d+$/.test(part)) {
    frames.push(Number(part));
  } else if (/^\d+-\d+$/.test(part)) {
    const [a, b] = part.split('-').map(Number);
    if (b < a) { fail(`invalid descending frame range: ${part}`); process.exit(); }
    for (let f = a; f <= b; f += step) frames.push(f);
  } else {
    fail(`invalid frame specification: ${part}`); process.exit();
  }
}
if (!frames.length || frames.some((f) => !Number.isSafeInteger(f) || f < 0)) {
  fail('frame specification must contain non-negative integer frame numbers.');
  process.exit();
}

fs.mkdirSync(outdir, { recursive: true });
const root = path.resolve(process.env.WEB || path.resolve('web'));
if (!fs.existsSync(path.join(root, 'index.html'))) {
  fail(`web root does not contain index.html: ${root}`);
  process.exit();
}

const server = http.createServer((request, response) => {
  let requested;
  try {
    const raw = decodeURIComponent((request.url || '/').split('?')[0]).replace(/^[/\\]+/, '');
    requested = path.resolve(root, raw);
  } catch {
    response.writeHead(400); response.end('Bad request'); return;
  }
  if (requested !== root && !requested.startsWith(root + path.sep)) {
    response.writeHead(403); response.end('Forbidden'); return;
  }
  if (!fs.existsSync(requested) || !fs.statSync(requested).isFile()) {
    response.writeHead(404); response.end('Not found'); return;
  }
  const mime = {
    '.js': 'text/javascript; charset=utf-8', '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary',
    '.gltf': 'model/gltf+json', '.woff2': 'font/woff2'
  };
  const contentType = mime[path.extname(requested).toLowerCase()] || 'application/octet-stream';
  response.writeHead(200, { 'Content-Type': contentType });
  fs.createReadStream(requested).pipe(response);
});

await new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', resolve);
});
// V9.7: FORMAT=short (default, 1080x1920) | long (1920x1080). Passed to the page as ?fmt= (scene3d.js reads it).
const FORMAT = process.env.FORMAT || 'short';
if (!['short', 'long'].includes(FORMAT)) { console.error('ERROR: FORMAT must be short or long.'); process.exit(2); }
const VIEW = FORMAT === 'long' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 };
let browser;
try {
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: VIEW });
  page.on('console', (message) => console.log('PAGE', message.text()));
  page.on('pageerror', (error) => console.log('ERR', error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?fmt=${FORMAT}${process.env.HASH || ''}`, { waitUntil: 'commit', timeout: 300000 }); // V9.2: textured scenes can take > 30 s to build under SwiftShader; readiness is checked below
  await page.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
  const pageError = await page.evaluate(() => window.err || null);
  if (pageError) throw new Error(pageError);
  const t0 = Date.now();
  let rendered = 0;
  for (const frame of frames) {
    const target = path.join(outdir, `f${String(frame).padStart(4, '0')}.jpg`);
    if (process.env.RESUME && fs.existsSync(target)) continue;
    const dataUrl = await page.evaluate(([f, q]) => {
      if (window.location.hash === '#nd') window.DEBUG_ND = 1;
      if (window.location.hash === '#e') window.DEBUG_E = 1;
      if (typeof window.renderFrame !== 'function') throw new Error('window.renderFrame is not available.');
      window.renderFrame(f);
      return document.getElementById('c').toDataURL('image/jpeg', q);
    }, [frame, quality]);
    fs.writeFileSync(target, Buffer.from(dataUrl.split(',')[1], 'base64'));
    rendered += 1;
  }
  const elapsed = rendered ? ((Date.now() - t0) / rendered / 1000).toFixed(2) : '0.00';
  console.log(`done ${rendered}/${frames.length} frames, ${elapsed} s/frame`);
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
