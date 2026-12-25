import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

type Look = THREE.MeshStandardMaterialParameters;
export type Paint = string | THREE.Material;

const cache = new Map<string, THREE.MeshStandardMaterial>();

/** A shared matte material. Shared ones live as long as the page, so clear() leaves them alone. */
export function paint(color: string, look: Look = {}): THREE.MeshStandardMaterial {
  // The map is taken out first: turning a texture into JSON writes out its whole picture.
  const { map, ...rest } = look;
  const key = color + (map?.uuid ?? '') + JSON.stringify(rest);
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...look });
    cache.set(key, m);
  }
  return m;
}

/**
 * The prototype ran on three.js 0.128, which took light, glow and overlay colors as linear values.
 * Reading them the same way keeps the picture the same.
 */
export const linear = (hex: string) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);

/** Lightens or darkens a hex color by scaling its sRGB channels. */
export const shade = (hex: string, factor: number) =>
  `#${[1, 3, 5]
    .map((k) => Math.min(255, Math.round(parseInt(hex.slice(k, k + 2), 16) * factor)).toString(16).padStart(2, '0'))
    .join('')}`;

function add(parent: THREE.Object3D, geometry: THREE.BufferGeometry, p: Paint, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(geometry, typeof p === 'string' ? paint(p) : p);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** How much a sharp edge is eased, in inches, so that it catches the light. */
const EASED = 0.1;
/** Up to this radius, one bevel that is shaded as if it were round looks no different from a real curve. */
const SMALL = 0.3;

/** A corner of the light rounded box: which way it lies from the middle, the side it belongs to, and that side's texture directions. */
interface Corner {
  out: number[];
  normal: number[];
  right: number[];
  up: number[];
}

/** The light rounded box, whatever its size: six flat sides, a strip along each edge and a triangle at each corner. */
const eased = (() => {
  const corners: Corner[] = [];
  const index: number[] = [];
  const groups: [start: number, count: number][] = [];
  const unit = (axis: number, sign: number) => [0, 1, 2].map((k) => (k === axis ? sign : 0));
  const face = (...at: number[]) => {
    // Wound so that it faces out.
    const [a, b, c] = at.map((i) => corners[i].out.map((v, k) => v * 10 + corners[i].normal[k]));
    const [e, f] = [b, c].map((q) => q.map((v, k) => v - a[k]));
    const facing = (e[1] * f[2] - e[2] * f[1]) * a[0] + (e[2] * f[0] - e[0] * f[2]) * a[1] + (e[0] * f[1] - e[1] * f[0]) * a[2];
    index.push(...(facing > 0 ? at : [at[0], at[2], at[1]]));
  };
  // The sides, and how the texture lies on them, are in the order of three.js's own box.
  const sides: [number, number, number[], number[]][] = [
    [0, 1, [0, 0, -1], [0, 1, 0]], [0, -1, [0, 0, 1], [0, 1, 0]], [1, 1, [1, 0, 0], [0, 0, -1]],
    [1, -1, [1, 0, 0], [0, 0, 1]], [2, 1, [1, 0, 0], [0, 1, 0]], [2, -1, [-1, 0, 0], [0, 1, 0]],
  ];
  for (const [axis, sign, right, up] of sides) {
    const start = index.length;
    const [b, c] = [0, 1, 2].filter((k) => k !== axis);
    const add = (sb: number, sc: number, normal: number[]) => {
      const out = unit(axis, sign);
      out[b] = sb;
      out[c] = sc;
      return corners.push({ out, normal, right, up }) - 1;
    };
    const flat = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sb, sc]) => add(sb, sc, unit(axis, sign)));
    face(flat[0], flat[1], flat[2]);
    face(flat[1], flat[3], flat[2]);
    /** The strip to a neighboring side, whose far edge takes on that side's direction. */
    const strip = (to: number, s: number) => {
      const near = to === b ? (s < 0 ? [0, 2] : [1, 3]) : s < 0 ? [0, 1] : [2, 3];
      const far = [-1, 1].map((other) => (to === b ? add(s, other, unit(to, s)) : add(other, s, unit(to, s))));
      face(flat[near[0]], flat[near[1]], far[0]);
      face(flat[near[1]], far[1], far[0]);
      return far;
    };
    // Each edge belongs to one of the two sides that share it, and each corner to one of three.
    if (axis === 0) {
      const [low, high] = [strip(b, -1), strip(b, 1)], [back, front] = [strip(c, -1), strip(c, 1)];
      face(flat[0], low[0], back[0]);
      face(flat[1], high[0], back[1]);
      face(flat[2], low[1], front[0]);
      face(flat[3], high[1], front[1]);
    } else if (axis === 1) {
      strip(2, -1);
      strip(2, 1);
    }
    groups.push([start, index.length - start]);
  }
  return { corners, index, groups };
})();

/** A box with slightly rounded edges, in 44 triangles. */
export function easedBox(w: number, h: number, d: number, r: number) {
  const half = [w / 2, h / 2, d / 2];
  const count = eased.corners.length;
  const position = new Float32Array(count * 3), normals = new Float32Array(count * 3), uv = new Float32Array(count * 2);
  eased.corners.forEach(({ out, normal, right, up }, i) => {
    for (let k = 0; k < 3; k++) {
      const at = out[k] * (normal[k] ? half[k] : half[k] - r);
      position[i * 3 + k] = at;
      normals[i * 3 + k] = normal[k];
      uv[i * 2] += (at * right[k]) / (2 * half[k]);
      uv[i * 2 + 1] += (at * up[k]) / (2 * half[k]);
    }
    uv[i * 2] += 0.5;
    uv[i * 2 + 1] += 0.5;
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(eased.index);
  eased.groups.forEach(([start, size], side) => geometry.addGroup(start, size, side));
  return geometry;
}

/**
 * x and z are the center; y is the underside. Edges are eased a little unless a radius says otherwise. Give 0 to parts that
 * have to meet without a groove, like stretches of wall.
 */
export function box(
  parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, p: Paint, radius?: number,
) {
  // Models subtract fixed amounts from a piece's size, which can go below zero on tiny pieces.
  [w, h, d] = [w, h, d].map((v) => Math.max(v, 0.1));
  const least = Math.min(w, h, d);
  // On thin parts nobody would see it.
  const r = radius === undefined ? (least < SMALL ? 0 : Math.min(EASED, least / 5)) : Math.min(radius, least / 2) * 0.99;
  const geometry = r <= 0 ? new THREE.BoxGeometry(w, h, d) : r <= SMALL ? easedBox(w, h, d, r) : new RoundedBoxGeometry(w, h, d, 3, r);
  return add(parent, geometry, p, x, y + h / 2, z);
}

/** x and z are the center; y is the underside. */
export function cylinder(
  parent: THREE.Object3D, top: number, bottom: number, h: number, x: number, y: number, z: number, p: Paint, sides = 20,
) {
  h = Math.max(h, 0.1);
  return add(parent, new THREE.CylinderGeometry(top, bottom, h, sides), p, x, y + h / 2, z);
}

/** A flat shape with a smooth outline through the points, `thick` deep, with its back at z. */
export function slab(g: THREE.Object3D, points: [number, number][], z: number, thick: number, look: THREE.Material, bevel = 0) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), true);
  const shape = new THREE.Shape(curve.getPoints(points.length * 6).map((p) => new THREE.Vector2(p.x, p.y)));
  const mesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, {
      depth: thick - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 3,
    }),
    look,
  );
  mesh.position.z = z + bevel;
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** Draws a model at whatever size suits it, then stretches it to fill the piece's size exactly, standing on the floor. */
export function fitted(parent: THREE.Object3D, w: number, d: number, h: number, draw: (g: THREE.Group) => void) {
  const g = new THREE.Group();
  draw(g);
  const { min, max } = new THREE.Box3().setFromObject(g, true);
  g.scale.set(w / (max.x - min.x), h / (max.y - min.y), d / (max.z - min.z));
  g.position.set((-(min.x + max.x) / 2) * g.scale.x, -min.y * g.scale.y, (-(min.z + max.z) / 2) * g.scale.z);
  parent.add(g);
}

/** Empties a group and frees its geometry. */
export function clear(group: THREE.Object3D, ownMaterials = false) {
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    if (ownMaterials) (m.material as THREE.Material | undefined)?.dispose();
  });
  group.clear();
}
