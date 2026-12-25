import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { SHADE } from '../scene/daytime';
import { box, cylinder, paint, shade } from '../scene/primitives';
import { dice } from './books';
import { cloth, wood } from './finishes';
import { pottedPlant, type Trail } from './potted';
import { leaf } from './vine';

function solid(g: THREE.Object3D, geometry: THREE.BufferGeometry, look: THREE.Material) {
  const mesh = new THREE.Mesh(geometry, look);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** A tub armchair: one padded back that wraps round into low arms, a deep seat and splayed legs. */
export function loungeChair(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  // Drawn 29 wide, 30 deep and 31 tall, then fitted to the piece's size.
  const g = new THREE.Group();
  g.scale.set(w / 29, h / 31, d / 30);
  parent.add(g);
  const boucle = cloth(c), oak = wood('#8a5f42');
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const leg = cylinder(g, 0.95, 0.55, 8, a * 9.4, 0, b * 9.6 - 0.5, oak, 16);
    leg.rotation.set(b * 0.12, 0, -a * -0.12);
    leg.position.y = 4.04;
  }
  // The back is a horseshoe seen from above, raised at the rear and falling to the arms.
  const outer = 13.6, inner = 9.6, front = 12.6;
  const ring = new THREE.Shape();
  ring.moveTo(outer, front);
  ring.lineTo(outer, 0);
  ring.absarc(0, 0, outer, 0, Math.PI, true);
  ring.lineTo(-outer, front);
  ring.lineTo(-inner, front);
  ring.lineTo(-inner, 0);
  ring.absarc(0, 0, inner, Math.PI, 0, false);
  ring.lineTo(inner, front);
  ring.closePath();
  const raw = new THREE.ExtrudeGeometry(ring, {
    depth: 1, bevelEnabled: true, bevelSize: 0.9, bevelThickness: 0.12, bevelSegments: 6, curveSegments: 36,
  }).rotateX(Math.PI / 2).translate(0, 1, 0);
  raw.deleteAttribute('normal');
  raw.deleteAttribute('uv');
  const back = mergeVertices(raw, 1e-3);
  raw.dispose();
  const p = back.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const rear = THREE.MathUtils.smoothstep(-z, -8, 12);
    const v = (y + 0.12) / 1.24;
    const top = 19.5 + 11.4 * rear;
    // Lean the top back a little.
    p.setXYZ(i, x, 6.6 + v * (top - 6.6), z + 0.6 - v * rear * 0.9);
    uv.set([(x + z) / 20, (v * top) / 20], i * 2);
  }
  back.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  back.computeVertexNormals();
  solid(g, back, boucle);
  box(g, 20.5, 5.4, 23.5, 0, 6.8, 1.6, cloth(shade(c, 0.93)), 1.6);
  box(g, 19.4, 5.6, 23.4, 0, 11.6, 2.9, boucle, 2.3);
}

/** A stitched leather pouf. */
export function pouf(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const outline: THREE.Vector2[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = -Math.PI / 2 + (i / 40) * Math.PI;
    // Flatter than a ball, with full sides.
    const r = Math.max(0, Math.cos(a)) ** 0.36, y = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.9;
    outline.push(new THREE.Vector2(Math.max(0, r * w / 2), (y + 1) * h / 2));
  }
  const geometry = new THREE.LatheGeometry(outline, 96);
  const p = geometry.attributes.position;
  const panels = 8;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const pinch = 1 - 0.012 * Math.abs(Math.cos(a * panels / 2)) ** 16;
    p.setX(i, p.getX(i) * pinch);
    p.setZ(i, p.getZ(i) * pinch);
  }
  geometry.computeVertexNormals();
  solid(g, geometry, paint(c, { roughness: 0.5 }));
  const seams: THREE.BufferGeometry[] = [];
  for (let k = 0; k < panels; k++) {
    const a = ((k + 0.5) * 2 * Math.PI) / panels + Math.PI / panels;
    const at = outline.slice(3, 40).map(({ x, y }) => new THREE.Vector3(Math.cos(a) * x * 0.988, y, Math.sin(a) * x * 0.988));
    seams.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(at), 40, 0.07, 5));
  }
  solid(g, mergeGeometries(seams), paint(shade(c, 0.72), { roughness: 0.8 }));
  for (const part of seams) part.dispose();
  cylinder(g, 1.5, 1.7, 0.25, 0, h - 0.24, 0, paint(shade(c, 0.85), { roughness: 0.5 }), 28);
  g.scale.z = d / w;
}

/** A brass reading light with a linen shade, on a short arm. */
export function sconce(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  // Drawn 6 wide, 9 deep and 12 tall, then fitted to the piece's size.
  const g = new THREE.Group();
  g.scale.set(w / 6, h / 12, d / 9);
  parent.add(g);
  const metal = paint(c, { metalness: 0.65, roughness: 0.35 });
  cylinder(g, 1.7, 1.7, 0.6, 0, 3, -4.2, metal, 32).rotation.x = Math.PI / 2;
  cylinder(g, 0.24, 0.24, 5.8, 0, 0.4, -1.3, metal, 12).rotation.x = Math.PI / 2;
  cylinder(g, 0.24, 0.24, 3.4, 0, 3.2, 1.5, metal, 12);
  cylinder(g, 1.9, 3, 6, 0, 6, 1.5, SHADE, 36).castShadow = false;
}

/** A fiddle-leaf fig on a slim trunk, in a woven planter. */
export function figTree(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const r = Math.min(w * 0.3, 7), tall = Math.min(h * 0.2, 13);
  weaveBasket(g, r, tall, '#b98f5e');
  cylinder(g, r * 0.88, r * 0.88, 0.3, 0, tall - 1.2, 0, '#3b2b20', 36);
  const next = dice(523);
  const stems: THREE.BufferGeometry[] = [], leaves: THREE.BufferGeometry[] = [];
  const reach = w / 2;
  // One leader and two branches, each with leaves spiralling up its top half.
  for (const [lean, turn, top, from] of [[0.05, 0, 0.93, 0.36], [0.62, 2, 0.8, 0.4], [0.58, 4.3, 0.7, 0.4]]) {
    const start = lean > 0.1 ? tall + (h - tall) * 0.22 : tall - 1.2;
    const [x, z] = [Math.cos(turn) * lean * reach, Math.sin(turn) * lean * reach];
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, start, 0), new THREE.Vector3(x * 0.5 + 0.5, (start + h * top) / 2, z * 0.5), new THREE.Vector3(x, h * top, z),
    ]);
    stems.push(new THREE.TubeGeometry(path, 24, lean > 0.1 ? 0.35 : 0.55, 8));
    const count = Math.round((h * top - start) / 1.15);
    for (let i = 0; i < count; i++) {
      const t = from + ((1 - from) * (i + 0.5)) / count;
      const at = path.getPointAt(t);
      const a = i * 2.4 + turn;
      const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const along = out.clone().multiplyScalar(0.95).setY(-0.1 + 0.75 * t * t + next() * 0.4).normalize();
      const across = new THREE.Vector3(-out.z, 0, out.x);
      const up = new THREE.Vector3().crossVectors(across, along).normalize();
      const size = Math.min(7.5, w * 0.29) * (0.7 + next() * 0.4);
      const tone = new THREE.Color(shade(c, 0.72 + next() * 0.55));
      leaves.push(leaf(size, tone).applyMatrix4(new THREE.Matrix4().makeBasis(across, along, up.negate()).setPosition(at)));
    }
  }
  const crown = mergeGeometries(leaves);
  const p = crown.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const far = Math.hypot(p.getX(i), p.getZ(i));
    const pull = far > reach ? reach / far : 1;
    p.setXYZ(i, p.getX(i) * pull, Math.min(h, p.getY(i)), p.getZ(i) * pull);
  }
  crown.computeVertexNormals();
  solid(g, crown, paint('#ffffff', { vertexColors: true, roughness: 0.45, side: THREE.DoubleSide }));
  solid(g, mergeGeometries(stems), paint('#6b4f3a', { roughness: 0.95 }));
  for (const part of [...leaves, ...stems]) part.dispose();
  g.scale.z = d / w;
}

/** Rows of plaited straw around a tapered basket. */
function weaveBasket(g: THREE.Object3D, r: number, h: number, color: string) {
  const straw = paint(color, { roughness: 0.95 });
  const rows = Math.max(3, Math.round(h / 0.85));
  const cords: THREE.BufferGeometry[] = [];
  for (let row = 0; row < rows; row++) {
    const wide = r * (0.86 + 0.14 * Math.sin((row / rows) * Math.PI * 0.8)) - 0.5;
    const points: THREE.Vector3[] = [];
    for (let k = 0; k < 56; k++) {
      const a = (k / 56) * Math.PI * 2;
      const bump = 0.12 * (k % 2 === row % 2 ? 1 : -1);
      points.push(new THREE.Vector3(Math.cos(a) * (wide + bump), 0.45 + (row * (h - 0.9)) / (rows - 1), Math.sin(a) * (wide + bump)));
    }
    cords.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 112, 0.45, 6, true));
  }
  solid(g, mergeGeometries(cords), straw);
  for (const cord of cords) cord.dispose();
  cylinder(g, r * 0.8, r * 0.8, 0.4, 0, 0, 0, straw, 32);
}

/** A straw basket with a blanket stuffed in. The color is the blanket. */
export function basket(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const tall = h * 0.8;
  weaveBasket(g, w / 2, tall, '#b98f5e');
  const wool = cloth(c);
  box(g, w * 0.62, h * 0.4, w * 0.4, -w * 0.03, h * 0.58, -w * 0.12, wool, 1.8).rotation.z = 0.07;
  box(g, w * 0.55, h * 0.36, w * 0.34, w * 0.04, h * 0.56, w * 0.13, cloth(shade(c, 0.9)), 1.7).rotation.z = -0.1;
  g.scale.z = d / w;
}

/** A pothos in a clay pot whose longest strands spill over whatever it stands on. */
export function pothos(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const scale = Math.min(w / 10, h / 10);
  const trails: Trail[] = [{ x: -w * 0.3, length: h * 1.3 }, { x: w * 0.06, length: h * 0.7 }, { x: w * 0.32, length: h * 0.95 }];
  pottedPlant(g, 0, 0, 47, { pothos: true, leaves: c, scale, trails, edge: d / 2 });
}

/** A knitted throw spread over a bed, following the duvet down both sides. */
export function throwBlanket(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const geometry = new THREE.PlaneGeometry(2, 2, 90, 24);
  const p = geometry.attributes.position;
  const drop = h - 1.4;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getY(i);
    const a = Math.abs(u), edge = THREE.MathUtils.smoothstep(a, 0.73, 1);
    const x = Math.sign(u) * (a < 0.75 ? a * 1.18 : 0.885 + 0.115 * Math.sin((a - 0.75) * Math.PI * 2)) * w / 2;
    const y = h - 0.5 - 0.7 * a * a - (drop - 0.7) * edge ** 2 + 0.16 * Math.sin(9 * u + 5 * v) + 0.12 * Math.sin(31 * v) * (1 - edge);
    p.setXYZ(i, x, y, (-v * d) / 2 + 0.5 * Math.sin(5 * u));
  }
  geometry.computeVertexNormals();
  solid(g, geometry, cloth(c));
  const fringe: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    for (let k = 0; k <= 22; k++) {
      fringe.push(new THREE.CylinderGeometry(0.12, 0.08, 1.8, 5).translate(s * w / 2 * 0.995, 0.4, (k / 22 - 0.5) * d * 0.97 + 0.5 * Math.sin(5 * s)));
    }
  }
  solid(g, mergeGeometries(fringe), cloth(shade(c, 1.08)));
  for (const part of fringe) part.dispose();
}
