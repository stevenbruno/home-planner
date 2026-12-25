import type { Point, Rect, Side, WallPaint } from '../types';
import { FIXTURE_HEIGHT, isVertical, type Space, type SpaceFixture, type SpaceOpening, type SpaceRoom, type SpaceWall } from './space';

// Everything the planner needs to know about a home, worked out from its space file.
// Units are inches. x runs right and y runs down as seen from above.

export type Opening = SpaceOpening;
export type Room = SpaceRoom;

export interface Wall extends SpaceWall {
  /** Height of the lowest floor beside it, which it stands on. */
  base: number;
  /** The way out, for the sides with no room behind them. */
  outward: Point;
}

/** Something built in that furniture cannot stand in. */
export interface Fixture {
  name: string;
  rect: Rect;
  /** Height above which things can hang over it. Left out when nothing can. */
  top?: number;
  /** Things can be put on it. */
  surface?: boolean;
  /** Which pieces it is in the way of. Seats slide under a bar's overhang but not into its cabinets. */
  stops?: 'seats' | 'others';
}

export interface Door {
  id: string;
  /** The wall it hangs in. */
  wall: string;
  name: string;
  hinge: Point;
  radius: number;
  /** Plan angles in degrees. 0 points along +x and 90 along +y. */
  closed: number;
  open: number;
  /** The side it swings to. */
  swings: Side;
  opening: Opening;
  /** Height of the floor it swings over. */
  level: number;
  /** Kept shut for good, so nothing needs to stay clear of it. */
  unused?: boolean;
}

/** Rooms that share one measurement of the light. */
export interface Zone {
  rect: Rect;
  exposure: [number, number];
}

export interface Column {
  rect: Rect;
  facing: Side;
  /** The wall it stands against, which it disappears together with. */
  wall?: string;
}

export interface Plan {
  space: Space;
  ceil: number;
  /** Height of the lowest floor. */
  lowest: number;
  /** Extent across the building, for framing and for keeping furniture in range. */
  width: number;
  depth: number;
  paint: WallPaint;
  rooms: Room[];
  walls: Wall[];
  fixtures: Fixture[];
  /** Fixtures that hang on a wall or stand against it, by wall. The rest stand on their own. */
  attached: Map<string, SpaceFixture[]>;
  doors: Door[];
  columns: Column[];
  zones: Zone[];
  /** The way toward the sun, level. */
  sun: Point;
}

export const AWAY: Record<Side, Point> = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] };
const ANGLE: Record<Side, number> = { east: 0, south: 90, west: 180, north: -90 };

/** Every measured zone takes one of the graphics card's few texture slots, and so does every window that casts shadows. */
const MOST_ZONES = 4;
/** Zones this close reach across the wall between them. */
const WALL_GAP = 14;
const USUAL_EXPOSURE: [number, number] = [1.25, 1.5];

const inside = ([x0, y0, x1, y1]: Rect, x: number, y: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const distance = ([x0, y0, x1, y1]: Rect, x: number, y: number) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));
const around = (rects: Rect[]): Rect => [
  Math.min(...rects.map((r) => r[0])), Math.min(...rects.map((r) => r[1])), Math.max(...rects.map((r) => r[2])), Math.max(...rects.map((r) => r[3])),
];
const area = ([x0, y0, x1, y1]: Rect) => (x1 - x0) * (y1 - y0);
export const roomArea = (r: Room) => r.areas.reduce((sum, a) => sum + area(a), 0);

type Rooms = Pick<Plan, 'rooms'>;

/** Where rooms meet, the first one in the file wins. */
export const roomAt = (p: Rooms, x: number, y: number): Room | undefined => p.rooms.find((r) => r.areas.some((a) => inside(a, x, y)));

function nearestRoom(p: Rooms, x: number, y: number): Room {
  let best = p.rooms[0], least = Infinity;
  for (const r of p.rooms) {
    for (const a of r.areas) {
      const d = distance(a, x, y);
      if (d < least) [best, least] = [r, d];
    }
  }
  return best;
}

/** Height of the floor at a point, or of the nearest floor inside walls and outdoors. */
export const floorAt = (p: Rooms, x: number, y: number) => nearestRoom(p, x, y).level;

/** The room new furniture goes to. */
export const mainRoom = (p: Rooms): Room => p.rooms.find((r) => r.main) ?? p.rooms.reduce((a, b) => (roomArea(b) > roomArea(a) ? b : a));

/** The zone at a point, or the nearest one. */
export const zoneAt = (p: Plan, x: number, y: number): number => {
  const off = p.zones.map((z) => distance(z.rect, x, y));
  return off.indexOf(Math.min(...off));
};

/** The rooms along both sides of a wall: before it, at lower coordinates, and after it. */
function beside(p: Rooms, rect: Rect): [Room[], Room[]] {
  const [x0, y0, x1, y1] = rect;
  const vertical = isVertical(rect);
  const look = (at: number) => [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95].flatMap((t) =>
    (vertical ? roomAt(p, at, y0 + (y1 - y0) * t) : roomAt(p, x0 + (x1 - x0) * t, at)) ?? []);
  return vertical ? [look(x0 - 1), look(x1 + 1)] : [look(y0 - 1), look(y1 + 1)];
}

function wallOf(p: Rooms, w: SpaceWall): Wall {
  const [before, after] = beside(p, w.rect);
  const out = Number(!after.length) - Number(!before.length);
  const levels = [...before, ...after].map((r) => r.level);
  return { ...w, base: levels.length ? Math.min(...levels) : 0, outward: isVertical(w.rect) ? [out, 0] : [0, out] };
}

/** The point in the middle of a fixture's back, just behind it. */
function behind({ rect: [x0, y0, x1, y1], facing }: Pick<SpaceFixture, 'rect' | 'facing'>): Point {
  const [dx, dy] = AWAY[facing];
  return [(x0 + x1) / 2 - dx * ((x1 - x0) / 2 + 0.5), (y0 + y1) / 2 - dy * ((y1 - y0) / 2 + 0.5)];
}

const ON_WALLS = new Set<SpaceFixture['kind']>(['uppers', 'microwave', 'column', 'pipe', 'barn-door']);

function wallBehindFixture(walls: SpaceWall[], f: SpaceFixture): string | undefined {
  const [x, y] = behind(f);
  let best: string | undefined, least = 8;
  for (const w of walls) {
    const d = distance(w.rect, x, y);
    if (d < least) [best, least] = [w.id, d];
  }
  return best;
}

/** How far a bar's top reaches past its cabinets when the file does not say. */
export const USUAL_OVERHANG = { front: 10, back: 1, start: 1, end: 1 };

function overhangOf(f: SpaceFixture): Rect {
  const [x0, y0, x1, y1] = f.rect;
  const { front, back, start, end } = f.overhang ?? USUAL_OVERHANG;
  switch (f.facing) {
    case 'east': return [x0 - back, y0 - start, x1 + front, y1 + end];
    case 'west': return [x0 - front, y0 - start, x1 + back, y1 + end];
    case 'south': return [x0 - start, y0 - back, x1 + end, y1 + front];
    case 'north': return [x0 - start, y0 - front, x1 + end, y1 + back];
  }
}

function obstacles(f: SpaceFixture): Fixture[] {
  const { name, rect, kind } = f;
  const top = f.height ?? FIXTURE_HEIGHT[kind];
  switch (kind) {
    case 'uppers': case 'microwave': return [];
    case 'counter': case 'block': return [{ name, rect, top, surface: true }];
    case 'radiator': case 'tub': return [{ name, rect, top }];
    case 'bar': return [
      { name: `${name} counter`, rect: overhangOf(f), top, surface: true, stops: 'others' },
      { name: `${name} cabinets`, rect, top, stops: 'seats' },
    ];
    default: return [{ name, rect }];
  }
}

function doorsOf(p: Rooms, w: Wall, unused: string[]): Door[] {
  const [x0, y0, x1, y1] = w.rect;
  const vertical = isVertical(w.rect);
  return w.openings.filter((o) => o.kind === 'door').flatMap((o) => {
    const swings = o.swings!;
    const face = swings === 'east' ? x1 : swings === 'west' ? x0 : swings === 'south' ? y1 : y0;
    const leaf = (id: string, end: 'from' | 'to', radius: number): Door => {
      const hinge: Point = vertical ? [face, o[end]] : [o[end], face];
      // A shut leaf points along the wall, away from its hinge.
      const closed = vertical ? (end === 'from' ? 90 : -90) : end === 'from' ? 0 : 180;
      let open = ANGLE[swings];
      // The short way around.
      while (open - closed > 180) open -= 360;
      while (open - closed < -180) open += 360;
      const [dx, dy] = AWAY[swings];
      const along = vertical ? [0, end === 'from' ? 1 : -1] : [end === 'from' ? 1 : -1, 0];
      const level = floorAt(p, hinge[0] + dx * 6 + along[0] * radius / 2, hinge[1] + dy * 6 + along[1] * radius / 2);
      return {
        id, wall: w.id, name: o.name!, hinge, radius, closed, open, swings, opening: o, level, ...(unused.includes(o.id!) && { unused: true }),
      };
    };
    const width = o.to - o.from;
    return o.double ? [leaf(`${o.id}-a`, 'from', width / 2), leaf(`${o.id}-b`, 'to', width / 2)] : [leaf(o.id!, o.hinge!, width)];
  });
}

function zonesOf(rooms: Room[]): Zone[] {
  const groups = new Map<string, Room[]>();
  for (const r of rooms) {
    const key = r.light ? `light ${r.light}` : r.id;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const zones = [...groups.values()].map((g): Zone & { size: number } => ({
    rect: around(g.flatMap((r) => r.areas)), exposure: g.find((r) => r.exposure)?.exposure ?? USUAL_EXPOSURE, size: g.reduce((sum, r) => sum + roomArea(r), 0),
  }));
  // Joins the two that make the least extra space until few enough are left.
  while (zones.length > MOST_ZONES) {
    let best: [number, number] = [0, 1], least = Infinity;
    for (let a = 0; a < zones.length; a++) {
      for (let b = a + 1; b < zones.length; b++) {
        const extra = area(around([zones[a].rect, zones[b].rect])) - area(zones[a].rect) - area(zones[b].rect);
        if (extra < least) [best, least] = [[a, b], extra];
      }
    }
    const [b] = zones.splice(best[1], 1);
    const a = zones[best[0]];
    zones[best[0]] = { rect: around([a.rect, b.rect]), exposure: a.size >= b.size ? a.exposure : b.exposure, size: a.size + b.size };
  }
  // The gap where a wall stands belongs to the zone before it, so that doorways are lit too.
  return zones.map(({ rect, exposure }) => {
    const [x0, y0, x1, y1] = rect;
    const reach = (edge: number, start: 0 | 1, cross: 0 | 1, low: number, high: number) => {
      const next = zones.filter(({ rect: o }) => o[start] > edge && o[start] <= edge + WALL_GAP && o[cross] < high && o[cross + 2] > low)
        .map(({ rect: o }) => o[start]);
      return next.length ? Math.max(...next) : edge;
    };
    return { rect: [x0, y0, reach(x1, 0, 1, y0, y1), reach(y1, 1, 0, x0, x1)], exposure };
  });
}

/** The side with the most glass, a little to one side so that the light falls at an angle. */
function sunnySide(walls: Wall[]): Point {
  const glass = new Map<string, number>();
  for (const w of walls) {
    for (const o of w.openings) if (o.kind === 'window') glass.set(w.outward.join(), (glass.get(w.outward.join()) ?? 0) + (o.to - o.from) * (o.top - o.sill));
  }
  const [side = '1,0'] = [...glass].filter(([k]) => k !== '0,0').sort((a, b) => b[1] - a[1])[0] ?? [];
  const [x, y] = side.split(',').map(Number);
  return x ? [x, 0.34] : [0.34, y];
}

export function plan(space: Space, paint: WallPaint = {}, unusedDoors: string[] = []): Plan {
  const { rooms } = space;
  const walls = space.walls.map((w) => wallOf({ rooms }, w));
  const [, , width, depth] = around(rooms.flatMap((r) => r.areas));
  const attached = new Map<string, SpaceFixture[]>();
  const columns: Column[] = [];
  for (const f of space.fixtures) {
    const wall = ON_WALLS.has(f.kind) ? wallBehindFixture(space.walls, f) : undefined;
    if (wall) attached.set(wall, [...(attached.get(wall) ?? []), f]);
    if (f.kind === 'column') columns.push({ rect: f.rect, facing: f.facing, wall });
  }
  return {
    space, ceil: space.ceiling, lowest: Math.min(...rooms.map((r) => r.level)), width, depth, rooms, walls, attached, columns,
    paint: { ...Object.fromEntries(rooms.flatMap((r) => (r.wallColor ? [[r.id, r.wallColor]] : []))), ...paint },
    fixtures: space.fixtures.flatMap(obstacles), doors: walls.flatMap((w) => doorsOf({ rooms }, w, unusedDoors)),
    zones: zonesOf(rooms), sun: space.sun ?? sunnySide(walls),
  };
}

/** Wall footprints with doorways cut out. Windows stay solid. */
export function solidWalls(p: { walls: Pick<Wall, 'rect' | 'openings'>[] }): Rect[] {
  return p.walls.flatMap(({ rect, openings }) => {
    const [x0, y0, x1, y1] = rect;
    const vertical = isVertical(rect);
    const spans: Point[] = [];
    let at = vertical ? y0 : x0;
    for (const o of openings) {
      if (o.kind === 'window') continue;
      spans.push([at, o.from]);
      at = o.to;
    }
    spans.push([at, vertical ? y1 : x1]);
    return spans
      .filter(([a, b]) => b > a)
      .map(([a, b]): Rect => (vertical ? [x0, a, x1, b] : [a, y0, b, y1]));
  });
}
