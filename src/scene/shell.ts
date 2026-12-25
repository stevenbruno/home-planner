import * as THREE from 'three';
import { CEILING, DOWNLIGHT, GLASS } from './daytime';
import { AWAY, roomArea, roomAt } from '../geometry/plan';
import { isVertical, type FloorKind } from '../geometry/space';
import type { Door, Opening, Plan, Room, Wall } from '../geometry/plan';
import type { Rect } from '../types';
import { box, cylinder, paint } from './primitives';
import { plankTexture } from './planks';
import { builtIn, STEEL } from './fixtures';
import { bookcaseWall } from '../furniture/bookcase';
import { layTextures } from '../furniture/finishes';

/** Height of a wall that is cut low so that the rooms behind it show. */
const CUT_HEIGHT = 44;
const RAD = Math.PI / 180;
/** Rooms at most this far apart have a wall between them, or nothing. */
const WALL_GAP = 14;

const WHITE = paint('#f3f2ee');
const TRIM = paint('#ffffff');
const FRAME = paint('#1c1f21');
const BLACK = paint('#1d1f20', { roughness: 0.4 });
const RISER = '#918474';

/**
 * low: every wall cut low. cutaway: every wall drawn both ways, so the view can cut only those in
 * the way. inside: full-height walls and a ceiling.
 */
export type ShellStyle = 'low' | 'cutaway' | 'inside';

/** A wall with everything fixed to it, at full height and cut low. Show one at a time. */
export interface CutawayWall {
  wall: Wall;
  full: THREE.Group;
  low: THREE.Group;
}

/** Builds the empty home. Returns the walls to switch when the style is 'cutaway'. */
export function buildShell(
  g: THREE.Group, p: Plan, style: ShellStyle,
): CutawayWall[] {
  floors(g, p);
  const attached = new Set([...p.attached.values()].flat());
  for (const f of p.space.fixtures) {
    if (!attached.has(f)) builtIn(g, p, f, true, style === 'low' ? CUT_HEIGHT : p.ceil);
  }
  if (style === 'inside') ceiling(g, p);

  const switched: CutawayWall[] = [];
  for (const w of p.walls) {
    const draw = (full: boolean) => {
      const part = new THREE.Group();
      const top = full ? p.ceil : CUT_HEIGHT;
      const standing = new THREE.Group();
      standing.position.y = w.base;
      part.add(standing);
      if (w.shelving) bookcaseWall(standing, w, top - w.base);
      else wall(standing, p, w, top - w.base);
      for (const d of p.doors) if (d.wall === w.id) doorLeaf(standing, w, d, top - w.base);
      for (const f of p.attached.get(w.id) ?? []) builtIn(part, p, f, full, top);
      g.add(part);
      return part;
    };
    if (style === 'cutaway') switched.push({ wall: w, full: draw(true), low: draw(false) });
    else draw(style === 'inside');
  }
  layTextures(g);
  return switched;
}

const FLOOR_LOOK: Record<FloorKind, { color: string; roughness: number }> = {
  planks: { color: '#ffffff', roughness: 0.7 },
  tile: { color: '#dfe3e3', roughness: 0.8 },
  carpet: { color: '#c9c2b6', roughness: 1 },
  concrete: { color: '#a9a8a4', roughness: 0.75 },
};

function floors(g: THREE.Group, p: Plan) {
  const looks = new Map<string, THREE.Material>();
  const lookOf = ({ floor, floorColor }: Room) => {
    const key = floor + floorColor;
    if (!looks.has(key)) {
      const { color, roughness } = FLOOR_LOOK[floor];
      looks.set(key, paint(floorColor ?? color, floor === 'planks' ? { map: plankTexture(), roughness } : { roughness }));
    }
    return looks.get(key)!;
  };
  const lay = ([x0, y0, x1, y1]: Rect, room: Room) => {
    const geometry = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
    // Texture by position, so planks line up from room to room.
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (x0 + uv.getX(i) * (x1 - x0)) / 96, (y0 + uv.getY(i) * (y1 - y0)) / 48);
    }
    const mesh = new THREE.Mesh(geometry, lookOf(room));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((x0 + x1) / 2, room.level, (y0 + y1) / 2);
    mesh.receiveShadow = true;
    g.add(mesh);
  };
  for (const r of p.rooms) for (const a of r.areas) lay(a, r);

  // The floor carries on through doorways.
  for (const w of p.walls) {
    const [x0, y0, x1, y1] = w.rect;
    for (const o of w.openings) {
      if (o.kind === 'window') continue;
      const middle = (o.from + o.to) / 2;
      const room = isVertical(w.rect)
        ? roomAt(p, x0 - 1, middle) ?? roomAt(p, x1 + 1, middle)
        : roomAt(p, middle, y0 - 1) ?? roomAt(p, middle, y1 + 1);
      if (room) lay(isVertical(w.rect) ? [x0, o.from, x1, o.to] : [o.from, y0, o.to, y1], room);
    }
  }

  // The front of every step between rooms at different heights.
  for (const high of p.rooms) {
    for (const low of p.rooms) {
      const rise = high.level - low.level;
      if (rise <= 0) continue;
      for (const [ax0, ay0, ax1, ay1] of high.areas) {
        for (const [bx0, by0, bx1, by1] of low.areas) {
          const [y0, y1] = [Math.max(ay0, by0), Math.min(ay1, by1)];
          const [x0, x1] = [Math.max(ax0, bx0), Math.min(ax1, bx1)];
          const near = (edge: number, other: number) => edge >= other && edge - other <= WALL_GAP;
          const riser = (w: number, d: number, x: number, y: number) => box(g, w, rise, d, x, low.level, y, RISER, 0);
          if (y1 > y0 && near(ax0, bx1)) riser(1, y1 - y0, ax0 + 0.5, (y0 + y1) / 2);
          if (y1 > y0 && near(bx0, ax1)) riser(1, y1 - y0, ax1 - 0.5, (y0 + y1) / 2);
          if (x1 > x0 && near(ay0, by1)) riser(x1 - x0, 1, (x0 + x1) / 2, ay0 + 0.5);
          if (x1 > x0 && near(by0, ay1)) riser(x1 - x0, 1, (x0 + x1) / 2, ay1 - 0.5);
        }
      }
    }
  }
}

function wall(g: THREE.Group, p: Plan, w: Wall, height: number) {
  const [x0, y0, x1, y1] = w.rect;
  const vertical = isVertical(w.rect);
  /** Where the wall passes from one room to the next, so each side can have its room's color and baseboard. */
  const seams = [...new Set(p.rooms.flatMap((r) => r.areas.flatMap((a) => (vertical ? [a[1], a[3]] : [a[0], a[2]]))))].sort((a, b) => a - b);
  /** A stretch of wall from `from` to `to` along its length, between two heights. */
  const stretch = (from: number, to: number, low: number, high: number): void => {
    const seam = seams.find((s) => s > from + 0.01 && s < to - 0.01);
    if (seam !== undefined) {
      stretch(from, seam, low, high);
      return stretch(seam, to, low, high);
    }
    const [ax, ay, bx, by] = vertical ? [x0, from, x1, to] : [from, y0, to, y1];
    const top = Math.min(high, height);
    if (top <= low || bx <= ax || by <= ay) return;
    const cx = (ax + bx) / 2;
    const cy = (ay + by) / 2;
    const facing = (x: number, y: number) => {
      const color = p.paint[roomAt(p, x, y)?.id ?? ''];
      return color ? paint(color) : WHITE;
    };
    // The order of a box's sides: +x, -x, up, down, +y, -y in plan.
    const mesh: THREE.Mesh = box(g, bx - ax, top - low, by - ay, cx, low, cy, WHITE, 0);
    mesh.material =
      [facing(bx + 1, cy), facing(ax - 1, cy), WHITE, WHITE, facing(cx, by + 1), facing(cx, ay - 1)];
    if (low > 0) return;
    for (const side of [-1, 1]) {
      const [x, y] = vertical ? [side < 0 ? ax : bx, cy] : [cx, side < 0 ? ay : by];
      const room = vertical ? roomAt(p, x + side, y) : roomAt(p, x, y + side);
      if (!room?.baseboard) continue;
      const up = room.level - w.base;
      if (vertical) box(g, 0.5, 4, by - ay, x + side * 0.25, up, cy, TRIM, 0);
      else box(g, bx - ax, 4, 0.5, cx, up, y + side * 0.25, TRIM, 0);
    }
  };
  let at = vertical ? y0 : x0;
  for (const o of w.openings) {
    stretch(at, o.from, 0, Infinity);
    stretch(o.from, o.to, 0, o.sill);
    stretch(o.from, o.to, o.top, Infinity);
    at = o.to;
    trim(g, w, o, vertical, height);
  }
  stretch(at, vertical ? y1 : x1, 0, Infinity);
}

const UNSEEN = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.DoubleSide });

/**
 * The closed building as light meets it, with a roof and full walls. It casts shadows but cannot be seen.
 * It reaches just past the outer walls, so the sun does not glare on them in the overview.
 */
export function shadowWalls(g: THREE.Group, p: Plan) {
  const block = (x0: number, y0: number, x1: number, y1: number, low: number, high: number) => {
    if (x1 > x0 && y1 > y0 && high > low) box(g, x1 - x0, high - low, y1 - y0, (x0 + x1) / 2, low, (y0 + y1) / 2, UNSEEN, 0).receiveShadow = false;
  };
  const top = p.ceil;
  block(-5, -5, p.width + 5, p.depth + 5, top + 0.5, top + 6);
  for (const { shelving, rect, openings, outward: [outX, outY], base } of p.walls) {
    if (shelving) continue;
    const x0 = rect[0] + Math.min(0, outX), y0 = rect[1] + Math.min(0, outY);
    const x1 = rect[2] + Math.max(0, outX), y1 = rect[3] + Math.max(0, outY);
    const vertical = isVertical(rect);
    const stretch = (from: number, to: number, low: number, high: number) =>
      vertical ? block(x0, from, x1, to, low, high) : block(from, y0, to, y1, low, high);
    let at = vertical ? y0 : x0;
    for (const o of openings) {
      stretch(at, o.from, p.lowest, top + 1);
      stretch(o.from, o.to, p.lowest, base + o.sill);
      stretch(o.from, o.to, base + o.top, top + 1);
      at = o.to;
    }
    stretch(at, vertical ? y1 : x1, p.lowest, top + 1);
  }
}

function trim(g: THREE.Group, w: Wall, o: Opening, vertical: boolean, height: number) {
  const [x0, y0, x1, y1] = w.rect;
  const middle = (o.from + o.to) / 2;
  const width = o.to - o.from;
  const tall = o.top - o.sill;
  const cx = vertical ? (x0 + x1) / 2 : middle;
  const cy = vertical ? middle : (y0 + y1) / 2;
  const thick = (vertical ? x1 - x0 : y1 - y0) + 1.4;
  /** A bar in the opening: `along` is its offset from the middle, `extra` changes how far it stands proud. */
  const bar = (wide: number, h: number, along: number, y: number, m: THREE.Material, extra = 0) => {
    const shown = Math.min(h, height - y);
    if (shown <= 0) return;
    if (vertical) box(g, thick + extra, shown, wide, cx, y, cy + along, m, 0);
    else box(g, wide, shown, thick + extra, cx + along, y, cy, m, 0);
  };
  // The trim reaches a little into the opening. Flush with the wall inside it, the two would flicker through each other.
  const lip = 0.1;
  for (const s of [-1, 1]) bar(3 + lip, tall + 3, s * (width / 2 + 1.5 - lip / 2), o.sill, TRIM);
  if (height > o.top) bar(width + 6, 3 + lip, 0, o.top - lip, TRIM);
  if (o.kind !== 'window') return;

  if (o.sill > 3) bar(width + 6, 3 + lip, 0, o.sill - 3, TRIM, 1);
  for (const s of [-1, 1]) bar(1.6, tall, s * (width / 2 - 0.8), o.sill, FRAME, -3);
  // Wide windows are several side by side.
  const panes = Math.max(1, Math.round(width / 40));
  for (let k = 1; k < panes; k++) bar(1.6, tall, width * (k / panes - 0.5), o.sill, FRAME, -3);
  if (height > o.top) {
    bar(width, 1.6, 0, o.rail ?? (o.sill + o.top) / 2, FRAME, -3);
    bar(width, 1.6, 0, o.sill, FRAME, -3);
    bar(width, 2, 0, o.top - 2, paint('#fbfaf6'), -3.6); // fully raised roller shade
  }
  const pane = Math.max(0.1, Math.min(o.top, height) - o.sill);
  box(g, vertical ? 0.4 : width, pane, vertical ? width : 0.4, cx, o.sill, cy, GLASS, 0).castShadow = false;
}

/** Doors are shown shut, except an entrance, which stands open so you can walk in from outside. The colored slices on the floor show where they swing. */
function doorLeaf(parent: THREE.Group, w: Wall, d: Door, height: number) {
  const { entrance, style, double } = d.opening;
  const [dx, dy] = AWAY[d.swings];
  const thick = isVertical(w.rect) ? w.rect[2] - w.rect[0] : w.rect[3] - w.rect[1];
  const tall = d.opening.top - 1;
  const shown = Math.min(tall, height);
  /** The side the leaf swings to, across the doorway. */
  const side = Math.sign(d.open - d.closed);
  // A shut leaf sits a little inside the doorway.
  const set = entrance ? 0 : 1;
  const place = (angle: number) => {
    const g = new THREE.Group();
    g.position.set(d.hinge[0] - dx * set, 0, d.hinge[1] - dy * set);
    g.rotation.y = -angle * RAD;
    parent.add(g);
    return g;
  };
  // In the doorway: x runs from the hinge to the latch, and z toward the side `side` says.
  const way = place(d.closed);
  if (entrance) box(way, d.radius, 0.4, thick, d.radius / 2, 0, -side * thick / 2, '#766552', 0);
  else if (style === 'panel') box(way, d.radius, 0.4, thick, d.radius / 2, 0, -side * (thick / 2 - set), '#b7aa95', 0);
  for (const h of entrance ? [9, 39, 70] : [9, 39, tall - 11]) {
    if (h + 4 > height) continue;
    if (entrance) cylinder(way, 0.4, 0.4, 4, 1, h, 0, STEEL);
    else cylinder(way, 0.35, 0.35, 4, 0, h, side, STEEL);
  }
  // The gap between two leaves that meet.
  if (double && d.id.endsWith('-a')) box(way, 0.25, shown, 0.2, d.radius, 0, side * 0.85, '#898580');

  const leaf = entrance ? place(d.open) : way;
  box(leaf, d.radius, shown, 1.6, d.radius / 2, 0.4, 0, TRIM);
  if (style === 'panel') {
    const wide = d.radius * 0.32;
    for (const half of [-1, 1]) {
      for (const [bottom, high] of [[5, 30], [36, 64], [69, tall - 3]]) {
        if (bottom >= height || high <= bottom) continue;
        const top = Math.min(high, height);
        const mid = d.radius * (0.5 + half * 0.226);
        for (const z of [bottom, top]) box(leaf, wide, 0.6, 0.4, mid, z, side * 0.9, WHITE);
        for (const edge of [-wide / 2, wide / 2]) box(leaf, 0.6, top - bottom, 0.4, mid + edge, bottom, side * 0.9, WHITE);
      }
    }
  }
  if (entrance && height > 59) cylinder(leaf, 0.35, 0.35, 2, d.radius / 2, 57.4, 0, BLACK).rotation.x = Math.PI / 2;
  box(leaf, 1.8, 1.8, 5, d.radius - 3, 36, 0, paint('#9a9c9c', { metalness: 0.7, roughness: 0.3 }));
}

/** Lights in the ceiling of a room whose file does not say where they are. */
function spread(r: Room): [number, number][] {
  if (roomArea(r) < 2500) return r.areas.slice(0, 1).map(([x0, y0, x1, y1]) => [(x0 + x1) / 2, (y0 + y1) / 2]);
  return r.areas.flatMap(([x0, y0, x1, y1]) => {
    const steps = (from: number, to: number) => {
      const n = Math.max(1, Math.round((to - from) / 66));
      return Array.from({ length: n }, (_, k) => from + (to - from) * (k + 0.5) / n);
    };
    return steps(x0, x1).flatMap((x) => steps(y0, y1).map((y): [number, number] => [x, y]));
  });
}

function ceiling(g: THREE.Group, p: Plan) {
  for (const r of p.rooms) {
    // Only over the rooms and the walls around them, so that nothing hangs above the void outside.
    for (const [x0, y0, x1, y1] of r.areas) {
      const surface = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 10, y1 - y0 + 10), CEILING);
      surface.rotation.x = Math.PI / 2;
      surface.position.set((x0 + x1) / 2, p.ceil, (y0 + y1) / 2);
      g.add(surface);
    }
    for (const [x, y] of r.downlights ?? spread(r)) {
      const light = new THREE.Mesh(new THREE.CircleGeometry(2.6, 20), DOWNLIGHT);
      light.rotation.x = Math.PI / 2;
      light.position.set(x, p.ceil - 0.3, y);
      g.add(light);
    }
  }
}
