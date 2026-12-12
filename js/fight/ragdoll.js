// Verlet ragdoll used for knock-outs. Particles sit on joints; bone rotations are rebuilt from them.
// (0.97, «el cuerpo no cae natural»: it used to be launched up as a whole, every joint at the same speed, so the body
// rose a metre stiff as a statue in the pose of the blow and then dropped like a sack; the trunk and the neck were one
// rigid block and the knees could fold either way, the leg turning round with the foot pointing backwards. Now the
// blow pushes the upper body and barely lifts it, so he goes over backwards from his feet with the knees giving; the
// spine and the neck bend within limits (the head snaps back and rolls to one side once he lies); the knees and the
// ankles are hinges; the trunk and the head bounce a little off the floor; the arms trail, and the blow's height
// decides how he goes: a high one throws the head and the shoulders back, one to the body folds him over it, one to
// the legs takes them out from under him. Measured with tools/koprobe.mjs)
import * as THREE from 'three';
import { POSE } from '../anim/rig.js';

const G = 9.81;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3();
const _q = new THREE.Quaternion();

function basis(x, y, out) {
  const X = x.clone().normalize();
  const Y = y.clone().addScaledVector(X, -y.dot(X)).normalize();
  const Z = new THREE.Vector3().crossVectors(X, Y);
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
}
function perp(v, axis) { return v.clone().addScaledVector(axis, -v.dot(axis)); }

// joints: name -> [bone, offset (rest, char space), radius, mass]
const JOINTS = {
  pelvis: ['root', [0, 0, 0], 0.13, 3], belly: ['spine03', [0, 0, 0.02], 0.13, 2], chest: ['spine01', [0, 0.02, 0.02], 0.14, 3],
  neck: ['neck01', [0, 0, 0], 0.06, 1], head: ['head', [0, 0.1, 0.02], 0.11, 1.5],
  // (the face: the head's own frame, so that it can turn on the neck — lying on his back it rolls over to one side)
  face: ['head', [0, 0.07, 0.11], 0.05, 0.4],
  shL: ['upperarm01.L', [0, 0, 0], 0.06, 1], shR: ['upperarm01.R', [0, 0, 0], 0.06, 1],
  elL: ['lowerarm01.L', [0, 0, 0], 0.065, 0.7], elR: ['lowerarm01.R', [0, 0, 0], 0.065, 0.7],
  wrL: ['wrist.L', [0, 0, 0], 0.05, 0.5], wrR: ['wrist.R', [0, 0, 0], 0.05, 0.5],
  // (the hands, at the middle knuckles: a limp wrist folds, and the hand rests on the floor instead of going into it)
  haL: ['finger3-1.L', [0, 0, 0], 0.03, 0.25], haR: ['finger3-1.R', [0, 0, 0], 0.03, 0.25],
  hipL: ['upperleg01.L', [0, 0, 0], 0.08, 1.5], hipR: ['upperleg01.R', [0, 0, 0], 0.08, 1.5],
  knL: ['lowerleg01.L', [0, 0, 0], 0.06, 1], knR: ['lowerleg01.R', [0, 0, 0], 0.06, 1],
  anL: ['foot.L', [0, 0, 0], 0.075, 0.7], anR: ['foot.R', [0, 0, 0], 0.075, 0.7],
  toL: ['foot.L', [0, -0.05, 0.14], 0.05, 0.3], toR: ['foot.R', [0, -0.05, 0.14], 0.05, 0.3],
};
// bones: fixed lengths. The hips' block (pelvis, belly, both hips) and the chest's (chest, neck, both shoulders) are
// rigid; between them the spine bends at the belly; the head (head, face, on the neck) moves on the neck
const STICKS = [
  ['pelvis', 'belly'], ['belly', 'chest'], ['chest', 'neck'], ['neck', 'head'], ['head', 'face'], ['neck', 'face'],
  ['chest', 'shL'], ['chest', 'shR'], ['shL', 'shR'], ['neck', 'shL'], ['neck', 'shR'],
  ['pelvis', 'hipL'], ['pelvis', 'hipR'], ['hipL', 'hipR'], ['belly', 'hipL'], ['belly', 'hipR'],
  ['shL', 'elL'], ['elL', 'wrL'], ['shR', 'elR'], ['elR', 'wrR'], ['wrL', 'haL'], ['wrR', 'haR'],
  ['hipL', 'knL'], ['knL', 'anL'], ['hipR', 'knR'], ['knR', 'anR'],
  ['anL', 'toL'], ['anR', 'toR'],
];
// joints that bend: distances kept between fractions of the rest one (the spine's flexion, side bend and twist; the
// neck's; how far the hands and knees can fold)
const RANGES = [
  // the spine
  ['shL', 'pelvis', 0.9, 1.03], ['shR', 'pelvis', 0.9, 1.03], ['hipL', 'chest', 0.9, 1.04], ['hipR', 'chest', 0.9, 1.04],
  ['shL', 'hipL', 0.9, 1.05], ['shR', 'hipR', 0.9, 1.05], ['shL', 'hipR', 0.93, 1.05], ['shR', 'hipL', 0.93, 1.05],
  ['belly', 'shL', 0.93, 1.04], ['belly', 'shR', 0.93, 1.04], ['neck', 'pelvis', 0.9, 1.02], ['chest', 'pelvis', 0.94, 1.01],
  // the neck
  ['head', 'chest', 0.86, 1.04], ['head', 'shL', 0.85, 1.07], ['head', 'shR', 0.85, 1.07],
  ['face', 'chest', 0.78, 1.08], ['face', 'shL', 0.8, 1.12], ['face', 'shR', 0.8, 1.12],
  // the limbs folding (an elbow or a knee all the way) and stretching (straight, no further)
  ['shL', 'wrL', 0.45, 1.0], ['shR', 'wrR', 0.45, 1.0], ['hipL', 'anL', 0.5, 1.0], ['hipR', 'anR', 0.5, 1.0],
  // the ankles (some 20 degrees up and 45 down: kept rigid, a back foot up on its toes was snapped flat in the first
  // frame and kicked up off the floor)
  ['knL', 'toL', 0.9, 1.14], ['knR', 'toR', 0.9, 1.14],
  // the wrists (bent some 70 degrees at most, any way)
  ['elL', 'haL', 0.83, 1.0], ['elR', 'haR', 0.83, 1.0],
];
// apart: the body through itself
const MINS = [['head', 'pelvis', 0.9], ['head', 'belly', 0.75], ['face', 'belly', 0.75],
  ['wrL', 'chest', 0.2], ['wrR', 'chest', 0.2], ['haL', 'chest', 0.2], ['haR', 'chest', 0.2], ['haL', 'belly', 0.22], ['haR', 'belly', 0.22], ['wrL', 'belly', 0.25], ['wrR', 'belly', 0.25], ['wrL', 'pelvis', 0.25], ['wrR', 'pelvis', 0.25],
  ['anL', 'anR', 0.12], ['knL', 'knR', 0.12], ['elL', 'belly', 0.14], ['elR', 'belly', 0.14], ['knL', 'chest', 0.5], ['knR', 'chest', 0.5]];
// bounce off the floor (the trunk and the head: a little; the limbs not at all) and the floor's grip
const BOUNCE = { pelvis: 0.22, belly: 0.22, chest: 0.22, head: 0.25, face: 0.25 };
const GRIP = 0.3, FOOT_GRIP = 0.75;
// the knees giving way as he is knocked out (m/s, forwards)
const KNEE_GIVE = 0.9;
const MAX_STEP = 8 / 60;
// how fast (m/s) each part of a limb may go round the one before it, parent first
const REL = [];
for (const s of ['L', 'R']) REL.push(['hip' + s, 'kn' + s, 4.5], ['kn' + s, 'an' + s, 4.5], ['an' + s, 'to' + s, 3], ['sh' + s, 'el' + s, 5], ['el' + s, 'wr' + s, 5], ['wr' + s, 'ha' + s, 3.5]);
const FEET = { anL: 1, anR: 1, toL: 1, toR: 1 };
// the arms' share of their shoulder's push from the blow (elbow, wrist, hand)
const ARM = { elL: 0.7, elR: 0.7, wrL: 0.45, wrR: 0.45, haL: 0.4, haR: 0.4 };
// how far the head turns on the neck and the chest on the hips (rad)
const NECK_TWIST = 1.2, SPINE_TWIST = 0.55;
// how far a thigh goes from straight down (rad): out to the side, across the other, forwards, backwards. (Without
// them a leg thrown out past the hips' line turned the knee's forward round, and the knee's hinge then fought the
// bones: the leg flew off at 40 m/s)
const HIP = { out: 0.8, in: 0.4, fwd: 2.2, back: 0.4 };

// How deep the body is round the trunk's particles (in front, behind, to the side), measured once per fighter on his
// rest mesh, clothes and hair included: the floor holds the hips, the belly, the chest, the shoulders and the head at
// that depth for the way they lie (a back face up, a belly face down), not at one radius for everybody (the shoulder
// blades, 10 cm behind the shoulders, sank 5 cm into the floor)
// (kept by body and clothes: every fight builds its fighters anew, the same body in the same clothes measures the same)
const DEPTHS = new Map();
function bodySig(ch) {
  let s = '';
  for (const [n, m] of Object.entries(ch.meshes || {})) {
    if (!m || !m.isSkinnedMesh) continue;
    const a = m.geometry.attributes.position, k = Math.min(a.count - 1, 997);
    s += `${n}:${a.count}:${a.getX(k).toFixed(4)},${a.getY(k).toFixed(4)},${a.getZ(k).toFixed(4)}|`;
  }
  return s;
}
const TRUNK = ['pelvis', 'belly', 'chest', 'neck', 'head', 'shL', 'shR', 'hipL', 'hipR'];
// (how high a band round each, the spine's overlapping so that nothing between them is missed; across how wide a
// strip in front and behind)
const BAND = { pelvis: 0.1, belly: 0.1, chest: 0.1, neck: 0.1, shL: 0.07, shR: 0.07, hipL: 0.07, hipR: 0.07 };
const STRIP = { pelvis: 0.15, belly: 0.15, chest: 0.15, neck: 0.12, head: 0.1, shL: 0.1, shR: 0.1, hipL: 0.1, hipR: 0.1 };
const LIMB = /arm|wrist|hand|finger|thumb|meta|lowerleg|foot|toe/;
// (the particles' places in the rest pose)
function restPoints(rig) {
  const R = {};
  for (const k in JOINTS) { const [bn, off] = JOINTS[k]; R[k] = rig.rest[bn].clone().add(new THREE.Vector3(...off)); }
  return R;
}
// measured ahead (as the fight loads), so that the knockout does not pay for it
export function prepareRagdoll(f) { trunkDepths(f.ch, restPoints(f.rig)); }
function trunkDepths(ch, R) {
  const sig = bodySig(ch);
  let D = DEPTHS.get(sig);
  if (D) return D;
  D = {};
  for (const k of TRUNK) D[k] = { front: 0, back: 0, side: 0 };
  // (the head and its hair as points round the head's particle: its floor is their lowest, whichever way it lies)
  const head = [];
  const C = TRUNK.map((k) => R[k]), seen = new Set();
  for (const mesh of Object.values(ch.meshes || {})) {
    if (!mesh || !mesh.isSkinnedMesh) continue;
    const g = mesh.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = mesh.skeleton.bones;
    if (!pos || !si || !sw || pos.isInterleavedBufferAttribute || si.isInterleavedBufferAttribute || sw.isInterleavedBufferAttribute) continue;
    // (a mesh drawn twice over the same vertices, the soft roots of a fighter's hair: once)
    if (seen.has(pos.array)) continue;
    seen.add(pos.array);
    // (which bones hang from the head, the face's and the hair's; which are the limbs')
    const onHead = bones.map((b) => { for (let x = b; x && x.isBone; x = x.parent) if (x.name === 'head') return true; return false; });
    const limb = bones.map((b) => LIMB.test(b.name));
    const P = pos.array, I = si.array, W = sw.array, n = pos.count;
    // (some 6000 vertices of each mesh at most: they are dense, and a fighter's hair alone runs to a hundred thousand)
    const step = Math.max(2, Math.ceil(n / 6000));
    for (let i = 0; i < n; i += step) {
      let bi = I[i * 4], bw = W[i * 4];
      for (let c = 1; c < 4; c++) if (W[i * 4 + c] > bw) { bw = W[i * 4 + c]; bi = I[i * 4 + c]; }
      if (limb[bi] !== false) continue;
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], hd = onHead[bi];
      if (hd) head.push(x - R.head.x, y - R.head.y, z - R.head.z);
      for (let t = 0; t < TRUNK.length; t++) {
        const k = TRUNK[t], c = C[t], d = D[k];
        // (the head: all of it, a bob's ends down by the jaw included; the rest: a band round the particle's height)
        if (k === 'head' ? !hd : hd || Math.abs(y - c.y) > BAND[k]) continue;
        // (in front and behind: across the trunk's width, the shoulder blades and the buttocks included; to the side:
        // a shoulder's or a hip's outward only, the other way is the trunk)
        const dx = x - c.x;
        if (k === 'head' || Math.abs(dx) < STRIP[k]) { if (z - c.z > d.front) d.front = z - c.z; if (c.z - z > d.back) d.back = c.z - z; }
        if ((k === 'head' || Math.abs(z - c.z) < 0.08) && (Math.abs(c.x) < 0.03 || dx * c.x > 0) && Math.abs(dx) > d.side) d.side = Math.abs(dx);
      }
    }
  }
  // (a mesh that is not there, or not skinned: the particles' own radius)
  for (const k of TRUNK) { const d = D[k], r = JOINTS[k][2]; for (const s in d) d[s] = d[s] > 0.03 && d[s] < 0.4 ? d[s] : r; }
  // (some 400 of them are plenty)
  const n = head.length / 3, every = Math.max(1, Math.ceil(n / 400)), pts = [];
  for (let i = 0; i < n; i += every) if (Math.hypot(head[i * 3], head[i * 3 + 1], head[i * 3 + 2]) < 0.4) pts.push(head[i * 3], head[i * 3 + 1], head[i * 3 + 2]);
  D.headPts = pts.length >= 30 ? new Float32Array(pts) : null;
  if (DEPTHS.size > 30) DEPTHS.delete(DEPTHS.keys().next().value);
  DEPTHS.set(sig, D);
  return D;
}

class Ragdoll {
  constructor(f, impulse, airborne = false) {
    this.isRagdoll = true;
    this.f = f;
    this.rig = f.rig;
    this.p = {}; this.o = {}; this.r = {}; this.m = {};
    // current world positions of the joints (the hands' from the wrists: the rig does not keep the fingers' bones in
    // its own world, and a stale knuckle flung the hand off at 45 m/s)
    const RP = restPoints(this.rig);
    for (const k in JOINTS) {
      const [bn, off, rad, mass] = JOINTS[k];
      const hand = k === 'haL' || k === 'haR', w = this.rig.world[hand ? 'wrist.' + k[2] : bn];
      const cp = hand && w ? w.p.clone().add(new THREE.Vector3().subVectors(RP[k], RP['wr' + k[2]]).applyQuaternion(w.q))
        : w ? w.p.clone().add(new THREE.Vector3(...off).applyQuaternion(w.q)) : this.rig.rest[bn].clone().add(new THREE.Vector3(...off));
      const wp = f.charToWorld(cp, new THREE.Vector3());
      this.p[k] = wp; this.o[k] = wp.clone(); this.r[k] = rad; this.m[k] = mass;
    }
    const dt = 1 / 60;
    if (airborne) {
      // knocked out in the air: on the way he was going, flung back a little further
      const ax = f.axis(new THREE.Vector3());
      const v = new THREE.Vector3().addScaledVector(ax, -Math.min(1.4, f.slide * 0.6)).setY(1.4);
      for (const k in this.p) this.o[k].addScaledVector(v, -dt);
    }
    if (impulse) {
      // the blow: the upper body is pushed (the more, the higher up: the feet stay where they are, so he goes over
      // backwards from them), the part it struck more still (the head snaps back); hardly any lift. The arms are not
      // struck: they go with their shoulders, and less, so that they trail as the trunk goes back and the guard falls
      // open (pushed like the head they had, the fists stayed stuck on the face all the way down)
      const { point, dir, strength, kind = 'high', side } = impulse;
      const flat = _a.copy(dir).setY(0).normalize();
      // (to the body: the trunk's middle driven back, the head and the shoulders less, so that he folds over it as
      // his legs go; to the legs: the upper body barely)
      const upK = kind === 'mid' ? 0.4 : kind === 'low' ? 0.6 : 0.75, nearK = kind === 'low' ? 0 : kind === 'mid' ? 0.7 : 0.45;
      const push = (k) => {
        const p = this.p[k], up = airborne ? 0.6 : THREE.MathUtils.clamp((p.y - 0.3) / 1.2, 0, 1);
        const near = Math.max(0, 1 - p.distanceTo(point) / 0.45);
        return [strength * (upK * Math.pow(up, 1.3) + nearK * near) / Math.sqrt(this.m[k] / 1.5), up];
      };
      const v = {};
      for (const k in this.p) v[k] = ARM[k] ? null : push(k);
      for (const k in this.p) if (ARM[k]) { const [ps, up] = v['sh' + k[2]]; v[k] = [ps * ARM[k], up]; }
      for (const k in this.p) {
        const [ps, up] = v[k];
        this.o[k].addScaledVector(flat, -ps * dt);
        this.o[k].y -= (airborne ? 0 : 0.35 * up) * strength / 2.6 * dt;
      }
      // ... and on his feet, the knees give: forwards and down, against the push, so that the legs fold under him
      // with the feet left on the floor (pulled back by the hips alone, the back leg folded up behind him instead,
      // its foot kicked up off the floor)
      if (!airborne && kind !== 'low') for (const s of ['L', 'R']) { this.o['kn' + s].addScaledVector(flat, KNEE_GIVE * (kind === 'mid' ? 1.3 : 1) * dt); this.o['kn' + s].y += 0.4 * dt; }
      // a sweep: the legs taken out from under him, forwards and up (a little the way the foot swung) while he goes
      // over backwards, landing on his back with the legs out; each leg whole, knee, ankle and toes alike (with the
      // feet faster than the knees the legs turned round in their hips; with the upper body barely pushed he sat
      // down on his heels, the knees folded right up and the feet behind him)
      if (kind === 'low') {
        for (const k of ['knL', 'knR', 'anL', 'anR', 'toL', 'toR', 'hipL', 'hipR']) {
          const g = k[0] === 'h' ? 0.3 : 1;
          this.o[k].addScaledVector(flat, 1.6 * g * dt); this.o[k].y -= 1.8 * g * dt;
          if (side) this.o[k].addScaledVector(side, -0.8 * g * dt);
        }
      }
    }
    // rest lengths (from the rest pose, so the body keeps its proportions)
    const rest = (k) => RP[k];
    this.sticks = STICKS.map(([a, b]) => [a, b, rest(a).distanceTo(rest(b))]);
    // (a range the pose of the blow is already outside of, such as a foot up on its toes, is widened to take it in)
    this.ranges = RANGES.map(([a, b, lo, hi]) => { const L = rest(a).distanceTo(rest(b)), d = this.p[a].distanceTo(this.p[b]); return [a, b, Math.min(L * lo, d), Math.max(L * hi, d)]; });
    this.mins = MINS.map(([a, b, frac]) => [a, b, rest(a).distanceTo(rest(b)) * frac]);
    this.restP = RP;
    this.depth = trunkDepths(f.ch, this.restP);
    {
      const R = this.restP, u0 = new THREE.Vector3().subVectors(R.head, R.neck).normalize(), f0 = new THREE.Vector3().subVectors(R.face, R.head);
      f0.addScaledVector(u0, -f0.dot(u0));
      this.headRest = basis(u0, f0, new THREE.Quaternion()).invert();
    }
    this.rr = {}; for (const k in JOINTS) this.rr[k] = this.r[k];
    // (the knees' forward: thigh x hips' line, signed so that it points the way he faces in the rest pose)
    const R = this.restP;
    this.kneeSign = {};
    for (const s of ['L', 'R']) {
      const kf = _b.crossVectors(_c.subVectors(R['kn' + s], R['hip' + s]), _d.subVectors(R.hipL, R.hipR));
      this.kneeSign[s] = kf.z >= 0 ? 1 : -1;
    }
    // (how far the shin and the foot may stray from the leg's plane: the thigh turning in its hip, some 30 degrees
    // either way, or more if the pose he was hit in already has it, so that it does not snap into line in the first
    // frame. Held to 10 degrees, a body turning round on its planted feet twisted the legs against the knees' hinges
    // and they flew off)
    this.slack = {};
    for (const s of ['L', 'R']) this.slack[s] = { shin: Math.max(0.5, this.offPlane(s, 'an')), foot: Math.max(0.5, this.offPlane(s, 'to')) };
    // (the hands as the blow found them, loosening as he goes limp)
    const pose = f.renderPose || f.pose;
    this.hand = {};
    for (const s of ['L', 'R']) {
      const g = (n) => (pose ? Math.min(1, Math.max(0, pose[POSE[n + s][0]])) : 0);
      this.hand[s] = { fist: g('fist'), pt: g('pt'), th: g('th'), curl: null };
    }
    // (the fingers' bones from the wrist down: their tips' and knuckles' heights, apply)
    this.chain = {};
    for (const s of ['L', 'R']) {
      const c = [];
      for (const f of [1, 2, 3, 4, 5]) { const one = []; for (let n = `finger${f}-3.${s}`; n && n !== `wrist.${s}`; n = this.rig.parent[n]) one.unshift(n); c.push(...one); }
      this.chain[s] = [1, 2, 3, 4, 5].every((f) => this.rig.b[`finger${f}-3.${s}`]) ? c : null;
    }
    this.age = 0;
    this.sleep = 0;
    this.frozen = false;
    // group placed at origin: character space == world space while ragdolled
    f.ragdoll = this;
  }

  // the leg's plane (the thigh and the knee's forward) and how far a point below the knee is out of it (sine)
  legPlane(s, out) {
    const P = this.p;
    const t = _c.subVectors(P['kn' + s], P['hip' + s]).normalize();
    const kf = _d.crossVectors(t, _e.subVectors(P.hipL, P.hipR).normalize());
    // (how well the plane is known: not at all with the thigh along the hips' line, the leg thrown out sideways)
    this.planeW = THREE.MathUtils.smoothstep(kf.length(), 0.3, 0.6);
    kf.normalize().multiplyScalar(this.kneeSign[s]);
    out.crossVectors(t, kf).normalize();
    return kf;
  }
  offPlane(s, j) {
    const n = new THREE.Vector3();
    this.legPlane(s, n);
    const v = new THREE.Vector3().subVectors(this.p[j + s], j === 'to' ? this.p['an' + s] : this.p['kn' + s]);
    return Math.abs(v.dot(n)) / (v.length() || 1);
  }

  step(dt) {
    if (this.frozen) return;
    this.age++;
    const P = this.p, O = this.o;
    let energy = 0;
    this.floorRadii();
    for (const k in P) {
      const p = P[k], o = O[k];
      const vx = (p.x - o.x) * 0.995, vy = (p.y - o.y) * 0.995, vz = (p.z - o.z) * 0.995;
      energy += vx * vx + vy * vy + vz * vz;
      o.copy(p);
      p.x += vx; p.y += vy - G * dt * dt; p.z += vz;
      // the floor: a bounce for the trunk and the head when they come down hard, and its grip
      const r = this.rr[k];
      if (p.y < r) {
        const fall = o.y - p.y;
        p.y = r;
        o.y = r - (fall > 0.02 ? fall * (BOUNCE[k] || 0) : 0);
        const gr = FEET[k] ? FOOT_GRIP : GRIP;
        o.x += (p.x - o.x) * gr; o.z += (p.z - o.z) * gr;
      }
    }
    for (let it = 0; it < 10; it++) {
      for (const [a, b, L] of this.sticks) this.solve(a, b, L, L);
      for (const [a, b, lo, hi] of this.ranges) this.solve(a, b, lo, hi);
      for (const [a, b, L] of this.mins) this.solve(a, b, L, Infinity);
      for (const s of ['L', 'R']) { this.hip(s); this.hinges(s); }
      this.twists();
      for (const k in P) {
        const p = P[k], r = this.rr[k];
        if (p.y < r) p.y = r;
        // stage walls / pool edge / barriers: the joint stops against them (inelastic)
        if (this.clampWalk) this.clampWalk(p, r);
      }
    }
    // (no joint faster than a body falling from his height gets: what the joints' limits may still throw at each other
    // in a leg folded all the way, held back rather than flung)
    for (const k in P) {
      const d = _a.subVectors(P[k], O[k]), L = d.length();
      if (L > MAX_STEP) P[k].copy(O[k]).addScaledVector(d, MAX_STEP / L);
    }
    // (and no part of a limb whipping round the one before it: a knocked-out leg or arm flops, it does not flick. The
    // joints' limits fighting in a leg folded right up flicked the foot about at 8 m/s; only the speed is held back,
    // through where it was the frame before, not where it is)
    for (const [p, c, v] of REL) {
      const vp = _a.subVectors(P[p], O[p]), rel = _b.subVectors(P[c], O[c]).sub(vp), L = rel.length(), cap = v * dt;
      if (L > cap) O[c].copy(P[c]).sub(vp).addScaledVector(rel, -cap / L);
    }
    this.energy = energy;
    if (energy < 1e-7) { if (++this.sleep > 90) this.frozen = true; } else this.sleep = 0;
  }

  // the floor's distance from the trunk's particles, from the way they lie: the support of an ellipsoid with the
  // measured depths (in front or behind, whichever faces down; to the side), the particle's radius along the spine
  floorRadii() {
    const P = this.p, D = this.depth;
    const sP = _a.subVectors(P.hipL, P.hipR).normalize(), uP = _b.subVectors(P.belly, P.pelvis).normalize();
    const sC = _c.subVectors(P.shL, P.shR).normalize(), uC = _d.subVectors(P.neck, P.belly).normalize();
    const at = (k, s, u) => {
      const f = _e.crossVectors(s, u).normalize(), d = D[k], a = f.y < 0 ? d.front : d.back, r = this.r[k];
      this.rr[k] = Math.max(0.03, Math.sqrt(a * a * f.y * f.y + d.side * d.side * s.y * s.y + r * r * u.y * u.y));
    };
    at('pelvis', sP, uP); at('hipL', sP, uP); at('hipR', sP, uP);
    at('chest', sC, uC); at('neck', sC, uC); at('shL', sC, uC); at('shR', sC, uC);
    at('belly', sP.add(sC).normalize(), uP.add(uC).normalize());
    // (the head: the lowest of its points, turned as it lies; or, without them, up the neck and forward to the face)
    const uH = _a.subVectors(P.head, P.neck).normalize(), fH = _b.subVectors(P.face, P.head);
    fH.addScaledVector(uH, -fH.dot(uH)).normalize();
    const H = D.headPts;
    if (H) {
      const q = basis(uH, fH, _q).multiply(this.headRest).invert(), d = _c.set(0, -1, 0).applyQuaternion(q);
      let lo = 0;
      for (let i = 0; i < H.length; i += 3) { const h = H[i] * d.x + H[i + 1] * d.y + H[i + 2] * d.z; if (h > lo) lo = h; }
      this.rr.head = Math.max(0.05, lo);
    } else at('head', _c.crossVectors(uH, fH).normalize(), uH);
  }

  // the head turned on the neck, and the chest on the hips, no further than a body turns: turned back (the head on
  // its own, by the face; the chest's excess shared between the shoulders and the hips)
  twists() {
    const P = this.p;
    const ax = _a.subVectors(P.head, P.neck).normalize();
    const cf = _b.crossVectors(_c.subVectors(P.shL, P.shR), _d.subVectors(P.neck, P.belly));
    const fc = _c.subVectors(P.face, P.head);
    let e = this.excess(cf, fc, ax, NECK_TWIST);
    if (e) P.face.copy(P.head).add(fc.applyAxisAngle(ax, -e));
    const ax2 = _a.subVectors(P.neck, P.pelvis).normalize();
    const pf = _b.crossVectors(_c.subVectors(P.hipL, P.hipR), _d.subVectors(P.belly, P.pelvis));
    const chf = _e.crossVectors(_c.subVectors(P.shL, P.shR), _d.subVectors(P.neck, P.belly));
    e = this.excess(pf, chf, ax2, SPINE_TWIST);
    if (e) {
      for (const k of ['shL', 'shR']) P[k].sub(P.chest).applyAxisAngle(ax2, -e * 0.6).add(P.chest);
      for (const k of ['hipL', 'hipR']) P[k].sub(P.pelvis).applyAxisAngle(ax2, e * 0.4).add(P.pelvis);
    }
  }
  // how far b is turned past a round the axis, beyond the limit (signed; 0 within it)
  excess(a, b, ax, lim) {
    const A = a.clone().addScaledVector(ax, -a.dot(ax)), B = b.clone().addScaledVector(ax, -b.dot(ax));
    if (A.lengthSq() < 1e-8 || B.lengthSq() < 1e-8) return 0;
    const th = Math.atan2(new THREE.Vector3().crossVectors(A, B).dot(ax), A.dot(B));
    return Math.abs(th) > lim ? th - Math.sign(th) * lim : 0;
  }

  // the thigh within the hip's reach, in the hips' own frame: its side and fore-and-aft angles from straight down
  // clamped, the knee put back where the clamped thigh ends
  hip(s) {
    const P = this.p, hip = P['hip' + s], kn = P['kn' + s];
    const side = _a.subVectors(P.hipL, P.hipR).normalize();
    if (s === 'R') side.negate();
    const up = _b.subVectors(P.belly, P.pelvis);
    up.addScaledVector(side, -up.dot(side)).normalize();
    const fwd = _c.crossVectors(_d.subVectors(P.hipL, P.hipR), up).normalize();
    const t = _d.subVectors(kn, hip), L = t.length() || 1e-6;
    const x = t.dot(side), y = -t.dot(up), z = t.dot(fwd);
    // (out: from straight down sideways; fore-and-aft: round from straight down, forwards up to above the hips; a
    // thigh drawn up crosses the other further, as the knee goes towards the other shoulder)
    const a = Math.atan2(x, Math.hypot(y, z)), b = Math.atan2(z, y);
    const inn = HIP.in + 0.2 * THREE.MathUtils.smoothstep(b, 0.8, 1.8);
    const a2 = THREE.MathUtils.clamp(a, -inn, HIP.out), b2 = THREE.MathUtils.clamp(b, -HIP.back, HIP.fwd);
    if (a2 === a && b2 === b) return;
    const ca = Math.cos(a2);
    _e.copy(side).multiplyScalar(Math.sin(a2)).addScaledVector(up, -ca * Math.cos(b2)).addScaledVector(fwd, ca * Math.sin(b2));
    // (half way there per pass: put there at once, the knee drawn up and across fought the knee's distance from the
    // chest and the floor, and the leg flew off)
    kn.lerp(_e.multiplyScalar(L).add(hip), 0.5);
  }

  // the knee and the ankle as hinges: the shin and the foot stay in the leg's plane (no leg turned round, the foot
  // pointing backwards), and the knee does not bend the wrong way
  hinges(s) {
    // (half of each correction per pass: taken whole, they fought the bones' lengths and the knee's fold in a leg
    // folded all the way under a body turning round, and the leg flew off)
    const P = this.p, n = _a, kf = this.legPlane(s, n), sl = this.slack[s], w = this.planeW * 0.5;
    if (w <= 0) return;
    const hip = P['hip' + s], kn = P['kn' + s], an = P['an' + s], to = P['to' + s];
    const mk = this.m['kn' + s], ma = this.m['an' + s], mt = this.m['to' + s];
    const sh = _b.subVectors(an, kn), L = sh.length() || 1e-6;
    // out of the plane: back towards it (as far as the slack allows)
    let off = sh.dot(n), lim = sl.shin * L;
    if (Math.abs(off) > lim) {
      const c = (off - Math.sign(off) * lim) * w, wa = mk / (mk + ma);
      an.addScaledVector(n, -c * wa); kn.addScaledVector(n, c * (1 - wa));
    }
    // bent forwards (the shin going out in front of the thigh's line): straightened
    sh.subVectors(an, kn);
    const fw = (sh.dot(kf) - 0.05 * L) * w;
    if (fw > 0) {
      const wa = mk / (mk + ma);
      an.addScaledVector(kf, -fw * wa); kn.addScaledVector(kf, fw * (1 - wa));
    }
    // the foot: its toes in the leg's plane, within the slack
    const ft = _b.subVectors(to, an), Lf = ft.length() || 1e-6;
    off = ft.dot(n); lim = sl.foot * Lf;
    if (Math.abs(off) > lim) {
      const c = (off - Math.sign(off) * lim) * w, wt = ma / (ma + mt);
      to.addScaledVector(n, -c * wt); an.addScaledVector(n, c * (1 - wt));
    }
    // ... and in front of the shin (square to it in the leg's plane, on the knee's side when he stands, the thigh's when
    // he sits; within the ankle's reach, pointed down at most some 85 degrees): in the leg's plane, the toes could
    // otherwise swing round to point backwards. (Not the knee's forward squared to the shin: with the knee bent
    // past 90 degrees that points behind him)
    const shd = _c.subVectors(an, kn).normalize(), ff = _d.crossVectors(n, shd);
    if (ff.lengthSq() > 1e-6) {
      ff.normalize();
      // (a gentle pull, the toes only: taken whole, against the shin's slack and the hip-to-ankle range in a leg
      // folded right up, it flicked the foot about at 8 m/s)
      const fd = _b.subVectors(to, an), need = 0.1 * fd.length() - fd.dot(ff);
      if (need > 0) to.addScaledVector(ff, need * w * 0.5);
    }
  }

  // keep the distance between a and b in [lo, hi]
  solve(a, b, lo, hi) {
    const pa = this.p[a], pb = this.p[b];
    _e.subVectors(pb, pa);
    const d = _e.length() || 1e-6;
    const L = d < lo ? lo : d > hi ? hi : d;
    if (L === d) return;
    const ma = this.m[a], mb = this.m[b];
    const diff = (d - L) / d;
    const wa = mb / (ma + mb), wb = ma / (ma + mb);
    pa.addScaledVector(_e, diff * wa);
    pb.addScaledVector(_e, -diff * wb);
  }

  // rebuild bone rotations from particle positions (on the rig's render skeleton: the simulation's stays as the
  // knockout left it)
  apply() { this.rig.renderScope(() => this._apply()); }
  _apply() {
    const f = this.f, rig = this.rig, b = rig.b, P = this.p, R = this.restP;
    const g = f.ch.group;
    g.position.set(0, 0, 0); g.rotation.set(0, 0, 0);
    // pelvis frame
    const X = new THREE.Vector3().subVectors(P.hipL, P.hipR), Y = new THREE.Vector3().subVectors(P.belly, P.pelvis);
    const X0 = new THREE.Vector3().subVectors(R.hipL, R.hipR), Y0 = new THREE.Vector3().subVectors(R.belly, R.pelvis);
    const qPel = basis(X, Y, new THREE.Quaternion()).multiply(basis(X0, Y0, new THREE.Quaternion()).invert());
    b.root.quaternion.copy(qPel);
    b.root.position.copy(P.pelvis);
    rig._fk('root');
    // chest frame
    const Xc = new THREE.Vector3().subVectors(P.shL, P.shR), Yc = new THREE.Vector3().subVectors(P.neck, P.belly);
    const Xc0 = new THREE.Vector3().subVectors(R.shL, R.shR), Yc0 = new THREE.Vector3().subVectors(R.neck, R.belly);
    const qChest = basis(Xc, Yc, new THREE.Quaternion()).multiply(basis(Xc0, Yc0, new THREE.Quaternion()).invert());
    const spine = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'];
    const qs = spine.map((n, i) => qPel.clone().slerp(qChest, (i + 1) / spine.length));
    this.aim(spine, qs, P.pelvis, 'neck01', P.neck);
    // neck/head: neck -> head, turned by the face
    const hd = new THREE.Vector3().subVectors(P.head, P.neck), hd0 = new THREE.Vector3().subVectors(R.head, R.neck);
    const fc = new THREE.Vector3().subVectors(P.face, P.head), fc0 = new THREE.Vector3().subVectors(R.face, R.head);
    const hx = new THREE.Vector3().crossVectors(hd, fc), hx0 = new THREE.Vector3().crossVectors(hd0, fc0);
    const qHead = basis(hd, hx.lengthSq() > 1e-8 ? hx : Xc, new THREE.Quaternion())
      .multiply(basis(hd0, hx0.lengthSq() > 1e-8 ? hx0 : Xc0, new THREE.Quaternion()).invert());
    const neck = ['neck01', 'neck02', 'neck03'], top = rig.world.spine01.q;
    const qn = neck.map((n, i) => top.clone().slerp(qHead, (i + 1) / 4));
    const H = new THREE.Vector3(...JOINTS.head[1]).applyQuaternion(qHead).negate().add(P.head);
    this.aim(neck, qn, rig.world.neck01.p.clone(), 'head', H);
    rig._setLocal('head', qHead);
    // limbs
    for (const s of ['L', 'R']) {
      const A = rig.arm[s];
      rig._fk(`clavicle.${s}`); rig._fk(`shoulder01.${s}`);
      this.limb(`upperarm01.${s}`, `upperarm02.${s}`, `lowerarm01.${s}`, P['sh' + s], P['el' + s], P['wr' + s], A, null);
      rig._fk(`lowerarm02.${s}`); rig._fk(`wrist.${s}`);
      // the hand: turned from where the forearm leaves it to its particle
      const wq = rig.world[`wrist.${s}`].q;
      const now = new THREE.Vector3().subVectors(R['ha' + s], R['wr' + s]).applyQuaternion(wq).normalize();
      const want = new THREE.Vector3().subVectors(P['ha' + s], P['wr' + s]).normalize();
      rig._setLocal(`wrist.${s}`, new THREE.Quaternion().setFromUnitVectors(now, want).multiply(wq));
      // the fingers loosen, half curled, over a third of a second; a hand lying on the floor curls them less or more,
      // whichever keeps them on it rather than in it (eased, so that they settle rather than flick)
      const h = this.hand[s], k = THREE.MathUtils.smoothstep(this.age, 4, 24), pt = h.pt * (1 - k), th = h.th * (1 - k);
      let curl = h.fist + (0.32 - h.fist) * k;
      if (k >= 1 && this.chain[s]) {
        if (h.curl === null) h.curl = curl;
        let best = 0.32, by = this.tipY(s, 0.32, pt, th);
        if (by < 0.012) for (const c of [0.02, 0.15, 0.5, 0.75]) { const y = this.tipY(s, c, pt, th); if (y > by + 0.004) { by = y; best = c; } }
        curl = h.curl += (best - h.curl) * 0.15;
      }
      if (rig.fingersTo) rig.fingersTo(s, curl, pt, th);
      // ... and what still goes into the floor, the wrist lifts (turning the hand up round it)
      if (this.chain[s]) {
        for (let it = 0; it < 2; it++) {
          const T = this.tip(s, curl, pt, th), W = rig.world[`wrist.${s}`].p, v = T.sub(W), L = v.length();
          if (T.y + W.y >= 0.014 || L < 0.03) break;
          const ax = _d.crossVectors(v, _c.set(0, 1, 0));
          if (ax.lengthSq() < 1e-6) break;
          const th0 = Math.asin(THREE.MathUtils.clamp(v.y / L, -1, 1)), th1 = Math.asin(THREE.MathUtils.clamp((0.014 - W.y) / L, -1, 1));
          rig._setLocal(`wrist.${s}`, new THREE.Quaternion().setFromAxisAngle(ax.normalize(), th1 - th0).multiply(rig.world[`wrist.${s}`].q));
        }
      }
      const L = rig.leg[s];
      rig._fk(`pelvis.${s}`);
      // (the thigh's turn from the knee's forward, not from how the shin folds: with the leg nearly straight that
      // flipped about from frame to frame)
      // (and from the shin with the leg thrown out sideways, where the knee's forward is not known)
      const n = new THREE.Vector3(), kf = this.legPlane(s, n).clone().negate();
      this.limb(`upperleg01.${s}`, `upperleg02.${s}`, `lowerleg01.${s}`, P['hip' + s], P['kn' + s], P['an' + s], L, this.planeW > 0.3 ? kf : null);
      rig._fk(`lowerleg02.${s}`);
      // foot: align heel->toe
      const ft = new THREE.Vector3().subVectors(P['to' + s], P['an' + s]);
      const ft0 = new THREE.Vector3().subVectors(R['to' + s], R['an' + s]);
      const shin = new THREE.Vector3().subVectors(P['an' + s], P['kn' + s]);
      const shin0 = new THREE.Vector3().subVectors(R['an' + s], R['kn' + s]);
      const qFoot = basis(ft, shin.negate(), new THREE.Quaternion()).multiply(basis(ft0, shin0.negate(), new THREE.Quaternion()).invert());
      rig._setLocal(`foot.${s}`, qFoot);
    }
  }

  // a chain's bones set to these rotations, and then turned (the more, the further along) until the bone after it lands
  // where the body has it: the spine drawn through the particles, the neck to the head (bent their own way from the
  // hips, the head was drawn 3 cm lower than it lay, and the hair went into the floor)
  aim(chain, qs, base, end, target) {
    const rig = this.rig, n = chain.length, d = new THREE.Quaternion(), w = new THREE.Quaternion();
    for (let it = 0; it < 3; it++) {
      chain.forEach((b, i) => rig._setLocal(b, qs[i]));
      rig._fk(end);
      const a = _a.subVectors(rig.world[end].p, base), t = _b.subVectors(target, base);
      if (it === 2 || a.lengthSq() < 1e-8 || t.lengthSq() < 1e-8) break;
      d.setFromUnitVectors(a.normalize(), t.normalize());
      qs.forEach((q, i) => q.premultiply(w.identity().slerp(d, (i + 1) / n)));
    }
  }

  // the lowest of the fingers' tips and joints with the fingers curled so much (on the render skeleton)
  tipY(s, curl, pt, th) { return this.tip(s, curl, pt, th).y; }
  tip(s, curl, pt, th, out = new THREE.Vector3()) {
    const rig = this.rig;
    rig.fingersTo(s, curl, pt, th);
    for (const n of this.chain[s]) rig._fk(n);
    out.y = Infinity;
    for (const f of [1, 2, 3, 4, 5]) {
      const a = rig.world[`finger${f}-2.${s}`].p, b = rig.world[`finger${f}-3.${s}`].p, y = b.y + (b.y - a.y) * 0.8;
      if (y < out.y) out.copy(b).addScaledVector(_e.subVectors(b, a), 0.8);
      for (const j of [1, 2]) { const k = rig.world[`finger${f}-${j}.${s}`].p; if (k.y < out.y) out.copy(k); }
    }
    return out;
  }

  // back: for a leg, the way the shin folds (behind the knee)
  limb(up, up2, lo, S, E, W, C, back) {
    const rig = this.rig;
    const x = new THREE.Vector3().subVectors(E, S).normalize();
    const l = new THREE.Vector3().subVectors(W, E).normalize();
    let fold = back ? perp(back, x) : perp(l, x);
    if (fold.lengthSq() < 1e-6) fold = perp(back ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 0, 1), x);
    const qUp = basis(x, fold, new THREE.Quaternion()).multiply(C.rUp);
    rig._setLocal(up, qUp);
    rig.b[up2].quaternion.identity(); rig._fk(up2);
    const r = perp(x.clone().negate(), l);
    const qLo = basis(l, r.lengthSq() > 1e-6 ? r : fold.clone().negate(), new THREE.Quaternion()).multiply(C.rLo);
    rig._setLocal(lo, qLo);
  }

  // approximate world position (for camera focus)
  center() { return this.p.pelvis; }
}

export class Ragdolls {
  // drivePos: the knocked-out fighter's position follows the body (off online, where the position belongs to the
  // simulation both phones run and the ragdoll is only drawn)
  constructor(scene) { this.list = []; this.scene = scene; this.drivePos = true; }
  spawn(def, att, point) {
    // the blow that did it (the attacker is still in his move): straight through him, or half sideways for a limb
    // that swings round (a head kick, a slap, a sweep), as the match throws the sparks; how hard, from its damage;
    // high, mid (to the body) or low (to the legs). (Not turned round by a head kick: spun on his planted feet, his
    // legs twisted against the knees' hinges and flew off; the head alone takes the blow's swing)
    // (a throw or a Rage Art: as a blow to the head, its strength from its damage if it has one)
    const h = (att && att.move && att.move.hit) || null, dmg = h && Number.isFinite(h.dmg) ? h.dmg : 16;
    const dir = new THREE.Vector3().subVectors(def.pos, att.pos).setY(0).normalize();
    const side = new THREE.Vector3(dir.z, 0, -dir.x).multiplyScalar(h && Number.isFinite(h.swing) ? h.swing : 0);
    // (knocked out in the air: a juggle's last blow; on the ground he goes over from his feet)
    const airborne = def.pos.y > 0.08;
    const kind = !h || airborne ? 'high' : h.lvl === 'low' ? 'low' : h.lvl === 'mid' ? 'mid' : 'high';
    const strength = THREE.MathUtils.clamp(2.2 + 0.025 * dmg, 2.3, 3.1);
    const rd = new Ragdoll(def, { point: point || def.boneWorld('spine02'), dir: dir.clone().addScaledVector(side, 0.5).normalize(), side, strength, kind }, airborne);
    rd.clampWalk = this.clampWalk || null;
    this.list.push(rd);
    return rd;
  }
  step(dt) { for (const r of this.list) r.step(dt); }
  sync() {
    for (const r of this.list) {
      r.apply();
      // keep the logical position in sync for the camera
      if (this.drivePos) r.f.pos.copy(r.p.pelvis).setY(0);
    }
  }
  freeze() { for (const r of this.list) r.frozen = true; }
  clear() { for (const r of this.list) r.f.ragdoll = null; this.list.length = 0; }
}
