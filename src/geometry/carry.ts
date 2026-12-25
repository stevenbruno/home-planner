import type { Footprint, Item, Rect } from '../types';

export const sameFootprint = (a: Footprint, b: Footprint) => JSON.stringify(a) === JSON.stringify(b);

const inside = ([x0, y0, x1, y1]: Rect, x: number, y: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

/**
 * Moves furniture along when the rooms change size. Each piece keeps its distance to its nearest walls.
 * Pieces in line with a column stay centered on it, and those on its side of the room keep their distance to its face.
 */
export function carry(items: Item[], from: Footprint, to: Footprint): Item[] {
  if (sameFootprint(from, to)) return items.map((i) => ({ ...i }));
  return items.map((i) => {
    const [id, areas] = Object.entries(from.rooms).find(([, all]) => all.some((a) => inside(a, i.x, i.y))) ?? [];
    if (!id || !areas) return { ...i };
    const k = areas.findIndex((a) => inside(a, i.x, i.y));
    const [old, now] = [areas[k], to.rooms[id]?.[k]];
    if (!now) return { ...i };
    const follow = (at: number, axis: 0 | 1) =>
      at - old[axis] < old[axis + 2] - at ? now[axis] + (at - old[axis]) : now[axis + 2] - (old[axis + 2] - at);
    const at: [number, number] = [follow(i.x, 0), follow(i.y, 1)];
    for (const [name, { rect: a, facing }] of Object.entries(from.columns)) {
      const b = to.columns[name]?.rect;
      if (!b || !inside(old, (a[0] + a[2]) / 2, (a[1] + a[3]) / 2)) continue;
      const [along, out] = facing === 'north' || facing === 'south' ? [0, 1] as const : [1, 0] as const;
      const place = [i.x, i.y];
      if (place[along] < a[along] || place[along] > a[along + 2]) continue;
      at[along] = place[along] + (b[along] + b[along + 2] - a[along] - a[along + 2]) / 2;
      const low = facing === 'south' || facing === 'east';
      const onItsSide = place[out] - old[out] < old[out + 2] - place[out] === low;
      const face = low ? out + 2 : out;
      if (onItsSide) at[out] = place[out] + b[face] - a[face];
    }
    return { ...i, x: at[0], y: at[1] };
  });
}
