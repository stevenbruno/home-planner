import type { Item, Point } from '../types';
import { liesOn, roleOf, standsOnShelf } from '../furniture/catalog';
import { solidWalls, type Door, type Plan } from '../geometry/plan';
import { corners, overlaps, rectCorners, sameLevel, sector } from '../geometry/shapes';

export interface Issue {
  text: string;
  /** Indexes of the pieces involved. The first is the one to select. */
  items: number[];
  door?: Door['id'];
}

/** Doors swing clear beneath anything mounted higher than this. */
const DOOR_TOP = 80;

function mayTuck(a: Item, b: Item): boolean {
  const [ra, rb] = [roleOf(a), roleOf(b)];
  return (ra === 'seat' && rb === 'top') || (ra === 'top' && rb === 'seat');
}

// Near the base of an elevated plant, only the pot can hit nearby furniture.
// Its widest radius is 36% of the plant width, matching the model.
function contactShape(item: Item, other: Item, footprint: Point[]) {
  if (item.type !== 'plant' || (other.z ?? 0) + other.h > (item.z ?? 0) + item.h * 0.35) return footprint;
  return corners({ ...item, w: item.w * 0.72, d: item.w * 0.72 });
}

/** Every reason the layout does not work. An empty list means it all fits and all doors open. */
export function checkFit(p: Plan, items: Item[], firstOnly = false): Issue[] {
  const issues: Issue[] = [];
  const walls = solidWalls(p).map(rectCorners);
  const shapes = items.map(corners);

  const checked = firstOnly ? items.slice(0, 1) : items;
  checked.forEach((item, k) => {
    if (roleOf(item) === 'rug') return;
    const shape = shapes[k];
    const lift = item.z ?? 0;

    if (lift + item.h > p.ceil) {
      issues.push({ text: `${item.name} does not fit under the ceiling`, items: [k] });
    }

    if (walls.some((w) => overlaps(shape, w))) {
      issues.push({ text: `${item.name} runs into a wall`, items: [k] });
    } else if (!p.rooms.some((r) => r.areas.some(([x0, y0, x1, y1]) =>
      item.x > x0 - 5 && item.x < x1 + 5 && item.y > y0 - 5 && item.y < y1 + 5))) {
      issues.push({ text: `${item.name} is outside the home`, items: [k] });
    }

    const kind = roleOf(item) === 'seat' ? 'seats' : 'others';
    for (const f of p.fixtures) {
      if ((f.stops ?? kind) === kind && lift < (f.top ?? Infinity) && overlaps(shape, rectCorners(f.rect))) {
        issues.push({ text: `${item.name} overlaps the ${f.name}`, items: [k] });
      }
    }

    for (const d of p.doors) {
      if (!d.unused && lift < DOOR_TOP && overlaps(shape, sector(d.hinge, d.radius, d.closed, d.open))) {
        issues.push({ text: `${item.name} blocks the ${d.name}`, items: [k], door: d.id });
      }
    }

    for (let j = k + 1; j < items.length; j++) {
      const other = items[j];
      if (roleOf(other) === 'rug' || mayTuck(item, other) || liesOn(item, other)) continue;
      if (standsOnShelf(item, other) || standsOnShelf(other, item)) continue;
      if (sameLevel(item, other) && overlaps(contactShape(item, other, shape), contactShape(other, item, shapes[j]))) {
        issues.push({ text: `${item.name} overlaps the ${other.name}`, items: [k, j] });
      }
    }
  });
  return issues;
}
