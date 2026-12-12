// The stages' textures drawn by code (canvas: the street's facades, the porch's walls, the neon signs, the PC's board,
// the gym's rubber floor...), baked to GPU-compressed KTX2 by tools/stagebake.mjs. Drawn on a canvas they go to the
// graphics card unpacked (4 bytes a pixel, a third more with their mipmaps): ~100 MB on the street alone, what makes
// a phone with little memory lose WebGL. Compressed they take 4 to 8 times less.
//
// The stage is still drawn as always (its seeded random numbers, its layout, everything stays as it was); once built,
// its canvas textures are found in a fixed order (applyBaked: the stage's objects in order, each material's textures
// in order, each picture once however many textures share it) and each one the bake has is swapped for its KTX2 in
// every material that uses it. The bake is checked against what was drawn (the size, how many there are, and a tiny
// 8 x 8 copy of each): a stage changed since it was baked keeps its canvases (and says so), it never gets the wrong ones.
// assets/stage/baked/baked.json: { stage: { quality: list file } }, each list (<stage>.<hash>.json, the same file for
// two qualities that draw the same) [[w, h, KTX2 file | null, thumb], ...]
import * as THREE from 'three';
import { loadKTX2, ktx2Ready, bindCompressed } from '../charloader.js';

const DIR = 'assets/stage/baked/';
let manifest = null;
const OFF = typeof location !== 'undefined' && /[?&]nobaked=1\b/.test(location.search);

// the stage's canvas pictures, in their fixed order: [{ src, w, h, img, slots: [[holder, key, texture]] }]
// (a texture marked userData.live, redrawn while the stage runs (the street's clock), is left out)
export function canvasSources(root) {
  const bySrc = new Map(), order = [], seen = new Set();
  root.traverse((o) => {
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) {
      if (seen.has(m)) continue;
      seen.add(m);
      const slots = [];
      for (const k of Object.keys(m)) if (m[k]?.isTexture) slots.push([m, k]);
      if (m.uniforms) for (const k of Object.keys(m.uniforms)) if (m.uniforms[k]?.value?.isTexture) slots.push([m.uniforms[k], 'value']);
      for (const [holder, k] of slots) {
        const t = holder[k], img = t.image;
        if (!img || typeof HTMLCanvasElement === 'undefined' || !(img instanceof HTMLCanvasElement) || t.userData?.live) continue;
        let e = bySrc.get(t.source);
        if (!e) { e = { src: t.source, w: img.width, h: img.height, img, slots: [] }; bySrc.set(t.source, e); order.push(e); }
        e.slots.push([holder, k, t]);
      }
    }
  });
  return order;
}

// a canvas in 8 x 8 (RGB, 192 numbers), to tell whether the bake is still what the stage draws
let thumbC = null;
export function thumbOf(img) {
  const c = thumbC || (thumbC = document.createElement('canvas'));
  c.width = c.height = 8;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.clearRect(0, 0, 8, 8);
  g.drawImage(img, 0, 0, 8, 8);
  const d = g.getImageData(0, 0, 8, 8).data, out = new Array(192);
  for (let i = 0, j = 0; i < 256; i += 4) { out[j++] = d[i]; out[j++] = d[i + 1]; out[j++] = d[i + 2]; }
  return out;
}
const unpackThumb = (s) => Array.from(atob(s), (ch) => ch.charCodeAt(0));
// (generous: another browser draws the fonts and scales the canvas a little differently; a texture that is not the
// same one is far off)
function sameThumb(a, b) {
  let sum = 0, far = 0;
  for (let i = 0; i < 192; i++) { const d = Math.abs(a[i] - b[i]); sum += d; if (d > 48) far++; }
  return sum / 192 < 14 && far < 20;
}

async function loadManifest() {
  if (manifest) return manifest;
  try { const r = await fetch(DIR + 'baked.json'); manifest = r.ok ? await r.json() : {}; } catch (e) { manifest = {}; }
  return manifest;
}
async function loadList(file) {
  try { const r = await fetch(DIR + file); return r.ok ? await r.json() : null; } catch (e) { return null; }
}

// a compressed texture taking the place of a canvas one: the same wrapping, repeat, offset, filtering, anisotropy and
// colour space (the KTX2 is stored upside down: tools/stagebake.mjs -y_flip, as a canvas texture is uploaded)
function stand(t, c, first) {
  const n = new THREE.Texture();
  if (!first) bindCompressed(n, c);
  else {
    n.source = first.source; n.isCompressedTexture = true; n.mipmaps = first.mipmaps;
    n.format = first.format; n.type = first.type; n.generateMipmaps = false; n.flipY = false; n.premultiplyAlpha = first.premultiplyAlpha;
    n.needsUpdate = true;
  }
  n.wrapS = t.wrapS; n.wrapT = t.wrapT; n.repeat.copy(t.repeat); n.offset.copy(t.offset); n.center.copy(t.center); n.rotation = t.rotation;
  n.matrixAutoUpdate = t.matrixAutoUpdate; if (!t.matrixAutoUpdate) n.matrix.copy(t.matrix);
  n.channel = t.channel; n.anisotropy = t.anisotropy; n.colorSpace = t.colorSpace; n.name = t.name;
  n.magFilter = t.magFilter;
  n.minFilter = n.mipmaps.length > 1 && t.minFilter !== THREE.LinearFilter && t.minFilter !== THREE.NearestFilter ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  return n;
}

// the stage's canvas textures swapped for their baked KTX2 (key: the stage, quality: the game's); resolves with how
// many pictures were swapped (0 where there is no bake, no KTX2 here, or the stage has changed since it was baked)
export async function applyBaked(key, quality, root) {
  if (OFF || !ktx2Ready()) return 0;
  const file = (await loadManifest())[key]?.[quality];
  const list = file && await loadList(file);
  if (!list) return 0;
  const found = canvasSources(root);
  if (found.length !== list.length || found.some((e, i) => e.w !== list[i][0] || e.h !== list[i][1])) {
    console.warn(`stage ${key}: its drawn textures have changed since they were baked (tools/stagebake.mjs); kept as drawn`);
    return 0;
  }
  const jobs = [];
  found.forEach((e, i) => {
    const [, , file, th] = list[i];
    if (!file) return;
    if (!sameThumb(thumbOf(e.img), unpackThumb(th))) { console.warn(`stage ${key}: drawn texture ${i} is not the baked one; kept as drawn`); return; }
    jobs.push(loadKTX2(DIR + file + '.ktx2').then((c) => {
      if (!c) return 0;
      const swapped = new Map();
      let first = null;
      for (const [holder, k, t] of e.slots) {
        if (holder[k] !== t) continue; // (already swapped through another material sharing the holder)
        let n = swapped.get(t);
        if (!n) { n = stand(t, c, first); first = first || n; swapped.set(t, n); }
        holder[k] = n;
      }
      // (the canvas textures' memory on the graphics card freed, should they have been drawn already; the canvases
      // themselves stay with whatever cache keeps them, for the next time the stage is built)
      for (const t of swapped.keys()) t.dispose();
      return 1;
    }));
  });
  const n = (await Promise.all(jobs)).reduce((a, b) => a + b, 0);
  return n;
}
