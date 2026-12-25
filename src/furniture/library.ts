import * as THREE from 'three';
import { box, cylinder, paint, shade } from '../scene/primitives';
import { Books, dice } from './books';
import { wood } from './finishes';
import { addAlbums, albumRow } from './music';
import { SHADE } from '../scene/daytime';
import { pottedPlant } from './potted';

/**
 * Floating shelves that turn a corner: a long run on the wall behind, and a short one along the wall
 * on the left as you face them. Filled with books, a few pictures and two trailing plants.
 */
export function cornerShelf(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const look = wood(c);
  const deep = Math.min(8.5, d);
  const tiers = Math.max(1, Math.round(h / 11.6));
  const pitch = h / tiers;
  const board = Math.min(1.4, pitch / 5);
  const tall = pitch - board - 0.4;
  const back = -d / 2 + deep / 2;
  const left = -w / 2 + deep;
  const run = new Books();
  const side = new Books();

  for (let i = 0; i < tiers; i++) {
    const y = i * pitch;
    const top = y + board;
    box(g, w, board, deep, 0, y, back, look, 0.1);
    if (d > deep) box(g, deep, board, d - deep, -w / 2 + deep / 2, y, deep / 2, look, 0.1);

    // Every shelf leaves a different stretch clear for something other than books.
    const gap = Math.min(w * 0.24, 13);
    const free: [number, number] | null = w < 30 ? null
      : i % 5 === 1 || i % 5 === 4 ? [w / 2 - gap, w / 2]
      : i % 5 === 2 ? [w * 0.02, w * 0.02 + gap]
      : i % 5 === 3 ? [-w / 2 + deep + 2, -w / 2 + deep + 2 + gap] : null;
    const front = -d / 2 + deep - 0.6;
    const rows: [number, number][] = free ? [[-w / 2 + 0.6, free[0]], [free[1], w / 2 - 0.6]] : [[-w / 2 + 0.6, w / 2 - 0.6]];
    rows.forEach(([a, b], k) => {
      if (b - a > 3) run.fill(a, b, top, tall, front, deep - 1.2, 211 + i * 9 + k, (i + k) % 2 === 0);
    });
    if (d - deep > 3) side.fill(-d / 2 + 0.3, d / 2 - deep, top, tall, left - 0.6, deep - 1.2, 401 + i * 5, false);
    if (!free) continue;

    const x = (free[0] + free[1]) / 2;
    const spot = new THREE.Group();
    spot.position.set(x, top, back);
    g.add(spot);
    if (i % 5 === 4 || i % 5 === 1) {
      pottedPlant(spot, 0, 0, 77 + i, {
        pot: i % 5 === 4 ? '#b9b3a8' : '#b56a45', leaves: '#5f8f49', scale: Math.min(0.95, tall / 9.8), edge: deep / 2,
        trails: i % 5 === 4 ? [{ x: -3, length: pitch * 1.9 }, { x: 0.4, length: pitch * 1.2 }, { x: 3, length: pitch * 2.6 }]
          : [{ x: -2.4, length: 8 }, { x: 2.6, length: 13 }],
      });
    } else if (i % 5 === 2) {
      picture(spot, -2, Math.min(9, tall), '#2b2724');
      cylinder(spot, 1.5, 1.1, 2.6, 4, 0, 1, paint('#c9b08c', { roughness: 0.9 }), 28);
    } else {
      const clay = paint('#e6dccb', { roughness: 0.9 });
      cylinder(spot, 2.2, 1.4, 3, -2, 0, 0, clay, 32);
      cylinder(spot, 0.9, 2.2, 2.2, -2, 3, 0, clay, 32);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(1.7, 28, 20), wood(shade(c, 1.35)));
      ball.position.set(3, 1.7, 0.8);
      ball.castShadow = ball.receiveShadow = true;
      spot.add(ball);
    }
  }
  run.addTo(g);
  // The side row is built facing forward, then turned to face right.
  const turned = new THREE.Group();
  turned.rotation.y = Math.PI / 2;
  g.add(turned);
  side.addTo(turned);
}

/** A small framed print leaning back. */
function picture(parent: THREE.Group, x: number, tall: number, frame: string) {
  const g = new THREE.Group();
  g.position.set(x, 0.05, -1.4);
  g.rotation.x = -0.14;
  parent.add(g);
  const wide = tall * 0.78;
  box(g, wide, tall, 0.5, 0, 0, 0, frame, 0.06);
  box(g, wide - 0.8, tall - 0.8, 0.08, 0, 0.4, 0.24, '#f0e8da');
  const hill = (r: number, dx: number, color: string, z: number) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32, 0, Math.PI), paint(color));
    m.position.set(dx, tall * 0.24, z);
    g.add(m);
  };
  hill(wide * 0.24, -wide * 0.07, '#7f8a63', 0.3);
  hill(wide * 0.17, wide * 0.13, '#b5593c', 0.32);
}

/** A cabinet that hides a litter box. The cat goes in by the arch; the cane door lifts off for cleaning. */
export function catCabinet(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const look = wood(c), dark = paint('#2a201a', { roughness: 1 });
  const board = 0.9, foot = Math.min(1.8, h / 8);
  box(g, w - 3, foot, d - 3, 0, 0, -0.4, wood(shade(c, 0.72)));
  box(g, w, board, d, 0, h - board, 0, look, 0.12);
  box(g, w, board, d - 0.2, 0, foot, 0, look, 0.08);
  for (const s of [-1, 1]) box(g, board, h - foot - 1, d - 0.2, s * (w - board) / 2, foot + 0.5, 0, look, 0.08);
  box(g, w - 1, h - foot - 1, 0.4, 0, foot + 0.5, -d / 2 + 0.3, dark);

  box(g, w - 2 * board, 0.3, d - 1.5, 0, foot + board, 0, dark);

  const low = foot + board, high = h - board;
  const split = -w / 2 + board + (w - 2 * board) * 0.44;
  const panel = new THREE.Shape();
  const [x0, x1] = [-w / 2 + board, split];
  panel.moveTo(x0, low);
  panel.lineTo(x1, low);
  panel.lineTo(x1, high);
  panel.lineTo(x0, high);
  panel.closePath();
  const r = (x1 - x0) * 0.36, mid = (x0 + x1) / 2, sill = low + 2.2;
  const arch = new THREE.Path();
  arch.moveTo(mid - r, sill);
  arch.lineTo(mid + r, sill);
  arch.absarc(mid, Math.min(high - r - 2, sill + 8), r, 0, Math.PI, false);
  arch.closePath();
  panel.holes.push(arch);
  const cut = new THREE.ExtrudeGeometry(panel, { depth: 0.7, bevelEnabled: false, curveSegments: 24 });
  const uv = cut.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w, uv.getY(i) / h);
  const face = new THREE.Mesh(cut, look);
  face.position.z = d / 2 - 0.9;
  face.castShadow = face.receiveShadow = true;
  g.add(face);

  // Cane in a frame, drawn as crossing strands over a pale back.
  const [a, b] = [split + 0.3, w / 2 - board - 0.1];
  const wide = b - a, tall = high - low - 0.4, x = (a + b) / 2;
  for (const s of [-1, 1]) {
    box(g, 1.3, tall, 0.7, x + s * (wide / 2 - 0.65), low + 0.2, d / 2 - 0.55, look, 0.08);
    box(g, wide, 1.3, 0.7, x, s < 0 ? low + 0.2 : low + tall - 1.1, d / 2 - 0.55, look, 0.08);
  }
  box(g, wide - 2, tall - 2, 0.15, x, low + 1.2, d / 2 - 0.8, '#b98f5c');
  const strand = paint('#e3c596', { roughness: 0.9 });
  for (let k = 1; k * 0.9 < wide - 2.4; k++) box(g, 0.32, tall - 2.6, 0.06, a + 1.2 + k * 0.9, low + 1.5, d / 2 - 0.68, strand);
  for (let k = 1; k * 0.9 < tall - 2.4; k++) box(g, wide - 2.6, 0.32, 0.06, x, low + 1.2 + k * 0.9, d / 2 - 0.64, strand);
  const knob = paint('#b8924f', { metalness: 0.65, roughness: 0.35 });
  cylinder(g, 0.45, 0.35, 0.6, a + 0.7, low + tall * 0.6, d / 2 - 0.35, knob, 20).rotation.x = Math.PI / 2;
}

/** A tall bookcase with closed cupboards below, and shelves of books broken up by a few pots and pictures. */
export function libraryCase(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const look = wood(c);
  const side = 1, plinth = Math.min(3, h / 12), counter = Math.min(27, h * 0.3);
  const front = d / 2 - 0.9;
  box(g, w - 1.5, plinth, d - 1.5, 0, 0, -0.5, wood(shade(c, 0.72)));
  for (const s of [-1, 1]) box(g, side, h - plinth, d - 0.6, s * (w - side) / 2, plinth, -0.3, look, 0.08);
  box(g, w - 1, h - plinth, 0.4, 0, plinth, -d / 2 + 0.2, wood(shade(c, 0.74)));
  box(g, w, 1.2, d, 0, h - 1.2, 0, look, 0.1);
  box(g, w, 1.2, d, 0, counter, 0, look, 0.1);
  box(g, w - 2, 1, d - 1.4, 0, plinth, -0.3, look);

  const brass = paint('#b8924f', { metalness: 0.65, roughness: 0.35 });
  const leaf = (w - 2 * side) / 2;
  for (const s of [-1, 1]) {
    const tall = counter - plinth - 0.4;
    box(g, leaf - 0.2, tall, 0.7, (s * leaf) / 2, plinth + 0.2, d / 2 - 0.75, look, 0.08);
    box(g, leaf - 5, tall - 5, 0.12, (s * leaf) / 2, plinth + 2.7, d / 2 - 0.42, wood(shade(c, 0.9)));
    cylinder(g, 0.4, 0.4, 0.4, s * 1.3, plinth + tall * 0.6, d / 2 - 0.2, brass, 20).rotation.x = Math.PI / 2;
  }

  const books = new Books();
  const first = counter + 1.2;
  const tiers = Math.max(1, Math.round((h - 1.2 - first) / 12.2));
  const pitch = (h - 1.2 - first) / tiers;
  for (let i = 0; i < tiers; i++) {
    const y = first + i * pitch;
    if (i) box(g, w - 2 * side, 1, d - 1.2, 0, y - 1, -0.4, look, 0.08);
    const tall = pitch - 1.6;
    // Books on every shelf, with a clear stretch that changes sides on the way up.
    const gap = i % 2 ? 0 : Math.min(12, w * 0.3);
    const left = i % 4 === 0;
    const [a, b] = [-w / 2 + side + 0.3, w / 2 - side - 0.3];
    books.fill(left ? a + gap : a, left ? b : b - gap, y, tall, front - 0.6, d - 3, 613 + i * 11, i % 2 === 1);
    if (!gap) continue;
    const spot = new THREE.Group();
    spot.position.set(left ? a + gap / 2 : b - gap / 2, y, 0);
    g.add(spot);
    if (left) picture(spot, 0, Math.min(9, tall), '#2b2724');
    else {
      const clay = paint('#b56a45', { roughness: 0.9 });
      cylinder(spot, 2.7, 1.7, 3.8, 0, 0, 0, clay, 32);
      cylinder(spot, 1, 2.7, 2.6, 0, 3.8, 0, clay, 32);
    }
  }
  books.addTo(g);
}

/** How much of an opening its books take up, and what stands in the clear stretch. */
type Fill = [share: number, extra: 'plant' | 'vase' | 'picture' | null];

/** Returns a function that fills one opening of a backless bookcase from one side. i counts bays, k tells the rows apart. */
function bayFiller(g: THREE.Group, books: Books, w: number, d: number, t: number, pitch: number) {
  const clay = ['#b56a45', '#e6dccb', '#6f8a86'].map((color) => paint(color, { roughness: 0.8 }));
  // Books stand in the middle of the depth, so both rooms see them.
  const face = Math.min(d / 2 - 0.9, 4.6);
  return (i: number, k: number, y: number, tall: number, share: number, extra: Fill[1]) => {
    const [a, b] = [-w / 2 + t + i * pitch + 0.2, -w / 2 + (i + 1) * pitch - 0.2];
    const left = (i + k) % 2 === 0;
    const run = (b - a) * share;
    books.fill(left ? a : b - run, left ? a + run : b, y, tall, face, 9, 1201 + i * 17 + k * 5, share > 0.8);
    if (!extra) return;
    const spot = new THREE.Group();
    const clear = b - a - run;
    spot.position.set(left ? b - clear / 2 : a + clear / 2, y, 0);
    g.add(spot);
    if (extra === 'plant') {
      pottedPlant(spot, 0, 0, 61 + i + k, {
        pot: '#b56a45', leaves: '#5f8f49', scale: Math.min(0.8, tall / 10.5), edge: d / 2, trails: [{ x: -1.6, length: 7 }, { x: 1.8, length: 11 }],
      });
    } else if (extra === 'vase') {
      const glaze = clay[(i + k) % 3];
      cylinder(spot, 2.4, 1.5, 3.4, 0, 0, 0, glaze, 32);
      cylinder(spot, 0.9, 2.4, 2.4, 0, 3.4, 0, glaze, 32);
    } else picture(spot, 0, Math.min(8.4, tall), '#2b2724');
  };
}

/**
 * An open bookcase from floor to ceiling that divides two rooms. It has no back, so the rooms show through wherever there
 * are no books. Records fill one row, under a lit shelf of books at waist height.
 */
export function wallLibrary(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const look = wood(c);
  const t = 1.1, front = d / 2 - 0.9;
  const bays = Math.max(1, Math.round(w / 21));
  const pitch = (w - t) / bays;
  const plinth = 2.4, records = h * 0.165, counter = records + 14.4, niche = counter + 14;
  const crown = h - 2;

  box(g, w, 2, d, 0, crown, 0, look, 0.12);
  for (const y of [plinth, records, counter, niche]) box(g, w - 0.1, t, d - (y === counter ? 0 : 0.5), 0, y, 0, look, 0.08);
  for (const z of [-1, 1]) box(g, w - 2, plinth, 0.8, 0, 0, z * (d / 2 - 1.6), wood(shade(c, 0.7)));
  for (const s of [-1, 1]) box(g, t, h - 1, d - 0.4, (s * (w - t)) / 2, 0, 0, look, 0.08);
  for (let i = 1; i < bays; i++) {
    const x = -w / 2 + t / 2 + i * pitch;
    box(g, t, crown - plinth, d - 0.7, x, plinth, 0, look, 0.06);
  }

  const books = new Books();
  const albums: THREE.BufferGeometry[] = [];
  const next = dice(331);
  const row = bayFiller(g, books, w, d, t, pitch);

  const lower: Fill[] = [[0.55, null], [0.85, null], [0.45, 'vase']];
  const middle: Fill[] = [[0.92, null], [0.7, 'vase'], [0.92, null]];
  const upper: Fill[] = [
    [0.86, null], [0.42, 'plant'], [0.6, null],
    [0.45, 'vase'], [0.7, null], [0.5, 'picture'],
    [0.62, null], [0.5, null], [0.86, null],
    [0.5, 'picture'], [0.62, null], [0.42, 'plant'],
  ];
  const tiers = Math.max(1, Math.round((crown - niche) / 11.6));
  const rise = (crown - niche) / tiers;
  for (let i = 0; i < bays; i++) {
    const [a, b] = [-w / 2 + t + i * pitch, -w / 2 + (i + 1) * pitch];
    row(i, 9, plinth + t, records - plinth - t - 1, ...lower[i % lower.length]);
    // Records fill about two thirds of each bay.
    albums.push(...albumRow(a, a + (b - a) * [0.95, 0.6, 0.8][i % 3], records + t, 12.3, Math.min(12.2, d - 1.8), front, next));
    row(i, 11, counter + t, 12, ...middle[i % middle.length]);
    for (let k = 0; k < tiers; k++) {
      const y = niche + k * rise + (k ? 0 : t);
      if (k) box(g, b - a, t, d - 0.8, (a + b) / 2, y - t, 0, look, 0.06);
      row(i, k, y, rise - t - 0.8, ...upper[(k * 3 + i) % upper.length]);
    }
  }
  addAlbums(g, albums);
  books.addTo(g);

  // A strip of light hidden above the middle shelf.
  box(g, w - 6, 0.35, 0.9, 0, niche - 0.4, 0, SHADE).castShadow = false;
}

/** The open bookcase at half the height: records at the bottom, books above, and a clear top to put things on. */
export function halfLibrary(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const look = wood(c);
  const t = 1.1, crown = h - 1.6;
  const plinth = Math.min(2.4, h / 12);
  const bays = Math.max(1, Math.round(w / 21));
  const pitch = (w - t) / bays;
  const tiers = Math.max(1, Math.round((crown - plinth) / 14));
  const rise = (crown - plinth) / tiers;
  const tall = rise - t - 0.8;

  box(g, w, 1.6, d, 0, crown, 0, look, 0.12);
  for (const z of [-1, 1]) box(g, w - 2, plinth, 0.8, 0, 0, z * (d / 2 - 1.6), wood(shade(c, 0.7)));
  for (let k = 0; k < tiers; k++) box(g, w - 0.1, t, d - 0.5, 0, plinth + k * rise, 0, look, 0.08);
  for (const s of [-1, 1]) box(g, t, h - 1, d - 0.4, (s * (w - t)) / 2, 0, 0, look, 0.08);
  for (let i = 1; i < bays; i++) box(g, t, crown - plinth, d - 0.7, -w / 2 + t / 2 + i * pitch, plinth, 0, look, 0.06);

  const books = new Books();
  const albums: THREE.BufferGeometry[] = [];
  const next = dice(577);
  const row = bayFiller(g, books, w, d, t, pitch);
  const fills: Fill[] = [[0.86, null], [0.55, 'vase'], [0.7, null], [0.45, 'plant'], [0.9, null], [0.5, 'picture']];
  for (let i = 0; i < bays; i++) {
    const [a, b] = [-w / 2 + t + i * pitch, -w / 2 + (i + 1) * pitch];
    for (let k = 0; k < tiers; k++) {
      const y = plinth + k * rise + t;
      // Records need a deep, tall row, and leave one bay to books.
      if (!k && tiers > 1 && tall > 11.5 && d > 11 && i % 3 !== 1) {
        albums.push(...albumRow(a, a + (b - a) * [0.95, 0, 0.75][i % 3], y, Math.min(12.3, tall), Math.min(12.2, d - 1.8), d / 2 - 0.9, next));
      } else row(i, k, y, Math.min(12.5, tall), ...fills[(k * 3 + i + 3) % fills.length]);
    }
  }
  addAlbums(g, albums);
  books.addTo(g);
}
