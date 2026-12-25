import type { Item } from '../types';
import type { Plan, Room } from '../geometry/plan';
import { bounds } from '../geometry/shapes';
import { checkFit } from './check';

/** Try the center first, then nearby spots. Keep oversized pieces selectable for manual fitting. */
export function place(p: Plan, items: Item[], item: Item, room: Room): Item {
  const [left, top, right, bottom] = room.areas.reduce((a, b) => ((b[2] - b[0]) * (b[3] - b[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? b : a));
  const x = Math.round((left + right) / 2);
  const y = Math.round((top + bottom) / 2);
  const candidate = { ...item, x, y };
  const [, , halfWidth, halfDepth] = bounds({ ...item, x: 0, y: 0 });
  const positions: [number, number][] = [];
  for (let a = left + halfWidth; a <= right - halfWidth; a += 6) {
    for (let b = top + halfDepth; b <= bottom - halfDepth; b += 6) positions.push([a, b]);
  }
  const distance = ([a, b]: [number, number]) => Math.hypot(a - x, b - y);
  positions.sort((a, b) => distance(a) - distance(b));
  if (item.z) positions.sort((a, b) => a[1] - b[1]);
  for (const [a, b] of positions.slice(0, 300)) {
    const piece = { ...candidate, x: a, y: b };
    if (!checkFit(p, [piece, ...items], true).length) return piece;
  }
  return candidate;
}
