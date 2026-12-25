import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CATALOG, newItem, OFFERED } from '../src/furniture/catalog';
import { CATEGORIES, findObjects } from '../src/furniture/objects';
import { kindOf } from '../src/furniture/words';
import { optionsFor } from '../src/furniture/options';
import { addPainting } from './helpers';

test('every catalog type is in exactly one category', () => {
  assert.deepEqual(Object.values(CATEGORIES).flat().sort(), Object.keys(CATALOG).sort());
});

test('variants of one object share an entry, and really different ones get their own', () => {
  const shelf = (name: string, w: number) => ({ ...newItem('wallshelf', 10, 10), name, w });
  const cubby = { ...newItem('cubby', 5, 5), w: 41 };
  const red = { ...newItem('sofa', 5, 5), color: '#a03020' };
  addPainting('artYellow', 42, 37.3, 48);
  const painting = { ...newItem('artYellow', 5, 5), w: 27, h: 23.98 };
  const runner = { ...newItem('jute', 5, 5), name: 'Entry runner', w: 28, d: 60 };
  const gone = { ...newItem('box', 5, 5), name: 'Aquarium', w: 48 };
  const items = [shelf('Desk shelf', 38), shelf('Entry shelf', 31), shelf('TV shelf', 50), cubby, red, painting, runner];
  const of = (type: string, search?: string) => findObjects(items, [gone, { ...gone, x: 9 }], search)
    .filter((e) => e.item.type === type).map((e) => [e.item.name, e.item.w, e.placed]);
  assert.deepEqual(of('wallshelf'), [['Floating bookshelf', 32, [0, 1]], ['TV shelf', 50, [2]]]);
  assert.deepEqual(of('wallshelf', 'desk shelf'), [['Desk shelf', 38, [0]]]);
  assert.deepEqual(of('cubby'), [['Five-cubby oak bookcase', 41, [3]]]);
  assert.deepEqual(of('sofa').map(([, , placed]) => placed), [[], [4]]);
  assert.deepEqual(of('artYellow'), [['Yellow painting', 27, [5]]]);
  assert.deepEqual(of('jute'), [['Jute rug', 60, [6]]]);
  assert.deepEqual(of('box'), [['Custom box', 24, []], ['Aquarium', 48, []]]);
  assert.equal(findObjects(items, [gone], 'aquarium')[0].deleted, gone);
});

test('search goes by name, kind, category and everyday words', () => {
  const found = (search: string) => findObjects([], [], search).map((e) => e.item.type);
  assert.ok(found('couch').includes('sofa'));
  assert.ok(found('lamps').includes('paperlamp'));
  assert.ok(found('lighting').includes('sconce'));
  assert.deepEqual(found('round table'), ['round']);
  assert.deepEqual(found('zeppelin'), []);
  assert.equal(found(' ').length, OFFERED.length);
});

test('plants that are toxic to cats are never offered, even when a layout still has one', () => {
  const toxic = ['vine', 'pothos', 'figtree'];
  const old = toxic.map((type) => newItem(type, 5, 5));
  const types = findObjects(old, old).map((e) => e.item.type);
  for (const type of toxic) assert.ok(!types.includes(type) && !OFFERED.includes(type), type);
  for (const word of ['pothos', 'ivy', 'hanging plant']) assert.equal(kindOf(word), 'hoya');
});

test('every piece with choices exists and comes in one of them', () => {
  const types = Object.keys(CATALOG).filter((type) => optionsFor({ type }).length);
  assert.ok(types.includes('librarybench'));
  for (const type of types) {
    for (const { key, choices } of optionsFor({ type })) {
      for (const [, color] of choices) assert.match(color, /^#[0-9a-f]{6}$/);
      assert.ok(choices.some(([, color]) => color === CATALOG[type][key]), type);
    }
  }
});
