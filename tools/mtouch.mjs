// Touch-control integration test on an emulated phone (landscape): menus by tap, then stick drags and button
// presses through real multi-touch events (CDP), checking the fighter's state after each gesture.
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.env.GAME_ROOT || decodeURIComponent(new URL('..', import.meta.url).pathname).replace(/\/$/, '');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.bin': 'application/octet-stream', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); }).listen(0, '127.0.0.1');
await new Promise(r => srv.on('listening', r)); const PORT = srv.address().port;
const W = 844, H = 390;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(e.message));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const cdp = await ctx.newCDPSession(p);
const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 8, radiusY: 8, force: 1 })) });
const dbg = async () => JSON.parse(await p.evaluate('window.__debug()'));
const wait = (ms) => p.waitForTimeout(ms);
const box = async (sel) => { const el = await p.$(sel); return el ? el.boundingBox() : null; };
const tapSel = async (sel) => { try { await p.waitForSelector(sel, { state: 'visible', timeout: 20000 }); } catch (e) { /* reported below */ } const bb = await box(sel); if (!bb) { console.log('NO BOX', sel, await p.evaluate('window.__debug()'), await p.evaluate(`document.querySelector('#touch').className`)); throw new Error('no ' + sel); } await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); };
const results = [];
const check = (name, ok, info = '') => { const l = `${ok ? 'PASS' : 'FAIL'} ${name} ${info}`; results.push(l); console.log(l); };
await p.goto(`http://127.0.0.1:${PORT}/index.html?frames=0&q=low&nodynres=1`, { timeout: 240000 });
await p.waitForFunction('window.__ready===true', null, { timeout: 600000, polling: 500 });
await wait(800);
check('touch UI detected', await p.evaluate("document.body.classList.contains('touchui')"));
check('touch controls hidden on title', await p.evaluate(`!document.querySelector('#touch').classList.contains('on')`));
// VERSUS: a submenu (2 players on this screen needs a gamepad on a touch screen; online on two phones)
await tapSel('#title .menu button[data-act=vsmenu]');
await wait(500);
// (MISMA PANTALLA needs a second controller: on a touch-only phone it is hidden, 2 JUGADORES is the way)
check('VERSUS opens its submenu, same-screen versus hidden without a gamepad', await p.evaluate(`!document.querySelector('#title .menu.vs').hidden && document.querySelector('#title .menu.main').hidden && document.querySelector('#title .menu.vs [data-act=versus]').hidden && !document.querySelector('#title .menu.vs [data-act=duo]').hidden`));
await tapSel('#title .menu.vs button[data-act=back]');
await wait(500);
check('VOLVER goes back to the main menu', await p.evaluate(`!document.querySelector('#title .menu.main').hidden && document.querySelector('#title .menu.vs').hidden`));
// menus by tap
await tapSel('#title .menu button[data-act=training]');
await wait(900);
check('select screen', (await dbg()).state === 'select');
await p.waitForSelector('#select .card[data-id=zapponi]', { state: 'visible', timeout: 20000 });
const cb = await box('#select .card[data-id=zapponi]');
// quick double tap (what iOS reads as double-tap zoom): first previews, second must still confirm
await p.touchscreen.tap(cb.x + cb.width / 2, cb.y + cb.height / 2);
const st1 = await p.evaluate("JSON.parse(window.__debug()).state");
await p.touchscreen.tap(cb.x + cb.width / 2, cb.y + cb.height / 2);
let d;
check('first tap previews (no confirm)', st1 === 'select');
await p.waitForFunction(`JSON.parse(window.__debug()).state === 'stage'`, null, { timeout: 30000, polling: 200 });
await wait(600);
const sb = await box('#stagesel .ss-card[data-key=porche]');
await p.touchscreen.tap(sb.x + sb.width / 2, sb.y + sb.height / 2);
await wait(300);
const st2 = await p.evaluate("JSON.parse(window.__debug()).state");
await p.touchscreen.tap(sb.x + sb.width / 2, sb.y + sb.height / 2);
check('stage select: first tap shows the stage, the second picks it', st2 === 'stage');
await p.waitForFunction(`JSON.parse(window.__debug()).state === 'fight'`, null, { timeout: 300000, polling: 300 });
await p.waitForFunction(`(() => { const d = JSON.parse(window.__debug()); return d.phase === 'fight'; })()`, null, { timeout: 300000, polling: 300 });
await wait(400);
check('fight started as zapponi', (await dbg()).f[0].id === 'zapponi');
check('canvas buffer matches layout viewport', await p.evaluate(`(() => { const c = document.querySelector('#game'), r = c.width / c.height, v = innerWidth / innerHeight; return Math.abs(r - v) < 0.02; })()`), await p.evaluate(`document.querySelector('#game').width + 'x' + document.querySelector('#game').height`));
check('page not zoomed', await p.evaluate('(visualViewport?.scale ?? 1) === 1'));
check('touch controls visible in fight', await p.evaluate(`document.querySelector('#touch').classList.contains('on')`));
// stick: drag right from a point in the left zone -> walk forward (P1 faces right)
const x0 = 150, y0 = 300;
await touch('touchStart', [[x0, y0, 1]]); await wait(60);
await touch('touchMove', [[x0 + 60, y0, 1]]); await wait(700);
d = await dbg();
check('stick right -> walk forward', ['walkF', 'dashF'].includes(d.f[0].st), `(state ${d.f[0].st})`);
const px0 = d.f[0].pos[0], fr0 = d.frame;
// wait for simulated time, not wall time (software GL renders a few frames per second)
await p.waitForFunction(`JSON.parse(window.__debug()).frame >= ${fr0 + 30}`, null, { timeout: 300000, polling: 200 });
d = await dbg();
check('fighter moved right', d.f[0].pos[0] > px0 + 0.05, `(x ${px0} -> ${d.f[0].pos[0]})`);
await touch('touchEnd', []); await wait(400);
// stick down (crouch)
await touch('touchStart', [[x0, y0 - 40, 1]]); await wait(40); await touch('touchMove', [[x0, y0 + 20, 1]]); await wait(400);
d = await dbg(); check('stick down -> crouch', d.f[0].st === 'crouch', `(state ${d.f[0].st})`);
await touch('touchEnd', []); await wait(500);
// button 1 (jab)
const tb = async (n) => { const bb = await box(`#touch .tb.b${n}`); return [bb.x + bb.width / 2, bb.y + bb.height / 2]; };
let [bx, by] = await tb(1);
await touch('touchStart', [[bx, by, 2]]); await wait(90); await touch('touchEnd', []);
await wait(60); d = await dbg();
check('button 1 -> jab', d.f[0].mv === 'jab' || d.f[0].st === 'move', `(state ${d.f[0].st} mv ${d.f[0].mv})`);
await wait(700);
// chord 1+2 (Zapponi: lariat) by touching the gap between 1 and 2
const [ax, ay] = await tb(1), [cx2, cy2] = await tb(2);
await touch('touchStart', [[(ax + cx2) / 2, (ay + cy2) / 2, 3]]); await wait(90); await touch('touchEnd', []);
await wait(80); d = await dbg();
check('chord 1+2 -> lariat', d.f[0].mv === 'lariat', `(mv ${d.f[0].mv})`);
// (wait for the lariat to end in simulated time: with software GL a second of wall time can be a few frames)
await p.waitForFunction(`JSON.parse(window.__debug()).f[0].st !== 'move'`, null, { timeout: 120000, polling: 100 });
await wait(300);
// stick down-forward held + button 2 (uppercut), two fingers
[bx, by] = await tb(2);
await touch('touchStart', [[x0, y0 - 30, 1]]); await wait(40);
await touch('touchMove', [[x0 + 45, y0 + 15, 1]]); await wait(120);
await touch('touchStart', [[x0 + 45, y0 + 15, 1], [bx, by, 4]]); await wait(90);
await touch('touchEnd', [[x0 + 45, y0 + 15, 1]]); await wait(60);
d = await dbg();
check('df + 2 -> uppercut', d.f[0].mv === 'uppercut', `(mv ${d.f[0].mv})`);
await touch('touchEnd', []); await wait(1200);
// slide from 3 to 4 (two presses in one stroke)
const [b3x, b3y] = await tb(3), [b4x, b4y] = await tb(4);
const seen = new Set();
await touch('touchStart', [[b3x, b3y, 5]]); await wait(50); seen.add((await dbg()).f[0].mv);
for (let k = 1; k <= 4; k++) { await touch('touchMove', [[b3x + (b4x - b3x) * k / 4, b3y + (b4y - b3y) * k / 4, 5]]); await wait(30); }
await wait(700); seen.add((await dbg()).f[0].mv);
await touch('touchEnd', []);
check('slide 3 -> 4 registers a new press', [...seen].some(m => m === 'roundhouse' || m === 'frontKick'), `(moves ${[...seen].join(',')})`);
await wait(1500);
// the block shield held: the guard up; let go: back to standing
{
  const bb = await box('#touch .tblk'), sx = bb.x + bb.width / 2, sy = bb.y + bb.height / 2;
  await touch('touchStart', [[sx, sy, 6]]); await wait(1000);
  d = await dbg();
  const tk = await p.evaluate(() => { const g = window.__game, f = g.match.fighters[0]; return JSON.stringify({ ptr: [...g.touch.ptr.values()].map((q) => q.kind), held: f.inp?.held, guard: f.guard, ctrl: f.ctrl === g.p1ctrl }); });
  check('block shield held -> guard', d.f[0].st === 'guard', `(state ${d.f[0].st} ${tk})`);
  await p.screenshot({ path: (process.env.SHOTS || '.') + '/mtouch_block.png' });
  await touch('touchEnd', []); await wait(1000);
  d = await dbg();
  check('block shield let go -> guard down', d.f[0].st !== 'guard', `(state ${d.f[0].st})`);
}
await wait(600);
// the ★ buttons (Zapponi: ★ PUÑO = 1+2 lariat at rest, b+2 chop back; ★ PATADA = d+4 sweep down, f+3 big boot at rest)
{
  const inView = await p.evaluate(() => [...document.querySelectorAll('#touch .tb')].every((b) => { const r = b.getBoundingClientRect(); return !b.hidden && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }));
  const overlap = await p.evaluate(() => { const R = [...document.querySelectorAll('#touch .tb')].map((b) => b.getBoundingClientRect()); for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], b = R[j]; if (Math.hypot((a.left + a.right - b.left - b.right) / 2, (a.top + a.bottom - b.top - b.bottom) / 2) < (a.width + b.width) / 2 * 0.98) return true; } return false; });
  check('six buttons on screen, none overlapping', inView && !overlap && (await p.evaluate(`document.querySelectorAll('#touch .tb.sp:not([hidden])').length`)) === 2);
  const spBox = async (k) => { const bb = await box(`#touch .tb.sp.${k}`); return [bb.x + bb.width / 2, bb.y + bb.height / 2]; };
  const label = (k) => p.evaluate((k) => document.querySelector(`#touch .tb.sp.${k} em`).textContent, k);
  // (the move the fighter is doing, waited for on the simulation's clock)
  const waitMove = async (name) => { try { await p.waitForFunction(`JSON.parse(window.__debug()).f[0].mv === '${name}'`, null, { timeout: 60000, polling: 50 }); return name; } catch (e) { return (await dbg()).f[0].mv; } };
  const idle = async () => { try { await p.waitForFunction(`['idle','walkF','walkB','crouch'].includes(JSON.parse(window.__debug()).f[0].st)`, null, { timeout: 120000, polling: 100 }); } catch (e) { /* reported by the next check */ } await wait(300); };
  await idle();
  check('★ PUÑO label at rest: LARIAT', (await label('pu')) === 'LARIAT', `(${await label('pu')})`);
  let [sx, sy] = await spBox('pu');
  await touch('touchStart', [[sx, sy, 7]]); await wait(90); await touch('touchEnd', []);
  let mv = await waitMove('lariat');
  check('★ PUÑO at rest -> lariat (1+2)', mv === 'lariat', `(mv ${mv})`);
  await idle();
  // stick held back (P1 faces right: left), then ★ PUÑO with a second finger
  await touch('touchStart', [[x0, y0, 1]]); await wait(40); await touch('touchMove', [[x0 - 60, y0, 1]]); await wait(300);
  const lb = await label('pu');
  await touch('touchStart', [[x0 - 60, y0, 1], [sx, sy, 8]]); await wait(90); await touch('touchEnd', [[x0 - 60, y0, 1]]);
  mv = await waitMove('chop');
  await touch('touchEnd', []);
  check('★ PUÑO label follows the stick: back -> CHOP', lb === 'CHOP', `(${lb})`);
  check('stick back + ★ PUÑO -> chop (b+2)', mv === 'chop', `(mv ${mv})`);
  await idle();
  // stick down + ★ PATADA: the sweep
  [sx, sy] = await spBox('ki');
  await touch('touchStart', [[x0, y0 - 40, 1]]); await wait(40); await touch('touchMove', [[x0, y0 + 25, 1]]); await wait(300);
  await touch('touchStart', [[x0, y0 + 25, 1], [sx, sy, 9]]); await wait(90); await touch('touchEnd', [[x0, y0 + 25, 1]]);
  mv = await waitMove('sweep');
  await touch('touchEnd', []);
  check('stick down + ★ PATADA -> sweep (d+4)', mv === 'sweep', `(mv ${mv})`);
  await idle();
  await touch('touchStart', [[sx, sy, 10]]); await wait(90); await touch('touchEnd', []);
  mv = await waitMove('bigBoot');
  check('★ PATADA at rest -> big boot (f+3)', mv === 'bigBoot', `(mv ${mv})`);
  await p.screenshot({ path: (process.env.SHOTS || '.') + '/mtouch_specials.png' });
  await idle();
}
// pause button, then resume by tap
await tapSel('#touchPause'); await wait(300);
check('pause by tap', (await dbg()).state === 'pause');
await tapSel('#pause .menu button[data-act=resume]'); await wait(300);
check('resume by tap', (await dbg()).state === 'fight');
// pause -> move list -> back
await tapSel('#touchPause'); await wait(250);
await tapSel('#pause .menu button[data-act=movelist]'); await wait(300);
check('move list opens', await p.evaluate(`document.querySelector('#overlay').classList.contains('on')`));
await tapSel('#overlay .actions [data-a=ok]'); await wait(300);
check('move list back to pause', (await dbg()).state === 'pause');
await tapSel('#pause .menu button[data-act=quit]');
await p.waitForFunction(`JSON.parse(window.__debug()).state === 'title'`, null, { timeout: 300000, polling: 300 });
check('quit to title by tap', true);
// options: open, change size, save
await tapSel('#title .menu button[data-act=options]'); await wait(400);
await p.selectOption('#optTz', '1.18'); await tapSel('#overlay .actions [data-a=ok]'); await wait(400);
check('options saved (large controls)', await p.evaluate(`JSON.parse(localStorage.getItem('pdb_touch')).size === 1.18`));
check('page not zoomed at end', await p.evaluate('(visualViewport?.scale ?? 1) === 1'));
console.log('errors:', errs.length ? errs.join(' | ') : 'none');
await b.close(); srv.close();
