import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { formatLayout, parseLayout } from '../src/data/format';
import { plan } from '../src/geometry/plan';
import { buildShell } from '../src/scene/shell';
import { apartment, landmarks, SKETCH } from './apartment';
import { handoff } from './helpers';

const sketch = handoff('layout-sketch');
const walls = { living: '#e3cdb4', bed: '#46564a' };

test('a layout file keeps its wall colors, and refuses unknown rooms and colors', () => {
  const text = formatLayout({ ...sketch, walls });
  assert.deepEqual(parseLayout(JSON.parse(text)).walls, walls);
  assert.equal(formatLayout(parseLayout(JSON.parse(text))), text);
  assert.equal(parseLayout(sketch).walls, undefined);
  assert.throws(() => parseLayout({ ...sketch, walls: { 'the attic': '#ffffff' } }), /attic/);
  assert.throws(() => parseLayout({ ...sketch, walls: { bed: 'green' } }), /color/);
});

test('each side of the wall between two rooms takes the color of its own room', () => {
  // The floor's plank texture is drawn on a canvas, which Node does not have.
  const pen = new Proxy({}, { get: () => () => pen, set: () => true });
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen }) } });
  const p = plan(apartment(SKETCH), walls);
  const g = new THREE.Group();
  buildShell(g, p, 'inside');
  const colorAt = (x: number, y: number, dx: number, dy: number) => {
    g.updateMatrixWorld(true);
    const [hit] = new THREE.Raycaster(new THREE.Vector3(x, 93, y), new THREE.Vector3(dx, 0, dy)).intersectObject(g);
    const mesh = hit.object as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial | THREE.MeshStandardMaterial[]>;
    const m = Array.isArray(mesh.material) ? mesh.material[hit.face!.materialIndex] : mesh.material;
    return `#${m.color.getHexString()}`;
  };
  const spot = landmarks(SKETCH);
  const beside = spot.livW - 2;
  assert.equal(colorAt(spot.barnWall - 30, beside, 1, 0), walls.living);
  assert.equal(colorAt(spot.bedStart + 60, beside, -1, 0), walls.bed);
  assert.equal(colorAt(spot.barnWall - 60, 30, 0, -1), walls.living);
  assert.equal(colorAt(spot.bedEnd - 20, 30, 0, -1), walls.bed);
});
