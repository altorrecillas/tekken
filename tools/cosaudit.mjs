// The costume label on the select screen (0.97): for every fighter and every costume, on both sides, the two arrows on
// one row, nothing out of the panel, the name on two lines at most. Screenshots of the longest names.
// usage: GAME_ROOT=<game> node cosaudit.mjs outdir WxH [touch]   (playwright next to this file, see tools/mtouch.mjs)
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.env.GAME_ROOT || decodeURIComponent(new URL('..', import.meta.url).pathname).replace(/\/$/, '');
const out = process.argv[2]; const [W, H] = process.argv[3].split('x').map(Number); const touch = process.argv[4] === 'touch';
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.bin': 'application/octet-stream', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.webp': 'image/webp', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); }).listen(0, '127.0.0.1');
await new Promise(r => srv.on('listening', r)); const PORT = srv.address().port;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: touch, hasTouch: touch });
const p = await ctx.newPage();
p.on('pageerror', e => console.log('PAGEERROR ' + e.message));
await p.goto(`http://127.0.0.1:${PORT}/index.html?screen=select`, { timeout: 240000 });
await p.waitForSelector('#select .card', { state: 'visible', timeout: 240000 });
await p.waitForTimeout(1500);
const res = await p.evaluate(async () => {
  const g = window.__game; g.mode = 'versus'; g.sel.done = [false, false];
  // every costume unlocked for the audit (the champion's one too)
  g.champUnlocked = () => true;
  const R = [...document.querySelectorAll('#select .card')].map((c) => c.dataset.id);
  const rows = [];
  for (let k = 0; k < R.length; k++) {
    const list = g.costumeList(R[k]);
    for (const c of list) {
      g.sel.i = [k, k]; g.sel.c = [c, c]; g.refreshSel();
      await new Promise((r) => requestAnimationFrame(r));
      for (const side of ['left', 'right']) {
        const box = document.querySelector('#select .' + side), cos = box.querySelector('.cos');
        if (!cos) continue;
        const kids = [...cos.children].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
                const span = cos.querySelector('span'), em = span.querySelector('em'), er = em.getBoundingClientRect();
        const bs = [...cos.querySelectorAll('b')].map((e) => e.getBoundingClientRect());
        const mid = (r) => r.top + r.height / 2;
        const arrowsOff = bs.length === 2 ? Math.round(Math.abs(mid(bs[0]) - mid(bs[1]))) : 0;
        const fs = parseFloat(getComputedStyle(em).fontSize), sr = span.getBoundingClientRect();
        const outV = bs.length ? Math.round(Math.max(0, sr.height - Math.max(...bs.map((r) => r.height)))) : 0;
        const br = box.getBoundingClientRect(), cr = cos.getBoundingClientRect();
        const spill = Math.max(0, br.left - Math.min(cr.left, ...kids.map((r) => r.left)), Math.max(cr.right, ...kids.map((r) => r.right)) - br.right, -Math.min(...kids.map((r) => r.left)), Math.max(...kids.map((r) => r.right)) - innerWidth);
        const name = em.textContent, nameLines = Math.round(er.height / (fs * 1.0));
        rows.push({ id: R[k], c, side, name, arrowsOff, nameLines, outV, spill: Math.round(spill), w: Math.round(cr.width), box: Math.round(br.width), fs });
      }
    }
  }
  return rows;
});
const bad = res.filter((r) => r.arrowsOff > 3 || r.spill > 0 || r.outV > 12 || r.nameLines > 2);
const two = res.filter((r) => r.nameLines === 2).map((r) => r.name);
console.log('  names on two lines: ' + [...new Set(two)].join(', '));
console.log(`${W}x${H}${touch ? ' touch' : ''}: ${res.length} labels, ${bad.length} wrap or spill`);
for (const r of bad) console.log(`  ${r.side.padEnd(5)} ${r.id.padEnd(9)} ${r.name.padEnd(20)} arrows off ${r.arrowsOff}px, name lines ${r.nameLines}, taller than arrows ${r.outV}px, spill ${r.spill}px (label ${r.w} / panel ${r.box})`);
// screenshots of the worst ones
const worst = bad.slice(0, 1).concat(res.filter((r) => r.name === 'TÉCNICO DE ALARMAS').slice(0, 1), res.filter((r) => r.name === 'CLUB DE ATLETISMO').slice(0, 1));
for (const r of worst) {
  await p.evaluate(({ id, c }) => { const g = window.__game, k = [...document.querySelectorAll('#select .card')].findIndex((e) => e.dataset.id === id); g.sel.i = [k, k]; g.sel.c = [c, c]; g.refreshSel(); }, r);
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/cos_${W}x${H}${touch ? 't' : ''}_${r.id}_${r.c}.png`, timeout: 300000 });
}
await b.close(); srv.close();
