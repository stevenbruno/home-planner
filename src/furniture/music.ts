import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, cylinder, paint, shade } from '../scene/primitives';
import { Books, dice } from './books';
import { shelfBoard } from './catalog';
import { wood } from './finishes';

const SLEEVES = [
  '#e9e1d0', '#c9b48f', '#b5593c', '#2f4a43', '#3c4246', '#d3a56b', '#6f8799', '#f1ece0', '#7a3b2c', '#8c8f6a', '#24272a', '#d8cbb8',
];

/** A top or shelf whose front right corner is rounded off, so that nobody walks into it. */
function roundedBoard(g: THREE.Object3D, w: number, d: number, thick: number, y: number, look: THREE.Material) {
  const r = d * 0.8;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, -d / 2);
  shape.lineTo(w / 2, -d / 2);
  shape.lineTo(w / 2, d / 2 - r);
  shape.absarc(w / 2 - r, d / 2 - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-w / 2, d / 2);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 28 });
  // Extruded faces map the grain once per inch. Stretch it to match the boxes.
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w, uv.getY(i) / d);
  const mesh = new THREE.Mesh(geometry.rotateX(Math.PI / 2), look);
  mesh.position.y = y + thick;
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
}

/** Album sleeves standing in a bay, spines at z = front. The bay is mostly full, and the last few lean into the gap. */
export function albumRow(from: number, to: number, y: number, tall: number, deep: number, front: number, next: () => number) {
  const albums: THREE.BufferGeometry[] = [];
  const full = from + (to - from) * (0.72 + 0.25 * next());
  for (let at = from + 0.1; at < full;) {
    const thick = 0.14 + next() * 0.2;
    const lean = at > full - 1.6 ? 0.09 : 0;
    const part = new THREE.BoxGeometry(thick * 0.9, tall, deep)
      .translate(0, tall / 2, 0).rotateZ(lean).translate(at + thick / 2 + lean * 9, y, front - deep / 2 - next() * 0.3);
    const color = new THREE.Color(SLEEVES[Math.floor(next() * SLEEVES.length)]);
    const colors = new Float32Array(part.attributes.position.count * 3);
    for (let n = 0; n < colors.length; n += 3) colors.set([color.r, color.g, color.b], n);
    albums.push(part.setAttribute('color', new THREE.BufferAttribute(colors, 3)));
    at += thick;
  }
  return albums;
}

/** Draws rows of albums as one mesh. */
export function addAlbums(g: THREE.Object3D, albums: THREE.BufferGeometry[]) {
  if (!albums.length) return;
  const sleeves = new THREE.Mesh(mergeGeometries(albums), paint('#ffffff', { vertexColors: true, roughness: 0.75 }));
  for (const part of albums) part.dispose();
  sleeves.castShadow = sleeves.receiveShadow = true;
  g.add(sleeves);
}

/** A low record cabinet: albums below, a slim open shelf above, and one rounded display end. */
export function recordConsole(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const look = wood(c), dark = wood(shade(c, 0.72));
  const board = Math.min(1.1, h / 14), foot = Math.min(1.8, h / 10);
  const end = Math.min(d * 0.85, w / 3);
  const low = foot + board;
  const lower = Math.min(13.4, (h - foot - 3 * board) * 0.72);
  const middle = low + lower;
  for (const y of [foot, middle, h - board]) roundedBoard(g, w, d, board, y, look);
  box(g, w - end - 2, foot, d - 4, -end / 2, 0, -0.5, dark);
  const right = w / 2 - end;
  box(g, w - end, h - foot - 1, 0.4, -end / 2, foot + 0.5, -d / 2 + 0.25, dark);

  const bays = Math.max(1, Math.round((w - end) / 15));
  const pitch = (right + w / 2 - board) / bays;
  const albums: THREE.BufferGeometry[] = [];
  const books = new Books();
  const next = dice(907);
  for (let i = 0; i <= bays; i++) {
    const x = -w / 2 + board / 2 + i * pitch;
    box(g, board, h - foot - board, d - 0.3, x, foot + board / 2, 0, look);
    if (i === bays) break;
    const from = x + board / 2, to = x + pitch - board / 2;
    albums.push(...albumRow(from, to, low, Math.min(12.3, lower - 0.6), Math.min(12.3, d - 1.6), d / 2 - 0.9, next));
    const y = middle + board, room = h - board - y;
    const mid = (from + to) / 2;
    if (i === 1 && pitch > 12) {
      // Receiver
      box(g, pitch - 3, Math.min(4.4, room - 0.5), d - 4, mid, y, 0.8, '#26282a', 0.2);
      box(g, pitch - 3.6, Math.min(3.8, room - 1), 0.1, mid, y + 0.3, d / 2 - 1.2, paint('#b9b4a8', { metalness: 0.4, roughness: 0.4 }), 0.05);
      for (const s of [-1, 1]) {
        cylinder(g, 0.7, 0.7, 0.5, mid + s * (pitch / 2 - 3.4), y + 1.6, d / 2 - 0.95, '#2b2d2f', 24).rotation.x = Math.PI / 2;
      }
    } else if (i % 2 === 0) {
      let up = 0;
      for (let k = 0; k < 3 && up + 1.2 < room; k++) {
        const thick = 0.9 + next() * 0.4;
        books.flat(mid + next() - 0.5, y + up, d / 2 - 1.2, 10 - k * 0.7, thick, 8, SLEEVES[(i * 3 + k * 5) % SLEEVES.length], '#5a4c40', 0.6);
        up += thick;
      }
    } else {
      cylinder(g, 3, 1.4, Math.min(2.4, room - 0.5), mid, y, 1, paint('#ddd3c3', { roughness: 0.9 }), 32);
    }
  }
  addAlbums(g, albums);
  books.addTo(g);

  // A vase in the rounded end.
  const x = w / 2 - end * 0.55;
  const glaze = paint('#6f8a86', { roughness: 0.45 });
  const s = Math.min(1, lower / 12, end / 10);
  cylinder(g, 1.1 * s, 3 * s, 4.6 * s, x, low + 2.6 * s, -1, glaze, 32);
  cylinder(g, 3 * s, 2.2 * s, 2.6 * s, x, low, -1, glaze, 32);
  cylinder(g, 1.3 * s, 1 * s, 2.6 * s, x, low + 7.2 * s, -1, glaze, 32);
}

/** A belt-drive record player with a record on. The color is its plinth. */
export function turntable(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  // Drawn 17 wide, 14 deep and 5 tall, then fitted to the piece's size.
  const g = new THREE.Group();
  g.scale.set(w / 17, h / 5, d / 14);
  parent.add(g);
  const steel = paint('#c9ccce', { metalness: 0.6, roughness: 0.3 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) cylinder(g, 0.8, 0.9, 0.8, a * 6.6, 0, b * 5.2, '#1d1f20', 20);
  box(g, 17, 2.2, 14, 0, 0.8, 0, wood(c), 0.25);
  cylinder(g, 5.9, 5.9, 0.7, -1.7, 3, 0, steel, 64);
  cylinder(g, 5.8, 5.8, 0.12, -1.7, 3.7, 0, paint('#141516', { roughness: 0.3 }), 64);
  cylinder(g, 1.9, 1.9, 0.04, -1.7, 3.82, 0, '#b5593c', 40);
  cylinder(g, 0.14, 0.14, 0.6, -1.7, 3.8, 0, steel, 12);
  cylinder(g, 1.1, 1.2, 1, 6.4, 3, -4.4, '#2a2c2e', 28);
  cylinder(g, 0.4, 0.4, 1, 6.4, 4, -4.4, steel, 16);
  const arm = box(g, 0.3, 0.3, 9.4, 5, 4.4, -0.3, steel, 0.1);
  arm.rotation.y = -0.32;
  box(g, 0.8, 0.5, 1.4, 3.35, 4, 4.2, '#1d1f20', 0.12).rotation.y = -0.32;
  cylinder(g, 0.6, 0.6, 0.35, 6.4, 3, 5, steel, 20);
}

/** A picture ledge with album sleeves leaning on it. The covers are made up. */
export function recordLedge(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const look = wood(c);
  const board = Math.min(0.9, shelfBoard(h));
  box(g, w, board, d, 0, 0, 0, look, 0.08);
  box(g, w, board + 0.9, 0.5, 0, 0, d / 2 - 0.25, look, 0.08);
  const size = Math.min(12.3, h - board);
  const count = Math.max(1, Math.floor((w - 1) / (size + 1.1)));
  const next = dice(Math.round(w * 4));
  // Width picks which covers show, so that two ledges can hold different ones.
  const first = Math.round(w * 2) % 8;
  for (let i = 0; i < count; i++) {
    const cover = new THREE.Group();
    cover.position.set((i - (count - 1) / 2) * (w / count) + (next() - 0.5) * 0.6, board, -0.1);
    cover.rotation.x = -Math.min(0.12, (d - 1.4) / size / 2);
    g.add(cover);
    sleeve(cover, size * Math.cos(0.12), (first + i * 3) % 8);
  }
}

function sleeve(g: THREE.Group, s: number, design: number) {
  const [ground, a, b] = [
    ['#e8dcc4', '#c4552f', '#2f3b3a'], ['#2f4a43', '#e0c48c', '#b5593c'], ['#c98d4a', '#f2e6cf', '#5b2f22'], ['#26292c', '#e6d9bf', '#c4552f'],
    ['#efe6d6', '#6f8799', '#d3a56b'], ['#9b4a30', '#f0d9b0', '#2b2724'], ['#7f8a63', '#f1e8d4', '#33402f'], ['#d9c3a5', '#38556f', '#b5593c'],
  ][design];
  box(g, s, s, 0.16, 0, 0, 0, paint(ground, { roughness: 0.7 }), 0.03);
  const flat = (geometry: THREE.BufferGeometry, x: number, y: number, color: string, layer: number, turn = 0) => {
    const mesh = new THREE.Mesh(geometry, paint(color, { roughness: 0.7 }));
    mesh.position.set(x * s, y * s, 0.1 + layer * 0.02);
    mesh.rotation.z = turn;
    g.add(mesh);
  };
  const disc = (r: number, from = 0, sweep = Math.PI * 2) => new THREE.CircleGeometry(r * s, 40, from, sweep);
  const bar = (w: number, h: number) => new THREE.PlaneGeometry(w * s, h * s);
  if (design % 4 === 0) {
    flat(disc(0.27), 0, 0.56, a, 1);
    for (let k = 0; k < 4; k++) flat(bar(1, 0.035), 0, 0.3 - k * 0.075, b, 2);
  } else if (design % 4 === 1) {
    for (let k = 0; k < 4; k++) flat(disc(0.42 - k * 0.1, 0, Math.PI), 0, 0.12, k % 2 ? b : a, k + 1);
    flat(bar(0.5, 0.04), 0, 0.82, a, 1);
  } else if (design % 4 === 2) {
    flat(disc(0.2), -0.18, 0.66, a, 1);
    flat(disc(0.45, 0, Math.PI), 0.15, 0.001, b, 2);
    flat(disc(0.3, 0, Math.PI), -0.2, 0.001, a, 3);
  } else {
    for (let k = 0; k < 5; k++) flat(bar(0.09, 0.35 + (k * 7 % 5) * 0.09), -0.3 + k * 0.15, 0.12 + (0.35 + (k * 7 % 5) * 0.09) / 2, k % 2 ? b : a, 1);
    flat(bar(0.66, 0.03), 0, 0.88, a, 1);
  }
}

/** A television flat on the wall. */
export function wallTelevision(g: THREE.Group, w: number, d: number, h: number, c: string) {
  box(g, w * 0.4, h * 0.4, d * 0.6, 0, h * 0.3, -d * 0.2, '#101112');
  box(g, w, h, d * 0.5, 0, 0, d * 0.25 - 0.06, paint(c, { roughness: 0.36 }), 0.25);
  box(g, w - 0.8, h - 1, 0.1, 0, 0.6, d / 2 - 0.05, paint('#2b2c2e', { roughness: 0.14 }), 0.04);
}
