// Many fights in a row, in the real game, looking for what piles up: each round a fight (other fighters, another
// stage, costumes now and then), won by a knockout, a PUÑETALITY every other time, the results, back to the title.
// After each, at the title: the graphics card's geometries and textures, the shader programs, the objects in the
// scene, the JavaScript heap. What only grows from one fight to the next (the second half of the run against its
// first) is a leak: on a phone, after a while of playing, the game would be reloaded or lose its graphics.
// usage: node soaktest.mjs [fights=12]   (playwright next to this file or GAME_ROOT=<game folder>)
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
import { fileURLToPath } from 'url';
const ROOT = process.env.GAME_ROOT || path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const N = +(process.argv[2] || 12);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.ktx2': 'image/ktx2', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.gz': 'application/gzip', '.mp4': 'video/mp4', '.webm': 'video/webm', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp3': 'audio/mpeg', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const p = await b.newPage({ viewport: { width: 400, height: 225 } });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
const waitFor = async (fn, arg, ms, what) => { try { await p.waitForFunction(fn, arg, { timeout: ms, polling: 250 }); } catch (e) { throw new Error('timeout: ' + what); } };
await p.goto(`http://localhost:${srv.address().port}/index.html?q=low&nodynres=1&awake=0`);
await waitFor(() => window.__game?.state === 'title' && !window.__game.entrance, null, 300000, 'title');
const sample = () => p.evaluate(() => {
  window.gc?.();
  const g = window.__game, i = g.renderer.info;
  let objs = 0; g.scene.traverse(() => objs++);
  return { geo: i.memory.geometries, tex: i.memory.textures, prog: i.programs.length, objs, heapMB: +(performance.memory?.usedJSHeapSize / 1e6 || 0).toFixed(1) };
});
const rows = [];
let ok = true;
try {
  const roster = await p.evaluate(() => window.__game.roster.slice());
  const stages = await p.evaluate(() => window.__game.progress?.g?.stageKeys?.slice?.() || []);
  for (let k = 0; k < N; k++) {
    const a = roster[k % roster.length], bId = roster[(k * 3 + 1) % roster.length] === a ? roster[(k * 3 + 2) % roster.length] : roster[(k * 3 + 1) % roster.length];
    const stage = stages.length ? stages[k % stages.length] : undefined, cos = k % 3 === 2 ? 1 : 0, fatal = k % 2 === 1;
    await p.evaluate(([a, bId, stage, cos]) => { const g = window.__game; g.mode = 'versus'; g.startFight(a, bId, { human2: false, stage, costumes: [cos, 0] }); }, [a, bId, stage, cos]);
    await waitFor(() => window.__game.state === 'fight' && window.__game.match?.phase === 'intro', null, 600000, `fight ${k}`);
    await p.evaluate(() => { const m = window.__game.match; m.startRound(); m.wins[0] = (m.opts.rounds || 2) - 1; m.endRound(0, 'ko'); });
    if (fatal) {
      await waitFor(() => document.querySelector('#fatalBtn.on') || window.__game.state === 'results', null, 600000, `button ${k}`);
      await p.evaluate(() => { if (document.querySelector('#fatalBtn.on')) window.__game.fatalPress(); });
    }
    await waitFor(() => window.__game.state === 'results', null, 1800000, `results ${k}`);
    await p.evaluate(() => window.__game.backToTitle());
    await waitFor(() => window.__game.state === 'title', null, 300000, `title ${k}`);
    await p.waitForTimeout(1500);
    const s = await sample();
    rows.push(s);
    console.log(`fight ${String(k + 1).padStart(2)} ${a.padEnd(9)} vs ${bId.padEnd(9)} ${String(stage).padEnd(9)} ${fatal ? 'PUÑETALITY' : '          '}  geometries ${s.geo}  textures ${s.tex}  programs ${s.prog}  objects ${s.objs}  heap ${s.heapMB} MB`);
  }
  // the second half against the first: steady, or growing fight after fight?
  const h = Math.floor(rows.length / 2), avg = (L, key) => L.reduce((a, r) => a + r[key], 0) / Math.max(1, L.length);
  for (const key of ['geo', 'tex', 'prog', 'objs', 'heapMB']) {
    const a = avg(rows.slice(0, h), key), z = avg(rows.slice(h), key), last = rows[rows.length - 1][key], first = rows[0][key];
    const grows = rows.length >= 6 && z > a * 1.15 + (key === 'heapMB' ? 15 : 3) && last > first;
    if (grows) ok = false;
    console.log(`${grows ? '  GROWS' : '  steady'} ${key.padEnd(7)} first half ${a.toFixed(1)}, second half ${z.toFixed(1)} (first ${first}, last ${last})`);
  }
} catch (e) { ok = false; console.log('  FAIL ' + e.message); }
if (errors.length) { ok = false; console.log('errors:\n' + [...new Set(errors)].join('\n')); }
console.log(ok ? 'SOAK OK' : 'SOAK FAILED');
await b.close(); srv.close();
process.exit(ok ? 0 : 1);
