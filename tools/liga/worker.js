/* ============================================================
   Puños de Barrio · clasificación y liga online — Cloudflare Worker + D1
   ------------------------------------------------------------
   Guarda los apodos y la liga online (Elo con divisiones; un combate solo cuenta cuando los dos móviles cuentan
   lo mismo). Es el servidor de la clasificación de Woodpetanker's (Webs/woodpeckers/tools/liga) sin sus tablas de
   petanca. Es un servidor aparte del de multijugador: no lo toca.

   PUBLICARLO DESDE EL PANEL DE CLOUDFLARE
     1. Storage & Databases → D1 → Create → nombre «punos-liga». Dentro, Console: pega schema.sql y ejecútalo.
     2. Workers & Pages → Create → Worker → nombre «punos-liga» (escríbelo: si se queda el que propone Cloudflare,
        la dirección será otra y habrá que ponerla en js/ui/liga.js, LIGA_URL) → Deploy. Después, Edit code: pega
        este archivo entero y Deploy.
     3. El Worker → Settings → Bindings → Add → D1 database: nombre de variable «DB», base «punos-liga».
     4. Settings → Variables and Secrets:
          - ORIGENES (texto): las webs que pueden usarlo, separadas por comas (como en el servidor de multijugador):
            https://tekken.torrecillas.cat,https://altorrecillas.github.io
          - ADMIN_TOKEN (secreto): una contraseña larga, para ocultar, mostrar, renombrar o borrar jugadores.
     5. https://punos-liga.<tu-subdominio>.workers.dev/salud debe contestar {"ok":true,…}.
   O CON WRANGLER (en esta carpeta, con wrangler.toml):
     npx wrangler d1 create punos-liga          → copia el database_id en wrangler.toml
     npx wrangler d1 execute punos-liga --remote --file schema.sql
     npx wrangler secret put ADMIN_TOKEN
     npx wrangler deploy

   ADMINISTRAR (con la contraseña ADMIN_TOKEN):
     curl -X POST https://<worker>/admin/ocultar -H "Authorization: Bearer <ADMIN_TOKEN>" -d '{"apodo":"…"}'
     (también /admin/mostrar {apodo}, /admin/renombrar {apodo, nuevo} y /admin/borrar {apodo})

   Privacidad: cada móvil tiene un id y una clave aleatorios (la clave solo se guarda como SHA-256). No se guardan
   IP: el límite de envíos usa un resumen de la IP con el día y una sal secreta (el ADMIN_TOKEN), y se borra a los
   10 minutos. Cada jugador puede borrar su cuenta (POST /jugador/borrar).
============================================================ */

const VERSION = '1.0';
const LIMITE_POST = 40;                 // envíos por minuto y por IP
const SAL_LIMITE = 'punos-liga·límite·2026';
const TOP = 50;
const RONDAS_MAX = 3;                  // rondas para ganar un combate: 1, 2 o 3

/* ── Respuestas ─────────────────────────────────────────── */
class Fallo extends Error { constructor(status, codigo) { super(codigo); this.status = status; this.codigo = codigo; } }
const fallo = (status, codigo) => { throw new Fallo(status, codigo); };

function respuesta(datos, status, cors) {
  return new Response(JSON.stringify(datos), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors },
  });
}

/* ── Orígenes permitidos (mismo formato que el servidor de multijugador) ── */
function patronesOrigen(texto) {
  return String(texto || '').split(',').map((p) => p.trim()).filter(Boolean).map((p) => {
    let re = '';
    for (let i = 0; i < p.length; i++) {
      const c = p[i];
      if (c === '*') re += p[i - 1] === ':' ? '\\d+' : '[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)*';
      else re += c.replace(/[.+?^${}()|[\]\\/]/g, '\\$&');
    }
    return new RegExp('^' + re + '$', 'i');
  });
}
let cacheOrigenes = { texto: null, patrones: [] };
function origenPermitido(origen, env) {
  if (cacheOrigenes.texto !== env.ORIGENES) cacheOrigenes = { texto: env.ORIGENES, patrones: patronesOrigen(env.ORIGENES) };
  return cacheOrigenes.patrones.some((re) => re.test(origen));
}

/* ── Fechas en hora de Madrid ───────────────────────────── */
const fmtMadrid = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
});
function madrid(fecha = new Date()) {
  const p = {};
  for (const x of fmtMadrid.formatToParts(fecha)) p[x.type] = x.value;
  const hora = (+p.hour) % 24, minuto = +p.minute;
  const hoy = `${p.year}-${p.month}-${p.day}`;
  const ayer = new Date(Date.UTC(+p.year, +p.month - 1, +p.day - 1)).toISOString().slice(0, 10);
  return { hoy, ayer, mes: hoy.slice(0, 7), hora, minuto };
}

/* ── Utilidades ─────────────────────────────────────────── */
const HEX32 = /^[0-9a-f]{32}$/;
async function sha256(texto) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function igualSeguro(a, b) {           // comparación en tiempo constante (sobre los resúmenes)
  const [x, y] = await Promise.all([sha256(String(a)), sha256(String(b))]);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}
const esEntero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const ahoraISO = () => new Date().toISOString();

function division(elo) {
  if (elo < 900) return 'novato';
  if (elo < 1050) return 'barrio';
  if (elo < 1200) return 'callejero';
  if (elo < 1350) return 'campeon';
  return 'leyenda';
}

/* ── Apodos ─────────────────────────────────────────────── */
const sinAcentos = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const APODO_RE = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9 _\-.'·]+$/;
function limpiarApodo(apodo) {
  if (typeof apodo !== 'string') return null;
  const a = apodo.normalize('NFC').trim().replace(/\s+/g, ' ');
  if (a.length < 2 || a.length > 16 || !APODO_RE.test(a) || !/[A-Za-zÀ-ÖØ-öø-ÿ0-9]/.test(a)) return null;
  return a;
}
const normApodo = (a) => sinAcentos(a).toLowerCase();

// Filtro de palabras ofensivas (castellano, catalán e inglés). Se compara sin acentos, con el «leet» deshecho
// (0→o, 1→i, 3→e, 4→a, 5→s, 7→t, @→a, $→s) y también con las letras repetidas juntas («puuuta» → «puta»).
//  · DENTRO: basta con que aparezca en cualquier parte del apodo (palabras que no forman parte de nombres normales).
//  · PRINCIPIO: si una palabra del apodo empieza o acaba así («elputo», «putamadre»), pero no «diputado».
//  · PALABRA: solo si es la palabra entera («culo» sí, «cálculo» o «vehículo» no; «Pola» o «Vergara» no).
const OF_DENTRO = ['hijodeputa', 'hijoputa', 'hijaputa', 'filldeputa', 'gilipolla', 'gilipoya', 'maricon', 'subnormal',
  'retrasad', 'mongolo', 'negrata', 'sudaca', 'hitler', 'fuck', 'cunt', 'bitch', 'whore', 'porno', 'nigga', 'nigger',
  'malparit', 'mierda', 'cabron', 'joder', 'follar', 'puton', 'putero', 'putilla', 'cojon', 'pajero', 'pajera',
  'chupamela', 'chupapolla', 'mamon', 'capullo', 'imbecil', 'idiota', 'zorra', 'collons', 'merda', 'shit', 'pussy',
  'polla', 'cagon', 'meacag', 'mecag', 'kkk', 'violad', 'pederast', 'pedofil'];
const OF_PRINCIPIO = ['puta', 'puto', 'putes'];
const OF_PALABRA = ['nazi', 'nazis', 'verga', 'teta', 'tetas', 'pene', 'sexo', 'sex', 'sexy', 'dick', 'cony', 'culo',
  'culos', 'culon', 'mamada', 'marica', 'maricas', 'facha', 'puta', 'puto', 'putas', 'putos', 'ass', 'cock', 'penis'];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' };
const juntar = (s) => s.replace(/(.)\1+/g, '$1');
function esOfensivo(apodo) {
  const base = sinAcentos(apodo).toLowerCase().replace(/[013457@$]/g, (c) => LEET[c]).replace(/[^a-z]+/g, ' ').trim();
  const palabras = base.split(' ').filter(Boolean);
  const todo = palabras.join(''), todoJ = juntar(todo);
  const formas = palabras.flatMap((p) => [p, juntar(p)]).concat([todo, todoJ]);
  if (OF_DENTRO.some((w) => todo.includes(w) || todoJ.includes(w))) return true;
  if (formas.some((p) => OF_PRINCIPIO.some((w) => p.startsWith(w) || p.endsWith(w)))) return true;
  return formas.some((p) => OF_PALABRA.includes(p));
}

/* ── Clasificaciones (RANK: los empates comparten puesto: 1, 2, 2, 4) ── */
// base: SELECT que devuelve j (jugador), valor y opcionalmente e1, e2, e3; orden: 'DESC' | 'ASC'
async function ranking(db, base, params, orden, idYo) {
  const cte = `WITH base AS (${base}),
    r AS (SELECT b.*, p.apodo AS apodo, RANK() OVER (ORDER BY b.valor ${orden}) AS pos
          FROM base b JOIN jugadores p ON p.id = b.j AND p.oculto = 0 WHERE b.valor IS NOT NULL)`;
  const consultas = [
    db.prepare(`${cte} SELECT * FROM r ORDER BY pos, apodo COLLATE NOCASE LIMIT ${TOP}`).bind(...params),
    db.prepare(`${cte} SELECT COUNT(*) AS n FROM r`).bind(...params),
  ];
  if (idYo) consultas.push(db.prepare(`${cte} SELECT pos, valor FROM r WHERE j = ?`).bind(...params, idYo));
  const res = await db.batch(consultas);
  const yo = idYo ? res[2].results[0] : null;
  return { filas: res[0].results, total: res[1].results[0].n, yo: yo ? { pos: yo.pos, valor: yo.valor } : null };
}
const SQL = {
  liga: `SELECT id AS j, elo AS valor, partidas AS e1, ganadas AS e2 FROM jugadores WHERE partidas > 0`,
  ligames: `SELECT j, SUM(d) AS valor, COUNT(*) AS e1, SUM(g) AS e2 FROM (
              SELECT a AS j, a_delta AS d, (ganador = a) AS g FROM liga_partidas WHERE estado = 'confirmada' AND mes = ?1 AND a IS NOT NULL
              UNION ALL
              SELECT b AS j, b_delta AS d, (ganador = b) AS g FROM liga_partidas WHERE estado = 'confirmada' AND mes = ?1 AND b IS NOT NULL
            ) GROUP BY j`,
};

/* ── Jugadores ──────────────────────────────────────────── */
async function autenticar(db, cuerpo, permitirOculto = false) {
  const { id, clave } = cuerpo;
  if (typeof id !== 'string' || !HEX32.test(id) || typeof clave !== 'string' || !HEX32.test(clave)) fallo(400, 'id');
  const j = await db.prepare('SELECT * FROM jugadores WHERE id = ?').bind(id).first();
  if (!j) fallo(404, 'jugador');
  if (!(await igualSeguro(await sha256(clave), j.clave_hash))) fallo(403, 'clave');
  if (j.oculto && !permitirOculto) fallo(403, 'oculto');   // (borrar la cuenta sí se puede aunque esté oculta)
  return j;
}
const perfilCorto = (j) => ({ id: j.id, apodo: j.apodo, elo: j.elo, division: division(j.elo), partidas: j.partidas, ganadas: j.ganadas });

async function posLiga(db, j) {
  const r = await db.batch([
    db.prepare('SELECT COUNT(*) AS n FROM jugadores WHERE oculto = 0 AND partidas > 0 AND elo > ?').bind(j.elo),
    db.prepare('SELECT COUNT(*) AS n FROM jugadores WHERE oculto = 0 AND partidas > 0'),
  ]);
  return { pos: j.partidas > 0 && !j.oculto ? r[0].results[0].n + 1 : null, total: r[1].results[0].n };
}

async function crearOCambiar(db, c) {
  const { id, clave } = c;
  if (typeof id !== 'string' || !HEX32.test(id) || typeof clave !== 'string' || !HEX32.test(clave)) fallo(400, 'id');
  const apodo = limpiarApodo(c.apodo);
  if (!apodo) fallo(400, 'apodo_invalido');
  if (esOfensivo(apodo)) fallo(400, 'apodo_ofensivo');
  const norm = normApodo(apodo);
  const existe = await db.prepare('SELECT * FROM jugadores WHERE id = ?').bind(id).first();
  const otro = await db.prepare('SELECT id FROM jugadores WHERE apodo_norm = ?').bind(norm).first();
  if (otro && otro.id !== id) fallo(409, 'apodo_cogido');
  try {
    if (existe) {
      await autenticar(db, c);
      await db.prepare('UPDATE jugadores SET apodo = ?, apodo_norm = ? WHERE id = ?').bind(apodo, norm, id).run();
    } else {
      await db.prepare('INSERT INTO jugadores (id, clave_hash, apodo, apodo_norm, creado) VALUES (?, ?, ?, ?, ?)')
        .bind(id, await sha256(clave), apodo, norm, ahoraISO()).run();
    }
  } catch (e) {
    if (e instanceof Fallo) throw e;
    if (/UNIQUE/i.test(String(e && e.message))) fallo(409, existe ? 'apodo_cogido' : 'apodo_cogido');
    throw e;
  }
  const j = await db.prepare('SELECT * FROM jugadores WHERE id = ?').bind(id).first();
  return { jugador: perfilCorto(j) };
}

async function verJugador(db, id) {
  if (!HEX32.test(id)) fallo(404, 'jugador');
  const j = await db.prepare('SELECT * FROM jugadores WHERE id = ?').bind(id).first();
  if (!j || j.oculto) fallo(404, 'jugador');
  const { mes } = madrid();
  const otroSQL = 'CASE WHEN lp.a = ?1 THEN lp.b ELSE lp.a END';
  const r = await db.batch([
    db.prepare(`SELECT lp.fecha, ${otroSQL} AS rival, r.apodo AS rapodo, r.oculto AS roculto,
                  CASE WHEN lp.a = ?1 THEN lp.a_tantos ELSE lp.b_tantos END AS yo,
                  CASE WHEN lp.a = ?1 THEN lp.b_tantos ELSE lp.a_tantos END AS el,
                  CASE WHEN lp.a = ?1 THEN lp.a_delta ELSE lp.b_delta END AS delta,
                  (lp.ganador IS ?1) AS gano
                FROM liga_partidas lp LEFT JOIN jugadores r ON r.id = ${otroSQL}
                WHERE lp.estado = 'confirmada' AND (lp.a = ?1 OR lp.b = ?1)
                ORDER BY lp.fecha DESC, lp.rowid DESC LIMIT 10`).bind(id),
    db.prepare(`SELECT ${otroSQL} AS rival, MAX(r.apodo) AS rapodo, MAX(r.oculto) AS roculto,
                  SUM(lp.ganador IS ?1) AS ganadas, COUNT(*) - SUM(lp.ganador IS ?1) AS perdidas, COUNT(*) AS n,
                  MAX(lp.fecha) AS ultima
                FROM liga_partidas lp LEFT JOIN jugadores r ON r.id = ${otroSQL}
                WHERE lp.estado = 'confirmada' AND (lp.a = ?1 OR lp.b = ?1)
                GROUP BY ${otroSQL} ORDER BY n DESC, ultima DESC LIMIT 5`).bind(id),
    db.prepare(`SELECT COALESCE(SUM(CASE WHEN a = ?1 THEN a_delta ELSE b_delta END), 0) AS puntos, COUNT(*) AS partidas
                FROM liga_partidas WHERE estado = 'confirmada' AND mes = ?2 AND (a = ?1 OR b = ?1)`).bind(id, mes),
  ]);
  const rival = (x) => (x.rival && x.rapodo != null && !x.roculto ? { id: x.rival, apodo: x.rapodo }
    : { id: x.rival && x.rapodo != null ? x.rival : null, apodo: null });
  const { pos, total } = await posLiga(db, j);
  return {
    jugador: {
      id: j.id, apodo: j.apodo, elo: j.elo, division: division(j.elo), mejorElo: j.mejor_elo,
      partidas: j.partidas, ganadas: j.ganadas, racha: j.racha, posicion: pos, total,
      ultimas: r[0].results.map((x) => ({ fecha: x.fecha, rival: rival(x), yo: x.yo, el: x.el, gano: !!x.gano, delta: x.delta })),
      rivales: r[1].results.map((x) => ({ ...rival(x), ganadas: x.ganadas, perdidas: x.perdidas })),
      mes: { puntos: r[2].results[0].puntos, partidas: r[2].results[0].partidas },
    },
  };
}

// Borra a un jugador: su fila y sus informes de liga.
// En las partidas de liga ya confirmadas su id pasa a NULL, para que su rival conserve el historial.
async function borrarJugador(db, id) {
  await db.batch([
    db.prepare('DELETE FROM liga_informes WHERE jugador = ?').bind(id),
    db.prepare('UPDATE liga_partidas SET ganador = NULL WHERE ganador = ?').bind(id),
    db.prepare('UPDATE liga_partidas SET a = NULL WHERE a = ?').bind(id),
    db.prepare('UPDATE liga_partidas SET b = NULL WHERE b = ?').bind(id),
    db.prepare('DELETE FROM jugadores WHERE id = ?').bind(id),
  ]);
}

/* ── Clasificación ──────────────────────────────────────── */
async function clasificacion(db, q) {
  const tabla = q.get('tabla');
  const idYo = HEX32.test(q.get('id') || '') ? q.get('id') : null;
  const { mes } = madrid();
  let periodo, r;
  const fila = (x, extra) => ({ pos: x.pos, id: x.j, apodo: x.apodo, valor: x.valor, extra });
  if (tabla === 'liga') {
    periodo = 'siempre';
    r = await ranking(db, SQL.liga, [], 'DESC', idYo);
    r.filas = r.filas.map((x) => fila(x, { division: division(x.valor), partidas: x.e1, ganadas: x.e2 }));
  } else if (tabla === 'ligames') {
    periodo = 'mes';
    r = await ranking(db, `SELECT m.*, p.elo AS e3 FROM (${SQL.ligames}) m JOIN jugadores p ON p.id = m.j`, [mes], 'DESC', idYo);
    r.filas = r.filas.map((x) => fila(x, { partidas: x.e1, ganadas: x.e2, elo: x.e3, division: division(x.e3) }));
  } else fallo(400, 'tabla');
  return { tabla, periodo, filas: r.filas, yo: r.yo, total: r.total };
}

/* ── Liga online ────────────────────────────────────────── */
const PARTIDA_RE = /^[A-Za-z0-9_-]{8,40}$/;

// Elo con factor de diferencia: ganar 2-0 da más que ganar 2-1
function calcularElo(ra, rb, ganaA, ta, tb, objetivo, partidasA, partidasB) {
  const m = 1 + 0.5 * (Math.abs(ta - tb) / objetivo);
  const una = (r, ro, gana, partidas) => {
    const E = 1 / (1 + Math.pow(10, (ro - r) / 400));
    const K = partidas < 10 ? 40 : 24;
    let d = Math.round(K * m * ((gana ? 1 : 0) - E));
    if (gana && d < 1) d = 1;
    if (!gana && d > -1) d = -1;
    return d;
  };
  return { da: una(ra, rb, ganaA, partidasA), db: una(rb, ra, !ganaA, partidasB) };
}

// Estado de una partida para un jugador; si ya están los dos informes y nadie la ha cerrado, la cierra.
async function estadoLiga(db, partida, id) {
  let lp = await db.prepare('SELECT * FROM liga_partidas WHERE partida = ?').bind(partida).first();
  if (lp) return deFila(db, lp, id);
  const mio = await db.prepare('SELECT * FROM liga_informes WHERE partida = ? AND jugador = ?').bind(partida, id).first();
  if (!mio) fallo(404, 'partida');
  const suyo = await db.prepare('SELECT * FROM liga_informes WHERE partida = ? AND jugador = ?').bind(partida, mio.rival).first();
  if (!suyo) return { estado: 'pendiente' };
  // Cierre: solo una petición se queda con la partida (INSERT OR IGNORE sobre la clave primaria)
  const { mes } = madrid();
  const reclamo = await db.prepare(`INSERT OR IGNORE INTO liga_partidas (partida, estado, a, b, objetivo, mes, fecha)
                                    VALUES (?, 'procesando', ?, ?, ?, ?, ?)`)
    .bind(partida, suyo.jugador, mio.jugador, mio.objetivo, mes, ahoraISO()).run();
  if (!reclamo.meta || reclamo.meta.changes !== 1) {
    lp = await db.prepare('SELECT * FROM liga_partidas WHERE partida = ?').bind(partida).first();
    return lp ? deFila(db, lp, id) : { estado: 'pendiente' };
  }
  const a = suyo, b = mio;   // «a» envió primero
  const coinciden = a.rival === b.jugador && b.rival === a.jugador && a.yo === b.el && a.el === b.yo && a.objetivo === b.objetivo;
  if (!coinciden) {
    await db.prepare(`UPDATE liga_partidas SET estado = 'discrepancia' WHERE partida = ?`).bind(partida).run();
    return { estado: 'discrepancia' };
  }
  const [ja, jb] = await Promise.all([a.jugador, b.jugador].map((x) => db.prepare('SELECT * FROM jugadores WHERE id = ?').bind(x).first()));
  if (!ja || !jb) {   // uno de los dos borró su cuenta entre medias
    await db.prepare(`UPDATE liga_partidas SET estado = 'discrepancia' WHERE partida = ?`).bind(partida).run();
    return { estado: 'discrepancia' };
  }
  const ganaA = a.yo > a.el;
  const { da, db: dB } = calcularElo(ja.elo, jb.elo, ganaA, a.yo, a.el, a.objetivo, ja.partidas, jb.partidas);
  const ea = ja.elo + da, eb = jb.elo + dB;
  // Puestos antes y después (los demás jugadores no cambian en este cierre)
  const cuenta = (sql, ...p) => db.prepare(sql).bind(...p).first().then((x) => x.n);
  const otros = 'oculto = 0 AND partidas > 0 AND id != ?1 AND id != ?2';
  const [porEncimaA0, porEncimaB0, porEncimaA1, porEncimaB1, totalOtros, h2h] = await Promise.all([
    cuenta(`SELECT COUNT(*) AS n FROM jugadores WHERE ${otros} AND elo > ?3`, ja.id, jb.id, ja.elo),
    cuenta(`SELECT COUNT(*) AS n FROM jugadores WHERE ${otros} AND elo > ?3`, ja.id, jb.id, jb.elo),
    cuenta(`SELECT COUNT(*) AS n FROM jugadores WHERE ${otros} AND elo > ?3`, ja.id, jb.id, ea),
    cuenta(`SELECT COUNT(*) AS n FROM jugadores WHERE ${otros} AND elo > ?3`, ja.id, jb.id, eb),
    cuenta(`SELECT COUNT(*) AS n FROM jugadores WHERE ${otros}`, ja.id, jb.id),
    db.prepare(`SELECT SUM(ganador = ?1) AS ga, SUM(ganador = ?2) AS gb FROM liga_partidas
                WHERE estado = 'confirmada' AND ((a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1))`).bind(ja.id, jb.id).first(),
  ]);
  const visibleA = !ja.oculto, visibleB = !jb.oculto;
  const posAntesA = ja.partidas > 0 && visibleA ? porEncimaA0 + (jb.partidas > 0 && visibleB && jb.elo > ja.elo ? 1 : 0) + 1 : null;
  const posAntesB = jb.partidas > 0 && visibleB ? porEncimaB0 + (ja.partidas > 0 && visibleA && ja.elo > jb.elo ? 1 : 0) + 1 : null;
  const posA = visibleA ? porEncimaA1 + (visibleB && eb > ea ? 1 : 0) + 1 : null;
  const posB = visibleB ? porEncimaB1 + (visibleA && ea > eb ? 1 : 0) + 1 : null;
  const total = totalOtros + (visibleA ? 1 : 0) + (visibleB ? 1 : 0);
  const rachaA = ganaA ? (ja.racha > 0 ? ja.racha + 1 : 1) : (ja.racha < 0 ? ja.racha - 1 : -1);
  const rachaB = !ganaA ? (jb.racha > 0 ? jb.racha + 1 : 1) : (jb.racha < 0 ? jb.racha - 1 : -1);
  const gaTotal = (h2h.ga || 0) + (ganaA ? 1 : 0), gbTotal = (h2h.gb || 0) + (ganaA ? 0 : 1);
  const resA = { delta: da, eloAntes: ja.elo, elo: ea, divisionAntes: division(ja.elo), division: division(ea), posAntes: posAntesA, pos: posA, total, racha: rachaA,
    rival: { id: jb.id, apodo: jb.apodo, eloAntes: jb.elo, elo: eb, delta: dB }, cara: { ganadas: gaTotal, perdidas: gbTotal } };
  const resB = { delta: dB, eloAntes: jb.elo, elo: eb, divisionAntes: division(jb.elo), division: division(eb), posAntes: posAntesB, pos: posB, total, racha: rachaB,
    rival: { id: ja.id, apodo: ja.apodo, eloAntes: ja.elo, elo: ea, delta: da }, cara: { ganadas: gbTotal, perdidas: gaTotal } };
  const actualizar = (j, d, gana) => db.prepare(`UPDATE jugadores SET elo = elo + ?2, mejor_elo = MAX(mejor_elo, elo + ?2), partidas = partidas + 1,
      ganadas = ganadas + ?3, racha = CASE WHEN ?3 = 1 THEN (CASE WHEN racha > 0 THEN racha + 1 ELSE 1 END)
                                        ELSE (CASE WHEN racha < 0 THEN racha - 1 ELSE -1 END) END WHERE id = ?1`).bind(j.id, d, gana ? 1 : 0);
  await db.batch([
    actualizar(ja, da, ganaA),
    actualizar(jb, dB, !ganaA),
    db.prepare(`UPDATE liga_partidas SET estado = 'confirmada', a_tantos = ?2, b_tantos = ?3, ganador = ?4, a_delta = ?5, b_delta = ?6,
                  a_res = ?7, b_res = ?8 WHERE partida = ?1 AND estado = 'procesando'`)
      .bind(partida, a.yo, a.el, ganaA ? ja.id : jb.id, da, dB, JSON.stringify(resA), JSON.stringify(resB)),
  ]);
  return { estado: 'confirmada', resultado: id === ja.id ? resA : resB };
}

// Respuesta a partir de una partida ya cerrada (si el rival borró su cuenta, sale como {id: null, apodo: null})
async function deFila(db, lp, id) {
  if (lp.a !== id && lp.b !== id) {
    const mio = await db.prepare('SELECT 1 AS x FROM liga_informes WHERE partida = ? AND jugador = ?').bind(lp.partida, id).first();
    if (!mio) fallo(404, 'partida');
    return { estado: 'discrepancia' };   // otra pareja ya usó este número de partida
  }
  if (lp.estado === 'procesando') return { estado: 'pendiente' };
  if (lp.estado !== 'confirmada') return { estado: 'discrepancia' };
  const res = JSON.parse(lp.a === id ? lp.a_res : lp.b_res);
  const rivalId = lp.a === id ? lp.b : lp.a;
  const r = rivalId ? await db.prepare('SELECT apodo, oculto FROM jugadores WHERE id = ?').bind(rivalId).first() : null;
  res.rival = { ...res.rival, id: r ? rivalId : null, apodo: r && !r.oculto ? r.apodo : null };
  return { estado: 'confirmada', resultado: res };
}

async function enviarLiga(db, c) {
  const j = await autenticar(db, c);
  const { partida, rival, yo, el, objetivo } = c;
  if (typeof partida !== 'string' || !PARTIDA_RE.test(partida)) fallo(400, 'partida');
  if (typeof rival !== 'string' || !HEX32.test(rival) || rival === j.id) fallo(400, 'rival');
  // (rondas ganadas por cada uno; «objetivo» son las rondas para ganar el combate)
  if (!esEntero(objetivo, 1, RONDAS_MAX)) fallo(400, 'objetivo');
  if (!esEntero(yo, 0, RONDAS_MAX) || !esEntero(el, 0, RONDAS_MAX) || Math.max(yo, el) !== objetivo || Math.min(yo, el) >= objetivo) fallo(400, 'marcador');
  const r = await db.prepare('SELECT id FROM jugadores WHERE id = ?').bind(rival).first();
  if (!r) fallo(404, 'rival');
  const previo = await db.prepare('SELECT * FROM liga_informes WHERE partida = ? AND jugador = ?').bind(partida, j.id).first();
  if (previo) {
    const igual = previo.rival === rival && previo.yo === yo && previo.el === el && previo.objetivo === objetivo;
    if (!igual) fallo(409, 'ya_enviada');
  } else {
    const lp = await db.prepare('SELECT a, b FROM liga_partidas WHERE partida = ?').bind(partida).first();
    if (lp && lp.a !== j.id && lp.b !== j.id) fallo(409, 'ya_enviada');
    await db.prepare(`INSERT OR IGNORE INTO liga_informes (partida, jugador, rival, yo, el, objetivo, fecha)
                      VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .bind(partida, j.id, rival, yo, el, objetivo, ahoraISO()).run();
  }
  return estadoLiga(db, partida, j.id);
}

/* ── Administración ─────────────────────────────────────── */
async function admin(db, env, req, accion, c) {
  const auth = req.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!env.ADMIN_TOKEN || !token || !(await igualSeguro(token, env.ADMIN_TOKEN))) fallo(401, 'admin');
  const buscado = limpiarApodo(c.apodo);
  const j = buscado ? await db.prepare('SELECT * FROM jugadores WHERE apodo_norm = ?').bind(normApodo(buscado)).first() : null;
  if (!j) fallo(404, 'jugador');
  if (accion === 'ocultar' || accion === 'mostrar') {
    await db.prepare('UPDATE jugadores SET oculto = ? WHERE id = ?').bind(accion === 'ocultar' ? 1 : 0, j.id).run();
  } else if (accion === 'renombrar') {
    const nuevo = limpiarApodo(c.nuevo);   // el administrador puede saltarse el filtro de palabras
    if (!nuevo) fallo(400, 'apodo_invalido');
    const otro = await db.prepare('SELECT id FROM jugadores WHERE apodo_norm = ?').bind(normApodo(nuevo)).first();
    if (otro && otro.id !== j.id) fallo(409, 'apodo_cogido');
    await db.prepare('UPDATE jugadores SET apodo = ?, apodo_norm = ? WHERE id = ?').bind(nuevo, normApodo(nuevo), j.id).run();
  } else if (accion === 'borrar') {
    await borrarJugador(db, j.id);
  } else fallo(404, 'ruta');
  return { ok: true };
}

/* ── Límite de envíos (sin guardar la IP) ───────────────── */
// (la sal es secreta —el ADMIN_TOKEN—: con una sal que se pudiera leer en el código, el resumen de una IPv4 se podría
// deshacer probando todas)
async function limitar(db, req, env) {
  const ip = req.headers.get('CF-Connecting-IP') || 'local';
  const clave = (await sha256(`${ip}|${madrid().hoy}|${env.ADMIN_TOKEN || SAL_LIMITE}`)).slice(0, 32);
  const minuto = Math.floor(Date.now() / 60000);
  const r = await db.batch([
    db.prepare('DELETE FROM limites WHERE minuto < ?').bind(minuto - 10),
    db.prepare(`INSERT INTO limites (ip, minuto, n) VALUES (?, ?, 1)
                ON CONFLICT (ip, minuto) DO UPDATE SET n = n + 1 RETURNING n`).bind(clave, minuto),
  ]);
  if (r[1].results[0].n > LIMITE_POST) fallo(429, 'demasiadas');
}

async function leerCuerpo(req) {
  const texto = await req.text();
  if (texto.length > 8192) fallo(413, 'grande');
  let c;
  try { c = JSON.parse(texto || '{}'); } catch (e) { fallo(400, 'json'); }
  if (!c || typeof c !== 'object' || Array.isArray(c)) fallo(400, 'json');
  return c;
}

/* ── Rutas ──────────────────────────────────────────────── */
export default {
  async fetch(req, env) {
    const origen = req.headers.get('Origin');
    let cors = {};
    if (origen) {
      if (!origenPermitido(origen, env)) return respuesta({ error: 'origen' }, 403, {});
      cors = {
        'Access-Control-Allow-Origin': origen, Vary: 'Origin',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Max-Age': '86400',
      };
    }
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const url = new URL(req.url);
    const ruta = url.pathname.replace(/\/+$/, '') || '/';
    const db = env.DB;
    try {
      if (req.method === 'GET') {
        let m;
        if (ruta === '/salud') return respuesta({ ok: true, version: VERSION }, 200, cors);
        if ((m = ruta.match(/^\/jugador\/([^/]+)$/))) return respuesta(await verJugador(db, m[1]), 200, cors);
        if (ruta === '/clasificacion') return respuesta(await clasificacion(db, url.searchParams), 200, cors);
        if ((m = ruta.match(/^\/liga\/partida\/([^/]+)$/))) {
          const id = url.searchParams.get('id') || '';
          if (!PARTIDA_RE.test(m[1]) || !HEX32.test(id)) fallo(404, 'partida');
          return respuesta(await estadoLiga(db, m[1], id), 200, cors);
        }
        if (['/jugador', '/jugador/borrar', '/liga/partida'].includes(ruta) || ruta.startsWith('/admin/')) fallo(405, 'metodo');
        fallo(404, 'ruta');
      }
      if (req.method === 'POST') {
        const conocidas = ['/jugador', '/jugador/borrar', '/liga/partida'];
        const esAdmin = /^\/admin\/(ocultar|mostrar|renombrar|borrar)$/.test(ruta);
        if (!conocidas.includes(ruta) && !esAdmin) fallo(404, 'ruta');
        await limitar(db, req, env);
        const c = await leerCuerpo(req);
        if (ruta === '/jugador') return respuesta(await crearOCambiar(db, c), 200, cors);
        if (ruta === '/jugador/borrar') { const j = await autenticar(db, c, true); await borrarJugador(db, j.id); return respuesta({ ok: true }, 200, cors); }
        if (ruta === '/liga/partida') return respuesta(await enviarLiga(db, c), 200, cors);
        return respuesta(await admin(db, env, req, ruta.slice(7), c), 200, cors);
      }
      fallo(405, 'metodo');
    } catch (e) {
      if (e instanceof Fallo) return respuesta({ error: e.codigo }, e.status, cors);
      console.error('liga:', e && e.stack || e);
      return respuesta({ error: 'servidor' }, 500, cors);
    }
  },
};
