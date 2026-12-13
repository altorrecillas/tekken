// Prueba de punta a punta del servidor de la liga (worker.js + D1), en local con wrangler: no toca Cloudflare.
//
//   WRANGLER=/ruta/a/node_modules/wrangler/bin/wrangler.js [WRANGLER_NODE=/ruta/a/node22] node tools/liga/prueba_liga.mjs
//
// WRANGLER: el wrangler.js (o el ejecutable «wrangler») instalado con «npm i wrangler@4» en cualquier carpeta.
// WRANGLER_NODE: el Node con que se ejecuta (wrangler 4 pide Node 22 o más; si no se da, el mismo de la prueba).
// Copia worker.js, schema.sql y wrangler.toml a una carpeta temporal (la base local de D1 vive ahí), crea las tablas,
// arranca «wrangler dev --local» en un puerto libre y prueba todas las rutas. Escribe «ok …» / «FAIL …» y al final
// «LIGA OK» o «LIGA FALLA».
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const WRANGLER = process.env.WRANGLER;
if (!WRANGLER) { console.error('Falta WRANGLER (ruta a wrangler.js o al ejecutable wrangler). Ver la cabecera.'); process.exit(2); }
const NODE = process.env.WRANGLER_NODE || process.execPath;
const cmd = (args) => (WRANGLER.endsWith('.js') ? [NODE, [WRANGLER, ...args]] : [WRANGLER, args]);
const TOKEN = 'secreto-de-prueba-' + crypto.randomBytes(6).toString('hex');

let fallos = 0;
const check = (c, que) => { console.log((c ? '  ok   ' : '  FAIL ') + que); if (!c) fallos++; };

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

// ── Utilidades ──
let ipN = 0;
const nuevaIP = () => `10.9.${Math.floor(++ipN / 250)}.${ipN % 250 + 1}`;
let IP = nuevaIP();
const grupo = (titulo) => { IP = nuevaIP(); console.log('\n' + titulo); };
async function pedir(metodo, ruta, cuerpo, { origen, token, ip } = {}) {
  const h = { 'CF-Connecting-IP': ip || IP };
  if (cuerpo !== undefined) h['Content-Type'] = 'application/json';
  if (origen) h.Origin = origen;
  if (token) h.Authorization = 'Bearer ' + token;
  const r = await fetch(B + ruta, { method: metodo, headers: h, body: cuerpo === undefined ? undefined : (typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo)) });
  const t = await r.text();
  let j = null; try { j = JSON.parse(t); } catch (e) { /* sin cuerpo */ }
  return { s: r.status, j, h: r.headers };
}
const get = (ruta, o) => pedir('GET', ruta, undefined, o);
const post = (ruta, cuerpo, o) => pedir('POST', ruta, cuerpo, o);
const hex = () => crypto.randomBytes(16).toString('hex');
const jugador = (apodo) => ({ id: hex(), clave: hex(), apodo });
const cred = (j) => ({ id: j.id, clave: j.clave });

const partida = () => crypto.randomBytes(10).toString('hex');
const OK = 'https://tekken.torrecillas.cat';
try {
  grupo('Salud y orígenes');
  let r = await get('/salud');
  check(r.s === 200 && r.j.ok === true, '/salud contesta');
  r = await get('/salud', { origen: OK });
  check(r.s === 200 && r.h.get('access-control-allow-origin') === OK, 'la web del juego está permitida');
  r = await get('/salud', { origen: 'https://otra.example' });
  check(r.s === 403, 'otra web no');
  r = await get('/nada'); check(r.s === 404, 'ruta desconocida: 404');

  grupo('Apodos');
  const ana = jugador('Ana'), luis = jugador('Luis'), eva = jugador('Eva');
  r = await post('/jugador', ana);
  check(r.s === 200 && r.j.jugador.apodo === 'Ana' && r.j.jugador.elo === 1000 && r.j.jugador.division === 'barrio', 'alta: 1000 puntos, división barrio');
  r = await post('/jugador', luis); check(r.s === 200, 'segundo jugador');
  r = await post('/jugador', eva); check(r.s === 200, 'tercero');
  r = await post('/jugador', jugador('ÁNA')); check(r.s === 409 && r.j.error === 'apodo_cogido', 'apodo repetido (sin acentos ni mayúsculas): no');
  r = await post('/jugador', jugador('x')); check(r.s === 400 && r.j.error === 'apodo_invalido', 'apodo de una letra: no');
  r = await post('/jugador', jugador('<b>hola</b>')); check(r.s === 400, 'apodo con símbolos: no');
  r = await post('/jugador', jugador('ElPut0')); check(r.s === 400 && r.j.error === 'apodo_ofensivo', 'apodo ofensivo: no');
  r = await post('/jugador', { ...ana, clave: hex(), apodo: 'Anita' }); check(r.s === 403, 'cambiar el apodo con otra clave: no');
  r = await post('/jugador', { ...ana, apodo: 'Anita' }); check(r.s === 200 && r.j.jugador.apodo === 'Anita', 'cambiar el apodo con su clave');
  r = await post('/jugador', { ...ana, apodo: 'Ana' }); check(r.s === 200, '… y volver al anterior');
  r = await get('/jugador/' + ana.id);
  check(r.s === 200 && r.j.jugador.partidas === 0 && r.j.jugador.posicion === null && !('clave_hash' in r.j.jugador), 'ficha: sin combates, sin puesto y sin la clave');
  r = await get('/clasificacion?tabla=liga'); check(r.s === 200 && r.j.filas.length === 0, 'la clasificación empieza vacía (sin combates no se sale)');

  grupo('Un combate de liga');
  const p1 = partida();
  r = await post('/liga/partida', { ...cred(ana), partida: p1, rival: luis.id, yo: 2, el: 0, objetivo: 2 });
  check(r.s === 200 && r.j.estado === 'pendiente', 'el primero en enviar espera');
  r = await get('/liga/partida/' + p1 + '?id=' + ana.id); check(r.s === 200 && r.j.estado === 'pendiente', '… y al preguntar, sigue pendiente');
  r = await post('/liga/partida', { ...cred(ana), partida: p1, rival: luis.id, yo: 2, el: 0, objetivo: 2 });
  check(r.s === 200 && r.j.estado === 'pendiente', 'enviar lo mismo otra vez no hace nada');
  r = await post('/liga/partida', { ...cred(ana), partida: p1, rival: luis.id, yo: 2, el: 1, objetivo: 2 });
  check(r.s === 409, 'cambiar lo enviado: no');
  r = await post('/liga/partida', { ...cred(luis), partida: p1, rival: ana.id, yo: 0, el: 2, objetivo: 2 });
  const rl = r.j.resultado;
  check(r.s === 200 && r.j.estado === 'confirmada' && rl.delta < 0 && rl.elo === 1000 + rl.delta, 'el segundo coincide: confirmada, el que pierde baja');
  r = await get('/liga/partida/' + p1 + '?id=' + ana.id);
  const ra = r.j.resultado;
  check(r.j.estado === 'confirmada' && ra.delta > 0 && ra.delta === -rl.delta, 'el que gana sube lo mismo que baja el otro (' + ra.delta + ')');
  check(ra.delta === 30, '2-0 entre iguales con K = 40: +30 (20 × 1,5)');
  check(ra.pos === 1 && rl.pos === 2 && ra.total === 2 && ra.posAntes === null, 'puestos: 1 y 2 de 2');
  check(ra.cara.ganadas === 1 && ra.cara.perdidas === 0 && rl.cara.perdidas === 1, 'cara a cara: 1-0');
  check(ra.rival.apodo === 'Luis' && rl.rival.apodo === 'Ana', 'cada uno ve el apodo del otro');
  r = await get('/jugador/' + ana.id);
  check(r.j.jugador.elo === 1030 && r.j.jugador.partidas === 1 && r.j.jugador.ganadas === 1 && r.j.jugador.racha === 1 && r.j.jugador.posicion === 1, 'ficha de la ganadora al día');
  check(r.j.jugador.ultimas.length === 1 && r.j.jugador.ultimas[0].yo === 2 && r.j.jugador.ultimas[0].gano === true && r.j.jugador.rivales[0].apodo === 'Luis', '… con su último combate y su rival');
  r = await get('/clasificacion?tabla=liga&id=' + luis.id);
  check(r.j.filas.length === 2 && r.j.filas[0].apodo === 'Ana' && r.j.filas[0].valor === 1030 && r.j.yo.pos === 2, 'clasificación general: Ana, Luis');
  r = await get('/clasificacion?tabla=ligames');
  check(r.j.filas.length === 2 && r.j.filas[0].valor === 30 && r.j.filas[1].valor === -30, 'clasificación del mes: +30 y −30');
  r = await get('/clasificacion?tabla=otra'); check(r.s === 400, 'tabla desconocida: 400');

  grupo('Más combates');
  const p2 = partida();
  await post('/liga/partida', { ...cred(luis), partida: p2, rival: ana.id, yo: 2, el: 1, objetivo: 2 });
  r = await post('/liga/partida', { ...cred(ana), partida: p2, rival: luis.id, yo: 1, el: 2, objetivo: 2 });
  check(r.j.estado === 'confirmada' && r.j.resultado.delta < 0 && r.j.resultado.delta > -30, '2-1 mueve menos puntos que 2-0 (' + r.j.resultado.delta + ')');
  check(r.j.resultado.cara.ganadas === 1 && r.j.resultado.cara.perdidas === 1, 'cara a cara: 1-1');
  const p3 = partida();
  await post('/liga/partida', { ...cred(ana), partida: p3, rival: eva.id, yo: 1, el: 0, objetivo: 1 });
  r = await post('/liga/partida', { ...cred(eva), partida: p3, rival: ana.id, yo: 0, el: 1, objetivo: 1 });
  check(r.j.estado === 'confirmada', 'un combate a 1 ronda vale');
  const p4 = partida();
  await post('/liga/partida', { ...cred(ana), partida: p4, rival: eva.id, yo: 3, el: 2, objetivo: 3 });
  r = await post('/liga/partida', { ...cred(eva), partida: p4, rival: ana.id, yo: 2, el: 3, objetivo: 3 });
  check(r.j.estado === 'confirmada', '… y a 3');

  grupo('Trampas y errores');
  const p5 = partida();
  await post('/liga/partida', { ...cred(ana), partida: p5, rival: luis.id, yo: 2, el: 0, objetivo: 2 });
  r = await post('/liga/partida', { ...cred(luis), partida: p5, rival: ana.id, yo: 2, el: 0, objetivo: 2 });
  check(r.j.estado === 'discrepancia', 'los dos dicen que han ganado: no cuenta');
  r = await get('/jugador/' + ana.id); const eloAna = r.j.jugador.elo;
  r = await get('/liga/partida/' + p5 + '?id=' + ana.id); check(r.j.estado === 'discrepancia', '… para ninguno');
  r = await get('/jugador/' + ana.id); check(r.j.jugador.elo === eloAna, '… y los puntos no cambian');
  r = await post('/liga/partida', { ...cred(eva), partida: p1, rival: ana.id, yo: 0, el: 2, objetivo: 2 });
  check(r.s === 409, 'un tercero no puede meterse en un combate cerrado');
  r = await post('/liga/partida', { ...cred(ana), partida: partida(), rival: ana.id, yo: 2, el: 0, objetivo: 2 }); check(r.s === 400, 'contra uno mismo: no');
  r = await post('/liga/partida', { ...cred(ana), partida: partida(), rival: hex(), yo: 2, el: 0, objetivo: 2 }); check(r.s === 404, 'contra alguien que no existe: no');
  r = await post('/liga/partida', { ...cred(ana), partida: partida(), rival: luis.id, yo: 2, el: 2, objetivo: 2 }); check(r.s === 400, 'marcador 2-2: no');
  r = await post('/liga/partida', { ...cred(ana), partida: partida(), rival: luis.id, yo: 4, el: 0, objetivo: 4 }); check(r.s === 400, 'a 4 rondas: no');
  r = await post('/liga/partida', { ...cred(ana), partida: partida(), rival: luis.id, yo: 1, el: 0, objetivo: 2 }); check(r.s === 400, 'combate sin acabar: no');
  r = await post('/liga/partida', { ...cred(ana), clave: hex(), partida: partida(), rival: luis.id, yo: 2, el: 0, objetivo: 2 }); check(r.s === 403, 'con otra clave: no');
  r = await post('/liga/partida', { ...cred(ana), partida: 'x', rival: luis.id, yo: 2, el: 0, objetivo: 2 }); check(r.s === 400, 'número de combate mal: no');
  r = await post('/jugador', '{mal'); check(r.s === 400 && r.j.error === 'json', 'JSON roto: 400');
  r = await get('/liga/partida/' + partida() + '?id=' + ana.id); check(r.s === 404, 'combate que no existe: 404');

  grupo('Diez combates: K baja a 24');
  for (let i = 0; i < 10; i++) {
    const p = partida();
    await post('/liga/partida', { ...cred(ana), partida: p, rival: luis.id, yo: 2, el: 0, objetivo: 2 });
    r = await post('/liga/partida', { ...cred(luis), partida: p, rival: ana.id, yo: 0, el: 2, objetivo: 2 });
  }
  check(r.j.estado === 'confirmada' && r.j.resultado.delta <= -1, 'perder contra alguien muy por encima quita al menos 1 (' + r.j.resultado.delta + ')');
  r = await get('/jugador/' + ana.id);
  check(r.j.jugador.racha >= 10 && r.j.jugador.mejorElo === r.j.jugador.elo && r.j.jugador.division !== 'barrio', 'racha, mejor puntuación y división suben (' + r.j.jugador.elo + ', ' + r.j.jugador.division + ')');
  check(r.j.jugador.ultimas.length === 10, 'la ficha enseña los 10 últimos');

  grupo('Administrar y borrar');
  r = await post('/admin/ocultar', { apodo: 'Luis' }); check(r.s === 401, 'sin contraseña: no');
  r = await post('/admin/ocultar', { apodo: 'Luis' }, { token: TOKEN }); check(r.s === 200, 'ocultar con contraseña');
  r = await get('/clasificacion?tabla=liga'); check(!r.j.filas.some((f) => f.apodo === 'Luis'), 'el oculto no sale');
  r = await get('/jugador/' + luis.id); check(r.s === 404, '… ni su ficha');
  r = await post('/admin/mostrar', { apodo: 'Luis' }, { token: TOKEN }); check(r.s === 200, 'mostrar');
  r = await post('/admin/renombrar', { apodo: 'Luis', nuevo: 'Lucho' }, { token: TOKEN }); check(r.s === 200, 'renombrar');
  r = await post('/jugador/borrar', cred(eva)); check(r.s === 200, 'borrar la cuenta propia');
  r = await get('/jugador/' + eva.id); check(r.s === 404, 'ya no existe');
  r = await get('/jugador/' + ana.id);
  check(r.j.jugador.rivales.some((u) => u.apodo === null && u.ganadas === 2), 'sus rivales conservan el combate, con el rival retirado');
  r = await post('/jugador', { id: hex(), clave: hex(), apodo: 'Eva' }); check(r.s === 200, 'el apodo queda libre');

  grupo('Límite de envíos');
  let limitado = false;
  for (let i = 0; i < 45; i++) { r = await post('/jugador', jugador('x')); if (r.s === 429) { limitado = true; break; } }
  check(limitado, 'más de 40 envíos en un minuto desde la misma IP: 429');
  r = await post('/jugador', jugador('Otro'), { ip: nuevaIP() }); check(r.s === 200, 'otra IP sigue pudiendo');
} catch (e) {
  console.error(e);
  fallos++;
}
parar();
console.log(fallos ? `\nLIGA FALLA (${fallos})` : '\nLIGA OK');
process.exit(fallos ? 1 : 0);
