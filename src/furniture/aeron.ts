import * as THREE from 'three';
import { box, cylinder, paint, shade } from '../scene/primitives';

type Point = [number, number, number];
const frame = paint('#323334', { roughness: 0.42 });
const rubber = paint('#18191a');

// Filter the threads into a translucent fabric when seen from across the room.
const weave = new THREE.DataTexture(new Uint8Array([
  255,255,255,255, 255,255,255,60, 255,255,255,245, 255,255,255,40,
  255,255,255,240, 255,255,255,95, 255,255,255,255, 255,255,255,95,
]), 4, 2);
weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
weave.generateMipmaps = true;
weave.minFilter = THREE.LinearMipmapLinearFilter;
weave.magFilter = THREE.LinearFilter;
weave.needsUpdate = true;

export function aeron(parent: THREE.Group, w: number, d: number, h: number, color: string) {
  const g = new THREE.Group();
  g.scale.set(w / 20, h / 33, d / 20);
  parent.add(g);
  const fabric = paint(shade(color, 0.47), {
    map: weave, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });

  function tube(points: Point[], radius: number, closed = false) {
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), closed);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(path, closed ? 80 : 16, radius, 10, closed), frame);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  }

  // Stretch concentric rings of mesh out to the same curved rim as the frame.
  function sling(half: [number, number][], center: number, surface: (x: number, y: number) => Point) {
    const outline = half.concat(half.slice(1, -1).reverse().map(([x, y]) => [-x, y] as [number, number]));
    const curve = new THREE.CatmullRomCurve3(outline.map(([x, y]) => new THREE.Vector3(x, y, 0)), true);
    const edge = curve.getPoints(64).slice(0, -1);
    tube(edge.map(p => surface(p.x, p.y)), 0.43, true);
    const positions = [...surface(0, center)], uv = [0, center], indices: number[] = [];
    for (let ring = 1; ring <= 12; ring++) {
      const start = positions.length / 3;
      edge.forEach((p, i) => {
        const x = p.x * ring / 12, y = center + (p.y - center) * ring / 12;
        positions.push(...surface(x, y));
        uv.push(x * 2, y);
        const a = start + i, b = start + (i + 1) % edge.length;
        if (ring === 1) indices.push(0, a, b);
        else indices.push(a - edge.length, a, b, a - edge.length, b, b - edge.length);
      });
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, fabric);
    mesh.receiveShadow = true;
    g.add(mesh);
  }

  sling([[0, 15], [4.9, 15.4], [5.6, 22], [7.6, 30.4], [6.4, 32], [0, 32.55]], 24,
    (x, y) => [x, y, -7.2 - 0.15 * (y - 18) + 0.032 * x * x + Math.sin((y - 16) / 5)]);
  sling([[0, -6], [5.4, -5.6], [7.3, -2], [7.7, 6.6], [6.6, 8.4], [0, 9.5]], 1,
    (x, z) => [x, 15 + 0.028 * x * x + 0.6 * Math.sin(z / 3), z]);

  cylinder(g, 1.1, 1.2, 4.4, 0, 1.5, 0, frame);
  cylinder(g, 0.72, 0.72, 6, 0, 5.7, 0, rubber);
  box(g, 5, 3, 8, 0, 11, 0, frame, 1.4);
  for (let i = 0; i < 5; i++) {
    const leg = new THREE.Group();
    leg.rotation.y = i * 2 * Math.PI / 5;
    g.add(leg);
    box(leg, 1.5, 1.4, 8.9, 0, 3, 4.3, frame, 0.6).rotation.x = 0.23;
    cylinder(leg, 0.55, 0.55, 2, 0, 1, 8.5, frame);
    for (const s of [-1, 1]) cylinder(leg, 1, 1, 0.62, s * 0.42, 0.69, 8.7, rubber).rotation.z = Math.PI / 2;
  }
  tube([[0, 13, -2], [0, 13.6, -6], [0, 16, -7.6], [0, 20, -7.1]], 0.56);
  for (const s of [-1, 1]) {
    tube([[0, 12, 1], [5 * s, 13, 0], [6 * s, 15, -5], [5 * s, 21, -6]], 0.64);
    tube([[4 * s, 13, 0], [6 * s, 14.6, 1], [7.5 * s, 16.8, 2]], 0.48);
    tube([[5 * s, 19, -5], [8 * s, 19.5, -4], [8.6 * s, 22.3, -1]], 0.57);
    box(g, 2.7, 1.25, 7.8, 8.6 * s, 21.8, 0, rubber, 0.62);
    tube([[0, 20, -7.1], [4.4 * s, 24, -6.6], [6 * s, 25, -6]], 0.42);
  }
}
