import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkFit } from '../src/fit/check';
import { newItem } from '../src/furniture/catalog';
import { plan } from '../src/geometry/plan';
import { isOnTop, topUnderRay } from '../src/geometry/rest';
import { apartment, SKETCH } from './apartment';

const p = plan(apartment(SKETCH));
const shelf = { ...newItem('halflibrary', 290, 40), rot: 90 };
const books = newItem('bookpile', 0, 0);
const ray = (x: number, up: number, y: number, dx: number, dup: number, dy: number) =>
  ({ origin: { x, y: up, z: y }, direction: { x: dx, y: dup, z: dy } });

test('a pile of books lands on the bookcase it is pointed at, from above or from the side', () => {
  const above = topUnderRay(p, [shelf], books, ray(290, 90, 50, 0, -1, 0))!;
  assert.deepEqual([above.x, above.y, above.z], [290, 50, 48]);
  const side = topUnderRay(p, [shelf], books, ray(200, 30, 50, 1, 0, 0))!;
  assert.deepEqual([side.x, side.y, side.z], [287.3, 50, 48], 'just inside the near edge');
  for (const { x, y, z } of [above, side]) {
    const placed = { ...books, x, y, z };
    assert.ok(isOnTop(p, [shelf], placed));
    assert.deepEqual(checkFit(p, [placed, shelf]), []);
  }
});

test('pointing past furniture, or at a piece with no flat top, finds nothing to stand on', () => {
  assert.equal(topUnderRay(p, [shelf], books, ray(330, 90, 50, 0, -1, 0)), null);
  assert.equal(topUnderRay(p, [newItem('sofa', 290, 40)], books, ray(290, 90, 40, 0, -1, 0)), null);
  assert.equal(isOnTop(p, [shelf], { ...books, x: 290, y: 50 }), false);
});
