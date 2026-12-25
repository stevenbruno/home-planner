import assert from 'node:assert/strict';
import test from 'node:test';
import { edgePull } from '../src/geometry/edge';

test('the pointer pulls only near an edge, and harder the closer it gets', () => {
  assert.equal(edgePull(600, 1200), 0);
  assert.equal(edgePull(90, 1200), 0);
  assert.equal(edgePull(0, 1200), -1);
  assert.equal(edgePull(1200, 1200), 1);
  assert.equal(edgePull(45, 1200), -0.5);
  assert.equal(edgePull(1155, 1200), 0.5);
  assert.ok(edgePull(1190, 1200) > edgePull(1150, 1200));
});

test('the strips shrink with a small window and never leave its bounds', () => {
  assert.equal(edgePull(40, 400), 0);
  assert.equal(edgePull(-20, 400), -1);
  assert.equal(edgePull(430, 400), 1);
  assert.equal(edgePull(0, 0), 0);
});
