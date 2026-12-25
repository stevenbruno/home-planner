import type { Item, Point, Rect } from '../types';
import { floorAt, roomAt, solidWalls, type Plan } from './plan';

/** One side of a wall that a picture can hang on, facing (nx, ny). */
interface Face {
  /** True when the wall runs along y. */
  vertical: boolean;
  /** Where the face is, across the wall. */
  at: number;
  from: number;
  to: number;
  nx: number;
  ny: number;
  /** Open shelving hides what is behind it, but nothing hangs on it. */
  shelves?: boolean;
}

export interface Ray {
  origin: { x: number; y: number; z: number };
  direction: { x: number; y: number; z: number };
}

export type Hung = Pick<Item, 'x' | 'y' | 'rot' | 'z'>;

const solids = (p: Plan): Rect[] => [...solidWalls(p), ...p.columns.map((c) => c.rect)];

function faces(p: Plan): Face[] {
  const out: Face[] = [];
  const add = ([x0, y0, x1, y1]: Rect, vertical: boolean) => {
    if (vertical) {
      out.push({ vertical, at: x0, from: y0, to: y1, nx: -1, ny: 0 }, { vertical, at: x1, from: y0, to: y1, nx: 1, ny: 0 });
    } else {
      out.push({ vertical, at: y0, from: x0, to: x1, nx: 0, ny: -1 }, { vertical, at: y1, from: x0, to: x1, nx: 0, ny: 1 });
    }
  };
  for (const wall of p.walls) {
    const first = out.length;
    for (const rect of solidWalls({ walls: [wall] })) add(rect, rect[3] - rect[1] > rect[2] - rect[0]);
    if (wall.shelving) for (const f of out.slice(first)) f.shelves = true;
  }
  for (const { rect, facing } of p.columns) add(rect, facing === 'east' || facing === 'west');
  return out;
}

/** The clear stretch of a face around a point on it, or null when something solid or no room is in front. */
function stretch(p: Plan, f: Face, along: number): Point | null {
  if (along < f.from || along > f.to) return null;
  const front = f.at + (f.nx + f.ny) * 0.7;
  if (!roomAt(p, f.vertical ? front : along, f.vertical ? along : front)) return null;
  let [low, high] = [f.from, f.to];
  for (const [x0, y0, x1, y1] of solids(p)) {
    const [a0, a1, c0, c1] = f.vertical ? [y0, y1, x0, x1] : [x0, x1, y0, y1];
    if (front < c0 || front > c1) continue;
    if (a1 <= along) low = Math.max(low, a1);
    else if (a0 >= along) high = Math.min(high, a0);
    else return null;
  }
  return [low, high];
}

const fits = (item: Item, [low, high]: Point) => high - low >= item.w;

/** Hangs a picture flat on a face, kept between its corners and between floor and ceiling. */
function hang(p: Plan, item: Item, f: Face, [low, high]: Point, along: number, z: number): Hung {
  const half = item.w / 2;
  const middle = Math.max(low + half, Math.min(high - half, Math.round(along)));
  const out = f.at + (f.nx + f.ny) * item.d / 2;
  const height = Math.max(0, Math.min(p.ceil - item.h, Math.round(z)));
  return {
    x: f.vertical ? out : middle,
    y: f.vertical ? middle : out,
    rot: f.vertical ? (f.nx > 0 ? 270 : 90) : f.ny > 0 ? 0 : 180,
    z: height || undefined,
  };
}

/** How far right of its middle and above its underside a picture was grabbed. */
export interface Grip {
  right: number;
  up: number;
}

/** Hangs a picture where a ray first meets the room side of a wall, if that wall is wide enough. z is up in the item, y in the ray. */
export function hangUnderRay(p: Plan, item: Item, { origin: o, direction: d }: Ray, grip: Grip): Hung | null {
  let nearest = Infinity;
  let found: Hung | null = null;
  for (const f of faces(p)) {
    const toward = d.x * f.nx + d.z * f.ny;
    if (toward > -1e-6) continue; // seen from behind, or edge on
    const t = (f.at - (f.vertical ? o.x : o.z)) / (f.vertical ? d.x : d.z);
    if (t <= 0 || t >= nearest) continue;
    const [x, y, up] = [o.x + d.x * t, o.z + d.z * t, o.y + d.y * t];
    const floor = floorAt(p, x + f.nx, y + f.ny);
    if (up < floor || up > p.ceil) continue;
    const along = f.vertical ? y : x;
    const span = stretch(p, f, along);
    if (!span) continue;
    nearest = t;
    found = null;
    if (f.shelves || !fits(item, span)) continue; // this wall is in the way of any behind it
    // Facing the wall, right is +x on the north side of a room and turns clockwise from there.
    const right = f.vertical ? -f.nx : f.ny;
    found = hang(p, item, f, span, along - grip.right * right, up - floor - grip.up);
  }
  return found;
}

/** Hangs a picture on the wall closest to a point on the floor, at the height it already has. */
export function hangNear(p: Plan, item: Item, x: number, y: number): Hung | null {
  let nearest = Infinity;
  let found: Hung | null = null;
  for (const f of faces(p)) {
    if (f.shelves) continue;
    const along = f.vertical ? y : x;
    const distance = Math.abs((f.vertical ? x : y) - f.at);
    if (distance >= nearest) continue;
    const span = stretch(p, f, along);
    if (!span || !fits(item, span)) continue;
    nearest = distance;
    found = hang(p, item, f, span, along, item.z ?? 0);
  }
  return found;
}

/** The wall a picture hangs on, so that it can disappear together with it. */
export function wallBehind(p: Plan, item: Item): string | undefined {
  const angle = item.rot * Math.PI / 180;
  const back = item.d / 2 + 1;
  const [x, y] = [item.x + Math.sin(angle) * back, item.y - Math.cos(angle) * back];
  const inside = ([x0, y0, x1, y1]: Rect) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  return p.columns.find((c) => inside(c.rect))?.wall ?? p.walls.find((w) => inside(w.rect))?.id;
}
