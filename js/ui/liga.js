// The online league: a nickname, a table and points that go up or down with every online fight. The same scheme as
// Woodpetanker's (Webs/woodpeckers/js/petanca3d/liga.js) on a server of its own (tools/liga/: a Cloudflare Worker
// with a D1 database; nothing to do with the server that introduces the two phones).
//   - Being in it is a choice: CLASIFICACIÓN → MI PERFIL → a nickname (2 to 16 characters, one of a kind). The phone
//     makes up an id and a key (localStorage, pdb_liga); the server keeps only a SHA-256 of the key. With no nickname
//     saved, nothing is ever sent.
//   - Every finished fight of VERSUS ONLINE or 2 JUGADORES between two players with a nickname counts. BOTH phones
//     send the result (rounds won by each) and it counts only if they tell the same; if the other's does not come
//     in 40 s, it does not count. Elo: everyone starts at 1000; K = 40 for the first 10 fights and 24 after; a
//     wider score moves more points. Divisions: Novato (< 900), Barrio, Callejero (1050), Campeón (1200), Leyenda (1350).
//   - With the server down or out of reach the game goes on the same: only these screens say so.
// The screens are drawn in the online menus' card (js/ui/online.js gives show/bind); ?liga=<url> uses another server.
const Q = new URLSearchParams(location.search);
export const LIGA_URL = (Q.get('liga') || 'https://punos-liga.servidor-multijugador.workers.dev').replace(/\/+$/, '');

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

/* ---------- divisions (the same sums as the server's) ---------- */
export const DIVS = [
  { k: 'novato', name: 'NOVATO', min: -Infinity, n: 1, col: '#9c8a78' },
  { k: 'barrio', name: 'BARRIO', min: 900, n: 2, col: '#d08a4c' },
  { k: 'callejero', name: 'CALLEJERO', min: 1050, n: 3, col: '#c9d2db' },
  { k: 'campeon', name: 'CAMPEÓN', min: 1200, n: 4, col: '#ffc53d' },
  { k: 'leyenda', name: 'LEYENDA', min: 1350, n: 5, col: '#ff4b3a' },
];
const divByKey = (k) => DIVS.find((d) => d.k === k) || DIVS[0];
export const divOf = (elo) => { let d = DIVS[0]; for (const x of DIVS) if (elo >= x.min) d = x; return d; };
export const divName = (k) => divByKey(k).name;
// a division's badge: a shield with as many stripes as its level (the legend's, a crown over three)
export function divBadge(k, size = 22) {
  const d = divByKey(k), n = d.k === 'leyenda' ? 3 : d.n, top = d.k === 'leyenda' ? 11.2 : 12.6 - n * 1.25;
  const bars = Array.from({ length: n }, (_, i) => `<rect x="8" y="${(top + i * 2.6).toFixed(1)}" width="8" height="1.5" rx=".5" fill="#140c08"/>`).join('');
  const crown = d.k === 'leyenda' ? '<path d="M7.6 9.4l1.6-3.2 2.8 2.3 2.8-2.3 1.6 3.2z" fill="#140c08"/>' : '';
  return `<svg class="lg-badge" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="M12 2l8 3v6.2c0 5-3.4 8.6-8 10.8C7.4 19.8 4 16.2 4 11.2V5z" fill="${d.col}"/>${crown}${bars}</svg>`;
}

/* ---------- this phone ---------- */
const ls = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
const lsDel = (k) => { try { localStorage.removeItem(k); } catch (e) { /* private mode */ } };
const lsJSON = (k, d) => { try { const v = JSON.parse(ls(k) || 'null'); return v === null ? d : v; } catch (e) { return d; } };
const hex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
const HEX32 = /^[0-9a-f]{32}$/;
const K_ID = 'pdb_liga', K_ME = 'pdb_liga_yo', K_NAME = 'pdb_name';
export function ident() {
  let o = lsJSON(K_ID, null);
  if (!o || !HEX32.test(o.id) || !HEX32.test(o.clave)) { o = { id: hex(16), clave: hex(16) }; lsSet(K_ID, JSON.stringify(o)); }
  return o;
}
const cleanName = (s) => String(s || '').replace(/[<>&"`|\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
export const me = () => lsJSON(K_ME, null); // { id, apodo, elo, division, partidas, ganadas } as the server gave it
export const registrado = () => { const m = me(); return !!(m && m.apodo && m.id === (lsJSON(K_ID, {}) || {}).id); };
export const apodo = () => (registrado() ? me().apodo : '');
// what this phone tells the other one about itself when they meet (null with no nickname)
export function tarjeta() {
  if (!registrado()) return null;
  const m = me();
  return { id: m.id, apodo: m.apodo, elo: m.elo | 0, division: m.division, partidas: m.partidas | 0 };
}
// ... and what came from the other phone, checked (it is another phone's word: plain, short)
export function leerTarjeta(t) {
  if (!t || typeof t !== 'object' || !HEX32.test(t.id) || typeof t.apodo !== 'string') return null;
  const elo = Math.max(0, Math.min(9999, t.elo | 0));
  return { id: t.id, apodo: cleanName(t.apodo), elo, division: divOf(elo).k, partidas: Math.max(0, t.partidas | 0) };
}
// a player's league line for the rooms: badge, points (or «sin apodo»)
export const etiqueta = (t) => (t ? `${divBadge(t.division, 16)}${t.partidas ? t.elo : 'NUEVO'}` : '');

/* ---------- the server ---------- */
const ERR = {
  red: 'Sin conexión con el servidor de la clasificación.', apodo_invalido: 'De 2 a 16 letras o números.', apodo_cogido: 'Ese apodo ya lo tiene otro jugador.',
  apodo_ofensivo: 'Ese apodo no vale. Prueba con otro.', demasiadas: 'Demasiados intentos. Espera un minuto.', oculto: 'Este perfil está retirado de la clasificación.',
  clave: 'Este apodo es de otro móvil.', otro: 'No se ha podido. Prueba otra vez.',
};
async function api(path, body, { timeout = 9000 } = {}) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout);
  let r;
  try {
    r = await fetch(LIGA_URL + path, body === undefined ? { signal: ctl.signal } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
  } catch (e) { throw Object.assign(new Error('red'), { code: 'red' }); } finally { clearTimeout(t); }
  let j = null; try { j = await r.json(); } catch (e) { /* no body */ }
  if (!r.ok) {
    if (j && j.error === 'jugador' && body && body.id === ident().id) lsDel(K_ME); // (deleted on the server)
    throw Object.assign(new Error((j && j.error) || 'otro'), { code: (j && j.error) || (r.status >= 500 ? 'red' : 'otro'), status: r.status });
  }
  return j || {};
}
const auth = () => { const { id, clave } = ident(); return { id, clave }; };
const errText = (e) => ERR[e && e.code] || ERR.otro;
// in (or a new nickname). { ok, jugador } or { error }
export async function registrar(nombre) {
  nombre = cleanName(nombre);
  if (nombre.length < 2) return { error: ERR.apodo_invalido };
  try {
    const r = await api('/jugador', { ...auth(), apodo: nombre });
    lsSet(K_ME, JSON.stringify(r.jugador)); lsSet(K_NAME, r.jugador.apodo.slice(0, 14));
    return { ok: true, jugador: r.jugador };
  } catch (e) { return { error: errText(e), code: e.code }; }
}
// this phone's line brought up to date (points won on another phone with the same profile, a change by the administrator)
export async function refrescar() {
  if (!registrado()) return null;
  try {
    const j = (await api('/jugador/' + ident().id)).jugador;
    lsSet(K_ME, JSON.stringify({ id: j.id, apodo: j.apodo, elo: j.elo, division: j.division, partidas: j.partidas, ganadas: j.ganadas }));
    return j;
  } catch (e) { return null; }
}

/* ---------- a fight's result ---------- */
export const nuevaPartida = () => hex(10);
export const PARTIDA_RE = /^[0-9a-f]{20}$/;
// Sends the result and waits for the rival's (every 2 s, up to 40 s). onState(state, data) tells what goes on:
// 'enviando', 'esperando', 'confirmada' (data = the result), 'discrepancia', 'tiempo', 'red'
export async function ligaReportar({ partida, rival, yo, el, objetivo }, onState) {
  onState('enviando');
  const body = { ...auth(), partida, rival, yo: yo | 0, el: el | 0, objetivo: objetivo | 0 };
  let res;
  for (let k = 0; k < 3; k++) {
    try { res = await api('/liga/partida', body); break; } catch (e) { if (e.code !== 'red' || k === 2) { onState(e.code === 'red' ? 'red' : 'discrepancia'); return; } await sleep(1500); }
  }
  const t0 = Date.now();
  while (res.estado === 'pendiente' && Date.now() - t0 < 40000) {
    onState('esperando');
    await sleep(2000);
    try { res = await api('/liga/partida/' + partida + '?id=' + ident().id); } catch (e) { /* tried again */ }
  }
  if (res.estado === 'confirmada') {
    const m = me() || {}, r = res.resultado;
    lsSet(K_ME, JSON.stringify({ ...m, elo: r.elo, division: r.division, partidas: (m.partidas | 0) + 1, ganadas: (m.ganadas | 0) + (r.delta > 0 ? 1 : 0) }));
    onState('confirmada', r);
  } else onState(res.estado === 'discrepancia' ? 'discrepancia' : 'tiempo');
}
// The league's box on the results of an online fight: what goes on and, once both phones agree, the points going up
// or down. `anim` false paints the end at once (the results shown again after a replay)
export function pintarLiga(box, estado, r, rivalName, anim = true) {
  if (!box) return;
  const msg = {
    enviando: '<i class="ol-spin"></i>Enviando el resultado…', esperando: `<i class="ol-spin"></i>Esperando el resultado de ${esc(rivalName)}…`,
    sinapodo: 'Ponte un apodo en <b>VERSUS · CLASIFICACIÓN</b> y tus combates online puntuarán.',
    rivalsin: `${esc(rivalName)} no tiene apodo: este combate no puntúa.`, abandono: 'Combate sin terminar: no puntúa.',
    red: 'Sin conexión con la clasificación: este combate no puntúa.', tiempo: `No ha llegado el resultado de ${esc(rivalName)}: no puntúa.`,
    discrepancia: 'Los dos móviles no cuentan lo mismo: no puntúa.',
  }[estado];
  if (estado !== 'confirmada') {
    box.className = 'lg-result' + (estado === 'enviando' || estado === 'esperando' ? ' is-wait' : ' is-off');
    box.innerHTML = msg ? `<span class="lg-result-h">LIGA ONLINE</span><span class="lg-result-msg">${msg}</span>` : '';
    return;
  }
  const up = r.delta >= 0, dA = divByKey(r.divisionAntes), dB = divByKey(r.division);
  const changed = dA.k !== dB.k, promo = DIVS.indexOf(dB) > DIVS.indexOf(dA);
  const pos = r.pos ? `${r.posAntes && r.posAntes !== r.pos ? `Puesto ${r.posAntes} → <b>${r.pos}</b>` : `Puesto <b>${r.pos}</b>`} de ${r.total}` : '';
  box.className = 'lg-result is-done ' + (up ? 'up' : 'down');
  box.style.setProperty('--div', dB.col);
  box.innerHTML = `<span class="lg-result-h">LIGA ONLINE</span>
    <span class="lg-result-main">${divBadge(dB.k, 40)}<strong data-k="elo">${anim ? r.eloAntes : r.elo}</strong><b class="lg-delta">${up ? '+' : '−'}${Math.abs(r.delta)}</b></span>
    <span class="lg-result-line">${changed ? `<em class="${promo ? 'up' : 'down'}">${promo ? '¡ASCIENDES A' : 'BAJAS A'} ${dB.name}${promo ? '!' : ''}</em> · ` : `${dB.name} · `}${pos}
      · ${esc(r.rival.apodo || rivalName)} ${r.rival.delta >= 0 ? '+' : '−'}${Math.abs(r.rival.delta)} → ${r.rival.elo}</span>`;
  if (!anim) return;
  const el = $('[data-k=elo]', box), a = r.eloAntes, b = r.elo, t0 = performance.now(), dur = 1300;
  const step = (now) => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(a + (b - a) * e); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* ---------- the screens: the table, a player's card, this phone's profile ---------- */
export class LigaUI {
  // o: the online menus (show(html) → the card's element, bind(el, actions), toast)
  constructor(o) { this.o = o; this.tab = 'liga'; this.req = 0; this.back = null; }

  head(title, sub = '') { return `<div class="ol-head"><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>`; }
  meChip() {
    const m = me();
    if (!registrado()) return '<button class="ol-btn sm primary lg-me" data-a="perfil">PONTE UN APODO</button>';
    return `<button class="ol-btn sm lg-me" data-a="perfil">${divBadge(m.division, 20)}<b>${esc(m.apodo)}</b>${m.partidas ? `<em>${m.elo}</em>` : ''}<small>MI PERFIL</small></button>`;
  }

  // the table. back(): where VOLVER goes
  open(back) {
    if (back) this.back = back;
    const el = this.o.show(`<div class="ol-card lg-card">
      ${this.head('CLASIFICACIÓN', 'La liga de los combates online: ganas y subes, pierdes y bajas. Puntúa todo combate terminado entre dos jugadores con apodo.')}
      <div class="lg-bar"><div class="ol-seg lg-tabs"><div><button data-a="tab" data-v="liga">GENERAL</button><button data-a="tab" data-v="ligames">ESTE MES</button></div></div>${this.meChip()}</div>
      <div class="lg-list" data-k="list" aria-live="polite"></div>
      <div class="ol-row"><button class="ol-btn ghost" data-a="back">◀ VOLVER</button></div></div>`);
    this.o.bind(el, {
      tab: (b) => { this.tab = b.dataset.v; this.paint(el); },
      row: (b) => this.jugador(b.dataset.id),
      perfil: () => this.perfil(),
      back: () => this.back && this.back(),
    });
    this.paint(el);
    refrescar().then((j) => { if (j && el.isConnected) { const c = $('.lg-me', el); if (c) c.outerHTML = this.meChip(); } });
  }
  async paint(el) {
    const list = $('[data-k=list]', el), mes = this.tab === 'ligames';
    el.querySelectorAll('[data-a=tab]').forEach((b) => b.classList.toggle('on', b.dataset.v === this.tab));
    const n = ++this.req;
    list.innerHTML = '<p class="ol-muted"><i class="ol-spin"></i>Cargando…</p>';
    let r;
    try { r = await api(`/clasificacion?tabla=${this.tab}${registrado() ? '&id=' + ident().id : ''}`); }
    catch (e) { if (n === this.req && el.isConnected) list.innerHTML = `<p class="ol-muted">${e.code === 'red' ? 'Sin conexión con el servidor de la clasificación. Los combates se pueden jugar igual.' : ERR.otro}</p>`; return; }
    if (n !== this.req || !el.isConnected) return;
    const mine = registrado() ? ident().id : '';
    const val = (f) => (mes ? `${f.valor > 0 ? '+' : f.valor < 0 ? '−' : ''}${Math.abs(f.valor)}` : f.valor);
    const row = (f) => { const x = f.extra || {}; return `<button class="lg-row${f.id === mine ? ' is-me' : ''}${f.pos <= 3 ? ' top' + f.pos : ''}" data-a="row" data-id="${esc(f.id)}">
      <span class="lg-pos">${f.pos}</span>${x.division ? divBadge(x.division, 22) : ''}<b>${esc(f.apodo)}${f.id === mine ? '<i>TÚ</i>' : ''}</b>
      <small>${x.partidas != null ? `${x.ganadas}V ${x.partidas - x.ganadas}D` : ''}${mes && x.elo != null ? ` · ${x.elo}` : ''}</small><em>${val(f)}</em></button>`; };
    if (!r.filas || !r.filas.length) { list.innerHTML = `<p class="ol-muted">${mes ? 'Nadie ha puntuado este mes todavía.' : 'Aún no hay nadie. El primer combate online entre dos jugadores con apodo abre la clasificación.'}</p>`; return; }
    let html = r.filas.map(row).join('');
    if (r.yo && mine && !r.filas.some((f) => f.id === mine)) { const m = me(); html += '<p class="lg-gap">…</p>' + row({ pos: r.yo.pos, id: mine, apodo: m.apodo, valor: r.yo.valor, extra: { division: m.division } }); }
    list.innerHTML = html;
    const meRow = $('.is-me', list); if (meRow && meRow.offsetTop > list.clientHeight) meRow.scrollIntoView({ block: 'center' });
  }

  card(j) {
    const d = divByKey(j.division), next = DIVS[DIVS.indexOf(d) + 1], lo = Math.max(800, d.min);
    const prog = next ? Math.max(0, Math.min(1, (j.elo - lo) / (next.min - lo))) : 1;
    const name = (r) => (r && r.apodo ? esc(r.apodo) : 'Jugador retirado');
    const games = (j.ultimas || []).map((u) => `<li class="${u.gano ? 'w' : 'l'}"><b>${u.yo}–${u.el}</b><span>${name(u.rival)}</span><em>${u.delta > 0 ? '+' : '−'}${Math.abs(u.delta)}</em></li>`).join('');
    const rivals = (j.rivales || []).map((r) => `<li><span>${name(r)}</span><b>${r.ganadas}V ${r.perdidas}D</b></li>`).join('');
    const dots = (j.ultimas || []).slice(0, 10).reverse().map((u) => `<i class="${u.gano ? 'w' : 'l'}"></i>`).join('');
    return `<div class="lg-player" style="--div:${d.col}">
      <div class="lg-top">${divBadge(d.k, 58)}<div><h3>${esc(j.apodo)}</h3><p>${d.name}${j.posicion ? ` · PUESTO ${j.posicion} DE ${j.total}` : ''}</p></div><strong>${j.elo}<small>PUNTOS</small></strong></div>
      <div class="lg-prog"><i style="width:${(prog * 100).toFixed(1)}%"></i></div>
      <p class="lg-prog-t">${next ? `A ${Math.max(0, next.min - j.elo)} puntos de ${next.name}` : 'La división más alta'}</p>
      <div class="lg-stats"><div><b>${j.ganadas}/${j.partidas}</b><span>VICTORIAS</span></div><div><b>${j.racha > 0 ? '+' + j.racha : j.racha < 0 ? '−' + -j.racha : 0}</b><span>RACHA</span></div>
        <div><b>${j.mejorElo || j.elo}</b><span>MEJOR MARCA</span></div><div><b>${j.mes && j.mes.puntos ? (j.mes.puntos > 0 ? '+' : '−') + Math.abs(j.mes.puntos) : 0}</b><span>ESTE MES</span></div></div>
      ${dots ? `<div class="lg-form" aria-hidden="true">${dots}</div>` : ''}
      <div class="lg-two">${games ? `<div><h4>ÚLTIMOS COMBATES</h4><ul class="lg-games">${games}</ul></div>` : '<p class="ol-muted">Todavía sin combates de liga.</p>'}
        ${rivals ? `<div><h4>RIVALES</h4><ul class="lg-rivals">${rivals}</ul></div>` : ''}</div></div>`;
  }
  // a player's card (from a row of the table)
  async jugador(id) {
    const el = this.o.show(`<div class="ol-card lg-card">${this.head('JUGADOR')}<div data-k="body"><p class="ol-muted"><i class="ol-spin"></i>Cargando…</p></div>
      <div class="ol-row"><button class="ol-btn ghost" data-a="back">◀ VOLVER</button></div></div>`);
    this.o.bind(el, { back: () => this.open() });
    let j;
    try { j = (await api('/jugador/' + encodeURIComponent(id))).jugador; } catch (e) { if (el.isConnected) $('[data-k=body]', el).innerHTML = `<p class="ol-muted">${errText(e)}</p>`; return; }
    if (el.isConnected) $('[data-k=body]', el).innerHTML = this.card(j);
  }

  // this phone's profile: the nickname, its card, taking the profile to another phone and deleting it
  perfil(back) {
    const exit = back || (() => this.open());
    const el = this.o.show(`<div class="ol-card lg-card lg-profile">
      ${this.head('MI PERFIL', registrado() ? '' : 'Con un apodo entras en la clasificación: desde entonces, tus combates online contra otros jugadores con apodo suman o restan puntos. Se guarda el apodo y tus resultados; nada más.')}
      <form class="lg-nick" data-k="nick"><label class="ol-name"><span>TU APODO</span><input name="n" maxlength="16" autocomplete="nickname" spellcheck="false" value="${esc(apodo() || cleanName(ls(K_NAME)))}"></label>
        <button class="ol-btn primary" type="submit">GUARDAR</button></form>
      <p class="lg-msg" data-k="msg" aria-live="polite"></p>
      <div data-k="card"></div>
      <details class="lg-more"><summary>LLEVAR MI PERFIL A OTRO MÓVIL</summary><p>Este código es tu perfil. Escríbelo en el otro móvil (aquí mismo) y seguirás con tu apodo y tus puntos. No se lo des a nadie.</p>
        <div class="lg-code"><code data-k="code"></code><button class="ol-btn sm" type="button" data-a="copy">COPIAR</button></div>
        <form class="lg-import" data-k="import"><input name="c" placeholder="Código de otro móvil" autocomplete="off" spellcheck="false"><button class="ol-btn sm" type="submit">USAR</button></form></details>
      <details class="lg-more"><summary>BORRAR MI PERFIL</summary><p>Se borran tu apodo, tus puntos y tus combates de la clasificación. No se puede deshacer.</p>
        <button class="ol-btn sm ghost" type="button" data-a="del">BORRAR MI PERFIL</button></details>
      <div class="ol-row"><button class="ol-btn ghost" data-a="back">◀ VOLVER</button></div></div>`);
    const msg = $('[data-k=msg]', el), card = $('[data-k=card]', el);
    const code = () => { const { id, clave } = ident(); $('[data-k=code]', el).textContent = (id + clave).match(/.{8}/g).join('-'); };
    code();
    const loadCard = async () => {
      if (!registrado()) { card.innerHTML = ''; return; }
      const j = await refrescar();
      if (j && el.isConnected) card.innerHTML = this.card(j);
    };
    loadCard();
    // (typing in a field must not reach the game's keys)
    el.querySelectorAll('input').forEach((i) => i.addEventListener('keydown', (e) => e.stopPropagation()));
    $('[data-k=nick]', el).addEventListener('submit', async (e) => {
      e.preventDefault();
      msg.textContent = 'Guardando…';
      const r = await registrar(e.target.n.value);
      if (!el.isConnected) return;
      if (r.ok) { msg.textContent = '¡Guardado! Ya estás en la liga.'; e.target.n.value = r.jugador.apodo; this.o.named?.(r.jugador.apodo); const p = $('.ol-head p', el); if (p) p.remove(); loadCard(); } else msg.textContent = r.error;
    });
    $('[data-k=import]', el).addEventListener('submit', async (e) => {
      e.preventDefault();
      const c = e.target.c.value.toLowerCase().replace(/[^0-9a-f]/g, '');
      if (c.length !== 64) { msg.textContent = 'Ese código no es válido.'; return; }
      const nid = c.slice(0, 32), ncl = c.slice(32);
      try {
        const j = (await api('/jugador/' + nid)).jugador;
        // (the key is checked for real by saving the same nickname again)
        const r = await api('/jugador', { id: nid, clave: ncl, apodo: j.apodo });
        lsSet(K_ID, JSON.stringify({ id: nid, clave: ncl })); lsSet(K_ME, JSON.stringify(r.jugador)); lsSet(K_NAME, r.jugador.apodo.slice(0, 14));
        this.o.named?.(r.jugador.apodo);
        this.perfil(back);
        this.o.toast?.('Perfil cargado');
      } catch (err) { if (el.isConnected) msg.textContent = err.code === 'red' ? ERR.red : 'Ese código no es válido.'; }
    });
    this.o.bind(el, {
      back: exit,
      copy: async () => { try { await navigator.clipboard.writeText($('[data-k=code]', el).textContent); msg.textContent = 'Código copiado.'; } catch (e) { msg.textContent = 'Selecciónalo y cópialo a mano.'; } },
      del: async (b) => {
        if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = '¿SEGURO? PULSA OTRA VEZ'; return; }
        if (registrado()) { try { await api('/jugador/borrar', auth()); } catch (e) { if (e.code === 'red') { msg.textContent = ERR.red; return; } } }
        lsDel(K_ID); lsDel(K_ME);
        if (!el.isConnected) return;
        this.perfil(back);
        this.o.toast?.('Perfil borrado');
      },
    });
  }
}
