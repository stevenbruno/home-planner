import * as THREE from 'three';
import { fitted, paint, shade } from '../scene/primitives';

function solid(g: THREE.Object3D, geometry: THREE.BufferGeometry, look: THREE.Material) {
  const mesh = new THREE.Mesh(geometry, look);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

const turned = (profile: [radius: number, y: number][], sides = 64) =>
  new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);

/** A bent rod that is hammered flat toward its far end, to rest on the floor. */
function leg(points: [out: number, y: number][]) {
  const RINGS = 64, SIDES = 14;
  const path = new THREE.CatmullRomCurve3(points.map(([out, y]) => new THREE.Vector3(0, y, out)));
  const geometry = new THREE.TubeGeometry(path, RINGS, 0.44, SIDES);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (SIDES + 1)) / RINGS;
    const flat = THREE.MathUtils.smoothstep(t, 0.8, 1);
    const middle = path.getPointAt(t);
    // The last ring closes to a point, which caps the end.
    const open = t === 1 ? 0 : 1;
    p.setX(i, p.getX(i) * (1 + 0.7 * flat) * open);
    p.setY(i, middle.y + (p.getY(i) - middle.y) * (1 - 0.55 * flat) * open);
    p.setZ(i, middle.z + (p.getZ(i) - middle.z) * open);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A small pedestal table in aged brass: a round tray on a reeded stem with a turned collar, on three bent legs. The color is the metal. */
export function pedestalTable(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  fitted(parent, w, d, h, (g) => {
    const metal = (tone: number, roughness: number) => paint(shade(c, tone), { metalness: 0.6, roughness, side: THREE.DoubleSide });
    const brass = metal(1, 0.38), worn = metal(0.72, 0.55);
    const TOP = 24, JOINT = 5.6, R = 6.4;

    // The tray: a dark worn face inside a bright rolled rim.
    solid(g, turned([[0, TOP - 0.42], [R - 0.5, TOP - 0.42]]), worn);
    solid(g, turned([[0, TOP - 0.8], [R - 0.4, TOP - 0.8]]), worn);
    solid(g, new THREE.TorusGeometry(R - 0.32, 0.32, 14, 96).rotateX(Math.PI / 2), brass).position.y = TOP - 0.42;
    solid(g, turned([[0.6, TOP - 1.7], [0.75, TOP - 1.5], [1.7, TOP - 0.95], [1.8, TOP - 0.78]]), brass);

    // Fine reeds run up the stem.
    const stem = new THREE.CylinderGeometry(0.62, 0.62, TOP - 1 - JOINT, 96, 1, true);
    const p = stem.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const reed = 1 + 0.06 * Math.cos(12 * Math.atan2(p.getZ(i), p.getX(i)));
      p.setX(i, p.getX(i) * reed);
      p.setZ(i, p.getZ(i) * reed);
    }
    stem.computeVertexNormals();
    solid(g, stem, brass).position.y = (TOP - 1 + JOINT) / 2;

    // The collar is three rings, widest in the middle.
    const collar: [number, number][] = [[0.6, 0]];
    for (const [low, high, r] of [[0, 0.75, 1.02], [0.75, 1.65, 1.32], [1.65, 2.35, 1.0]]) {
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        collar.push([0.72 + (r - 0.72) * Math.sin(Math.PI * t) ** 0.6, low + (high - low) * t]);
      }
    }
    collar.push([0.6, 2.35]);
    solid(g, turned(collar), brass).position.y = 15.6;
    solid(g, turned([[0, JOINT - 0.75], [0.5, JOINT - 0.65], [0.85, JOINT - 0.2], [0.85, JOINT + 0.15], [0.6, JOINT + 0.4]]), brass);

    // One leg points back, so the table stands close to a wall.
    for (const turn of [Math.PI / 3, -Math.PI / 3, Math.PI]) {
      solid(g, leg([[0.2, JOINT - 0.3], [1.5, JOINT - 0.15], [2.8, JOINT - 0.75], [3.7, 3.3], [4.4, 1.5], [5.2, 0.5], [R, 0.24]]), brass).rotation.y = turn;
    }
  });
}
