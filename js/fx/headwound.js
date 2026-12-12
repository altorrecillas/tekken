// A wound to the side of the head (Olsi's guitar in her PUÑETALITY, js/fight/fatality.js OLSI): the blood on the
// loser where it lands, in the rest pose's space (it moves with him however he is thrown): a soaked, dark patch round
// the wound that matts the hair over it, runs from it down the cheek and the neck onto the collar and the shirt, and
// spatter round it on the face. Patched copies of his materials (built behind the move's black, as all of its own);
// a robot's are remapped to oil afterwards like everything else of his (js/fx/oil.js).
import * as THREE from 'three';

const GLSL = `
uniform vec4 uHwC; uniform float uHwRun, uHwSpat;
float hwH( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float hwN( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( hwH( i ), hwH( i + vec3( 1, 0, 0 ) ), f.x ), mix( hwH( i + vec3( 0, 1, 0 ) ), hwH( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( hwH( i + vec3( 0, 0, 1 ) ), hwH( i + vec3( 1, 0, 1 ) ), f.x ), mix( hwH( i + vec3( 0, 1, 1 ) ), hwH( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
float hwBlood( vec3 P ) {
  if ( uHwC.w <= 0.0 ) return 0.0;
  vec3 d = P - uHwC.xyz;
  float n = hwN( P * 45.0 ) * 0.6 + hwN( P * 110.0 ) * 0.4;
  // the soaked patch: ragged, a little longer up and down
  float core = 1.0 - smoothstep( uHwC.w * 0.65, uHwC.w, length( d * vec3( 1.0, 0.8, 1.0 ) ) * ( 0.7 + 0.6 * n ) );
  // the runs: in columns 9 mm apart across the side of the face and the neck (front to back), each its own length,
  // down from the patch on his left side (x: towards the wound's side of him)
  float col = floor( d.z / 0.009 ), cz = ( col + 0.5 ) * 0.009;
  float h = hwH( vec3( col, 3.7, 1.3 ) ), wob = ( hwN( vec3( P.y * 55.0, col * 1.7, 0.5 ) ) - 0.5 ) * 0.005;
  float near = 1.0 - smoothstep( 0.025, 0.07, abs( cz ) );
  float side = smoothstep( -0.075, -0.035, d.x );
  float len = uHwRun * ( 0.3 + 0.7 * h ) * near, below = -d.y;
  // (on the shirt, from the collar down, the cloth soaks it up: wider, ragged)
  float cloth = smoothstep( 0.12, 0.26, below ), spread = 1.0 + cloth * ( 1.5 + 2.5 * hwN( P * 38.0 ) );
  float wob2 = ( hwN( vec3( P.y * 18.0, col * 2.3, 1.7 ) ) - 0.5 ) * 0.014 * cloth;
  float run = ( h > 0.3 && below > 0.0 && below < len ) ? 1.0 - smoothstep( ( 0.0016 + 0.002 * h ) * spread, ( 0.0032 + 0.003 * h ) * spread, abs( d.z - cz - wob - wob2 ) ) : 0.0;
  // (and only down the side of the face and the neck: further out a column of constant depth crossed the top of the
  // shoulder out to the arm, a thin straight line like a bag's strap)
  run *= side * ( 1.0 - smoothstep( 0.015, 0.04, d.x ) ) * ( 1.0 - smoothstep( len - 0.015, len, below ) );
  // (where the runs gather, low on the collar and the shirt: a wider stain)
  float soak = side * smoothstep( 0.12, 0.3, below ) * smoothstep( 0.05, 0.35, uHwRun ) * ( 1.0 - smoothstep( uHwRun * 0.55, uHwRun * 0.8, below ) )
    * smoothstep( 0.45, 0.65, hwN( P * vec3( 30.0, 12.0, 30.0 ) ) * 0.8 + 0.25 * uHwRun ) * near;
  // spatter round it on the face and the shoulder
  float sp = 0.0;
  for ( int k = 0; k < 2; k++ ) {
    float sc = k == 0 ? 260.0 : 120.0;
    vec3 q = P * sc + float( k ) * 13.1, c = floor( q );
    float dens = uHwSpat * ( k == 0 ? 0.25 : 0.12 ) * ( 1.0 - smoothstep( 0.04, 0.22, length( d ) ) );
    if ( hwH( c ) < dens ) { vec3 o = vec3( hwH( c + 3.1 ), hwH( c + 7.7 ), hwH( c + 1.9 ) ); sp = max( sp, 1.0 - smoothstep( 0.22, 0.38, length( q - c - o ) ) ); }
  }
  return clamp( max( max( core, run ), max( soak, sp ) ), 0.0, 1.0 );
}`;

function woundMaterial(mat, U, hair) {
  const m = mat.clone();
  m.userData = { ...mat.userData };
  if (mat.defines) m.defines = { ...mat.defines };
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey && mat.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null;
  m.onBeforeCompile = (sh, r) => {
    if (prev && prev !== THREE.Material.prototype.onBeforeCompile) prev.call(mat, sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHwP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvHwP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHwP;' + GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float hwB = hwBlood( vHwP )${hair ? ' * step( length( ( vHwP - uHwC.xyz ) * vec3( 1.0, 0.8, 1.0 ) ), uHwC.w * 1.2 )' : ''};
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.12, 0.004, 0.006 ) * ( 0.7 + 0.6 * hwN( vHwP * 160.0 ) ), hwB * 0.96 );`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\troughnessFactor = mix( roughnessFactor, 0.18, hwB );');
  };
  m.customProgramCacheKey = () => (prevKey ? prevKey() : '') + (hair ? '|hwHair' : '|hw');
  return m;
}

// his materials with the wound in them (U: the uniforms): [mesh, its own material, the patched one]
export function woundMaterials(f, U) {
  const out = [];
  for (const mesh of Object.values(f.ch.meshes)) {
    const mt = mesh.material;
    if (!mesh.isSkinnedMesh || Array.isArray(mt) || mt.transparent || /eye|cornea|lash|teeth|tongue|brow/i.test(mesh.name)) continue;
    out.push([mesh, mt, woundMaterial(mt, U, /hair|beard|bun/i.test(mesh.name) || mt.alphaTest > 0)]);
  }
  return out;
}
export const woundUniforms = () => ({ uHwC: { value: new THREE.Vector4(0, 0, 0, 0) }, uHwRun: { value: 0 }, uHwSpat: { value: 0 } });

export class HeadWound {
  // f: the fighter; at: the wound in his head bone's own frame is worked out from `rest` (rest pose metres from the
  // head bone: x his left, y up, z forward)
  constructor(f, rest = [0.068, 0.07, 0.04]) {
    this.U = woundUniforms();
    this.items = [];
    const body = Object.values(f.ch.meshes).find((m) => m.isSkinnedMesh);
    const bones = body?.skeleton?.bones || [], hi = bones.findIndex((b) => b.name === 'head');
    // the head bone where the mesh's positions are (the rest pose), and the wound beside it
    const restHead = new THREE.Vector3();
    if (hi >= 0) restHead.setFromMatrixPosition(body.skeleton.boneInverses[hi].clone().invert().premultiply(body.bindMatrixInverse));
    this.restC = restHead.clone().add(new THREE.Vector3(...rest));
    // (the same point in the head bone's own frame: where it is in the world as he moves, for the spray: at())
    this.local = hi >= 0 ? this.restC.clone().applyMatrix4(body.bindMatrix).applyMatrix4(body.skeleton.boneInverses[hi]) : new THREE.Vector3();
    this.bone = hi >= 0 ? bones[hi] : null;
    this.U.uHwC.value.set(this.restC.x, this.restC.y, this.restC.z, 0);
    for (const [mesh, mat, w] of woundMaterials(f, this.U)) { this.items.push({ mesh, mat, w }); mesh.material = w; }
  }
  // the patch's radius (m), how far the runs have got down (m), the spatter (0..1)
  set(r, run, spat) { this.U.uHwC.value.w = r; this.U.uHwRun.value = run; this.U.uHwSpat.value = spat; }
  // where the wound is in the world now (its bone as drawn)
  at(out) { if (!this.bone) return out.set(0, 1.6, 0); this.bone.updateWorldMatrix(true, false); return out.copy(this.local).applyMatrix4(this.bone.matrixWorld); }
  restore() { for (const it of this.items) { it.mesh.material = it.mat; it.w.dispose(); } this.items = []; }
}
