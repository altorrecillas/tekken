// The path of Olsi's guitar in her PUÑETALITY (styles.js olsi.fatal, js/fight/fatality.js OLSI): where it is and how it
// is turned, frame by frame, and where each hand holds it. Shared by the simulation (the hands' grips, fatal.grip,
// sampled from it when styles.js loads) and what is drawn (the guitar itself, and the hands put exactly onto its neck:
// js/fx/guitar.js GuitarHands), so they always agree. No three.js here: plain numbers, the same on every phone.
//
// The move's frame: x her left, y up, z the way she faces, from where she stood as it started (fatalW0); she lunges
// forward gtrStep(t) metres into the swing. The guitar's own frame (js/fx/guitar.js): +Y up the neck to the headstock,
// +Z out of its face, +X its treble side, the origin where the neck leaves the body; a hand holds it on the neck's
// line (x 0, z NECK_Z) at some y of it.
export const GP = {
  dist: 1.2, // between the two as it starts
  out: 46, // it appears in her right hand, behind her hip
  cut: 196, // the hit
  NECK_Z: 0.019,
  // the moment of the hit: the point of the loser's head it lands on (the move's frame, for the reference loser), the
  // way the body is going (the barrel, from her hands along the neck to the body) and the way it is swept
  hit: { at: [-0.085, 1.45, 1.28], D: [-0.1, 0.4, 0.91], E: [0.95, -0.2, 0.25] },
  impact: [-0.162, -0.245, 0], // (js/fx/guitar.js GTR.impact: the corner of the lower bout that lands)
  bat: [0.21, 0.33], // where her right and left hands hold the neck to swing it
  hang: 0.25, // and where her right hand holds it up after
  step: [[0, 0], [176, 0], [186, -0.05], [197, 0.3], [214, 0.32], [236, 0.22]],
};

// ------------------------------------------------------------------ small vector and quaternion maths
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// a rotation (quaternion [x, y, z, w]) from the guitar's axes in the move's frame: its neck (+Y) and its face (+Z,
// made square to the neck)
function frameQ(Y, Zh) {
  Y = norm(Y);
  const X = norm(cross(Y, Zh)), Z = cross(X, Y);
  const m00 = X[0], m01 = Y[0], m02 = Z[0], m10 = X[1], m11 = Y[1], m12 = Z[1], m20 = X[2], m21 = Y[2], m22 = Z[2];
  const tr = m00 + m11 + m22;
  let q;
  if (tr > 0) { const s = 0.5 / Math.sqrt(tr + 1); q = [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s]; }
  else if (m00 > m11 && m00 > m22) { const s = 2 * Math.sqrt(1 + m00 - m11 - m22); q = [0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
  else if (m11 > m22) { const s = 2 * Math.sqrt(1 + m11 - m00 - m22); q = [(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s]; }
  else { const s = 2 * Math.sqrt(1 + m22 - m00 - m11); q = [(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s]; }
  return qn(q);
}
const qn = (q) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qaxis = (ax, ang) => { const a = norm(ax), s = Math.sin(ang / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(ang / 2)]; };
export function qrot(q, v) {
  const [x, y, z, w] = q, ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2];
  return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x];
}
// the shortest turn taking unit vector a onto b
function qfromto(a, b) {
  const c = cross(a, b), d = dot(a, b);
  if (d < -0.9999) return qaxis(Math.abs(a[0]) < 0.9 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0]), Math.PI);
  return qn([c[0], c[1], c[2], 1 + d]);
}

// ------------------------------------------------------------------ the swing: one turn about one axis
// At the hit the guitar lies in the plane it is swept in (its edge leads): its barrel D0, the sweep E0 square to it,
// the axis A = D0 × E0; at angle θ of the sweep the whole guitar is turned θ about A from its pose at the hit
const D0 = norm(GP.hit.D), E0 = norm(sub(GP.hit.E, mul(D0, dot(GP.hit.E, D0)))), A = cross(D0, E0);
// (the guitar's axes at the hit: -Y the barrel, -X the leading (bass) edge, Z = X × Y)
const Q0 = frameQ(mul(D0, -1), cross(mul(E0, -1), mul(D0, -1)));
const sweepQ = (deg) => qmul(qaxis(A, deg * Math.PI / 180), Q0);
// where the hands' middle is at the hit: the corner on the head, back along the guitar
const ANCHOR_BAT = (GP.bat[0] + GP.bat[1]) / 2;
function handsAtHit() {
  const toCorner = qrot(Q0, sub(GP.impact, [0, ANCHOR_BAT, GP.NECK_Z]));
  return sub(GP.hit.at, toCorner);
}
// a turn of the barrel out of the sweep's plane: the guitar's pose at angle deg, its barrel then lifted to D
function liftedQ(deg, D) {
  const q = sweepQ(deg), d = qrot(q, [0, -1, 0]);
  return qmul(qfromto(d, norm(D)), q);
}

// ------------------------------------------------------------------ the keys
// [frame, anchor (the neck's y where `at` is), at (the move's frame), rotation, stop (0: comes to rest there)]
const PLAY_Y = norm([0.88, 0.44, 0.12]), PLAY_Z = [-0.1, 0.22, 0.97];
const playQ = frameQ(PLAY_Y, PLAY_Z);
// (playing: the body's middle in front of her belly, a little to her right)
const PLAY_BODY = [-0.05, 0.98, 0.275];
const playAt = (a, dy = 0, dz = 0) => add(add(PLAY_BODY, qrot(playQ, [0, a + 0.18, 0])), [0, dy, dz]);
const HIT_H = handsAtHit();
const KEYS = [
  // behind her right hip, hanging from her hand by the neck's heel
  [GP.out - 2, 0.17, [-0.26, 0.86, -0.17], frameQ([0, 1, 0], [-1, 0, 0]), 0],
  // brought forward: it swings after her hand, turning over into her arms
  [52, 0.17, [-0.28, 0.95, 0.02], frameQ([0, 0.93, 0.36], [-1, 0, 0])],
  [58, 0.17, [-0.2, 1.04, 0.2], frameQ([0.25, 0.75, -0.6], [-0.75, 0.25, 0.6])],
  [64, 0.17, add(playAt(0.17), [0.02, 0.04, 0.03]), frameQ([0.8, 0.5, 0.2], [-0.25, 0.3, 0.92])],
  // played: it moves with her body (the strums, the chords, her head banging)
  [70, 0.17, playAt(0.17), playQ, 0],
  [104, 0.17, playAt(0.17, -0.005), playQ],
  [128, 0.17, playAt(0.17, 0.01), playQ],
  [134, 0.17, playAt(0.17, -0.025, 0.01), frameQ([0.86, 0.48, 0.12], PLAY_Z)],
  [140, 0.17, playAt(0.17, 0.005), playQ],
  [146, 0.17, playAt(0.17, -0.025, 0.01), frameQ([0.86, 0.48, 0.12], PLAY_Z)],
  [152, 0.17, playAt(0.17), playQ, 0],
  // her right hand on the neck too: up it comes and over her right shoulder, the body up behind it (the hands kept
  // clear of her face, out over her right shoulder: the arms' reach measured with tools/guitarprobe.mjs)
  // (first pulled out off her belly, then the body swung up round her right side: never across her)
  [158, ANCHOR_BAT, [0.06, 1.1, 0.42], frameQ([0.9, 0.32, -0.2], [-0.05, 0.25, 0.97])],
  [165, ANCHOR_BAT, [-0.12, 1.22, 0.38], frameQ([0.94, -0.28, -0.2], [0.1, -0.2, 0.97])],
  [172, ANCHOR_BAT, [-0.26, 1.33, 0.12], liftedQ(-130, [-0.25, 0.8, -0.55])],
  // cocked: back and up a little more
  [182, ANCHOR_BAT, [-0.31, 1.36, 0.02], liftedQ(-135, [-0.3, 0.76, -0.58]), 0],
  // down into the swing's plane behind her and round: the hit
  [188, ANCHOR_BAT, [-0.3, 1.26, 0.14], sweepQ(-110)],
  [191, ANCHOR_BAT, [-0.22, 1.24, 0.38], sweepQ(-65)],
  [194, ANCHOR_BAT, [-0.13, 1.25, 0.62], sweepQ(-28)],
  [GP.cut, ANCHOR_BAT, HIT_H, sweepQ(0)],
  // through (slowed by what it hit), round and low to her left, the arms out
  [200, ANCHOR_BAT, add(HIT_H, [0.2, -0.06, 0.04]), sweepQ(34)],
  [206, ANCHOR_BAT, add(HIT_H, [0.42, -0.2, -0.08]), sweepQ(66)],
  [216, ANCHOR_BAT, add(HIT_H, [0.52, -0.36, -0.3]), liftedQ(90, [0.85, -0.5, 0.05]), 0],
  // tossed up out in front of her (clear of her left arm) by her left hand, turning upright in the air: her right
  // hand, waiting up there, catches it by the neck
  [224, GP.hang, [0.2, 1.08, 0.62], frameQ([-0.55, 0.82, 0.15], [-0.3, -0.4, 0.86])],
  [230, GP.hang, [0.0, 1.45, 0.72], frameQ([-0.15, 0.98, 0.12], [0.15, -0.2, 0.97])],
  // in her right hand only (it has taken hold again, the index finger up the neck), held up and out before her,
  // hanging: she looks at it dripping (her lunge's step is in these: she stays where it took her)
  [238, GP.hang, [-0.1, 1.54, 0.66], frameQ([0.03, 1, 0.04], [0.45, 0, 0.9])],
  [262, GP.hang, [-0.11, 1.56, 0.66], frameQ([-0.02, 1, 0.06], [0.4, 0, 0.92])],
  [290, GP.hang, [-0.1, 1.55, 0.67], frameQ([0.02, 1, 0.03], [0.45, 0, 0.9]), 0],
  [304, GP.hang, [-0.26, 1.2, 0.52], frameQ([-0.03, 1, 0.05], [-0.5, 0, 0.87])],
  // down by her side, away from her leg, still dripping
  [318, GP.hang, [-0.31, 0.93, 0.3], frameQ([-0.05, 1, 0.05], [-0.97, 0, 0.25])],
  [330, GP.hang, [-0.31, 0.95, 0.3], frameQ([-0.05, 1, 0.02], [-0.97, 0, 0.25]), 0],
];
// (keep each key's turn on the same side as the one before: a quaternion and its negative are the same turn)
for (let i = 1; i < KEYS.length; i++) { const a = KEYS[i - 1][3], b = KEYS[i][3]; if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0) KEYS[i][3] = b.map((x) => -x); }

// a value through the keys: a Hermite curve in time, Catmull-Rom tangents, none at a stop key and at both ends
function through(get, n, t) {
  const K = KEYS, N = K.length;
  if (t <= K[0][0]) return get(0);
  if (t >= K[N - 1][0]) return get(N - 1);
  let i = 0;
  while (i < N - 2 && t > K[i + 1][0]) i++;
  const tan = (j) => {
    if (j <= 0 || j >= N - 1 || K[j][4] === 0) return null;
    const a = get(j - 1), b = get(j + 1), h = K[j + 1][0] - K[j - 1][0];
    return a.map((x, c) => (b[c] - x) / h);
  };
  const h = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / h, u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  const p0 = get(i), p1 = get(i + 1), m0 = tan(i), m1 = tan(i + 1);
  return p0.map((x, c) => h00 * x + h10 * h * (m0 ? m0[c] : 0) + h01 * p1[c] + h11 * h * (m1 ? m1[c] : 0));
}

// her lunge (fatal.move is built from it: the same numbers)
export function gtrStep(t) {
  const K = GP.step;
  for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * ss(K[i - 1][0], K[i][0], t);
  return K[K.length - 1][1];
}
export const GTR_MOVE = GP.step;

// the guitar at frame t (may be between frames): its origin [x, y, z] in the move's frame, its turn (quaternion)
export function gtrState(t) {
  const q = qn(through((j) => KEYS[j][3], 4, t));
  const at = through((j) => KEYS[j][2], 3, t), a = through((j) => [KEYS[j][1]], 1, t)[0];
  return { o: sub(at, qrot(q, [0, a, GP.NECK_Z])), q };
}
// a point of the guitar (its own metres) in the move's frame at frame t
export function gtrPoint(t, p, S = gtrState(t)) { return add(S.o, qrot(S.q, p)); }

// ------------------------------------------------------------------ the hands
// Each hand's holds: [from, to, kind, ...]: 'neck' [y, side] the fist round the neck at y (side +1: the index finger
// towards the headstock, -1 towards the body); 'strum' the right hand over the strings, picking (its wrist: below).
// Eased on over the first `ease` frames, off over the last
const HOLDS = {
  R: [[GP.out, 64, 'neck', 0.17, 1, 2], [66, 152, 'strum', 0, 0, 4], [155, 216, 'neck', GP.bat[0], -1, 3], [227, 342, 'neck', GP.hang, 1, 4]],
  L: [[58, 158, 'neck', 0.27, 1, 3], [160, 221, 'neck', GP.bat[1], -1, 3]],
};
// the strums: [frame of the downstroke's end, strength]; the hand goes up again between them
export const STRUMS = [[80, 1], [92, 0.9], [104, 1], [110, 0.6], [116, 1], [128, 1.1]];
// the fretting hand's place along the neck (the chords: E5 by the nut, G5 at the third fret, A5 at the fifth)
const FRET_Y = [[58, 0.31], [111, 0.31], [114, 0.285], [121, 0.285], [124, 0.26], [152, 0.26]];
function fretY(t) { for (let i = 1; i < FRET_Y.length; i++) if (t <= FRET_Y[i][0]) return FRET_Y[i - 1][1] + (FRET_Y[i][1] - FRET_Y[i - 1][1]) * ss(FRET_Y[i - 1][0], FRET_Y[i][0], t); return FRET_Y[FRET_Y.length - 1][1]; }
// the picking hand across the strings (its wrist, in the guitar's metres): down fast through them, up slower
function strumX(t) {
  let x = -0.03;
  for (const [f, k] of STRUMS) {
    const d = t - f;
    if (d >= -4 && d <= 0) x = -0.045 + 0.09 * k * ss(-4, 0, d);
    else if (d > 0 && d <= 9) x = -0.045 + 0.09 * k * (1 - ss(0, 9, d));
  }
  return x;
}
const STRUM_WRIST = (t) => [strumX(t) - 0.035, -0.17, 0.115];
// the holds at frame t: per hand { kind, y, side, w } (null if that hand is free); near: the nearest hold even when
// that hand is free (with w 0: where it will take hold, or let go)
export function gtrHolds(t, near = false) {
  const out = { L: null, R: null };
  for (const s of ['L', 'R']) {
    let best = null, bd = Infinity;
    for (const H of HOLDS[s]) {
      const [a, b, kind, y, side, ease] = H;
      const dd = t < a ? a - t : t > b ? t - b : 0;
      if (dd > bd || (!near && dd > 0)) continue;
      const tt = Math.min(b, Math.max(a, t));
      const w = dd > 0 ? 0 : Math.min(ss(a, a + ease, t), 1 - ss(b - ease, b, t));
      if (dd < bd || w > best.w) { best = { kind, y: kind === 'neck' && s === 'L' && a < 100 ? fretY(tt) : y, side, w, tt }; bd = dd; }
    }
    out[s] = best && (near || best.w > 0) ? best : null;
  }
  return out;
}
// where a hand's wrist should be (the move's frame): for the strum its own point; on the neck, the neck's point less
// the fist (the wrist sits some 7 cm back from where the fist closes, towards the shoulder: an estimate, the drawing
// puts the fist exactly on: js/fx/guitar.js GuitarHands)
const SHOULDER = { L: [0.165, 1.36, 0.03], R: [-0.165, 1.36, 0.03] };
export function gtrWrist(t, s, h, S = gtrState(t)) {
  if (h.kind === 'strum') return gtrPoint(t, STRUM_WRIST(h.tt ?? t), S);
  const p = gtrPoint(t, [0, h.y, GP.NECK_Z], S), sh = add(SHOULDER[s], [0, 0, gtrStep(t)]);
  return add(p, mul(norm(sub(sh, p)), 0.065));
}
// the same for the drawing: the neck's point and the way the index finger's side points along it (world-free: the
// move's frame), or the strumming wrist
export function gtrHandTargets(t, S = gtrState(t)) {
  const H = gtrHolds(t), out = {};
  for (const s of ['L', 'R']) {
    const h = H[s];
    if (!h) { out[s] = null; continue; }
    if (h.kind === 'strum') out[s] = { wrist: gtrPoint(t, STRUM_WRIST(t), S), w: h.w };
    else out[s] = { p: gtrPoint(t, [0, h.y, GP.NECK_Z], S), axis: qrot(S.q, [0, h.side, 0]), w: h.w };
  }
  return out;
}
// the grips for the simulation (styles.js fatal.grip): her own axes (the move's frame less her lunge), every 2 frames.
// Rounded (r4, a tenth of a millimetre): they come out of sines and cosines, whose last digit is not the same on
// every browser, and both phones of an online fight must hold the very same numbers (js/net/config.js compares them).
const r4 = (x) => Math.round(x * 1e4) / 1e4;
export function gtrGrips() {
  const G = { L: [], R: [] };
  for (let t = GP.out - 2; t <= 342; t += 2) {
    const H = gtrHolds(t, true), st = gtrStep(t);
    for (const s of ['L', 'R']) {
      // (a free hand: where its next or last hold is, weight 0, so that the weight's ramp has the right place to go)
      const h = H[s], tt = h.tt, S = gtrState(tt);
      const p = gtrWrist(tt, s, h, S);
      G[s].push([t, r4(p[0]), r4(p[1]), r4(p[2] - st), r4(h.w)]);
    }
  }
  return G;
}
// the hit, for the drawing and the probes: where the corner is at frame t (the move's frame)
export const gtrCorner = (t) => gtrPoint(t, GP.impact);
