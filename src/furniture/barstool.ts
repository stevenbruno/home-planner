import * as THREE from 'three';
import { box, paint } from '../scene/primitives';
import { wood } from './finishes';

type Spot = [number, number, number];
const OAK = '#c89a62';

function mesh(g: THREE.Object3D, geometry: THREE.BufferGeometry, look: THREE.Material) {
  const m = new THREE.Mesh(geometry, look);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}

/** A round bar from one point to another, tapering between two radii. */
function bar(g: THREE.Object3D, from: Spot, to: Spot, start: number, end: number, look: THREE.Material) {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const m = mesh(g, new THREE.CylinderGeometry(end, start, a.distanceTo(b), 18), look);
  const { uv } = m.geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i)); // grain runs along the bar
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
}

/** A counter stool with a leather seat and a padded back that wraps around it. The color is the leather. */
export function counterStool(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  // Drawn 20 wide, 20 deep and 33 tall, then fitted to the piece's size.
  const g = new THREE.Group();
  g.scale.set(w / 20, h / 33, d / 20);
  parent.add(g);
  const oak = wood(OAK);
  const leather = paint(c, { roughness: 0.5 });

  // Where each leg is at a given height, so that the rails meet them.
  const front = (s: number, y: number): Spot => [s * (9.1 - y * 0.055), y, 9.1 - y * 0.075];
  const rear = (s: number, y: number): Spot => [s * (9.1 - y * 0.075), y, -9 + y * 0.15];
  for (const s of [-1, 1]) {
    bar(g, front(s, 0.09), front(s, 21.5), 0.6, 0.95, oak);
    bar(g, rear(s, 0.09), rear(s, 21.5), 0.6, 0.95, oak);
    bar(g, rear(s, 21.5), [s * 6.9, 30, -5.4], 0.95, 0.55, oak);
    bar(g, front(s, 9), rear(s, 9), 0.5, 0.5, oak);
    box(g, 1.1, 1.8, 13, s * 7.6, 19.7, 0.4, oak, 0.2);
  }
  bar(g, front(-1, 7), front(1, 7), 0.55, 0.55, oak);
  bar(g, rear(-1, 9), rear(1, 9), 0.5, 0.5, oak);
  for (const z of [7.1, -5.6]) box(g, 14.6, 1.8, 1.1, 0, 19.7, z, oak, 0.2);

  box(g, 18, 3, 17.2, 0, 21.2, 0.9, leather, 1.3);

  // The back: a rounded pad swept around the seat, shorter toward its ends.
  const reach = 1.36;
  const band = new THREE.PlaneGeometry(1, 1, 72, 28);
  const { position, uv } = band.attributes;
  for (let i = 0; i < position.count; i++) {
    const t = uv.getX(i) * 2 - 1;
    const around = uv.getY(i) * Math.PI * 2;
    // Closes smoothly over the last inch at either end.
    const close = Math.sqrt(1 - Math.max(0, (Math.abs(t) - 0.9) / 0.1) ** 2);
    const [cos, sin] = [Math.cos(around), Math.sin(around)];
    const out = 8.9 + 1.05 * close * Math.sign(cos) * Math.abs(cos) ** 0.7;
    const tall = (2.7 - 0.7 * t * t) * close * Math.sign(sin) * Math.abs(sin) ** 0.6;
    const a = t * reach;
    position.setXYZ(i, out * Math.sin(a), 30.3 - 0.4 * t * t + tall, -out * Math.cos(a));
  }
  band.computeVertexNormals();
  mesh(g, band, paint(c, { roughness: 0.5, side: THREE.DoubleSide }));
}
