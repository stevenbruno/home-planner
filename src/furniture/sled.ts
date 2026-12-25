import * as THREE from 'three';
import { box, cylinder, fitted } from '../scene/primitives';
import { cloth, wood } from './finishes';

const TEAK = '#6b3f2a';
const SIDES = [-1, 1];

interface Quilt {
  width: number;
  thick: number;
  /** Buttons, as shares from -1 to 1 across and 0 to 1 along. */
  tufts: [across: number, along: number][];
  /** Higher keeps the cushion square; lower lets it thin out toward the edges. */
  square: number;
}

/** A buttoned cushion that follows a side-view path given as [z, y]. It sits half its thickness to each side of the path. */
function quilt(g: THREE.Object3D, line: [number, number][], { width, thick, tufts, square }: Quilt, color: string) {
  const path = new THREE.CatmullRomCurve3(line.map(([z, y]) => new THREE.Vector3(0, y, z)));
  const long = path.getLength();
  const steps = Math.round(long * 2);
  const look = cloth(color, true);
  // Rows and columns crowd toward the edges, where the cushion turns under.
  const crowd = (t: number) => 0.3 * t + 0.7 * (0.5 - 0.5 * Math.cos(Math.PI * t));
  const COLUMNS = 48;
  const rows = Array.from({ length: steps + 1 }, (_, i) => crowd(i / steps));
  const columns = Array.from({ length: COLUMNS + 1 }, (_, i) => crowd(i / COLUMNS) * 2 - 1);
  const middle = rows.map((v) => path.getPointAt(v));
  const ahead = rows.map((v) => path.getTangentAt(v));

  const depth = (u: number, v: number) => {
    const w = 2 * v - 1;
    let t = (thick / 2) * (Math.max(0, 1 - Math.abs(u) ** square) * Math.max(0, 1 - Math.abs(w) ** (square * 2))) ** 0.5;
    for (const [a, b] of tufts) {
      const x = ((u - a) * width) / 2, y = (v - b) * long;
      // A deep pinch at the button, in a shallow dip with creases running to its neighbors.
      t -= thick * (0.2 * Math.exp(-(x * x + y * y) / 1.2) + 0.1 * Math.exp(-(x * x + y * y) / 12)
        + 0.05 * Math.exp(-(y * y) / 0.8 - (x * x) / 40));
    }
    return Math.max(0, t);
  };
  // How far the fabric has run at each row and column, so the weave is not stretched where it turns under.
  const run = (from: number[], flat: number, rise: (t: number) => number) => {
    let total = 0;
    return from.map((t, i) => (total += i ? Math.hypot((t - from[i - 1]) * flat, rise(t) - rise(from[i - 1])) : 0));
  };
  const along = run(rows, long, (v) => depth(0.2, v)), across = run(columns, width / 2, (u) => depth(u, 0.5));
  for (const s of SIDES) {
    const geometry = new THREE.PlaneGeometry(1, 1, COLUMNS, steps);
    const { position: p, uv } = geometry.attributes;
    const tones = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const column = i % (COLUMNS + 1), row = steps - Math.floor(i / (COLUMNS + 1));
      const u = columns[column], v = rows[row];
      const at = middle[row], t = ahead[row];
      const z = depth(u, v) * s;
      p.setXYZ(i, (u * width) / 2, at.y - t.z * z, at.z + t.y * z);
      uv.setXY(i, across[column], along[row]);
      let tone = 0.98;
      for (const [a, b] of tufts) tone -= 0.22 * Math.exp(-((((u - a) * width) / 2) ** 2 + ((v - b) * long) ** 2) / 1.8);
      tones.fill(tone, i * 3, i * 3 + 3);
    }
    // Reverse the underside so its normals face out.
    if (s < 0) geometry.setIndex([...geometry.index!.array].reverse());
    geometry.setAttribute('color', new THREE.BufferAttribute(tones, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, look);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  }
  for (const [a, b] of tufts) {
    const at = path.getPointAt(b), t = path.getTangentAt(b), z = depth(a, b) + 0.1;
    const button = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), cloth(color));
    button.position.set((a * width) / 2, at.y - t.z * z, at.z + t.y * z);
    g.add(button);
  }
}

/** One side of a sled base: two posts joined by a runner along the floor and a rail on top. */
function sledSide(g: THREE.Object3D, x: number, back: number, front: number, h: number, look: THREE.Material) {
  const thick = 1.5, deep = 2.1;
  for (const z of [back, front]) box(g, thick, h, deep, x, 0, z, look, 0.2);
  for (const y of [0, h - deep]) box(g, thick - 0.1, deep, front - back, x, y, (back + front) / 2, look, 0.2);
}

/** A low, reclined lounge chair: one long buttoned cushion slung in a teak sled frame, with padded arms. The color is the fabric. */
export function sledChair(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  fitted(parent, w, d, h, (g) => {
    const teak = wood(TEAK);
    for (const s of SIDES) {
      sledSide(g, s * 13.6, -8.5, 11, 18, teak);
      // Arm pads overhang the frame at the front.
      const arm = new THREE.Group();
      arm.position.x = s * 13.6;
      g.add(arm);
      quilt(arm, [[13.8, 19.3], [10, 19.7], [0, 19.2], [-10.5, 18.8]], { width: 4.8, thick: 3, tufts: [], square: 4 }, c);
      // Bent rails carry the cushion.
      const rail = new THREE.CatmullRomCurve3([[11.2, 10.2], [6, 8.4], [-3, 6.6], [-7.6, 10], [-11.6, 20], [-15.6, 31.4]]
        .map(([z, y]) => new THREE.Vector3(s * 9.6, y, z)));
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(rail, 48, 0.85, 10), teak);
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
    }
    for (const [y, z] of [[0.4, -4], [0.4, 3], [9.4, 11], [7.4, -8.5]]) box(g, 26.4, 1.5, 1.8, 0, y, z, teak, 0.15);
    // The top rail shows above the headrest.
    box(g, 24, 3, 1.1, 0, 28.8, -15.2, teak, 0.25).rotation.x = -0.34;
    quilt(g, [[15.6, 14.6], [9, 13.4], [1, 10.9], [-3.4, 11.6], [-6.8, 17], [-10, 24.4], [-13.2, 32]], {
      width: 23.4, thick: 6.2, square: 6,
      tufts: [0.2, 0.36, 0.62, 0.8].flatMap((v): [number, number][] => [[-0.42, v], [0.42, v]]),
    }, c);
  });
}

/** The footstool that goes with it: a thick buttoned cushion between two square sled frames. The color is the fabric. */
export function sledOttoman(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  fitted(parent, w, d, h, (g) => {
    const teak = wood(TEAK);
    for (const s of SIDES) sledSide(g, s * 11.7, -9, 9, 13.4, teak);
    box(g, 22, 1.4, 2, 0, 0.4, 0, teak, 0.15);
    for (const z of [-8.6, 8.6]) box(g, 22, 2.4, 1.1, 0, 7.6, z, teak, 0.15);
    for (const s of SIDES) cylinder(g, 0.35, 0.35, 0.12, s * 12.45, 12.2, 9, wood('#4a2a1c'), 14).rotation.z = Math.PI / 2;
    quilt(g, [[10, 12.4], [4, 12.7], [-4, 12.7], [-10, 12.4]], {
      width: 21.8, thick: 6.6, square: 9,
      tufts: [0.3, 0.7].flatMap((v): [number, number][] => [[-0.5, v], [0, v], [0.5, v]]),
    }, c);
  });
}
