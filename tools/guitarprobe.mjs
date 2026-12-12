// Olsi's PUÑETALITY (the guitar) measured frame by frame, no browser: the real move (js/fight/fatality.js OLSI: its
// frame and draw, the hands put on the neck) run with a stand-in director, and per frame:
//   hands: how far each fist's hollow is from where it holds the neck before the drawing puts it there (the
//     simulation's grips: what the arm has to make up), the turn the wrist is given (deg), and after (should be ~0:
//     more means the arm could not reach)
//   body: her own body's vertices inside the guitar's body (skinned: the drawn pose), the deepest (mm)
//   the hit: at the cut, the corner against the loser's wound point (the drawn guitar is moved to it: adj)
// usage (from tools/): GAME_ROOT=<abs> node --import ./register.mjs guitarprobe.mjs [loser] [from] [to] [step]
import fs from 'fs';
const GAME = process.env.GAME_ROOT || decodeURIComponent(new URL('..', import.meta.url).pathname).replace(/\/$/, '');
const ctx2d = () => ({ createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, bezierCurveTo() {}, stroke() {}, save() {}, restore() {}, translate() {}, rotate() {}, ellipse() {}, fill() {}, scale() {}, arc() {}, transform() {}, closePath() {}, fillText() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} });
globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.document = { createElement: () => ({ getContext: ctx2d }), querySelector: () => null };
globalThis.ImageData = class { constructor(d, w, h) { this.data = d; this.width = w; this.height = h; } };
const THREE = await import('three');
const { buildCharacter } = await import(GAME + '/js/charloader.js');
const { Match } = await import(GAME + '/js/fight/match.js');
const { fatalOf } = await import(GAME + '/js/fight/fatality.js');
const { GP, gtrPoint } = await import(GAME + '/js/fight/guitarpath.js');
const [lid = 'rafa', from = '40', to = '340', stepArg = '4'] = process.argv.slice(2);
const load = (id) => { const meta = JSON.parse(fs.readFileSync(`${GAME}/assets/chars/${id}/mesh.json`)); const b = fs.readFileSync(`${GAME}/assets/chars/${id}/mesh.bin`); return { id, base: '', meta, bin: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const mat = () => new THREE.MeshBasicMaterial();
const scene = new THREE.Scene();
const game = {
  fx: { hitSpark() {}, blockSpark() {}, dust() {}, koFlash() {}, sweat() {}, trail() {} },
  hud: { roundStart() {}, announce() {}, popup() {}, combo() {}, update() {}, hideAll() {}, hideBars() {}, introNames() {}, winner() {} },
  camCtl: { right: () => new THREE.Vector3(1, 0, 0), forwardFlat: () => new THREE.Vector3(0, 0, -1), setMode() {}, shake() {}, punch() {} },
  audio: null, stage: { arenaRadius: 9 }, onKO() {}, onMatchEnd() {}, ragdolls: { clear() {}, freeze() {} },
};
const m = new Match(game, [buildCharacter(load('olsi'), mat), buildCharacter(load(lid), mat)], ['olsi', lid], { rounds: 1 });
m.startRound();
m.winner = 0; m.wins = [1, 0]; m.phase = 'matchEnd'; m.pt = 0;
const [W, L] = m.fighters;
scene.add(W.ch.group); scene.add(L.ch.group);
m.startFatal();
let seed = 7;
const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const B = { spray() {}, dribble() {}, puff() {}, gore() {}, splat() {}, R };
const d = { g: { scene, audio: { fatal() {}, voice() {} }, camCtl: { shake() {} }, effects: { hitFlash: 0, radial: 0 } }, m, W, L, F: W.style.fatal, blood: B, lens: { splash() {} }, spat: { amount: { value: 0 } }, oil: false };
const D = fatalOf('olsi');
D.setup(d);
const body = Object.values(W.ch.meshes).filter((x) => x.isSkinnedMesh && !/hair|eye|cornea|lash|teeth|tongue|brow|glasses/i.test(x.name));
// the guitar's outline (its own metres) for the inside test
const OUT = (() => { const G = d.gtr, pts = []; const pos = G.body.geometry.attributes.position; for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getZ(i) - 0.022) < 0.002 || pos.getZ(i) > 0.0215) pts.push([pos.getX(i), pos.getY(i)]); return pts; })();
const box = new THREE.Box3().setFromObject(d.gtr.body);
const poly = (() => {
  // the body's outline from its geometry: the convex-ish ring at the front face, angle-sorted round its centre is wrong
  // for a waisted body, so use the extrusion's own shape points
  const sh = d.gtr.body.geometry.parameters?.shapes;
  const s = Array.isArray(sh) ? sh[0] : sh;
  return s ? s.getPoints(60).map((p) => [p.x, p.y]) : OUT;
})();
const inPoly = (x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const v = new THREE.Vector3(), inv = new THREE.Matrix4();
let parts = {};
const hitSum = new THREE.Vector3();
function bodyHits() {
  parts = {}; hitSum.set(0, 0, 0);
  inv.copy(d.gtr.root.matrixWorld).invert();
  let n = 0, deep = 0;
  for (const mesh of body) {
    const pos = mesh.geometry.attributes.position;
    mesh.updateMatrixWorld(true);
    for (let i = 0; i < pos.count; i += 2) {
      v.fromBufferAttribute(pos, i); mesh.applyBoneTransform(i, v); v.applyMatrix4(mesh.matrixWorld).applyMatrix4(inv);
      if (v.z < -0.022 || v.z > 0.022 || v.y > 0.13 || v.y < -0.4) continue;
      if (!inPoly(v.x, v.y)) continue;
      n++; deep = Math.max(deep, Math.min(v.z + 0.022, 0.022 - v.z));
      if (process.env.HITP) { hitSum.add(v); }
      if (process.env.PARTS) { const si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight; let bi = 0, bw = -1; for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > bw) { bw = sw.getComponent(i, k); bi = si.getComponent(i, k); } const nm = mesh.skeleton.bones[bi].name; parts[nm] = (parts[nm] || 0) + 1; }
    }
  }
  return [n, deep];
}
const f2 = (x) => (x * 100).toFixed(1).padStart(5);
// SOLVE="frame:L|R;...": the forearm's twist and the wrist (flex, sideways) for that hand at that frame that line the
// fist's grip up with the neck (the wrist turn the drawing then has to give it: the less the better), the arm on the
// same place; POLES=1 tries the elbow's pole too
const { POSE } = await import(GAME + '/js/anim/rig.js');
const SOLVE = (process.env.SOLVE || '').split(';').filter(Boolean).map((x) => x.split(':')).map(([f, s]) => ({ f: +f, s }));
const TW = (process.env.TW || '-1.75,1.75').split(',').map(Number);
function solve(t, s) {
  const h = d.holds?.[s];
  if (!h || h.wrist) { console.log(`  SOLVE ${t} ${s}: no hold`); return; }
  const P = W.renderPose, save = Float32Array.from(P);
  const wr0 = POSE['wrist' + s][0], po0 = POSE['pole' + s][0];
  const curPole = [P[po0], P[po0 + 1], P[po0 + 2]].map((x) => x.toFixed(1)).join(', ');
  const nowBend = d.hands.bend[s], nowRoll = d.hands.roll[s];
  const poles = [[P[po0], P[po0 + 1], P[po0 + 2]]];
  if (!process.env.TWIST) for (const x of [-0.4, 0, 0.4, 0.8]) for (const y of [-1, -0.5, 0, 0.5]) for (const z of [-0.6, -0.2, 0.2, 0.6]) poles.push([x, y, z]);
  const tw0 = POSE['twist' + s][0], TR = (process.env.TWR || '-2,2').split(',').map(Number), tws = [];
  if (process.env.TWIST) for (let x = TR[0]; x <= TR[1] + 0.01; x += 0.25) tws.push(x); else tws.push(P[tw0]);
  let best = null;
  for (const pl of poles) for (const tw of tws) for (let b = -0.8; b <= 0.81; b += 0.2) {
    P.set(save);
    P[po0] = pl[0]; P[po0 + 1] = pl[1]; P[po0 + 2] = pl[2]; P[wr0 + 1] = b; P[tw0] = tw;
    W.rig.apply(P);
    d.hands.apply(W, d.holds);
    const cost = d.hands.bend[s] + (process.env.TWIST ? 0.5 : 0.25) * Math.max(0, Math.abs(d.hands.roll[s]) - (process.env.TWIST ? 0.2 : 1.2)) + 0.05 * Math.abs(b);
    if (!best || cost < best.cost) best = { cost, bend: d.hands.bend[s], roll: d.hands.roll[s], b, pl, tw };
  }
  P.set(save); W.rig.apply(P); d.hands.apply(W, d.holds);
  console.log(`  SOLVE ${t} ${s}: pole [${curPole}] bend ${(nowBend * 57.3).toFixed(0)}° roll ${(nowRoll * 57.3).toFixed(0)}°  ->  pole${s}: [${best.pl.join(', ')}], wrist${s}: [0, ${best.b.toFixed(1)}], twist${s}: ${best.tw.toFixed(2)}  bend ${(best.bend * 57.3).toFixed(0)}° roll ${(best.roll * 57.3).toFixed(0)}°`);
}

console.log(`olsi vs ${lid}: hands (cm, before -> after, wrist turn deg), body verts inside the guitar (deepest mm)`);
if (process.env.HEADMAP) {
  // the loser's head in its rest pose, from the head bone: the widest point on his left at each height (for the wound)
  L.ch.group.traverse((o) => {
    if (!o.isSkinnedMesh || !/body|skin/i.test(o.name + (o.material?.name || ''))) return;
    const hb = o.skeleton.bones.indexOf(L.ch.bones.head); if (hb < 0) return;
    const H = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(o.skeleton.boneInverses[hb]).invert());
    const pos = o.geometry.attributes.position, v = new THREE.Vector3(), rows = {};
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).sub(H); if (v.y < -0.02 || v.y > 0.2 || v.z < (+process.env.Z0 || -0.06) || v.z > (+process.env.Z1 || 0.12)) continue; const k = Math.round(v.y * 100 / 2) * 2; if (!rows[k] || v.x > rows[k].x) rows[k] = v.clone(); }
    console.log('HEADMAP', o.name, 'head bone', H.toArray().map((x) => x.toFixed(3)).join(','));
    for (const k of Object.keys(rows).map(Number).sort((a, b) => a - b)) console.log(`  y ${k} cm: widest x ${(rows[k].x * 100).toFixed(1)} at z ${(rows[k].z * 100).toFixed(1)}`);
  });
  process.exit(0);
}
for (let t = 1; t <= +to; t++) {
  m.step();
  W.syncRender(1); L.syncRender(1);
  // OVR="wristR=-0.8,0;fistR=1": pose channels set on her drawn pose (to try values without editing the clip)
  if (process.env.OVR) { for (const kv of process.env.OVR.split(';')) { const [k, v] = kv.split('='); v.split(',').forEach((x, i) => { W.renderPose[POSE[k][0] + i] = +x; }); } W.rig.apply(W.renderPose); }
  D.frame(d, t);
  // (the fists' hollows before the drawing moves them)
  W.ch.group.updateMatrixWorld(true);
  const before = {};
  for (const s of ['L', 'R']) before[s] = d.hands.mk[s].getWorldPosition(new THREE.Vector3());
  const wb = { L: W.ch.bones['wrist.L'].getWorldPosition(new THREE.Vector3()), R: W.ch.bones['wrist.R'].getWorldPosition(new THREE.Vector3()) };
  D.draw(d, t, 1, 1 / 60);
  for (const S of SOLVE) if (S.f === t) solve(t, S.s);
  if (t < +from || t % +stepArg) continue;
  W.ch.group.updateMatrixWorld(true);
  let line = String(t).padStart(4);
  for (const s of ['L', 'R']) {
    const h = d.holds?.[s];
    if (!h) { line += `  ${s} -                     `; continue; }
    if (h.wrist) {
      const a = W.ch.bones['wrist.' + s].getWorldPosition(new THREE.Vector3());
      line += `  ${s} strum ${f2(wb[s].distanceTo(h.wrist))} ->${f2(a.distanceTo(h.wrist))} w${h.w.toFixed(1)}`;
    } else {
      const a = d.hands.mk[s].getWorldPosition(new THREE.Vector3());
      const wt = d.hands.want?.[s]?.p, sh = W.ch.bones['upperarm01.' + s].getWorldPosition(new THREE.Vector3()), wr = W.ch.bones['wrist.' + s].getWorldPosition(new THREE.Vector3());
      const reach = wt ? (wt.distanceTo(sh) / W.rig.arm[s].len).toFixed(2) : '-', miss = wt ? f2(wr.distanceTo(wt)) : '-';
      line += `  ${s} neck ${f2(before[s].distanceTo(h.p))} ->${f2(a.distanceTo(h.p))} ${(d.hands.last[s] * 57.3).toFixed(0).padStart(4)}° roll${(d.hands.roll[s] * 57.3).toFixed(0).padStart(4)} bend${(d.hands.bend[s] * 57.3).toFixed(0).padStart(4)} w${h.w.toFixed(1)} m${miss}`;
    }
  }
  if (process.env.EARSOLVE && t === +process.env.EARSOLVE) {
    // the loser's hands over his ears: search the guard target (from his head), the elbow and the forearm's roll
    const P = L.renderPose, save = Float32Array.from(P);
    const hp = () => L.ch.bones.head.getWorldPosition(new THREE.Vector3());
    const qi = () => L.ch.group.getWorldQuaternion(new THREE.Quaternion()).invert();
    const at = (n, h, q) => L.ch.bones[n].getWorldPosition(new THREE.Vector3()).sub(h).applyQuaternion(q).multiplyScalar(100);
    const want = (s) => { const g = s === 'L' ? 1 : -1; return { w: new THREE.Vector3(10.5 * g, -2.5, 2), k: new THREE.Vector3(9.5 * g, 8, -0.5), tip: new THREE.Vector3(7.5 * g, 13, -3.5), th: new THREE.Vector3(9.5 * g, -1, -4.5), n: new THREE.Vector3(1, 0, 0) }; };
    // (his ear: x 8.3, y 3, z 0.8 in the cringe. The palm's normal below, index-to-little x wrist-to-knuckle, is +x for
    // a left palm facing his head with the fingers up: the thumb then points back, behind the ear lobe)
    for (const s of ['L', 'R']) {
      const W_ = want(s), hg = POSE['hgPos' + s][0], po = POSE['pole' + s][0], tw = POSE['twist' + s][0], wr = POSE['wrist' + s][0];
      let best = null;
      for (const x of [0.09, 0.105, 0.12, 0.135]) for (const y of [-0.07, -0.05, -0.03, -0.01]) for (const z of [-0.02, 0.01, 0.04])
        for (const pl of [[0.9, -0.2, 0.5], [1, -0.5, 0], [0.6, -0.6, 0.6], [0.5, -0.8, 0.4], [0.7, -0.7, 0.3], [1, -0.3, -0.4], [0.8, -0.3, 0.8]]) for (const tv of [-2.75, -2, -1.25, -0.5, 0.25, 1, 1.75, 2.5, 3.25]) for (const wv of [-0.6, -0.3, 0, 0.3].flatMap((a) => [-0.4, 0, 0.4].map((b) => [a, b]))) {
          P.set(save); P[hg] = x; P[hg + 1] = y; P[hg + 2] = z; P[po] = pl[0]; P[po + 1] = pl[1]; P[po + 2] = pl[2]; P[tw] = tv; P[wr] = wv[0]; P[wr + 1] = wv[1];
          L.rig.apply(P); L.ch.group.updateMatrixWorld(true);
          const h = hp(), q = qi();
          const nrm = new THREE.Vector3().crossVectors(at('finger2-1.' + s, h, q).sub(at('finger5-1.' + s, h, q)), at('finger3-1.' + s, h, q).sub(at('wrist.' + s, h, q))).normalize();
          const c = at('wrist.' + s, h, q).distanceTo(W_.w) * 0.5 + at('finger3-1.' + s, h, q).distanceTo(W_.k) + at('finger3-3.' + s, h, q).distanceTo(W_.tip) + 0.5 * at('finger1-3.' + s, h, q).distanceTo(W_.th) + 6 * (1 - nrm.dot(W_.n));
          if (!best || c < best.c) best = { c, nrm, v: [x, y, z], pl, tv, wv, wrist: at('wrist.' + s, h, q), k: at('finger3-1.' + s, h, q), tip: at('finger3-3.' + s, h, q), th: at('finger1-3.' + s, h, q) };
        }
      const f = (v) => v.toArray().map((x) => x.toFixed(1)).join(',');
      console.log(`  EARS ${s}: hgPos${s}: [${best.v}], pole${s}: [${best.pl}], twist${s}: ${best.tv}, wrist${s}: [${best.wv}]  cost ${best.c.toFixed(1)} palm ${f(best.nrm)}  wrist ${f(best.wrist)} knuck ${f(best.k)} tip ${f(best.tip)} thumb ${f(best.th)}`);
      P.set(save); L.rig.apply(P);
    }
  }
  if (process.env.LOSERY) {
    const y = (n) => L.ch.bones[n] ? L.ch.bones[n].getWorldPosition(new THREE.Vector3()).y.toFixed(2) : '-';
    let lo = Infinity, loHead = Infinity; const vv = new THREE.Vector3();
    L.ch.group.updateMatrixWorld(true);
    L.ch.group.traverse((o) => { if (!o.isSkinnedMesh || !o.visible) return; const pos = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, hb = o.skeleton.bones.indexOf(L.ch.bones.head);
      for (let i = 0; i < pos.count; i += 3) { vv.fromBufferAttribute(pos, i); o.applyBoneTransform(i, vv); vv.applyMatrix4(o.matrixWorld); lo = Math.min(lo, vv.y); let h = false; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === hb && sw.getComponent(i, k) > 0.5) h = true; if (h) loHead = Math.min(loHead, vv.y); } });
    console.log(` ${t} lowest vertex ${(lo * 100).toFixed(1)} cm, head's ${(loHead * 100).toFixed(1)} cm`);
    console.log(` ${t} loser y: root ${L.pos.y.toFixed(2)} pos ${L.pos.x.toFixed(2)},${L.pos.z.toFixed(2)} hips ${y('pelvis')} spine ${y('spine03')} head ${y('head')} footL ${y('foot.L')} handL ${y('wrist.L')}`);
    continue;
  }
  if (process.env.EARS) {
    // (his own axes: x his left, y up, z the way he faces; from his head bone)
    const hp = L.ch.bones.head.getWorldPosition(new THREE.Vector3()), qi = L.ch.group.getWorldQuaternion(new THREE.Quaternion()).invert();
    const loc = (n) => L.ch.bones[n].getWorldPosition(new THREE.Vector3()).sub(hp).applyQuaternion(qi).toArray().map((x) => (x * 100).toFixed(1)).join(',');
    const pn = (s) => { const v = (n) => L.ch.bones[n].getWorldPosition(new THREE.Vector3()).sub(hp).applyQuaternion(qi); return new THREE.Vector3().crossVectors(v('finger2-1.' + s).sub(v('finger5-1.' + s)), v('finger3-1.' + s).sub(v('wrist.' + s))).normalize().toArray().map((x) => x.toFixed(2)).join(','); };
    console.log(` ${t} palms L ${pn('L')} R ${pn('R')} (palm to his head: +1,0,0; -1 is the back of the hand)`);
    // (his ears where they are now: the rest pose's widest point at y 3 cm, carried by the head bone)
    { const ms = []; L.ch.group.traverse((o) => { if (o.isSkinnedMesh && /body|skin/i.test(o.name + (o.material?.name || ''))) ms.push(o); });
      const o = ms[0], hb = o && o.skeleton.bones.indexOf(L.ch.bones.head);
      if (o && hb >= 0) { o.skeleton.update(); const bi = o.skeleton.boneInverses[hb], H = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(bi).invert());
        const ear = (x) => H.clone().add(new THREE.Vector3(x, 0.03, -0.01)).applyMatrix4(bi).applyMatrix4(L.ch.bones.head.matrixWorld).sub(hp).applyQuaternion(qi).toArray().map((v) => (v * 100).toFixed(1)).join(',');
        const pc = (s) => { const v = (n) => L.ch.bones[n].getWorldPosition(new THREE.Vector3()).sub(hp).applyQuaternion(qi); return v('wrist.' + s).lerp(v('finger3-1.' + s), 0.55).toArray().map((x) => (x * 100).toFixed(1)).join(','); };
        console.log(`  earL ${ear(0.084)} palmL ${pc('L')} | earR ${ear(-0.084)} palmR ${pc('R')}`); } }
    if (process.env.VOLS) { const B = L.rig.body.seg.head, hd = (v) => v ? v.clone().sub(hp).applyQuaternion(qi).toArray().map((x) => (x * 100).toFixed(1)).join(',') : '-'; console.log(`  vols hand r ${(L.rig.vols['hand.L'].r * 100).toFixed(1)} farm r ${(L.rig.vols['farm.L'].r * 100).toFixed(1)} handReach ${(L.rig.handReach.L * 100).toFixed(1)} armScale ${L.rig.armScale.toFixed(2)} head seg ${Object.entries(B).map(([k, v]) => k + ':' + (v?.isVector3 ? hd(v) : typeof v === 'number' ? (v * 100).toFixed(1) : '')).join(' ')}`); }
    console.log(` ${t} ears(cm, his axes from the head bone) wristL ${loc('wrist.L')} knuckL ${loc('finger3-1.L')} tipL ${loc('finger3-3.L')} thumbL ${loc('finger1-3.L')} elbL ${loc('lowerarm01.L')} | wristR ${loc('wrist.R')} knuckR ${loc('finger3-1.R')} tipR ${loc('finger3-3.R')} thumbR ${loc('finger1-3.R')} elbR ${loc('lowerarm01.R')} shL ${loc('upperarm01.L')} shR ${loc('upperarm01.R')} nose ${loc('head')}`);
    continue;
  }
  if (process.env.SHO) {
    const mv = (p) => D.toMove(d, p).map((x) => x.toFixed(2)).join(',');
    line += `  shL ${mv(W.ch.bones['upperarm01.L'].getWorldPosition(new THREE.Vector3()))} shR ${mv(W.ch.bones['upperarm01.R'].getWorldPosition(new THREE.Vector3()))}`;
    for (const s of ['L', 'R']) { const h = d.holds?.[s]; if (h) line += ` ${s}@${mv(h.p || h.wrist)}`; }
    line += ` head ${mv(W.ch.bones.head.getWorldPosition(new THREE.Vector3()))}`;
    console.log(line); continue;
  }
  if (d.gtr.root.visible) { const [n, dp] = bodyHits(); line += `   body ${String(n).padStart(4)} ${(dp * 1000).toFixed(0).padStart(3)}mm`; if (process.env.HITP && n) line += ` at(gtr) ${hitSum.multiplyScalar(1 / n).toArray().map((x) => x.toFixed(3)).join(',')}`; if (process.env.PARTS && n) line += ' ' + Object.entries(parts).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, c]) => k + ':' + c).join(' '); }
  if (process.env.STR && (process.env.STRAT ? process.env.STRAT.split(",").map(Number).includes(t) : t >= GP.cut && t <= GP.cut + 6)) {
    for (const S of d.gtr.snapped) console.log(`   str${S.i} ` + [0, 5, 10, 15, 21].map((k) => S.p[k].toArray().map((x) => x.toFixed(2)).join(',')).join('  '), ' nut', d.gtr.strings[S.i].b.clone().applyMatrix4(d.gtr.root.matrixWorld).toArray().map((x) => x.toFixed(2)).join(','));
  }
  if (t === GP.cut || t === GP.cut - 1) {
    const c = new THREE.Vector3().copy(d.gtr.root.localToWorld(new THREE.Vector3(...GP.impact)));
    const w = d.wound.at(new THREE.Vector3());
    line += `   corner->wound ${f2(c.distanceTo(w))} cm  adj ${d.adj?.map((x) => (x * 100).toFixed(1)).join(',')}`;
  }
  console.log(line);
}
