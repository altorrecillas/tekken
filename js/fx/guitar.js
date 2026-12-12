// Olsi's electric guitar (her PUÑETALITY, js/fight/fatality.js OLSI): a solid-body electric of our own design (an
// offset double cutaway, no maker's shape and no logo), vintage white with a black pickguard, two humbuckers, a
// hardtail bridge, a maple neck with a rosewood board and 22 frets, a black-faced headstock with three tuners a side.
// Built from code. It is played, then swung by the neck into the loser's head: a corner of the lower bout breaks off
// (the chunk flies, splinters with it), three strings snap and whip about, and the blood runs down the white body and
// drips off its lowest edge.
//
// Its own frame (the whole guitar's group): +Y along the neck towards the headstock, +Z out of its face (the strings'
// side), +X its treble side (X = Y × Z); the origin on the neck's line where the neck leaves the body (the 17th fret),
// halfway through the body's thickness. Metres. js/fight/guitarpath.js has its path and where the hands hold it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attachInFist } from './aloesword.js';

// measures (also in guitarpath.js, which has no three.js: keep them the same)
export const GTR = {
  scale: 0.648, nut: 0.405, bridge: -0.243, bodyZ: 0.0225, board: 0.033, strings: 0.0358,
  neckAxisZ: 0.019, // the middle of the neck's thickness (where a fist closes round it)
  impact: [-0.162, -0.245, 0], // the corner of the lower bout that hits (its bass edge)
  bleed: [-0.118, -0.25], // the middle of the blood on it (by the break: the corner itself is gone)
};
const FRET = (n) => GTR.nut - GTR.scale * (1 - Math.pow(2, -n / 12));
// the neck's width at y (43 mm at the nut, 56.5 at the last fret)
const NECK_W = (y) => 0.043 + (0.0565 - 0.043) * (GTR.nut - y) / (GTR.nut - FRET(22));

function rng(seed) { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ------------------------------------------------------------------ the body's outline
// (bass side from the neck pocket round the long horn and down, the bottom, the treble side up to the short horn and
// back to the pocket; a smooth curve through these, the pocket's edge straight)
const OUTLINE = [
  [-0.029, 0.000], [-0.033, 0.036], [-0.040, 0.072], [-0.050, 0.101], [-0.066, 0.121], [-0.086, 0.124], [-0.104, 0.110],
  [-0.121, 0.081], [-0.138, 0.040], [-0.150, -0.006], [-0.152, -0.052], [-0.145, -0.095], [-0.136, -0.128], [-0.147, -0.186],
  [-0.166, -0.248], [-0.160, -0.308], [-0.130, -0.354], [-0.070, -0.385], [0.000, -0.392], [0.075, -0.382], [0.134, -0.347],
  [0.165, -0.290], [0.170, -0.226], [0.155, -0.166], [0.133, -0.117], [0.140, -0.062], [0.143, -0.012], [0.135, 0.030],
  [0.117, 0.058], [0.094, 0.072], [0.073, 0.064], [0.057, 0.040], [0.044, 0.014], [0.029, 0.000],
];
function outlinePoints() {
  const c = new THREE.CatmullRomCurve3(OUTLINE.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  return c.getSpacedPoints(150).map((p) => new THREE.Vector2(p.x, p.y));
}
// the break: a jagged line across the lower bout's bass corner, from the outline at the bottom up to the waist
const BREAK = [[-0.118, -0.318], [-0.124, -0.291], [-0.097, -0.268], [-0.116, -0.241], [-0.103, -0.214], [-0.129, -0.197]];
function breakShape(pts) {
  // the outline's points nearest the jagged line's two ends: the chunk is the outline between them and the line
  const near = (x, y) => { let bi = 0, bd = 1e9; pts.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi; };
  const iA = near(-0.152, -0.178), iB = near(-0.140, -0.336);
  const arc = pts.slice(Math.min(iA, iB), Math.max(iA, iB) + 1); // (A at the waist, down the bass edge to B)
  const jag = [arc[arc.length - 1], ...BREAK.map(([x, y]) => new THREE.Vector2(x, y)), arc[0]];
  // the chunk's outline: down the edge from A to B, then back up the jagged line
  const poly = [...arc, ...jag.slice(1, -1).map((p) => p.clone())];
  // (for the shader's cut: the jagged line from end to end, closed round well outside the body: the cut follows the
  // break exactly and takes the whole edge with it)
  const cut = [...jag.map((p) => p.clone()), new THREE.Vector2(-0.3, jag[jag.length - 1].y + 0.02), new THREE.Vector2(-0.3, jag[0].y - 0.04)];
  return { poly, jag, cut };
}

// ------------------------------------------------------------------ shading: the blood on it, the break
const NOISE = `
float gtH( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float gtN( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( gtH( i ), gtH( i + vec2( 1, 0 ) ), f.x ), mix( gtH( i + vec2( 0, 1 ) ), gtH( i + vec2( 1, 1 ) ), f.x ), f.y ); }
float gtF( vec2 p ) { return gtN( p ) * 0.55 + gtN( p * 2.13 + 7.1 ) * 0.3 + gtN( p * 4.7 + 3.3 ) * 0.15; }`;
// the blood: a soaked patch round where it hit (uBP, radius uBR), runs from it down the body (local -Y, as it hangs
// from her hand neck up) as long as uRun, spatter round it (uSpat), wet at the bottom edge where it gathers (uPool)
const BLOOD = `
uniform vec4 uBP; uniform float uRun, uSpat, uPool;
float gtBlood( vec3 P ) {
  if ( uBP.w <= 0.0 ) return 0.0;
  vec2 d = P.xy - uBP.xy;
  // (a wet stain: big lobes and a fine ragged edge, sharp, not a blur)
  float n = gtF( P.xy * 13.0 + P.z * 8.0 ) * 0.75 + gtN( P.xy * 95.0 ) * 0.25;
  float core = 1.0 - smoothstep( uBP.w * 0.93, uBP.w, length( d * vec2( 1.0, 0.8 ) ) * ( 0.6 + 0.75 * n ) );
  // runs: columns 7 mm wide, each its own length and wobble, from the patch down
  float col = floor( ( P.x - uBP.x ) / 0.007 ), cx = ( col + 0.5 ) * 0.007 + uBP.x;
  float h = gtH( vec2( col, 3.7 ) ), wob = ( gtN( vec2( P.y * 60.0, col * 1.7 ) ) - 0.5 ) * 0.004;
  float near = 1.0 - smoothstep( 0.03, 0.09, abs( cx - uBP.x ) );
  float len = uRun * ( 0.35 + 0.65 * h ) * near, below = uBP.y - P.y;
  float run = ( h > 0.35 && below > 0.0 && below < len ) ? 1.0 - smoothstep( 0.0011 + 0.0015 * h, 0.0024 + 0.002 * h, abs( P.x - cx - wob ) ) : 0.0;
  run *= 1.0 - smoothstep( len - 0.012, len, below );
  // the drop at the end of each run, a little wider
  run = max( run, ( h > 0.35 && len > 0.01 ) ? 1.0 - smoothstep( 0.002, 0.0045, length( vec2( P.x - cx - wob, below - len + 0.003 ) ) ) : 0.0 );
  // (and blood thrown across the face of it running down too, each from its own drop higher up: the further from
  // the patch, the fewer and the shorter)
  float h2 = gtH( vec2( col, 9.1 ) ), ys = uBP.y + 0.015 + 0.2 * gtH( vec2( col, 5.3 ) ) * h2;
  float len2 = uRun * 0.75 * ( 0.3 + 0.7 * h2 ) * ( 1.0 - smoothstep( 0.07, 0.19, abs( cx - uBP.x ) ) ), below2 = ys - P.y;
  float run2 = ( h2 > 0.5 && below2 > 0.0 && below2 < len2 ) ? 1.0 - smoothstep( 0.0009 + 0.0012 * h2, 0.002 + 0.0016 * h2, abs( P.x - cx - wob ) ) : 0.0;
  run2 *= 1.0 - smoothstep( len2 - 0.01, len2, below2 );
  if ( h2 > 0.5 && len2 > 0.008 ) run2 = max( run2, max( 1.0 - smoothstep( 0.0018, 0.004, length( vec2( P.x - cx - wob, below2 - len2 + 0.0025 ) ) ),
    1.0 - smoothstep( 0.0022, 0.0045, length( vec2( P.x - cx, below2 ) ) ) ) );
  run = max( run, run2 );
  // spatter: drops of two sizes round the patch, fewer further out
  float sp = 0.0;
  for ( int k = 0; k < 2; k++ ) {
    float sc = k == 0 ? 240.0 : 110.0;
    vec2 q = P.xy * sc + float( k ) * 13.1, c = floor( q );
    float dens = uSpat * ( k == 0 ? 0.36 : 0.18 ) * ( 1.0 - smoothstep( 0.07, 0.42, length( d ) ) );
    if ( gtH( c ) < dens ) { vec2 o = vec2( gtH( c + 3.1 ), gtH( c + 7.7 ) ); sp = max( sp, 1.0 - smoothstep( 0.18, 0.32, length( q - c - o ) ) ); }
  }
  float pool = uPool * ( 1.0 - smoothstep( -0.392, -0.36, P.y ) ) * smoothstep( 0.3, 0.6, gtF( P.xy * 25.0 ) + 0.25 * uPool );
  return clamp( max( max( core * smoothstep( 0.0, 0.25, uBP.w * 10.0 ), run ), max( sp, pool ) ), 0.0, 1.0 );
}`;
// (the chunk's polygon in the main body's shader: what is gone from it once broken)
const MAXP = 24;
function patch(mat, U, key, { chunkCut = false, raw = false, inv = null } = {}) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev && prev !== THREE.Material.prototype.onBeforeCompile) prev(sh, r);
    // (uGtrInv: world to the guitar's own frame; the chunk, once loose, has its own: inv)
    Object.assign(sh.uniforms, { uGtrInv: inv || U.inv, uBP: U.bp, uRun: U.run, uSpat: U.spat, uPool: U.pool, uBroken: U.broken, uPoly: U.poly, uPolyN: U.polyN, uGtCol: U.col });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGtP; uniform mat4 uGtrInv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvGtP = ( uGtrInv * modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vGtP; uniform float uBroken; uniform vec2 uPoly[ ${MAXP} ]; uniform int uPolyN; uniform vec3 uGtCol;${NOISE}${BLOOD}
      bool gtInPoly( vec2 p ) {
        bool c = false;
        for ( int i = 0; i < ${MAXP}; i++ ) {
          if ( i >= uPolyN ) break;
          vec2 a = uPoly[ i ], b = uPoly[ i == 0 ? uPolyN - 1 : i - 1 ];
          if ( ( a.y > p.y ) != ( b.y > p.y ) && p.x < ( b.x - a.x ) * ( p.y - a.y ) / ( b.y - a.y ) + a.x ) c = !c;
        }
        return c;
      }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${chunkCut ? '\tif ( uBroken > 0.5 && gtInPoly( vGtP.xy ) ) discard;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${raw ? `{ float g = gtN( vec2( vGtP.x * 900.0, vGtP.z * 60.0 + vGtP.y * 900.0 ) ); diffuseColor.rgb = mix( vec3( 0.7, 0.55, 0.36 ), vec3( 0.9, 0.8, 0.6 ), g ); }` : ''}
        float gtB = gtBlood( vGtP );
        diffuseColor.rgb = mix( diffuseColor.rgb, uGtCol * ( 0.75 + 0.5 * gtN( vGtP.xy * 90.0 ) ), gtB );`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\troughnessFactor = mix( roughnessFactor, 0.14, gtB );')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n\tmetalnessFactor = mix( metalnessFactor, 0.0, gtB );');
  };
  mat.customProgramCacheKey = () => 'guitar' + key;
  return mat;
}

// ------------------------------------------------------------------ pieces
// a box tapered along y: width w0 at y0 to w1 at y1, from z0 to z1
function taperBox(y0, y1, w0, w1, z0, z1) {
  const v = [[-w0 / 2, y0, z0], [w0 / 2, y0, z0], [w1 / 2, y1, z0], [-w1 / 2, y1, z0], [-w0 / 2, y0, z1], [w0 / 2, y0, z1], [w1 / 2, y1, z1], [-w1 / 2, y1, z1]];
  const F = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
  const pos = [];
  for (const [a, b, c, d] of F) pos.push(...v[a], ...v[b], ...v[c], ...v[a], ...v[c], ...v[d]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}
// the neck's back: a rounded C from one edge of the board to the other, from the heel up to the nut
function neckGeometry() {
  const ys = [], pos = [], idx = [];
  for (let y = -0.078; y < GTR.nut; y += 0.02) ys.push(y);
  ys.push(GTR.nut + 0.004);
  const NP = 14, top = 0.027;
  for (const y of ys) {
    const w = NECK_W(Math.min(y, FRET(22))), depth = 0.0215 + 0.0035 * Math.min(1, Math.max(0, (GTR.nut - y) / 0.4)); // (thicker up the neck)
    for (let i = 0; i <= NP; i++) {
      const a = Math.PI * (i / NP);
      // (a soft C: flatter than a half ellipse at the shoulders)
      const x = -Math.cos(a) * w / 2, z = top - Math.pow(Math.sin(a), 0.8) * depth;
      pos.push(x, y, z);
    }
  }
  const row = NP + 1;
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < NP; i++) {
    const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// the headstock's paddle (its own 2D: x across, s along it from the nut)
function headShape() {
  const P = [[-0.0215, 0], [-0.029, 0.03], [-0.043, 0.072], [-0.046, 0.125], [-0.041, 0.168], [-0.025, 0.19], [-0.008, 0.186], [0, 0.178],
    [0.008, 0.186], [0.025, 0.19], [0.041, 0.168], [0.046, 0.125], [0.043, 0.072], [0.029, 0.03], [0.0215, 0]];
  const c = new THREE.CatmullRomCurve3(P.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  return new THREE.Shape(c.getSpacedPoints(60).map((p) => new THREE.Vector2(p.x, p.y)));
}
const HEAD_TILT = 0.17; // (the headstock's angle back from the neck)
// a point on the headstock's face (x, s along it) in the guitar's frame
function headPoint(x, s, dz = 0) {
  const c = Math.cos(HEAD_TILT), sn = Math.sin(HEAD_TILT), z0 = 0.031;
  return new THREE.Vector3(x, GTR.nut + 0.004 + s * c + dz * sn, z0 - s * sn + dz * c);
}
const POSTS = [0.045, 0.092, 0.139]; // (the tuners' places along the headstock, each side)

// ------------------------------------------------------------------ the guitar
export function makeGuitar() {
  const U = {
    inv: { value: new THREE.Matrix4() }, invChunk: { value: new THREE.Matrix4() }, bp: { value: new THREE.Vector4(GTR.bleed[0], GTR.bleed[1], 0, 0) }, run: { value: 0 }, spat: { value: 0 }, pool: { value: 0 },
    broken: { value: 0 }, poly: { value: Array.from({ length: MAXP }, () => new THREE.Vector2()) }, polyN: { value: 0 },
    // (the blood's colour: a robot's oil, js/fx/oil.js, set by whoever uses it)
    col: { value: new THREE.Color(0.13, 0.004, 0.006) },
  };
  const root = new THREE.Group(); root.name = 'guitar';
  const mats = [], geos = [];
  const M = (m, key, o) => { mats.push(m); return patch(m, U, key, o); };
  const finish = M(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.86, 0.84, 0.77), roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.04, metalness: 0 }), 'body', { chunkCut: true });
  const chunkFinish = M(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.86, 0.84, 0.77), roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.04 }), 'chunk', { inv: U.invChunk });
  const guard = M(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.012, 0.012, 0.013), roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.08 }), 'guard', { chunkCut: true });
  const wood = M(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.78, 0.56, 0.32), roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.35 }), 'maple');
  const board = M(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.16, 0.075, 0.04), roughness: 0.62 }), 'board');
  const headFace = M(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.012, 0.012, 0.013), roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.18 }), 'head');
  const chrome = M(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.86, 0.87, 0.89), metalness: 1, roughness: 0.16 }), 'chrome');
  const nickel = M(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.8, 0.79, 0.76), metalness: 1, roughness: 0.3 }), 'nickel');
  const black = M(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.018, 0.018, 0.02), roughness: 0.42 }), 'black');
  const pearl = M(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.9, 0.88, 0.82), roughness: 0.3 }), 'pearl');
  const bone = M(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.9, 0.87, 0.78), roughness: 0.45 }), 'bone');
  const raw = M(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.8, 0.68, 0.5), roughness: 0.85, side: THREE.DoubleSide }), 'raw', { raw: true });
  const stringMat = M(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.75, 0.74, 0.7), metalness: 1, roughness: 0.25 }), 'string');
  const add = (geo, mat, parent = root) => { geos.push(geo); const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };

  // the body: the outline extruded, its edges rounded
  const pts = outlinePoints(), shape = new THREE.Shape(pts);
  const bev = 0.0045, T = 0.044;
  const bodyG = new THREE.ExtrudeGeometry(shape, { depth: T - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 4, curveSegments: 1 });
  bodyG.translate(0, 0, -T / 2 + bev);
  const body = add(bodyG, finish);
  // the chunk that breaks off, and the raw wood left along the break
  const { poly, jag, cut } = breakShape(pts);
  U.polyN.value = cut.length;
  for (let i = 0; i < cut.length; i++) U.poly.value[i].copy(cut[i]);
  const chunkG = new THREE.ExtrudeGeometry(new THREE.Shape(poly), { depth: T - 2 * bev, bevelEnabled: true, bevelThickness: bev * 0.8, bevelSize: bev * 0.6, bevelOffset: -bev * 0.6, bevelSegments: 2, curveSegments: 1 });
  chunkG.translate(0, 0, -T / 2 + bev);
  // (its own centre as its origin, so that it tumbles round itself once loose)
  chunkG.computeBoundingBox();
  const cc = chunkG.boundingBox.getCenter(new THREE.Vector3());
  chunkG.translate(-cc.x, -cc.y, -cc.z);
  const chunk = add(chunkG, chunkFinish);
  chunk.position.copy(cc); chunk.visible = false;
  // the break's face on the body: splintered, the fibres standing out a little
  {
    const pos = [], R = rng(31);
    for (let i = 0; i < jag.length - 1; i++) {
      const a = jag[i], b = jag[i + 1], n = 5;
      for (let k = 0; k < n; k++) {
        const p0 = a.clone().lerp(b, k / n), p1 = a.clone().lerp(b, (k + 1) / n);
        const j0 = (R() - 0.5) * 0.004, j1 = (R() - 0.5) * 0.004, zt = T / 2 - bev * 0.5, zb = -T / 2 + bev * 0.5;
        pos.push(p0.x + j0, p0.y, zb, p1.x + j1, p1.y, zb, p1.x - j1, p1.y, zt, p0.x + j0, p0.y, zb, p1.x - j1, p1.y, zt, p0.x - j0, p0.y, zt);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    var breakFace = add(g, raw); breakFace.visible = false;
  }
  // the pickguard (on the face, round both pickups)
  const PG = [[-0.031, -0.012], [-0.06, -0.018], [-0.092, -0.035], [-0.108, -0.07], [-0.11, -0.13], [-0.1, -0.18], [-0.07, -0.212], [-0.02, -0.222],
    [0.04, -0.221], [0.082, -0.203], [0.106, -0.165], [0.112, -0.11], [0.104, -0.06], [0.082, -0.03], [0.055, -0.016], [0.031, -0.012]];
  const pgC = new THREE.CatmullRomCurve3(PG.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  const pgShape = new THREE.Shape(pgC.getSpacedPoints(80).map((p) => new THREE.Vector2(p.x, p.y)));
  const pgG = new THREE.ExtrudeGeometry(pgShape, { depth: 0.0018, bevelEnabled: true, bevelThickness: 0.0004, bevelSize: 0.0006, bevelOffset: -0.0006, bevelSegments: 1, curveSegments: 1 });
  pgG.translate(0, 0, GTR.bodyZ + 0.0004);
  add(pgG, guard);
  // two humbuckers: black covers, two rows of six pole pieces
  const pole = new THREE.CylinderGeometry(0.0021, 0.0021, 0.0012, 10); pole.rotateX(Math.PI / 2);
  const poles = [];
  for (const py of [GTR.bridge + 0.047, GTR.bridge + 0.155]) {
    const cover = new THREE.Shape(), w = 0.035, h = 0.0195, r = 0.004;
    cover.moveTo(-w + r, -h); cover.lineTo(w - r, -h); cover.quadraticCurveTo(w, -h, w, -h + r); cover.lineTo(w, h - r); cover.quadraticCurveTo(w, h, w - r, h);
    cover.lineTo(-w + r, h); cover.quadraticCurveTo(-w, h, -w, h - r); cover.lineTo(-w, -h + r); cover.quadraticCurveTo(-w, -h, -w + r, -h);
    const cg = new THREE.ExtrudeGeometry(cover, { depth: 0.0085, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelOffset: -0.0012, bevelSegments: 2, curveSegments: 3 });
    cg.translate(0, py, GTR.bodyZ + 0.0022 + 0.0012);
    add(cg, black);
    // (a cream surround ring under it)
    const ring = new THREE.Shape(); const rw = w + 0.006, rh = h + 0.005;
    ring.moveTo(-rw, -rh); ring.lineTo(rw, -rh); ring.lineTo(rw, rh); ring.lineTo(-rw, rh); ring.lineTo(-rw, -rh);
    const hole = new THREE.Path(); hole.moveTo(-w, -h); hole.lineTo(-w, h); hole.lineTo(w, h); hole.lineTo(w, -h); hole.lineTo(-w, -h); ring.holes.push(hole);
    const rg = new THREE.ExtrudeGeometry(ring, { depth: 0.0022, bevelEnabled: false });
    rg.translate(0, py, GTR.bodyZ + 0.0022);
    add(rg, bone);
    for (const row of [-0.0085, 0.0085]) for (let i = 0; i < 6; i++) poles.push([(i - 2.5) * 0.0101, py + row]);
  }
  {
    const pg = mergeGeometries(poles.map(([x, y]) => pole.clone().translate(x, y, GTR.bodyZ + 0.0022 + 0.0012 + 0.0085 + 0.0018)));
    add(pg, nickel);
  }
  // the bridge: a plate, six saddles, the strings' ends through its back
  const plate = taperBox(GTR.bridge - 0.026, GTR.bridge + 0.014, 0.082, 0.082, GTR.bodyZ, GTR.bodyZ + 0.0032);
  add(plate, chrome);
  const saddles = [];
  for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.0104; saddles.push(taperBox(GTR.bridge - 0.006, GTR.bridge + 0.006, 0.0094, 0.0094, GTR.bodyZ + 0.0032, GTR.strings - 0.0006).translate(x, 0, 0)); }
  add(mergeGeometries(saddles), chrome);
  // knobs (volume, tone, tone) and the pickup selector on the horn, strap buttons, the jack
  const knob = new THREE.CylinderGeometry(0.0088, 0.0098, 0.015, 20); knob.rotateX(Math.PI / 2);
  for (const [x, y] of [[0.098, -0.272], [0.124, -0.302], [0.094, -0.33]]) add(knob.clone().translate(x, y, GTR.bodyZ + 0.0075), black);
  geos.push(knob);
  add(new THREE.CylinderGeometry(0.0065, 0.0065, 0.003, 16).rotateX(Math.PI / 2).translate(-0.098, 0.064, GTR.bodyZ + 0.0015), chrome);
  add(new THREE.CylinderGeometry(0.0012, 0.0012, 0.022, 8).rotateX(Math.PI / 2 - 0.35).translate(-0.098, 0.067, GTR.bodyZ + 0.012), chrome);
  add(new THREE.SphereGeometry(0.0032, 10, 8).translate(-0.098, 0.071, GTR.bodyZ + 0.022), black);
  add(new THREE.CylinderGeometry(0.0045, 0.0055, 0.008, 12).translate(0, -0.392, 0), chrome);
  add(new THREE.CylinderGeometry(0.0045, 0.0055, 0.008, 12).translate(-0.078, 0.128, 0), chrome);
  add(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 16).rotateZ(Math.PI / 2).rotateY(0.45).translate(0.150, -0.316, 0), chrome);

  // the neck, its board, the frets, the dots, the nut
  add(neckGeometry(), wood);
  add(taperBox(FRET(22) - 0.006, GTR.nut, NECK_W(FRET(22)) + 0.0005, NECK_W(GTR.nut), 0.027, GTR.board), board);
  const frets = [];
  for (let n = 1; n <= 22; n++) { const y = FRET(n), w = NECK_W(y); frets.push(taperBox(y - 0.0011, y + 0.0011, w, w, GTR.board - 0.0005, GTR.board + 0.0011)); }
  add(mergeGeometries(frets), nickel);
  const dot = new THREE.CircleGeometry(0.0031, 16), dots = [];
  for (const n of [3, 5, 7, 9, 12, 15, 17, 19, 21]) {
    const y = (FRET(n) + FRET(n - 1)) / 2;
    for (const x of n === 12 ? [-0.012, 0.012] : [0]) dots.push(dot.clone().translate(x, y, GTR.board + 0.0001));
  }
  add(mergeGeometries(dots), pearl);
  geos.push(dot);
  add(taperBox(GTR.nut, GTR.nut + 0.004, 0.043, 0.043, GTR.board - 0.001, GTR.board + 0.0035), bone);
  // the headstock: the paddle tilted back from the nut, a black face, the tuners
  const hs = new THREE.ExtrudeGeometry(headShape(), { depth: 0.0125, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelOffset: -0.0015, bevelSegments: 2, curveSegments: 1 });
  hs.translate(0, 0, -0.0125 - 0.0015);
  const hsM = new THREE.Matrix4().makeRotationX(-HEAD_TILT).setPosition(headPoint(0, 0));
  hs.applyMatrix4(hsM);
  add(hs, wood);
  const face = new THREE.ShapeGeometry(headShape()); face.translate(0, 0, 0.0002); face.applyMatrix4(hsM);
  add(face, headFace);
  // (where the neck meets the headstock: a volute of maple under the nut)
  add(taperBox(GTR.nut - 0.02, GTR.nut + 0.022, 0.043, 0.044, 0.006, 0.0225), wood);
  const tuners = [], posts = [], keys = [];
  const postG = new THREE.CylinderGeometry(0.0032, 0.0032, 0.011, 12); postG.rotateX(Math.PI / 2);
  const bushG = new THREE.CylinderGeometry(0.0052, 0.0052, 0.0022, 14); bushG.rotateX(Math.PI / 2);
  const housing = new THREE.BoxGeometry(0.012, 0.014, 0.011);
  const shaft = new THREE.CylinderGeometry(0.0017, 0.0017, 0.016, 8); shaft.rotateZ(Math.PI / 2);
  const button = new THREE.CylinderGeometry(0.0085, 0.0085, 0.0045, 16); button.rotateZ(Math.PI / 2); button.scale(1, 1.25, 0.75);
  const STR_POST = [];
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
    const s = POSTS[i], x = sx * 0.029;
    const top = new THREE.Matrix4().makeRotationX(-HEAD_TILT).setPosition(headPoint(x, s, 0.0055));
    posts.push(postG.clone().applyMatrix4(top));
    posts.push(bushG.clone().applyMatrix4(new THREE.Matrix4().makeRotationX(-HEAD_TILT).setPosition(headPoint(x, s, 0.0011))));
    const back = new THREE.Matrix4().makeRotationX(-HEAD_TILT).setPosition(headPoint(x + sx * 0.002, s, -0.0215));
    tuners.push(housing.clone().applyMatrix4(back));
    keys.push(shaft.clone().translate(sx * 0.014, 0, 0).applyMatrix4(back));
    keys.push(button.clone().translate(sx * 0.026, 0, 0).applyMatrix4(back));
    STR_POST.push(headPoint(x, s, 0.009));
  }
  add(mergeGeometries([...posts, ...tuners, ...keys]), chrome);
  geos.push(postG, bushG, housing, shaft, button, pole);
  // the strings: from the saddles to the nut and on to the posts (low E on the bass side: -X); low E to its post
  // nearest the nut on the bass side, and so on round
  const order = [[0, 0], [1, 1], [2, 2], [3, 5], [4, 4], [5, 3]]; // (string -> post: bass posts 0..2 from the nut, treble 3..5)
  const strings = [];
  for (let i = 0; i < 6; i++) {
    const a = new THREE.Vector3((i - 2.5) * 0.0104, GTR.bridge, GTR.strings - 0.0002), b = new THREE.Vector3((i - 2.5) * 0.0072, GTR.nut + 0.002, GTR.board + 0.0038);
    const r = [0.00062, 0.00052, 0.00045, 0.00036, 0.0003, 0.00026][i];
    const seg = (p, q, rad) => { const d = q.clone().sub(p), g = new THREE.CylinderGeometry(rad, rad, d.length(), 5, 1, true); g.translate(0, d.length() / 2, 0); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()))); g.translate(p.x, p.y, p.z); return g; };
    const post = STR_POST[order[i][1]];
    const g = mergeGeometries([seg(a, b, Math.max(0.0004, r)), seg(b, post, Math.max(0.0004, r)), seg(new THREE.Vector3(a.x, GTR.bridge - 0.022, GTR.bodyZ + 0.003), a, Math.max(0.0004, r))]);
    const m = add(g, stringMat);
    m.castShadow = false;
    strings.push({ mesh: m, a, b, r });
  }
  // (what moves the strings once snapped: js below)
  // (each a thin steel wire: a four-sided tube along the chain's points, rebuilt each drawn frame)
  const snapped = [];
  const lineMat = stringMat;
  for (const i of [3, 4, 5]) {
    const N = 22, g = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    for (let k = 0; k < N - 1; k++) for (let j = 0; j < 4; j++) { const a = k * 4 + j, b = k * 4 + ((j + 1) % 4); idx.push(a, b, a + 4, b, b + 4, a + 4); }
    g.setIndex(idx);
    const line = new THREE.Mesh(g, lineMat); line.frustumCulled = false; line.visible = false; line.castShadow = false;
    geos.push(g);
    snapped.push({ i, N, line, p: [], o: [], seg: (GTR.nut - GTR.bridge) / (N - 1), r: Math.max(0.0005, [0.00062, 0.00052, 0.00045, 0.00036, 0.0003, 0.00026][i] * 1.4) });
  }
  // splinters and chips of paint
  const SPL = 36, splG = new THREE.BoxGeometry(1, 1, 1);
  const splMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  const splinters = new THREE.InstancedMesh(splG, splMat, SPL);
  splinters.count = 0; splinters.frustumCulled = false; splinters.castShadow = true;
  const colWood = new THREE.Color(0.8, 0.66, 0.46), colPaint = new THREE.Color(0.86, 0.84, 0.77);
  for (let i = 0; i < SPL; i++) splinters.setColorAt(i, i % 3 === 0 ? colPaint : colWood);
  geos.push(splG); mats.push(splMat);
  root.traverse((o) => { o.userData.noOil = true; });
  return {
    root, U, mats, geos, body, chunk, chunkAt: cc.clone(), breakFace, strings, snapped, splinters, spl: [], lineMat, stringMat,
    // where its lowest bloody edge is (the drips come off it): the outline's points round the break and the bottom
    dripPts: [...pts.filter((p) => p.x < -0.04 && p.y < -0.15), ...jag].map((p) => new THREE.Vector3(p.x, p.y, 0)),
    jag,
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      root.parent?.remove(root);
      for (const s of snapped) s.line.parent?.remove(s.line);
      splinters.parent?.remove(splinters);
      chunk.parent?.remove(chunk);
    },
  };
}

// each drawn frame: the shaders' world-to-guitar matrices (the chunk's own once it is loose: what was its place on the
// guitar, wherever it is now)
export function syncGuitar(G) {
  G.root.updateWorldMatrix(true, true);
  G.U.inv.value.copy(G.root.matrixWorld).invert();
  G.chunk.updateWorldMatrix(true, false);
  G.U.invChunk.value.copy(G.chunk.matrixWorld).invert().premultiply(new THREE.Matrix4().makeTranslation(G.chunkAt.x, G.chunkAt.y, G.chunkAt.z));
}

// ------------------------------------------------------------------ breaking
// the moment it hits (world: the guitar's world matrix now, v: the swing's velocity at the corner, m/s): the chunk
// goes, the break shows, the splinters fly, three strings snap at the bridge. scene: where loose bits go
export function breakGuitar(G, scene, v, R) {
  G.U.broken.value = 1;
  G.breakFace.visible = true;
  const mw = G.root.matrixWorld;
  // the chunk: off along the swing, spinning
  const c = G.chunk;
  c.visible = true;
  c.updateWorldMatrix(true, false);
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  c.matrixWorld.decompose(p, q, s);
  scene.add(c);
  c.position.copy(p); c.quaternion.copy(q);
  G.loose = { p: p.clone(), prev: p.clone(), v: v.clone().multiplyScalar(0.55).add(new THREE.Vector3(0, 1.2, 0)), q: q.clone(), w: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(16), rest: false, bounces: 0 };
  // splinters: from along the break, mostly along the swing
  const n = G.splinters.instanceMatrix.count;
  scene.add(G.splinters);
  G.spl.length = 0;
  for (let i = 0; i < n; i++) {
    const j = G.jag[Math.floor(R() * G.jag.length)];
    const wp = new THREE.Vector3(j.x, j.y, (R() - 0.5) * 0.04).applyMatrix4(mw);
    const vel = v.clone().multiplyScalar(0.3 + 0.6 * R()).add(new THREE.Vector3((R() - 0.5) * 3, R() * 2.5, (R() - 0.5) * 3));
    const paint = i % 3 === 0;
    const size = paint ? new THREE.Vector3(0.006 + 0.012 * R(), 0.0012, 0.005 + 0.01 * R()) : new THREE.Vector3(0.0015 + 0.002 * R(), 0.012 + 0.04 * R(), 0.0015 + 0.002 * R());
    G.spl.push({ p: wp, prev: wp.clone(), v: vel, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)), w: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(30), s: size, rest: false });
  }
  G.splinters.count = n;
  // three strings snap at the bridge: the long ends whip back towards the nut and hang off it
  for (const S of G.snapped) {
    const st = G.strings[S.i];
    st.mesh.visible = false;
    scene.add(S.line);
    S.line.visible = true;
    S.p.length = 0; S.o.length = 0;
    for (let k = 0; k < S.N; k++) {
      const lp = st.b.clone().lerp(st.a, k / (S.N - 1));
      const w = lp.applyMatrix4(mw);
      S.p.push(w); S.o.push(w.clone());
    }
    // (the freed end's recoil: back up the string, out from the face; the further down, the faster)
    const up = new THREE.Vector3(0, 1, 0).transformDirection(mw), out = new THREE.Vector3(0, 0, 1).transformDirection(mw);
    for (let k = 1; k < S.N; k++) {
      const f = k / (S.N - 1);
      S.o[k].addScaledVector(up, -0.06 * f * f).addScaledVector(out, -0.035 * f * (0.5 + R())).addScaledVector(v, -f * 0.004);
    }
    // (the stub left on the bridge: hidden under the blood)
  }
}
// one frame of the loose bits (60 Hz; floor at y 0)
export function stepGuitarBits(G, onLand) {
  const DT = 1 / 60, g = 9.81;
  const L = G.loose;
  if (L && !L.rest) {
    L.prev.copy(L.p);
    L.v.y -= g * DT; L.p.addScaledVector(L.v, DT);
    L.q.premultiply(new THREE.Quaternion().setFromAxisAngle(L.w.clone().normalize(), L.w.length() * DT));
    if (L.p.y < 0.025) {
      L.p.y = 0.025;
      if (L.v.y < -0.6) onLand?.(L.p, -L.v.y);
      L.v.y = Math.abs(L.v.y) * 0.3; L.v.x *= 0.5; L.v.z *= 0.5; L.w.multiplyScalar(0.45);
      // (it comes to rest lying flat: its face up or down, whichever is nearer)
      if (++L.bounces > 2 || L.v.lengthSq() < 0.05) {
        L.rest = true;
        const z = new THREE.Vector3(0, 0, 1).applyQuaternion(L.q), sgn = z.y >= 0 ? 1 : -1;
        L.q.premultiply(new THREE.Quaternion().setFromUnitVectors(z, new THREE.Vector3(0, sgn, 0)));
        L.p.y = 0.022;
      }
    }
  } else if (L) L.prev.copy(L.p);
  for (const S of G.spl) {
    S.prev.copy(S.p);
    if (S.rest) continue;
    S.v.y -= g * DT; S.v.multiplyScalar(Math.exp(-0.6 * DT)); S.p.addScaledVector(S.v, DT);
    S.q.premultiply(new THREE.Quaternion().setFromAxisAngle(S.w.clone().normalize(), S.w.length() * DT));
    if (S.p.y < 0.002) { S.p.y = 0.002; S.v.y = Math.abs(S.v.y) * 0.2; S.v.x *= 0.4; S.v.z *= 0.4; S.w.multiplyScalar(0.3); if (S.v.lengthSq() < 0.02) S.rest = true; }
  }
}
// the snapped strings: pinned at the nut (where the guitar is now), the rest of each a chain under gravity that keeps
// its length and some stiffness; world positions
export function stepStrings(G) {
  const mw = G.root.matrixWorld, DT = 1 / 60, g = 9.81;
  for (const S of G.snapped) {
    if (!S.line.visible) continue;
    const st = G.strings[S.i];
    const pin = st.b.clone().applyMatrix4(mw), pin2 = st.b.clone().lerp(st.a, 1 / (S.N - 1)).applyMatrix4(mw);
    for (let k = 0; k < S.N; k++) {
      const p = S.p[k], o = S.o[k];
      const vx = (p.x - o.x) * 0.93, vy = (p.y - o.y) * 0.93, vz = (p.z - o.z) * 0.93;
      o.copy(p);
      p.x += vx; p.y += vy - g * DT * DT; p.z += vz;
      if (p.y < 0.001) p.y = 0.001;
    }
    S.p[0].copy(pin); S.p[1].copy(pin2);
    // (lengths, then a softer pull between every other point: a steel string bends, but not like a rope; not too
    // stiff either, or it set in a curl standing out from the head)
    for (let it = 0; it < 6; it++) {
      for (let k = 0; k < S.N - 1; k++) {
        const a = S.p[k], b = S.p[k + 1], d = b.clone().sub(a), l = d.length() || 1e-6, e = (l - S.seg) / l;
        if (k < 1) b.addScaledVector(d, -e); else { a.addScaledVector(d, e * 0.5); b.addScaledVector(d, -e * 0.5); }
      }
      for (let k = 0; k < S.N - 2; k++) {
        const a = S.p[k], b = S.p[k + 2], d = b.clone().sub(a), l = d.length() || 1e-6, want = S.seg * 1.45;
        if (l < want) { const e = (l - want) / l * 0.25; if (k < 1) b.addScaledVector(d, -e * 2); else { a.addScaledVector(d, e); b.addScaledVector(d, -e); } }
      }
      S.p[0].copy(pin); S.p[1].copy(pin2);
    }
  }
}
// drawn (alpha between the last two frames)
export function drawGuitarBits(G, alpha) {
  const L = G.loose;
  if (L) G.chunk.position.lerpVectors(L.prev, L.p, alpha), G.chunk.quaternion.copy(L.q);
  const m = new THREE.Matrix4(), p = new THREE.Vector3();
  for (let i = 0; i < G.spl.length; i++) {
    const S = G.spl[i];
    p.lerpVectors(S.prev, S.p, alpha);
    m.compose(p, S.q, S.s);
    G.splinters.setMatrixAt(i, m);
  }
  if (G.spl.length) G.splinters.instanceMatrix.needsUpdate = true;
  const t = new THREE.Vector3(), n = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3();
  for (const S of G.snapped) {
    if (!S.line.visible) continue;
    const a = S.line.geometry.attributes.position, nm = S.line.geometry.attributes.normal;
    for (let k = 0; k < S.N; k++) {
      t.subVectors(S.p[Math.min(S.N - 1, k + 1)], S.p[Math.max(0, k - 1)]).normalize();
      n.set(0, 1, 0).cross(t); if (n.lengthSq() < 1e-6) n.set(1, 0, 0).cross(t); n.normalize();
      b.crossVectors(t, n);
      for (let j = 0; j < 4; j++) {
        const c = j === 0 ? 1 : j === 2 ? -1 : 0, sn = j === 1 ? 1 : j === 3 ? -1 : 0;
        q.copy(n).multiplyScalar(c).addScaledVector(b, sn);
        nm.setXYZ(k * 4 + j, q.x, q.y, q.z);
        a.setXYZ(k * 4 + j, S.p[k].x + q.x * S.r, S.p[k].y + q.y * S.r, S.p[k].z + q.z * S.r);
      }
    }
    a.needsUpdate = true; nm.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ her hands on it
// where the neck sits in a fist (a dumbbell's handle is about as thick: js/fx/dumbbells.js DB_GRIP)
export const GTR_GRIP = { x: -0.026, z: -0.016, tilt: 0.12 };
// Markers in each fist (the place and the axis a held thing has there: +Y the index finger's side) and, each drawn
// frame, the hands put exactly on the neck: the fist turned the least that lines its grip up with the neck, the arm
// solved again to bring the fist's hollow onto the neck's line where the path says that hand holds it
export class GuitarHands {
  constructor(ch) {
    this.ch = ch;
    this.mk = {};
    for (const s of ['L', 'R']) { const o = new THREE.Object3D(); o.name = 'gtrGrip' + s; attachInFist(ch, o, s, GTR_GRIP); this.mk[s] = o; }
    this.last = { L: 0, R: 0 }; this.bend = { L: 0, R: 0 }; this.roll = { L: 0, R: 0 };
  }
  dispose() { for (const s of ['L', 'R']) this.mk[s].parent?.remove(this.mk[s]); }
  // W: the fighter (his render pose applied); holds: { L, R: { p: world point on the neck's line, axis: world unit
  // vector the index finger's side must point along, w: 0..1, wrist: (optional) a world point for the wrist with no
  // grip to line up (the strumming hand) } }
  apply(W, holds) {
    const g = this.ch.group;
    g.updateMatrixWorld(true);
    const want = {};
    let any = false;
    for (const s of ['L', 'R']) {
      const h = holds[s];
      this.last[s] = 0;
      if (!h || !(h.w > 0)) continue;
      const wr = this.ch.bones['wrist.' + s], mk = this.mk[s];
      const wp = wr.getWorldPosition(new THREE.Vector3()), wq = wr.getWorldQuaternion(new THREE.Quaternion());
      if (h.wrist) { want[s] = { p: wp.clone().lerp(h.wrist, h.w), q: null }; any = true; continue; }
      const mp = mk.getWorldPosition(new THREE.Vector3()), mq = mk.getWorldQuaternion(new THREE.Quaternion());
      const ax = new THREE.Vector3(0, 1, 0).applyQuaternion(mq);
      // the turn that lines the grip up: first rolled about the forearm as far as that brings it round (a forearm
      // turns a hand over: shared with the forearm below), then the least bend at the wrist for what is left
      const fa = this.ch.bones['lowerarm02.' + s];
      let phi = 0;
      const f = fa ? wp.clone().sub(fa.getWorldPosition(new THREE.Vector3())).normalize() : null;
      if (f) {
        const g = ax.clone().addScaledVector(f, -f.dot(ax)), k = h.axis.clone().addScaledVector(f, -f.dot(h.axis));
        if (g.lengthSq() > 1e-6 && k.lengthSq() > 1e-6) phi = Math.atan2(f.dot(g.clone().cross(k)), g.dot(k));
      }
      const roll = f ? new THREE.Quaternion().setFromAxisAngle(f, phi) : new THREE.Quaternion();
      const swing = new THREE.Quaternion().setFromUnitVectors(ax.clone().applyQuaternion(roll), h.axis);
      const full = swing.clone().multiply(roll);
      const d = new THREE.Quaternion().slerp(full, h.w);
      this.last[s] = 2 * Math.acos(Math.min(1, Math.abs(full.w)));
      this.roll[s] = phi; this.bend[s] = 2 * Math.acos(Math.min(1, Math.abs(swing.w)));
      const off = mp.clone().sub(wp).applyQuaternion(d);
      const tgtHollow = mp.clone().lerp(h.p, h.w);
      want[s] = { p: tgtHollow.sub(off), q: d.multiply(wq), phi: phi * h.w };
      any = true;
    }
    this.want = want;
    if (!any) return;
    const G = W.rig.grip, keep = { L: { p: G.L.p.clone(), w: G.L.w }, R: { p: G.R.p.clone(), w: G.R.w } };
    for (const s in want) { g.worldToLocal(G[s].p.copy(want[s].p)); G[s].w = 1; }
    W.rig.apply(W.renderPose);
    for (const s of ['L', 'R']) { G[s].p.copy(keep[s].p); G[s].w = keep[s].w; }
    g.updateMatrixWorld(true);
    for (const s in want) {
      if (!want[s].q) continue;
      const wr = this.ch.bones['wrist.' + s], fa = this.ch.bones['lowerarm02.' + s];
      // (half the roll in the forearm, as the rig shares its own twist; the wrist then takes the rest)
      if (fa && want[s].phi) {
        const ax = wr.getWorldPosition(new THREE.Vector3()).sub(fa.getWorldPosition(new THREE.Vector3())).normalize();
        const half = new THREE.Quaternion().setFromAxisAngle(ax, want[s].phi / 2);
        const fw = fa.getWorldQuaternion(new THREE.Quaternion()), fpq = fa.parent.getWorldQuaternion(new THREE.Quaternion());
        fa.quaternion.copy(fpq.invert().multiply(half.multiply(fw)));
        fa.updateMatrixWorld(true);
      }
      const pq = wr.parent.getWorldQuaternion(new THREE.Quaternion());
      wr.quaternion.copy(pq.invert().multiply(want[s].q));
      wr.updateMatrixWorld(true);
    }
  }
}
