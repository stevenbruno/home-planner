import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { homeFiles, plannerFolder } from '../server/files';
import { formatLayout, parseLayout } from '../src/data/format';
import { newItem } from '../src/furniture/catalog';
import { footprintOf } from '../src/geometry/space';
import { apartment, apartmentFile, SKETCH, type Sizes } from './apartment';
import { handoff, handoffText } from './helpers';

const sketch = handoff('layout-sketch');
const spaceText = (change: Partial<Sizes> = {}, divider?: 'wall' | 'bookcase') => JSON.stringify(apartmentFile({ ...SKETCH, ...change }, divider), null, 2);
const drawnIn = footprintOf(apartment(SKETCH));
/** A home with the sketch as its first layout. */
async function makeHome(directory: string) {
  await mkdir(path.join(directory, 'layouts'), { recursive: true });
  await writeFile(path.join(directory, 'space.json'), spaceText());
  await writeFile(path.join(directory, 'layouts', 'original.json'), handoffText('layout-sketch'));
  return homeFiles(directory);
}
const root = await mkdtemp(path.join(tmpdir(), 'planner-'));
process.on('exit', () => rmSync(root, { recursive: true, force: true }));
const files = await makeHome(root);
const onDisk = (name: string) => readFile(path.join(root, name), 'utf8');

test('writing an untouched layout reproduces the file exactly', () => {
  for (const name of ['layout-sketch', 'layout-conflicts-fixed']) {
    assert.equal(formatLayout(handoff(name)), handoffText(name));
  }
});

test('only a piece with its own name is saved with one', () => {
  const items = [newItem('lamp', 50, 50), { ...newItem('box', 90, 50), name: 'Aquarium' }];
  const text = formatLayout({ ...sketch, items });
  assert.ok(!text.includes(newItem('lamp', 0, 0).name));
  assert.ok(text.includes('"name":"Aquarium"'));
  assert.deepEqual(parseLayout(JSON.parse(text)).items, items);
});

test('moving one piece changes one line', () => {
  const moved = structuredClone(sketch);
  moved.items[0].x += 0.1 + 0.2;
  const a = handoffText('layout-sketch').split('\n');
  const b = formatLayout(moved).split('\n');
  assert.equal(b.length, a.length);
  assert.equal(b.filter((line, k) => line !== a[k]).length, 1);
  assert.match(formatLayout(moved), /"x":326\.8,/);
});

test('saving an edit writes only what changed', async () => {
  const { items } = await files.load();
  items[0].x = 300;
  await files.save({ drawnIn, items });
  const lines = (await onDisk('layouts/original.json')).split('\n');
  assert.equal(lines.filter((l, k) => l !== handoffText('layout-sketch').split('\n')[k]).length, 1);
  assert.equal(await onDisk('space.json'), spaceText());
});

test('a room size edited by hand moves the furniture on the next load', async () => {
  await writeFile(path.join(root, 'space.json'), spaceText({ kit: 197 }));
  const { space, items } = await files.load();
  assert.equal(space.rooms[1].areas[0][0], 173);
  assert.equal(items[0].x, 310);
});

test('bad data is refused and a broken file is never overwritten', async () => {
  const before = await onDisk('layouts/original.json');
  await assert.rejects(files.save({ drawnIn, items: [{ type: 'throne' }] }), { status: 400 });
  await assert.rejects(files.save({ drawnIn: {}, items: [] }), { status: 400 });
  assert.equal(await onDisk('layouts/original.json'), before);
  await writeFile(path.join(root, 'layouts/original.json'), '{ nope');
  await assert.rejects(files.load(), { status: 500 });
  await assert.rejects(files.save({ drawnIn, items: [] }), { status: 500 });
  assert.equal(await onDisk('layouts/original.json'), '{ nope');
});

test('height off the floor is kept, and written only for mounted pieces', () => {
  const layout = { ...sketch, items: [{ ...sketch.items[0], z: 0 }, { ...sketch.items[1], z: 44 }] };
  const text = formatLayout(layout);
  assert.equal(text.match(/"z"/g)?.length, 1);
  assert.equal(parseLayout(JSON.parse(text)).items[1].z, 44);
});

test('version names are independent of paths and each copy saves separately', async () => {
  const dir = await mkdtemp(path.join(root, 'versions-test-'));
  const original = handoffText('layout-sketch');
  const store = await makeHome(dir);
  const [first] = await store.versions();
  const copy = await store.changeVersion({ action: 'copy', id: first.id, name: '  Plan B  ' });
  assert.equal(copy.name, 'Plan B');
  const project = await store.load(copy.id);
  assert.deepEqual(project.items, sketch.items);
  project.items[0].x = 301;
  await store.save({ ...project, drawnIn });
  const renamed = await store.changeVersion({ action: 'rename', id: copy.id, name: 'Music / dining' });
  assert.equal(renamed.id, copy.id);
  assert.deepEqual(await store.versions(), [first, renamed]);
  assert.equal((await store.load(copy.id)).items[0].x, 301);
  assert.equal(await readFile(path.join(dir, 'layouts/original.json'), 'utf8'), original);
  await assert.rejects(store.changeVersion({ action: 'copy', id: copy.id, name: 'music / dining' }), { status: 409 });
  await assert.rejects(store.changeVersion({ action: 'rename', id: first.id, name: ' ' }), { status: 400 });
  await assert.rejects(store.save({ ...project, version: '../layout' }), { status: 400 });
});

test('a deleted version leaves the list but its file is kept, and the original stays', async () => {
  const dir = await mkdtemp(path.join(root, 'delete-test-'));
  const store = await makeHome(dir);
  const { id } = await store.changeVersion({ action: 'copy', id: 'original', name: 'Copy' });
  const text = await readFile(path.join(dir, 'layouts', id + '.json'), 'utf8');
  await store.deleteVersion({ id });
  assert.deepEqual((await store.versions()).map(v => v.id), ['original']);
  assert.equal(await readFile(path.join(dir, 'layouts', 'deleted', id + '.json'), 'utf8'), text);
  await assert.rejects(store.deleteVersion({ id }), { status: 404 });
  await assert.rejects(store.deleteVersion({ id: 'original' }), { status: 400 });
  await assert.rejects(store.deleteVersion({ id: '../layout' }), { status: 400 });
});

test('deletion history is stored with the layout and refits to resized rooms', async () => {
  const dir = await mkdtemp(path.join(root, 'library-test-'));
  const store = await makeHome(dir);
  const project = await store.load();
  const sofa = project.items.shift()!;
  await store.save({ ...project, drawnIn, deleted: [sofa] });
  const { id } = await store.changeVersion({ action: 'copy', id: 'original', name: 'Copy' });
  await writeFile(path.join(dir, 'space.json'), spaceText({ kit: 197 }));
  const duplicate = await store.load(id);
  assert.deepEqual(duplicate.deleted, [{ ...sofa, x: sofa.x + 10 }]);
  await store.save({ ...duplicate, drawnIn: footprintOf(duplicate.space), deleted: [] });
  assert.deepEqual((await store.load(id)).deleted, []);
  assert.equal((await store.load()).deleted?.length, 1);
});

test('saving and copying a version keep its building, wall colors and unused doors', async () => {
  const walls = { bed: '#46564a' };
  await writeFile(path.join(root, 'space.bookcase.json'), spaceText({}, 'bookcase'));
  await writeFile(path.join(root, 'layouts/original.json'), formatLayout({ ...sketch, space: 'bookcase', walls, unusedDoors: ['bedroom2'] }));
  const { space, items } = await files.load();
  assert.ok(space.walls.some((w) => w.shelving));
  items[0].x = 290;
  await files.save({ drawnIn: footprintOf(space), items });
  const { id } = await files.changeVersion({ action: 'copy', id: 'original', name: 'Shelves copy' });
  for (const project of [await files.load(), await files.load(id)]) {
    assert.ok(project.space.walls.some((w) => w.shelving));
    assert.deepEqual(project.walls, walls);
    assert.deepEqual(project.unusedDoors, ['bedroom2']);
    assert.equal(project.items[0].x, 290);
  }
});

test('a home starts with an empty layout, and the day before a change is kept', async () => {
  const folder = await mkdtemp(path.join(root, 'folder-'));
  const planner = plannerFolder(folder);
  assert.deepEqual(await planner.homes(), []);
  await mkdir(path.join(folder, 'homes', 'cabin'), { recursive: true });
  assert.deepEqual(await planner.homes(), [], 'photos alone are not a home yet');
  await writeFile(path.join(folder, 'homes', 'cabin', 'space.json'), spaceText());
  assert.deepEqual(await planner.homes(), [{ id: 'cabin', name: 'Test apartment' }]);
  const home = planner.home('cabin');
  assert.deepEqual(await home.versions(), [{ id: 'original', name: 'Current' }]);
  assert.deepEqual((await home.load()).items, []);
  const [first, second] = [newItem('lamp', 200, 40), newItem('sofa', 300, 20)];
  await home.save({ drawnIn, items: [first] });
  await home.save({ drawnIn, items: [first, second] });
  await home.save({ drawnIn, items: [second] });
  const [kept, ...more] = await readdir(path.join(folder, 'homes', 'cabin', 'backups'));
  assert.equal(more.length, 0);
  assert.deepEqual(parseLayout(JSON.parse(await readFile(path.join(folder, 'homes', 'cabin', 'backups', kept), 'utf8'))).items, [first]);
  assert.throws(() => planner.home('../cabin'), { status: 400 });
  await assert.rejects(planner.objectFile('../homes/cabin/space.json'), { status: 404 });
});

test('an object whose file is missing keeps its place in the layout', () => {
  const text = formatLayout({ ...sketch, items: [{ ...newItem('box', 200, 40), type: 'grandmas-chair', name: 'grandmas-chair' }] });
  const [item] = parseLayout(JSON.parse(text)).items;
  assert.equal(item.type, 'grandmas-chair');
  assert.equal(formatLayout({ ...sketch, items: [item] }), text);
});
