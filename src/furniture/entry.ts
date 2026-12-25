import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, cylinder, paint, shade } from '../scene/primitives';
import { dice } from './books';
import { cloth, wood } from './finishes';
import { pottedPlant } from './potted';
import { PAIRS, shoePair } from './shoes';

const BRASS = paint('#b8924f', { metalness: 0.65, roughness: 0.35 });

/** Two rows of open shoe cubbies under a cushioned seat. */
export function shoeBench(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const cushion = Math.min(2.4, h * 0.14);
  const top = h - cushion;
  const board = 0.8;
  const oak = wood(c);
  const inside = wood(shade(c, 0.8));
  for (const s of [-1, 1]) box(g, board, top, d, s * (w - board) / 2, 0, 0, oak, 0.08);
  box(g, w, board * 1.4, d, 0, top - board * 1.4, 0, oak, 0.1);
  box(g, w - 2 * board, 1.4, d - 0.3, 0, 0, 0, oak);
  box(g, w - 2 * board, top - 1, 0.4, 0, 0.5, -d / 2 + 0.3, inside);
  box(g, w - 0.4, cushion, d - 0.4, 0, top, 0, cloth('#d8cdbb'), 0.9);

  const columns = Math.max(1, Math.round(w / 10));
  const pitch = (w - board) / columns;
  const open = (top - 1.4 - board * 2.4) / 2;
  const styles = PAIRS.flat();
  const size = Math.min(1, pitch / 9, open / 6.8, d / 10.5);
  for (let i = 1; i < columns; i++) box(g, board * 0.8, top - 2, d - 0.6, -w / 2 + board / 2 + i * pitch, 1, 0, inside);
  box(g, w - 2 * board, board, d - 0.5, 0, 1.4 + open, 0, oak);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < columns; i++) {
      const pair = new THREE.Group();
      pair.position.set(-w / 2 + board / 2 + (i + 0.5) * pitch, 1.4 + row * (open + board), d / 2 - 5.4 * size);
      pair.scale.setScalar(size);
      g.add(pair);
      shoePair(pair, styles[(i * 5 + row * 3 + 1) % styles.length]);
    }
  }
}

function tube(g: THREE.Object3D, points: [number, number, number][], radius: number, look: THREE.Material) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(path, points.length * 8, radius, 8), look);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
}

/** Hanging fabric: `half` is half its width and `y` its height at v, from 0 at the hook to 1 at the hem. */
function drape(
  g: THREE.Object3D, look: THREE.Material, x: number, folds: number,
  half: (v: number) => number, y: (v: number, u: number) => number, depth: (v: number) => number,
) {
  // A closed sleeve of cloth, so that it has a front, a back and soft sides.
  const geometry = new THREE.PlaneGeometry(1, 1, 64, 28);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const v = 1 - uv.getY(i);
    const a = uv.getX(i) * Math.PI * 2;
    const fold = 1 + 0.14 * Math.sin(folds * a + v * 1.5) * Math.min(1, v * 3);
    position.setXYZ(i, x + half(v) * Math.cos(a), y(v, Math.cos(a)), depth(v) * Math.sin(a) * fold);
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, look);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
}

/** An oak rail of brass hooks holding a woven bag, keys, a scarf and a jacket. */
export function hookRail(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  // Drawn 38 wide, 31 tall and 6 deep, then fitted to the piece's size.
  const g = new THREE.Group();
  g.scale.set(w / 38, h / 31, d / 6);
  parent.add(g);
  box(g, 38, 3.6, 0.9, 0, 27.4, -2.55, wood(c), 0.12);
  const hooks = [-15.5, -9.3, -3.1, 3.1, 9.3, 15.5];
  for (const x of hooks) {
    box(g, 0.9, 2.4, 0.2, x, 28, -2, BRASS, 0.09);
    tube(g, [[x, 28.6, -1.9], [x, 28, -0.9], [x, 28.3, -0.1], [x, 29.3, 0.1]], 0.2, BRASS);
    tube(g, [[x, 29.8, -1.9], [x, 30, -1.1], [x, 30.6, -0.7]], 0.17, BRASS);
  }

  // Woven bag: rows of bumpy cord around a soft-cornered basket.
  const straw = paint('#a65f35', { roughness: 0.95 });
  const [bagX, bottom, tall] = [hooks[1] - 0.6, 7.5, 10];
  const cords: THREE.BufferGeometry[] = [];
  for (let row = 0; row < 13; row++) {
    const points: THREE.Vector3[] = [];
    for (let k = 0; k < 64; k++) {
      const a = (k / 64) * Math.PI * 2;
      const [cx, cz] = [Math.cos(a), Math.sin(a)];
      const bump = 0.13 * (k % 2 === row % 2 ? 1 : -1);
      const wide = 5.4 + 0.5 * (row / 12);
      points.push(new THREE.Vector3(
        bagX + Math.sign(cx) * Math.abs(cx) ** 0.5 * (wide + bump), bottom + 0.4 + (row * tall) / 12.6,
        Math.sign(cz) * Math.abs(cz) ** 0.7 * (1.9 + bump)));
    }
    cords.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 128, 0.46, 6, true));
  }
  const bag = new THREE.Mesh(mergeGeometries(cords), straw);
  for (const cord of cords) cord.dispose();
  bag.castShadow = bag.receiveShadow = true;
  g.add(bag);
  box(g, 10.4, 0.5, 3.2, bagX, bottom, 0, straw, 0.2);
  const strap = paint('#7d4426', { roughness: 0.5 });
  for (const z of [-1.5, 1.6]) {
    tube(g, [[bagX - 2.7, 15, z], [bagX - 2.3, 19, z], [hooks[1] - 0.5, 27, z * 0.2], [hooks[1], 28.5, z * 0.1 - 0.3],
      [hooks[1] + 0.5, 27, z * 0.2], [bagX + 2.6, 19, z], [bagX + 2.9, 15, z]], 0.3, strap);
  }

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.09, 8, 24), BRASS);
  ring.position.set(hooks[2], 27.4, -0.1);
  g.add(ring);
  box(g, 1.2, 2.5, 0.4, hooks[2], 24.2, -0.1, '#232425', 0.18);

  const wool = cloth('#e4d8c4');
  const { lerp, smoothstep } = THREE.MathUtils;
  // Several soft folds gathered at the hook, ending at different lengths with a fringe.
  const folds: [number, number, number, string][] = [
    [-2, 8, 0.2, '#e4d8c4'], [-0.7, 6.5, 0.8, '#ebe0cd'], [0.7, 4, 0.5, '#dfd2bc'], [2, 2.5, 0.1, '#e7dbc7'],
  ];
  for (const [offset, hem, z, color] of folds) {
    const fold = new THREE.Group();
    fold.position.set(hooks[3], 0, z);
    g.add(fold);
    // Lean each fold outward from the hook.
    fold.rotation.z = offset * 0.045;
    fold.position.x -= -Math.sin(offset * 0.045) * 29;
    drape(fold, color === '#e4d8c4' ? wool : cloth(color), 0, 4, (v) => lerp(0.55, 1.15, smoothstep(v, 0, 0.45)),
      (v) => lerp(29.2, hem, v), (v) => lerp(0.5, 0.85, v));
    for (let k = -3; k <= 3; k++) cylinder(fold, 0.09, 0.06, 1.3, k * 0.3, hem - 1.2, 0.2 * (k % 2), cloth(color), 6);
  }

  const canvas = cloth('#4b4a35');
  const jacket = 11.8;
  drape(g, canvas, jacket, 5, (v) => lerp(1.1, 4.6, smoothstep(v, 0, 0.28)), (v, u) => lerp(29.2 - 1.5 * Math.abs(u), 2.2, v), (v) => lerp(0.8, 2, smoothstep(v, 0, 0.4)));
  for (const s of [-1, 1]) {
    drape(g, cloth('#424130'), jacket + s * 4, 3, (v) => lerp(1.2, 1.5, v), (v) => lerp(23.5, 4.5, v), (v) => lerp(1.2, 1.5, v));
    box(g, 2.4, 0.9, 3, jacket + s * 4, 4.5, 0, cloth('#3a392b'), 0.4);
  }
  box(g, 0.25, 21, 0.15, jacket, 4, 2, '#2f2e23');
}

const boardOf = (h: number) => Math.min(1.8, h / 4);

/** A thick oak shelf with a trailing hoya, books, two round vases, a small print and a reed diffuser. */
export function plantShelf(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const board = boardOf(h);
  box(g, w, board, d, 0, 0, 0, wood(c), 0.1);
  const s = new THREE.Group();
  s.position.y = board;
  s.scale.set(w / 40, Math.min(1, (h - board) / 15), d / 8);
  g.add(s);
  pottedPlant(s, -12, 0, 61, {
    pot: '#b9b3a8', leaves: '#6b9a48', scale: 1.15, trails: [{ x: -3.6, length: 29 }, { x: -1.4, length: 20 }, { x: 2.6, length: 7 }],
  });
  ['#d8cbb8', '#ece4d6', '#e2d6c4'].forEach((cover, i) => {
    box(s, 9.4 - i * 0.6, 0.8, 6.2 - i * 0.3, 0.5 + i * 0.15, i * 0.83, 0.5, cover, 0.08);
  });
  const clay = paint('#d9c6b0', { roughness: 0.9 });
  for (const [x, z, r] of [[-1, -0.2, 1.9], [2.3, 0.6, 1.5]]) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), clay);
    ball.position.set(x, 2.5 + r, z);
    ball.castShadow = ball.receiveShadow = true;
    s.add(ball);
  }

  const print = new THREE.Group();
  print.position.set(10, 0.1, -1.6);
  print.rotation.x = -0.13;
  s.add(print);
  box(print, 9.6, 13, 0.7, 0, 0, 0, wood('#a9774a'), 0.1);
  box(print, 8.6, 12, 0.1, 0, 0.5, 0.36, '#efe6d8');
  const blob = (x: number, y: number, rx: number, ry: number, z: number, color: string, turn = 0) => {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 36), paint(color));
    mesh.scale.set(rx, ry, 1);
    mesh.rotation.z = turn;
    mesh.position.set(x, y, z);
    print.add(mesh);
  };
  blob(-1.2, 4.2, 2.2, 3, 0.43, '#cfa583', 0.3);
  blob(-1.1, 8.6, 1.9, 2.5, 0.44, '#b98a6a', -0.4);
  blob(1.6, 7.4, 1.5, 3.2, 0.45, '#34302d', 0.15);
  blob(1.5, 3, 1.8, 1.6, 0.46, '#e0c6ac');

  cylinder(s, 1.3, 1.3, 2.6, 17.2, 0, 0.8, paint('#4a2f20', { roughness: 0.25 }), 24);
  cylinder(s, 0.6, 0.6, 0.8, 17.2, 2.6, 0.8, '#2a201a', 20);
  for (const [x, z] of [[-0.16, 0.05], [0.12, 0.14], [0.02, -0.14], [0.24, -0.04]]) {
    const reed = cylinder(s, 0.07, 0.07, 6, 17.2 + x * 3, 3, 0.8 + z * 3, '#2b2320', 6);
    reed.rotation.set(z, 0, -x);
  }
}

/** The matching shelf with a stone jar, a string of leaves, a bowl and two lidded boxes. */
export function boxShelf(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const board = boardOf(h);
  box(g, w, board, d, 0, 0, 0, wood(c), 0.1);
  const s = new THREE.Group();
  s.position.y = board;
  s.scale.set(w / 40, Math.min(1, (h - board) / 9), d / 8);
  g.add(s);
  cylinder(s, 1.7, 2.3, 2.4, -10.5, 0, 0, paint('#8f8272', { roughness: 0.9 }), 28);
  cylinder(s, 1.1, 1.7, 0.7, -10.5, 2.4, 0, paint('#8f8272', { roughness: 0.9 }), 28);
  pottedPlant(s, -4, 0, 23, {
    pot: '#aaa396', leaves: '#7d9a55', scale: 0.72, trails: [{ x: 1.6, length: 9 }, { x: 0.2, length: 5 }],
  });
  cylinder(s, 3.2, 1.4, 1.8, 4.8, 0, 0.6, paint('#e2d6c4', { roughness: 0.85 }), 36);
  cylinder(s, 2.9, 2.9, 0.1, 4.8, 1.72, 0.6, '#c9bba6', 36);
  [[9, 6.2, 3], [8.2, 5.8, 2.7]].forEach(([wide, deep, tall], i) => {
    const look = wood(i ? '#7d5a41' : '#86634a');
    const y = i * 3;
    box(s, wide, tall - 0.9, deep, 13.6, y, 0, look, 0.08);
    box(s, wide + 0.15, 0.85, deep + 0.15, 13.6, y + tall - 0.87, 0, look, 0.08);
    box(s, 0.9, 0.6, 0.15, 13.6, y + tall - 1.2, deep / 2 + 0.08, BRASS);
  });
}

/** Olive branches in a tall stoneware vase. The color is the vase. */
export function oliveBranches(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  // Drawn 12 across and 42 tall, then fitted to the piece's size.
  const g = new THREE.Group();
  g.scale.set(w / 12, h / 42, d / 12);
  parent.add(g);
  const profile = [[0, 0], [2.9, 0], [3.5, 3], [4.2, 9], [4.3, 13], [3.7, 16.5], [2.3, 18.6], [2, 19.6], [2.5, 20.5], [2.1, 20.4], [1.6, 19.4]];
  const curve = new THREE.CatmullRomCurve3(profile.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const points = curve.getPoints(60).map((p) => new THREE.Vector2(Math.max(0, p.x), Math.max(0, p.y)));
  const vase = new THREE.Mesh(new THREE.LatheGeometry(points, 48), paint(c, { roughness: 0.95, side: THREE.DoubleSide }));
  vase.castShadow = vase.receiveShadow = true;
  g.add(vase);

  const next = dice(311);
  const stems: THREE.BufferGeometry[] = [];
  const leaves: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 22; i++) {
    const angle = i * 2.4;
    const out = 2 + next() * 4;
    const top = 31 + next() * 11.5 - (out - 2) * 0.9;
    const [x, z] = [Math.sin(angle), Math.cos(angle)];
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x * 0.4, 17, z * 0.4), new THREE.Vector3(x * 1.2, 22, z * 1.2),
      new THREE.Vector3(x * out * 0.7, (22 + top) / 2, z * out * 0.7), new THREE.Vector3(x * out, top, z * out),
    ]);
    stems.push(new THREE.TubeGeometry(path, 14, 0.1, 5));
    const count = 15;
    for (let k = 0; k < count; k++) {
      const t = 0.32 + (0.68 * (k + 1)) / count;
      const at = path.getPointAt(Math.min(1, t));
      const turn = angle + k * 2.1;
      const along = new THREE.Vector3(Math.sin(turn), 0.75, Math.cos(turn)).normalize();
      const across = new THREE.Vector3(0, 1, 0).cross(along).normalize();
      const face = new THREE.Vector3().crossVectors(across, along);
      const long = 2 + next();
      const blade = new THREE.CircleGeometry(1, 10).scale(0.36, long / 2, 1).translate(0, long / 2, 0);
      const color = new THREE.Color(shade('#76835c', 0.75 + next() * 0.55));
      const colors = new Float32Array(blade.attributes.position.count * 3);
      for (let n = 0; n < colors.length; n += 3) colors.set([color.r, color.g, color.b], n);
      blade.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      leaves.push(blade.applyMatrix4(new THREE.Matrix4().makeBasis(across, along, face).setPosition(at)));
    }
  }
  for (const [parts, look] of [
    [stems, paint('#6f5d44')],
    [leaves, paint('#ffffff', { vertexColors: true, roughness: 0.7, side: THREE.DoubleSide })],
  ] as const) {
    const geometry = mergeGeometries([...parts]);
    for (const part of parts) part.dispose();
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      p.setXYZ(i, THREE.MathUtils.clamp(p.getX(i) * 1.2, -6, 6), Math.min(42, p.getY(i)), THREE.MathUtils.clamp(p.getZ(i), -6, 6));
    }
    const mesh = new THREE.Mesh(geometry, look);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  }
}
