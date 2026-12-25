import type { Item, Point } from '../types';
import { holdsThings } from '../furniture/catalog';
import { floorAt, type Plan } from './plan';
import type { Ray } from './hang';

/** Something with a flat top, as a box standing on the floor or hanging above it. */
type Block = Pick<Item, 'x' | 'y' | 'w' | 'd' | 'h' | 'rot' | 'z'>;

const blocks = (p: Plan, items: readonly Item[]): Block[] => [
  ...items.filter(holdsThings),
  ...p.fixtures.filter((f) => f.surface).map(({ rect: [x0, y0, x1, y1], top }) =>
    ({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, d: y1 - y0, h: top!, rot: 0 })),
];

const topOf = (b: Block) => Math.round(((b.z ?? 0) + b.h) * 100) / 100;

/** A direction in the room as seen from a turned block: along its width, then its depth. */
const inward = (b: Block, x: number, y: number): Point => {
  const a = b.rot * Math.PI / 180;
  return [x * Math.cos(a) + y * Math.sin(a), y * Math.cos(a) - x * Math.sin(a)];
};

/** Whether a piece stands on top of furniture or a counter. */
export const isOnTop = (p: Plan, items: readonly Item[], item: Item) =>
  blocks(p, items).some((b) => {
    const [u, v] = inward(b, item.x - b.x, item.y - b.y);
    return Math.abs((item.z ?? 0) - topOf(b)) < 0.05 && Math.abs(u) <= b.w / 2 && Math.abs(v) <= b.d / 2;
  });

/**
 * Where a small piece stands on the first furniture or counter a ray meets, and how far along the ray that is. Meeting its
 * side counts too, since a tall top is hard to see from eye level. The piece stays clear of the edges when there is room.
 */
export function topUnderRay(p: Plan, items: readonly Item[], item: Item, { origin: o, direction: d }: Ray) {
  let found: { x: number; y: number; z: number; distance: number } | null = null;
  for (const b of blocks(p, items)) {
    const floor = floorAt(p, b.x, b.y);
    const [ou, ov] = inward(b, o.x - b.x, o.z - b.y);
    const [du, dv] = inward(b, d.x, d.z);
    let [near, far] = [0, Infinity];
    for (const [from, step, low, high] of [
      [ou, du, -b.w / 2, b.w / 2], [ov, dv, -b.d / 2, b.d / 2], [o.y, d.y, floor + (b.z ?? 0), floor + topOf(b)],
    ]) {
      if (Math.abs(step) < 1e-9) {
        if (from < low || from > high) far = -1;
        continue;
      }
      const [a, c] = [(low - from) / step, (high - from) / step];
      near = Math.max(near, Math.min(a, c));
      far = Math.min(far, Math.max(a, c));
    }
    if (near <= 0 || near > far || near >= (found?.distance ?? Infinity)) continue;
    if (topOf(b) + item.h > p.ceil) continue;
    // Half of what the piece covers along the block's width and depth.
    const turn = (item.rot - b.rot) * Math.PI / 180;
    const [c, s] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
    const keep = (v: number, size: number, covers: number) => {
      const room = Math.max(0, (size - covers) / 2);
      return Math.max(-room, Math.min(room, v));
    };
    const u = keep(ou + du * near, b.w, item.w * c + item.d * s);
    const v = keep(ov + dv * near, b.d, item.w * s + item.d * c);
    const a = b.rot * Math.PI / 180;
    const tidy = (n: number) => Math.round(n * 10) / 10;
    found = {
      x: tidy(b.x + u * Math.cos(a) - v * Math.sin(a)), y: tidy(b.y + u * Math.sin(a) + v * Math.cos(a)), z: topOf(b), distance: near,
    };
  }
  return found;
}
