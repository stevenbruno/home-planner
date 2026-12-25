import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { wood } from './finishes';
import { shelfBoard } from './catalog';
import { box, cylinder, paint, shade } from '../scene/primitives';

const COVERS = [
  '#ece6da', '#d9d2c4', '#f4f1ea', '#c9b48f', '#a8a39a', '#b5593c', '#3c4246', '#6f8799', '#e4d8bf', '#8b6b4a',
  '#2f4a43', '#f0ebe0', '#c7402d', '#9a9fa3', '#d3a56b', '#38556f', '#efe3d6', '#6b2f2c', '#77805f', '#202224',
];
const PAGES = '#f3ecdc';

/** Repeatable variety from 0 to 1, so a shelf looks the same every time it is drawn. */
export function dice(seed: number) {
  let n = seed;
  return () => {
    const v = Math.sin(++n * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
}

/** A shelf's worth of books, drawn as a single mesh because there are so many. */
export class Books {
  private readonly parts: THREE.BufferGeometry[] = [];

  private block(w: number, h: number, d: number, x: number, y: number, z: number, color: string) {
    const part = new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
    const { r, g, b } = new THREE.Color(color);
    const colors = new Float32Array(part.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
    part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(part);
  }

  /** Spine toward the room, with its front at z. */
  private upright(x: number, y: number, z: number, thick: number, h: number, d: number, color: string, label: string, style: number) {
    this.block(thick - 0.05, h, d, x, y, z - d / 2, color);
    this.block(thick * 0.72, 0.04, d - 0.4, x, y + h, z - d / 2 - 0.1, PAGES);
    // Plain, titled down the spine, or titled between two fine bands.
    if (style < 0.25) return;
    const long = h * (0.28 + style * 0.2);
    this.block(Math.min(0.26, thick * 0.24), long, 0.02, x, y + h * 0.86 - long, z, label);
    if (style > 0.7) for (const at of [0.1, 0.91]) this.block(thick - 0.05, 0.09, 0.02, x, y + h * at, z, label);
  }

  flat(x: number, y: number, z: number, w: number, thick: number, d: number, color: string, label: string, style: number) {
    this.block(w, thick - 0.05, d, x, y, z - d / 2, color);
    for (const s of [-1, 1]) this.block(0.04, thick * 0.66, d - 0.4, x + s * w / 2, y + thick * 0.15, z - d / 2 - 0.1, PAGES);
    if (style > 0.25) this.block(w * (0.25 + style * 0.25), Math.min(0.26, thick * 0.24), 0.02, x - w * 0.1, y + thick * 0.38, z, label);
  }

  /** Fills an opening from x0 to x1 with a standing row, ending in a flat stack when there is room for one. */
  fill(x0: number, x1: number, y: number, tall: number, front: number, depth: number, seed: number, stack: boolean) {
    if (tall < 3 || depth < 3) return;
    const next = dice(seed * 57);
    const pick = () => COVERS[Math.floor(next() * COVERS.length)];
    // Lettering stays close to the cover: darker on pale books, soft cream on dark ones.
    const label = (color: string) => {
      const cover = new THREE.Color(color);
      const pale = cover.getHSL({ h: 0, s: 0, l: 0 }).l > 0.4;
      return `#${cover.lerp(new THREE.Color(pale ? '#2b2622' : '#e9dcc0'), pale ? 0.6 : 0.5).getHexString()}`;
    };
    const reach = () => Math.min(depth, 6.5 + next() * 2.5);
    const end = stack && x1 - x0 > 16 ? x1 - 9.8 : x1;
    for (let x = x0 + 0.1; ;) {
      const thick = 0.65 + next() ** 1.6 * 1.35;
      if (x + thick > end) break;
      const color = pick();
      this.upright(x + thick / 2, y, front - next() * 0.5, thick, tall * (0.7 + next() * 0.24), reach(), color, label(color), next());
      x += thick;
    }
    if (end === x1) return;
    for (let up = 0; ;) {
      const thick = 0.8 + next() * 0.9;
      if (up + thick > tall * 0.8) break;
      const color = pick();
      const w = 8.9 - up * 0.12 - next() * 0.7;
      this.flat(end + 5 + (next() - 0.5) * 0.4, y + up, front - next() * 0.4, w, thick, reach(), color, label(color), next());
      up += thick;
    }
  }

  addTo(g: THREE.Object3D) {
    if (!this.parts.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(this.parts), paint('#ffffff', { vertexColors: true, roughness: 0.75 }));
    for (const part of this.parts) part.dispose();
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  }
}

/** A loose pile of books lying flat, biggest at the bottom. The piece's color is the top cover. */
export function bookPile(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const covers = ['#38556f', '#ece6da', '#a9583d', '#c9b48f', '#2f4a43', '#d9d2c4'];
  const count = Math.max(1, Math.min(12, Math.round(h / 1.1)));
  const next = dice(17);
  const weights = Array.from({ length: count }, () => 0.75 + next() * 0.6);
  const scale = h / weights.reduce((a, b) => a + b, 0);
  let y = 0;
  weights.forEach((weight, i) => {
    const thick = weight * scale;
    const size = 0.95 - (0.17 * i) / count - next() * 0.05;
    const turn = i ? (next() - 0.5) * 0.14 : 0;
    const book = new THREE.Group();
    book.rotation.y = turn;
    g.add(book);
    const color = i === count - 1 ? c : covers[i % covers.length];
    const dark = new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 }).l < 0.4;
    const books = new Books();
    books.flat(0, y, (d * size) / 2, w * size, thick, d * size, color, dark ? '#e0d2b4' : '#5a4c40', next());
    books.addTo(book);
    y += thick;
  });
}

/** A low, long Danish bookcase: thick oak boards, a short row over a tall one, every other bay open at the back. */
export function lowShelf(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const board = Math.min(1.5, h / 12);
  const foot = Math.min(1.2, h / 12);
  const open = h - foot - 3 * board;
  const lower = open * 0.56;
  const middle = foot + board + lower;
  const oak = wood(c);
  for (const y of [foot, middle, h - board]) box(g, w, board, d, 0, y, 0, oak, 0.12);

  const bays = Math.max(1, Math.round(w / 21));
  const pitch = (w - board) / bays;
  const books = new Books();
  const rows = [[foot + board, lower], [middle + board, open - lower]];
  for (let i = 0; i <= bays; i++) {
    const x = -w / 2 + board / 2 + i * pitch;
    box(g, board, foot, d - 1.5, x, 0, 0, shade(c, 0.85));
    rows.forEach(([y, tall], row) => {
      box(g, board, tall, d - 0.3, x, y, 0, oak);
      if (i === bays) return;
      if (i % 2 === 0) box(g, pitch - board, tall, 0.4, x + pitch / 2, y, -d / 2 + 0.3, wood(shade(c, 0.8)));
      books.fill(x + board / 2, x + pitch - board / 2, y, tall, d / 2 - 1, d - 2, 1 + i * 2 + row, (i + row) % 2 === 1);
    });
  }
  books.addTo(g);
}

/** A floating oak shelf holding books, with the end past them left clear for something else to stand on. */
export function openShelf(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const board = shelfBoard(h);
  box(g, w, board, d, 0, 0, 0, wood(c), 0.12);
  const books = new Books();
  // Books fill the left two thirds, with a flat stack holding the row up. Width varies the selection.
  books.fill(-w / 2 + 1.5, -w / 2 + w * 0.7, board, h - board, d / 2 - 0.7, d - 1.3, 40 + Math.round(w), true);
  books.addTo(g);
}

/** The same shelf with a small vase at its clear end. */
export function wallShelf(g: THREE.Group, w: number, d: number, h: number, c: string) {
  openShelf(g, w, d, h, c);
  const board = shelfBoard(h);
  const size = Math.min(1, w / 20, d / 6, (h - board) / 7);
  const vase = new THREE.Group();
  vase.position.set(w * 0.38, board, 0);
  vase.scale.setScalar(size);
  g.add(vase);
  const clay = paint('#f1e9dd', { roughness: 0.9 });
  cylinder(vase, 2.1, 1.3, 2.4, 0, 0, 0, clay, 32);
  cylinder(vase, 0.9, 2.1, 2, 0, 2.4, 0, clay, 32);
  cylinder(vase, 1.1, 0.9, 1, 0, 4.4, 0, clay, 32);
}
