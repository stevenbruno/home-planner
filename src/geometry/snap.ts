import type { Item, Point } from '../types';
import { roomAt, solidWalls, type Plan } from './plan';
import { bounds } from './shapes';

export const SNAP_DISTANCE = 4;

interface Faces {
  west?: number;
  north?: number;
  east?: number;
  south?: number;
}

/** How much of a piece must be in line with a wall for that wall to count. */
const IN_LINE = 1;

/** Everything a piece can stand against. Doors count as wall, but open passages do not. */
const blocks = (p: Plan) => [
  ...solidWalls({ walls: p.walls.map((w) => ({ rect: w.rect, openings: w.openings.filter((o) => o.kind === 'open') })) }),
  ...p.columns.map((c) => c.rect),
];

/** The nearest wall face each way from the middle of a piece. */
function wallFaces(p: Plan, item: Item): Faces {
  const area = roomAt(p, item.x, item.y)?.areas.find(([a, b, c, d]) => item.x >= a && item.x <= c && item.y >= b && item.y <= d);
  if (!area) return {};
  // Where the piece sticks out of the room, it is in line with walls that belong to the next one.
  const [left, top, right, bottom] = bounds(item);
  const [x0, y0, x1, y1] = [Math.max(left, area[0]), Math.max(top, area[1]), Math.min(right, area[2]), Math.min(bottom, area[3])];
  const f: Faces = {};
  for (const [a, b, c, d] of blocks(p)) {
    if (Math.min(d, y1) - Math.max(b, y0) > IN_LINE) {
      if (c <= item.x) f.west = Math.max(f.west ?? c, c);
      if (a >= item.x) f.east = Math.min(f.east ?? a, a);
    }
    if (Math.min(c, x1) - Math.max(a, x0) > IN_LINE) {
      if (d <= item.y) f.north = Math.max(f.north ?? d, d);
      if (b >= item.y) f.south = Math.min(f.south ?? b, b);
    }
  }
  return f;
}

/** Where the piece's center should go so that it sits flush with any wall within reach. */
export function snapToWalls(p: Plan, item: Item): Point {
  const [x0, y0, x1, y1] = bounds(item);
  const f = wallFaces(p, item);
  const shift = (low: number, lowFace: number | undefined, high: number, highFace: number | undefined) => {
    if (lowFace !== undefined && Math.abs(low - lowFace) < SNAP_DISTANCE) return lowFace - low;
    if (highFace !== undefined && Math.abs(high - highFace) < SNAP_DISTANCE) return highFace - high;
    return 0;
  };
  return [item.x + shift(x0, f.west, x1, f.east), item.y + shift(y0, f.north, y1, f.south)];
}

/** Where the piece's center should go so that it does not reach into the walls of the room it is in. */
export function keepInside(p: Plan, item: Item): Point {
  const [x0, y0, x1, y1] = bounds(item);
  const f = wallFaces(p, item);
  const shift = (low: number, lowFace = -Infinity, high: number, highFace = Infinity) =>
    // A piece too big for the room meets one wall and sticks out past the other.
    low < lowFace ? lowFace - low : high > highFace ? highFace - high : 0;
  return [item.x + shift(x0, f.west, x1, f.east), item.y + shift(y0, f.north, y1, f.south)];
}
