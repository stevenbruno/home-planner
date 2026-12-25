import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import * as THREE from 'three';
import { checkFit } from '../src/fit/check';
import { CATALOG, hangs } from '../src/furniture/catalog';
import { addObject, drawObject, type CustomObject } from '../src/furniture/custom';
import { modelOf } from '../src/furniture/models';
import { wallBehind } from '../src/geometry/hang';
import { plan, roomArea, type Plan } from '../src/geometry/plan';
import { isVertical } from '../src/geometry/space';
import type { Item, Rect } from '../src/types';
import type { PlannerFolder } from './files';

const feet = (inches: number) => {
  const all = Math.round(inches);
  return `${Math.floor(all / 12)}'${all % 12 ? `${all % 12}"` : ''}`;
};
const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Edges of rooms with neither a wall nor another room along them, where someone would see out of the home. */
export function openEdges(p: Plan): string[] {
  const covers = ([x0, y0, x1, y1]: Rect, x: number, y: number) => x >= x0 - 0.6 && x <= x1 + 0.6 && y >= y0 - 0.6 && y <= y1 + 0.6;
  const solid = [...p.walls.map((w) => w.rect), ...p.rooms.flatMap((r) => r.areas)];
  const found: string[] = [];
  for (const r of p.rooms) {
    for (const [x0, y0, x1, y1] of r.areas) {
      const edges: [string, (t: number) => [number, number], number, number][] = [
        ['north', (t) => [t, y0 - 1], x0, x1], ['south', (t) => [t, y1 + 1], x0, x1],
        ['west', (t) => [x0 - 1, t], y0, y1], ['east', (t) => [x1 + 1, t], y0, y1],
      ];
      for (const [side, at, from, to] of edges) {
        let start: number | null = null;
        for (let t = from + 0.5; t <= to + 0.5; t += 1) {
          const open = t < to && !solid.some((s) => covers(s, ...at(t)));
          if (open) start ??= t - 0.5;
          else if (start !== null) {
            const end = Math.min(t - 0.5, to);
            if (end - start >= 2) found.push(`${r.name}: nothing along its ${side} edge from ${Math.round(start)} to ${Math.round(end)}`);
            start = null;
          }
        }
      }
    }
  }
  return found;
}

/** Rooms that take up the same floor, and walls that stand in the middle of one. */
export function overlappingParts(p: Plan): string[] {
  const shared = (a: Rect, b: Rect) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1;
  return p.rooms.flatMap((r, k) => p.rooms.slice(k + 1)
    .filter((o) => r.areas.some((a) => o.areas.some((b) => shared(a, b)))).map((o) => `${r.name} and ${o.name} overlap`));
}

/** Things hung across a window. */
export function overWindows(p: Plan, items: Item[]): string[] {
  return items.filter(hangs).flatMap((i) => {
    const wall = p.walls.find((w) => w.id === wallBehind(p, i));
    if (!wall) return [];
    const at = isVertical(wall.rect) ? i.y : i.x;
    const low = i.z ?? 0;
    const hit = wall.openings.some((o) => o.kind === 'window' && at + i.w / 2 > o.from && at - i.w / 2 < o.to && low < wall.base + o.top && low + i.h > wall.base + o.sill);
    return hit ? [`${i.name} hangs across a window`] : [];
  });
}

/** Imports an object's file. Node would take a lone .js file for the older kind of module. */
async function loadObject(file: string) {
  const code = await readFile(file);
  return (await import(`data:text/javascript;base64,${code.toString('base64')}`) as { default?: unknown }).default;
}

/** Draws an object once at two sizes and says what is wrong with it, or returns null. */
async function checkObject(folder: string, type: string): Promise<string | null> {
  const value = await loadObject(path.join(folder, `${type}.js`));
  addObject(type, value);
  const o = value as CustomObject;
  if (o.picture) {
    return await stat(path.join(folder, o.picture)).then(() => null, () => `The object "${type}" needs the picture ${o.picture} beside it.`);
  }
  const { w, d, h, color } = CATALOG[type];
  for (const scale of [1, 1.3]) {
    const g = new THREE.Group();
    // Called directly, so that errors show here instead of as a plain box.
    if (o.build) drawObject(o, g, w * scale, d * scale, h * scale, color);
    else modelOf(type)!(g, w * scale, d * scale, h * scale, color);
    const size = new THREE.Box3().setFromObject(g, true);
    if (size.isEmpty()) return `The object "${type}" draws nothing.`;
    const over = Math.max(size.max.x - w * scale / 2, -w * scale / 2 - size.min.x, size.max.z - d * scale / 2, -d * scale / 2 - size.min.z, size.max.y - h * scale, -size.min.y);
    if (over > 0.6) return `The object "${type}" sticks out of its size by ${over.toFixed(1)} inches when it is ${[w, d, h].map((n) => +(n * scale).toFixed(1)).join(' × ')}. Wrap the drawing in kit.fitted().`;
  }
  return null;
}

/** Everything that is wrong with a folder, and a description of its homes to compare with the photos and plans. */
export async function checkFolder(folder: PlannerFolder, only?: string) {
  const lines: string[] = [];
  let bad = 0;
  const say = (text: string) => lines.push(text);
  const wrong = (text: string) => { bad++; lines.push(`PROBLEM  ${text}`); };
  const note = (text: string) => lines.push(`look at  ${text}`);

  const objects = path.join(folder.root, 'objects');
  const files = (await readdir(objects).catch(() => [])).filter((f) => f.endsWith('.js')).sort();
  for (const file of files) {
    const type = file.slice(0, -3);
    const problem = await checkObject(objects, type).catch((e) => messageOf(e));
    if (problem) wrong(problem);
  }
  say(`${files.length} added object${files.length === 1 ? '' : 's'}`);

  const homes = (await folder.homes()).filter((h) => !only || h.id === only);
  if (!homes.length) wrong(only ? `There is no home "${only}" with a space.json.` : 'There are no homes yet.');
  for (const { id } of homes) {
    const home = folder.home(id);
    say('');
    try {
      const space = await home.space();
      const p = plan(space);
      say(`${space.name} (${id}): ${p.width} × ${p.depth} inches, ${Math.round(p.rooms.reduce((sum, r) => sum + roomArea(r), 0) / 144)} square feet, ceiling ${feet(p.ceil)}`);
      for (const r of p.rooms) {
        const sizes = r.areas.map(([x0, y0, x1, y1]) => `${feet(x1 - x0)} × ${feet(y1 - y0)}`).join(' and ');
        say(`  ${r.name}: ${sizes}, x ${r.areas.map((a) => `${a[0]}–${a[2]}`).join(', ')}, y ${r.areas.map((a) => `${a[1]}–${a[3]}`).join(', ')}`);
      }
      const count = (kind: string) => p.walls.reduce((n, w) => n + w.openings.filter((o) => o.kind === kind).length, 0);
      say(`  ${p.walls.length} walls, ${count('door')} doors, ${count('window')} windows, ${space.fixtures.length} fixtures`);
      for (const text of [...overlappingParts(p), ...openEdges(p)]) note(text);
      for (const w of p.walls) {
        const [x0, y0, x1, y1] = w.rect;
        const thick = isVertical(w.rect) ? x1 - x0 : y1 - y0;
        if (thick > 24) note(`Wall "${w.id}" is ${thick} inches thick`);
      }
    } catch (e) {
      wrong(messageOf(e));
      continue;
    }
    for (const version of await home.versions()) {
      try {
        const v = await home.load(version.id);
        const p = plan(v.space, v.walls, v.unusedDoors);
        say(`  Layout "${version.name}" (${version.id}): ${v.items.length} pieces`);
        for (const type of new Set(v.items.map((i) => i.type).filter((t) => !Object.hasOwn(CATALOG, t)))) wrong(`Layout "${version.name}" uses the object "${type}", which does not exist.`);
        const named = v.items.map((i) => (i.name === i.type ? { ...i, name: CATALOG[i.type]?.name ?? i.type } : i));
        for (const text of [...checkFit(p, named).map((i) => i.text), ...overWindows(p, named)]) note(text);
      } catch (e) {
        wrong(messageOf(e));
      }
    }
  }
  return { text: lines.join('\n'), bad };
}
