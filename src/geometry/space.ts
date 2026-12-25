import type { Footprint, Rect, Side } from '../types';

// A home as data. Units are inches. x runs right and y runs down as seen from above, and the rooms start at 0, 0.
// skills/create-home/format.md describes every field for the people and agents who write these files: keep it in step.

export const SPACE_FORMAT = 1;

export type FloorKind = 'planks' | 'tile' | 'carpet' | 'concrete';

export interface SpaceRoom {
  id: string;
  name: string;
  /** One rectangle, or several for an L-shaped room. */
  areas: Rect[];
  floor: FloorKind;
  /** Tints the floor. */
  floorColor?: string;
  wallColor?: string;
  /** Floor height above or below the main floor. */
  level: number;
  baseboard: boolean;
  /** Where new furniture goes when nobody is standing anywhere. */
  main?: boolean;
  /** Rooms with the same word here share one measurement of the light. */
  light?: string;
  /** How far eyes adjust at eye level, by day and by night. */
  exposure?: [number, number];
  /** Ceiling lights. Left out for an even spread, empty for none. */
  downlights?: [number, number][];
}

export interface SpaceOpening {
  kind: 'window' | 'door' | 'open';
  /** Range along the wall: x for a wall that runs across, y for one that runs down. */
  from: number;
  to: number;
  sill: number;
  top: number;
  /** Doors only, from here on. */
  id?: string;
  name?: string;
  /** The end of the opening the hinges are on. */
  hinge?: 'from' | 'to';
  /** The side of the wall the leaf swings to. */
  swings?: Side;
  /** Two leaves that meet in the middle. */
  double?: boolean;
  /** Stands open and has a peephole. */
  entrance?: boolean;
  style?: 'flat' | 'panel';
  /** Windows only: height of the bar across it, and how much more light than usual it lets in. */
  rail?: number;
  light?: number;
}

export interface SpaceWall {
  id: string;
  rect: Rect;
  openings: SpaceOpening[];
  /** Never cut low in the 3D view. */
  whole?: boolean;
  /** Open shelving in place of a solid wall. */
  shelving?: boolean;
}

export const FIXTURE_KINDS = [
  'counter', 'uppers', 'stove', 'microwave', 'fridge', 'bar', 'radiator', 'pipe', 'column', 'barn-door',
  'shower', 'tub', 'toilet', 'basin', 'stairs', 'block', 'blocked',
] as const;
export type FixtureKind = (typeof FIXTURE_KINDS)[number];

export interface SpaceFixture {
  id: string;
  kind: FixtureKind;
  name: string;
  rect: Rect;
  /** The way its front faces. */
  facing: Side;
  height?: number;
  /** Underside, for things on a wall. */
  bottom?: number;
  color?: string;
  /** counter: a stack of drawers at one end. */
  drawers?: boolean;
  /** counter: where the middle of the sink is, as a share of the way from its low-coordinate end. */
  sink?: number;
  /** bar: how far the top reaches past the cabinets. start and end are its low- and high-coordinate ends. */
  overhang?: { front: number; back: number; start: number; end: number };
}

export interface Space {
  name: string;
  ceiling: number;
  /** The way toward the sun. Left out for the side with the most windows. */
  sun?: [number, number];
  rooms: SpaceRoom[];
  walls: SpaceWall[];
  fixtures: SpaceFixture[];
}

/** The usual height of each kind, where it has one. */
export const FIXTURE_HEIGHT: Partial<Record<FixtureKind, number>> = {
  counter: 36, bar: 36, stove: 37, fridge: 66, radiator: 24, shower: 72, tub: 22, toilet: 30, basin: 33, stairs: 96, block: 36, microwave: 16,
};

/** Largest home that can be drawn, in inches. */
const LIMIT = 1500;
const SIDES: Side[] = ['north', 'east', 'south', 'west'];
const FLOORS: FloorKind[] = ['planks', 'tile', 'carpet', 'concrete'];

export const isVertical = ([x0, y0, x1, y1]: Rect) => y1 - y0 > x1 - x0;
/** Names used inside a space file. They start with a letter, so that JSON keeps their order. */
const partId = /^[a-z][a-z0-9-]{0,59}$/i;

type Fields = Record<string, unknown>;

/** Reads a space from untrusted data. Throws with every problem that keeps it from being drawn. */
export function parseSpace(value: unknown): Space {
  const problems: string[] = [];
  const v = (value && typeof value === 'object' ? value : {}) as Fields;
  const fail = (text: string) => { problems.push(text); };

  const num = (from: Fields, key: string, where: string, low: number, high: number, usual?: number): number => {
    const n = from[key] ?? usual;
    if (typeof n === 'number' && n >= low && n <= high) return n;
    fail(`${where}: ${key} must be a number from ${low} to ${high}.`);
    return low;
  };
  const maybe = (from: Fields, key: string, where: string, low: number, high: number) =>
    (from[key] === undefined ? undefined : num(from, key, where, low, high));
  const text = (from: Fields, key: string, where: string, usual?: string): string => {
    const s = from[key] ?? usual;
    if (typeof s === 'string' && s.trim() && s.length <= 60) return s.trim();
    fail(`${where} needs a ${key} of 1–60 characters.`);
    return '?';
  };
  const one = <T extends string>(from: Fields, key: string, where: string, all: readonly T[], usual?: T): T => {
    const s = from[key] ?? usual;
    if (all.includes(s as T)) return s as T;
    fail(`${where}: ${key} must be one of ${all.join(', ')}.`);
    return all[0];
  };
  const color = (from: Fields, key: string, where: string): string | undefined => {
    const c = from[key];
    if (c === undefined) return undefined;
    if (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) return c.toLowerCase();
    fail(`${where}: ${key} must be a color like #8b8f93.`);
  };
  const flag = (from: Fields, key: string, where: string): true | undefined => {
    if (from[key] === undefined || from[key] === false) return undefined;
    if (from[key] !== true) fail(`${where}: ${key} must be true or false.`);
    return true;
  };
  const rect = (r: unknown, where: string): Rect => {
    if (Array.isArray(r) && r.length === 4 && r.every((n) => typeof n === 'number' && Math.abs(n) <= LIMIT) && r[2] > r[0] && r[3] > r[1]) return r as Rect;
    fail(`${where} must be [x0, y0, x1, y1] in inches, with x1 > x0 and y1 > y0.`);
    return [0, 0, 1, 1];
  };
  const list = (from: Fields, key: string, where: string, most: number): Fields[] => {
    const l = from[key] ?? [];
    if (Array.isArray(l) && l.length <= most && l.every((o) => o && typeof o === 'object')) return l as Fields[];
    fail(`${where}: ${key} must be a list of at most ${most}.`);
    return [];
  };
  const ids = new Set<string>();
  const id = (from: Fields, where: string, scope: string): string => {
    const s = from.id;
    if (typeof s !== 'string' || !partId.test(s)) {
      fail(`${where} needs an id of letters, digits and dashes that starts with a letter.`);
      return where;
    }
    if (ids.has(scope + s)) fail(`Two ${scope}s have the id "${s}".`);
    ids.add(scope + s);
    return s;
  };
  /** Leaves out what is not set, so that files and comparisons stay small. */
  const tidy = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, x]) => x !== undefined)) as T;

  if (typeof v.format === 'number' && v.format > SPACE_FORMAT) throw new Error('This home was saved by a newer version of the planner. Update the plugin to open it.');
  if (v.format !== SPACE_FORMAT) fail(`format must be ${SPACE_FORMAT}.`);
  if (v.units !== undefined && v.units !== 'inches') fail('units must be "inches".');

  const rooms = list(v, 'rooms', 'The space', 40).map((r, k): SpaceRoom => {
    const where = `Room ${typeof r.id === 'string' ? `"${r.id}"` : k + 1}`;
    const areas = Array.isArray(r.areas) && r.areas.length ? r.areas : [undefined];
    const points = r.downlights;
    if (points !== undefined && !(Array.isArray(points) && points.length <= 40 &&
      points.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)))) fail(`${where}: downlights must be a list of [x, y].`);
    const seen = r.exposure;
    if (seen !== undefined && !(Array.isArray(seen) && seen.length === 2 && seen.every((n) => n > 0.2 && n < 5))) {
      fail(`${where}: exposure must be [day, night], each from 0.2 to 5.`);
    }
    return tidy({
      id: id(r, where, 'room'), name: text(r, 'name', where), areas: areas.map((a) => rect(a, `${where}: each of its areas`)),
      floor: one(r, 'floor', where, FLOORS, 'planks'), floorColor: color(r, 'floorColor', where), wallColor: color(r, 'wallColor', where),
      level: num(r, 'level', where, -48, 48, 0), baseboard: r.baseboard !== false, main: flag(r, 'main', where),
      light: r.light === undefined ? undefined : text(r, 'light', where), exposure: seen as [number, number] | undefined,
      downlights: points as [number, number][] | undefined,
    });
  });
  if (!rooms.length) fail('The space needs at least one room.');

  const ceiling = num(v, 'ceiling', 'The space', 60, 240);
  const walls = list(v, 'walls', 'The space', 120).map((w, k): SpaceWall => {
    const where = `Wall ${typeof w.id === 'string' ? `"${w.id}"` : k + 1}`;
    const box = rect(w.rect, `${where}: rect`);
    const vertical = isVertical(box);
    const [low, high] = vertical ? [box[1], box[3]] : [box[0], box[2]];
    const openings = list(w, 'openings', where, 20).map((o, n): SpaceOpening => {
      const kind = one(o, 'kind', `${where}, opening ${n + 1}`, ['window', 'door', 'open']);
      const at = `${where}, ${kind} ${typeof o.id === 'string' ? `"${o.id}"` : n + 1}`;
      const isDoor = kind === 'door';
      const from = num(o, 'from', at, low, high);
      const to = num(o, 'to', at, low, high);
      if (to - from < 4) fail(`${at} must be at least 4 inches wide, with to greater than from.`);
      const sill = num(o, 'sill', at, 0, 120, kind === 'window' ? 30 : 0);
      const top = num(o, 'top', at, 12, 240, kind === 'window' ? Math.min(84, ceiling - 6) : 80);
      if (top - sill < 6) fail(`${at}: top must be above sill.`);
      const swings = isDoor ? one(o, 'swings', at, SIDES) : undefined;
      if (swings && vertical !== (swings === 'east' || swings === 'west')) {
        fail(`${at} is in a wall that runs ${vertical ? 'down' : 'across'}, so it must swing ${vertical ? 'east or west' : 'north or south'}.`);
      }
      return tidy({
        kind, from, to, sill, top,
        ...(isDoor && {
          id: id(o, at, 'door'), name: text(o, 'name', at, 'door'), hinge: one<'from' | 'to'>(o, 'hinge', at, ['from', 'to'], 'from'), swings,
          double: flag(o, 'double', at), entrance: flag(o, 'entrance', at), style: one(o, 'style', at, ['flat', 'panel'], 'flat'),
        }),
        ...(kind === 'window' && { rail: maybe(o, 'rail', at, sill, top), light: maybe(o, 'light', at, 0, 3) }),
      } as SpaceOpening);
    }).sort((a, b) => a.from - b.from);
    openings.forEach((o, n) => {
      if (n && o.from < openings[n - 1].to) fail(`${where} has openings that overlap at ${o.from}.`);
    });
    const shelving = flag(w, 'shelving', where);
    if (shelving && (openings.length !== 1 || Math.abs(high - openings[0].to - 3) > 0.5 || openings[0].from - low < 24)) {
      fail(`${where} is shelving, so it needs exactly one opening, 3 inches from its end and at least 24 from its start.`);
    }
    return tidy({ id: id(w, where, 'wall'), rect: box, openings, whole: flag(w, 'whole', where), shelving });
  });

  const fixtures = list(v, 'fixtures', 'The space', 120).map((f, k): SpaceFixture => {
    const where = `Fixture ${typeof f.id === 'string' ? `"${f.id}"` : k + 1}`;
    const kind = one(f, 'kind', where, FIXTURE_KINDS);
    const o = f.overhang as Fields | undefined;
    return tidy({
      id: id(f, where, 'fixture'), kind, name: text(f, 'name', where, kind), rect: rect(f.rect, `${where}: rect`),
      facing: one(f, 'facing', where, SIDES, 'south'), height: maybe(f, 'height', where, 1, 240), bottom: maybe(f, 'bottom', where, 0, 200),
      color: color(f, 'color', where), drawers: flag(f, 'drawers', where), sink: maybe(f, 'sink', where, 0, 1),
      overhang: o && typeof o === 'object' ? {
        front: num(o, 'front', where, 0, 30, 0), back: num(o, 'back', where, 0, 30, 0), start: num(o, 'start', where, 0, 30, 0), end: num(o, 'end', where, 0, 30, 0),
      } : undefined,
    });
  });

  const sun = v.sun;
  if (sun !== undefined && !(Array.isArray(sun) && sun.length === 2 && sun.every(Number.isFinite) && Math.hypot(sun[0], sun[1]) > 0)) {
    fail('sun must be [x, y], pointing the way the sun is.');
  }
  if (rooms.length && !problems.length) {
    const all = rooms.flatMap((r) => r.areas);
    const [left, top] = [Math.min(...all.map((a) => a[0])), Math.min(...all.map((a) => a[1]))];
    if (left || top) fail(`The rooms must start at x = 0 and y = 0, but start at ${left}, ${top}. Shift everything.`);
  }
  if (problems.length) throw new Error(problems.slice(0, 12).join(' '));
  return tidy({ name: text(v, 'name', 'The space'), ceiling, sun: sun as [number, number] | undefined, rooms, walls, fixtures });
}

export const footprintOf = (s: Space): Footprint => ({
  rooms: Object.fromEntries(s.rooms.map((r) => [r.id, r.areas])),
  columns: Object.fromEntries(s.fixtures.filter((f) => f.kind === 'column').map(({ id, rect, facing }) => [id, { rect, facing }])),
});

/** Reads the rooms a layout was drawn in. */
export function parseFootprint(value: unknown): Footprint {
  const v = (value ?? {}) as { rooms?: unknown; columns?: unknown };
  const isRect = (r: unknown): r is Rect => Array.isArray(r) && r.length === 4 && r.every(Number.isFinite);
  const rooms = Object.entries(v.rooms ?? {});
  const columns = Object.entries(v.columns ?? {}) as [string, { rect?: unknown; facing?: unknown }][];
  if (!rooms.length || rooms.some(([, a]) => !Array.isArray(a) || !a.every(isRect)) ||
    columns.some(([, c]) => !isRect(c?.rect) || !SIDES.includes(c.facing as Side))) {
    throw new Error('drawnIn must hold the rooms the layout was drawn in. Copy it from another layout of this home.');
  }
  return { rooms: Object.fromEntries(rooms), columns: Object.fromEntries(columns.map(([k, { rect, facing }]) => [k, { rect, facing }])) } as Footprint;
}
