import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatLayout, parseLayout } from '../src/data/format';
import { checkFit } from '../src/fit/check';
import { newItem } from '../src/furniture/catalog';
import { blocksView } from '../src/geometry/cutaway';
import { hangNear, hangUnderRay } from '../src/geometry/hang';
import { plan, solidWalls } from '../src/geometry/plan';
import { snapToWalls } from '../src/geometry/snap';
import { apartment, SKETCH } from './apartment';
import { handoff } from './helpers';

const sketch = handoff('layout-sketch');
const sizes = { ...SKETCH, ent: 150, livW: 94, bedW: 138, breastD: 16 };
const p = plan(apartment(sizes, 'bookcase'));
const shelves = p.walls.find((w) => w.id === 'bookcase')!;

test('the bookcase replaces the barn door wall and the closet, and keeps both doorways', () => {
  assert.ok(!p.walls.some((w) => w.id === 'closet' || w.id === 'closetSide'));
  assert.deepEqual(p.doors.map((d) => d.id), ['front', 'bedroom2', 'bathroom']);
  assert.ok(!p.fixtures.some((f) => /closet|barn/.test(f.name)));
  const crosses = (x: number, y: number) => solidWalls(p).some(([a, b, c, d]) => x > a && x < c && y > b && y < d);
  assert.equal(crosses(393, 30), true, 'shelves');
  assert.equal(crosses(393, 77), false, 'doorway');
  assert.equal(crosses(389, 120), false, 'second bedroom door');
  assert.equal(crosses(389, 100), true, 'wall beside the second door');
  assert.equal(blocksView(p, shelves, { x: 900, y: 60, height: 400 }, false), false);
});

test('furniture fits where the closet was and stops at the shelves', () => {
  const box = newItem('desk', 422, 30);
  assert.deepEqual(checkFit(p, [box]), []);
  assert.equal(checkFit(plan(apartment(sizes)), [box]).length > 0, true);
  assert.equal(checkFit(p, [{ ...box, x: 410 }]).length, 1);
  assert.deepEqual(snapToWalls(p, { ...box, x: 421 }), [399 + box.w / 2, 30]);
});

test('pictures do not hang on the shelves or on walls behind them', () => {
  const art = newItem('picture', 0, 0);
  const ray = { origin: { x: 300, y: 50, z: 30 }, direction: { x: 1, y: 0, z: 0 } };
  assert.equal(hangUnderRay(p, art, ray, { right: 0, up: 0 }), null);
  assert.notEqual(hangNear(p, art, 386, 30)?.rot, 90);
});

test('a layout file keeps the version of the building it uses, and refuses a path', () => {
  const text = formatLayout({ ...sketch, space: 'bookcase' });
  assert.equal(parseLayout(JSON.parse(text)).space, 'bookcase');
  assert.equal(formatLayout(parseLayout(JSON.parse(text))), text);
  assert.throws(() => parseLayout({ ...sketch, space: '../curtain' }), /space/);
});
