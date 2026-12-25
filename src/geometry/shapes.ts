import type { Item, Point, Rect } from '../types';

const RAD = Math.PI / 180;

type Footprint = Pick<Item, 'x' | 'y' | 'w' | 'd' | 'rot'>;

export function corners(i: Footprint): Point[] {
  const c = Math.cos(i.rot * RAD);
  const s = Math.sin(i.rot * RAD);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]): Point => {
    const x = (u * i.w) / 2;
    const y = (v * i.d) / 2;
    return [i.x + x * c - y * s, i.y + x * s + y * c];
  });
}

/** Axis-aligned box around a piece as it is rotated. */
export function bounds(i: Footprint): Rect {
  const c = corners(i);
  const xs = c.map((p) => p[0]);
  const ys = c.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

export const rectCorners = ([x0, y0, x1, y1]: Rect): Point[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

type Standing = Pick<Item, 'z' | 'h'>;

/** Whether two pieces share any height, so that one cannot pass over the other. */
export const sameLevel = (a: Standing, b: Standing) =>
  (a.z ?? 0) < (b.z ?? 0) + b.h && (b.z ?? 0) < (a.z ?? 0) + a.h;

/** Indexes of the pieces standing on another one, including whatever stands on those. */
export function restingOn(items: Item[], base: number, found = new Set<number>()): Set<number> {
  const under = items[base];
  const top = (under.z ?? 0) + under.h;
  const c = Math.cos(under.rot * RAD);
  const s = Math.sin(under.rot * RAD);
  items.forEach((o, k) => {
    if (k === base || found.has(k) || !o.z || Math.abs(o.z - top) > 0.05) return;
    const [dx, dy] = [o.x - under.x, o.y - under.y];
    if (Math.abs(dx * c + dy * s) > under.w / 2 || Math.abs(dy * c - dx * s) > under.d / 2) return;
    found.add(k);
    restingOn(items, k, found);
  });
  return found;
}

/** Pie slice as a polygon. It is convex as long as it spans 180 degrees or less. */
export function sector([hx, hy]: Point, radius: number, from: number, to: number, steps = 24): Point[] {
  const out: Point[] = [[hx, hy]];
  for (let k = 0; k <= steps; k++) {
    const a = (from + ((to - from) * k) / steps) * RAD;
    out.push([hx + radius * Math.cos(a), hy + radius * Math.sin(a)]);
  }
  return out;
}

/** Whether two convex polygons overlap by more than `slack` inches (separating axis test). */
export function overlaps(a: Point[], b: Point[], slack = 0.6): boolean {
  for (const poly of [a, b]) {
    for (let k = 0; k < poly.length; k++) {
      const p = poly[k];
      const q = poly[(k + 1) % poly.length];
      const nx = q[1] - p[1];
      const ny = p[0] - q[0];
      const len = Math.hypot(nx, ny);
      if (len < 1e-9) continue;
      const span = (pts: Point[]) => {
        const v = pts.map(([x, y]) => (x * nx + y * ny) / len);
        return [Math.min(...v), Math.max(...v)];
      };
      const [a0, a1] = span(a);
      const [b0, b1] = span(b);
      if (Math.min(a1, b1) - Math.max(a0, b0) < slack) return false;
    }
  }
  return true;
}
