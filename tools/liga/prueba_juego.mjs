// The online league in the game, end to end: two "phones" (browsers with their own storage) against the league's
// server run locally with wrangler (no Cloudflare touched) and a local stand-in for the server that pairs them:
//  - each phone saves a nickname (a taken one is turned down); the table starts empty;
//  - in the room each one sees the other's league tag; a fight given up counts as lost: both phones send the result
//    and the points go up on one and down on the other, on the results screen;
//  - a rematch played to the end counts too; the table then lists both, this phone's row marked, and a row opens
//    the player's card.
// usage (copied next to a folder with playwright, like netflow.mjs):
//   GAME_ROOT=<game> WRANGLER=<wrangler.js> [WRANGLER_NODE=<node 22>] node prueba_juego.mjs [outDir]
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path'; import os from 'os'; import net from 'net'; import crypto from 'crypto';
import { spawn, execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const ROOT = process.env.GAME_ROOT || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const AQUI = path.join(ROOT, 'tools', 'liga');
const { mockSignal } = await import(path.join(ROOT, 'tools', 'mocksignal.mjs'));
const OUT = process.argv[2] || '.';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.gz': 'application/gzip', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2', '.hdr': 'application/octet-stream' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  fs.readFile(f.endsWith('/') ? f + 'index.html' : f, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(d); });
});
await new Promise((r) => server.listen(0, r));
const WRANGLER = process.env.WRANGLER;
if (!WRANGLER) { console.error('Falta WRANGLER (ruta a wrangler.js o al ejecutable wrangler). Ver la cabecera.'); process.exit(2); }
const NODE = process.env.WRANGLER_NODE || process.execPath;
const cmd = (args) => (WRANGLER.endsWith('.js') ? [NODE, [WRANGLER, ...args]] : [WRANGLER, args]);
const TOKEN = 'secreto-de-prueba-' + crypto.randomBytes(6).toString('hex');


// ── Preparar la copia y arrancar el servidor ──
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'liga-'));
for (const f of ['worker.js', 'schema.sql', 'wrangler.toml']) fs.copyFileSync(path.join(AQUI, f), path.join(dir, f));
fs.writeFileSync(path.join(dir, '.dev.vars'), `ADMIN_TOKEN=${TOKEN}\nORIGENES="https://tekken.torrecillas.cat,https://altorrecillas.github.io,http://localhost:*,http://127.0.0.1:*"\n`);
const estado = path.join(dir, 'estado');
const [c1, a1] = cmd(['d1', 'execute', 'punos-liga', '--local', '--persist-to', estado, '--file', 'schema.sql']);
execFileSync(c1, a1, { cwd: dir, stdio: 'pipe' });
const libre = () => new Promise((r) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const PUERTO = await libre();
const [c2, a2] = cmd(['dev', '--local', '--port', String(PUERTO), '--ip', '127.0.0.1', '--persist-to', estado]);
const dev = spawn(c2, a2, { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
let log = ''; dev.stdout.on('data', (d) => { log += d; }); dev.stderr.on('data', (d) => { log += d; });
const parar = () => { try { process.kill(-dev.pid, 'SIGTERM'); } catch (e) { /* ya parado */ } };
process.on('exit', parar);
const B = `http://127.0.0.1:${PUERTO}`;
for (let i = 0; ; i++) {
  try { const r = await fetch(B + '/salud'); if (r.ok) break; } catch (e) { /* aún no */ }
  if (i > 120) { console.error('El servidor no arranca:\n' + log); process.exit(1); }
  await new Promise((r) => setTimeout(r, 500));
}

const errors = [];
let ok = true;
const check = (c, what) => { console.log((c ? '  ok   ' : '  FAIL ') + what); if (!c) ok = false; };
const watch = (p, n) => {
  p.on('pageerror', (e) => errors.push(`${n} PAGEERROR ${e.message}\n${e.stack}`));
  p.on('console', (m) => {
    const t = m.text();
    if (t.startsWith('[net]')) console.log(`  (${n} ${t})`);
    if (m.type() === 'error' && !/404|ERR_CONNECTION_REFUSED|WebSocket|Failed to load resource|CORS policy/.test(t)) errors.push(`${n} ${t}`);
  });
};
const waitFor = async (p, fn, arg, ms = 60000, what = 'condition') => {
  const t = Date.now();
  while (Date.now() - t < ms) { if (await p.evaluate(fn, arg).catch(() => false)) return true; await p.waitForTimeout(200); }
  throw new Error('timeout: ' + what);
};
const shot = (p, name) => p.screenshot({ path: path.join(OUT, name) }).catch(() => {});
// hold some keys for a while on a page (this phone's player)
async function press(p, keys, ms) { for (const k of keys) await p.keyboard.down(k); await p.waitForTimeout(ms); for (const k of keys) await p.keyboard.up(k); }
// a little fight: each phone mashes its own pattern of moves for `sec` seconds
async function brawl(H, G, sec) {
  const t = Date.now();
  const hostSeq = [['KeyD'], ['KeyU'], ['KeyI'], ['KeyD', 'KeyJ'], ['KeyS', 'KeyK'], ['KeyA'], ['KeyU', 'KeyJ'], ['KeyD', 'KeyD'], ['KeyI']];
  const guestSeq = [['ArrowLeft'], ['KeyK'], ['KeyJ'], ['ArrowLeft', 'KeyU'], ['ArrowDown', 'KeyI'], ['ArrowRight'], ['KeyI', 'KeyK'], ['KeyW'], ['KeyU']];
  let i = 0;
  while (Date.now() - t < sec * 1000) {
    await Promise.all([press(H, hostSeq[i % hostSeq.length], 90 + (i % 3) * 60), press(G, guestSeq[(i * 7) % guestSeq.length], 80 + (i % 4) * 50)]);
    i++;
  }
}

const sig = await mockSignal();
const URL_ = `http://localhost:${server.address().port}/index.html?q=low&nodynres=1&lankey=testnet&sig=${encodeURIComponent(sig.url)}&liga=${encodeURIComponent(B)}${process.env.RENDER ? '' : '&norender=1'}`;
const vp = { viewport: { width: 760, height: 400 } };
const bc = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const H = await (await bc.newContext(vp)).newPage();
const G = await (await bc.newContext(vp)).newPage();
watch(H, 'host'); watch(G, 'guest');
const txt = (p, sel) => p.evaluate((s) => (document.querySelector(s)?.textContent || '').replace(/\s+/g, ' ').trim(), sel);
const liga = (p) => p.evaluate(() => { const b = document.querySelector('#overlay .ol-results [data-k=liga]'); return b ? { cls: b.className, t: b.textContent.replace(/\s+/g, ' ').trim(), st: window.__online.ligaState && { e: window.__online.ligaState.estado, r: window.__online.ligaState.r } } : null; });
// both pick (the host the first fighter, the guest Zapponi), the host takes the stage: up to the fight
async function toFight() {
  await Promise.all([H, G].map((p) => waitFor(p, () => window.__game.state === 'select' && window.__game.mode === 'online', null, 20000, 'select')));
  await H.mouse.move(4, 4); await G.mouse.move(4, 4); await H.waitForTimeout(300);
  await G.evaluate(() => document.querySelector('#select .card[data-id="zapponi"]').click());
  await G.waitForTimeout(200);
  await G.evaluate(() => { if (!window.__game.sel.done[1]) document.querySelector('#select .card[data-id="zapponi"]').click(); });
  await waitFor(H, () => window.__game.sel.done[1], null, 5000, 'guest pick on host');
  await H.keyboard.press('KeyU');
  await Promise.all([H, G].map((p) => waitFor(p, () => window.__game.state === 'stage', null, 20000, 'stage select')));
  await H.waitForTimeout(300);
  await H.keyboard.press('KeyU');
  await Promise.all([H, G].map((p) => waitFor(p, () => window.__online.phase === 'fight' && !!window.__online.session, null, 180000, 'fight')));
}
try {
  await Promise.all([H, G].map((p) => p.goto(URL_)));
  await Promise.all([H, G].map((p) => waitFor(p, () => !!document.querySelector('#title.on'), null, 180000, 'title')));

  // ---------------------------------------------------------------- nicknames
  console.log('\nApodos');
  await H.click('#title .menu button[data-act="vsmenu"]'); await H.click('#title .menu button[data-act="liga"]');
  await waitFor(H, () => /Aún no hay nadie/.test(document.querySelector('#online .lg-list')?.textContent || ''), null, 15000, 'empty table');
  check(true, 'VERSUS · CLASIFICACIÓN: la tabla empieza vacía');
  check(/PONTE UN APODO/.test(await txt(H, '#online .lg-me')), 'sin apodo: el botón «PONTE UN APODO»');
  await shot(H, 'liga_vacia.png');
  await H.click('#online [data-a=perfil]');
  await H.fill('#online .lg-nick input', 'Alex'); await H.press('#online .lg-nick input', 'Enter');
  await waitFor(H, () => /Guardado/.test(document.querySelector('#online [data-k=msg]')?.textContent || ''), null, 15000, 'nickname saved');
  await waitFor(H, () => !!document.querySelector('#online .lg-player'), null, 15000, 'own card');
  check(/Alex/.test(await txt(H, '#online .lg-player')) && /1000/.test(await txt(H, '#online .lg-player')), 'apodo guardado: su ficha, con 1000 puntos');
  await shot(H, 'liga_perfil.png');
  check(await H.evaluate(() => /^[0-9a-f]{8}(-[0-9a-f]{8}){7}$/.test(document.querySelector('#online [data-k=code]').textContent)), 'el código para llevar el perfil a otro móvil');
  await H.click('#online [data-a=back]');
  await waitFor(H, () => /Alex/.test(document.querySelector('#online .lg-me')?.textContent || ''), null, 5000, 'chip');
  check(true, 'de vuelta en la tabla, su apodo arriba');
  await H.click('#online [data-a=back]');
  await waitFor(H, () => !!document.querySelector('#title.on') && !document.querySelector('#online.on'), null, 10000, 'title again');
  check(true, 'VOLVER lleva al título');
  // the guest, from the online lobby; "alex" is taken
  await G.click('#title .menu button[data-act="vsmenu"]'); await G.click('#title .menu button[data-act="online"]');
  await G.click('#online [data-a=liga]');
  await G.click('#online [data-a=perfil]');
  await G.fill('#online .lg-nick input', 'ALEX'); await G.press('#online .lg-nick input', 'Enter');
  await waitFor(G, () => /ya lo tiene/.test(document.querySelector('#online [data-k=msg]')?.textContent || ''), null, 15000, 'taken');
  check(true, 'un apodo cogido se rechaza: «' + await txt(G, '#online [data-k=msg]') + '»');
  await G.fill('#online .lg-nick input', 'Dani'); await G.press('#online .lg-nick input', 'Enter');
  await waitFor(G, () => /Guardado/.test(document.querySelector('#online [data-k=msg]')?.textContent || ''), null, 15000, 'nickname saved');
  await G.click('#online [data-a=back]'); await G.click('#online [data-a=back]');
  await waitFor(G, () => !!document.querySelector('#online .ol-lobby'), null, 10000, 'lobby again');
  check(await G.evaluate(() => { const i = document.querySelector('#online [data-k=name]'); return i.value === 'Dani' && i.readOnly; }), 'en el menú online su nombre ya es el apodo');

  // ---------------------------------------------------------------- the room
  console.log('\nLa sala');
  await H.click('#title .menu button[data-act="online"]');
  await H.click('#online [data-a=host]');
  await waitFor(H, () => /^\d{4}$/.test(document.querySelector('#online [data-k=code]')?.textContent || ''), null, 20000, 'room code');
  const code = await H.evaluate(() => document.querySelector('#online [data-k=code]').textContent);
  await waitFor(G, (c) => !!document.querySelector(`#online .ol-game[data-code="${c}"]`), code, 20000, 'game found');
  await G.click(`#online .ol-game[data-code="${code}"]`);
  await waitFor(G, () => !!document.querySelector('#online .ol-wait'), null, 30000, 'guest connected');
  await waitFor(H, () => !document.querySelector('#online [data-a=go]').disabled, null, 10000, 'host sees the guest');
  await waitFor(H, () => !!window.__online.peerLiga, null, 10000, 'the guest\'s league card');
  await waitFor(G, () => !!window.__online.peerLiga, null, 10000, 'the host\'s league card');
  check(await H.evaluate(() => document.querySelectorAll('#online .ol-slots .lg-tag').length === 2) && /Dani/.test(await txt(H, '#online .ol-slots')), 'el anfitrión ve a Dani con su división');
  check(await G.evaluate(() => document.querySelectorAll('#online .ol-slots .lg-tag').length === 2) && /Alex/.test(await txt(G, '#online .ol-slots')), 'el invitado ve a Alex con la suya');
  await shot(H, 'liga_sala.png');
  await H.click('#online [data-a=rule][data-k=rounds][data-v="1"]');
  await H.click('#online [data-a=rule][data-k=time][data-v="30"]');
  await H.waitForTimeout(400);
  await H.click('#online [data-a=go]');

  // ---------------------------------------------------------------- a fight given up
  console.log('\nUn combate abandonado');
  await toFight();
  check(await H.evaluate(() => /^[0-9a-f]{20}$/.test(window.__online.spec.lid)) && await G.evaluate((l) => window.__online.spec.lid === l, await H.evaluate(() => window.__online.spec.lid)), 'el combate lleva su número de liga en los dos móviles');
  await waitFor(G, () => window.__game.match.phase === 'fight', null, 60000, 'intro over');
  await G.keyboard.press('Escape');
  await waitFor(G, () => document.querySelector('#pause').classList.contains('on'), null, 5000, 'pause');
  await G.evaluate(() => [...document.querySelectorAll('#pause .menu.net button')].find((b) => b.dataset.act === 'forfeit').click());
  await Promise.all([H, G].map((p) => waitFor(p, () => !!document.querySelector('#overlay.on .ol-results'), null, 15000, 'results after forfeit')));
  await Promise.all([H, G].map((p) => waitFor(p, () => window.__online.ligaState && window.__online.ligaState.estado === 'confirmada', null, 60000, 'league result')));
  let lh = await liga(H), lg = await liga(G);
  check(lh.st.r.delta === 30 && lg.st.r.delta === -30, `abandonar es perder por todas las rondas: +30 y −30 (${lh.st.r.delta}, ${lg.st.r.delta})`);
  await H.waitForTimeout(1700);
  lh = await liga(H); lg = await liga(G);
  check(/is-done up/.test(lh.cls) && /1030/.test(lh.t) && /\+30/.test(lh.t), 'el ganador ve subir sus puntos: «' + lh.t + '»');
  check(/is-done down/.test(lg.cls) && /970/.test(lg.t) && /−30/.test(lg.t), 'el que pierde los ve bajar: «' + lg.t + '»');
  await shot(H, 'liga_gana.png'); await shot(G, 'liga_pierde.png');

  // ---------------------------------------------------------------- a rematch, played to the end
  console.log('\nLa revancha, hasta el final');
  await H.click('#overlay .ol-results [data-a=rematch]'); await G.click('#overlay .ol-results [data-a=rematch]');
  await Promise.all([H, G].map((p) => waitFor(p, () => window.__online.phase === 'fight' && !!window.__online.session, null, 180000, 'second fight')));
  check(await H.evaluate(() => window.__online.ligaState === null || window.__online.ligaState.estado === 'confirmada'), 'segundo combate en marcha');
  const lid2 = await H.evaluate(() => window.__online.spec.lid);
  // (keys only while the fight is on, on both phones: on the results they would choose REVANCHA)
  const fighting = async () => (await Promise.all([H, G].map((p) => p.evaluate(() => window.__online.phase === 'fight' && window.__game.match.phase !== 'matchEnd')))).every(Boolean);
  const seqH = [['KeyD'], ['KeyU'], ['KeyD', 'KeyJ'], ['KeyI'], ['KeyD'], ['KeyU', 'KeyJ']], seqG = [['ArrowLeft'], ['KeyK'], ['ArrowLeft', 'KeyU'], ['KeyJ'], ['ArrowLeft'], ['KeyI']];
  for (let k = 0; k < 4000 && await fighting(); k++) await Promise.all([press(H, seqH[k % seqH.length], 90), press(G, seqG[(k * 5) % seqG.length], 80)]);
  await Promise.all([H, G].map((p) => waitFor(p, () => !!document.querySelector('#overlay.on .ol-results'), null, 60000, 'results')));
  await Promise.all([H, G].map((p) => waitFor(p, (l) => window.__online.ligaState && window.__online.ligaState.estado === 'confirmada' && window.__online.spec.lid === l, lid2, 60000, 'second league result')));
  await H.waitForTimeout(1700);
  lh = await liga(H); lg = await liga(G);
  const wins = await H.evaluate(() => window.__game.match.wins), w = await H.evaluate(() => window.__online.lastWinner);
  check(Math.sign(lh.st.r.delta) === (w === 0 ? 1 : -1) && Math.sign(lg.st.r.delta) === (w === 1 ? 1 : -1), `combate entero (${wins.join('-')}): gana el jugador ${w + 1}; ${lh.st.r.delta} y ${lg.st.r.delta}`);
  check(lh.st.r.elo === lg.st.r.rival.elo && lg.st.r.elo === lh.st.r.rival.elo, 'los dos móviles ven los mismos puntos de cada uno');
  check(lh.st.r.cara.ganadas + lh.st.r.cara.perdidas === 2, 'cara a cara: dos combates');
  await shot(H, 'liga_revancha.png');

  // ---------------------------------------------------------------- the table
  console.log('\nLa tabla');
  await H.click('#overlay .ol-results [data-a=quit]');
  await waitFor(H, () => !!document.querySelector('#online .ol-lobby'), null, 20000, 'lobby');
  await H.click('#online [data-a=liga]');
  await waitFor(H, () => document.querySelectorAll('#online .lg-row').length === 2, null, 15000, 'two rows');
  const rows = await H.evaluate(() => [...document.querySelectorAll('#online .lg-row')].map((r) => ({ t: r.textContent.replace(/\s+/g, ' ').trim(), me: r.classList.contains('is-me') })));
  check(rows.filter((r) => r.me).length === 1 && /Alex/.test(rows.find((r) => r.me).t), 'la tabla tiene a los dos, con la fila de este móvil marcada: ' + rows.map((r) => r.t).join(' | '));
  await shot(H, 'liga_tabla.png');
  await H.click('#online [data-a=tab][data-v=ligames]');
  await waitFor(H, () => document.querySelectorAll('#online .lg-row').length === 2 && /[+−]/.test(document.querySelector('#online .lg-row em').textContent), null, 15000, 'month table');
  check(true, 'ESTE MES: los puntos ganados y perdidos en el mes');
  await H.click('#online .lg-row:not(.is-me)');
  await waitFor(H, () => /Dani/.test(document.querySelector('#online .lg-player')?.textContent || ''), null, 15000, 'player card');
  check(/ÚLTIMOS COMBATES/.test(await txt(H, '#online .lg-player')) && /Alex/.test(await txt(H, '#online .lg-games')), 'tocar una fila abre la ficha del jugador, con sus combates');
  await shot(H, 'liga_ficha.png');
} catch (e) {
  console.error(e);
  ok = false;
  await shot(H, 'liga_error_host.png'); await shot(G, 'liga_error_guest.png');
}
if (errors.length) { ok = false; console.log('\nerrors:\n' + errors.join('\n')); }
await bc.close(); server.close(); sig.close(); parar();
console.log(ok ? '\nLIGA EN EL JUEGO OK' : '\nLIGA EN EL JUEGO FALLA');
process.exit(ok ? 0 : 1);
