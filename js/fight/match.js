// Match: runs the fixed-step fight simulation, hit resolution, round flow and events.
import * as THREE from 'three';
import { Fighter, FPS } from './fighter.js';
import { B1, B2, B3, B4 } from './input.js';
import { THROWS } from './throws.js';
import { newStats, newPlay, newBest, playScore, PF } from './stats.js';

const _h1 = new THREE.Vector3(), _h2 = new THREE.Vector3();
// (the parts of a body that a wall stops, Match.separate)
const WALL_BONES = ['head', 'spine04', 'lowerleg01.L', 'lowerleg01.R', 'foot.L', 'foot.R'];
// (blows struck with the body itself: the pushbox lets the bodies meet while they land, Match.separate)
const BODY_BLOWS = new Set(['chest', 'shoulderL', 'shoulderR']);
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

const _l1 = new THREE.Vector3(), _l2 = new THREE.Vector3(), _l3 = new THREE.Vector3(), _l4 = new THREE.Vector3();
const _s1 = new THREE.Vector3(), _s2 = new THREE.Vector3(), _s3 = new THREE.Vector3();
const LEG_PAIRS = [[['upperleg01.', 'lowerleg01.'], ['upperleg01.', 'lowerleg01.'], 'thigh.', 'thigh.'],
  [['lowerleg01.', 'foot.'], ['lowerleg01.', 'foot.'], 'shin.', 'shin.'],
  [['upperleg01.', 'lowerleg01.'], ['lowerleg01.', 'foot.'], 'thigh.', 'shin.'],
  [['lowerleg01.', 'foot.'], ['upperleg01.', 'lowerleg01.'], 'shin.', 'thigh.']];
// distance between segments p0p1 and q0q1
function segSegDist(p0, p1, q0, q1) {
  const d1 = _s1.subVectors(p1, p0), d2 = _s2.subVectors(q1, q0), r = _s3.subVectors(p0, q0);
  const a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r);
  let s, t;
  const c = d1.dot(r), b = d1.dot(d2), den = a * e - b * b;
  s = den > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
  t = e > 1e-9 ? (b * s + f) / e : 0;
  if (t < 0) { t = 0; s = a > 1e-9 ? Math.min(1, Math.max(0, -c / a)) : 0; }
  else if (t > 1) { t = 1; s = a > 1e-9 ? Math.min(1, Math.max(0, (b - c) / a)) : 0; }
  const px = p0.x + d1.x * s - (q0.x + d2.x * t), py = p0.y + d1.y * s - (q0.y + d2.y * t), pz = p0.z + d1.z * s - (q0.z + d2.z * t);
  return Math.hypot(px, py, pz);
}

function segPointDist(a, b, p) {
  const ab = _v.subVectors(b, a);
  const t = Math.max(0, Math.min(1, _w.subVectors(p, a).dot(ab) / Math.max(1e-9, ab.lengthSq())));
  return _w.copy(a).addScaledVector(ab, t).distanceTo(p);
}

// speed of the simulation in slow motion (KO, Rage Art)
export const SLOWMO = 0.28;
const _r = new THREE.Vector3();

// frames into a fighter's shot of the presentation when he says his line
const INTRO_LINE = 14;
// frames into the win screen from which the winner can finish the loser (PUÑETALITY)
export const FATAL_FROM = 24;

export class Match {
  constructor(game, chars, ids, opts = {}) {
    this.game = game;
    this.fx = game.fx;
    this.hud = game.hud;
    this.camera = game.camCtl;
    this.audio = game.audio;
    this.opts = { rounds: 2, time: 60, ...opts };
    // det (online): the fight depends on nothing but the inputs, as both phones run it and must get exactly the
    // same. It keeps its own side view (the direction the camera looks across the fighters, which turns the
    // screen's left / right into back / forward and sets the sidestep side; the camera follows it) instead of
    // reading the camera each phone draws with, and counts slow motion in simulation frames instead of seconds
    this.det = !!opts.det;
    this.viewN = new THREE.Vector3(0, 0, 1);
    // cosmetic chances (which voice line) and delayed announcements: the online session replays both exactly
    this.crand = Math.random;
    this.later = (ms, fn) => setTimeout(fn, ms);
    this.fighters = [new Fighter(this, 0, chars[0], ids[0]), new Fighter(this, 1, chars[1], ids[1])];
    // (drawn only: a fighter saying his line opens his mouth with it, see Fighter.syncRender)
    for (const f of this.fighters) f.talk = () => this.audio?.talkLevel?.(f.id) || 0;
    this.wins = [0, 0];
    this.round = 0;
    this.phase = 'none';
    this.pt = 0;
    this.hitstop = 0;
    this.timeScale = 1;
    this.slowmo = 0;
    this.timer = this.opts.time;
    this.frame = 0;
    this.events = [];
    this.arenaR = game.stage?.arenaRadius || 7;
    this.training = !!opts.training;
    // the tallies of the match and its best play (js/fight/stats.js)
    this.stats = [newStats(), newStats()];
    this.play = [newPlay(), newPlay()];
    this.best = newBest();
    // which fighters a person plays (the CPU never finishes with a PUÑETALITY): set by the game once the controllers
    // are known; online and in replays both are
    this.humans = [true, true];
  }

  // -------------------------------------------------------------- tallies and the play of the match
  // a blow of a play by att (start: the frame its first move started)
  notePlay(att, dmg, flags, start) {
    const P = this.play[att.index];
    if (!P.on) { P.on = 1; P.f0 = Math.max(0, start); P.hits = 0; P.dmg = 0; P.flags = 0; P.round = this.round; }
    P.f1 = this.frame; P.hits++; P.dmg += dmg; P.flags |= flags;
  }
  // a play is over once its victim is back on his feet (a knockout keeps it open until the round is over); the best
  // so far is kept (seq tells the recorder there is a new one)
  closePlays(force = false) {
    for (const att of this.fighters) {
      const P = this.play[att.index];
      if (!P.on) continue;
      if (!force && (att.opp.comboHits > 0 || (P.flags & PF.KO) || this.frame - P.f1 < 20 || this.throwLock || this.rageLock)) continue;
      P.on = 0;
      const sc = playScore(P), B = this.best;
      if (sc > B.score) { B.score = sc; B.att = att.index; B.f0 = P.f0; B.f1 = P.f1; B.hits = P.hits; B.dmg = P.dmg; B.flags = P.flags; B.round = P.round; B.seq++; }
    }
  }
  tally(att, def, dmg) {
    const S = this.stats[att.index];
    S.hits++; S.dmg += dmg;
    if (def.comboHits > S.combo) S.combo = def.comboHits;
    if (def.comboDmg > S.comboDmg) S.comboDmg = def.comboDmg;
    return S;
  }

  // -------------------------------------------------------------- helpers used by fighters
  screenForward(f) {
    // +1 if pressing "right" moves f towards the opponent
    const right = this.det ? _r.set(this.viewN.z, 0, -this.viewN.x) : this.camera.right();
    const d = _v.subVectors(f.opp.pos, f.pos);
    return d.dot(right) >= 0 ? 1 : -1;
  }
  sideSign(f) {
    // sidestep dir +1 = into the screen (away from the camera)
    const ax = f.axis(new THREE.Vector3());
    const perp = new THREE.Vector3(-ax.z, 0, ax.x);
    return perp.dot(this.det ? _r.copy(this.viewN).negate() : this.camera.forwardFlat()) >= 0 ? 1 : -1;
  }
  // det: the side the camera watches from, perpendicular to the fighters' axis, turning as they circle round (the
  // camera's own rule, at the simulation's fixed step)
  stepView() {
    const [a, b] = this.fighters, n = this.viewN;
    const ax = b.pos.x - a.pos.x, az = b.pos.z - a.pos.z, l = Math.hypot(ax, az);
    if (l < 1e-3) return;
    let nx = -az / l, nz = ax / l;
    if (nx * n.x + nz * n.z < 0) { nx = -nx; nz = -nz; }
    const k = 1 - Math.exp(-4 / FPS);
    n.x += (nx - n.x) * k; n.z += (nz - n.z) * k; n.y = 0;
    n.normalize();
  }
  // how fast the simulation runs against real time (the screen's frames and, online, the session's): slow motion after
  // a knockout or a Rage Art, and the PUÑETALITY's own (a slow sweep of the sword through the body). It depends on the
  // simulation's state only, so both phones slow down on the same frames
  timeRate() {
    if (this.phase === 'fatal') {
      const F = this.fighters[this.fatalBy | 0]?.style.fatal;
      // (one window [ramp from, full from, full until, back by, speed], or a list of them)
      const L = F?.slow ? (Array.isArray(F.slow[0]) ? F.slow : [F.slow]) : [];
      let r = 1;
      for (const S of L) {
        const t = this.pt;
        if (t <= S[0] || t >= S[3]) continue;
        const k = t < S[1] ? (t - S[0]) / (S[1] - S[0]) : t > S[2] ? 1 - (t - S[2]) / (S[3] - S[2]) : 1;
        const e = k * k * (3 - 2 * k);
        r = Math.min(r, 1 + (S[4] - 1) * e);
      }
      return r;
    }
    return this.slowmo > 0 ? SLOWMO : 1;
  }
  sfx(name, f, p) { this.audio?.play(name, p || f?.pos); }
  onMoveStart(f, m) {
    if (m.sfxStart) this.sfx(m.sfxStart, f);
    // (heavy blows trail their fist or foot; every kick, light ones too, sweeps its shin: js/fx/fx.js SweepTrail)
    const kickLimb = m.hit && /^(foot|knee)/.test(m.hit.limb);
    if (m.hit && (m.hit.dmg >= 13 || kickLimb) && this.fx.trail) {
      const bone = { handL: 'wrist.L', handR: 'wrist.R', footL: 'foot.L', footR: 'foot.R', kneeR: 'lowerleg01.R', kneeL: 'lowerleg01.L', forearmR: 'lowerarm02.R', forearmL: 'lowerarm02.L' }[m.hit.limb];
      // (a kick's sweep only over the last frames of its whip: from further back it took in the lift off the floor)
      const lead = 4;
      if (bone) f.pendingTrail = { bone, at: Math.max(0, m.hit.f[0] - lead), dur: (m.hit.f[1] - Math.max(0, m.hit.f[0] - lead) + 3) / 60, move: m };
      else f.pendingTrail = null;
    } else f.pendingTrail = null;
    // the limb's swish a few frames before it can land (a blow cut short never swishes)
    f.pendingWhoosh = m.hit ? { at: Math.max(0, m.hit.f[0] - 5), move: m } : null;
    f.voiceT = (f.voiceT || 0) - 1;
    if (m.hit && m.hit.dmg >= 16 && this.crand() < 0.55) this.audio?.voice(f, 'attack');
  }
  onLand(f, ko) {
    this.events.push({ t: 'land', f, ko });
    // a big knockdown cracks the floor under him (js/fx/impacts.js; the stage's own floor colours it)
    if (f.slamPow >= 20) { const b = f.boneWorld('spine03', _h1); this.events.push({ t: 'crack', f, power: Math.min(1.6, f.slamPow / 24), pos: new THREE.Vector3(b.x, 0, b.z) }); this.lastCrackFrame = this.frame; }
    f.slamPow = 0;
    this.fx.dust(f.pos, ko ? 1.6 : 1.1);
    this.camera.shake(ko ? 0.5 : 0.28);
    this.sfx('bodyfall', f);
  }

  // -------------------------------------------------------------- round flow
  startRound() {
    this.round++;
    const [a, b] = this.fighters;
    for (const f of this.fighters) { f.reset(); f.hp = f.maxHp * (this.hpScale || 1); f.ko = false; }
    // (SUPERVIVENCIA: the health left from the last fight, opts.hpStart [fraction, fraction], for the first round)
    if (this.opts.hpStart && this.round === 1) this.fighters.forEach((f, i) => { f.hp = Math.max(1, Math.round(f.hp * Math.min(1, this.opts.hpStart[i] ?? 1))); });
    // (startX: captures only, index.html?startx=: the fight started off-centre, next to a wall)
    a.pos.set(-1.25 + (this.startX || 0), 0, this.startZ || 0); b.pos.set(1.25 + (this.startX || 0), 0, this.startZ || 0);
    a.yaw = Math.PI / 2; b.yaw = -Math.PI / 2;
    for (const f of this.fighters) { f.prevPos.copy(f.pos); f.prevYaw = f.yaw; f.snapPose = true; f.play('idle', 1); f.animate(); f.prevPose.set(f.pose); }
    this.timer = this.opts.time;
    this.hitstop = 0; this.slowmo = 0; this.timeScale = 1;
    this.phase = 'ready'; this.pt = 0;
    this.hud.roundStart(this.round, this.wins, this.fighters);
    this.camera.setMode('fight', true);
    this.game.ragdolls?.clear?.();
    this.game.impacts?.clear?.();
  }

  // the presentation: the camera on each fighter in turn, his name and title, and his line (styles.js introSay, said
  // INTRO_LINE frames into his shot; the shot lasts until his voice has ended, introLen). A button skips it
  startIntro() {
    const [a, b] = this.fighters;
    a.pos.set(-1.4, 0, 0); b.pos.set(1.4, 0, 0);
    a.yaw = Math.PI / 2; b.yaw = -Math.PI / 2;
    for (const f of this.fighters) { f.reset(); f.setState('intro'); f.snapPose = true; f.play('intro', 1); f.prevPos.copy(f.pos); f.prevYaw = f.yaw; }
    const shot = (f) => Math.max(100, INTRO_LINE + (f.style.introLen || 0) + 22);
    this.introCut = shot(a); this.introEnd = this.introCut + shot(b);
    // the second fighter performs while the camera is on him: the cut lands mid-gesture
    b.cf = -(this.introCut - 12);
    this.phase = 'intro'; this.pt = 0;
    this.camera.setMode('intro', true);
    this.hud.hideAll();
  }

  // one fixed simulation step
  step() {
    this.frame++;
    this.pt++;
    const [a, b] = this.fighters;
    if (this.det) {
      this.stepView();
      // slow motion lasts as many simulation frames as the seconds it is set to take at SLOWMO speed
      if (this.slowmo > 0) this.slowmo = Math.max(0, this.slowmo - 1 / (FPS * SLOWMO));
    }
    if (this.phase === 'intro') {
      for (const f of this.fighters) { f.readInput(); f.prevPos.copy(f.pos); f.prevYaw = f.yaw; f.animate(); }
      const skip = a.inp.pressed || b.inp.pressed, cut = this.introCut || 100;
      if (this.pt === 1) this.hud.introNames(this.fighters, 0);
      if (this.pt === cut + 1) this.hud.introNames(this.fighters, 1);
      for (const [f, at] of [[a, INTRO_LINE], [b, cut + INTRO_LINE]]) {
        if (this.pt === at && f.style.introSay) { this.audio?.line?.(f, 'intro'); this.hud.introLine?.(f.index, f.style.introSay); }
      }
      if (this.pt > (this.introEnd || 220) || (skip && this.pt > 20)) { this.audio?.hush?.(); this.startRound(); }
      return;
    }
    if (this.hitstop > 0) {
      this.hitstop--;
      for (const f of this.fighters) {
        f.readInput(); // buffer presses during hitstop
        f.prevPos.copy(f.pos); f.prevYaw = f.yaw; f.prevPose.set(f.pose);
      }
      return;
    }
    if (this.phase === 'ready') {
      for (const f of this.fighters) { f.readInput(); f.physics(); f.animate(); f.inp.pressed = 0; f.pending = 0; }
      if (this.pt === 1) {
        this.hud.announce(this.round === 3 ? 'RONDA FINAL' : `RONDA ${this.round}`, 'round'); this.audio?.announce(this.round === 3 ? 'final' : 'round' + Math.min(5, this.round));
        // (both fighters a round from winning: the stage's angrier track comes in; heard only, the simulation never
        // depends on it)
        const need = this.opts.rounds;
        if (!this.training && need > 1 && this.wins[0] >= need - 1 && this.wins[1] >= need - 1) this.audio?.finalRound?.();
      }
      if (this.pt === 80) { this.hud.announce('¡A LUCHAR!', 'fight'); this.audio?.announce('fight'); }
      if (this.pt >= 100) { this.phase = 'fight'; this.pt = 0; }
      return;
    }
    if (this.phase === 'fight' || this.phase === 'ko' || this.phase === 'end') {
      for (const f of this.fighters) {
        f.readInput();
        if (this.phase !== 'fight' && !f.ko) { f.inp.pressed = 0; f.pending = 0; f.inp.fwd = 0; f.inp.up = 0; f.inp.d = 5; }
      }
      for (const f of this.fighters) if (!f.ragdoll) f.think();
      for (const f of this.fighters) if (!f.ragdoll) f.physics();
      this.separate();
      for (const f of this.fighters) if (!f.ragdoll) f.animate();
      for (const f of this.fighters) {
        const pt = f.pendingTrail;
        if (pt && f.state === 'move' && f.move === pt.move && f.mf >= pt.at) { this.fx.trail?.(f, { bone: pt.bone, power: Math.min(1.25, Math.max(0.5, (pt.move.hit?.dmg || 12) / 16)) }, pt.dur); f.pendingTrail = null; }
        const pw = f.pendingWhoosh;
        if (pw && f.state === 'move' && f.move === pw.move && f.mf >= pw.at) {
          this.audio?.whoosh(pw.move.sfx, f.stats.power, f.pos); f.pendingWhoosh = null;
          // a big kick pivots hard on the support foot: a scuff of dust off the floor under it
          const H = pw.move.hit, kk = H && /^foot/.test(H.limb) && H.dmg >= 16 && !pw.move.airborne;
          if (kk) { const sup = H.limb === 'footR' ? 'L' : 'R', p = f.boneWorld('foot.' + sup); if (p.y < 0.2) this.fx.dust?.(p.setY(0), 0.45); }
        }
      }
      for (const f of this.fighters) { if (!f.ragdoll) f.hurtVolumes(); if (f.invuln > 0) f.invuln--; }
      if (this.phase === 'fight') {
        this.checkHit(a); this.checkHit(b);
        this.checkThrowLock();
        this.stepRageArt();
        this.updateRage();
      }
      if (this.phase === 'fight' && !this.training) {
        // (CONTRARRELOJ: the time spent fighting, the clock of the run)
        this.fightFrames = (this.fightFrames || 0) + 1;
        if (this.frame % FPS === 0 && this.timer > 0) {
          this.timer--;
          if (this.timer <= 0) this.endRound(a.hp / a.maxHp === b.hp / b.maxHp ? -1 : (a.hp / a.maxHp > b.hp / b.maxHp ? 0 : 1), 'time');
        }
      }
      if (this.training) {
        for (const f of this.fighters) if (f.hp < f.maxHp && f.state === 'idle' && f.sf > 60) f.hp = Math.min(f.maxHp, f.hp + 2);
      }
      this.closePlays();
      if (this.phase === 'ko') {
        if (this.pt === 3) this.hud.announce('K.O.', 'ko');
        // the one still standing, if the round cost him a lot: bent over, hands on his knees, getting his breath back
        if (this.pt === 70) for (const f of this.fighters) if (!f.ko && !f.ragdoll && f.hp < f.maxHp * 0.4 && ['idle', 'walkF', 'walkB', 'crouch', 'guard'].includes(f.state)) { f.setState('tired'); f.play('tired', 14); }
        if (this.pt > 200) this.afterRound();
      }
      if (this.phase === 'end') {
        if (this.pt > 150) this.afterRound();
      }
      this.hud.update(this);
    }
    if (this.phase === 'fatal') { this.stepFatal(); return; }
    if (this.phase === 'matchEnd') {
      for (const f of this.fighters) { f.readInput(); if (f.ragdoll) continue; f.prevPos.copy(f.pos); f.prevYaw = f.yaw; f.animate(); }
      // the PUÑETALITY: the winner (a person, with one of his own) holds up and presses a button, or taps it on the
      // screen (the game presses it for him: it is an input like any other, recorded, sent to the other phone online)
      const Wf = this.fighters[this.winner];
      if (!this.endSent && this.pt > FATAL_FROM && this.canFatal(Wf) && Wf.inp.up > 0 && (Wf.inp.pressed & (B1 | B2 | B3 | B4))) { this.startFatal(); return; }
      // the winner says his line on its frame of his win pose (styles.js: say, sayAt), its subtitle with it; a button
      // ends the win screen once it has been said
      const W = this.fighters[this.winner]?.style || {}, sayAt = W.sayAt || 80;
      // the CPU beat a person: once its line has been said, it finishes him off with its own PUÑETALITY (cpuFatal: set
      // by the game, with them switched on; cpu: who is played by the computer). Before a button can end the screen
      if (!this.endSent && this.cpuFatal && this.cpu?.[this.winner] && !this.cpu?.[1 - this.winner] && Wf?.style.fatal && !this.training
        && this.pt === Math.max(FATAL_FROM + 20, W.say ? sayAt + (W.sayLen || 120) : 70)) { this.startFatal(); return; }
      if (W.say && this.pt === sayAt) { this.audio?.say?.(this.fighters[this.winner]); this.hud.say?.(this.fighters[this.winner]); }
      const minT = W.say ? sayAt + (W.sayLen || 120) : 60;
      // (once: this runs every frame of the win screen)
      if (!this.endSent && this.pt > 60 && ((this.pt > minT && (a.inp.pressed || b.inp.pressed)) || this.pt > Math.max(420, minT + 60))) { this.endSent = true; this.game.onMatchEnd(this); }
    }
  }

  // ------------------------------------------------------------------ PUÑETALITY
  // whether f can finish the loser now (the win screen of a match he won, played by a person, a finishing move of his)
  canFatal(f) { return !!f && !this.training && !!f.style.fatal && this.humans[f.index] !== false && this.phase === 'matchEnd' && this.winner === f.index; }
  // the finishing move starts: both fighters stood up face to face at the move's distance in the middle of the stage
  // (the cut to it is behind a moment of black: js/fight/fatality.js draws it), the loser dazed
  startFatal() {
    const W = this.fighters[this.winner], L = W.opp, F = W.style.fatal;
    this.game.ragdolls?.clear?.();
    const side = W.pos.x <= L.pos.x ? -1 : 1;
    for (const f of this.fighters) { f.reset(); f.ragdoll = null; f.snapPose = true; f.snapSmooth = true; }
    W.pos.set(side * F.dist / 2, 0, 0); L.pos.set(-side * F.dist / 2, 0, 0);
    W.yaw = side < 0 ? Math.PI / 2 : -Math.PI / 2; L.yaw = -W.yaw;
    W.setState('fatal'); W.play('fatal', 1); W.fatalGrip = null;
    // (where they stood as it started: what fatal.move and fatal.fling count from)
    this.fatalW0 = W.pos.clone(); this.fatalL0 = L.pos.clone(); L.fatalFloor = undefined; W.fatalFloor = undefined;
    L.setState('fatalV'); L.play('fatalDaze', 1);
    for (const f of this.fighters) { f.prevPos.copy(f.pos); f.prevYaw = f.yaw; f.animate(); f.prevPose.set(f.pose); }
    this.phase = 'fatal'; this.pt = 0; this.fatalBy = W.index;
    this.hitstop = 0; this.slowmo = 0;
    this.events.push({ t: 'fatal', att: W, def: L });
    this.camera.setMode('fatal', true, W);
    this.hud.hideBars?.();
    this.hud.fatalStart?.();
  }
  // a frame of it: the winner plays his move to the end, the loser is dazed, then afraid, and once cut no longer moves
  // (what is drawn of him from then on is the two halves of js/fx/splitbody.js); a button ends it once its name is up
  stepFatal() {
    const W = this.fighters[this.fatalBy | 0], L = W.opp, F = W.style.fatal;
    for (const f of this.fighters) f.readInput();
    // (the loser's clips on their frames: styles.js fatal.victim, [frame, clip, blend]; still: the frame from which he
    // no longer moves, when he is drawn by something else, cut in two)
    for (const [at, clip, bl] of F.victim || [[F.fear, 'fatalFear', 10]]) if (this.pt === at) L.play(clip, bl);
    // (the winner's own clips on their frames, if his move has more than one: fatal.winner, [frame, clip, blend])
    for (const [at, clip, bl] of F.winner || []) if (this.pt === at) W.play(clip, bl);
    for (const f of this.fighters) {
      if (f === L && F.still != null && this.pt > F.still) continue;
      f.prevPos.copy(f.pos); f.prevYaw = f.yaw;
      if (f === W && F.orbit) this.fatalOrbit(W, L, F);
      if (f === W && F.move) this.fatalMove(W, F);
      if (f === L && F.fling) this.fatalFling(W, L, F);
      if (f === L && F.spin) this.fatalSpin(L, F);
      if (f === W && F.ride) this.fatalRide(W, F);
      if (f === W) W.fatalGrip = F.grip ? this.fatalGripAt(F.grip) : null;
      f.animate();
    }
    if (!this.endSent && (this.pt >= F.len || (this.pt > F.title + 60 && (W.inp.pressed || L.inp.pressed)))) { this.endSent = true; this.game.onMatchEnd(this); }
  }

  // the winner's own steps in a move (styles.js fatal.move: [frame, metres] keys along the way he faces, from where the
  // move put him), and the loser thrown through the air (fatal.fling {from, to, dist, h, yEnd, floor}: back along the
  // way the winner faces, dist metres, h over the line between, landing at height yEnd; from `from` on, his floor is
  // `floor`, a pit's bottom). Both from the frame alone: nothing new to keep for a rewind
  fatalMove(W, F) {
    const K = F.move, t = this.pt;
    if (!this.fatalW0) return;
    let d = K[0][1];
    for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const k = (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); const e = k * k * (3 - 2 * k); d = K[i - 1][1] + (K[i][1] - K[i - 1][1]) * (K[i][2] === 'lin' ? k : e); break; } else d = K[i][1];
    const y = W.yaw;
    W.pos.set(this.fatalW0.x + Math.sin(y) * d, 0, this.fatalW0.z + Math.cos(y) * d);
  }
  fatalFling(W, L, F) {
    const G = F.fling, t = this.pt;
    if (!this.fatalL0) return;
    L.fatalFloor = t >= G.from ? G.floor : undefined;
    if (t < G.from) return;
    const k = Math.min(1, (t - G.from) / (G.to - G.from));
    const kh = 1 - Math.pow(1 - k, 1.5);
    const y = W.yaw, d = G.dist * kh;
    L.pos.set(this.fatalL0.x + Math.sin(y) * d, G.yEnd * k * k + 4 * G.h * k * (1 - k), this.fatalL0.z + Math.cos(y) * d);
  }

  // the loser turned round where he flies (styles.js fatal.spin {from, N, turn}: turn radians over N frames, fast at
  // first and slowing, as a spin-out knockdown turns him; -2π: once round to his right), from facing the winner as he
  // stood. From the frame alone, as the fling
  fatalSpin(L, F) {
    const S = F.spin, t = this.pt, W0 = this.fatalW0, L0 = this.fatalL0;
    if (!W0 || !L0 || t < S.from) return;
    const k = Math.min(1, (t - S.from) / S.N);
    L.yaw = Math.atan2(W0.x - L0.x, W0.z - L0.z) + S.turn * (1 - (1 - k) * (1 - k));
  }

  // a ride (styles.js fatal.ride): his place on a smooth curve through keys [frame, along, side] (metres from where he
  // started, along the way he faced then and to his right): a Hermite curve in time, its speed continuous, at rest at
  // the first and last keys and at any key marked 0 ([frame, along, side, 0]); his heading from keys [frame, turn]
  // (radians from how he faced, eased in between: yaw); his pedalling's pace follows his speed on the clips that pedal
  // (cadence: [m/s at the clip's own pace, lowest, highest], clips: their names). From the frame number alone
  fatalRide(W, F) {
    const R = F.ride, t = this.pt;
    if (!this.fatalW0 || t < R.keys[0][0]) return;
    const q = this.ridePos(R, t), W0 = this.fatalW0, L0 = this.fatalL0;
    const y0 = Math.atan2(L0.x - W0.x, L0.z - W0.z), fx = Math.sin(y0), fz = Math.cos(y0);
    // (his right: -x of his own axes)
    const rx = -fz, rz = fx;
    W.pos.set(W0.x + fx * q.a + rx * q.s, 0, W0.z + fz * q.a + rz * q.s);
    let turn = 0;
    const Y = R.yaw;
    if (Y && Y.length) {
      turn = Y[0][1];
      for (let i = 1; i < Y.length; i++) if (t <= Y[i][0]) { const k = Math.max(0, (t - Y[i - 1][0]) / (Y[i][0] - Y[i - 1][0])); turn = Y[i - 1][1] + (Y[i][1] - Y[i - 1][1]) * k * k * (3 - 2 * k); break; } else turn = Y[i][1];
    }
    W.yaw = Math.atan2(Math.sin(y0 + turn), Math.cos(y0 + turn));
    if (R.cadence && R.clips?.includes(W.clipName)) { const C = R.cadence, v = Math.hypot(q.va, q.vs) * 60; W.cfRate = Math.min(C[2], Math.max(C[1], v / C[0])); }
  }
  // the ride's place (a: along, s: side, m) and speed (va, vs: m per frame) at frame t
  ridePos(R, t) {
    const K = R.keys, n = K.length;
    if (t <= K[0][0]) return { a: K[0][1], s: K[0][2], va: 0, vs: 0 };
    if (t >= K[n - 1][0]) return { a: K[n - 1][1], s: K[n - 1][2], va: 0, vs: 0 };
    let i = 0;
    while (i < n - 2 && t > K[i + 1][0]) i++;
    const tan = (j, c) => (j <= 0 || j >= n - 1 || K[j][3] === 0 ? 0 : (K[j + 1][c] - K[j - 1][c]) / (K[j + 1][0] - K[j - 1][0]));
    const h = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / h, u2 = u * u, u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
    const d00 = (6 * u2 - 6 * u) / h, d10 = (3 * u2 - 4 * u + 1), d01 = (-6 * u2 + 6 * u) / h, d11 = (3 * u2 - 2 * u);
    const P = (c) => h00 * K[i][c] + h10 * h * tan(i, c) + h01 * K[i + 1][c] + h11 * h * tan(i + 1, c);
    const D = (c) => d00 * K[i][c] + d10 * tan(i, c) + d01 * K[i + 1][c] + d11 * tan(i + 1, c);
    return { a: P(1), s: P(2), va: D(1), vs: D(2) };
  }
  // the winner's hands held on something (styles.js fatal.grip: { L, R: [[frame, x, y, z, weight], ...] }, his own
  // axes, the wrist's place; linear in between): a handlebar, a saddle
  fatalGripAt(G) {
    const t = this.pt, out = this._fg || (this._fg = { L: { p: new THREE.Vector3(), w: 0 }, R: { p: new THREE.Vector3(), w: 0 } });
    for (const s of ['L', 'R']) {
      const K = G[s], o = out[s];
      o.w = 0;
      if (!K || !K.length || t < K[0][0] || t > K[K.length - 1][0]) continue;
      for (let i = 1; i < K.length; i++) {
        if (t > K[i][0]) continue;
        const k = (t - K[i - 1][0]) / Math.max(1, K[i][0] - K[i - 1][0]), A = K[i - 1], B = K[i];
        o.p.set(A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k, A[3] + (B[3] - A[3]) * k); o.w = A[4] + (B[4] - A[4]) * k;
        break;
      }
    }
    return out;
  }

  // a move in which the winner runs round the loser (styles.js fatal.orbit): his place on a circle (or a spiral) round
  // him and his heading along it, from the frame's distance R and speed v (m/s, both [frame, value] keys, linear in
  // between); his stride's pace follows the speed (cadence: m/s at the clip's own pace, and its top). Everything from
  // the frame number alone: nothing new to keep for a rewind
  fatalOrbit(W, L, F) {
    const O = F.orbit, t = this.pt;
    if (t < O.from) return;
    const at = (K, x) => { if (x <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (x <= K[i][0]) return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * (x - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); return K[K.length - 1][1]; };
    // where he started from: the side startFatal put him on, opposite the loser
    const th0 = L.pos.x < 0 ? Math.PI / 2 : -Math.PI / 2;
    let th = th0;
    for (let k = O.from + 1; k <= t; k++) th += at(O.v, k) / 60 / Math.max(0.2, at(O.R, k));
    const R = at(O.R, t);
    W.pos.set(L.pos.x + Math.sin(th) * R, 0, L.pos.z + Math.cos(th) * R);
    // heading: from facing the loser he turns along the circle as he sets off, and back to him as he stops
    const along = th + Math.PI / 2, facing = th + Math.PI;
    const kOn = Math.min(1, (t - O.from) / (O.turn || 10)), kOff = O.face != null ? Math.min(1, Math.max(0, (t - O.face) / 20)) : 0;
    const e = (k) => k * k * (3 - 2 * k);
    W.yaw = facing + (along - facing) * e(kOn) * (1 - e(kOff));
    // (kept within one turn: the drawing turns the short way from one frame to the next)
    W.yaw = Math.atan2(Math.sin(W.yaw), Math.cos(W.yaw));
    if (F.cadence && W.clipName === 'fatal_run') W.cfRate = Math.min(F.cadence[1], Math.max(0.35, at(O.v, t) / F.cadence[0]));
  }

  separate() {
    const [a, b] = this.fighters;
    // pushbox measured between the hips (clip root motion moves them well past the root position)
    const ha = a.boneWorld('spine05', _h1), hb = b.boneWorld('spine05', _h2);
    const d = _v.subVectors(hb, ha); const dy = d.y; d.y = 0;
    const dist = d.length();
    // chest to chest with the guards touching, never through each other; an attacker stepping into a strike may
    // close in further until the strike has landed (clinch-range moves: headbutt, belly bump, knee)
    const closing = (f) => f.state === 'move' && f.move?.hit && f.mf <= f.move.hit.f[1] + 4;
    // (... and a blow struck with the body itself, the chest or the shoulder, comes right into him: bodies meet)
    const ram = (f) => closing(f) && BODY_BLOWS.has(f.move.hit.limb);
    const minD = a.bodyR + b.bodyR + (ram(a) || ram(b) ? 0.06 : closing(a) || closing(b) ? 0.2 : 0.4);
    const overlapY = Math.abs(dy) < 0.9;
    const ignore = a.state === 'thrown' || b.state === 'thrown' || a.state === 'down' || b.state === 'down' || a.ragdoll || b.ragdoll;
    if (dist < minD && overlapY && !ignore) {
      const push = (minD - dist) / 2;
      const n = dist > 1e-4 ? d.multiplyScalar(1 / dist) : new THREE.Vector3(1, 0, 0);
      a.pos.addScaledVector(n, -push); b.pos.addScaledVector(n, push);
    }
    // legs: the pushbox only spaces the hips; at close range the lead legs (both near the centre line) would pass
    // through each other, so the closest thigh / shin pair pushes the bodies apart too
    if (!ignore && overlapY && a.rig.vols && b.rig.vols && a.state !== 'throwing' && b.state !== 'throwing') {
      let worst = 0;
      for (const sa of ['L', 'R']) for (const sb of ['L', 'R']) {
        for (const [ta, tb, ra, rb] of LEG_PAIRS) {
          const A0 = a.boneWorld(ta[0] + sa, _l1), A1 = a.boneWorld(ta[1] + sa, _l2);
          const B0 = b.boneWorld(tb[0] + sb, _l3), B1 = b.boneWorld(tb[1] + sb, _l4);
          const dmin = segSegDist(A0, A1, B0, B1);
          const need = a.rig.vols[ra + sa].r + b.rig.vols[rb + sb].r + 0.01;
          if (need - dmin > worst) worst = need - dmin;
        }
      }
      if (worst > 0.002) {
        const hd = _v.subVectors(b.pos, a.pos); hd.y = 0;
        const l = hd.length();
        if (l > 1e-4) { hd.multiplyScalar(Math.min(worst, 0.04) / 2 / l); a.pos.sub(hd); b.pos.add(hd); }
      }
    }
    // a fighter lying on the floor is an obstacle for the other's feet: stand next to him, not on his legs
    for (const [st, ly] of [[a, b], [b, a]]) {
      if (!['down', 'land', 'ko'].includes(ly.state) || ly.ragdoll || st.ragdoll || ['down', 'land', 'ko', 'thrown', 'air'].includes(st.state)) continue;
      const h = ly.boneWorld('head', _h1), fL = ly.boneWorld('foot.L', _h2), fR = ly.boneWorld('foot.R', _w);
      fL.add(fR).multiplyScalar(0.5);
      const sp = st.boneWorld('spine05', _v);
      // 2D distance from the standing hips to the lying body (head -> feet)
      const ax = fL.x - h.x, az = fL.z - h.z, l2 = ax * ax + az * az;
      const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((sp.x - h.x) * ax + (sp.z - h.z) * az) / l2)) : 0;
      const cx = h.x + ax * t, cz = h.z + az * t;
      let dx = sp.x - cx, dz = sp.z - cz;
      const dd = Math.hypot(dx, dz), R = 0.5;
      if (dd < R) {
        if (dd < 1e-4) { dx = st.pos.x - ly.pos.x; dz = st.pos.z - ly.pos.z; } // straight away from him
        const k = (R - dd) / Math.max(1e-4, Math.hypot(dx, dz));
        st.pos.x += dx * k; st.pos.z += dz * k;
      }
    }
    // arena bounds, then the stage's own obstacles (pool edge, crowd barriers)
    for (const f of this.fighters) {
      const r = Math.hypot(f.pos.x, f.pos.z);
      if (r > this.arenaR) { f.pos.x *= this.arenaR / r; f.pos.z *= this.arenaR / r; }
      const x0 = f.pos.x, z0 = f.pos.z, st = this.game.stage;
      if (!st?.clampWalk) continue;
      st.lastWall = null;
      st.clampWalk(f.pos, 0.3);
      // (stopped by something solid of the stage, a barrier, a tree: the stage names it in lastWall. A stage's edge
      // that is only the end of the walkable floor names nothing)
      let wall = st.lastWall;
      // ... and the body too, not only where he stands: a body thrown back flat, or bent back over a barrier, stays
      // this side of it (the head, the chest, the knees and the feet, up to the barrier's own face: radius -0.1). It
      // is what meets a wall first, too: the head of a body flying back
      if (!f.ragdoll) {
        let bx = 0, bz = 0;
        for (const bn of WALL_BONES) {
          const p = f.boneWorld(bn, _h2), px = p.x, pz = p.z;
          st.lastWall = null; st.clampWalk(p, -0.1);
          if (!st.lastWall) continue;
          const cx = p.x - px, cz = p.z - pz;
          if (cx * cx + cz * cz > bx * bx + bz * bz) { bx = cx; bz = cz; wall = st.lastWall; }
        }
        f.pos.x += bx; f.pos.z += bz;
      }
      const dx = f.pos.x - x0, dz = f.pos.z - z0;
      if (wall && !f.ragdoll && dx * dx + dz * dz > 1e-8 && (this.phase === 'fight' || this.phase === 'ko')) this.wallImpact(f, dx, dz, wall);
    }
  }

  // knocked into a wall (n: out of it, into the arena). Standing, by a blow that drives him into it hard enough: a
  // wall splat, pinned to it and open to a wall combo (Fighter 'wall'). In the air (juggled, knocked down, knocked
  // out): a wall bounce, thrown back off it towards the attacker a little higher, which keeps a juggle going. Once per
  // combo either way (wallBounced), so a combo can never be carried on along a wall for ever
  wallImpact(f, dx, dz, kind) {
    const l = Math.hypot(dx, dz), nx = dx / l, nz = dz / l, o = f.opp;
    let ax = o.pos.x - f.pos.x, az = o.pos.z - f.pos.z;
    const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
    // (the knockback runs away from the opponent: its speed into the wall)
    const vin = f.slide * (ax * nx + az * nz);
    if (f.wallBounced) return;
    let splat;
    if (f.state === 'hit' && !f.ko && vin > 3.0) {
      splat = true;
      f.setState('wall'); f.play('wallSplat', 2);
      f.stun = 34; f.slide = 0; f.wallHits = 0; f.move = null; f.crouching = false;
      this.hitstop = Math.max(this.hitstop, 7);
      this.camera.shake(0.38);
      this.hud.popup(o.index, '¡CONTRA LA PARED!', 'info');
    } else if (f.state === 'air' && vin > 1.4) {
      splat = false;
      f.slide = -Math.min(vin, 6) * 0.32;
      f.vel.y = Math.max(f.vel.y, 2.6);
      this.hitstop = Math.max(this.hitstop, 5);
      this.camera.shake(0.32);
      if (!f.ko) this.hud.popup(o.index, '¡REBOTE!', 'info');
    } else return;
    f.wallBounced = 1; f.wallNx = nx; f.wallNz = nz;
    this.lastWallFrame = this.frame; // (captures: index.html?readyon=wall)
    this.stats[o.index].walls++;
    this.sfx('bodyfall', f);
    // (where the back meets the wall: drawn only, js/fx/impacts.js and the stage's own answer, stage.react)
    const b = f.boneWorld('spine04', _h1);
    this.events.push({ t: 'wall', f, kind, splat, power: Math.min(1.5, vin / 5), pos: new THREE.Vector3(b.x - nx * 0.2, b.y, b.z - nz * 0.2), n: new THREE.Vector3(nx, 0, nz) });
  }

  onTech(f) {
    this.hud.popup(f.index, 'RECUPERACIÓN', 'info');
    this.fx.dust(f.pos, 0.8);
    this.sfx('step', f);
    this.events.push({ t: 'tech', f });
    this.lastTechFrame = this.frame;
  }

  // -------------------------------------------------------------- hits
  checkHit(att) {
    const m = att.move;
    if (att.state !== 'move' || !m || !m.hit || att.moveHit) return;
    const h = m.hit;
    // a strike that reaches its target up to three frames early (procedural stops, blend lag) is latched and lands
    // on its first active frame, so the frame data stays the same
    if (att.mf < h.f[0] - 3 || att.mf > h.f[1]) return;
    const def = att.opp;
    if (def.invuln > 0 || def.state === 'thrown' || def.state === 'throwing' || def.ko || def.state === 'rageArt' || def.state === 'rageHit') return;
    if (def.state === 'move' && def.move.invuln && def.mf >= def.move.invuln[0] && def.mf <= def.move.invuln[1]) return;
    if ((def.state === 'down' || def.state === 'land') && h.lvl !== 'low') return;
    if (def.state === 'getup' || def.state === 'tech') return;
    const crouched = def.crouching || def.state === 'crouch' || (def.move && def.move.lowProfile && def.mf >= def.move.lowProfile[0] && def.mf <= def.move.lowProfile[1]);
    if (h.lvl === 'high' && crouched && !['hit', 'air', 'wall'].includes(def.state)) return;
    if (h.lvl === 'low' && (def.state === 'jump' || (def.move && def.move.airborne && def.mf >= def.move.airborne[0] && def.mf <= def.move.airborne[1]))) return;
    let p = att.limbWorld(h.limb);
    const vols = def.hurtVolumes();
    let hitVol = null;
    for (const v of vols) {
      if (segPointDist(v[0], v[1], p) < v[2] + h.r) { hitVol = v; break; }
    }
    if (att.mf < h.f[0]) { if (hitVol) att.latchedHit = { p: p.clone(), zone: hitVol[3] }; return; }
    if (!hitVol && att.latchedHit) { p = att.latchedHit.p; hitVol = vols.find(v => v[3] === att.latchedHit.zone) || vols[2]; }
    att.latchedHit = null;
    if (!hitVol) return;
    if (h.lvl === 'throw') {
      att.moveHit = true;
      if (crouched || def.airborne || def.state === 'air' || def.state === 'down') { att.moveHit = false; return; }
      this.startThrow(att, def, m);
      return;
    }
    att.moveHit = true;
    att.moveConnected = true;
    const canBlock = def.guard !== 'none';
    if (h.rage) {
      if (canBlock && (def.guard === 'high')) { if (def.parryW > 0) this.applyParry(att, def, m, p); else this.applyBlock(att, def, m, p); return; }
      this.startRageArt(att, def, p); return;
    }
    let blocked = false;
    if (canBlock) {
      if (def.guard === 'high' && (h.lvl === 'high' || h.lvl === 'mid' || h.lvl === 'smid')) blocked = true;
      if (def.guard === 'low' && (h.lvl === 'low' || h.lvl === 'smid')) blocked = true;
    }
    // (blocked in the last frames before it landed, with the block button: a parry)
    if (blocked) { if (def.parryW > 0) this.applyParry(att, def, m, p); else this.applyBlock(att, def, m, p); }
    else this.applyHit(att, def, m, p, hitVol);
  }

  applyBlock(att, def, m, p) {
    const h = m.hit;
    const remaining = m.total - att.mf;
    def.stun = Math.max(6, remaining + (h.blk ?? -2));
    const low = def.guard === 'low';
    def.setState('block');
    def.crouching = low;
    def.play(low ? 'blockLow' : 'blockHigh', 2);
    def.slide = (h.push || 0.2) * 8.5 + 0.8;
    att.slide = 0.6;
    def.impulse(new THREE.Vector3().subVectors(def.pos, att.pos).setY(0).normalize(), 0.25, true);
    this.hitstop = 5;
    this.fx.blockSpark(p, def);
    this.camera.shake(0.08);
    this.audio?.hit('block', 1, p);
    this.events.push({ t: 'block', f: def });
    this.stats[def.index].blocks++;
    const adv = def.stun - remaining;
    this.lastEvent = `${m.name}: bloqueado <b style="color:${adv >= 0 ? '#7dff9a' : '#ff8a7a'}">${adv >= 0 ? '+' : ''}${adv}</b> frames`;
  }

  // a parry: the block button pressed just before the blow landed (fighter.js PARRY_WIN). No block stun to speak of
  // for him; the attacker is knocked off balance (parried) long enough to be punished by anything quick: SF6's
  // perfect parry, Soulcalibur's guard impact. A flash, its own ring, a beat of hit-stop and ¡PARADA!
  applyParry(att, def, m, p) {
    const low = def.guard === 'low';
    def.parryW = 0; def.parryCD = 0; // (a string's next blow can be parried too)
    def.stun = 3;
    def.setState('block');
    def.crouching = low;
    def.play(low ? 'blockLow' : 'blockHigh', 2);
    def.slide = 0.4;
    att.setState('hit'); att.stun = 24; att.play('parried', 2);
    att.slide = 3.2;
    att.impulse(new THREE.Vector3().subVectors(att.pos, def.pos).setY(0).normalize(), 0.35, true);
    this.hitstop = 11;
    this.fx.blockSpark(p, def);
    this.fx.ring?.(p, 1.1, new THREE.Color(0.55, 0.85, 1.4));
    this.fx.sparks?.(p, 16);
    this.camera.shake(0.16);
    this.audio?.hit('parry', 1, p);
    this.hud.popup(def.index, '¡PARADA!', 'info parry');
    this.events.push({ t: 'parry', f: def, att });
    this.lastParryFrame = this.frame; // (captures: index.html?readyon=parry)
    this.stats[def.index].parries++;
    this.lastEvent = `${m.name}: ¡parada! el atacante queda vendido <b style="color:#7dff9a">+${att.stun - def.stun}</b> frames`;
  }

  applyHit(att, def, m, p, vol) {
    const h = m.hit;
    // power crush: an armoured startup absorbs highs and mids (damage is taken, the move keeps going)
    const arm = def.state === 'move' && def.move && def.move.armor;
    if (arm && def.mf >= arm[0] && def.mf <= arm[1] && h.lvl !== 'low' && !h.launch && !h.rage) {
      const dmg = Math.max(1, Math.round(h.dmg * att.stats.power * 0.6));
      if (def.hp - dmg > 0) {
        def.hp -= dmg;
        this.hitstop = 6;
        this.fx.hitSpark(p, false, false, def, att);
        this.camera.shake(0.16);
        this.audio?.hit('block', 1.3, p);
        this.hud.popup(def.index, 'POWER CRUSH', 'info');
        def.hitFlash = 0.6;
        this.stats[att.index].hits++; this.stats[att.index].dmg += dmg;
        this.events.push({ t: 'hit', att, def, dmg, ch: false, heavy: false });
        this.lastEvent = `${m.name}: absorbido por power crush (${dmg} dmg)`;
        return;
      }
    }
    const ch = def.state === 'move' && def.move.hit && def.mf < def.move.hit.f[0];
    const inAir = def.state === 'air' || def.airborne;
    const onWall = def.state === 'wall';
    const scale = (inAir ? Math.max(0.35, Math.pow(0.8, def.juggles)) : (def.comboHits > 0 ? 0.9 : 1)) * (onWall ? Math.max(0.5, Math.pow(0.85, def.wallHits)) : 1);
    let dmg = h.dmg * att.stats.power * (ch ? 1.25 : 1) * scale * (att.rage ? 1.1 : 1);
    dmg = Math.max(1, Math.round(dmg));
    def.hp = Math.max(0, def.hp - dmg);
    def.comboHits++; def.comboDmg += dmg;
    { const S = this.tally(att, def, dmg); if (ch) S.counters++; if (h.launch && !inAir) S.launches++; }
    this.notePlay(att, dmg, (ch ? PF.CH : 0) | (h.launch && !inAir ? PF.LAUNCH : 0), this.frame - att.mf);
    def.move = null;
    def.crouching = false;
    def.spin = 0;
    const heavy = h.dmg >= 16 || h.launch || h.kd;
    const ko = def.hp <= 0;
    const dirBack = 1;
    let stop = heavy ? 11 : 8;
    if (ch) stop += 3;
    if (ko) stop = 18;
    this.hitstop = stop;
    // the blow's direction: straight through him, or for a limb that swings round (hit.swing: +1 towards the
    // attacker's left, -1 towards his right) half sideways, so a head kick throws the head and the sparks across
    const blowDir = new THREE.Vector3().subVectors(def.pos, att.pos).setY(0).normalize();
    if (h.swing) blowDir.add(_h1.set(blowDir.z, 0, -blowDir.x).multiplyScalar(h.swing)).normalize();
    this.fx.hitSpark(p, heavy || ch, ch, def, att, blowDir);
    if (h.fx === 'electric') { this.fx.electric?.(p, def); this.sfx('zap', def); }
    this.camera.shake(heavy ? 0.42 : 0.2);
    this.camera.punch(att, heavy ? 1 : 0.4);
    this.audio?.hit(m.sfx === 'slap' ? 'slap' : heavy ? (m.sfx === 'kick' ? 'kickHeavy' : 'heavy') : (m.sfx === 'kick' ? 'kick' : 'light'), att.stats.power, p, { ch, ko });
    if (ko) this.audio?.voice(def, 'ko');
    else if (this.crand() < (heavy ? 0.8 : 0.4)) this.audio?.voice(def, heavy ? 'hurtBig' : 'hurt');
    if (ch) { this.hud.popup(att.index, 'COUNTER HIT', 'ch'); }
    def.hitFlash = 1;
    def.impulse(blowDir, (heavy ? 0.9 : 0.5) * (ch ? 1.3 : 1), h.lvl !== 'low', h.lvl === 'high');
    const kd = h.kd || (ch && h.ch && h.ch.kd);
    // (how hard he will meet the floor: a crack in it under a big knockdown, onLand; drawn only)
    def.slamPow = ko || kd ? dmg * (ch ? 1.3 : 1) * (ko && heavy ? 1.4 : 1) : inAir ? Math.max(def.slamPow * 0.7, dmg) : 0;
    if (ko) {
      if (ch) this.stats[att.index].chKOs++;
      def.ko = true;
      def.setState('air'); def.airborne = true; def.play('air', 2);
      def.vel.y = Math.max(def.vel.y, heavy ? 4.8 : 3.8);
      def.slide = 4.5 + (h.push || 0.3) * 4;
      def.juggles++;
      // (a critical finish: a counter hit, or the blow that wins the match. js/fight/camera.js shows its impact up
      // close at a crawl before the knockout's wide shot)
      const crit = ch || (heavy && this.wins[att.index] + 1 >= this.opts.rounds);
      this.onKO(att, def, p, crit);
    } else if (inAir) {
      // (knocked up again and a little further: close enough for the next blow of the juggle)
      def.juggles++;
      def.vel.y = Math.max(def.vel.y * 0.3, 3.6 * Math.pow(0.86, def.juggles));
      def.slide = 0.6 + (h.push || 0.2) * 2;
      def.setState('air'); def.play('air', 2);
    } else if (h.launch) {
      // launched straight up, within reach of the juggle (the launcher's recovery can be cancelled: Fighter.juggleCancel)
      def.setState('air'); def.airborne = true; def.play('air', 3);
      def.vel.y = h.launch; def.slide = 0.45; def.juggles = 1;
      this.hud.popup(att.index, 'LAUNCH!', 'info');
    } else if (kd && h.lvl === 'low') {
      // swept: the feet go out from under him, a short low fall onto the back close to where he stood
      def.setState('air'); def.airborne = true; def.play('swept', 2);
      def.vel.y = 2.2; def.slide = 1.4 + (h.push || 0.3) * 2; def.juggles = 3;
    } else if (kd) {
      def.setState('air'); def.airborne = true;
      // knocked down by a blow to the side of the head (hit.spin: a counter-hit head kick or slap): spun round a full
      // turn the way the blow was going (Fighter.think, 'air') instead of falling straight back
      if (h.spin) { def.play('spinOut', 2); def.spin = -2 * Math.PI * (h.swing || 1); } else def.play('air', 2);
      def.vel.y = 3.2; def.slide = 3.6 + (h.push || 0.3) * 3; def.juggles = 3;
    } else if (onWall && def.wallHits < 4) {
      // a wall combo: still pinned, jolted back into the wall; a little less time each blow, and after four he is
      // knocked free (an ordinary hit)
      def.wallHits++;
      def.stun = Math.max(12, m.total - att.mf + 16 - 3 * def.wallHits);
      def.setState('wall'); def.play('wallHit', 1); def.slide = 0;
    } else {
      const remaining = m.total - att.mf;
      def.stun = Math.max(10, remaining + (h.hitAdv ?? 4) + (ch ? 6 : 0));
      def.setState('hit');
      const zone = vol[3];
      let react = h.react || (zone === 'head' || zone === 'high' ? 'hitHigh' : zone === 'low' ? 'hitLow' : 'hitMid');
      // (a heavy blow knocks him about more: a step back from a big one to the head, doubled up from one to the body)
      if (!h.react && h.dmg >= 14 && !h.multi) react = react === 'hitHigh' ? 'hitHighHeavy' : react === 'hitMid' ? 'hitMidHeavy' : react;
      if (react === 'hitLow' && this.legStruck(def, p) === 'R') react = 'hitLowR';
      def.play(react, 2);
      def.slide = (h.push || 0.2) * 9 + 0.5;
    }
    att.slide = heavy ? 0.4 : 0.2;
    if (def.comboHits >= 2) this.hud.combo(att.index, def.comboHits, def.comboDmg);
    // (pos: where it landed, for the marks it leaves on him: js/fx/wear.js; drawn only)
    this.events.push({ t: 'hit', att, def, dmg, ch, heavy, pos: p?.isVector3 ? p.clone() : null });
    if (heavy || ch) this.lastHeavyFrame = this.frame;
    const adv = def.state === 'hit' ? def.stun - (m.total - att.mf) : null;
    this.lastEvent = `${m.name}: ${ch ? 'COUNTER ' : ''}golpe ${dmg} dmg` +
      (adv === null ? ` · <b style="color:#ffd34d">${h.launch ? 'LANZADO' : 'DERRIBO'}</b>` : ` · <b style="color:${adv >= 0 ? '#7dff9a' : '#ff8a7a'}">${adv >= 0 ? '+' : ''}${adv}</b> frames`);
  }

  // the leg a low blow lands on, the one nearer the point of impact: the lead leg as a rule, but the standing leg of
  // a fighter caught on one leg (in the middle of a kick of his own) or the rear leg of one turned round
  legStruck(def, p) {
    const leg = (s) => Math.min(segPointDist(def.boneWorld('upperleg01.' + s, _h1), def.boneWorld('lowerleg01.' + s, _h2), p),
      segPointDist(_h2, def.boneWorld('foot.' + s, _h1), p));
    return leg('R') < leg('L') ? 'R' : 'L';
  }

  // horizontal distance between two fighters' hips (spine05), which is where their bodies actually are
  hipDist(a, b) {
    const ha = a.boneWorld('spine05', _h1), hb = b.boneWorld('spine05', _h2);
    return Math.hypot(hb.x - ha.x, hb.z - ha.z);
  }

  // -------------------------------------------------------------- rage
  updateRage() {
    for (const f of this.fighters) {
      if (!f.rage && !f.rageUsed && f.hp > 0 && f.hp <= f.maxHp * 0.3 && this.phase === 'fight') {
        f.rage = true;
        this.hud.popup(f.index, '¡FURIA!', 'ch');
        this.audio?.voice(f, 'attack');
        this.events.push({ t: 'rage', f });
      }
    }
  }

  onRageStart(f) {
    this.hud.popup(f.index, 'RAGE ART', 'ch');
    this.slowmo = 0.25;
    this.events.push({ t: 'rageStart', f });
  }

  startRageArt(att, def, p) {
    // cinematic three-hit sequence; both fighters locked
    att.setState('rageArt'); att.rage = false;
    def.setState('rageHit'); def.move = null; def.crouching = false;
    // the sequence's strikes are made for a victim at arm's reach: never start it from inside the attacker's arm
    // (measured hip to hip: the strike's root motion carries the attacker's body well past his position)
    { const ax = att.axis(new THREE.Vector3()), d = this.hipDist(att, def);
      if (d < 0.97) def.pos.addScaledVector(ax, 0.97 - d); }
    this.rageLock = { att, def, t: 0, p };
    this.stats[att.index].rageArts++;
    this.slowmo = 0.5;
    this.camera.setMode('rage', false, att);
    this.hud.announce('RAGE ART', 'fight');
    this.fx.hitSpark(p, true, true, def, att);
    this.hitstop = 12;
    this.events.push({ t: 'rageArt', att, def });
  }

  stepRageArt() {
    const L = this.rageLock;
    if (!L) return;
    const { att, def } = L;
    L.t++;
    const ax = att.axis(new THREE.Vector3());
    const seq = [
      { at: 0, clip: 'uppercut', dmg: 0.07, heavy: true, d: 0.8 },
      { at: 34, clip: 'straight', dmg: 0.07, heavy: true, d: 0.95 },
      { at: 70, clip: att.style.rageFinisher || 'roundhouse', dmg: 0.18, heavy: true, final: true, d: 1.05 },
    ];
    // the victim is held at the reach of the strike in progress (closer and the arms go through him)
    // (the victim is only drawn in once the attacker's arm has come back from the opening strike)
    let dd = L.t < 9 ? 0.97 : seq[0].d;
    for (const s of seq) if (L.t >= s.at && s.at > 0) dd = s.d;
    const hd = this.hipDist(att, def);
    def.pos.addScaledVector(ax, (dd - hd) * 0.25);
    for (const s of seq) {
      const mv = att.moves[s.clip];
      if (L.t === s.at + 1 && mv) { att.move = mv; att.mf = 0; att.play(s.clip, 3, mv.clip); att.stateHold = mv; }
      if (mv && L.t === s.at + 1 + mv.hit.f[0]) {
        const dmg = Math.round(def.maxHp * s.dmg * att.stats.power);
        def.hp = Math.max(0, def.hp - dmg);
        def.comboHits++; def.comboDmg += dmg;
        this.tally(att, def, dmg);
        this.notePlay(att, dmg, PF.RAGE, this.frame - L.t);
        const hp = att.limbWorld(mv.hit.limb);
        this.fx.hitSpark(hp, true, true, def, att);
        if (mv.hit.fx === 'electric') { this.fx.electric?.(hp, def); this.sfx('zap', def); }
        this.camera.shake(0.6); this.hitstop = s.final ? 16 : 10;
        this.audio?.hit('heavy', 1.3, hp);
        this.audio?.voice(def, 'hurtBig');
        def.impulse(ax, 1.2, true);
        // uppercut to the chin, straight to the face, kick to the head: the head snaps back every time
        def.play('hitHigh', 2);
        this.hud.combo(att.index, def.comboHits, def.comboDmg);
        this.events.push({ t: 'hit', att, def, dmg, ch: true, heavy: true });
        if (s.final) {
          this.rageLock = null;
          att.setState('move'); att.move = mv; att.mf = mv.hit.f[1];
          def.setState('air'); def.airborne = true; def.play('air', 2);
          def.vel.y = 4.6; def.slide = 6.5; def.juggles = 4;
          this.camera.setMode('fight');
          if (def.hp <= 0) { def.ko = true; this.stats[att.index].rageKOs++; this.onKO(att, def, hp); }
          return;
        }
      }
    }
    // advance the attacker's scripted clip
    if (att.move) att.mf++;
  }

  // -------------------------------------------------------------- throws
  startThrow(att, def, m) {
    const T = THROWS[m.throwType || 'knee'] || THROWS.knee;
    const ex = att.moves[T.exec] || att.moves.throwExec;
    att.setState('throwing');
    att.throwMove = ex;
    att.play(T.exec, 5, ex.clip);
    att.throwPartner = def;
    att.throwDmg = Math.round((m.throwDmg || 35) * att.stats.power);
    att.throwBreak = m === att.moves.throw || att.moveName === 'throw' ? B1 : B2;
    def.setState('thrown');
    def.play(T.victim, 6);
    def.move = null; def.crouching = false;
    def.pending = 0;
    att.gripFn = T.att; def.gripFn = T.def;
    // the thrower keeps his heading for the whole throw (the victim may pass behind him)
    // the paths are tuned for two average torsos pressed together; bigger bellies stand a little further apart
    // (how far the front of the belly / chest sits ahead of the spine, from the fitted body volumes)
    const front = (f) => { const v = f.rig.vols; return v ? Math.max(v.belly.co.z + v.belly.rz, v.chest.co.z + v.chest.rz) : 0.19; };
    const dOff = THREE.MathUtils.clamp(front(att) + front(def) - 0.38, -0.06, 0.08);
    this.throwLock = { att, def, t: 0, T, dealt: 0, dOff, yaw0: att.yaw, ax: new THREE.Vector3(Math.sin(att.yaw), 0, Math.cos(att.yaw)) };
    this.sfx('grab', att);
    this.camera.setMode('throw');
  }

  endThrowGrips(L) { L.att.gripFn = null; L.def.gripFn = null; }

  checkThrowLock() {
    const L = this.throwLock;
    if (!L) return;
    L.t++;
    const { att, def, T } = L;
    // the victim follows the throw's path relative to the thrower
    const P = T.path(L.t);
    att.yaw = L.yaw0;
    const sd = P.side || 0; // sideways offset (to the thrower's right)
    const d = P.d + (L.dOff || 0) * Math.sign(P.d || 1);
    const tx = att.pos.x + L.ax.x * d - L.ax.z * sd, tz = att.pos.z + L.ax.z * d + L.ax.x * sd;
    // (pulled in progressively over the first frames: half the gap in one frame jerked the whole body)
    const pull = L.t < 8 ? 0.12 + 0.38 * (L.t / 8) : 0.5;
    def.pos.x += (tx - def.pos.x) * pull; def.pos.z += (tz - def.pos.z) * pull;
    def.pos.y = P.y; def.vel.y = 0;
    def.yaw = L.yaw0 + Math.PI + (P.yaw || 0);
    if (L.t <= T.breakBy && (def.inp.pressed & att.throwBreak)) {
      // break!
      this.throwLock = null;
      this.endThrowGrips(L);
      def.pos.y = 0;
      att.setState('hit'); att.stun = 16; att.play('hitHigh', 3);
      def.setState('hit'); def.stun = 16; def.play('hitHigh', 3);
      att.slide = 3; def.slide = 3;
      this.hud.popup(def.index, 'ESCAPE', 'info');
      this.stats[def.index].escapes++;
      this.sfx('block', def);
      this.camera.setMode('fight');
      return;
    }
    for (const e of T.events) {
      if (L.t !== e.t) continue;
      const dmg = Math.max(1, Math.round(att.throwDmg * e.dmg));
      def.hp = Math.max(0, def.hp - dmg);
      L.dealt += dmg;
      { const S = this.stats[att.index]; if (L.dealt === dmg) S.hits++; S.dmg += dmg; } // (one blow: the first damage of the throw)
      { const P = this.play[att.index]; if (P.on && P.flags & PF.THROW) { P.dmg += dmg; P.f1 = this.frame; } else this.notePlay(att, dmg, PF.THROW, this.frame - L.t - 12); }
      if (e.kind === 'slam') {
        this.hitstop = 10;
        this.fx.dust(def.pos, 1.8);
        this.fx.hitSpark(def.boneWorld('spine03'), true, false, def, att);
        this.camera.shake(0.6);
        this.audio?.hit('slam', 1.3, def.pos);
        this.audio?.voice(def, 'hurtBig');
      } else {
        const hp = def.boneWorld(e.at || 'spine03');
        this.hitstop = 6;
        this.fx.hitSpark(hp, false, false, def, att);
        this.camera.shake(0.22);
        this.audio?.hit(e.kind === 'knee' ? 'kick' : 'heavy', 1, hp);
        this.audio?.voice(def, 'hurt');
      }
      this.hud.combo(att.index, 1, L.dealt);
    }
    if (L.t >= T.end) {
      this.throwLock = null;
      this.endThrowGrips(L);
      this.stats[att.index].throws++;
      this.camera.setMode('fight');
      def.pos.y = 0;
      // the suplex flip ends a full turn round (same orientation): take the lying pose over without blending
      def.snapPose = true; def.snapSmooth = true;
      if (def.hp <= 0) { def.ko = true; def.setState('ko'); def.play('lie', 4); this.stats[att.index].throwKOs++; this.onKO(att, def, def.pos.clone()); }
      else { def.setState('down'); def.play('lie', 6); def.downT = 0; }
    }
  }

  // -------------------------------------------------------------- KO / round end
  onKO(att, def, p, crit = false) {
    const P = this.play[att.index], S = this.stats[att.index];
    S.kos++;
    if (att.hp >= att.maxHp) S.perfects++;
    if (P.on) P.flags |= PF.KO | (this.wins[att.index] + 1 >= this.opts.rounds ? PF.FINAL : 0) | (att.hp >= att.maxHp ? PF.PERFECT : 0);
    this.phase = 'ko'; this.pt = 0;
    this.slowmo = 1.6;
    this.koWinner = att.index;
    this.camera.impact = crit && p ? { p: p.clone(), from: att.pos.clone() } : null;
    this.camera.setMode('ko', !!this.camera.impact, def);
    this.camera.koWinner = att;
    if (crit) { this.slowmo = 2.1; this.hitstop = Math.max(this.hitstop, 14); this.events.push({ t: 'crit', att, def, p }); }
    this.audio?.announce('ko');
    this.fx.koFlash();
    this.game.onKO?.(att, def, p);
    const perfect = att.hp >= att.maxHp;
    if (perfect) this.later(1800, () => { this.hud.announce('¡PERFECTO!', 'perfect'); this.audio?.announce('perfect'); });
  }

  endRound(winner, reason) {
    this.phase = 'end'; this.pt = 0;
    this.koWinner = winner;
    if (reason === 'time' && (winner === 0 || winner === 1)) this.stats[winner].timeWins++;
    this.hud.announce(reason === 'time' ? 'TIEMPO' : 'K.O.', reason === 'time' ? 'time' : 'ko');
    this.audio?.announce(reason === 'time' ? 'time' : 'ko');
  }

  afterRound() {
    this.closePlays(true);
    const w = this.koWinner;
    if ((w === 0 || w === 1) && this.fighters[w].hp <= this.fighters[w].maxHp * 0.1) this.stats[w].comebacks++;
    if (w === 0 || w === 1) this.wins[w]++;
    else { this.wins[0]++; this.wins[1]++; }
    const need = this.opts.rounds;
    if (this.wins[0] >= need || this.wins[1] >= need) {
      const winner = this.wins[0] >= need && this.wins[1] >= need ? (this.fighters[0].hp >= this.fighters[1].hp ? 0 : 1) : (this.wins[0] >= need ? 0 : 1);
      this.winner = winner;
      this.phase = 'matchEnd'; this.pt = 0;
      const wf = this.fighters[winner];
      // winner stands up and poses
      wf.reset(); wf.setState('win'); wf.play('win', 10);
      this.game.ragdolls?.freeze?.();
      this.camera.setMode('win', false, wf);
      this.hud.winner(wf, this.wins, this.crand());
      this.hud.hideBars?.();
      this.audio?.announce('win_' + wf.id);
      if (!wf.style.say) this.audio?.voice(wf, 'win'); // (a fighter with a line says it a moment later instead)
    } else {
      this.startRound();
    }
  }
}
