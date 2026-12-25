import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { easedBox } from '../src/scene/primitives';

test('an eased box keeps its size, is closed and faces out', () => {
  const g = easedBox(10, 4, 2, 0.1);
  g.computeBoundingBox();
  const size = g.boundingBox!.getSize(new THREE.Vector3());
  [10, 4, 2].forEach((v, k) => assert.ok(Math.abs(size.getComponent(k) - v) < 1e-5));
  const p = g.attributes.position, index = g.index!;
  assert.equal(index.count, 44 * 3);
  assert.equal(g.groups.reduce((n, { count }) => n + count, 0), index.count);

  const name = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(4)).join();
  const edges = new Map<string, number>();
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
  let volume = 0;
  for (let i = 0; i < index.count; i += 3) {
    const at = [0, 1, 2].map((k) => index.getX(i + k));
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, at[k]));
    const part = a.dot(b.clone().cross(c)) / 6;
    assert.ok(part > 0, 'faces out');
    volume += part;
    at.forEach((v, k) => {
      const edge = `${name(v)} ${name(at[(k + 1) % 3])}`;
      edges.set(edge, (edges.get(edge) ?? 0) + 1);
    });
  }
  // Every edge is met once from the other side, so there are no holes.
  for (const [edge, count] of edges) {
    assert.equal(count, 1);
    assert.equal(edges.get(edge.split(' ').reverse().join(' ')), 1);
  }
  assert.ok(volume > 79 && volume < 80);
});

test('textures lie on an eased box as they do on a plain one', () => {
  const plain = new THREE.BoxGeometry(10, 4, 2), g = easedBox(10, 4, 2, 0.1);
  g.groups.forEach((side, k) => {
    const i = g.index!.getX(side.start), start = plain.index!.getX(plain.groups[k].start);
    // The plain side's corner nearest to this one has nearly the same texture coordinates.
    const spot = new THREE.Vector3().fromBufferAttribute(g.attributes.position, i);
    const near = [0, 1, 2, 3].map((n) => start - (start % 4) + n)
      .sort((m, n) => spot.distanceTo(new THREE.Vector3().fromBufferAttribute(plain.attributes.position, m))
        - spot.distanceTo(new THREE.Vector3().fromBufferAttribute(plain.attributes.position, n)))[0];
    assert.equal(side.materialIndex, plain.groups[k].materialIndex);
    assert.ok(Math.abs(g.attributes.uv.getX(i) - plain.attributes.uv.getX(near)) < 0.06);
    assert.ok(Math.abs(g.attributes.uv.getY(i) - plain.attributes.uv.getY(near)) < 0.06);
  });
});
