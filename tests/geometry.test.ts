import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newItem } from '../src/furniture/catalog';
import { blocksView } from '../src/geometry/cutaway';
import { floorAt, plan, roomAt, solidWalls } from '../src/geometry/plan';
import { bounds, overlaps, rectCorners, sector } from '../src/geometry/shapes';
import { keepInside, snapToWalls } from '../src/geometry/snap';
import { apartment, landmarks, MEASURED } from './apartment';

const sizes = MEASURED;
const p = plan(apartment(sizes));
const fixture = (name: string) => p.fixtures.find((f) => f.name === name)!.rect;
const room = (id: string) => p.rooms.find((r) => r.id === id)!.areas[0];
const door = (id: string) => p.doors.find((d) => d.id === id)!;

test('walkthrough landmarks from the kitchen through the bedroom', () => {
  assert.deepEqual(fixture('sink counter'), [0, 0, 48, 25]);
  assert.deepEqual(fixture('stove counter'), [48, 10, 84, 35]);
  assert.deepEqual(fixture('stove'), [84, 10, 114, 37]);
  assert.deepEqual(fixture('fridge'), [121, 0, 151, 30]);
  assert.deepEqual(fixture('bar cabinets'), [163, 0, 187, 46]);
  assert.deepEqual(fixture('bar counter'), [162, 0, 195, 47]);
  assert.deepEqual(fixture('parked barn door'), [383, 22, 387, 62]);
  assert.deepEqual(fixture('closet'), [391, 0, 421, 60]);
  assert.deepEqual(fixture('wall bump'), [445, 0, 513, 16]);
  assert.deepEqual(fixture('radiator'), [556, 16, 566, 45]);
  assert.deepEqual(room('living'), [163, 0, 387, 95]);
  assert.deepEqual(room('entry'), [86, 66, 163, 148]);
  assert.deepEqual(door('front').hinge, [163, 143]);
  assert.deepEqual(door('bedroom2').hinge, [391, 136]);
  assert.deepEqual([p.width, p.depth, p.lowest], [566, 148, -1.5]);
  assert.deepEqual(p.doors.map((d) => [d.id, d.closed, d.open, d.radius]), [
    ['front', -90, -180, 34], ['bedroom2', -90, 0, 31], ['closet-a', 90, 0, 26], ['closet-b', -90, 0, 26], ['bathroom', 0, 90, 28],
  ]);
  const windows = p.walls.flatMap((w) => w.openings.filter((o) => o.kind === 'window').map((o) => [w.rect[0], o.from, o.to]));
  assert.deepEqual(windows, [[-5, 18, 46], [566, 16, 46], [566, 94, 124]]);
});

test('doorways are cut out of walls and windows are not', () => {
  const crosses = (x: number, y: number) => solidWalls(p).some(([a, b, c, d]) => x > a && x < c && y > b && y < d);
  assert.equal(crosses(389, 80), false, 'barn door opening');
  assert.equal(crosses(389, 120), false, 'second bedroom door');
  assert.equal(crosses(165, 130), false, 'front door');
  assert.equal(crosses(165, 106), true, 'short return beside front door');
  assert.equal(crosses(60, 5), true, 'wall behind the range');
  assert.equal(crosses(30, 5), false, 'recess behind the sink');
  assert.equal(crosses(389, 40), true);
  assert.equal(crosses(568, 20), true, 'window');
});

test('overlap handles rotation and touching edges', () => {
  const square = rectCorners([0, 0, 10, 10]);
  assert.equal(overlaps(square, rectCorners([10, 0, 20, 10])), false);
  assert.equal(overlaps(square, rectCorners([9, 9, 20, 20])), true);
  const slice = sector([0, 0], 10, 0, 90);
  assert.equal(overlaps(slice, rectCorners([8, 8, 12, 12])), false, 'outside the arc, inside its box');
  assert.equal(overlaps(slice, rectCorners([5, 5, 12, 12])), true);
  const turned = bounds({ ...newItem('desk', 0, 0), rot: 90 }).map(Math.round);
  assert.deepEqual(turned, [-10, -20, 10, 20]);
});

test('pieces snap flush within 4 inches and not beyond', () => {
  const sofa = newItem('sofa', 300, 0);
  assert.deepEqual(snapToWalls(p, { ...sofa, y: 17.5 + 3 }), [300, 17.5]);
  assert.deepEqual(snapToWalls(p, { ...sofa, y: 17.5 + 5 }), [300, 22.5]);
  const bed = newItem('bed', 479, 16 + 41.5 + 2);
  assert.deepEqual(snapToWalls(p, bed), [479, 57.5], 'the headboard meets the wall bump');
});

test('in 3D, only walls between the camera and a room are cut low', () => {
  const cutFrom = (x: number, y: number, height: number) =>
    p.walls.filter((w) => blocksView(p, w, { x, y, height }, false)).map((w) => w.id);
  const south = cutFrom(331, 603, 596);
  for (const id of ['livingSouth', 'bedSouth', 'entrySouth', 'bathWall'] as const) assert.ok(south.includes(id), id);
  for (const id of ['north', 'west', 'east', 'partition'] as const) assert.ok(!south.includes(id), id);
  const north = cutFrom(283, -500, 596);
  assert.ok(north.includes('north'));
  assert.ok(!north.includes('livingSouth') && !north.includes('bedSouth'));
  // The barn door wall and closet stand whole from every side.
  for (const [x, y] of [[-300, 60], [900, 60], [400, 600], [400, -500]]) {
    for (const id of ['partition', 'closetSide', 'closet'] as const) assert.ok(!cutFrom(x, y, 400).includes(id), id);
  }
});

test('bar panel, floor step and front door stay aligned when the kitchen changes', () => {
  for (const kit of [175, 187, 205]) {
    const q = plan(apartment({ ...sizes, kit }));
    const panel = q.fixtures.find((f) => f.name === 'bar cabinets')!.rect[0];
    const front = q.doors.find((d) => d.id === 'front')!;
    assert.deepEqual(front.hinge, [panel, sizes.ent - 5]);
    assert.equal(floorAt(q, panel - 1, 30), -1.5);
    assert.equal(floorAt(q, panel + 1, 30), 0);
    assert.equal(roomAt(q, panel - 1, 80)?.id, 'entry');
    assert.equal(roomAt(q, panel + 1, 80)?.id, 'living');
    assert.equal(panel - q.fixtures.find((f) => f.name === 'fridge')!.rect[2], 12);
  }
});

test('bedroom openings, closet swing and radiator follow the room widths', () => {
  for (const livW of [94, 101]) {
    const q = plan(apartment({ ...sizes, livW, bedW: livW + 44 }));
    assert.deepEqual(q.doors.find(d => d.id === 'front')!.hinge, [163, 143]);
    const [opening, second] = q.walls.find(w => w.id === 'partition')!.openings;
    assert.equal(opening.to - opening.from, 33);
    assert.equal(second.to, livW + 41);
    const [left, right] = q.doors.filter(d => d.wall === 'closet');
    assert.equal(left.hinge[1] + left.radius, right.hinge[1] - right.radius);
    assert.equal(right.hinge[0], landmarks(sizes).bedStart + 30);
    const [first, last] = q.walls.find(w => w.id === 'east')!.openings;
    assert.equal(first.sill, last.sill);
    assert.equal(first.from, livW + 44 - last.to);
    assert.equal(first.from, q.fixtures.find((f) => f.name === 'radiator')!.rect[1]);
  }
});

test('a piece placed right by a wall is moved out of it, and stays put in the open', () => {
  const sofa = newItem('sofa', 300, 0);
  assert.deepEqual(keepInside(p, { ...sofa, y: 2 }), [300, 17.5]);
  assert.deepEqual(keepInside(p, { ...sofa, y: 40 }), [300, 40]);
});
