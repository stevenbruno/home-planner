import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Item } from '../src/types';
import { clearance } from '../src/fit/clearance';
import { checkFit } from '../src/fit/check';
import { newItem } from '../src/furniture/catalog';
import { plan } from '../src/geometry/plan';
import { parseLayout } from '../src/data/format';
import { apartment, SKETCH } from './apartment';
import { handoff } from './helpers';

const sketch = handoff('layout-sketch');
const p = plan(apartment(SKETCH));
const texts = (items: Item[]) => checkFit(p, items).map((i) => i.text);

test('the deeper closet also reaches the original sketch bed', () => {
  assert.deepEqual(texts(sketch.items), [
    'Entry table blocks the front door',
    'Queen bed blocks the closet door',
    'Bedroom mirror blocks the second bedroom door',
  ]);
});

test('the fixed layout has none', () => {
  assert.deepEqual(texts(handoff('layout-conflicts-fixed').items), []);
});

test('overlaps name both pieces', () => {
  const [issue, ...rest] = checkFit(p, [newItem('coffee', 300, 60), newItem('box', 310, 60)]);
  assert.equal(issue.text, 'Coffee table overlaps the Custom box');
  assert.deepEqual(issue.items, [0, 1]);
  assert.equal(rest.length, 0);
});

test('rugs never collide', () => {
  assert.deepEqual(texts([newItem('rug', 300, 95), newItem('sofa', 300, 60)]), []);
});

test('seats tuck under tables and the bar overhang, but not into the cabinets', () => {
  assert.deepEqual(texts([newItem('dining', 300, 60), newItem('chair', 300, 60)]), []);
  assert.deepEqual(texts([newItem('stool', 195, 20)]), []);
  assert.deepEqual(texts([newItem('stool', 190, 20)]), ['Bar stool overlaps the bar cabinets']);
  assert.deepEqual(texts([newItem('box', 200, 20)]), ['Custom box overlaps the bar counter']);
  assert.deepEqual(texts([newItem('chair', 300, 60), newItem('chair', 305, 60)]), ['Dining chair overlaps the Dining chair']);
});

test('walls and the space outside are caught', () => {
  assert.deepEqual(texts([newItem('sofa', 300, 95)]), ['Ceni sofa runs into a wall']);
  assert.deepEqual(texts([newItem('box', 280, 135)]), ['Custom box is outside the home']);
});

test('clearances match the PRD: about 49" from the sofa to the TV console', () => {
  const k = sketch.items.findIndex((i) => i.type === 'sofa');
  const c = clearance(p, sketch.items, k);
  assert.equal(c.south, 49);
  assert.equal(c.north, 0.5);
});

test('wall-mounted pieces only collide with things at the same height', () => {
  const guitar = newItem('electric', 233, 2);
  const piano = newItem('piano', 233, 6);
  assert.deepEqual(texts([piano, guitar]), []);
  assert.deepEqual(texts([piano, { ...guitar, z: 20 }]), ['Electric piano overlaps the Electric guitar']);
  assert.deepEqual(texts([{ ...guitar, z: 80 }]), ['Electric guitar does not fit under the ceiling']);
  assert.equal(clearance(p, [guitar, newItem('sofa', 320, 18)], 0).east, 387 - 239.5, 'sees past the sofa');
});

test('fit follows the stepped counter, both pipes and the larger entry', () => {
  const probe = (x: number, y: number) => texts([{ ...newItem('box', x, y), w: 2, d: 2 }]);
  assert.deepEqual(probe(30, 30), []);
  assert.deepEqual(probe(60, 30), ['Custom box overlaps the stove counter']);
  assert.deepEqual(probe(2, 51), ['Custom box overlaps the window pipe']);
  assert.deepEqual(probe(117, 10), ['Custom box overlaps the stove pipe']);
  assert.deepEqual(probe(157, 15), []);
  assert.deepEqual(probe(95, 110), []);
  assert.deepEqual(probe(140, 140), ['Custom box blocks the front door']);
});

test('the revised bedroom clears the bed and accounts for the radiator and corner pipe', () => {
  const q = plan(apartment({ ...SKETCH, livW: 94, bedW: 138, breastD: 16 }));
  const bed = sketch.items.find(i => i.type === 'bed')!;
  assert.deepEqual(checkFit(q, [{ ...bed, y: 58 }]), []);
  const probe = (x: number, y: number) => checkFit(q, [{ ...newItem('box', x, y), w: 2, d: 2 }]).map(i => i.text);
  assert.deepEqual(probe(566 - 3, 3), ['Custom box overlaps the bedroom pipe']);
  assert.deepEqual(probe(566 - 6, 28), ['Custom box overlaps the radiator']);
  assert.deepEqual(probe(566 - 6, 53), []);
  assert.deepEqual(probe(387 - 2, 23), ['Custom box overlaps the parked barn door']);
});

test('a plant pot fits on the narrow bookcase beside the sofa, but not inside it', () => {
  const cubby = { ...newItem('cubby', 279, 18), rot: 90 };
  const plant = { ...newItem('plant', 279, 18), z: cubby.h };
  const sofa = newItem('sofa', 326.5, 18);
  assert.deepEqual(texts([sofa, cubby, plant]), []);
  assert.deepEqual(texts([plant, { ...cubby, z: 1 }]), ['Plant overlaps the Five-cubby oak bookcase']);
  assert.equal(texts([{ ...plant, x: 282 }, sofa]).length, 1);
});

test('small things can stand on the kitchen counters', () => {
  const plant = { ...newItem('plant', 7, 19), w: 8, d: 8, h: 12 };
  assert.deepEqual(texts([{ ...plant, z: 36 }]), []);
  assert.deepEqual(texts([{ ...plant, z: 30 }]), ['Plant overlaps the sink counter']);
});

test('a small lamp can stand on the clear end of a floating shelf', () => {
  const shelf = { ...newItem('openshelf', 300, 4), z: 44 };
  const lamp = { ...newItem('tablelamp', 313, 4), w: 5, d: 5, h: 10 };
  assert.deepEqual(texts([shelf, { ...lamp, z: 45.5 }]), []);
  assert.equal(texts([shelf, { ...lamp, z: 48 }]).length, 1);
});

test('pillows and throws may lie on a bed or sofa, but not inside other furniture', () => {
  const room = plan(apartment(SKETCH));
  const sofa = newItem('sofa', 300, 40);
  const cushion = { ...newItem('pillow', 300, 40), z: 17 };
  assert.deepEqual(checkFit(room, [sofa, cushion]), []);
  assert.equal(checkFit(room, [newItem('dresser', 300, 40), cushion]).length, 1);
});

test('furniture may stand in front of a door only when the layout says it is unused', () => {
  const used = plan(apartment(SKETCH));
  const door = used.doors.find((d) => d.id === 'bedroom2')!;
  const bookcase = { ...newItem('librarycase', door.hinge[0] + 8, door.hinge[1] - 15), rot: 270 };
  assert.deepEqual(checkFit(used, [bookcase]).map((i) => i.door), ['bedroom2']);
  assert.deepEqual(checkFit(plan(apartment(SKETCH), {}, ['bedroom2']), [bookcase]), []);
  assert.throws(() => parseLayout({ ...handoff('layout-sketch'), unusedDoors: 'front' }), /unusedDoors/);
});
