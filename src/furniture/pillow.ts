import * as THREE from 'three';
import { shade } from '../scene/primitives';
import { cloth } from './finishes';

/** A throw pillow standing on its edge and tipped back, plump in the middle with drawn-out corners. */
export function pillow(parent: THREE.Group, w: number, d: number, h: number, color: string) {
  // Drawn 14 wide, 6 deep and 13 tall, then fitted to the piece's size.
  const g = new THREE.Group();
  g.scale.set(w / 14, h / 13, d / 6);
  parent.add(g);
  const body = new THREE.Group();
  body.position.set(0, 6.5, -0.1);
  body.rotation.x = -0.13;
  g.add(body);

  const [W, H, thick] = [13.8, 12.9, 4.6];
  // Edges draw in between the corners as the filling pulls on them.
  const edge = (u: number, v: number) =>
    [u * W / 2 * (1 - 0.07 * (1 - v * v)), v * H / 2 * (1 - 0.07 * (1 - u * u))];
  const add = (geometry: THREE.BufferGeometry, look: THREE.Material) => {
    const m = new THREE.Mesh(geometry, look);
    m.castShadow = m.receiveShadow = true;
    body.add(m);
  };
  for (const s of [-1, 1]) {
    const geometry = new THREE.PlaneGeometry(2, 2, 40, 40);
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), v = p.getY(i);
      const full = Math.max(0, (1 - u * u) * (1 - v * v));
      const crease = 0.12 * Math.sin(7 * u + 3 * v) * Math.sin(4 * v - 2 * u) * full ** 0.5;
      const [x, y] = edge(u, v);
      p.setXYZ(i, x, y, s * ((thick / 2) * full ** 0.55 + crease));
    }
    // Reverse the back so its normals face out.
    if (s < 0) geometry.setIndex([...geometry.index!.array].reverse());
    geometry.computeVertexNormals();
    add(geometry, cloth(color));
  }
  const seam: THREE.Vector3[] = [];
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  corners.forEach(([a, b], k) => {
    const [c, e] = corners[(k + 1) % 4];
    for (let i = 0; i < 12; i++) {
      const t = i / 12;
      const [x, y] = edge(a + (c - a) * t, b + (e - b) * t);
      seam.push(new THREE.Vector3(x, y, 0));
    }
  });
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seam, true), 120, 0.13, 6, true), cloth(shade(color, 0.85)));
}
