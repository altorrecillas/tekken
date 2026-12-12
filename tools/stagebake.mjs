// The stages' textures drawn by code, baked to GPU-compressed KTX2 (what js/stage/baked.js swaps in as a stage is
// built). The real game in a browser, at each quality (some stages draw bigger canvases at the higher ones): every
// stage built as it is in a fight, its canvas textures taken in the order the game finds them (canvasSources), saved
// as PNG and encoded with basisu like the stages' pictures (tools/ktx2assets.py: ETC1S, mipmaps, upside down). The
// ones smaller than 256 x 256 are left as drawn (not worth a download). The same picture at two qualities or in two
// stages is one file (named by its content).
//   assets/stage/baked/<hash>.ktx2, the lists assets/stage/baked/<stage>.<hash>.json [[w, h, file|null, thumb]] (one
//   per stage and quality; two qualities that draw the same share theirs) and the index assets/stage/baked/baked.json
//   { stage: { quality: list file } }
// Run again whenever a stage's drawing changes (the game keeps the canvases of a stage that no longer matches its
// bake, and says so in the console). --check: only compares what the stages draw now with the bake, encodes nothing.
// usage: node tools/stagebake.mjs [--check] [stage ...]   (playwright next to this file or GAME_ROOT=<game folder>;
//        BASISU=<path> or ~/basis_universal/bin/basisu)
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path'; import os from 'os'; import crypto from 'crypto';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
const ROOT = process.env.GAME_ROOT || path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASISU = process.env.BASISU || path.join(os.homedir(), 'basis_universal/bin/basisu');
const OUT = path.join(ROOT, 'assets/stage/baked');
const args = process.argv.slice(2), CHECK = args.includes('--check'), ONLY = args.filter((a) => !a.startsWith('--'));
const QUALITIES = ['low', 'medium', 'high', 'ultra'];
const MIN_PX = 256 * 256;
// basisu settings by role (as tools/ktx2assets.py)
const COMMON = ['-ktx2', '-mipmap', '-y_flip'];
const MODES = {
  color: ['-q', '170', '-comp_level', '2'],
  alpha: ['-q', '200', '-comp_level', '2'],
  normal: ['-q', '200', '-comp_level', '2', '-linear', '-normal_map'],
  data: ['-q', '128', '-comp_level', '2', '-linear'],
};
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.ktx2': 'image/ktx2', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.gz': 'application/gzip', '.mp4': 'video/mp4', '.webm': 'video/webm', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp3': 'audio/mpeg', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
await new Promise((r) => srv.listen(0, r));
const PORT = srv.address().port;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stagebake-'));
// (the bake as it is: the index and its lists, read back into { stage: { quality: list } })
const old = {};
if (fs.existsSync(path.join(OUT, 'baked.json'))) {
  for (const [key, qs] of Object.entries(JSON.parse(fs.readFileSync(path.join(OUT, 'baked.json'), 'utf8')))) {
    old[key] = {};
    for (const [q, f] of Object.entries(qs)) if (typeof f === 'string' && fs.existsSync(path.join(OUT, f))) old[key][q] = JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8'));
  }
}
const manifest = CHECK ? old : JSON.parse(JSON.stringify(old));
const pngs = new Map(); // file -> { png path, role }
let stale = 0;

const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const quality of QUALITIES) {
  const p = await b.newPage({ viewport: { width: 400, height: 225 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await p.goto(`http://localhost:${PORT}/index.html?q=${quality}&nodynres=1&nobaked=1&awake=0`);
  await p.waitForFunction(() => window.__game?.state === 'title', null, { timeout: 600000, polling: 500 });
  await p.evaluate(() => document.fonts.ready);
  const stages = (await p.evaluate(() => window.__game.progress.g.stageKeys.slice())).filter((k) => !ONLY.length || ONLY.includes(k));
  for (const key of stages) {
    await p.evaluate((k) => window.__game.setStage(k), key);
    await p.waitForTimeout(500);
    const list = await p.evaluate(async (MIN) => {
      const { canvasSources, thumbOf } = await import('/js/stage/baked.js');
      const T = (await import('three'));
      return canvasSources(window.__game.stage.group).map((e) => {
        const keys = e.slots.map(([, k]) => k), t = e.slots[0][2];
        const th = btoa(String.fromCharCode(...thumbOf(e.img)));
        const role = keys.includes('normalMap') ? 'normal' : t.colorSpace !== T.SRGBColorSpace ? 'data' : 'color';
        return { w: e.w, h: e.h, th, role, png: e.w * e.h >= MIN ? e.img.toDataURL('image/png') : null, keys: [...new Set(keys)].join(',') };
      });
    }, MIN_PX);
    const entries = list.map((e) => {
      if (!e.png) return [e.w, e.h, null, e.th];
      const buf = Buffer.from(e.png.split(',')[1], 'base64');
      const file = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 16);
      // (transparency: an alpha below 255 anywhere; read from the PNG in the browser would be slower, so by the
      // encoder's own check: basisu keeps the alpha channel only where the picture has it)
      if (!pngs.has(file)) { const f = path.join(tmp, file + '.png'); fs.writeFileSync(f, buf); pngs.set(file, { f, role: e.role }); }
      return [e.w, e.h, file, e.th];
    });
    const was = old[key]?.[quality];
    const same = was && was.length === entries.length && was.every((x, i) => x[0] === entries[i][0] && x[1] === entries[i][1] && x[2] === entries[i][2]);
    const px = list.reduce((a, e) => a + (e.png ? e.w * e.h : 0), 0), all = list.reduce((a, e) => a + e.w * e.h, 0);
    console.log(`${quality.padEnd(6)} ${key.padEnd(9)} ${String(list.length).padStart(3)} drawn textures, ${entries.filter((x) => x[2]).length} baked (${(px / 1e6).toFixed(1)} of ${(all / 1e6).toFixed(1)} Mpx)${same ? '' : was ? '  CHANGED' : '  NEW'}`);
    if (!same) stale++;
    if (!CHECK) (manifest[key] = manifest[key] || {})[quality] = entries;
  }
  await p.close();
}
await b.close(); srv.close();

if (CHECK) {
  console.log(stale ? `${stale} stage bakes out of date: run node tools/stagebake.mjs` : 'every stage bake is up to date');
  process.exit(stale ? 1 : 0);
}
if (!fs.existsSync(BASISU)) { console.log(`basisu not found (${BASISU}): build basis_universal and set BASISU`); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
// encode what is not there yet (four at a time)
const todo = [...pngs.entries()].filter(([file]) => !fs.existsSync(path.join(OUT, file + '.ktx2')));
const run = ([file, { f, role }]) => new Promise((res, rej) => {
  // (transparency: the PNG's alpha read here, where there is any below 255 the alpha mode)
  const mode = role === 'color' && hasAlpha(f) ? 'alpha' : role;
  const c = spawn(BASISU, [...COMMON, ...MODES[mode], f, '-output_file', path.join(OUT, file + '.ktx2')], { stdio: ['ignore', 'pipe', 'pipe'] });
  let out = ''; c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (out += d));
  c.on('close', (code) => (code ? rej(new Error(`basisu failed on ${file}:\n${out.slice(-1500)}`)) : res(mode)));
});
// (a PNG's alpha: decoded by the browser would mean another trip; zlib here, the RGBA rows filtered as PNG does)
import zlib from 'zlib';
function hasAlpha(f) {
  const buf = fs.readFileSync(f);
  let o = 8, w = 0, h = 0, ct = 0, idat = [];
  while (o < buf.length) {
    const len = buf.readUInt32BE(o), type = buf.toString('ascii', o + 4, o + 8), data = buf.subarray(o + 8, o + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); ct = data[9]; }
    else if (type === 'IDAT') idat.push(data);
    o += 12 + len;
  }
  if (ct !== 6) return false;
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * 4;
  let prev = Buffer.alloc(stride), cur = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= 4 ? cur[i - 4] : 0, up = prev[i], c = i >= 4 ? prev[i - 4] : 0;
      let v = line[i];
      if (ft === 1) v += a; else if (ft === 2) v += up; else if (ft === 3) v += (a + up) >> 1;
      else if (ft === 4) { const pp = a + up - c, pa = Math.abs(pp - a), pb = Math.abs(pp - up), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      cur[i] = v & 255;
    }
    for (let i = 3; i < stride; i += 4) if (cur[i] < 255) return true;
    [prev, cur] = [cur, prev];
  }
  return false;
}
let done = 0;
const queue = todo.slice();
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) { const j = queue.shift(); const mode = await run(j); done++; console.log(`  encoded ${j[0]} (${mode}) ${done}/${todo.length}`); } }));
writeManifest(manifest);
// what the bake no longer uses, by name (the KTX2 and the lists)
const used = new Set(Object.values(manifest).flatMap((q) => Object.values(q).flatMap((l) => l.map((x) => x[2]).filter(Boolean))));
for (const f of fs.readdirSync(OUT)) if (f.endsWith('.ktx2') && !used.has(f.slice(0, -5))) { fs.unlinkSync(path.join(OUT, f)); console.log('  removed (no longer used)', f); }
const lists = new Set(Object.values(JSON.parse(fs.readFileSync(path.join(OUT, 'baked.json'), 'utf8'))).flatMap((q) => Object.values(q)));
for (const f of fs.readdirSync(OUT)) if (f.endsWith('.json') && f !== 'baked.json' && !lists.has(f)) { fs.unlinkSync(path.join(OUT, f)); console.log('  removed (no longer used)', f); }
let bytes = 0; for (const f of used) bytes += fs.statSync(path.join(OUT, f + '.ktx2')).size;
console.log(`baked: ${used.size} files, ${(bytes / 1e6).toFixed(1)} MB`);
for (const [key, qs] of Object.entries(manifest)) for (const [quality, l] of Object.entries(qs)) {
  const files = [...new Set(l.map((x) => x[2]).filter(Boolean))], mb = files.reduce((a, f) => a + fs.statSync(path.join(OUT, f + '.ktx2')).size, 0) / 1e6;
  console.log(`  ${key.padEnd(9)} ${quality.padEnd(6)} ${files.length} files, ${mb.toFixed(1)} MB to download`);
}
fs.rmSync(tmp, { recursive: true, force: true });

// the index and one list per stage and quality, named by its content (two qualities that draw the same share one)
function writeManifest(m) {
  const index = {};
  for (const [key, qs] of Object.entries(m)) {
    index[key] = {};
    for (const [q, l] of Object.entries(qs)) {
      const body = JSON.stringify(l), f = `${key}.${crypto.createHash('sha1').update(body).digest('hex').slice(0, 10)}.json`;
      fs.writeFileSync(path.join(OUT, f), body);
      index[key][q] = f;
    }
  }
  fs.writeFileSync(path.join(OUT, 'baked.json'), JSON.stringify(index));
}
