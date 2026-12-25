import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cylinder, paint, shade } from '../scene/primitives';
import { dice } from './books';
import { hoyaLeaf } from './greenery';
import { leaf } from './vine';

/** A strand that runs from the pot over the shelf's front edge: how far right it falls, and how far down. */
export interface Trail {
  x: number;
  length: number;
}

interface Look {
  pot?: string;
  leaves?: string;
  scale?: number;
  /** Only for the old pothos object. */
  pothos?: boolean;
  trails?: Trail[];
  /** Distance from the pot's middle to the shelf's front edge. */
  edge?: number;
}

function dyed(geometry: THREE.BufferGeometry, color: THREE.Color) {
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) colors.set([color.r, color.g, color.b], i);
  return geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/** A hoya in a pot, low enough for a shelf, with leaves over the rim and any longer trails. */
export function pottedPlant(g: THREE.Group, x: number, y: number, seed: number, look: Look = {}) {
  const { pot: clayColor = '#b56a45', leaves = '#5d8f4a', scale = 1, trails = [], edge = 4, pothos = false } = look;
  const pot = new THREE.Group();
  pot.position.set(x, y, 0);
  pot.scale.setScalar(scale);
  g.add(pot);
  const clay = paint(clayColor, { roughness: 0.95 });
  cylinder(pot, 2.7, 2, 4.2, 0, 0, 0, clay, 28);
  cylinder(pot, 2.95, 2.95, 0.8, 0, 3.8, 0, clay, 28);
  const next = dice(seed);
  const tone = () => new THREE.Color(shade(leaves, 0.75 + next() * 0.5));
  const parts: THREE.BufferGeometry[] = [];
  const place = (size: number, base: THREE.Vector3, along: THREE.Vector3, out: THREE.Vector3, color: THREE.Color) => {
    const across = new THREE.Vector3().crossVectors(along, out).normalize();
    const face = new THREE.Vector3().crossVectors(across, along);
    const shape = pothos ? leaf(size, color) : hoyaLeaf(size * 0.95, color, parts.length % 3 === 0);
    parts.push(shape.applyMatrix4(new THREE.Matrix4().makeBasis(across, along, face).setPosition(base)));
  };
  for (let i = 0; i < 34; i++) {
    const angle = i * 2.4;
    const reach = 1 + next() * 3.6;
    const out = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
    // Leaves nearer the rim hang lower.
    const base = out.clone().multiplyScalar(reach).setY(9 - reach * 0.95 + next() * 0.8);
    const color = tone();
    place(2.4 + next() * 1.1, base, out.clone().multiplyScalar(0.8).setY(0.7 - reach * 0.32).normalize(), out, color);
    const stalk = new THREE.LineCurve3(new THREE.Vector3(base.x * 0.2, 4.4, base.z * 0.2), base);
    parts.push(dyed(new THREE.TubeGeometry(stalk, 1, 0.08, 5), color));
  }
  for (const trail of trails) {
    const [side, long, front] = [trail.x / scale, trail.length / scale, edge / scale + 0.7];
    const points = [new THREE.Vector3(side * 0.4, 4.4, 1), new THREE.Vector3(side * 0.7, 4.9, 2.9), new THREE.Vector3(side, 0.8, front)];
    const steps = Math.max(2, Math.round(long / 4));
    for (let i = 1; i <= steps; i++) {
      points.push(new THREE.Vector3(side + 0.7 * Math.sin(i * 1.7 + side), 0.8 - (long * i) / steps, front + 0.25 * Math.sin(i * 2.3)));
    }
    const path = new THREE.CatmullRomCurve3(points);
    parts.push(dyed(new THREE.TubeGeometry(path, steps * 6, 0.11, 5), new THREE.Color('#6d7a45')));
    const count = Math.round(long / 1.5) + 4;
    for (let i = 0; i < count; i++) {
      const t = 0.1 + (0.9 * (i + 0.5)) / count;
      const angle = (i % 2 ? 1 : -1) * (0.4 + next() * 0.9);
      const out = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
      const along = out.clone().multiplyScalar(0.75).setY(-0.8).normalize();
      place((2 + next()) * (1 - 0.35 * t), path.getPointAt(t).addScaledVector(out, 0.25), along, out, tone());
    }
  }
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  if (trails.length) {
    // A shelf with trails hangs on a wall, so leaves flatten against it rather than passing through.
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.max(p.getZ(i), 0.1 - edge / scale));
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, paint('#ffffff', { vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }));
  mesh.castShadow = mesh.receiveShadow = true;
  pot.add(mesh);
}
