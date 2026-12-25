import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carry } from '../src/geometry/carry';
import { footprintOf } from '../src/geometry/space';
import { apartment, landmarks, SKETCH, type Sizes } from './apartment';
import { find, handoff } from './helpers';

const { items } = handoff('layout-sketch');
const drawn = footprintOf(apartment(SKETCH));
const resized = (change: Partial<Sizes>) => {
  const to = { ...SKETCH, ...change };
  return { items: carry(items, drawn, footprintOf(apartment(to))), at: landmarks(to) };
};

test('same sizes leave furniture alone', () => {
  assert.deepEqual(carry(items, drawn, drawn), items);
});

test('pieces keep their distance to the nearest wall', () => {
  const r = resized({ livL: 220, livW: 105 });
  assert.equal(find(r, 'Electric piano').x, find({ items }, 'Electric piano').x, 'near the bar');
  assert.equal(find(r, 'Litter box').x, find({ items }, 'Litter box').x + 20, 'near the barn door wall');
  assert.equal(find(r, 'TV and console').y, find({ items }, 'TV and console').y + 4, 'on the far wall');
  assert.equal(find(r, 'Article Ceni sofa, 83"').y, 18, 'on the long wall');
});

test('a longer kitchen pushes everything past it along', () => {
  const r = resized({ kit: 197 });
  for (const name of ['Queen bed', 'TV and console', 'Desk', 'Entry table']) {
    assert.equal(find(r, name).x, find({ items }, name).x + 10, name);
  }
});

test('pieces in line with the wall bump stay centered on it', () => {
  const r = resized({ nook: 60, breast: 80, breastD: 16 });
  const offset = (x: number, p: ReturnType<typeof landmarks>) => x - (p.bumpStart + p.bumpEnd) / 2;
  const before = find({ items }, 'Queen bed');
  assert.equal(offset(find(r, 'Queen bed').x, r.at), offset(before.x, landmarks(SKETCH)));
  assert.equal(find(r, 'Queen bed').y, before.y + 3, 'and keep their distance to its face');
});

test('a longer kitchen preserves the bathroom corner and bar-relative furniture', () => {
  const { items: moved } = resized({ kit: 197 });
  for (const name of ['Entry mirror', 'Coat rack', 'Bar stool']) {
    const i = items.findIndex((item) => item.name === name);
    assert.ok(i >= 0);
    assert.equal(moved[i].x, items[i].x + (name === 'Bar stool' ? 10 : 0));
  }
});
