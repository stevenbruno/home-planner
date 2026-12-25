import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cylinder, fitted, paint, shade } from '../scene/primitives';
import { dice } from './books';
import { leaf } from './vine';

/** House plants that the ASPCA lists as not toxic to cats. */

const SOIL = '#3b2b20';
const UP = new THREE.Vector3(0, 1, 0);
const at = (angle: number, y = 0) => new THREE.Vector3(Math.sin(angle), y, Math.cos(angle));

function dyed(geometry: THREE.BufferGeometry, color: THREE.Color) {
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) colors.set([color.r, color.g, color.b], i);
  return geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

interface Blade {
  long: number;
  wide: number;
  /** How far the tip curls back, as a share of the length. */
  curl?: number;
  segments?: [across: number, along: number];
  /** Color at u from -1 to 1 across and v from 0 to 1 along. */
  color: (u: number, v: number) => THREE.Color;
}

/** An oval leaf along +y from its stalk, facing +z. */
function blade({ long, wide, curl = 0.15, segments = [4, 8], color }: Blade) {
  const geometry = new THREE.PlaneGeometry(2, 1, ...segments);
  const p = geometry.attributes.position;
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getY(i) + 0.5;
    const half = (wide / 2) * Math.sin(Math.PI * Math.min(1, 0.03 + v * 0.97)) ** 0.7;
    p.setXYZ(i, u * half, v * long, 0.2 * Math.abs(u) * half - curl * long * v * v);
    const c = color(u, v);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  return geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/** Turns a leaf to grow from `base` along `along`, with its face toward `face`. */
function grow(geometry: THREE.BufferGeometry, base: THREE.Vector3, along: THREE.Vector3, face: THREE.Vector3) {
  const y = along.clone().normalize();
  const x = new THREE.Vector3().crossVectors(y, face).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  return geometry.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(base));
}

const stalk = (path: THREE.Curve<THREE.Vector3>, steps: number, radius: number, color: string) =>
  dyed(new THREE.TubeGeometry(path, steps, radius, 5), new THREE.Color(color));

function foliage(g: THREE.Object3D, parts: THREE.BufferGeometry[], roughness = 0.6) {
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, paint('#ffffff', { vertexColors: true, roughness, side: THREE.DoubleSide }));
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
}

function pot(g: THREE.Object3D, top: number, bottom: number, h: number, color: string) {
  const glaze = paint(color, { roughness: 0.75 });
  cylinder(g, top, bottom, h, 0, 0, 0, glaze, 36);
  cylinder(g, top * 1.05, top * 1.05, h * 0.12, 0, h * 0.9, 0, glaze, 36);
  cylinder(g, top * 0.93, top * 0.93, 0.1, 0, h * 1.02, 0, SOIL, 36);
}

/** A stem with a row of narrow leaflets down each side, longest near the middle. */
function frond(parts: THREE.BufferGeometry[], path: THREE.Curve<THREE.Vector3>, pairs: number, from: number,
  leaflet: { long: number; wide: number; lean: number }, tone: THREE.Color, stem: string, radius: number) {
  parts.push(stalk(path, 12, radius, stem));
  for (let i = 0; i < pairs; i++) {
    const t = from + ((1 - from) * (i + 0.5)) / pairs;
    const base = path.getPointAt(t), ahead = path.getTangentAt(t);
    const side = new THREE.Vector3().crossVectors(ahead, UP).normalize();
    const face = new THREE.Vector3().crossVectors(side, ahead);
    const share = (t - from) / (1 - from);
    const long = leaflet.long * (0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, 0.2 + share * 0.75)));
    for (const s of [-1, 1]) {
      const along = side.clone().multiplyScalar(s).addScaledVector(ahead, leaflet.lean).addScaledVector(UP, -0.18);
      parts.push(grow(blade({ long, wide: leaflet.wide, segments: [2, 4], color: () => tone }), base, along, face));
    }
  }
}

/** A Boston fern: a dense mound of arching, feathery fronds that hang over the pot. */
export function bostonFern(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  fitted(parent, w, d, h, (g) => {
    pot(g, 3, 2.2, 4.6, '#d9cfbf');
    const next = dice(811);
    const parts: THREE.BufferGeometry[] = [];
    const fronds = 44;
    for (let i = 0; i < fronds; i++) {
      const out = at(i * 2.4 + next() * 0.3);
      // The inner fronds stand up and the outer ones arch over.
      const t = (i + 0.5) / fronds;
      const reach = 2.4 + 4.2 * t ** 0.7, top = 11.5 - 4 * t + next();
      const path = new THREE.CatmullRomCurve3([
        out.clone().multiplyScalar(0.5).setY(4.6),
        out.clone().multiplyScalar(reach * 0.4).setY(top - 1),
        out.clone().multiplyScalar(reach * 0.8).setY(top - 0.6 - 1.2 * t),
        out.clone().multiplyScalar(reach).setY(top - 2 - 3.4 * t),
      ]);
      frond(parts, path, 17, 0.14, { long: 1.25, wide: 0.42, lean: 0.25 }, new THREE.Color(shade(c, 0.72 + next() * 0.5)), '#7b8a45', 0.05);
    }
    foliage(g, parts, 0.75);
  });
}

/** A parlor palm: a clump of thin canes, each with fronds arching out to all sides. */
export function parlorPalm(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  fitted(parent, w, d, h, (g) => {
    pot(g, 5, 4, 9, '#e4dccd');
    const next = dice(907);
    const parts: THREE.BufferGeometry[] = [];
    for (let cane = 0; cane < 7; cane++) {
      const foot = at(cane * 2.4).multiplyScalar(cane ? 1.4 + next() * 1.2 : 0);
      const tall = 16 + (7 - cane) * 1.9;
      const crown = foot.clone().multiplyScalar(1.9).setY(tall);
      parts.push(stalk(new THREE.LineCurve3(foot.clone().setY(9), crown), 1, 0.24, '#6f8a48'));
      for (let k = 0; k < 4; k++) {
        const out = at(cane * 1.3 + k * 1.65 + next() * 0.4);
        const long = 8 + next() * 3;
        const start = crown.clone().setY(tall - k * 1.6);
        const path = new THREE.CatmullRomCurve3([
          start,
          start.clone().addScaledVector(out, long * 0.45).add(new THREE.Vector3(0, long * 0.55, 0)),
          start.clone().addScaledVector(out, long).add(new THREE.Vector3(0, long * (0.5 - 0.1 * k), 0)),
        ]);
        frond(parts, path, 11, 0.24, { long: 5, wide: 0.85, lean: 0.7 }, new THREE.Color(shade(c, 0.75 + next() * 0.45)), '#7d9450', 0.09);
      }
    }
    foliage(g, parts);
  });
}

/** A money tree: a braided trunk under a crown of leaves, each spread like the fingers of a hand. The color is the leaves. */
export function moneyTree(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  fitted(parent, w, d, h, (g) => {
    pot(g, 6.6, 5.2, 11.5, '#ddd5c7');
    const next = dice(1021);
    const bark: THREE.BufferGeometry[] = [], parts: THREE.BufferGeometry[] = [];
    const SOIL_AT = 11.4, FORK = 34;

    /** Leaflets fan out from the end of a stalk and hang a little. */
    const hand = (from: THREE.Vector3, out: THREE.Vector3, reach: number, rise: number) => {
      const end = from.clone().addScaledVector(out, reach).add(new THREE.Vector3(0, rise, 0));
      const middle = from.clone().lerp(end, 0.5).add(new THREE.Vector3(0, 0.9, 0));
      parts.push(stalk(new THREE.QuadraticBezierCurve3(from, middle, end), 5, 0.12, '#7f9a4e'));
      const tone = new THREE.Color(shade(c, 0.72 + next() * 0.5));
      const vein = tone.clone().multiplyScalar(1.3);
      const side = new THREE.Vector3(out.z, 0, -out.x);
      const size = 6 + next() * 1.8;
      for (let k = -3; k <= 3; k++) {
        const turn = k * 0.62;
        const along = out.clone().multiplyScalar(Math.cos(turn)).addScaledVector(side, Math.sin(turn)).setY(-0.22 - next() * 0.25);
        const long = size * (1 - 0.11 * Math.abs(k));
        const color = (u: number) => (Math.abs(u) < 0.1 ? vein : tone);
        parts.push(grow(blade({ long, wide: long * 0.36, curl: 0.2, segments: [6, 8], color }), end, along, UP));
      }
    };

    for (let strand = 0; strand < 3; strand++) {
      // Each stem swings from side to side, and passes in front of one neighbor and behind the other.
      const points: THREE.Vector3[] = [];
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        const phase = (strand * 2 * Math.PI) / 3 + t * 9.5;
        points.push(new THREE.Vector3(1.55 * Math.sin(phase), SOIL_AT - 1 + (FORK - SOIL_AT + 1) * t, 0.95 * Math.sin(2 * phase)));
      }
      const braid = new THREE.CatmullRomCurve3(points);
      bark.push(new THREE.TubeGeometry(braid, 120, 0.98, 12));
      const top = points[40];
      bark.push(new THREE.SphereGeometry(1.02, 12, 10).translate(top.x, top.y, top.z));
      for (let k = 0; k < 3; k++) {
        const out = at((strand + k * 0.36) * 2.1 + next() * 0.3);
        const tall = [24, 17, 11][k] + next() * 2, lean = [2.5, 6, 7.5][k];
        const shoot = new THREE.CatmullRomCurve3([
          top.clone(),
          top.clone().addScaledVector(out, lean * 0.45).add(new THREE.Vector3(0, tall * 0.45, 0)),
          top.clone().addScaledVector(out, lean).add(new THREE.Vector3(0, tall, 0)),
        ]);
        bark.push(new THREE.TubeGeometry(shoot, 16, 0.42, 8));
        const count = 7;
        for (let i = 0; i < count; i++) {
          const t = 0.36 + (0.64 * (i + 1)) / count;
          const turn = at(i * 2.4 + strand + k * 1.7).multiplyScalar(0.8).addScaledVector(out, 0.45).normalize();
          hand(shoot.getPointAt(t), turn, 5.5 - 2.6 * t + next() * 1.5, 0.6 + 2.6 * t * t);
        }
      }
    }
    foliage(g, parts, 0.5);
    const trunk = new THREE.Mesh(mergeGeometries(bark), paint('#94795a', { roughness: 0.95 }));
    for (const part of bark) part.dispose();
    trunk.castShadow = trunk.receiveShadow = true;
    g.add(trunk);
  });
}

/** A calathea: broad upright leaves with dark feathered stripes. */
export function calathea(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  fitted(parent, w, d, h, (g) => {
    pot(g, 2.7, 2, 4.2, '#4f6b73');
    const next = dice(613);
    const parts: THREE.BufferGeometry[] = [];
    const count = 24;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const out = at(i * 2.4);
      const base = out.clone().multiplyScalar(0.6 + 2.1 * t).setY(9.2 - 3.6 * t + next() * 0.8);
      const bright = 0.85 + next() * 0.3;
      const pale = new THREE.Color(shade(c, 1.35 * bright)), dark = new THREE.Color(shade(c, 0.55 * bright));
      const long = 3.8 + next() * 0.9;
      const color = (u: number, v: number) => {
        // Stripes sweep forward from the pale vein and stop short of the edge.
        const stripe = Math.sin((v - Math.abs(u) * 0.16) * 34) > 0 && Math.abs(u) > 0.1 && Math.abs(u) < 0.85;
        return stripe ? dark : pale;
      };
      const along = out.clone().multiplyScalar(0.25 + 0.8 * t).setY(1.05 - 0.55 * t);
      parts.push(grow(blade({ long, wide: long * 0.58, curl: 0.22, segments: [8, 30], color }), base, along, out));
      const path = new THREE.QuadraticBezierCurve3(out.clone().multiplyScalar(0.4).setY(4.2), out.clone().multiplyScalar(0.7).setY(base.y * 0.75), base);
      parts.push(stalk(path, 4, 0.09, '#7a4a55'));
    }
    foliage(g, parts, 0.5);
  });
}

/** A ripple peperomia: a low dome of small puckered leaves, with a few pale flower spikes. */
export function peperomia(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  fitted(parent, w, d, h, (g) => {
    pot(g, 2.9, 2.2, 3.8, '#c98b6b');
    const next = dice(457);
    const parts: THREE.BufferGeometry[] = [];
    const count = 70;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const tilt = 1.65 * Math.sqrt(t);
      const dome = at(i * 2.4).multiplyScalar(Math.sin(tilt)).setY(Math.cos(tilt));
      const base = dome.clone().multiplyScalar(3.1 + next() * 0.4).add(new THREE.Vector3(0, 4.5, 0));
      const along = at(i * 2.4).multiplyScalar(0.9).setY(0.35 - 0.8 * t);
      const tone = new THREE.Color(shade(c, 0.6 + next() * 0.65));
      parts.push(grow(leaf(1.9 + next() * 0.6, tone), base, along, dome));
      parts.push(stalk(new THREE.LineCurve3(new THREE.Vector3(base.x * 0.2, 3.9, base.z * 0.2), base), 1, 0.07, '#a0605a'));
    }
    for (let i = 0; i < 5; i++) {
      const out = at(i * 1.9 + 0.5);
      const path = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 5, 0), out.clone().setY(8), out.clone().multiplyScalar(1.7).setY(9.4 + next() * 1.4));
      parts.push(stalk(path, 8, 0.11, '#e6e2c0'));
    }
    foliage(g, parts, 0.55);
  });
}

/** A thick, waxy hoya leaf, some with a cream edge. Grows like `leaf`. */
export function hoyaLeaf(size: number, color: THREE.Color, cream = false) {
  const edge = cream ? new THREE.Color('#e9e3bd') : color;
  const vein = color.clone().multiplyScalar(1.25);
  return blade({
    long: size * 1.1, wide: size * 0.52, curl: 0.12, segments: [6, 8],
    color: (u) => (Math.abs(u) < 0.1 ? vein : Math.abs(u) > 0.9 ? edge : color),
  });
}

/** A hoya looped over a rail near its top, with pairs of waxy leaves and a few heads of pink flowers. */
export function hoya(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  const next = dice(739);
  const parts: THREE.BufferGeometry[] = [];
  const crown = h - 1.6;
  const strand = (x: number, length: number, phase: number, z: number) => {
    const points = [new THREE.Vector3(0, crown, z), new THREE.Vector3(x * 0.6, crown + 0.3, z)];
    const steps = Math.max(3, Math.round(length / 6));
    for (let i = 1; i <= steps; i++) {
      points.push(new THREE.Vector3(x + 0.5 * Math.sin(i * 1.3 + phase), crown - (length * i) / steps, z + 0.3 * Math.sin(i * 1.9 + phase)));
    }
    const path = new THREE.CatmullRomCurve3(points);
    parts.push(stalk(path, steps * 5, 0.13, '#7c7a4c'));
    // Leaves come in opposite pairs, with bare stem between them.
    const pairs = Math.max(2, Math.round(length / 2.5));
    for (let i = 0; i < pairs; i++) {
      const t = (i + 0.6) / pairs;
      const base = path.getPointAt(Math.min(1, t));
      const turn = (i % 2 ? 0.5 : 1.15) + next() * 0.3;
      for (const s of [-1, 1]) {
        const out = at(s * turn);
        const along = out.clone().multiplyScalar(0.8).setY(-0.65 - next() * 0.3);
        const tone = new THREE.Color(shade(c, 0.75 + next() * 0.45));
        parts.push(grow(hoyaLeaf((2.9 + next() * 0.7) * (1 - 0.3 * t ** 3), tone, next() < 0.35), base, along, out));
      }
      if (i % 9 !== 5) continue;
      // Flowers grow in a ball, on the side facing the room.
      const heart = base.clone().add(new THREE.Vector3(0.4, -1.2, 1));
      for (let k = 0; k < 16; k++) {
        const tilt = Math.acos(1 - (k + 0.5) / 8);
        const from = at(k * 2.4).multiplyScalar(Math.sin(tilt)).setY(Math.cos(tilt)).multiplyScalar(0.75);
        const star = new THREE.IcosahedronGeometry(0.24, 0).translate(from.x + heart.x, from.y + heart.y, from.z + heart.z);
        parts.push(indexed(dyed(star, new THREE.Color(k % 4 ? '#f0cdd0' : '#c9707f'))));
      }
    }
  };
  strand(1.1, crown - 3, 0.4, 0);
  strand(-1.2, h * 0.68, 2.6, 0.4);
  strand(0.2, h * 0.36, 1.2, 0.7);
  // Leaves flatten against the wall behind rather than passing through.
  for (const part of parts) {
    const p = part.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.max(p.getZ(i), -0.7));
  }
  fitted(parent, w, d, h, (g) => foliage(g, parts, 0.35));
}

/** Gives a geometry without an index one, so that it can be merged with those that have it. */
function indexed(geometry: THREE.BufferGeometry) {
  return geometry.setIndex([...Array(geometry.attributes.position.count).keys()]);
}
