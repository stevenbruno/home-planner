import * as THREE from 'three';
import { floorAt, roomAt, USUAL_OVERHANG, type Plan } from '../geometry/plan';
import { FIXTURE_HEIGHT, type SpaceFixture } from '../geometry/space';
import type { Side } from '../types';
import { box, cylinder, paint, shade, type Paint } from './primitives';

// Things that are built into a home. Each is drawn with its back at z = 0 and its front toward +z, x along its width
// from the end with the lower coordinates.

const WHITE = paint('#f3f2ee');
const TRIM = paint('#ffffff');
const CABINET = '#f7f7f4';
const COUNTER = paint('#e9eaea', { roughness: 0.3 });
export const STEEL = paint('#b4b7b8', { metalness: 0.55, roughness: 0.38 });
const BLACK = paint('#1d1f20', { roughness: 0.4 });
const CERAMIC = paint('#fbfcfc', { roughness: 0.25 });

/** Turns +z to face a side. East and north also run x backward, which `mirrored` makes up for. */
const TURN: Record<Side, number> = { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 };

interface Frame {
  g: THREE.Group;
  /** Width along the wall and depth out from it. */
  w: number;
  d: number;
  /** Where the full or cut-low height ends, above this floor. */
  top: number;
  /** False when the wall it hangs on is cut low. */
  full: boolean;
  /** From a distance along the width, starting at the low-coordinate end, to x. */
  at: (along: number) => number;
  /** 1, or -1 when x runs against the coordinates. */
  way: 1 | -1;
}

/** Draws a fixture. `top` is the height at which things are cut off, over the main floor. */
export function builtIn(parent: THREE.Object3D, p: Plan, f: SpaceFixture, full: boolean, top: number) {
  const draw = DRAW[f.kind];
  if (!draw) return;
  const [x0, y0, x1, y1] = f.rect;
  const across = f.facing === 'north' || f.facing === 'south';
  const [w, d] = across ? [x1 - x0, y1 - y0] : [y1 - y0, x1 - x0];
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const floor = floorAt(p, cx, cy);
  const g = new THREE.Group();
  g.rotation.y = TURN[f.facing];
  const back = f.facing === 'south' ? [cx, y0] : f.facing === 'north' ? [cx, y1] : f.facing === 'east' ? [x0, cy] : [x1, cy];
  g.position.set(back[0], floor, back[1]);
  parent.add(g);
  const way = f.facing === 'south' || f.facing === 'west' ? 1 : -1;
  draw({ g, w, d, top: top - floor, full, way, at: (along) => way * (along - w / 2) }, f, p);
}

const handle = (to: THREE.Object3D, x: number, y: number, z: number, w = 5, h = 0.8) => box(to, w, h, 1, x, y - h / 2, z, STEEL);

/** Draws at natural size, stretched to the fixture's own. */
function stretched({ g, w, d }: Frame, natural: [number, number]) {
  const inner = new THREE.Group();
  inner.scale.set(w / natural[0], 1, d / natural[1]);
  g.add(inner);
  return inner;
}

const DRAW: Partial<Record<SpaceFixture['kind'], (a: Frame, f: SpaceFixture, p: Plan) => void>> = {
  counter({ g, w, d, at, way }, f) {
    const height = f.height ?? 36;
    const face = f.color ?? CABINET;
    const groove = f.color ? shade(f.color, 0.82) : '#cfd1cf';
    box(g, w, 4, d - 4, 0, 0, (d - 4) / 2, '#bbb9b4');
    box(g, w, height - 5.5, d - 2, 0, 4, (d - 2) / 2, groove);
    box(g, w, 1.5, d, 0, height - 1.5, d / 2, COUNTER);
    const count = Math.max(1, Math.round(w / 21));
    const each = w / count;
    const front = (k: number, bottom: number, top: number, pull: number) => {
      const mid = at(each * (k + 0.5));
      box(g, each - 0.22, top - bottom - 0.22, 1, mid, bottom, d - 1.5, face);
      if (!pull) handle(g, mid, (bottom + top) / 2, d - 0.5);
      else handle(g, mid + way * pull * (each / 2 - 2), top - 5, d - 0.5, 0.7, 5);
    };
    for (let k = 0; k < count; k++) {
      front(k, height - 8, height - 1.5, 0);
      if (f.drawers && k === 0) {
        front(k, 4, 16, 0);
        front(k, 16, height - 8, 0);
      } else front(k, 4, height - 8, k % 2 ? -1 : 1);
    }
    if (f.sink === undefined) return;
    const x = at(w * f.sink);
    box(g, 24, 0.2, 16, x, height, 14, STEEL);
    box(g, 22, 0.2, 14, x, height + 0.1, 14, '#414445');
    cylinder(g, 0.6, 0.6, 11, x, height, 4, STEEL);
    box(g, 1.2, 1.2, 9, x, height + 10, 8, STEEL, 0.5);
    cylinder(g, 0.6, 0.6, 3, x, height + 8, 12, STEEL);
  },

  uppers({ g, w, d, top, full, at, way }, f) {
    if (!full) return;
    const bottom = f.bottom ?? 54;
    const height = Math.min(f.height ?? Infinity, top - bottom - 1);
    if (height < 4) return;
    const count = Math.max(1, Math.round(w / 16));
    const each = w / count;
    box(g, w, height, d, 0, bottom, d / 2, f.color ? shade(f.color, 0.82) : '#cfd1cf');
    for (let i = 0; i < count; i++) {
      const x = at(each * (i + 0.5));
      box(g, each - 0.2, height, 1, x, bottom, d + 0.5, f.color ?? CABINET);
      handle(g, x + way * (i % 2 ? -1 : 1) * (each / 2 - 2), bottom + 5, d + 1.5, 0.8, 5);
    }
  },

  stove(a, f) {
    const k = stretched(a, [30, 27]);
    box(k, 30, 36, 26, 0, 0, 13, f.color ?? STEEL);
    box(k, 30, 1, 25, 0, 36, 12.5, BLACK);
    box(k, 24, 13, 0.6, 0, 12, 26.2, BLACK);
    box(k, 26, 1.2, 1.6, 0, 27, 27, STEEL);
    for (let n = -2; n <= 2; n++) cylinder(k, 1.1, 1.1, 1.6, n * 5, 32, 26.5, BLACK).rotation.x = Math.PI / 2;
    for (const x of [-7, 7]) {
      for (const z of [7, 18]) {
        cylinder(k, 3, 3, 0.5, x, 37, z, '#333738');
        for (const side of [-1, 1]) {
          box(k, 0.45, 0.8, 10, x + side * 4, 37.2, z, BLACK);
          box(k, 12, 0.8, 0.45, x, 37.2, z + side * 3, BLACK);
        }
      }
    }
    box(k, 30, 7, 2, 0, 36, 1, f.color ?? STEEL);
    box(k, 10, 4, 0.3, 0, 38, 2, BLACK);
  },

  microwave(a, f) {
    if (!a.full) return;
    const k = stretched(a, [30, 16]);
    const bottom = f.bottom ?? 54, height = f.height ?? 16;
    box(k, 30, height, 16, 0, bottom, 8, STEEL);
    box(k, 29, height - 4, 0.5, 0, bottom + 2, 16, BLACK);
    handle(k, 9 * a.way, bottom + height / 2, 17, 1, height - 4);
  },

  fridge(a, f) {
    const k = stretched(a, [30, 30]);
    const height = f.height ?? 66, split = height * 0.664;
    const face = f.color ? paint(f.color, { roughness: 0.4 }) : STEEL;
    box(k, 30, height, 27, 0, 0, 13.5, '#37383a');
    box(k, 30, split - 0.12, 3, 0, 0, 28.5, face, 0.4);
    box(k, 30, height - split - 0.48, 3, 0, split + 0.48, 28.5, face, 0.4);
    handle(k, -12 * a.way, split - 11.8, 30.5, 1, 24);
    handle(k, -12 * a.way, split + 10.2, 30.5, 1, 14);
  },

  // The back is a plain panel. Doors and overhang face the front.
  bar({ g, w, d, at, way }, f) {
    const height = f.height ?? 36;
    const { front, back, start, end } = f.overhang ?? USUAL_OVERHANG;
    box(g, w, height - 1.5, d, 0, 0, d / 2, f.color ?? CABINET);
    box(g, w + start + end, 1.5, d + front + back, way * (end - start) / 2, height - 1.5, (d + front - back) / 2, COUNTER);
    const count = Math.max(1, Math.round(w / 15));
    for (let i = 1; i <= count; i++) {
      const line = i * w / count;
      box(g, 0.4, height - 7.5, 0.4, at(line - 0.2), 4, d, f.color ? shade(f.color, 0.82) : '#cfd1cf');
      box(g, 0.8, 4, 1, at(line - 3), 22, d + 0.4, STEEL);
    }
  },

  radiator({ g, w, d }, f) {
    const iron = paint(f.color ?? '#8f9596', { metalness: 0.35, roughness: 0.5 });
    const height = f.height ?? 24;
    const count = Math.max(2, Math.round(w / 1.53));
    for (const h of [3, height - 3]) box(g, w, 2, d * 0.4, 0, h, d / 2, iron);
    for (let k = 0; k < count; k++) box(g, 1.1, height - 1, d * 0.9, (k + 0.5) * w / count - w / 2, 1, d / 2, iron, 0.5);
    for (const side of [-1, 1]) box(g, 1, 2, d * 0.7, side * w * 0.414, 0, d / 2, iron);
  },

  pipe({ g, w, d, top }, f) {
    const r = Math.min(w, d) / 2;
    cylinder(g, r, r, top, 0, 0, d / 2, f.color ? paint(f.color) : WHITE);
  },

  column({ g, w, d, top }, f, p) {
    const [x0, y0, x1, y1] = f.rect;
    const ahead = { north: [(x0 + x1) / 2, y0 - 1], south: [(x0 + x1) / 2, y1 + 1], west: [x0 - 1, (y0 + y1) / 2], east: [x1 + 1, (y0 + y1) / 2] }[f.facing];
    const room = roomAt(p, ahead[0], ahead[1]);
    const color = f.color ?? (room && p.paint[room.id]);
    box(g, w, top, d, 0, 0, d / 2, color ? paint(color) : WHITE, 0);
    if (room?.baseboard) box(g, w + 1, 4, d + 0.5, 0, 0, d / 2 + 0.25, TRIM, 0);
  },

  'barn-door'({ g, w, d, top, full, at, way }, f, p) {
    const color = f.color ?? '#d9a968';
    const pine = paint(color);
    const brace = paint(f.color ? shade(color, 0.92) : '#c99654');
    const hardware = '#1c1f21';
    const z = d / 2;
    const height = f.height ?? 83;
    box(g, w, Math.min(height, top - 1), 1.6, 0, 0.8, z, pine);
    box(g, 1.4, 10, 1.5, way * w * 0.4, 32, z + 2, hardware);
    if (!full) return;
    for (let i = -2; i <= 2; i++) box(g, 0.12, height - 5, 0.2, way * i * w * 0.15, 3, z + 0.85, f.color ? shade(color, 0.8) : '#ae7a42');
    const edge = w / 2 - 2;
    for (const s of [-edge, edge]) box(g, 4, height - 1, 0.8, s, 1, z + 1, brace);
    for (const h of [2, 22, height - 3]) box(g, w - 8, 4, 0.8, 0, h, z + 1, brace);
    const [run, rise] = [w - 8, height - 5];
    box(g, Math.hypot(run, rise) - 2, 4, 0.8, 0, (height - 1) / 2, z + 1, brace).rotation.z = way * Math.atan2(rise, run);
    // The rail reaches over the doorway that the door covers.
    const [low, high] = f.facing === 'east' || f.facing === 'west' ? [f.rect[1], f.rect[3]] : [f.rect[0], f.rect[2]];
    const wall = [...p.attached].find(([, all]) => all.includes(f))?.[0];
    const passages = p.walls.find((v) => v.id === wall)?.openings.filter((o) => o.kind === 'open') ?? [];
    const gap = (o: { from: number; to: number }) => Math.max(o.from - high, low - o.to, 0);
    const [over] = passages.sort((a, b) => gap(a) - gap(b));
    const from = Math.min(low - 3, over?.from ?? Infinity) - low, to = Math.max(high, over?.to ?? -Infinity) - low;
    box(g, to - from, 2, 1, at((from + to) / 2), height + 3, z + 1, hardware);
    for (const s of [-w * 0.325, w * 0.325]) box(g, 1.6, 9, 1, s, height - 3, z + 2, hardware);
  },

  shower({ g, w, d, top }, f) {
    box(g, w, 3, d, 0, 0, d / 2, CERAMIC);
    const screen = paint('#bfdcdc', { transparent: true, opacity: 0.35 });
    box(g, w, Math.min(f.height ?? 72, top), 0.5, 0, 3, d, screen);
  },

  tub({ g, w, d }, f) {
    const height = f.height ?? 22;
    for (const s of [-1, 1]) {
      box(g, w, height, 3, 0, 0, d / 2 + s * (d / 2 - 1.5), CERAMIC, 1);
      box(g, 4, height, d - 6, s * (w / 2 - 2), 0, d / 2, CERAMIC, 1);
    }
    box(g, w - 8, 5, d - 6, 0, 0, d / 2, CERAMIC, 0);
    cylinder(g, 0.7, 0.7, 5, -w / 2 + 2, height, d / 2, STEEL);
  },

  toilet(a) {
    const k = stretched(a, [17, 26]);
    box(k, 17, 16, 8, 0, 14, 4, CERAMIC, 2);
    cylinder(k, 8, 5, 15, 0, 0, 18, CERAMIC);
  },

  basin(a, f) {
    const k = stretched(a, [20, 17]);
    const height = f.height ?? 33;
    box(k, 20, 5, 17, 0, height - 5, 8.5, CERAMIC, 2.4);
    if (f.color) box(k, 19, height - 5, 15, 0, 0, 7.5, f.color);
    else cylinder(k, 3, 4, height - 5, 0, 0, 7.5, CERAMIC);
  },

  // They climb from the front to the back.
  stairs({ g, w, d, top }, f) {
    const height = Math.min(f.height ?? 96, top);
    const full = f.height ?? 96;
    const count = Math.max(2, Math.round(full / 7.5));
    const look: Paint = f.color ?? '#a9825a';
    for (let k = 0; k < count; k++) {
      const h = (k + 1) * full / count;
      if (h > height + 0.01) break;
      box(g, w, h - 1, d / count, 0, 0, d - (k + 0.5) * d / count, WHITE, 0);
      box(g, w, 1, d / count + 0.8, 0, h - 1, d - (k + 0.5) * d / count + 0.4, look, 0.2);
    }
  },

  block({ g, w, d, top }, f) {
    box(g, w, Math.min(f.height ?? FIXTURE_HEIGHT.block!, top), d, 0, 0, d / 2, f.color ?? CABINET, 0.4);
  },
};
