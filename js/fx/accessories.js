// Procedural accessories attached to bones: glasses, watches, bracelets, necklace, finisher medal.
import * as THREE from 'three';
import { addFighterKey } from '../materials.js';

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
// the top of a lens's frame only, down the sides to cut (a share of the height from the top): a nylor (half-rim) bar
function browShape(w, h, r, t, top, cut) {
  const s = new THREE.Shape();
  const x0 = -w / 2, x1 = w / 2, y1 = h / 2, yc = h / 2 - h * cut;
  const ix0 = x0 + t * 0.7, ix1 = x1 - t * 0.7, iy1 = y1 - top, ir = Math.max(0.001, r - t);
  s.moveTo(x0, yc); s.lineTo(x0, y1 - r); s.quadraticCurveTo(x0, y1, x0 + r, y1);
  s.lineTo(x1 - r, y1); s.quadraticCurveTo(x1, y1, x1, y1 - r); s.lineTo(x1, yc);
  s.lineTo(ix1, yc + t * 0.4); s.lineTo(ix1, iy1 - ir); s.quadraticCurveTo(ix1, iy1, ix1 - ir, iy1);
  s.lineTo(ix0 + ir, iy1); s.quadraticCurveTo(ix0, iy1, ix0, iy1 - ir); s.lineTo(ix0, yc + t * 0.4);
  s.closePath();
  return s;
}
// a lens's outline (the shape of roundedRect, wider at the top: the nylor lens is rounder below)
function lensShape(w, h, r, rb) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + rb, y); s.lineTo(x + w - rb, y); s.quadraticCurveTo(x + w, y, x + w, y + rb);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + rb); s.quadraticCurveTo(x, y, x + rb, y);
  return s;
}
function ringShape(w, h, r, t, top = t, bottom = t) {
  const s = roundedRect(w, h, r);
  const hole = roundedRect(w - 2 * t, h - top - bottom, Math.max(0.001, r - t));
  // shift hole for uneven top/bottom thickness
  const pts = hole.getPoints(24).map(p => new THREE.Vector2(p.x, p.y + (bottom - top) / 2));
  s.holes.push(new THREE.Path(pts.reverse()));
  return s;
}

// a polygon with rounded corners ([x, y, radius] in order round it; a radius is cut to what its sides allow)
function roundedPoly(pts, ox = 0, oy = 0) {
  const s = new THREE.Shape(), n = pts.length;
  for (let i = 0; i < n; i++) {
    const [x, y, r] = pts[i], [px, py] = pts[(i + n - 1) % n], [nx, ny] = pts[(i + 1) % n];
    const la = Math.hypot(px - x, py - y), lb = Math.hypot(nx - x, ny - y);
    const rr = Math.min(r, la * 0.45, lb * 0.45);
    // (a sharp corner: a curve a fraction of a millimetre long leaves points on top of each other, and the
    // triangulation drops part of the face)
    if (rr < 0.0003) { if (i === 0) s.moveTo(x + ox, y + oy); else s.lineTo(x + ox, y + oy); continue; }
    const ax = x + (px - x) / la * rr, ay = y + (py - y) / la * rr, bx = x + (nx - x) / lb * rr, by = y + (ny - y) / lb * rr;
    if (i === 0) s.moveTo(ax + ox, ay + oy); else s.lineTo(ax + ox, ay + oy);
    s.quadraticCurveTo(x + ox, y + oy, bx + ox, by + oy);
  }
  s.closePath();
  return s;
}
// an acetate frame's lens (Olsi's, from her photos): a straight top, the outer side drawing in towards a rounder,
// slightly curved bottom. R: the corners' radii [bottom inner, bottom outer, top outer, top inner] (the frame's outline
// has sharp top corners, its opening round ones: thick corner blocks). out: the outer side's sign; points kept
// counter-clockwise
function acetateLens(w, h, taper, R, out, oy = 0) {
  // (the inner side leans out a little and its bottom corner is the roundest: the lens leaves room for the nose)
  let p = [[-w / 2 + taper * 0.3, -h / 2, R[0]], [w * 0.06, -h / 2 - h * 0.035, w * 0.6], [w / 2 - taper, -h / 2, R[1]], [w / 2, h / 2, R[2]], [-w / 2, h / 2, R[3]]];
  // (no corner under a millimetre: the bevel of a tiny curve spikes)
  p = p.map(([x, y, r]) => [x, y, Math.max(r, 0.001)]);
  if (out < 0) p = p.map(([x, y, r]) => [-x, y, r]).reverse();
  return roundedPoly(p, 0, oy);
}
// a bar from p0 to p1 (a temple): h0 tall at p0, h1 at p1, `thick` across, its height kept vertical
function taperBar(p0, p1, h0, h1, thick, mat) {
  const len = p0.distanceTo(p1);
  const g = new THREE.BoxGeometry(thick, 1, len + thick * 0.6, 1, 1, 2);
  const a = g.attributes.position;
  for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) * (a.getZ(i) > 0 ? h1 : a.getZ(i) < 0 ? h0 : (h0 + h1) / 2));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.position.copy(p0).add(p1).multiplyScalar(0.5);
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(p1, p0, new THREE.Vector3(0, 1, 0)));
  return m;
}

const PER = {
  alejandro: { watch: { side: 'L', color: 0x111111, face: 0x1a1a1a }, bracelets: [{ side: 'R', color: 0x1c2e6e }, { side: 'R', color: 0x6b3b1e, off: 0.012 }], chain: { color: 0xd4a23a } },
  aleix: { watch: null },
  // (his phone only comes out in his win pose: "no molestes, estoy trabajando")
  camilo: { watch: { side: 'L', color: 0x222222, face: 0x0d0d0d }, medal: true, phone: { side: 'R', from: 12 } },
  rafa: { watch: { side: 'L', color: 0x2458c9, face: 0x0d0d0d } },
  zapponi: { watch: { side: 'L', color: 0x111111, face: 0x111111 }, bracelets: [{ side: 'L', color: 0x45d15a, off: -0.03 }] },
  dani: { watch: null, bracelets: [{ side: 'R', color: 0x7a2e24 }] },
  // the call-centre headset of her photos, a rose-gold smartwatch on the left wrist, a thin gold bracelet on the right
  noemi: { watch: { side: 'L', color: 0xc99b7a, face: 0x0d0d10, metal: true }, bracelets: [{ side: 'R', color: 0xd4a23a, metal: true, thin: true }], headset: { side: 'R' } },
  // (her glasses, earrings and lip stud are part of her model)
  olsi: { watch: null },
};

export class Accessories {
  constructor() {
    this.items = [];
    // lenses only add reflections (additive over black): no milky veil over the eyes
    this.lensMat = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    // a lens's polished edge (rimless glasses): a faint light line, more where it catches the light
    this.edgeMat = new THREE.MeshPhysicalMaterial({ color: 0x9aa2a8, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.35, depthWrite: false });
  }
  attach(ch, style, meta) {
    const R = (n) => ch.rest[n].head;
    const bone = (n) => ch.bones[n];
    const id = meta.id;
    const g = meta.glasses;
    if (g) this.glasses(ch, g);
    const cfg = PER[id] || {};
    if (cfg.watch) this.watch(ch, cfg.watch);
    for (const b of cfg.bracelets || []) this.bracelet(ch, b);
    if (cfg.chain) this.chain(ch, cfg.chain);
    if (cfg.headset) this.headset(ch, cfg.headset);
    if (cfg.medal) this.medal(ch);
    if (cfg.phone) this.phone(ch, cfg.phone);
    // accessories receive the character key light like the rest of the fighter
    ch.group.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => addFighterKey(m, ch.fighterKey)); });
  }

  // local offset of a world(rest) point relative to a bone head
  local(ch, boneName, p) { return p.clone().sub(ch.rest[boneName].head); }

  glasses(ch, g) {
    if (g.style === 'acetate') return this.acetate(ch, g);
    const eL = ch.rest['eye.L'].head, eR = ch.rest['eye.R'].head;
    const c = eL.clone().add(eR).multiplyScalar(0.5);
    const ipd = eL.distanceTo(eR);
    const style = g.style;
    // (nylor: a fine metal bar over the top of each lens and down its sides, the bottom of the lens held by a nylon
    // thread (only the lens's polished edge shows there); wide lenses set a little wider apart than the eyes)
    const nylor = style === 'nylor';
    // (a fighter's own frame, from his photos: g.lw lens width and g.half lens centre in eye distances, g.lh lens height in
    // lens widths, g.rim the frame's thickness in metres)
    const lw = ipd * (g.lw ?? (style === 'thick' ? 0.86 : nylor ? 0.92 : 0.8)), lh = lw * (g.lh ?? (style === 'thick' ? 0.58 : nylor ? 0.48 : 0.52));
    const t = g.rim ?? (style === 'thick' ? 0.0045 : style === 'half' ? 0.0028 : nylor ? 0.0011 : 0.0014);
    const depth = style === 'thick' ? 0.004 : 0.0022;
    // g.color is authored in sRGB
    const fc = new THREE.Color().setRGB(...g.color, THREE.SRGBColorSpace);
    const frameMat = style === 'metal' || nylor
      ? new THREE.MeshPhysicalMaterial({ color: fc, metalness: 0.85, roughness: 0.3 })
      : new THREE.MeshPhysicalMaterial({ color: fc, roughness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.15, specularIntensity: 0.5 });
    const grp = new THREE.Group();
    const zFront = 0.024;
    const half = ipd * (g.half ?? (nylor ? 0.54 : 0.5));
    for (const sgn of [1, -1]) {
      const cx = sgn * half;
      // half-rim (browline): heavy top bar, the bottom of the lens is held by a nylon thread (practically invisible)
      const top = style === 'half' ? t * 1.6 : nylor ? t * 1.5 : t, bottom = style === 'half' || nylor ? t * 0.12 : t;
      const shape = nylor ? browShape(lw, lh, lh * 0.2, t, top, 0.42) : ringShape(lw, lh, lh * 0.28, t, top, bottom);
      const fg = new THREE.ExtrudeGeometry(shape, { depth: nylor ? 0.0012 : depth, bevelEnabled: style !== 'half' && !nylor, bevelSize: depth * 0.25, bevelThickness: depth * 0.25, bevelSegments: 2, curveSegments: 12 });
      fg.translate(0, 0, nylor ? -0.0006 : -depth / 2);
      const frame = new THREE.Mesh(fg, frameMat);
      frame.position.set(cx, 0, zFront);
      frame.rotation.y = sgn * (nylor ? 0.32 : 0.12); // slight wrap (more for wide lenses: the far one would stand off the face)
      grp.add(frame);
      if (nylor) {
        // the lens's polished edge below the bar: a faint light line
        const edge = new THREE.Mesh(new THREE.ExtrudeGeometry(ringShape(lw - t * 0.6, lh - t * 0.6, lh * 0.3, 0.00045), { depth: 0.0008, bevelEnabled: false, curveSegments: 12 }), this.edgeMat);
        edge.position.set(cx, -t * 0.1, zFront - 0.0009); edge.rotation.y = frame.rotation.y;
        edge.renderOrder = 5;
        grp.add(edge);
      }
      // (thin anti-reflective lenses: a fainter veil, the eyes clear behind them)
      if (nylor && !this.arMat) { this.arMat = this.lensMat.clone(); this.arMat.envMapIntensity = 0.25; this.arMat.clearcoat = 0.6; }
      const lens = new THREE.Mesh(new THREE.ShapeGeometry(nylor ? lensShape(lw - t, lh - t, lh * 0.2, lh * 0.38) : roundedRect(lw - t, lh - t, lh * 0.25)), nylor ? this.arMat : this.lensMat);
      lens.position.set(cx, 0, zFront - 0.001); lens.rotation.y = sgn * (nylor ? 0.32 : 0.12);
      lens.renderOrder = 5;
      grp.add(lens);
      // temple arm towards the ear
      const armLen = 0.105;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(nylor ? 0.0012 : t * 0.8, style === 'thick' ? 0.007 : nylor ? 0.0018 : 0.003, armLen), frameMat);
      arm.position.set(sgn * (half + lw / 2 + 0.002), lh * 0.18 + (nylor ? lh * 0.18 : 0), zFront - armLen / 2);
      arm.rotation.y = -sgn * 0.08;
      grp.add(arm);
      // nose pad
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.003, 8, 6), this.lensMat);
      pad.position.set(sgn * 0.009, -lh * 0.15, zFront - 0.006);
      grp.add(pad);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(2 * half - lw * 0.96, t * 0.9, nylor ? 0.0012 : depth), frameMat);
    bridge.position.set(0, nylor ? lh * 0.3 : lh * 0.18, zFront + (nylor ? 0.0012 : 0.002));
    grp.add(bridge);
    grp.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
    const headB = ch.bones.head;
    // lens centre slightly below the pupils: the eyes sit in the upper half of the lens, the top rim under the brows
    // (g.dy: a fighter's own, in metres, from his photos: Olsi's big frames sit a centimetre lower)
    grp.position.copy(this.local(ch, 'head', c)).add(new THREE.Vector3(0, g.dy ?? -0.0025, 0));
    headB.add(grp);
  }

  // Olsi's frames (style 'acetate', measured on her photos over the distance between her eyes): one thick matte black
  // front, the lenses squared at the top and rounder below, their outer sides drawing in; a straight bar across the
  // top over the bridge; the hinges at the top outer corners; flat, deep temples running back along her head (pushed
  // out wherever it is wider, measured on the head's own vertices) onto the top of her ears, bending down behind them.
  acetate(ch, g) {
    const eL = ch.rest['eye.L'].head, eR = ch.rest['eye.R'].head;
    const c = eL.clone().add(eR).multiplyScalar(0.5);
    const ipd = eL.distanceTo(eR);
    const lw = ipd * (g.lw ?? 1.0), lh = lw * (g.lh ?? 0.72), half = ipd * (g.half ?? 0.67);
    const t = g.rim ?? 0.0036, top = t * (g.top ?? 1.1), bottom = t * (g.bottom ?? 0.8), depth = 0.0052, taper = lw * (g.taper ?? 0.17);
    // the bridge: a thick block a little under the top line, between the lenses' rounded inner top corners
    const gap = 2 * (half - lw / 2), bw = gap + 2 * t * 0.9;
    const bT = lh / 2 - lh * (g.bridge?.[0] ?? 0.1), bB = lh / 2 - lh * (g.bridge?.[1] ?? 0.32);
    const dy = g.dy ?? -0.0085, tilt = g.tilt ?? 0.09;
    const head = ch.meshes && ch.meshes.head;
    const width = this.headWidth(head, ch.rest.head.head, eL.y);
    // the front stands clear of the face: of the cheeks under the rims, the frame tilted; the bridge rests on the nose
    let zFront = g.z ?? 0.025;
    if (width) {
      const oy = c.y + dy;
      for (const v of width.V) {
        const x = v[0] - c.x, yl = v[1] - oy;
        if (Math.abs(yl) > lh / 2 + 0.001) continue;
        const ax = Math.abs(x);
        const onBridge = ax < bw / 2 && yl < bT + 0.001 && yl > bB - 0.001;
        // (the inner rims sit beside the nose, on it at the pads: only the bar and the rest of the rims push)
        const inRing = Math.abs(ax - half) < lw / 2 + 0.001 && ax > half - lw / 2 + t + 0.003;
        const inHole = Math.abs(ax - half) < lw / 2 - t && yl > -lh / 2 + bottom && yl < lh / 2 - top;
        const rim = inRing && !inHole;
        if (!(onBridge || rim)) continue;
        // (the bridge sits on the nose: its back may touch it by a millimetre, where a real one has its pads)
        zFront = Math.max(zFront, v[2] - c.z + depth / 2 + (rim ? 0.0015 : -0.001) - yl * Math.sin(tilt));
      }
    }
    const fc = new THREE.Color().setRGB(...g.color, THREE.SRGBColorSpace);
    const mat = new THREE.MeshPhysicalMaterial({ color: fc, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.4, specularIntensity: 0.45 });
    const grp = new THREE.Group(), front = new THREE.Group();
    grp.add(front);
    const bevel = { depth: depth - 0.0016, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 3, curveSegments: 10 };
    const wrap = 0.05;
    for (const sgn of [1, -1]) {
      const cx = sgn * half;
      const ring = acetateLens(lw, lh, taper, [lh * 0.32, lh * 0.25, 0.0012, 0.003], sgn);
      // (the opening's top corners round, about a centimetre, the inner one the roundest: it flows into the bridge)
      const hw = lw - 2 * t, hh = lh - top - bottom, rc = lw * (g.corner ?? 0.17);
      const RH = [lh * 0.32 - t, lh * 0.25 - t, rc, rc * 1.2];
      ring.holes.push(acetateLens(hw, hh, taper * hh / lh, RH, sgn, (bottom - top) / 2));
      const fg = new THREE.ExtrudeGeometry(ring, bevel);
      fg.translate(0, 0, -depth / 2 + 0.0008);
      const frame = new THREE.Mesh(fg, mat);
      frame.position.set(cx, 0, zFront);
      frame.rotation.y = sgn * wrap;
      front.add(frame);
      // (prescription lenses with an anti-reflective coat: seen at a slant they reflect a little, not a grey pane)
      if (!this.acMat) { this.acMat = this.lensMat.clone(); this.acMat.envMapIntensity = 0.32; this.acMat.clearcoat = 0.6; }
      const lens = new THREE.Mesh(new THREE.ShapeGeometry(acetateLens(hw + 0.0006, hh + 0.0006, taper * hh / lh, RH, sgn, (bottom - top) / 2), 10), this.acMat);
      lens.position.set(cx, 0, zFront - 0.0012); lens.rotation.y = frame.rotation.y;
      lens.renderOrder = 5;
      front.add(lens);
      // the hinge block behind the top outer corner
      const hinge = new THREE.Mesh(new THREE.BoxGeometry(t * 1.3, top * 2.1, 0.009), mat);
      hinge.position.set(sgn * (half + lw / 2 - t * 0.55), lh / 2 - top * 1.05, zFront - depth / 2 - 0.0045 - Math.sin(wrap) * lw / 2);
      front.add(hinge);
    }
    // the bridge (the lenses' inner sides come forward a little with the wrap)
    const bar = new THREE.Mesh(new THREE.ExtrudeGeometry(roundedPoly([[-bw / 2, bB, 0.0015], [bw / 2, bB, 0.0015], [bw / 2, bT, 0.001], [-bw / 2, bT, 0.001]]), bevel), mat);
    bar.geometry.translate(0, 0, -depth / 2 + 0.0008);
    bar.position.z = zFront + Math.sin(wrap) * lw / 2 * 0.9;
    front.add(bar);
    front.rotation.x = tilt;  // pantoscopic tilt: the bottom of the frame nearer the cheeks
    // the temples: from the hinges back along the head onto the ears
    const origin = c.clone().add(new THREE.Vector3(0, dy, 0));
    for (const sgn of [1, -1]) {
      const hingeP = new THREE.Vector3(sgn * (half + lw / 2 - t * 0.55), lh / 2 - top * 1.05, zFront - depth / 2 - 0.009 - Math.sin(wrap) * lw / 2);
      hingeP.applyAxisAngle(new THREE.Vector3(1, 0, 0), tilt);
      const pts = [hingeP];
      const ear = width && width.ear(sgn);
      // (no head to measure: straight back, a little apart)
      const A = ear ? ear.clone().sub(origin) : hingeP.clone().add(new THREE.Vector3(sgn * 0.01, -0.012, -0.1));
      const n = 6;
      for (let i = 1; i <= n; i++) {
        const p = hingeP.clone().lerp(A, i / n);
        if (width && i < n) {
          const w = width.at(sgn, p.y + origin.y, p.z + origin.z);
          if (w > 0) p.x = sgn * Math.max(Math.abs(p.x), w + 0.0024);
        }
        pts.push(p);
      }
      // (chunky acetate temples, as in her profile photo: ~8.5 mm tall at the hinge)
      const hT = g.temple ?? top * 1.6, hE = hT * 0.74, th = 0.0034;
      for (let i = 0; i < pts.length - 1; i++) {
        const f0 = i / (pts.length - 1), f1 = (i + 1) / (pts.length - 1);
        grp.add(taperBar(pts[i], pts[i + 1], hT + (hE - hT) * f0, hT + (hE - hT) * f1, th, mat));
      }
      // the end of the temple, down behind the ear
      const B = A.clone().add(new THREE.Vector3(-sgn * 0.003, -0.026, -0.016));
      grp.add(taperBar(A, B, hE, hE * 0.8, th, mat));
    }
    grp.traverse(o => { if (o.isMesh) o.castShadow = true; });
    grp.position.copy(this.local(ch, 'head', origin));
    ch.bones.head.add(grp);
  }

  // the head's half width at a height and depth (its own vertices, rest pose), and the top of each ear where a temple
  // rests: the ear is the outermost cluster beside the head's joint, a temple sits a little above its top
  headWidth(head, hj, eyeY) {
    if (!head) return null;
    const pa = head.geometry.attributes.position.array, ix = head.geometry.index.array;
    const used = new Uint8Array(pa.length / 3);
    for (let i = 0; i < ix.length; i++) used[ix[i]] = 1;
    const V = [];
    for (let i = 0; i < used.length; i++) if (used[i]) V.push([pa[3 * i], pa[3 * i + 1], pa[3 * i + 2]]);
    const at = (sgn, y, z) => {
      let m = 0;
      for (const v of V) if (v[0] * sgn > 0 && Math.abs(v[1] - y) < 0.006 && Math.abs(v[2] - z) < 0.006) m = Math.max(m, v[0] * sgn);
      return m;
    };
    const ear = (sgn) => {
      const s = V.filter(v => v[0] * sgn > 0 && v[1] > eyeY - 0.06 && v[1] < eyeY + 0.03 && v[2] > hj.z - 0.04 && v[2] < hj.z + 0.02);
      if (!s.length) return null;
      const mx = Math.max(...s.map(v => v[0] * sgn));
      const e = s.filter(v => v[0] * sgn > mx - 0.012);
      const ty = Math.max(...e.map(v => v[1]));
      const tops = e.filter(v => v[1] > ty - 0.006);
      const tz = tops.reduce((a, v) => a + v[2], 0) / tops.length;
      return new THREE.Vector3(sgn * (at(sgn, ty + 0.008, tz) + 0.0035), ty + 0.001, tz);
    };
    return { at, ear, V };
  }

  watch(ch, w) {
    const s = w.side;
    const wr = ch.rest[`wrist.${s}`].head, el = ch.rest[`lowerarm01.${s}`].head;
    const axis = wr.clone().sub(el).normalize();
    const p = wr.clone().addScaledVector(axis, -0.025);
    const grp = new THREE.Group();
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.006, 8, 28), w.metal ? new THREE.MeshStandardMaterial({ color: w.color, metalness: 0.9, roughness: 0.32 }) : new THREE.MeshStandardMaterial({ color: w.color, roughness: 0.6 }));
    band.scale.set(1, 0.72, 1.6);
    grp.add(band);
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.008, 24), new THREE.MeshPhysicalMaterial({ color: w.face, roughness: 0.1, clearcoat: 1, metalness: 0.2 }));
    face.rotation.x = Math.PI / 2; face.position.z = 0.0;
    face.position.set(0, 0.026, 0); face.rotation.set(0, 0, 0);
    grp.add(face);
    const screen = new THREE.Mesh(new THREE.CircleGeometry(0.014, 20), new THREE.MeshBasicMaterial({ color: 0x9fe8ff }));
    screen.rotation.x = -Math.PI / 2; screen.position.set(0, 0.0305, 0);
    screen.material.color.multiplyScalar(0.35);
    grp.add(screen);
    // orient: torus axis (z) along forearm, face on the back of the wrist (+y-ish)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
    grp.quaternion.copy(q);
    grp.rotateZ(s === 'L' ? -0.6 : 0.6);
    grp.traverse(o => { if (o.isMesh) o.castShadow = true; });
    grp.position.copy(this.local(ch, `lowerarm02.${s}`, p));
    ch.bones[`lowerarm02.${s}`].add(grp);
  }

  bracelet(ch, b) {
    const s = b.side;
    const wr = ch.rest[`wrist.${s}`].head, el = ch.rest[`lowerarm01.${s}`].head;
    const axis = wr.clone().sub(el).normalize();
    const p = wr.clone().addScaledVector(axis, -0.02 - (b.off || 0));
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.036, b.thin ? 0.0018 : 0.0035, 6, 24), b.metal ? new THREE.MeshStandardMaterial({ color: b.color, metalness: 1, roughness: 0.25 }) : new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.7 }));
    m.scale.set(1, 0.75, 1);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
    m.position.copy(this.local(ch, `lowerarm02.${s}`, p));
    m.castShadow = true;
    ch.bones[`lowerarm02.${s}`].add(m);
  }

  chain(ch, c) {
    const n1 = ch.rest.neck01.head, sp = ch.rest.spine01.head;
    const pts = [];
    const cz = n1.z + 0.005;
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.sin(a) * 0.075, n1.y - 0.035 - (Math.cos(a) > 0 ? Math.cos(a) * 0.09 : Math.cos(a) * 0.01), cz + Math.cos(a) * 0.065));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const gold = new THREE.MeshStandardMaterial({ color: c.color, metalness: 1, roughness: 0.22 });
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.0018, 6, true), gold);
    m.position.copy(new THREE.Vector3().sub(ch.rest.spine01.head));
    const pend = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, 0.003), gold);
    pend.position.copy(pts[0]).sub(ch.rest.spine01.head).add(new THREE.Vector3(0, -0.012, 0.004));
    ch.bones.spine01.add(m); ch.bones.spine01.add(pend);
  }

  // a call-centre headset on the head bone: the earpiece over one ear (found on the head mesh), the band over the
  // top of the head to a pad above the other ear, resting on the hair (cfg.press: how far out between the scalp and
  // the hair's outline it rests; 1 = on top of the outline: lower, a full head of hair buries it), and the
  // microphone boom curving forward to the corner of the mouth
  headset(ch, cfg) {
    const head = ch.meshes.head?.geometry?.attributes.position, hair = ch.meshes.hair?.geometry?.attributes.position;
    if (!head) return;
    const sg = cfg.side === 'L' ? 1 : -1; // (+x is the character's left)
    const eye = ch.rest[cfg.side === 'L' ? 'eye.L' : 'eye.R'].head, eyeO = ch.rest[cfg.side === 'L' ? 'eye.R' : 'eye.L'].head;
    // the ear: the outermost point of the head at eye height, behind the eye
    let ear = null;
    for (let i = 0; i < head.count; i++) {
      const x = head.getX(i), y = head.getY(i), z = head.getZ(i);
      if (Math.abs(y - eye.y) < 0.035 && z < eye.z - 0.05 && z > eye.z - 0.13 && (!ear || x * sg > ear.x * sg)) ear = new THREE.Vector3(x, y, z);
    }
    if (!ear) return;
    // the earpiece rests on the hair, not on the scalp under it: a curly bob stands 3-5 cm out past the ear and buried
    // the cup (it showed through the strands only when the hair swung). How far out the hair stands round a point on
    // the side of the head: most of its strands (85th percentile), a few millimetres sunk in
    const hairOut = (at, s) => {
      if (!hair) return 0;
      const d = [];
      for (let i = 0; i < hair.count; i++) {
        if (Math.abs(hair.getY(i) - at.y) < 0.03 && Math.abs(hair.getZ(i) - at.z) < 0.03) d.push((hair.getX(i) - at.x) * s);
      }
      if (d.length < 20) return 0;
      d.sort((a, b) => a - b);
      return THREE.MathUtils.clamp(d[Math.floor(d.length * 0.85)] - 0.004, 0, 0.04);
    };
    const earO = ear.clone(); earO.x = -ear.x;
    const lift = hairOut(ear, sg);
    const cupAxis = new THREE.Vector3(sg, 0, 0), earC = ear.clone().addScaledVector(cupAxis, lift);
    // the band, in the plane through both ears: an arc over the head from the top of the earpiece to the pad, resting
    // between the scalp and the hair's outline (press). The outlines are polar, round the line through the ears (the
    // farthest point of the scalp and of the hair at each angle), so the arc follows the hair down the sides as well
    // as over the top: with the earpiece out on the hair, a half ellipse rose straight up from it and kinked where it
    // met the top of the hair
    const zc = ear.z + 0.012, cy = ear.y, NB = 33, press = cfg.press ?? 0.95;
    const polar = (src) => {
      const r = new Float32Array(NB);
      for (let i = 0; i < src.count; i++) {
        if (Math.abs(src.getZ(i) - zc) > 0.03) continue;
        const u = src.getX(i) * sg, v = src.getY(i) - cy, an = Math.atan2(v, u); // (0: the earpiece's side, PI: the pad's)
        if (an < -0.15 || an > Math.PI + 0.15) continue;
        const k = Math.round(THREE.MathUtils.clamp(an / Math.PI, 0, 1) * (NB - 1));
        r[k] = Math.max(r[k], Math.hypot(u, v));
      }
      // (a strand standing out alone does not dent the arc: each angle takes the mean of its neighbours' farthest)
      return Array.from(r, (_, k) => { let sum = 0, c = 0; for (let d = -2; d <= 2; d++) { const x = r[k + d]; if (x > 0) { sum += x; c++; } } return c ? sum / c : 0; });
    };
    const rS = polar(head), rH = hair ? polar(hair) : rS;
    const rest = (an) => {
      const f = THREE.MathUtils.clamp(an / Math.PI, 0, 1) * (NB - 1), k = Math.min(NB - 2, Math.floor(f)), t = f - k;
      const at = (r) => r[k] * (1 - t) + r[k + 1] * t;
      const s0 = at(rS) || at(rH), h0 = at(rH) || s0;
      return s0 + Math.max(0, h0 - s0) * press + 0.006;
    };
    // the pad above the other ear, on the outline the band follows (the band's own clearance is the pad's half
    // thickness)
    const aP = Math.PI - Math.atan2(0.035, Math.abs(earO.x) + 0.005), rP = rest(aP) - 0.004;
    const padN = new THREE.Vector3(sg * Math.cos(aP), Math.sin(aP), 0), padPos = padN.clone().multiplyScalar(rP).add(new THREE.Vector3(0, cy, zc));
    // the ends: on top of the earpiece's rim and of the pad
    const e0 = new THREE.Vector2((earC.x + sg * 0.008) * sg, cy + 0.03 - cy), e1 = new THREE.Vector2(padPos.x * sg, padPos.y + 0.006 - cy);
    const a0 = Math.atan2(e0.y, e0.x), a1 = Math.atan2(e1.y, e1.x), d0 = e0.length() - rest(a0), d1 = e1.length() - rest(a1);
    const pts = [], n = 20;
    for (let j = 0; j <= n; j++) {
      const t = j / n, an = a0 + (a1 - a0) * t;
      // (the ends' offsets from the outline fade out over the first and last quarter of the arc)
      const r = rest(an) + d0 * Math.max(0, 1 - t / 0.25) ** 2 + d1 * Math.max(0, 1 - (1 - t) / 0.25) ** 2;
      pts.push(new THREE.Vector3(sg * Math.cos(an) * r, cy + Math.sin(an) * r, zc));
    }
    const grp = new THREE.Group();
    const plastic = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0e, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 });
    const metal = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, metalness: 0.9, roughness: 0.3 });
    grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.004, 6), plastic));
    // earpiece: a padded cup over the ear, a silver ring on its back
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.022, 24), plastic);
    cup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), cupAxis); cup.position.copy(earC).addScaledVector(cupAxis, 0.012);
    grp.add(cup);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0025, 6, 24), metal);
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), cupAxis); ring.position.copy(earC).addScaledVector(cupAxis, 0.024);
    grp.add(ring);
    // the other end: a small rounded pad lying on the hair above the other ear, tilted with the curve of the head and
    // sunk a few millimetres among the strands (a flat 5 cm box standing off the hair read as a sticker)
    const pad = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.02, 4, 12), plastic);
    pad.geometry.rotateX(Math.PI / 2); pad.geometry.scale(0.6, 1, 1); // (long front to back, flat against the hair)
    pad.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), padN); pad.position.copy(padPos); grp.add(pad);
    // microphone boom: from the cup forward and down along the cheek to beside the mouth, a foam tip at its end
    const mouth = new THREE.Vector3((eye.x + eyeO.x) / 2 + sg * 0.03, eye.y - 0.075, eye.z + 0.005);
    const b0 = earC.clone().addScaledVector(cupAxis, 0.022).add(new THREE.Vector3(0, -0.012, 0.012));
    const b1 = b0.clone().lerp(mouth, 0.45).add(new THREE.Vector3(sg * 0.03, -0.02, 0.01));
    const b2 = mouth.clone().add(new THREE.Vector3(sg * 0.012, -0.004, 0.02));
    grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([b0, b1, b2]), 20, 0.0022, 6), metal));
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.007, 10, 8), plastic);
    tip.scale.set(1, 1, 1.4); tip.position.copy(b2); grp.add(tip);
    grp.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    grp.position.sub(ch.rest.head.head);
    ch.bones.head.add(grp);
  }

  // a phone held in the palm, its screen lit, for the win pose (Fighter.syncRender shows it from frame `from` of the
  // win clip; hidden everywhere else)
  phone(ch, cfg) {
    const s = cfg.side || 'R', R = (n) => ch.rest[n].head;
    const W = R(`wrist.${s}`), K = R(`finger3-1.${s}`), f2 = R(`finger2-1.${s}`), f5 = R(`finger5-1.${s}`);
    const dir = K.clone().sub(W).normalize(), across = f2.clone().sub(f5).normalize();
    const palm = new THREE.Vector3().crossVectors(dir, across).normalize();
    if (s === 'R') palm.negate();
    const z = palm.clone().addScaledVector(dir, -palm.dot(dir)).normalize(), x = new THREE.Vector3().crossVectors(dir, z);
    const grp = new THREE.Group();
    const dark = new THREE.MeshPhysicalMaterial({ color: 0x15161a, roughness: 0.35, metalness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.15 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.154, 0.009), dark);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.143), new THREE.MeshStandardMaterial({ color: 0x10141c, emissive: 0x6f9cd8, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0 }));
    screen.position.z = 0.0046;
    // the camera module on its back, so that it reads as a phone from the front too (he holds it facing himself)
    const cam = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.03, 0.003), new THREE.MeshPhysicalMaterial({ color: 0x2a2c31, roughness: 0.25, metalness: 0.6, clearcoat: 1 }));
    cam.position.set(-0.018, 0.052, -0.006);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.002, 16), new THREE.MeshPhysicalMaterial({ color: 0x050608, roughness: 0.05, metalness: 0.2, clearcoat: 1 }));
    lens.rotation.x = Math.PI / 2; lens.position.set(-0.022, 0.056, -0.008);
    const lens2 = lens.clone(); lens2.position.set(-0.014, 0.046, -0.008);
    grp.add(body, screen, cam, lens, lens2);
    // in the palm: lengthwise along the hand, the screen facing out of it, its bottom on the heel of the hand and its
    // top tilted up off the fingers (flat over the whole hand, the relaxed fingers' curl went through it)
    grp.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, dir, z)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), cfg.tilt ?? 0.3));
    grp.position.copy(W).addScaledVector(dir, cfg.along ?? 0.09).addScaledVector(palm, cfg.lift ?? 0.034).sub(W);
    grp.visible = false;
    grp.userData.from = cfg.from || 0;
    grp.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    ch.bones[`wrist.${s}`].add(grp);
    ch.winProp = grp;
  }

  medal(ch) {
    // finisher medal: the ribbon is draped on the actual shirt surface (rest pose) so it never sinks into it
    const n1 = ch.rest.neck01.head;
    const surf = ch.meshes.shirt || ch.meshes.body;
    const P = surf.geometry.attributes.position;
    const frontZ = (x, y) => {
      let best = -Infinity;
      for (let i = 0; i < P.count; i++) {
        const px = P.getX(i), py = P.getY(i), pz = P.getZ(i);
        if (Math.abs(px - x) < 0.014 && Math.abs(py - y) < 0.014 && pz > best) best = pz;
      }
      return best > -Infinity ? best : n1.z + 0.1;
    };
    const grp = new THREE.Group();
    const ribbonMat = new THREE.MeshStandardMaterial({ color: 0x1d4fa8, roughness: 0.55, side: THREE.DoubleSide });
    const drop = 0.19, W = 0.011;
    for (const s of [1, -1]) {
      const pts = [];
      for (let k = 0; k <= 12; k++) {
        const t = k / 12;
        const x = s * (0.055 * (1 - t) + 0.006 * t), y = n1.y - 0.015 - drop * t;
        pts.push(new THREE.Vector3(x, y, frontZ(x, y) + 0.004));
      }
      const pos = [], idx = [];
      for (let k = 0; k < pts.length; k++) {
        const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
        const tng = b.clone().sub(a).normalize();
        const w = new THREE.Vector3().crossVectors(tng, new THREE.Vector3(0, 0, 1)).normalize().multiplyScalar(W);
        pos.push(pts[k].x + w.x, pts[k].y + w.y, pts[k].z, pts[k].x - w.x, pts[k].y - w.y, pts[k].z);
        if (k > 0) { const o = (k - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      grp.add(new THREE.Mesh(g, ribbonMat));
    }
    const gold = new THREE.MeshStandardMaterial({ color: 0xcfa24a, metalness: 1, roughness: 0.3 });
    const my = n1.y - 0.015 - drop - 0.028;
    const med = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.004, 32), gold);
    med.rotation.x = Math.PI / 2;
    med.position.set(0, my, frontZ(0, my) + 0.006);
    grp.add(med);
    grp.traverse(o => { if (o.isMesh) o.castShadow = true; });
    grp.position.sub(ch.rest.spine01.head);
    ch.bones.spine01.add(grp);
  }

  update() {}
}
