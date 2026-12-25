import type { Item, Layout, WallPaint } from '../types';
import { CATALOG } from '../furniture/catalog';
import { parseFootprint } from '../geometry/space';

export const LAYOUT_FORMAT = 1;

export const MAX_ITEMS = 300;
/** Highest a piece can hang, in inches off the floor. */
export const MAX_LIFT = 144;
/** Smallest and largest width, depth or height of a piece. */
export const MIN_SIZE = 0.4;
export const MAX_SIZE = 200;
const MAX_NAME = 60;

/** Two decimals keep diffs free of floating point noise. */
const round = (v: number) => Math.round(v * 100) / 100 || 0;

function number(value: unknown, min: number, max: number, what: string): number {
  if (typeof value !== 'number' || !(value >= min && value <= max)) {
    throw new Error(`${what} must be a number from ${min} to ${max}.`);
  }
  return value;
}

function parseName(value: unknown): string {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name) throw new Error('A layout needs a name.');
  return name.slice(0, MAX_NAME);
}

const partName = /^[a-z][a-z0-9-]{0,59}$/i;

function parseWalls(value: unknown): WallPaint | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'object' || value === null) throw new Error('The walls must list a color for each room.');
  const walls: WallPaint = {};
  for (const [room, color] of Object.entries(value)) {
    if (!partName.test(room)) throw new Error(`The walls must be listed by room id, not "${room}".`);
    if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) throw new Error(`The ${room} walls need a color like #8b8f93.`);
    walls[room] = color.toLowerCase();
  }
  return Object.keys(walls).length ? walls : undefined;
}

function parseUnusedDoors(value: unknown): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.some((id) => typeof id !== 'string' || !partName.test(id))) throw new Error('unusedDoors must be a list of door ids.');
  return value.length ? value : undefined;
}

function parseSpaceName(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !partName.test(value)) throw new Error('space must be the middle of the name of a space.<name>.json file.');
  return value;
}

/** Types are letters, digits and dashes. One that is not in the catalog may be an object whose file is missing. */
export const objectType = /^[a-z][a-z0-9-]{0,59}$/i;

function parseItem(value: unknown, index: number): Item {
  const v = (value ?? {}) as Record<string, unknown>;
  const where = `Piece ${index + 1}`;
  if (typeof v.type !== 'string' || !objectType.test(v.type)) {
    throw new Error(`${where} has no valid type: ${String(v.type)}.`);
  }
  if (typeof v.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(v.color)) {
    throw new Error(`${where} needs a color like #8b8f93.`);
  }
  return {
    type: v.type,
    name: String(v.name ?? CATALOG[v.type]?.name ?? v.type).slice(0, MAX_NAME),
    x: number(v.x, -500, 2000, `${where}: x`),
    y: number(v.y, -500, 2000, `${where}: y`),
    rot: number(v.rot, -720, 720, `${where}: rot`),
    w: number(v.w, MIN_SIZE, MAX_SIZE, `${where}: w`),
    d: number(v.d, MIN_SIZE, MAX_SIZE, `${where}: d`),
    h: number(v.h, MIN_SIZE, MAX_SIZE, `${where}: h`),
    ...(v.z === undefined ? {} : { z: number(v.z, 0, MAX_LIFT, `${where}: z`) }),
    color: v.color.toLowerCase(),
  };
}

export function parseItems(value: unknown): Item[] {
  if (!Array.isArray(value)) throw new Error('The layout has no list of items.');
  if (value.length > MAX_ITEMS) throw new Error(`A layout can hold at most ${MAX_ITEMS} pieces.`);
  return value.map(parseItem);
}

/** Reads a layout from untrusted data. Throws with a readable message. */
export function parseLayout(value: unknown): Layout {
  const v = (value ?? {}) as Record<string, unknown>;
  if (typeof v.format === 'number' && v.format > LAYOUT_FORMAT) {
    throw new Error('This layout was saved by a newer version of the planner. Update the plugin to open it.');
  }
  const space = parseSpaceName(v.space);
  const walls = parseWalls(v.walls);
  const unusedDoors = parseUnusedDoors(v.unusedDoors);
  return {
    name: parseName(v.name), ...(space && { space }), ...(walls && { walls }), ...(unusedDoors && { unusedDoors }),
    drawnIn: parseFootprint(v.drawnIn), items: parseItems(v.items), deleted: parseItems(v.deleted ?? []),
  };
}

/** A piece named like its model is saved without a name, so renaming the model reaches every layout. */
const itemLine = (i: Item) =>
  JSON.stringify({
    type: i.type, name: i.name === CATALOG[i.type]?.name || i.name === i.type ? undefined : i.name, x: round(i.x), y: round(i.y), rot: round(i.rot),
    w: round(i.w), d: round(i.d), h: round(i.h), z: round(i.z ?? 0) || undefined, color: i.color,
  });

export const formatItems = (items: Item[]) => items.map((i) => `    ${itemLine(i)}`).join(',\n');

/** One line per piece, so moving one piece changes one line in git. */
export function formatLayout(l: Layout): string {
  const items = l.items.length ? `[\n${formatItems(l.items)}\n  ]` : '[]';
  const deleted = l.deleted?.length ? `,\n  "deleted": [\n${formatItems(l.deleted)}\n  ]` : '';
  const space = l.space ? `\n  "space": ${JSON.stringify(l.space)},` : '';
  const walls = l.walls ? `\n  "walls": ${JSON.stringify(l.walls)},` : '';
  const unused = l.unusedDoors?.length ? `\n  "unusedDoors": ${JSON.stringify(l.unusedDoors)},` : '';
  return `{
  "name": ${JSON.stringify(l.name)},${space}${walls}${unused}
  "format": ${LAYOUT_FORMAT},
  "units": "inches",
  "drawnIn": ${JSON.stringify(l.drawnIn)},
  "items": ${items}${deleted}
}
`;
}

/**
 * The server does not know the names of objects that people added, so pieces go by their type between it and the page.
 * These two turn that into the usual name and back.
 */
export const withNames = (items: Item[]) => items.map((i) => (i.name === i.type ? { ...i, name: CATALOG[i.type]?.name ?? i.type } : i));
export const withoutNames = (items: Item[]) => items.map((i) => (i.name === CATALOG[i.type]?.name ? { ...i, name: i.type } : i));
