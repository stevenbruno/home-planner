import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { HomeApi } from '../src/data/api';
import { Planner } from '../src/data/planner';
import type { Project, Saved } from '../src/data/protocol';
import { carry } from '../src/geometry/carry';
import { newItem } from '../src/furniture/catalog';
import { footprintOf } from '../src/geometry/space';
import { apartment, SKETCH } from './apartment';
import { find, handoff } from './helpers';

function setup() {
  const { items } = handoff('layout-sketch');
  const space = apartment(SKETCH);
  const server = { disk: { space, items } as Project, saves: 0 };
  const fake: Pick<HomeApi, 'load' | 'save'> = {
    load: async () => structuredClone(server.disk),
    save: async (p: Saved) => {
      await new Promise((r) => setTimeout(r, 5));
      server.saves++;
      const { drawnIn, ...rest } = structuredClone(p);
      assert.deepEqual(drawnIn, footprintOf(server.disk.space));
      server.disk = { ...rest, space: server.disk.space };
      return { ok: true };
    },
  };
  return { server, fake, planner: new Planner(structuredClone(server.disk), fake) };
}
const settled = async (p: Planner) => {
  while (p.unsaved) await new Promise((r) => setTimeout(r, 2));
};
const sofa = (p: Pick<Planner, 'items'>) => find(p, 'Article Ceni sofa, 83"');

test('every change saves itself', async () => {
  const { server, planner } = setup();
  assert.equal(planner.unsaved, false);
  planner.select(0);
  assert.equal(planner.unsaved, false, 'selecting is not a change');
  planner.edit({ x: 300 });
  planner.edit({ x: 301 });
  planner.edit({ x: 302 });
  await settled(planner);
  assert.equal(sofa(server.disk).x, 302);
  assert.equal(server.saves, 2, 'edits made during a save go out together');
});

test('a drag saves once, at the end', async () => {
  const { server, planner } = setup();
  planner.select(0);
  planner.checkpoint();
  for (let x = 300; x < 320; x++) planner.edit({ x }, true);
  assert.equal(planner.unsaved, false);
  planner.endDrag();
  await settled(planner);
  assert.equal(server.saves, 1);
  planner.undo();
  await settled(planner);
  assert.equal(sofa(server.disk).x, 326.5);
});

test('undo and redo cover moves and removals', async () => {
  const { server, planner: p } = setup();
  const count = p.items.length;
  p.select(0);
  p.edit({ x: 300 });
  p.select(1);
  p.removeSelected();
  assert.equal(p.items.length, count - 1);
  p.undo();
  p.undo();
  assert.equal(sofa(p).x, 326.5);
  p.redo();
  p.redo();
  await settled(p);
  assert.equal(server.disk.items.length, count - 1);
  assert.equal(sofa(server.disk).x, 300);
});

test('a room size changed on disk refits the furniture, and undo keeps the new size', async () => {
  const { server, planner: p } = setup();
  p.select(0);
  p.edit({ y: 30 });
  await settled(p);
  const space = apartment({ ...SKETCH, kit: 197 });
  server.disk = { space, items: carry(server.disk.items, footprintOf(p.space), footprintOf(space)) };
  await p.syncFromDisk();
  assert.deepEqual([p.plan.rooms[4].areas[0][2] + 24, sofa(p).x, sofa(p).y], [197, 336.5, 30]);
  p.undo();
  assert.deepEqual([p.plan.rooms[4].areas[0][2] + 24, sofa(p).x, sofa(p).y], [197, 336.5, 18]);
});

test('files that cannot be read are reported until they are fixed', async () => {
  const { planner, fake } = setup();
  const { load } = fake;
  fake.load = async () => { throw new Error('apartment.json could not be read.'); };
  await planner.syncFromDisk();
  assert.match(planner.problem, /apartment.json/);
  fake.load = load;
  await planner.syncFromDisk();
  assert.equal(planner.problem, '');
});

test('changes made outside the page are picked up, and can be undone', async () => {
  const { server, planner } = setup();
  await planner.syncFromDisk();
  assert.equal(planner.canUndo, false, 'nothing changed');
  server.disk.items.push(newItem('electric', 221, 2));
  await planner.syncFromDisk();
  assert.ok(planner.items.some((i) => i.type === 'electric'));
  planner.undo();
  assert.ok(!planner.items.some((i) => i.type === 'electric'));
});

test('toggle selection adds and removes pieces without editing the layout', () => {
  const { planner: p } = setup();
  p.select(0, true);
  p.select(2, true);
  p.select(1, true);
  p.select(2, true);
  assert.deepEqual(p.selection, [0, 1]);
  p.select(1);
  assert.deepEqual(p.selection, [1]);
  p.select(1, true);
  assert.equal(p.current, undefined);
  p.select(2);
  p.select(1, true);
  p.select(-1);
  assert.deepEqual(p.selection, []);
  assert.equal(p.canUndo, false);
  assert.equal(p.unsaved, false);
});

test('group moves, rotation and deletion each undo in one step', async () => {
  const { planner: p, server } = setup();
  const original = structuredClone(p.items);
  p.select(0);
  p.select(1, true);
  p.checkpoint();
  p.edit({ x: 280, y: 20 }, true);
  p.edit({ x: 281, y: 21 }, true);
  p.endDrag();
  await settled(p);
  assert.equal(server.saves, 1);
  assert.deepEqual(server.disk.items[0], { ...original[0], x: 342.5, y: 19 });
  assert.deepEqual(p.items.slice(2), original.slice(2));
  const moved = structuredClone(p.items);
  p.rotate(90);
  assert.equal(p.items[0].rot, 90);
  assert.equal(p.items[0].x - p.items[1].x, 2);
  assert.equal(p.items[0].y - p.items[1].y, 61.5);
  p.removeSelected();
  assert.deepEqual(p.items, original.slice(2));
  assert.deepEqual(p.selection, []);
  p.undo();
  p.undo();
  assert.deepEqual(p.items, moved);
  p.undo();
  await settled(p);
  assert.deepEqual(server.disk.items, original);
});

test('switch waits for autosave and keeps undo and later edits in their own version', async () => {
  const { server, planner: p, fake } = setup();
  const other = structuredClone(server.disk);
  other.items[0].x = 320;
  fake.load = async id => {
    assert.equal(id, 'second');
    assert.equal(server.saves, 1);
    return other;
  };
  p.select(0);
  p.edit({ x: 310 });
  await p.switchVersion('second');
  assert.equal(server.disk.version, 'original');
  assert.equal(server.disk.items[0].x, 310);
  assert.equal(p.canUndo, false);
  assert.equal(p.current, undefined);
  assert.equal(p.items[0].x, 320);
  p.select(0);
  p.edit({ x: 325 });
  await settled(p);
  assert.equal(server.disk.version, 'second');
});

test('library additions, group deletion and restoration survive saves, undo and redo', async () => {
  const { server, planner: p, fake } = setup();
  const chair = { ...newItem('chair', 201, 43), name: 'Custom chair', rot: 45 };
  const table = newItem('round', 211, 74);
  p.add(chair);
  assert.deepEqual(p.current, chair);
  p.add(table);
  p.select(p.items.length - 2, true);
  p.removeSelected();
  await settled(p);
  assert.deepEqual(server.disk.deleted, [chair, table]);
  const reload = new Planner(await fake.load(), fake);
  reload.add(chair, reload.deleted[0]);
  assert.deepEqual(reload.current, chair);
  assert.deepEqual(reload.deleted, [table]);
  reload.undo();
  assert.deepEqual(reload.deleted, [chair, table]);
  reload.redo();
  await settled(reload);
  assert.deepEqual(server.disk.items.at(-1), chair);
  assert.deepEqual(server.disk.deleted, [table]);
  fake.load = async () => ({ space: p.space, items: [] });
  await reload.switchVersion('other');
  assert.deepEqual(reload.deleted, []);
});

test('placing a cut piece takes it off the deleted list, but a second copy leaves the list alone', () => {
  const { planner: p } = setup();
  const [sofaCut, other] = structuredClone(p.items);
  p.select(1);
  p.removeSelected();
  p.select(0);
  p.removeSelected();
  p.add({ ...sofaCut, x: 300 }, sofaCut);
  assert.equal(p.current?.x, 300);
  assert.deepEqual(p.deleted, [other]);
  p.add({ ...sofaCut, x: 310 }, sofaCut);
  assert.deepEqual(p.deleted, [other]);
  p.undo();
  p.undo();
  assert.deepEqual(p.deleted, [sofaCut, other]);
});

test('elevation preserves horizontal position, clamps to the room and round-trips with undo', async () => {
  const { planner: p, server } = setup();
  const plant = newItem('plant', 200, 35);
  p.add(plant);
  p.setElevation(25.5);
  assert.deepEqual(p.current, { ...plant, z: 25.5 });
  p.setElevation(999);
  assert.equal(p.elevation, p.plan.ceil - plant.h);
  p.undo();
  await settled(p);
  assert.deepEqual(server.disk.items.at(-1), { ...plant, z: 25.5 });
  p.select(p.items.length - 1);
  p.setElevation(-2);
  assert.equal(p.elevation, 0);
  await settled(p);
});

test('elevating a stack keeps the plant on the bookcase', async () => {
  const { planner: p } = setup();
  p.add(newItem('cubby', 280, 20));
  p.add({ ...newItem('plant', 280, 20), z: 25 });
  p.select(p.items.length - 2, true);
  p.setElevation(6);
  assert.deepEqual(p.items.slice(-2).map(i => i.z), [6, 31]);
  p.setElevation(200);
  assert.equal(p.items.at(-1)!.z, p.plan.ceil - 30);
  await settled(p);
});

test('resizing keeps the back in place, stops at the ceiling and undoes in one step', async () => {
  const { server, planner: p } = setup();
  p.add({ ...newItem('dresser', 250, 60), rot: 180 });
  const index = p.selected;
  const { d, y, x, w } = p.items[index];
  p.resize('d', d + 4);
  assert.equal(p.items[index].d, d + 4);
  assert.ok(Math.abs(p.items[index].y - (y - 2)) < 1e-9, 'the back faces +y, so the front moves toward -y');
  assert.equal(p.selected, index, 'the piece stays selected');
  p.resize('h', 500);
  assert.equal(p.items[index].h, p.plan.ceil);
  p.resize('w', -5);
  assert.equal(p.items[index].w, 0.4);
  p.resize('w', NaN);
  assert.equal(p.items[index].w, 0.4);
  await settled(p);
  assert.equal(server.disk.items[index].h, p.plan.ceil);
  p.undo(); p.undo(); p.undo();
  assert.deepEqual([p.items[index].x, p.items[index].w, p.items[index].d], [x, w, d]);
  await settled(p);
});

test('width grows away from the side that touches something', async () => {
  const { planner: p } = setup();
  p.items = [];
  for (const rot of [0, 180]) {
    p.items = [{ ...newItem('box', 250, 50), rot: 0 }, { ...newItem('box', 274, 50), rot }];
    p.select(-1);
    p.select(1);
    p.resize('w', 34);
    assert.ok(Math.abs(p.items[1].x - 279) < 1e-9, `rotated ${rot}`);
  }
  p.items = [{ ...newItem('box', 250, 50) }];
  p.select(0);
  p.resize('w', 40);
  assert.equal(p.items[0].x, 250, 'a free piece grows from its middle');
  await settled(p);
});

test('changing a height carries what stands on the piece, and only that', async () => {
  const { planner: p } = setup();
  const cubby = { ...newItem('cubby', 279, 40), rot: 90 };
  p.items = [cubby, { ...newItem('plant', 279, 50), z: cubby.h }, { ...newItem('plant', 330, 40), z: cubby.h }];
  p.select(0);
  p.resize('h', cubby.h + 5);
  assert.deepEqual(p.items.map(i => i.z), [undefined, cubby.h + 5, cubby.h]);
  p.undo();
  assert.equal(p.items[1].z, cubby.h);
  await settled(p);
});

test('dragging a number is one change, and dragging back or giving up leaves none', async () => {
  const { server, planner: p } = setup();
  p.select(0);
  const start = structuredClone(p.items);
  const { w } = p.current!;

  p.startAdjusting();
  for (let i = 1; i <= 10; i++) p.adjust('w', w - i);
  p.adjust('w', w);
  assert.deepEqual(p.items, start, 'dragging back restores the position too');
  p.stopAdjusting(true);
  assert.equal(p.canUndo, false);

  p.startAdjusting();
  p.adjust('h', 20);
  p.stopAdjusting(false);
  assert.deepEqual(p.items, start);
  assert.equal(p.canUndo, false);
  assert.equal(p.unsaved, false);

  p.startAdjusting();
  for (let i = 1; i <= 10; i++) p.adjust('w', w - i);
  assert.equal(p.unsaved, false, 'nothing is saved halfway');
  p.stopAdjusting(true);
  await settled(p);
  assert.equal(server.saves, 1);
  assert.equal(sofa(server.disk).w, w - 10);
  p.undo();
  assert.deepEqual(p.items, start);

  p.select(0);
  p.startAdjusting();
  p.adjust('z', 12);
  assert.equal(p.elevation, 12);
  p.adjust('z', 0);
  p.stopAdjusting(true);
  assert.deepEqual(p.items, start);
  await settled(p);
});
