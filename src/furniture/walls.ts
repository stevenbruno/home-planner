import * as THREE from 'three';
import { box, paint, shade } from '../scene/primitives';
import { wood } from './finishes';

/** Left, bottom, width and height of each frame, on a wall 74 wide and 38 tall. */
const FRAMES = [
  [0, 10, 17, 24], [3, 0, 14, 8], [19, 18, 15, 20], [19, 0, 22, 16], [36, 18, 22, 16], [43, 3, 13, 13], [60, 14, 14, 20], [58, 1, 16, 11],
];

type Mark = (w: number, h: number, dot: (r: number, x: number, y: number, c: string, half?: boolean) => void,
  bar: (w: number, h: number, x: number, y: number, c: string) => void) => void;

const [INK, RUST, OCHRE, GREEN, BLUE, CLAY] = ['#2b2724', '#a8532f', '#c9973f', '#4f6350', '#46606c', '#cf9a7c'];

/** What each print shows. Sizes are inches from the middle of the picture. */
const PRINTS: Mark[] = [
  (w, h, dot, bar) => { bar(w, h * 0.3, 0, -h * 0.35, GREEN); dot(w * 0.3, 0, -h * 0.2, RUST, true); dot(w * 0.13, w * 0.18, h * 0.28, OCHRE); },
  (w, h, _dot, bar) => { [BLUE, CLAY, OCHRE, RUST].forEach((c, k) => bar(w * 0.9, h * 0.14, 0, h * (0.33 - k * 0.22), c)); },
  (w, h, dot, bar) => { bar(0.35, h * 0.62, 0, -h * 0.08, GREEN); for (let k = 0; k < 5; k++) dot(w * (0.2 - k * 0.022), (k % 2 ? 1 : -1) * w * 0.15, h * (-0.24 + k * 0.12), k % 2 ? GREEN : '#7f8f6d', true); },
  (w, h, dot, bar) => { bar(w, h * 0.34, 0, -h * 0.33, BLUE); dot(h * 0.24, -w * 0.2, -h * 0.16, OCHRE, true); dot(h * 0.32, w * 0.2, -h * 0.16, RUST, true); },
  (w, h, dot) => { for (let k = -2; k <= 2; k++) dot(h * (0.2 - Math.abs(k) * 0.045), k * w * 0.18, 0, k ? INK : OCHRE); },
  (w, _h, dot) => { [RUST, CLAY, '#f0e8da', INK].forEach((c, k) => dot(w * (0.4 - k * 0.1), 0, 0, c)); },
  (w, h, dot, bar) => { bar(w, h * 0.2, 0, -h * 0.4, CLAY); dot(w * 0.24, 0, -h * 0.14, BLUE); bar(w * 0.18, h * 0.2, 0, h * 0.06, BLUE); for (const s of [-1, 0, 1]) dot(w * 0.1, s * w * 0.16, h * (0.27 - Math.abs(s) * 0.06), s ? OCHRE : RUST); },
  (w, h, _dot, bar) => { [[-0.27, 0.6, INK], [-0.05, 0.36, RUST], [0.15, 0.74, OCHRE], [0.33, 0.48, GREEN]].forEach(([x, t, c]) => bar(w * 0.15, h * Number(t), w * Number(x), h * (Number(t) / 2 - 0.4), String(c))); },
];

/** A cluster of small framed prints, hung close together. The color is the wooden frames; some are black or brass. */
export function galleryWall(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  // Drawn 74 wide, 38 tall and 1 deep, then fitted to the piece's size.
  const g = new THREE.Group();
  g.scale.set(w / 74, h / 38, d);
  parent.add(g);
  const looks = [wood(c), paint('#1f1d1b', { roughness: 0.5 }), paint('#b8924f', { metalness: 0.55, roughness: 0.4 })];
  FRAMES.forEach(([left, low, wide, tall], k) => {
    const frame = new THREE.Group();
    frame.position.set(left + wide / 2 - 37, low + tall / 2, -0.5);
    g.add(frame);
    box(frame, wide, tall, 0.84, 0, -tall / 2, 0.42, looks[[0, 1, 1, 0, 2, 0, 0, 1][k]], 0.08);
    box(frame, wide - 1.3, tall - 1.3, 0.06, 0, -tall / 2 + 0.65, 0.87, '#f4efe5');
    // The print sits inside a mat. Later shapes lie a hair in front of earlier ones.
    const [pw, ph] = [wide - 4, tall - 4];
    let z = 0.932;
    const add = (geometry: THREE.BufferGeometry, x: number, y: number, color: string) => {
      const mesh = new THREE.Mesh(geometry, paint(color, { roughness: 0.95 }));
      mesh.position.set(x, y, z += 0.007);
      mesh.receiveShadow = true;
      frame.add(mesh);
    };
    add(new THREE.PlaneGeometry(pw, ph), 0, 0, k % 3 === 1 ? '#e9dcc6' : '#eee4d3');
    PRINTS[k](pw, ph,
      (r, x, y, color, half) => add(new THREE.CircleGeometry(r, 40, 0, half ? Math.PI : Math.PI * 2), x, y, color),
      (bw, bh, x, y, color) => add(new THREE.PlaneGeometry(bw, bh), x, y, color));
  });
}

/** Painted half-height paneling: upright boards under a small ledge. */
export function wallPanel(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const look = paint(c, { roughness: 0.7 }), groove = shade(c, 0.72);
  box(g, w, h - 1, d * 0.5, 0, 0, -d * 0.25, look);
  const boards = Math.max(1, Math.round(w / 4));
  for (let k = 1; k < boards; k++) box(g, 0.16, h - 3.6, 0.04, -w / 2 + (k * w) / boards, 0.4, 0.02, groove);
  box(g, w, 2.4, d * 0.75, 0, h - 3.2, -d * 0.125, look, 0.05);
  box(g, w, 0.9, d, 0, h - 0.9, 0, look, 0.1);
}
