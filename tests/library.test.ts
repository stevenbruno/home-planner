import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newItem } from '../src/furniture/catalog';
import { place } from '../src/fit/place';
import { checkFit } from '../src/fit/check';
import { mainRoom, plan } from '../src/geometry/plan';
import { apartment, SKETCH } from './apartment';

test('placement finds space around existing objects without moving them', () => {
  const p = plan(apartment(SKETCH));
  const item = newItem('ottoman', 0, 0);
  const a = place(p, [], item, mainRoom(p));
  const b = place(p, [a], item, mainRoom(p));
  assert.notDeepEqual(a, b);
  assert.deepEqual(checkFit(p, [a, b]), []);
  assert.equal(item.x, 0);
});
