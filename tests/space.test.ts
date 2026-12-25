import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { openEdges, overlappingParts, overWindows } from '../server/check';
import { parseLayout } from '../src/data/format';
import { newItem } from '../src/furniture/catalog';
import { checkFit } from '../src/fit/check';
import { plan } from '../src/geometry/plan';
import { footprintOf, parseSpace } from '../src/geometry/space';
import { apartment, apartmentFile, MEASURED } from './apartment';

const [space, layout] = [...readFileSync('skills/create-home/format.md', 'utf8').matchAll(/```json\n([\s\S]*?)```/g)].map((m) => m[1]);

test('the example home in the guide is sound', () => {
  const home = parseSpace(JSON.parse(space));
  const p = plan(home);
  assert.deepEqual(openEdges(p), []);
  assert.deepEqual(overlappingParts(p), []);
  assert.deepEqual(p.doors.map((d) => d.id), ['front', 'bath-door']);
  const example = parseLayout(JSON.parse(layout.replace(', …', '')));
  assert.deepEqual(example.drawnIn, footprintOf(home));
  assert.deepEqual(checkFit(p, example.items).map((i) => i.text), []);
});

test('every problem in a space file is named', () => {
  const file = JSON.parse(space);
  file.rooms[1].areas = [[245, 0, 200, 96]];
  file.walls[3].openings[0].swings = 'north';
  file.fixtures[0].kind = 'sauna';
  assert.throws(() => parseSpace(file), (e: Error) => [/"bath"/, /bath-door.*east or west/, /"counter": kind/].every((r) => r.test(e.message)));
  const shifted = JSON.parse(space);
  shifted.rooms[0].areas = [[10, 0, 240, 144]];
  assert.throws(() => parseSpace(shifted), /start at x = 0/);
  assert.throws(() => parseSpace({ ...file, format: 99 }), /newer version/);
});

test('missing walls and overlapping rooms are found', () => {
  const file = JSON.parse(space);
  file.walls = file.walls.filter((w: { id: string }) => w.id !== 'bath-south');
  file.rooms[1].areas = [[235, 0, 311, 96]];
  const p = plan(parseSpace(file));
  assert.deepEqual(openEdges(p), ['Bathroom: nothing along its south edge from 246 to 311']);
  assert.deepEqual(overlappingParts(p), ['Main room and Bathroom overlap']);
  assert.deepEqual(openEdges(plan(apartment(MEASURED))), []);
});

test('a picture across a window is pointed out', () => {
  const p = plan(parseSpace(JSON.parse(space)));
  const picture = { ...newItem('picture', 0.65, 70), rot: 270, z: 45 };
  assert.deepEqual(overWindows(p, [picture]), [`${picture.name} hangs across a window`]);
  assert.deepEqual(overWindows(p, [{ ...picture, y: 124 }]), []);
});

test('a home with many rooms keeps within what graphics cards can light', () => {
  const file = apartmentFile(MEASURED) as { rooms: object[] };
  file.rooms.push(...[0, 1, 2, 3, 4].map((k) => ({ id: `extra${k}`, name: 'Extra', areas: [[k * 100, 200, k * 100 + 90, 290]] })));
  const p = plan(parseSpace(file));
  assert.ok(p.zones.length <= 4);
});
