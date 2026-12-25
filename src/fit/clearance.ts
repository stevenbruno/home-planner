import type { Item, Rect } from '../types';
import { roleOf } from '../furniture/catalog';
import { solidWalls, type Plan } from '../geometry/plan';
import { bounds, sameLevel } from '../geometry/shapes';

export interface Clearance {
  box: Rect;
  /** Distance to the nearest obstacle, or Infinity when nothing is in the way. */
  west: number;
  north: number;
  east: number;
  south: number;
}

export function clearance(p: Plan, items: Item[], index: number): Clearance {
  const item = items[index];
  const box = bounds(item);
  const [x0, y0, x1, y1] = box;
  const obstacles: Rect[] = [
    ...solidWalls(p),
    ...p.fixtures.filter((f) => (item.z ?? 0) < (f.top ?? Infinity)).map((f) => f.rect),
    ...items.filter((o, k) => k !== index && roleOf(o) !== 'rug' && sameLevel(item, o)).map(bounds),
  ];
  const out: Clearance = { box, west: Infinity, north: Infinity, east: Infinity, south: Infinity };
  for (const [a0, b0, a1, b1] of obstacles) {
    if (b0 < y1 - 1 && b1 > y0 + 1) {
      if (a1 <= x0 + 1) out.west = Math.min(out.west, x0 - a1);
      if (a0 >= x1 - 1) out.east = Math.min(out.east, a0 - x1);
    }
    if (a0 < x1 - 1 && a1 > x0 + 1) {
      if (b1 <= y0 + 1) out.north = Math.min(out.north, y0 - b1);
      if (b0 >= y1 - 1) out.south = Math.min(out.south, b0 - y1);
    }
  }
  return out;
}
