import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { catalogText } from '../scripts/catalog-text';
import { CATALOG, holdsThings, newItem } from '../src/furniture/catalog';
import { addObject, objectProblem } from '../src/furniture/custom';
import { modelOf } from '../src/furniture/models';
import { findObjects } from '../src/furniture/objects';

// Before the others add objects of their own.
test('the list of built-in objects for the skills is up to date', () => {
  assert.equal(readFileSync('skills/create-home/catalog.md', 'utf8'), catalogText(), 'Run npm run catalog.');
});

const plain = { name: 'Test stool', category: 'Seating', size: [15, 15, 18], color: '#AA7744', build() {} };

test('every example object of the skill works and fills its size', async () => {
  const folder = 'skills/create-object/examples/';
  for (const file of readdirSync(folder)) {
    const type = file.replace('.js', '');
    const { default: object } = await import(`../${folder}${file}`);
    addObject(type, object);
    const [w, d, h] = object.size;
    for (const scale of [1, 1.4]) {
      const g = new THREE.Group();
      modelOf(type)!(g, w * scale, d, h, object.color);
      const size = new THREE.Box3().setFromObject(g, true).getSize(new THREE.Vector3());
      for (const [is, wanted] of [[size.x, w * scale], [size.y, h], [size.z, d]]) assert.ok(Math.abs(is - wanted) < 0.1, `${type}: ${is} instead of ${wanted}`);
    }
    assert.ok(findObjects([], [], object.words[0]).some((e) => e.item.type === type), `${type} turns up in the search`);
  }
});

test('an added object gets a catalog entry like any other', () => {
  addObject('grandmas-stool', { ...plain, role: 'seat', flatTop: true, bulb: { height: 0.5, strength: 0.2 } });
  assert.deepEqual(newItem('grandmas-stool', 1, 2), { type: 'grandmas-stool', name: 'Test stool', x: 1, y: 2, rot: 0, w: 15, d: 15, h: 18, color: '#aa7744' });
  assert.equal(CATALOG['grandmas-stool'].role, 'seat');
  assert.ok(holdsThings({ type: 'grandmas-stool' }));
});

test('a file that cannot be used is refused with the reason', () => {
  const wrong: [string, unknown, RegExp][] = [
    ['sofa', plain, /built-in/], ['x/../y', plain, /file name/], ['a', undefined, /default export/], ['a', { ...plain, category: 'Chairs' }, /category/],
    ['a', { ...plain, size: [1, 2] }, /size/], ['a', { ...plain, color: 'red' }, /color/], ['a', { ...plain, like: 'sofa' }, /exactly one/],
    ['a', { ...plain, build: undefined }, /exactly one/], ['a', { ...plain, build: undefined, like: 'throne' }, /built-in object/],
    ['a', { ...plain, build: undefined, picture: '../secret.png' }, /picture/],
  ];
  for (const [type, value, reason] of wrong) assert.match(objectProblem(type, value) ?? '', reason);
  assert.equal(objectProblem('a', plain), null);
});

test('an object whose code fails is drawn as a plain box', (t) => {
  t.mock.method(console, 'error', () => {});
  addObject('broken', { ...plain, build() { throw new Error('oops'); } });
  const g = new THREE.Group();
  modelOf('broken')!(g, 10, 10, 10, '#ffffff');
  assert.equal(g.children.length, 1);
});
