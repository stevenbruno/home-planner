import * as THREE from 'three';
import { fitted, paint, shade } from '../scene/primitives';
import { dice } from './books';

/** Dark green marble with fine cloudy patches and faint pale flecks, wrapped once around the column. */
let stone: THREE.DataTexture | undefined;
function marble() {
  if (stone) return stone;
  const roll = dice(41), size = 32;
  const table = Array.from({ length: size ** 3 }, () => roll());
  const wrap = (n: number) => ((n % size) + size) % size;
  const ease = (t: number) => t * t * (3 - 2 * t);
  const noise = (x: number, y: number, z: number) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
    const u = ease(x - i), v = ease(y - j), w = ease(z - k);
    let sum = 0;
    for (let n = 0; n < 8; n++) {
      const a = n & 1, b = (n >> 1) & 1, c = n >> 2;
      sum += table[wrap(i + a) + size * (wrap(j + b) + size * wrap(k + c))]
        * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
    }
    return sum;
  };
  const cloud = (x: number, y: number, z: number) => {
    let sum = 0, share = 0.5;
    for (let n = 0; n < 5; n++, share /= 2) sum += share * noise(x * 2 ** n + n * 7, y * 2 ** n + n * 3, z * 2 ** n + n * 5);
    return sum / 0.97;
  };

  const wide = 512, tall = 384, pixels = new Uint8Array(wide * tall * 4);
  const dark = new THREE.Color('#0f211c'), green = new THREE.Color('#35574a'), pale = new THREE.Color('#8aa796');
  const color = new THREE.Color();
  for (let j = 0; j < tall; j++) {
    for (let i = 0; i < wide; i++) {
      const angle = (i / wide) * Math.PI * 2;
      const x = 1.9 * Math.cos(angle) + 9, y = (j / tall) * 9.6 + 9, z = 1.9 * Math.sin(angle) + 9;
      const drift = cloud(x * 0.8, y * 0.5, z * 0.8);
      const patch = cloud(x * 2.6 + drift * 4, y * 1.3 + drift * 3, z * 2.6);
      const fleck = cloud(x * 5 + drift * 6, y * 2.6, z * 5 + 4);
      color.copy(dark).lerp(green, THREE.MathUtils.smoothstep(patch, 0.36, 0.74) * 0.75)
        .lerp(pale, 0.45 * THREE.MathUtils.smoothstep(fleck, 0.6, 0.78) * THREE.MathUtils.smoothstep(patch, 0.42, 0.6)).convertLinearToSRGB();
      pixels.set([color.r * 255, color.g * 255, color.b * 255, 255], (j * wide + i) * 4);
    }
  }
  stone = new THREE.DataTexture(pixels, wide, tall);
  stone.colorSpace = THREE.SRGBColorSpace;
  stone.wrapS = THREE.RepeatWrapping;
  stone.minFilter = THREE.LinearMipmapLinearFilter;
  stone.magFilter = THREE.LinearFilter;
  stone.generateMipmaps = true;
  stone.anisotropy = 8;
  stone.needsUpdate = true;
  return stone;
}

/** How brightly the glass is lit from its outer rim to the middle of its top. */
let light: THREE.DataTexture | undefined;
function glow() {
  if (light) return light;
  const steps = 128, pixels = new Uint8Array(steps * 4);
  for (let k = 0; k < steps; k++) {
    const t = k / (steps - 1), s = THREE.MathUtils.smoothstep;
    const lit = 255 * (0.62 - 0.4 * s(t, 0.12, 0.48) + 0.85 * s(t, 0.6, 1));
    pixels.set([lit, lit, lit, 255], k * 4);
  }
  light = new THREE.DataTexture(pixels, 1, steps);
  light.minFilter = light.magFilter = THREE.LinearFilter;
  light.needsUpdate = true;
  return light;
}

/** Glass of one color, outside and in. It glows a little by day as well. Shared by every lamp of that color. */
const glasses = new Map<string, { outer: THREE.Material; inner: THREE.Material }>();
function glass(color: string) {
  let both = glasses.get(color);
  if (!both) {
    const common = { side: THREE.DoubleSide, emissive: new THREE.Color(color) };
    both = {
      outer: new THREE.MeshStandardMaterial({ ...common, color: shade(color, 0.6), roughness: 0.12, emissiveMap: glow(), emissiveIntensity: 1.1 }),
      inner: new THREE.MeshStandardMaterial({ ...common, color: shade(color, 1.3), roughness: 0.4, emissiveIntensity: 1.2 }),
    };
    glasses.set(color, both);
  }
  return both;
}

type Point = [radius: number, height: number];

/** A table lamp: a low glass dome on a thick marble column, with brass fittings. The color is the glass. */
export function domeLamp(parent: THREE.Group, w: number, d: number, h: number, color: string) {
  fitted(parent, w, d, h, (g) => {
    /** Turns a profile of [radius, height], with the texture running evenly along it. */
    const turned = (profile: Point[], look: THREE.Material) => {
      const along = [0];
      for (let k = 1; k < profile.length; k++) {
        along.push(along[k - 1] + Math.hypot(profile[k][0] - profile[k - 1][0], profile[k][1] - profile[k - 1][1]));
      }
      const shape = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 96);
      const uv = shape.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, along[i % profile.length] / along.at(-1)!);
      const mesh = new THREE.Mesh(shape, look);
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
    };
    const arc = (r: number, y: number, wide: number, tall: number, from: number, to: number, steps: number) => Array.from({ length: steps + 1 }, (_, k): Point => {
      const a = from + (to - from) * (k / steps);
      return [r + wide * Math.cos(a), y + tall * Math.sin(a)];
    });

    // The column: a slightly eased foot and a polished slanted edge at the top.
    turned([
      [0, 0], [1.72, 0], [1.78, 0.01], [1.88, 0.09], [1.9, 0.15], [1.9, 0.2], [1.9, 7.42], [1.9, 7.46], [1.88, 7.5],
      [1.6, 7.76], [1.56, 7.79], [1.5, 7.8], [0, 7.8],
    ], paint('#ffffff', { map: marble(), roughness: 0.2 }));

    const brass = paint('#c79a4b', { metalness: 0.6, roughness: 0.3 });
    turned([[0, 7.78], [1.1, 7.78], [1.13, 7.81], [1.13, 7.87], [1.1, 7.9], [0, 7.9]], brass);
    turned([[0.55, 7.88], [0.55, 11.7]], brass);
    turned([[0, 11.6], [0.93, 11.6], [0.97, 11.64], [0.97, 11.95], [0.93, 12], [0, 12]], brass);

    // The glass: an upright side, a round shoulder and a nearly flat top. Open below.
    const outside: Point[] = [
      [4.68, 8.9], [4.73, 8.92], [4.75, 8.98], [4.75, 9.3],
      ...arc(3.35, 10.2, 1.4, 1.2, 0, Math.PI / 2 - 0.12, 24),
      [2.4, 11.55], [1.4, 11.65], [0.5, 11.68],
    ];
    const { outer, inner } = glass(color);
    turned(outside, outer);
    const inside = outside.slice(3).map(([r, y]): Point => [Math.max(0.5, r - 0.12), y - 0.1]);
    turned([[4.68, 8.9], [4.63, 8.95], ...inside], inner);
  });
}
