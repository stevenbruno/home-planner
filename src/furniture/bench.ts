import * as THREE from 'three';
import { box, paint, shade } from '../scene/primitives';
import { Books } from './books';
import { wood } from './finishes';

/** Solid wood bench: a thick plank on two boards that splay outward, with a shelf between them. */
export function woodBench(parent: THREE.Group, w: number, d: number, h: number, color: string) {
  // Drawn 36 wide, 11 deep and 18 tall, then fitted to the piece's size.
  const g = new THREE.Group();
  g.scale.set(w / 36, h / 18, d / 11);
  parent.add(g);
  const top = 1.9, rise = 18 - top;
  // Middle of a side board at height y: 16.2 out at the floor, 13.6 under the top.
  const splay = (y: number) => 16.2 - (2.6 * y) / rise;

  box(g, 36, top, 11, 0, rise, 0, wood(color), 0.22);
  for (const s of [-1, 1]) {
    const board = box(g, 1.7, rise, 10.2, 0, 0, 0, wood(shade(color, 0.86)), 0.14);
    const { position: p, uv } = board.geometry.attributes;
    for (let i = 0; i < p.count; i++) {
      p.setX(i, p.getX(i) + s * splay(p.getY(i) + rise / 2));
      uv.setXY(i, uv.getY(i), uv.getX(i)); // grain runs up the board
    }
    board.geometry.computeVertexNormals();
  }
  box(g, 2 * splay(3.6) - 1.6, 1.6, 9.8, 0, 2.8, 0, wood(shade(color, 0.95)), 0.16);
}

const OAK = '#b98a5a';

/** A long, low oak bookcase to sit on: open bays of books under a velvet cushion. The color is the cushion. */
export function libraryBench(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const look = wood(OAK);
  const board = Math.min(1.2, h / 12), soft = Math.min(3, h * 0.18), plinth = Math.min(1, h / 16);
  const top = h - soft;
  box(g, w - 0.6, plinth, d - 1.6, 0, 0, -0.5, wood(shade(OAK, 0.7)));
  for (const y of [plinth, top - board]) box(g, w, board, d, 0, y, 0, look, 0.1);
  box(g, w - 1, top - plinth - 1, 0.4, 0, plinth + 0.5, -d / 2 + 0.3, wood(shade(OAK, 0.78)));

  const bays = Math.max(1, Math.round(w / 21));
  const pitch = (w - board) / bays;
  const floor = plinth + board, tall = top - board - floor;
  const books = new Books();
  for (let i = 0; i <= bays; i++) {
    const x = -w / 2 + board / 2 + i * pitch;
    box(g, board, tall, d - 0.2, x, floor, 0, look, 0.06);
    if (i === bays) break;
    const [a, b] = [x + board / 2, x + pitch - board / 2];
    // Every other bay is part empty, with a large book leaning face out.
    const shown = i % 2 === 1 && tall > 5 && b - a > 14;
    books.fill(a, shown ? a + (b - a) * 0.38 : b - (b - a) * 0.12, floor, tall, d / 2 - 1, d - 2, 733 + i * 7, false);
    if (!shown) continue;
    const size = Math.min(10, tall * 0.86, (b - a) * 0.5);
    const book = new THREE.Group();
    book.position.set(b - size / 2 - 0.8, floor + 0.05, d / 2 - 5);
    book.rotation.x = -0.16;
    g.add(book);
    box(book, size, size, 0.8, 0, 0, 0, i % 4 === 1 ? '#a77a45' : '#5c6b62', 0.06);
    box(book, size * 0.5, size * 0.38, 0.04, 0, size * 0.42, 0.4, '#e6d9bd');
  }
  books.addTo(g);
  velvet(g, w - 1.4, soft, d - 1, top, c);
}

/** A stuffed cushion with soft edges, faint creases across it, and velvet that catches the light unevenly. */
function velvet(g: THREE.Group, w: number, h: number, d: number, y: number, c: string) {
  const geometry = new THREE.BoxGeometry(w, h, d, Math.max(8, Math.min(200, Math.round(w * 2))), 10, 28);
  const p = geometry.attributes.position;
  const half = new THREE.Vector3(w, h, d).multiplyScalar(0.5);
  const r = Math.min(half.x, half.y, half.z) * 0.9;
  const inner = half.clone().subScalar(r);
  const at = new THREE.Vector3(), core = new THREE.Vector3();
  const colors = new Float32Array(p.count * 3);
  const base = new THREE.Color(c);
  for (let i = 0; i < p.count; i++) {
    at.fromBufferAttribute(p, i);
    core.copy(at).clamp(inner.clone().negate(), inner);
    at.sub(core).setLength(r).add(core);
    const crease = Math.sin(at.x * 0.9 + 1.3 * Math.sin(at.z * 0.45) + 2 * Math.sin(at.x * 0.13)) ** 8;
    const upper = Math.max(0, at.y / half.y);
    // Creases fade out toward the middle of the seat.
    const edge = 0.35 + 0.65 * Math.abs(at.z / half.z);
    at.y -= 0.16 * crease * upper * edge * Math.min(1, h / 3);
    p.setXYZ(i, at.x, at.y, at.z);
    const nap = 0.94 - 0.14 * crease * edge + 0.08 * Math.sin(at.x * 0.31 + at.z * 0.5) + 0.1 * upper;
    colors.set([base.r * nap, base.g * nap, base.b * nap], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, paint('#ffffff', { vertexColors: true, roughness: 0.92 }));
  mesh.position.y = y + h / 2;
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
}
