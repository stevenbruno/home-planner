import * as THREE from 'three';
import { cylinder, paint, shade } from '../scene/primitives';
import { wood } from './finishes';

const sides = [-1, 1];
const brass = paint('#a88443', { metalness: 0.6, roughness: 0.35 });
const leather = (color: string, vertexColors = false) =>
  paint(color, { roughness: 0.52, vertexColors, side: THREE.DoubleSide });

function mesh(g: THREE.Object3D, geometry: THREE.BufferGeometry, look: THREE.Material) {
  const m = new THREE.Mesh(geometry, look);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}

/** A side-view outline given as [z, y], extruded `width` across and centered on x. */
function profile(g: THREE.Object3D, points: [number, number][], width: number, x: number, look: THREE.Material, bevel = 0) {
  const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
  const m = mesh(g, new THREE.ExtrudeGeometry(shape, {
    depth: width - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 2,
  }), look);
  m.rotation.y = -Math.PI / 2;
  m.position.x = x + width / 2 - bevel;
  return m;
}

/** Thickens a line into the outline of a leather strip. */
function strip(line: [number, number][], thick: number): [number, number][] {
  const edge = (s: number) => line.map(([a, b], i): [number, number] => {
    const [p, q] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const [u, v] = [q[0] - p[0], q[1] - p[1]];
    const k = (s * thick) / 2 / Math.hypot(u, v);
    return [a - v * k, b + u * k];
  });
  return [...edge(1), ...edge(-1).reverse()];
}

/** A soft pad lying in the xy plane, pinched to a piped seam and pulled in at four buttons. */
function pad(parent: THREE.Object3D, w: number, h: number, thick: number, color: string) {
  const g = new THREE.Group();
  parent.add(g);
  const tufts = sides.flatMap(a => sides.map(b => [a * w * 0.2, b * h * 0.2]));
  const depth = (x: number, y: number) => {
    const u = (2 * x) / w, v = (2 * y) / h;
    let z = (thick / 2) * (Math.max(0, 1 - u ** 4) * Math.max(0, 1 - v ** 4)) ** 0.5;
    for (const [a, b] of tufts) {
      const r = Math.hypot(x - a, y - b);
      const crease = 1 + 0.35 * Math.cos(5 * Math.atan2(y - b, x - a) + a + b);
      z -= thick * (0.17 * Math.exp(-r * r / 1.4) + 0.075 * crease * Math.exp(-r * r / 14));
    }
    return Math.max(0, z);
  };
  // The seam bows in between the corners.
  const bow = (x: number, y: number): [number, number] =>
    [x * (1 - 0.035 * (1 - (2 * y / h) ** 2)), y * (1 - 0.035 * (1 - (2 * x / w) ** 2))];
  for (const s of sides) {
    const geometry = new THREE.PlaneGeometry(w, h, 56, 56);
    const p = geometry.attributes.position;
    const tones = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = depth(x, y);
      p.setXYZ(i, ...bow(x, y), s * z);
      let tone = 0.8 + 0.2 * Math.min(1, z / (thick * 0.4));
      for (const [a, b] of tufts) tone -= 0.2 * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / 1.6);
      tones.fill(tone, i * 3, i * 3 + 3);
    }
    // Reverse the underside so its normals face out.
    if (s < 0) geometry.setIndex([...geometry.index!.array].reverse());
    geometry.setAttribute('color', new THREE.BufferAttribute(tones, 3));
    geometry.computeVertexNormals();
    mesh(g, geometry, leather(color, true));
  }
  const seam: THREE.Vector3[] = [];
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  corners.forEach(([a, b], k) => {
    const [c, d] = corners[(k + 1) % 4];
    for (let i = 0; i < 12; i++) {
      const t = i / 12;
      seam.push(new THREE.Vector3(...bow((a + (c - a) * t) * w / 2, (b + (d - b) * t) * h / 2), 0));
    }
  });
  mesh(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seam, true), 144, 0.17, 8, true), leather(shade(color, 0.86)));
  for (const [x, y] of tufts) {
    const button = mesh(g, new THREE.SphereGeometry(0.42, 16, 10), leather(shade(color, 0.85)));
    button.position.set(x, y, depth(x, y) + 0.05);
    button.scale.z = 0.5;
  }
  return g;
}

/** Leather safari chair: slings and buttoned pads in a dowelled frame, with strap arms. */
export function safari(parent: THREE.Group, w: number, d: number, h: number, color: string) {
  // Drawn 29 wide, 31 deep and 31 tall, then fitted to the piece's size.
  const g = new THREE.Group();
  g.scale.set(w / 29, h / 31, d / 31);
  parent.add(g);
  const frame = wood('#76533b');
  const hide = leather(shade(color, 0.92));
  const X = 13.2, FRONT = 13.6, BACK = -10.5;

  const dowel = (from: [number, number, number], to: [number, number, number], radius: number, look: THREE.Material) => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const m = cylinder(g, radius, radius, a.distanceTo(b), 0, 0, 0, look, 18);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
  };

  for (const s of sides) {
    for (const [z, top] of [[FRONT, 22], [BACK, 23]]) {
      // Posts swell at the rails, narrow above the seat and taper to the floor.
      const half: [number, number][] = [[1, 0], [1.4, 9], [1.4, 14.5], [1.05, 17], [1.25, top - 0.4], [0.95, top]];
      profile(g, [...half.map(([a, y]): [number, number] => [z + a, y]),
        ...half.map(([a, y]): [number, number] => [z - a, y]).reverse()], 2.3, s * X, frame, 0.2);
    }
    dowel([s * X, 5.6, BACK], [s * X, 5.6, FRONT], 0.65, frame);
    // The seat sling wraps the side rails.
    dowel([s * (X - 0.6), 12.4, BACK + 1.3], [s * (X - 0.6), 13.4, FRONT - 1.3], 1.15, hide);

    const arm: [number, number][] = [[BACK - 1.42, 19.6], [BACK - 1.42, 22.5], [BACK - 0.9, 23.15]];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      arm.push([BACK + (FRONT - BACK) * t, 23.2 - t - 1.5 * Math.sin(Math.PI * t)]);
    }
    arm.push([FRONT + 0.9, 22.15], [FRONT + 1.42, 21.5], [FRONT + 1.42, 18.2]);
    profile(g, strip(arm, 0.26), 1.9, s * X, leather(shade(color, 1.12)));
    for (const y of [18.9, 20.7]) cylinder(g, 0.32, 0.36, 0.2, s * X, y - 0.1, FRONT + 1.62, brass, 16).rotation.x = Math.PI / 2;
    cylinder(g, 0.32, 0.36, 0.2, s * X, 20.6, BACK - 1.62, brass, 16).rotation.x = -Math.PI / 2;
  }
  dowel([-X, 10.2, FRONT], [X, 10.2, FRONT], 0.7, frame);
  dowel([-X, 7.4, BACK], [X, 7.4, BACK], 0.65, frame);

  // Seat sling, sagging between the rails.
  const sag: [number, number][] = [];
  for (let i = 0; i <= 20; i++) {
    const u = i / 10 - 1;
    sag.push([u * (X - 0.6), 1.1 - 1.5 * (1 - u * u)]);
  }
  const sling = mesh(g, new THREE.ExtrudeGeometry(
    new THREE.Shape(strip(sag, 0.25).map(([x, y]) => new THREE.Vector2(x, y))), { depth: 21, bevelEnabled: false }), hide);
  sling.position.set(0, 12.45, BACK + 1.7);
  sling.rotation.x = -0.045;

  const seat = pad(g, 23.4, 22.5, 5, color);
  seat.position.set(0, 15.9, 2.6);
  seat.rotation.x = -Math.PI / 2 - 0.09;

  // The back sling leans between the rear posts, with its pad resting against it.
  const lean = 0.3;
  const back = new THREE.Group();
  back.position.set(0, 12.2, -8.6);
  back.rotation.x = -lean;
  g.add(back);
  profile(back, strip([[0, 0], [-0.5, 5], [-0.7, 10], [-0.4, 15], [0, 19.4]], 0.3), 21.6, 0, hide);
  pad(back, 22, 17.6, 4.4, color).position.set(0, 10.1, 1.9);
}
