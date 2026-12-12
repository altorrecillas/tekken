// Touch-target audit (v0.96): on an emulated phone in landscape, opens each menu by tapping like a finger and
// measures every visible button, select, slider and chip: anything under 44 px on a side, or closer than 4 px to a
// neighbour, is listed. Screenshots of every screen go to the output folder.
// usage: GAME_ROOT=<game> node touchaudit.mjs [outdir] [WxH]   (needs playwright, see tools/mtouch.mjs)
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.env.GAME_ROOT || decodeURIComponent(new URL('..', import.meta.url).pathname).replace(/\/$/, '');
const out = process.argv[2] || '/tmp/touchaudit';
const [W, H] = (process.argv[3] || '844x390').split('x').map(Number);
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.bin': 'application/octet-stream', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); }).listen(0, '127.0.0.1');
await new Promise(r => srv.on('listening', r)); const PORT = srv.address().port;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(e.message));
const wait = (ms) => p.waitForTimeout(ms);
const dbg = async () => JSON.parse(await p.evaluate('window.__debug()'));
const tapSel = async (sel) => {
  await p.waitForSelector(sel, { state: 'visible', timeout: 30000 });
  const bb = await (await p.$(sel)).boundingBox();
  await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
};
let bad = 0;
// every visible tappable thing under `scope`: size, and the gap to the nearest other one
const audit = async (name, scope) => {
  const items = await p.evaluate((scope) => {
    const els = [...document.querySelectorAll(`${scope} button, ${scope} select, ${scope} input, ${scope} .cos b, ${scope} .stg b, ${scope} .card, ${scope} .ss-card`)];
    return els.map((e) => {
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      let vis = r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && e.offsetParent !== null && r.bottom > 0 && r.top < innerHeight;
      // (something else on top of its middle: a finger can't reach it. In a scrolling panel that is only the
      // sticky buttons over a row scrolled under them: skip it)
      const hit = vis && document.elementFromPoint(r.x + r.width / 2, Math.min(r.y + r.height / 2, innerHeight - 1));
      const covered = vis && hit && !(hit === e || e.contains(hit) || hit.contains(e) && hit.tagName === 'LABEL');
      const bar = e.closest('.panel')?.querySelector('.actions');
      if (bar && !bar.contains(e) && (covered || r.bottom > bar.getBoundingClientRect().top - 4)) vis = false;
      return { t: (e.dataset.act || e.id || e.textContent || e.tagName).trim().slice(0, 28), x: r.x, y: r.y, w: r.width, h: r.height, vis, covered };
    }).filter((o) => o.vis);
  }, scope);
  const lines = [];
  for (const a of items) {
    let gap = Infinity;
    for (const o of items) {
      if (o === a) continue;
      const dx = Math.max(0, Math.max(o.x - (a.x + a.w), a.x - (o.x + o.w))), dy = Math.max(0, Math.max(o.y - (a.y + a.h), a.y - (o.y + o.h)));
      gap = Math.min(gap, Math.hypot(dx, dy));
    }
    const small = a.h < 44 || a.w < 44, close = gap < 4;
    if (small || close || a.covered) bad++;
    lines.push(`${small || close || a.covered ? '  !!' : '    '} ${a.t.padEnd(28)} ${Math.round(a.w)}x${Math.round(a.h)}  gap ${gap === Infinity ? '-' : Math.round(gap)}${a.covered ? '  COVERED' : ''}`);
  }
  console.log(`${name}: ${items.length} targets`);
  for (const l of lines) console.log(l);
  await p.screenshot({ path: `${out}/${name}.png`, timeout: 300000 });
};
await p.goto(`http://127.0.0.1:${PORT}/index.html?frames=0&q=low&nodynres=1`, { timeout: 240000 });
await p.waitForFunction('window.__ready===true', null, { timeout: 600000, polling: 500 });
await wait(800);
console.log('touch UI', await p.evaluate("document.body.classList.contains('touchui')"), `${W}x${H}`);
await audit('title', '#title .menu:not([hidden])');
// (with a saved arcade run the main menu has a ninth entry, CONTINUAR, across the top: it must still fit under the logo)
const wasHidden = await p.evaluate(() => { const c = document.querySelector('#title [data-act=continue]'); const h = c.hidden; c.hidden = false; return h; });
await wait(200);
await audit('title_continuar', '#title .menu:not([hidden])');
const overlap = await p.evaluate(() => { const l = document.querySelector('#title .logo').getBoundingClientRect(), m = document.querySelector('#title .menu.main').getBoundingClientRect(); return [Math.round(l.bottom), Math.round(m.top), Math.round(m.bottom), innerHeight]; });
console.log('logo bottom / menu top / menu bottom / height', overlap.join(' / '));
if (overlap[0] > overlap[1] || overlap[2] > overlap[3]) { console.log('  !! the menu runs into the logo or off the screen'); bad++; }
await p.evaluate((h) => { document.querySelector('#title [data-act=continue]').hidden = h; }, wasHidden);
await tapSel('#title .menu button[data-act=chalmenu]'); await wait(400);
await audit('desafios', '#title .menu:not([hidden])');
await tapSel('#title .menu.chal button[data-act=back]'); await wait(400);
await tapSel('#title .menu button[data-act=extras]'); await wait(400);
await audit('extras', '#title .menu:not([hidden])');
await tapSel('#title .menu.extras button[data-act=back]'); await wait(400);
await tapSel('#title .menu button[data-act=vsmenu]'); await wait(400);
await audit('versus', '#title .menu:not([hidden])');
await tapSel('#title .menu.vs button[data-act=back]'); await wait(400);
await tapSel('#title .menu button[data-act=options]'); await wait(600);
await audit('opciones', '#overlay .panel');
await p.evaluate(() => { const pn = document.querySelector('#overlay .panel'); pn.scrollTop = pn.scrollHeight; });
await wait(300);
await p.screenshot({ path: `${out}/opciones2.png`, timeout: 300000 });
await tapSel('#overlay .panel .actions button:last-child'); await wait(600);
await tapSel('#title .menu button[data-act=training]'); await wait(900);
await p.waitForSelector('#select .card', { state: 'visible', timeout: 30000 });
await wait(600);
await audit('seleccion', '#select');
const card = await (await p.$('#select .card[data-id=zapponi]')).boundingBox();
await p.touchscreen.tap(card.x + card.width / 2, card.y + card.height / 2); await wait(300);
await p.touchscreen.tap(card.x + card.width / 2, card.y + card.height / 2);
await p.waitForFunction(`JSON.parse(window.__debug()).state === 'stage'`, null, { timeout: 60000, polling: 200 });
await wait(800);
await audit('escenario', '#stagesel');
const sb = await (await p.$('#stagesel .ss-card[data-key=porche]')).boundingBox();
await p.touchscreen.tap(sb.x + sb.width / 2, sb.y + sb.height / 2); await wait(300);
await p.touchscreen.tap(sb.x + sb.width / 2, sb.y + sb.height / 2);
await p.waitForFunction(`JSON.parse(window.__debug()).phase === 'fight'`, null, { timeout: 600000, polling: 300 });
await wait(500);
await tapSel('#touchPause'); await wait(500);
await audit('pausa', '#pause .menu:not([hidden])');
console.log(bad ? `TOUCH AUDIT: ${bad} targets too small or too close` : 'TOUCH AUDIT OK');
if (errs.length) console.log('page errors:', errs.slice(0, 5));
await b.close(); srv.close();
process.exit(bad || errs.length ? 1 : 0);
