import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Box3 } from 'three';
import type { HomeApi } from '../src/data/api';
import { Planner } from '../src/data/planner';
import { checkFit } from '../src/fit/check';
import { CATALOG, newItem, roleOf } from '../src/furniture/catalog';
import { buildModel } from '../src/furniture/models';
import { hangNear, hangUnderRay, wallBehind } from '../src/geometry/hang';
import { plan } from '../src/geometry/plan';
import { apartment, landmarks, SKETCH } from './apartment';
import { addPainting } from './helpers';

const space = apartment(SKETCH);
const p = plan(space);
const spot = landmarks(SKETCH);
for (const [type, w, h, z] of [['artForest', 64, 40.13, 41], ['artYellow', 42, 37.3, 48], ['artPurple', 54, 27.52, 44], ['artRed', 28, 28, 45], ['artBlue', 42, 42, 41]] as const) {
  addPainting(type, w, h, z);
}
const grip = { right: 0, up: 0 };
const look = (x: number, y: number, height: number, dx: number, dy: number) =>
  ({ origin: { x, y: height, z: y }, direction: { x: dx, y: 0, z: dy } });

test('a painting hangs flat on whichever wall is under the pointer', () => {
  const art = newItem('artRed', 0, 0);
  const at = (...ray: Parameters<typeof look>) => hangUnderRay(p, art, look(...ray), grip);
  assert.deepEqual(at(300, 50, 40, 0, -1), { x: 300, y: 0.65, rot: 0, z: 40 });
  assert.deepEqual(at(300, 50, 40, 0, 1), { x: 300, y: spot.livW - 0.65, rot: 180, z: 40 });
  assert.deepEqual(at(300, 30, 40, 1, 0), { x: spot.barnWall - 0.65, y: 30, rot: 90, z: 40 });
  const bump = (spot.bumpStart + spot.bumpEnd) / 2;
  assert.equal(at(bump, 80, 40, 0, -1)!.y, SKETCH.breastD + 0.65, 'on the wall bump, not behind it');
});

test('a painting stays clear of corners, floor and ceiling, and keeps its grip', () => {
  const art = newItem('artRed', 0, 0);
  const corner = hangUnderRay(p, art, look(spot.barnWall - 2, 50, 95, 0, -1), grip)!;
  assert.equal(corner.x, spot.barnWall - 14);
  assert.equal(corner.z, p.ceil - 28);
  // Grabbed 5 right of its middle: right is +x facing north and -x facing south.
  const held = { right: 5, up: 10 };
  assert.deepEqual(hangUnderRay(p, art, look(300, 50, 50, 0, -1), held), { x: 295, y: 0.65, rot: 0, z: 40 });
  assert.equal(hangUnderRay(p, art, look(300, 50, 50, 0, 1), held)!.x, 305);
});

test('a wall too narrow for a painting is passed over', () => {
  const wide = newItem('artForest', 0, 0);
  const closet = spot.bedStart + 12;
  assert.equal(hangUnderRay(p, wide, look(closet, 40, 40, 0, -1), grip), null);
  const place = hangNear(p, wide, closet, 5);
  assert.ok(place);
  assert.ok(!checkFit(p, [{ ...wide, ...place }]).some((i) => i.text.includes('wall')));
});

test('in the plan a painting follows the nearest wall at its own height', () => {
  const art = newItem('artRed', 0, 0);
  assert.deepEqual(hangNear(p, art, 300, 20), { x: 300, y: 0.65, rot: 0, z: 45 });
  assert.equal(hangNear(p, art, 300, 80)!.rot, 180);
});

test('resizing a painting keeps its proportions and stops at the ceiling', () => {
  const fake = { load: async () => { throw new Error(); }, save: async () => ({ ok: true }) } as unknown as HomeApi;
  const planner = new Planner({ space, items: [{ ...newItem('artForest', 300, 0.65), w: 60, h: 30, z: 40 }] }, fake);
  planner.select(0);
  planner.resize('w', 80);
  assert.deepEqual([planner.items[0].w, planner.items[0].h], [80, 40]);
  planner.resize('h', 20);
  assert.deepEqual([planner.items[0].w, planner.items[0].h], [40, 20]);
  planner.resize('w', 200);
  assert.equal(planner.items[0].h, SKETCH.ceil - 40);
});

test('paintings hung in a furnished layout belong to a wall and fit', () => {
  const { items } = JSON.parse(readFileSync(new URL('../data/layout-sketch.json', import.meta.url), 'utf8'));
  const spots = { artForest: [326.5, 20], artPurple: [478, 120], artBlue: [230, 80] } as const;
  const hung = Object.entries(spots).map(([type, [x, y]]) => {
    const art = newItem(type, 0, 0);
    return { ...art, ...hangNear(p, art, x, y)! };
  });
  assert.deepEqual(hung.map((i) => wallBehind(p, i)), ['north', 'bedSouth', 'livingSouth']);
  const before = checkFit(p, items).length;
  assert.equal(checkFit(p, [...items, ...hung]).length, before);
});

test('a floating shelf hangs like a painting but resizes freely', () => {
  const shelf = newItem('wallshelf', 0, 0);
  assert.deepEqual(hangUnderRay(p, shelf, look(300, 50, 60, 0, 1), grip), { x: 300, y: spot.livW - 4, rot: 180, z: 60 });
  const fake = { load: async () => { throw new Error(); }, save: async () => ({ ok: true }) } as unknown as HomeApi;
  const planner = new Planner({ space, items: [{ ...shelf, x: 300, y: 4 }] }, fake);
  planner.select(0);
  planner.resize('w', 48);
  planner.resize('d', 10);
  const { w, d, h, y } = planner.items[0];
  assert.deepEqual([w, d, h, y], [48, 10, shelf.h, 5]);
  for (const width of [12, 32, 60]) {
    const { min, max } = new Box3().setFromObject(buildModel({ ...shelf, w: width }), true);
    assert.ok(min.x >= -width / 2 - 0.01 && max.x <= width / 2 + 0.01, `${width} wide`);
    assert.ok(min.z >= -4.01 && max.z <= 4.01 && min.y > -0.01 && max.y <= shelf.h + 0.1);
  }
});

test('every painting is built to its size with its back at the wall', () => {
  for (const type of Object.keys(CATALOG).filter((t) => roleOf({ type: t }) === 'art')) {
    const item = newItem(type, 0, 0);
    const { min, max } = new Box3().setFromObject(buildModel(item), true);
    assert.ok(Math.abs(min.z + item.d / 2) < 0.01 && Math.abs(max.z - item.d / 2) < 0.01);
    assert.ok(Math.abs(max.y - item.h) < 0.01);
  }
});
