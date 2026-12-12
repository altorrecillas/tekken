// The knockout's fall measured frame by frame, no browser: a real fight, the attacker's move landed on a loser with
// 1 HP, the knocked-out body (js/fight/ragdoll.js) stepped as the game steps it (not during the hitstop), and per
// frame, from the KO:
//   pel/head/chest: heights (cm); slide: how far the hips have gone from where the blow landed (cm)
//   tilt: the trunk (hips -> neck) off the vertical (deg)
//   knee/elbow: how bent (deg, 0 straight); foot: the toes against the leg's own forward (the shin turned to the knee's
//     front; deg: > 90 = the foot pointing backwards)
//   spine: the chest against the hips (deg: forward/back flexion, side bend, twist); neck: the head against the chest
//   floor: the deepest skinned vertex under the floor (cm) and its bone, on every 12th frame
//   env: JUGGLE=<move> the knockout landed in the air (after an uppercut; JY=height to land it at, 0.8 m); SPEED=1
//     particles going faster than 4 m/s; BLAME=knR,toR which constraints move those particles most (after frame 30);
//     BLAMEFROM=<frame> from that frame instead; HANDS=1 wrists, knuckles, finger curl and the head's support; FEET=1
//     the ankles', toes' and knees' particles; LEG=L|R that leg's frame (thigh against the hips, the knee's forward,
//     the shin and the foot against the leg's plane); DIST=<m> how far apart they start (1); DRIFT=1 the drawn
//     skeleton against the particles; LOREST=1 where on the rest mesh the vertex deepest in the floor is
// usage (from tools/): GAME_ROOT=<abs> node --import ./register.mjs koprobe.mjs [att] [loser] [move] [to] [step]
import fs from 'fs';
const GAME = process.env.GAME_ROOT || decodeURIComponent(new URL('..', import.meta.url).pathname).replace(/\/$/, '');
const ctx2d = () => ({ createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, bezierCurveTo() {}, stroke() {}, save() {}, restore() {}, fill() {}, arc() {}, fillText() {}, translate() {}, rotate() {}, scale() {}, clearRect() {}, drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(4) }), putImageData() {}, measureText: () => ({ width: 0 }), closePath() {}, quadraticCurveTo() {}, ellipse() {}, rect() {}, clip() {}, setTransform() {}, createPattern: () => null, strokeRect() {} });
globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.document = { createElement: () => ({ getContext: ctx2d }), querySelector: () => null };
globalThis.ImageData = class { constructor(d, w, h) { this.data = d; this.width = w; this.height = h; } };
const THREE = await import('three');
const { buildCharacter } = await import(GAME + '/js/charloader.js');
const { Match } = await import(GAME + '/js/fight/match.js');
const { Ragdolls } = await import(GAME + '/js/fight/ragdoll.js');
const [aid = 'camilo', lid = 'rafa', mvArg = 'haymaker', to = '150', stepArg = '3'] = process.argv.slice(2);
const load = (id) => { const meta = JSON.parse(fs.readFileSync(`${GAME}/assets/chars/${id}/mesh.json`)); const b = fs.readFileSync(`${GAME}/assets/chars/${id}/mesh.bin`); return { id, base: '', meta, bin: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const mat = () => new THREE.MeshBasicMaterial();
const scene = new THREE.Scene();
const rag = new Ragdolls(scene);
let koAt = -1, koP = null;
const game = {
  fx: { hitSpark() {}, blockSpark() {}, dust() {}, koFlash() {}, sweat() {}, trail() {}, electric() {} },
  hud: { roundStart() {}, announce() {}, popup() {}, combo() {}, update() {}, hideAll() {}, hideBars() {}, introNames() {}, winner() {} },
  camCtl: { right: () => new THREE.Vector3(1, 0, 0), forwardFlat: () => new THREE.Vector3(0, 0, -1), setMode() {}, shake() {}, punch() {} },
  audio: null, stage: { arenaRadius: 9 }, onMatchEnd() {}, ragdolls: rag,
  onKO(att, def, p) { rag.spawn(def, att, p); koP = p ? p.clone() : def.pos.clone(); },
};
const m = new Match(game, [buildCharacter(load(aid), mat), buildCharacter(load(lid), mat)], [aid, lid], { rounds: 3 });
m.startRound();
const [A, L] = m.fighters;
scene.add(A.ch.group); scene.add(L.ch.group);
// straight into the fight, 1 m apart, nobody pressing anything; the loser one blow from the end
m.phase = 'fight'; m.pt = 0;
for (const f of m.fighters) f.ctrl = { poll() { return { pressed: 0, held: 0, fwd: 0, up: 0, side: 0 }; }, attach() {} };
const pull = 0.5 - (+(process.env.DIST || 1.0)) / 2;
A.pos.x = -0.5 + pull; L.pos.x = 0.5 - pull;
for (let i = 0; i < 30; i++) { m.step(); }
// (JUGGLE=<move>: launched first with an uppercut, the knockout landed in the air with that move)
let mv = A.moves[mvArg] ? mvArg : Object.keys(A.moves).find((k) => A.moves[k].hit?.dmg >= 16);
if (process.env.JUGGLE) {
  L.hp = 500; A.startMove('uppercut');
  for (let i = 0; i < 120 && !(A.state !== 'move' && L.pos.y < (+process.env.JY || 0.8) && L.vel.y < 0); i++) { m.step(); L.syncRender(1); A.syncRender(1); }
  console.log('launched: y', L.pos.y.toFixed(2), 'vy', L.vel.y.toFixed(2), L.state);
  mv = process.env.JUGGLE;
  // (the follow-up landed by hand: the match's own hit, at the chest, as if the move had connected)
  L.hp = 1;
  m.applyHit(A, L, A.moves[mv], L.boneWorld('spine02'), 1);
} else {
  L.hp = 1;
  A.startMove(mv);
}
console.log(`${aid} ${mv} -> ${lid}: the knockout's fall (cm, deg)`);
const body = Object.values(L.ch.meshes).filter((x) => x.isSkinnedMesh);
const V = new THREE.Vector3();
let loBone = '', loRest = null, loMesh = '';
const lowest = () => {
  let lo = Infinity;
  L.ch.group.updateMatrixWorld(true);
  for (const mesh of body) { const pos = mesh.geometry.attributes.position, si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight;
    for (let i = 0; i < pos.count; i += 5) { V.fromBufferAttribute(pos, i); mesh.applyBoneTransform(i, V); V.applyMatrix4(mesh.matrixWorld);
      if (V.y < lo) { lo = V.y; loRest = new THREE.Vector3().fromBufferAttribute(pos, i); loMesh = mesh.name; let bi = 0, bwt = -1; for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > bwt) { bwt = sw.getComponent(i, k); bi = si.getComponent(i, k); } loBone = mesh.skeleton.bones[bi].name; } } }
  return lo;
};
const bw = (n) => L.ch.bones[n].getWorldPosition(new THREE.Vector3());
const deg = (a) => (a * 57.2958).toFixed(0).padStart(4);
const ang = (a, b) => a.angleTo(b);
// a frame from three points: x across, y along
const frame = (x, y) => { const X = x.clone().normalize(), Y = y.clone().addScaledVector(X, -y.dot(X)).normalize(), Z = new THREE.Vector3().crossVectors(X, Y); return new THREE.Matrix4().makeBasis(X, Y, Z); };
const rel = (Mp, Mc) => { const q = new THREE.Quaternion().setFromRotationMatrix(Mc).premultiply(new THREE.Quaternion().setFromRotationMatrix(Mp).invert()); return new THREE.Euler().setFromQuaternion(q, 'XZY'); };
const N = +to, STEP = +stepArg;
let t = -1, guard = 0;
while (t < N && guard++ < 2000) {
  m.step();
  if (!m.hitstop) rag.step(1 / 60);
  if (L.ragdoll && L.ragdoll.isRagdoll) { if (koAt < 0) { koAt = m.frame; const D = L.ragdoll.depth; if (D) console.log('depths (cm, front/back/side):', Object.entries(D).filter(([k]) => k !== 'headPts').map(([k, d]) => `${k} ${(d.front * 100).toFixed(0)}/${(d.back * 100).toFixed(0)}/${(d.side * 100).toFixed(0)}`).join('  ')); } rag.sync(); t = m.frame - koAt; } else { L.syncRender(1); A.syncRender(1); continue; }
  if (process.env.BLAME && L.ragdoll && !L.ragdoll._blamed) {
    const rd = L.ragdoll; rd._blamed = true; const W = process.env.BLAME.split(',');
    const snap = () => W.map((k) => rd.p[k].clone());
    const moved = (b4) => Math.max(...W.map((k, i) => rd.p[k].distanceTo(b4[i])));
    const tally = new Map(); const add = (n, d) => { if (d > 0.01) tally.set(n, (tally.get(n) || 0) + d); };
    for (const fn of ['hinges', 'twists', 'floorRadii']) { const o = rd[fn].bind(rd); rd[fn] = (...a) => { const b4 = snap(); const r = o(...a); add(fn + (a[0] || ''), moved(b4)); return r; }; }
    const os = rd.solve.bind(rd); rd.solve = (a, b, lo, hi) => { const b4 = snap(); os(a, b, lo, hi); add(a + '-' + b, moved(b4)); };
    const ostep = rd.step.bind(rd); rd.step = (dt) => { tally.clear(); ostep(dt); const tt = m.frame - koAt; if (tally.size && tt > (+process.env.BLAMEFROM || 30)) console.log('  blame', tt, [...tally].sort((x, y) => y[1] - x[1]).slice(0, 5).map(([n, d]) => n + ' ' + (d * 100).toFixed(1)).join(', ')); };
  }
  if (process.env.SPEED && L.ragdoll && t >= 0) { const rd = L.ragdoll; let best = '', bv = 0; for (const k in rd.p) { const v = rd.p[k].distanceTo(rd.o[k]) * 60; if (v > bv) { bv = v; best = k; } } if (bv > 4) console.log('  fast', t, best, bv.toFixed(1), 'm/s', rd.p[best].toArray().map((x) => x.toFixed(2)).join(',')); }
  if (t % STEP) continue;
  const P = L.ragdoll.p;
  const pel = bw('pelvis.L').add(bw('pelvis.R')).multiplyScalar(0.5), head = bw('head'), neck = bw('neck01'), chest = bw('spine01');
  const hipL = bw('upperleg01.L'), hipR = bw('upperleg01.R'), shL = bw('upperarm01.L'), shR = bw('upperarm01.R');
  const tilt = ang(neck.clone().sub(pel), new THREE.Vector3(0, 1, 0));
  const Mp = frame(hipL.clone().sub(hipR), chest.clone().sub(pel)), Mc = frame(shL.clone().sub(shR), neck.clone().sub(chest)), Mh = frame(bw('head').clone().sub(neck).cross(new THREE.Vector3(0, 0, 1)).lengthSq() > 0 ? shL.clone().sub(shR) : shL.clone().sub(shR), head.clone().sub(neck));
  const qw = (n) => L.ch.bones[n].getWorldQuaternion(new THREE.Quaternion());
  const relq = (a, b) => new THREE.Euler().setFromQuaternion(qw(a).invert().multiply(qw(b)), 'XZY');
  const sp = relq('root', 'spine01'), nk = relq('spine01', 'head');
  const fwdP = new THREE.Vector3().setFromMatrixColumn(Mp, 2);
  let line = `${String(t).padStart(4)}${m.hitstop ? '*' : ' '} pel ${(pel.y * 100).toFixed(0).padStart(4)} head ${(head.y * 100).toFixed(0).padStart(4)} slide ${(Math.hypot(pel.x - koP.x, pel.z - koP.z) * 100).toFixed(0).padStart(4)} tilt${deg(tilt)}`;
  for (const s of ['L', 'R']) {
    const hip = bw('upperleg01.' + s), kn = bw('lowerleg01.' + s), an = bw('foot.' + s), toe = bw('toe1-1.' + s) || an;
    const knee = Math.PI - ang(hip.clone().sub(kn), an.clone().sub(kn));
    const th = kn.clone().sub(hip).normalize(), lat = hipL.clone().sub(hipR), kf = new THREE.Vector3().crossVectors(th, lat).normalize();
    const nn = new THREE.Vector3().crossVectors(th, kf).normalize(), shd = an.clone().sub(kn).normalize();
    const ideal = new THREE.Vector3().crossVectors(nn, shd).normalize();
    const foot = ang(toe.clone().sub(an).projectOnPlane(shd), ideal);
    const sh = bw('upperarm01.' + s), el = bw('lowerarm01.' + s), wr = bw('wrist.' + s);
    const elbow = Math.PI - ang(sh.clone().sub(el), wr.clone().sub(el));
    line += ` ${s}: knee${deg(knee)} foot${deg(foot)} elb${deg(elbow)}`;
  }
  // (the twists from the body's own particles: the chest's forward against the hips', the face against the chest's,
  // each around its own axis)
  const twist = (fa, fb, ax) => { const A = perpTo(fa, ax), B = perpTo(fb, ax); return Math.atan2(new THREE.Vector3().crossVectors(A, B).dot(ax), A.dot(B)); };
  const perpTo = (v, ax) => v.clone().addScaledVector(ax, -v.dot(ax)).normalize();
  const fwdOf = (l, r, lo, hi) => new THREE.Vector3().crossVectors(new THREE.Vector3().subVectors(P[l], P[r]), new THREE.Vector3().subVectors(P[hi], P[lo])).normalize();
  const fPel = fwdOf('hipL', 'hipR', 'pelvis', 'belly'), fChe = fwdOf('shL', 'shR', 'belly', 'neck');
  const fFace = new THREE.Vector3().subVectors(P.face, P.head).normalize();
  const tSp = twist(fPel, fChe, new THREE.Vector3().subVectors(P.neck, P.pelvis).normalize());
  const tNk = twist(fChe, fFace, new THREE.Vector3().subVectors(P.head, P.neck).normalize());
  const bend = (a, b, c, d) => new THREE.Vector3().subVectors(P[b], P[a]).angleTo(new THREE.Vector3().subVectors(P[d], P[c]));
  line += ` yaw${deg(Math.atan2(fPel.x, fPel.z))}`;
  line += ` spine${deg(sp.x)}${deg(sp.z)} tw${deg(tSp)} neck bend${deg(bend('belly', 'neck', 'neck', 'head'))} tw${deg(tNk)}`;
  if (process.env.DRIFT) { const rd = L.ragdoll, want = (k) => { const [bn, off] = [{ chest: 'spine01', neck: 'neck01', head: 'head', belly: 'spine03' }[k], { chest: [0, 0.02, 0.02], neck: [0, 0, 0], head: [0, 0.1, 0.02], belly: [0, 0, 0.02] }[k]]; return new THREE.Vector3(...off).applyQuaternion(L.ch.bones[bn].getWorldQuaternion(new THREE.Quaternion()).multiply(L.ch.bones[bn].getWorldQuaternion(new THREE.Quaternion()).identity())).add(bw(bn)); };
    line += ' drift ' + ['belly', 'chest', 'neck', 'head'].map((k) => { const w = want(k); return k + ' ' + ((w.y - P[k].y) * 100).toFixed(1) + '/' + (w.distanceTo(P[k]) * 100).toFixed(1); }).join(' '); }
  if (process.env.HANDS) { const rd = L.ragdoll; for (const s of ['L', 'R']) line += ` ${s}: wr ${(rd.p['wr' + s].y * 100).toFixed(1)} ha ${(rd.p['ha' + s].y * 100).toFixed(1)} curl ${rd.hand[s].curl === null ? '-' : rd.hand[s].curl.toFixed(2)} tips ${[1, 3, 5].map((f) => (bw(`finger${f}-3.${s}`).y * 100).toFixed(1)).join('/')}`; line += ` head ${(rd.p.head.y * 100).toFixed(1)} rr ${(rd.rr.head * 100).toFixed(1)} face ${(rd.p.face.y * 100).toFixed(1)}`; }
  if (process.env.LEG) { const rd = L.ragdoll, s = process.env.LEG, P = rd.p; const n = new THREE.Vector3(); const kf = rd.legPlane(s, n).clone(); const w = rd.planeW;
    const side = new THREE.Vector3().subVectors(P.hipL, P.hipR).normalize(); if (s === 'R') side.negate(); const up = new THREE.Vector3().subVectors(P.belly, P.pelvis); up.addScaledVector(side, -up.dot(side)).normalize(); const fwd = new THREE.Vector3().crossVectors(new THREE.Vector3().subVectors(P.hipL, P.hipR), up).normalize();
    const t = new THREE.Vector3().subVectors(P['kn' + s], P['hip' + s]).normalize(), sh = new THREE.Vector3().subVectors(P['an' + s], P['kn' + s]).normalize();
    const ft = new THREE.Vector3().subVectors(P['to' + s], P['an' + s]).normalize(), ff = kf.clone().addScaledVector(sh, -kf.dot(sh)).normalize();
    line += ` | foot.ff ${ft.dot(ff).toFixed(2)} foot.n ${ft.dot(n).toFixed(2)} foot.sh ${ft.dot(sh).toFixed(2)}`;
    line += ` | thigh x${t.dot(side).toFixed(2)} dn${(-t.dot(up)).toFixed(2)} f${t.dot(fwd).toFixed(2)} | kf.fwd ${kf.dot(fwd).toFixed(2)} w ${w.toFixed(2)} | shin.kf ${sh.dot(kf).toFixed(2)} shin.n ${sh.dot(n).toFixed(2)} shin.t ${sh.dot(t).toFixed(2)}`; }
  if (process.env.FEET) { const rd = L.ragdoll; for (const k of ['anL', 'toL', 'anR', 'toR', 'knL', 'knR']) line += ` ${k} ${(rd.p[k].y * 100).toFixed(0)}`; }
  if (L.ragdoll.rr) line += ` rr ${['pelvis', 'chest', 'head'].map((k) => (L.ragdoll.rr[k] * 100).toFixed(0) + '/' + (P[k].y * 100).toFixed(0)).join(' ')}`;
  if (t % 12 === 0) { const lo = lowest(); line += ` floor ${(Math.min(0, lo) * 100).toFixed(1)}${lo < -0.01 ? ' ' + loBone + (process.env.LOREST ? ' ' + loMesh + ' rest ' + loRest.toArray().map((x) => (x * 100).toFixed(0)).join(',') : '') : ''}`; }
  console.log(line);
}
