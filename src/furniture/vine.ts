import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, shade } from '../scene/primitives';

/** A heart-shaped leaf along +y from its stalk, folded at the vein and curling back at the tip. Faces +z. */
export function leaf(size: number, color: THREE.Color) {
  const geometry = new THREE.PlaneGeometry(2, 1, 6, 8);
  const p = geometry.attributes.position;
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getY(i) + 0.5;
    const half = 0.47 * Math.sin(Math.PI * v ** 0.58) ** 0.8;
    // The lobes reach back past the stalk.
    const lobe = 0.16 * Math.abs(u) * Math.max(0, 1 - v * 3);
    p.setXYZ(i, u * half * size, (v - lobe) * size, (0.13 * Math.abs(u) * half * 2 - 0.2 * v * v) * size);
    const vein = 1 + 0.22 * Math.max(0, 1 - Math.abs(u) * 4) - 0.08 * v;
    colors.set([color.r * vein, color.g * vein, color.b * vein], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** A pothos vine looped over a rail near its top, trailing to its full height. Hangs with its back to a wall. */
export function vine(g: THREE.Group, w: number, d: number, h: number, c: string) {
  let n = 0;
  const next = () => {
    const v = Math.sin(++n * 91.7 + 47.3) * 43758.5453;
    return v - Math.floor(v);
  };
  const hook = -w * 0.07; // the rail passes here, a little off center
  const crown = h - 1.6;
  const stems: THREE.BufferGeometry[] = [];
  const leaves: THREE.BufferGeometry[] = [];

  const strand = (side: number, length: number, phase: number, sway: number, radius: number, depth: number) => {
    const points = [new THREE.Vector3(hook, crown, depth), new THREE.Vector3(hook + side * 0.95, crown - 0.7, depth)];
    const steps = Math.max(3, Math.round(length / 5));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const y = crown - 0.7 - t * (length - 0.7);
      const ease = Math.min(1, t * 4);
      points.push(new THREE.Vector3(
        hook + side * 0.95 + ease * sway * Math.sin(y * 0.21 + phase),
        y,
        depth + ease * 0.5 * Math.sin(y * 0.33 + phase * 2),
      ));
    }
    const path = new THREE.CatmullRomCurve3(points);
    stems.push(new THREE.TubeGeometry(path, steps * 6, radius, 6));

    const count = Math.max(3, Math.round(length / 1.75));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.4) / count;
      const at = path.getPointAt(t);
      // Alternate sides and stay off the wall behind.
      const angle = (i % 2 ? 1 : -1) * (0.35 + next() * 1.15);
      const out = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
      const size = (2.5 + next() * 1.1) * (1 - 0.45 * t ** 4) * Math.min(1, w / 7);
      const reach = 0.35 + next() * 0.45;
      const base = at.clone().addScaledVector(out, reach);
      stems.push(new THREE.TubeGeometry(new THREE.LineCurve3(at, base), 1, radius * 0.6, 5));
      const along = out.clone().multiplyScalar(0.55 + next() * 0.4).setY(-0.85).normalize();
      const across = new THREE.Vector3().crossVectors(along, out).normalize();
      const face = new THREE.Vector3().crossVectors(across, along);
      const tone = new THREE.Color(shade(c, 0.78 + next() * 0.5));
      const m = new THREE.Matrix4().makeBasis(across, along, face).setPosition(base);
      leaves.push(leaf(size, tone).applyMatrix4(m));
    }
  };
  strand(1, h - 5, 0.4, 0.8, 0.17, 0);
  strand(1, h * 0.62, 2.6, 0.9, 0.13, 0.5);
  strand(-1, h * 0.2, 1.2, 0.3, 0.13, 0.2);

  const add = (parts: THREE.BufferGeometry[], look: THREE.Material) => {
    const geometry = mergeGeometries(parts);
    for (const part of parts) part.dispose();
    // Leaves flatten against the wall and corner rather than passing through.
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      p.setXYZ(i, THREE.MathUtils.clamp(p.getX(i), -w / 2, w / 2), THREE.MathUtils.clamp(p.getY(i), 0, h),
        THREE.MathUtils.clamp(p.getZ(i), -d / 2 + 0.1, d / 2));
    }
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, look);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  };
  add(stems, paint('#6d7a45'));
  add(leaves, paint('#ffffff', { vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }));
}
