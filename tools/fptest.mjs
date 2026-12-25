// The online mode's version check on both browser engines: js/net/config.js's VERSION (the game's version and a
// fingerprint of STYLES) must come out the same on Chrome and on Safari, or an Android and an iPhone with the same
// game refuse each other («El otro móvil tiene la versión…»). It also lists every value of STYLES that is not
// exactly the same on both (a table worked out with sines and cosines and not rounded: round it at the source, both
// phones simulate the fight with those numbers).
// usage: node fptest.mjs   (playwright with chromium and webkit next to this file, or run a copy with GAME_ROOT=<game folder>)
import { chromium, webkit } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = process.env.GAME_ROOT || path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/fp.html') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end('<!doctype html><title>fp</title>'); return; }
  const f = path.join(ROOT, u);
  if (!f.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': 'text/javascript' }); res.end(d); });
});
await new Promise((r) => server.listen(0, r));
const got = {};
for (const [name, B] of [['chromium', chromium], ['webkit', webkit]]) {
  const b = await B.launch();
  const p = await b.newPage();
  await p.goto(`http://localhost:${server.address().port}/fp.html`);
  got[name] = await p.evaluate(async () => {
    const { VERSION } = await import('/js/net/config.js');
    const { STYLES } = await import('/js/fight/styles.js');
    const flat = {};
    const walk = (v, k) => {
      if (typeof v === 'function') flat[k] = String(v);
      else if (v && typeof v === 'object') for (const j of Object.keys(v)) walk(v[j], k + '/' + j);
      else flat[k] = JSON.stringify(v);
    };
    walk(STYLES, '');
    return { VERSION, flat };
  });
  await b.close();
}
server.close();
const a = got.chromium.flat, c = got.webkit.flat;
let n = 0;
for (const k of new Set([...Object.keys(a), ...Object.keys(c)])) if (a[k] !== c[k]) {
  if (n++ < 20) console.log(`  ${k}\n     chromium ${String(a[k]).slice(0, 80)}\n     webkit   ${String(c[k]).slice(0, 80)}`);
}
console.log(`chromium ${got.chromium.VERSION}   webkit ${got.webkit.VERSION}   values of STYLES: ${Object.keys(a).length}, different: ${n}`);
const ok = got.chromium.VERSION === got.webkit.VERSION && n === 0;
console.log(ok ? 'FP OK' : 'FP FAILED');
process.exit(ok ? 0 : 1);
