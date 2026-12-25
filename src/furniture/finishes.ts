import * as THREE from 'three';
import { paint } from '../scene/primitives';

/** How a surface varies from spot to spot. */
interface Spot {
  tone: number;
  /** Share of the material's roughness, up to 1. */
  rough: number;
  /** Relief, in inches. */
  height: number;
}

/**
 * A tileable surface that covers `wide` by `tall` inches. One texture holds everything, since the lights leave few texture
 * slots: red is the tone, green the roughness, and blue and alpha how the surface slopes.
 */
function surface(columns: number, rows: number, [wide, tall]: [number, number], average: number, sample: (u: number, v: number) => Spot) {
  const count = columns * rows;
  const tones = new Float32Array(count), heights = new Float32Array(count);
  const pixels = new Uint8Array(count * 4);
  let total = 0;
  for (let i = 0; i < count; i++) {
    const spot = sample((i % columns) / columns, Math.floor(i / columns) / rows);
    tones[i] = spot.tone;
    heights[i] = spot.height;
    pixels[i * 4 + 1] = Math.round(255 * spot.rough);
    total += spot.tone;
  }
  const bright = (average * count) / total;
  const slope = (rise: number, run: number) => Math.round(127.5 + 127.5 * Math.max(-1, Math.min(1, -rise / run)));
  for (let y = 0; y < rows; y++) {
    const row = y * columns, above = ((y + 1) % rows) * columns, below = ((y + rows - 1) % rows) * columns;
    for (let x = 0; x < columns; x++) {
      const i = (row + x) * 4;
      pixels[i] = Math.min(255, Math.round(255 * tones[row + x] * bright));
      pixels[i + 2] = slope(heights[row + ((x + 1) % columns)] - heights[row + ((x + columns - 1) % columns)], (2 * wide) / columns);
      pixels[i + 3] = slope(heights[above + x] - heights[below + x], (2 * tall) / rows);
    }
  }
  const map = new THREE.DataTexture(pixels, columns, rows);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return map;
}

/** Makes something when it is first needed, then keeps it. */
function once<T>(make: () => T) {
  let made: T | undefined;
  return () => (made ??= make());
}

/** Repeatable randomness from 0 to 1. */
function chance(x: number, y: number) {
  const h = Math.imul(Math.imul(x, 374761393) + Math.imul(y, 668265263) ^ 0x5bd1e995, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth noise from 0 to 1 over a tile, with this many bumps along each side, so that it repeats without a seam. */
function noise(across: number, down: number, seed: number) {
  const bumps = Float32Array.from({ length: across * down }, (_, i) => chance((i % across) + seed * 1013, Math.floor(i / across) + seed * 7919));
  return (u: number, v: number) => {
    const x = u * across, y = v * down;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const tx = x - x0, ty = y - y0;
    const fx = tx * tx * (3 - 2 * tx), fy = ty * ty * (3 - 2 * ty);
    const left = x0 % across, right = (x0 + 1) % across, bottom = (y0 % down) * across, top = ((y0 + 1) % down) * across;
    const low = bumps[bottom + left] + (bumps[bottom + right] - bumps[bottom + left]) * fx;
    const high = bumps[top + left] + (bumps[top + right] - bumps[top + left]) * fx;
    return low + (high - low) * fy;
  };
}

/** Inches that one tile covers, along the grain and across it. */
const WOOD: [number, number] = [48, 12];
const CLOTH: [number, number] = [4, 4];
/** Growth rings across a tile. */
const RINGS = 11;
/** Threads along each side of a tile. It has to be even for the weave to repeat. */
const THREADS = 32;

const grain = once(() => {
  const wander = noise(2, 3, 1), wobble = noise(7, 9, 2), coarse = noise(20, 210, 3), fine = noise(34, 460, 4);
  const pores = noise(60, 380, 5), patches = noise(4, 5, 6);
  return surface(512, 1024, WOOD, 0.88, (u, v) => {
    // Boards are cut at a slant through the rings, which makes them wander and close into long arches.
    const ring = (v * RINGS + 2.6 * wander(u, v) + 0.5 * wobble(u, v) + RINGS) % 1;
    const late = THREE.MathUtils.smoothstep(ring, 0.1, 0.86) * (1 - THREE.MathUtils.smoothstep(ring, 0.88, 1));
    const fiber = 0.6 * coarse(u, v) + 0.4 * fine(u, v);
    const pore = THREE.MathUtils.smoothstep(pores(u, v), 0.8, 0.95) * (1 - 0.6 * late);
    const patch = patches(u, v);
    return {
      tone: 1 - 0.13 * late - 0.13 * fiber - 0.16 * pore + 0.07 * patch,
      rough: 0.74 + 0.12 * fiber + 0.14 * pore - 0.08 * late,
      height: 0.0022 * fiber - 0.004 * pore + 0.0012 * late,
    };
  });
});

const weave = once(() => {
  const warp = noise(THREADS, 6, 7), weft = noise(6, THREADS, 8);
  return surface(512, 512, CLOTH, 0.87, (u, v) => {
    const x = u * THREADS, y = v * THREADS;
    const i = Math.floor(x), k = Math.floor(y);
    const round = (t: number) => Math.sqrt(Math.sin(Math.PI * (t % 1)));
    // Each thread passes over one crossing thread and under the next.
    const up = 0.55 * round(x) + 0.45 * Math.cos(Math.PI * (y - 0.5 + i));
    const over = 0.55 * round(y) - 0.45 * Math.cos(Math.PI * (x - 0.5 + k));
    const high = Math.max(up, over);
    // Spun by hand, no two threads are quite as thick or as dark, nor is one the same all along.
    const yarn = up > over ? 0.5 * chance(i, 11) + 0.5 * warp(u, v) : 0.5 * chance(k, 23) + 0.5 * weft(u, v);
    return { tone: 0.74 + 0.2 * high + 0.14 * yarn, rough: 0.98 - 0.08 * high, height: 0.02 * high + 0.008 * yarn };
  });
});

/** Makes a material read its map as a surface() rather than as a picture. */
function textured(m: THREE.MeshStandardMaterial, tile: [number, number], along: boolean) {
  if (m.userData.tile) return m;
  Object.assign(m.userData, { tile, along });
  m.customProgramCacheKey = () => 'surface';
  m.onBeforeCompile = (shader) => {
    const swap = (chunk: string, by: string) => {
      const before = shader.fragmentShader;
      shader.fragmentShader = before.replace(`#include <${chunk}>`, by);
      if (shader.fragmentShader === before) console.warn(`three.js changed: there is no ${chunk} to replace`);
    };
    swap('map_fragment', 'vec4 spot = texture2D( map, vMapUv );\ndiffuseColor.rgb *= spot.r;');
    swap('roughnessmap_fragment', 'float roughnessFactor = roughness * spot.g;');
    swap('normal_fragment_maps', `{
      // Which way the texture runs across the surface.
      vec3 px = dFdx( - vViewPosition ), py = dFdy( - vViewPosition );
      vec2 tx = dFdx( vMapUv ), ty = dFdy( vMapUv );
      vec3 a = cross( py, normal ), b = cross( normal, px );
      vec3 right = a * tx.x + b * ty.x, up = a * tx.y + b * ty.y;
      float r = dot( right, right ), u = dot( up, up );
      // A surface seen edge on has no direction to speak of.
      if ( r > 1e-20 && u > 1e-20 ) {
        vec2 lean = ( spot.ba * 255.0 - 127.5 ) / 127.5;
        normal = normalize( normal + lean.x * right * inversesqrt( r ) + lean.y * up * inversesqrt( u ) );
      }
    }`);
  };
  return m;
}

export const wood = (color: string) => textured(paint(color, { map: grain(), roughness: 0.62 }), WOOD, true);
export const cloth = (color: string, vertexColors = false) => textured(paint(color, {
  map: weave(), roughness: 1, vertexColors, side: THREE.DoubleSide,
}), CLOTH, false);

/**
 * Lays the wood and cloth of a finished model in their real size, with grain along the length of each part. Models can leave
 * their texture coordinates stretched however three.js made them.
 */
export function layTextures(model: THREE.Object3D) {
  model.updateMatrixWorld(true);
  let part = 0;
  model.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
    const { tile, along } = o.material.userData as { tile?: [number, number]; along?: boolean };
    const geometry = o.geometry as THREE.BufferGeometry;
    if (!tile || !geometry.attributes.uv || geometry.userData.laid) return;
    geometry.userData.laid = true;
    part++;
    // Every board comes from a different stretch of wood.
    lay(geometry, new THREE.Vector3().setFromMatrixScale(o.matrixWorld), tile, !!along, [(part * 0.618) % 1, (part * 0.414) % 1]);
  });
}

/** Triangles to measure on each side of a part. They are stretched much alike. */
const MEASURED = 60;

function lay(geometry: THREE.BufferGeometry, scale: THREE.Vector3, tile: [number, number], along: boolean, from: [number, number]) {
  const p = geometry.attributes.position.array, uv = geometry.attributes.uv.array, index = geometry.index?.array;
  const vertices = p.length / 3, count = index?.length ?? vertices;
  const by = [scale.x, scale.y, scale.z];
  geometry.computeBoundingBox();
  const { x: sx, y: sy, z: sz } = geometry.boundingBox!.getSize(new THREE.Vector3()).multiply(scale);
  const long = sx >= sy && sx >= sz ? 0 : sy >= sz ? 1 : 2;
  const done = new Uint8Array(vertices);
  const right = [0, 0, 0], up = [0, 0, 0];
  // Each side of a box, and each end of a cylinder, is stretched its own way.
  const groups = geometry.groups.length ? geometry.groups : [{ start: 0, count }];
  for (const g of groups) {
    const end = Math.min(count, g.start + g.count);
    const step = 3 * Math.max(1, Math.floor((end - g.start) / 3 / MEASURED));
    let measured = 0, wide = 0, tall = 0, wideAlong = 0, tallAlong = 0;
    for (let i = g.start; i + 2 < end; i += step) {
      const a = index ? index[i] : i, b = index ? index[i + 1] : i + 1, c = index ? index[i + 2] : i + 2;
      const eu = uv[b * 2] - uv[a * 2], ev = uv[b * 2 + 1] - uv[a * 2 + 1];
      const fu = uv[c * 2] - uv[a * 2], fv = uv[c * 2 + 1] - uv[a * 2 + 1];
      const det = eu * fv - fu * ev;
      if (Math.abs(det) < 1e-12) continue;
      // How far the surface goes, in inches, for each step in the texture's two directions.
      for (let k = 0; k < 3; k++) {
        const e = (p[b * 3 + k] - p[a * 3 + k]) * by[k], f = (p[c * 3 + k] - p[a * 3 + k]) * by[k];
        right[k] = (e * fv - f * ev) / det;
        up[k] = (f * eu - e * fu) / det;
      }
      const r = Math.hypot(right[0], right[1], right[2]), u = Math.hypot(up[0], up[1], up[2]);
      // Larger triangles count for more.
      const weight = Math.abs(det) * r * u;
      measured += weight;
      wide += weight * r;
      tall += weight * u;
      wideAlong += (weight * Math.abs(right[long])) / (r || 1);
      tallAlong += (weight * Math.abs(up[long])) / (u || 1);
    }
    if (!measured) continue;
    const turned = along && tallAlong > wideAlong * 1.01;
    const w = wide / measured, h = tall / measured;
    for (let i = g.start; i < end; i++) {
      const k = index ? index[i] : i;
      if (done[k]) continue;
      done[k] = 1;
      const x = uv[k * 2] * w, y = uv[k * 2 + 1] * h;
      uv[k * 2] = (turned ? y : x) / tile[0] + from[0];
      uv[k * 2 + 1] = (turned ? x : y) / tile[1] + from[1];
    }
  }
  geometry.attributes.uv.needsUpdate = true;
}
