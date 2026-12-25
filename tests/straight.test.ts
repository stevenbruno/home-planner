import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alongAxis, mainAxis, straightOnWall } from '../src/geometry/straight';

test('a straight drag follows the axis it has mostly gone along', () => {
  assert.equal(mainAxis([10, 10], [2, 15]), 0);
  assert.equal(mainAxis([10, 10], [14, 3]), 1);
  assert.deepEqual(alongAxis(0, [10, 10.5], [2, 15]), [2, 10.5]);
  assert.deepEqual(alongAxis(1, [10, 10.5], [14, 3]), [10, 3]);
});

test('a painting slides level or plumb on its own wall', () => {
  const north = { x: 300, y: 0.65, rot: 0, z: 45 };
  assert.deepEqual(straightOnWall(north, { ...north, x: 320, z: 50 }), { ...north, x: 320 });
  assert.deepEqual(straightOnWall(north, { ...north, x: 304, z: 30 }), { ...north, z: 30 });
  assert.equal(straightOnWall(north, { x: 300, y: 93, rot: 180, z: 45 }), null);
  const west = { x: 5, y: 60, rot: 270, z: 45 };
  assert.deepEqual(straightOnWall(west, { ...west, y: 40, z: 50 }), { ...west, y: 40 });
});
