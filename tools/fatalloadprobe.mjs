// From the tap on the PUÑETALITY button to the move: a real fight won, the button up (and the move made ready in the
// background meanwhile, js/fight/fatality.js prewarm, where the browser builds shaders in parallel), a real click, then
// every frame: when the loading card is on the screen, when the move's shaders are built (prep's compile phase over),
// when the card goes and the move starts. The shader programs counted at the tap, after the compile phase and at the
// start: none should be built after the compile phase.
// usage: node fatalloadprobe.mjs [fighter] [wait ms with the button up before the tap]   (EXTRA='&prewarm=1': the background
//        build forced where the browser cannot build in parallel, to see what it covers)
//        (playwright next to this file or GAME_ROOT=<game folder>; software GL: times are slow, the order is what counts)
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
import { fileURLToPath } from 'url';
const ROOT = process.env.GAME_ROOT || path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const WHO = process.argv[2] || 'alejandro', WAIT = +(process.argv[3] || 0);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.ktx2': 'image/ktx2', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.gz': 'application/gzip', '.mp4': 'video/mp4', '.webm': 'video/webm', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp3': 'audio/mpeg', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.goto(`http://localhost:${srv.address().port}/index.html?q=low&nodynres=1${process.env.EXTRA || ''}`);
await p.waitForFunction(() => window.__game?.state === 'title', null, { timeout: 300000 });
await p.evaluate((w) => { const g = window.__game; g.mode = 'versus'; g.startFight(w, 'rafa', { human2: false }); }, WHO);
await p.waitForFunction(() => window.__game.state === 'fight' && window.__game.match?.phase === 'intro', null, { timeout: 300000 });
await p.evaluate(() => { const m = window.__game.match; m.startRound(); m.wins[0] = (m.opts.rounds || 2) - 1; m.endRound(0, 'ko'); });
await p.waitForFunction(() => document.querySelector('#fatalBtn.on'), null, { timeout: 600000, polling: 200 });
const pre0 = await p.evaluate(() => ({ khr: !!window.__game.renderer.extensions.get('KHR_parallel_shader_compile'), prewarm: !!window.__game.fatal.pre }));
if (WAIT) await p.waitForTimeout(WAIT);
const pre1 = await p.evaluate(() => ({ ready: !!window.__game.fatal.pre?.ready, programs: window.__game.renderer.info.programs.length }));
await p.evaluate(() => {
  const W = (window.__tap = { t0: null });
  const tick = () => {
    const now = performance.now(), g = window.__game, el = document.querySelector('#fatalLoad'), op = el ? +getComputedStyle(el).opacity : 0;
    if (W.t0 != null) {
      if (W.p0 == null) W.p0 = g.renderer.info.programs.length;
      if (W.card == null && op > 0.99) W.card = now - W.t0;
      if (W.compiled == null && g.fatal.prep?.phase === 'warm') { W.compiled = now - W.t0; W.pc = g.renderer.info.programs.length; }
      if (W.compiled != null && W.ready == null && !g.fatal.prep) { W.ready = now - W.t0; W.pr = g.renderer.info.programs.length; }
    }
    if (W.ready == null) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  document.querySelector('#fatalBtn').addEventListener('click', () => { W.t0 = performance.now(); }, { capture: true });
});
await p.click('#fatalBtn', { timeout: 120000, noWaitAfter: true });
await p.waitForFunction(() => window.__tap.ready != null, null, { timeout: 1800000, polling: 300 });
const r = await p.evaluate(() => { const W = window.__tap; return { cardMs: Math.round(W.card), compiledMs: Math.round(W.compiled), readyMs: Math.round(W.ready), programs: [W.p0, W.pc, W.pr] }; });
console.log(JSON.stringify({ who: WHO, ...pre0, waitedMs: WAIT, prewarmReady: pre1.ready, programsBeforeTap: pre1.programs, ...r }));
await b.close(); srv.close();
