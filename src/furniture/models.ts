import * as THREE from 'three';
import { readingNook } from './nook';
import { bed, ceni } from './upholstery';
import { archMirror, mirror, television } from './casework';
import { cloth, layTextures, wood } from './finishes';
import { aeron } from './aeron';
import { safari } from './safari';
import { sledChair, sledOttoman } from './sled';
import { counterStool } from './barstool';
import { libraryBench, woodBench } from './bench';
import { juteRug, stripedRug, vintageRug } from './rugs';
import { shoeShelf } from './shoes';
import { boxShelf, hookRail, oliveBranches, plantShelf, shoeBench } from './entry';
import { bookPile, lowShelf, openShelf, wallShelf } from './books';
import { vine } from './vine';
import { bostonFern, calathea, hoya, moneyTree, parlorPalm, peperomia } from './greenery';
import { recordConsole, recordLedge, turntable, wallTelevision } from './music';
import { catCabinet, cornerShelf, halfLibrary, libraryCase, wallLibrary } from './library';
import { basket, figTree, loungeChair, pothos, pouf, sconce, throwBlanket } from './cozy';
import { boxBed, deskLibrary, drape, lantern, paperLamp, pebbleTable, slatScreen } from './alcove';
import { domeLamp } from './domelamp';
import { pedestalTable } from './pedestal';
import { banquette, columnTable, guitarAmp, railChair } from './dining';
import { galleryWall, wallPanel } from './walls';
import { pillow } from './pillow';
import { wineRack } from './winerack';
import { painting } from '../scene/art';
import { CATALOG } from './catalog';
import type { Item } from '../types';
import { SHADE } from '../scene/daytime';
import { box, cylinder, paint, shade, slab } from '../scene/primitives';

/** Builds a piece centered on the origin with its back at -z. */
type Model = (g: THREE.Group, w: number, d: number, h: number, color: string) => void;

const DARK_WOOD = '#8a5f3a';
const METAL = '#2b2f31';
const SIDES = [-1, 1];

function legs(g: THREE.Group, w: number, d: number, h: number, color: string, inset = 2, radius = 0.9) {
  for (const a of SIDES) {
    for (const b of SIDES) {
      cylinder(g, radius, radius * 0.7, h, a * (w / 2 - inset), 0, b * (d / 2 - inset), color, 10);
    }
  }
}

const smallTable: Model = (g, w, d, h, c) => {
  legs(g, w, d, h - 1.2, c, 1.3, 0.7);
  box(g, w, 1.2, d, 0, h - 1.2, 0, wood(c), 0.4);
  box(g, w - 1, 1, d - 1, 0, 7, 0, c);
};

// Fade inward from the actual Strat outline, including the waist and both horns.
let burst: THREE.DataTexture | undefined;
function sunburst(outline: [number, number][]) {
  if (burst) return burst;
  const width = 280, height = 360;
  const pixels = new Uint8ClampedArray(width * height * 4);
  const edge = new THREE.CatmullRomCurve3(outline.map(([x, y]) => new THREE.Vector3(x, y, 0)), true).getPoints(320);
  const black = new THREE.Color('#13090a'), red = new THREE.Color('#980e03'), amber = new THREE.Color('#e88818');
  const color = new THREE.Color();
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const x = i / 20 - 7, y = j / 20 - 0.5;
      let squared = Infinity;
      for (const p of edge) squared = Math.min(squared, (p.x - x) ** 2 + (p.y - y) ** 2);
      const distance = Math.sqrt(squared);
      color.copy(black).lerp(red, THREE.MathUtils.smoothstep(distance, 0.45, 1.45))
        .lerp(amber, THREE.MathUtils.smoothstep(distance, 1.35, 2.65))
        .multiplyScalar(0.95 + 0.05 * Math.sin(x * 35 + Math.sin(y))).convertLinearToSRGB();
      const k = (j * width + i) * 4;
      pixels[k] = color.r * 255;
      pixels[k + 1] = color.g * 255;
      pixels[k + 2] = color.b * 255;
      pixels[k + 3] = 255;
    }
  }
  burst = new THREE.DataTexture(new Uint8Array(pixels.buffer), width, height);
  burst.colorSpace = THREE.SRGBColorSpace;
  burst.minFilter = THREE.LinearMipmapLinearFilter;
  burst.magFilter = THREE.LinearFilter;
  burst.generateMipmaps = true;
  burst.needsUpdate = true;
  return burst;
}

/** A round part facing forward. */
function disc(g: THREE.Object3D, radius: number, thick: number, x: number, y: number, z: number, look: string | THREE.Material) {
  cylinder(g, radius, radius, thick, x, y - thick / 2, z + thick / 2, look, 32).rotation.x = Math.PI / 2;
}

const CHROME = paint('#c9ccce', { metalness: 0.5, roughness: 0.3 });

/** Wall hook, strings and frets, shared by both guitars. Measured in inches from the wall. */
function guitarFittings(g: THREE.Object3D, o: { nut: number; bridge: number; end: number; face: number; inlay: string }) {
  box(g, 2.4, 4, 0.7, 0, o.nut - 0.5, 0.35, '#2a1f18', 0.3);
  for (const s of SIDES) box(g, 0.5, 0.5, o.face, s * 1.5, o.nut - 0.9, o.face / 2, '#1a1b1c', 0.2);
  // Frets get closer together toward the body.
  const scale = o.nut - o.bridge;
  for (let n = 1; n <= 20; n++) {
    const y = o.bridge + scale / 2 ** (n / 12);
    if (y > o.end) box(g, 1.9, 0.08, 0.06, 0, y, o.face + 0.02, CHROME);
    const middle = (y + o.bridge + scale / 2 ** ((n - 1) / 12)) / 2;
    if ([3, 5, 7, 9, 12, 15].includes(n) && middle > o.end) disc(g, 0.18, 0.04, 0, middle, o.face, o.inlay);
  }
  for (let n = 0; n < 6; n++) box(g, 0.05, scale, 0.05, -0.75 + n * 0.3, o.bridge, o.face + 0.15, CHROME);
}

const MODELS: Record<string, Model> = {
  sofa: ceni,
  bed,
  rug(g, w, d, _h, c) {
    box(g, w, 0.4, d, 0, 0.15, 0, shade(c, 0.8));
    box(g, w - 5, 0.5, d - 5, 0, 0.15, 0, cloth(c));
    for (let k = 1; k < 6; k++) box(g, w - 12, 0.56, 1.1, 0, 0.15, -d / 2 + (k * d) / 6, shade(c, 1.18));
  },
  vintage: vintageRug,
  striped: stripedRug,
  dining(g, w, d, h, c) {
    legs(g, w, d, h - 1.5, c, 3, 1.3);
    box(g, w, 1.5, d, 0, h - 1.5, 0, wood(c), 0.6);
  },
  chair(g, w, d, h, c) {
    legs(g, w, d, 17, DARK_WOOD);
    box(g, w, 2, d, 0, 17, 0, cloth(c), 0.9);
    box(g, w, h - 23, 1.6, 0, 23, -d / 2 + 1, c, 0.7);
    for (const s of SIDES) box(g, 1.2, h - 18, 1.2, s * (w / 2 - 2), 18, -d / 2 + 1, DARK_WOOD);
  },
  stool(g, w, d, h, c) {
    legs(g, w, d, h - 2, METAL, 2.5, 0.7);
    cylinder(g, w / 2, w / 2, 2, 0, h - 2, 0, wood(c), 48);
    for (const s of SIDES) {
      box(g, w - 5, 0.65, 0.65, 0, 8, s * (d / 2 - 2.5), METAL, 0.3);
      box(g, 0.65, 0.65, d - 5, s * (w / 2 - 2.5), 8, 0, METAL, 0.3);
    }
  },
  counterstool: counterStool,
  desk(g, w, d, h, c) {
    legs(g, w, d, h - 1.4, METAL, 2, 0.8);
    box(g, w, 1.4, d, 0, h - 1.4, 0, wood(c), 0.5);
    box(g, 13, 0.6, 9, 0, h, 1, '#c9cccd');
    box(g, 11.7, 0.1, 4.4, 0, h + 0.58, -0.7, '#36393c', 0.05);
    box(g, 4.5, 0.06, 2.7, 0, h + 0.58, 3.2, '#92999e', 0.03);
    box(g, 13, 8.5, 0.5, 0, h + 0.3, -4, '#2a2e31').rotation.x = -0.2;
  },
  dchair: aeron,
  piano(g, w, d, h, c) {
    for (const s of SIDES) {
      box(g, 1.4, h - 5, 1.6, s * (w / 2 - 5), 0, -2, c);
      box(g, 1.4, 1.4, d, s * (w / 2 - 5), 0, 0, c);
    }
    box(g, w, 4, d, 0, h - 5, 0, c, 0.6);
    box(g, w - 4, 0.8, 5.6, 0, h - 1.2, d / 2 - 3.4, '#fafaf7');
    box(g, w - 5, 0.3, 2.2, 0, h - 1, -2.9, '#131518', 0.13);
    box(g, 4, 0.16, 1.45, 0, h - 0.7, -2.9, '#526471', 0.08);
    for (const s of SIDES) cylinder(g, 0.55, 0.6, 0.5, s * (w / 2 - 4), h - 0.7, -2.9, METAL);
    const keys = Math.floor((w - 5) / 1.25);
    for (let k = 0; k < keys; k++) {
      box(g, 0.045, 0.05, 5.4, -(w - 5) / 2 + k * 1.25 + 0.6, h - 0.41, d / 2 - 3.4, METAL);
      if (![2, 6].includes(k % 7)) box(g, 0.55, 0.6, 3.4, -(w - 5) / 2 + k * 1.25 + 0.6, h - 0.5, d / 2 - 4.5, '#111314');
    }
  },
  pstool(g, w, d, h, c) {
    legs(g, w, d, h - 3, c, 2, 0.8);
    box(g, w, 3, d, 0, h - 3, 0, c, 1.2);
  },
  tv: television,
  lamp(g, w, _d, h, c) {
    cylinder(g, w * 0.42, w * 0.45, 1, 0, 0, 0, METAL, 28);
    cylinder(g, 0.42, 0.42, h - 12, 0, 1, 0, METAL);
    for (const y of [1, h - 13.5]) cylinder(g, 0.76, 0.8, 1.5, 0, y, 0, '#a78350', 24);
    // The shade is lit cloth; a touch of the piece's color shows through at the rim.
    cylinder(g, w * 0.36, w * 0.5, 11.9, 0, h - 11.95, 0, SHADE, 28).castShadow = false;
    cylinder(g, w * 0.36, w * 0.365, 0.24, 0, h - 0.24, 0, '#edd5ac', 36).castShadow = false;
    cylinder(g, w * 0.505, w * 0.505, 0.6, 0, h - 12, 0, c, 28).castShadow = false;
  },
  tablelamp(g, w, d, h, c) {
    // A glazed gourd base under a tapered shade.
    const glaze = paint(c, { roughness: 0.3 });
    const brass = paint('#a78350', { metalness: 0.5, roughness: 0.4 });
    const drop = h * 0.44, base = h - drop;
    cylinder(g, w * 0.21, w * 0.22, h * 0.03, 0, 0, 0, brass, 32);
    const outline = [[0.17, 0.03], [0.27, 0.14], [0.31, 0.32], [0.26, 0.52], [0.13, 0.7], [0.08, 0.8], [0.09, 0.84]];
    const curve = new THREE.SplineCurve(outline.map(([r, y]) => new THREE.Vector2(r * w, y * base)));
    const body = new THREE.Mesh(new THREE.LatheGeometry(curve.getPoints(36), 40), glaze);
    body.castShadow = body.receiveShadow = true;
    g.add(body);
    cylinder(g, w * 0.045, w * 0.045, base * 0.2, 0, base * 0.83, 0, brass);
    cylinder(g, w * 0.33, w * 0.485, drop - 0.1, 0, base, 0, SHADE, 40).castShadow = false;
    for (const [r, y] of [[0.336, h - 0.2], [0.5, base]]) {
      cylinder(g, w * r, w * r, 0.2, 0, y, 0, '#edd5ac', 40).castShadow = false;
    }
    g.scale.z = d / w;
  },
  litter(g, w, d, h, c) {
    // An open tray, with the front cut lower to step over.
    const rim = shade(c, 1.12), step = h * 0.62;
    box(g, w - 1, 0.6, d - 1, 0, 0, 0, c, 0.25);
    for (const s of SIDES) {
      box(g, 0.7, h - 0.3, d - 0.4, s * (w / 2 - 0.55), 0, 0, c, 0.3);
      box(g, 1.1, 0.6, d, s * (w / 2 - 0.55), h - 0.6, 0, rim, 0.28);
    }
    box(g, w - 0.4, h - 0.3, 0.7, 0, 0, -d / 2 + 0.55, c, 0.3);
    box(g, w, 0.6, 1.1, 0, h - 0.6, -d / 2 + 0.55, rim, 0.28);
    box(g, w - 0.4, step - 0.3, 0.7, 0, 0, d / 2 - 0.55, c, 0.3);
    box(g, w - 1.4, 0.6, 1.1, 0, step - 0.6, d / 2 - 0.55, rim, 0.28);
    box(g, w - 1.6, h * 0.3, d - 1.6, 0, 0.4, 0, paint('#d3c8b4', { roughness: 1 }), 0.3);
  },
  plant(g, w, d, h, c) {
    const pot = paint('#bf7953', { roughness: 0.95 });
    cylinder(g, w * 0.33, w * 0.24, h * 0.31, 0, 0, 0, pot, 36);
    cylinder(g, w * 0.35, w * 0.35, h * 0.055, 0, h * 0.28, 0, pot, 36);
    cylinder(g, w * 0.31, w * 0.31, h * 0.01, 0, h * 0.33, 0, '#443124', 36);
    for (let k = 0; k < 18; k++) {
      const t = k / 17;
      const geometry = new THREE.PlaneGeometry(2, 1, 4, 14);
      const p = geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i), v = p.getY(i) + 0.5;
        const blade = Math.sin(Math.PI * v) ** 0.75;
        const x = u * (0.006 + 0.104 * blade);
        const y = 0.33 + v * (0.33 + 0.34 * t) + blade * (1 - t) * 0.12 - 0.03 * blade * Math.abs(u);
        const z = (0.48 - 0.4 * t) * v ** 1.45 + 0.025 * blade * Math.abs(u);
        p.setXYZ(i, w * x, h * y, w * z);
      }
      geometry.computeVertexNormals();
      const leaf = new THREE.Mesh(geometry, paint(shade(c, 0.69 + (k % 5) * 0.13), { side: THREE.DoubleSide }));
      leaf.rotation.y = k * 2.4;
      leaf.castShadow = leaf.receiveShadow = true;
      g.add(leaf);
    }
    g.scale.z = d / w;
  },
  reading(g, w, d, h, c) {
    legs(g, w, d, 7, DARK_WOOD, 4, 1);
    box(g, w - 2, 5, d - 2, 0, 7, 0, shade(c, 0.88), 1.6);
    box(g, w - 10, 5, d - 8, 0, 11.5, 3, cloth(c), 2);
    box(g, w - 6, h - 12, 6, 0, 12, -d / 2 + 4.5, cloth(c), 2.6).rotation.x = -0.16;
    for (const s of SIDES) box(g, 4.5, 14, d - 3, s * (w / 2 - 2.3), 8, 1, cloth(c), 2);
  },
  safari,
  bench(g, w, d, h, c) {
    legs(g, w, d, h - 3, METAL, 3, 0.8);
    box(g, w, 1.5, d, 0, h - 3, 0, c);
    box(g, w - 1, 2.2, d - 1, 0, h - 1.8, 0, cloth('#d9d4ca'), 1);
  },
  woodbench: woodBench,
  pillow,
  vine,
  bookpile: bookPile,
  mirror,
  rack(g, w, d, h, c) {
    for (const s of SIDES) {
      cylinder(g, 0.7, 0.7, h, s * (w / 2 - 1), 0, 0, c, 10);
      box(g, 1.4, 1.4, d, s * (w / 2 - 1), 0, 0, c);
    }
    box(g, w, 1.3, 1.3, 0, h - 2, 0, c);
    ['#6f8799', '#b5593c', '#3c4246', '#d3a56b', '#8b8f93', '#38556f'].forEach((coat, k) => {
      const long = k % 2 === 1;
      const x = -w / 2 + 5 + (k * (w - 10)) / 5;
      cylinder(g, 0.1, 0.1, 3.8, x, h - 5, 0, CHROME);
      box(g, 2.8, long ? 34 : 28, d - 3, x, h - (long ? 38 : 32), 0, cloth(coat), 1.35);
      for (const s of SIDES) {
        box(g, 2.6, 21, 3.2, x, h - 26, s * (d / 2 - 2.2), cloth(shade(coat, 0.86)), 1.25).rotation.x = -s * 0.055;
      }
      box(g, 2.4, 2, 4.7, x, h - 5, 0, cloth(shade(coat, 0.8)), 0.85);
    });
  },
  night(g, w, d, h, c) {
    legs(g, w, d, 7, DARK_WOOD);
    for (const s of SIDES) box(g, 0.9, h - 7, d, s * (w / 2 - 0.45), 7, 0, wood(c), 0.12);
    for (const y of [7, h - 1]) box(g, w, 1, d, 0, y, 0, wood(c), 0.15);
    box(g, w - 1.8, h - 9, 0.4, 0, 8, -d / 2 + 0.2, wood(shade(c, 0.68)));
    box(g, w - 2, (h - 9) / 2, d - 1, 0, 8, 0, wood(shade(c, 1.08)), 0.18);
    box(g, w * 0.24, 0.5, 0.6, 0, 8 + (h - 9) / 4, d / 2 - 0.3, '#705336', 0.15);
  },
  dresser(g, w, d, h, c) {
    legs(g, w, d, 5, DARK_WOOD);
    box(g, w, h - 5, d, 0, 5, 0, wood(c), 0.6);
    const row = (h - 6) / 3;
    for (let k = 0; k < 3; k++) {
      for (const s of SIDES) {
        box(g, w / 2 - 1.5, row - 1, 0.6, (s * w) / 4, 5.8 + k * row, d / 2, wood(shade(c, 1.05)), 0.15);
        box(g, 4, 0.8, 1, (s * w) / 4, 5.8 + k * row + row * 0.6, d / 2 + 0.6, '#9a7a4a');
      }
    }
  },
  shelf(g, w, d, h, c) {
    for (const s of SIDES) box(g, 1, h, d, s * (w / 2 - 0.5), 0, 0, c);
    box(g, w, h, 0.5, 0, 0, -d / 2 + 0.3, shade(c, 0.85));
    const shelves = Math.max(2, Math.round(h / 14));
    const books = ['#6f8799', '#b5593c', '#e9e6e0', '#3c4246', '#d3a56b'];
    for (let i = 0; i <= shelves; i++) {
      const y = (i * (h - 1)) / shelves;
      box(g, w, 1, d, 0, y, 0, wood(c), 0.12);
      if (i === shelves) break;
      const count = Math.floor((w - 6) / 2.4) - (i % 3) * 2;
      for (let j = 0; j < count; j++) {
        box(g, 1.8, 7 + ((j * 7 + i * 3) % 4), d * 0.7, -w / 2 + 3 + j * 2.3, y + 1, 0, books[(j * 3 + i) % 5]);
      }
    }
  },
  round(g, w, d, h, c) {
    const top = Math.min(1.5, h / 6);
    cylinder(g, w / 2, w / 2, top, 0, h - top, 0, wood(c), 48);
    cylinder(g, w * 0.08, w * 0.12, h - top, 0, 0, 0, shade(c, 0.85), 32);
    cylinder(g, w * 0.24, w * 0.31, top, 0, 0, 0, c, 48);
    g.scale.z = d / w;
  },
  ottoman(g, w, d, h, c) {
    box(g, w * 0.86, h * 0.12, d * 0.86, 0, 0, 0, DARK_WOOD, 1);
    box(g, w, h * 0.63, d, 0, h * 0.12, 0, shade(c, 0.9), 2);
    box(g, w, h * 0.25, d, 0, h * 0.75, 0, cloth(c), 2);
  },
  coffee(g, w, d, h, c) {
    legs(g, w, d, h - 1.5, c, 3, 1);
    box(g, w, 1.5, d, 0, h - 1.5, 0, wood(c), 0.6);
  },
  electric(g, w, d, h, c) {
    // Drawn 12.8 wide, 39 tall and 4 deep, then fitted to the piece's size.
    const s = new THREE.Group();
    s.scale.set(w / 12.8, h / 39, d / 4);
    s.position.z = -d / 2;
    g.add(s);
    const maple = paint('#dcb378', { roughness: 0.5 });
    const outline: [number, number][] = [
      [0, 0], [-4, 0.5], [-6.2, 3.2], [-5.9, 6.2], [-4.7, 9], [-5.2, 12], [-5.9, 14.8], [-5.4, 17], [-4.2, 16.6],
      [-2.6, 14.4], [-1.2, 13.6], [1.2, 13.4], [2.4, 13.6], [3.8, 15], [5, 15.4], [5.6, 14], [5, 11.5], [4.5, 9],
      [5.6, 6.5], [6.4, 3.6], [4.4, 0.7],
    ];
    const finish = c === CATALOG.electric.color ? paint('#ffffff', { map: sunburst(outline), roughness: 0.25 })
      : paint(c, { roughness: 0.25 });
    const body = slab(s, outline, 1.1, 1.75, finish, 0.3);
    const { position, uv } = body.geometry.attributes;
    for (let i = 0; i < position.count; i++) uv.setXY(i, (position.getX(i) + 7) / 14, (position.getY(i) + 0.5) / 18);
    slab(s, [
      [3.6, 2.2], [4.8, 4], [3.8, 7.2], [3.6, 10], [4.4, 13.4], [2.2, 12.6], [-1.6, 12.8], [-4, 15], [-4.4, 13.4],
      [-3.4, 10.5], [-2.6, 8], [-2.4, 5], [0.5, 4.5], [2, 3.2],
    ], 2.85, 0.1, paint('#f4f2ea', { roughness: 0.4 }));
    for (const y of [5.4, 8, 10.6]) box(s, 3.2, 0.8, 0.3, 0, y, 3.05, '#ecd6a9', 0.2);
    box(s, 3, 1.3, 0.4, 0, 3.4, 3.05, CHROME, 0.1);
    for (const [x, y] of [[2.9, 6.3], [3.5, 4.9], [3.6, 3.4]]) disc(s, 0.45, 0.45, x, y, 2.95, '#f4e2c6');
    box(s, 1.1, 2.9, 0.2, 3.4, 1.05, 2.95, CHROME, 0.1).rotation.z = -0.82;
    disc(s, 0.28, 0.08, 3.4, 2.5, 3.15, '#302a26');
    box(s, 2, 20.4, 0.45, 0, 12.8, 3.06, '#573829', 0.08);
    slab(s, [
      [-1, 33], [-1.5, 34], [-1.8, 36], [-1.9, 38], [-1, 38.9], [0.4, 38.8], [1.3, 37.9], [1.2, 36.9], [0.7, 36.2],
      [0.9, 34.6], [1, 33],
    ], 2.5, 0.55, maple);
    for (let n = 0; n < 6; n++) box(s, 0.7, 0.35, 0.3, -2, 33.9 + n * 0.75, 2.75, CHROME, 0.1);
    guitarFittings(s, { nut: 33, bridge: 4, end: 13, face: 3.3, inlay: '#f4e2c6' });
  },
  acoustic(g, w, d, h, c) {
    // Drawn 15.6 wide, 41 tall and 6 deep, then fitted to the piece's size.
    const s = new THREE.Group();
    s.scale.set(w / 15.6, h / 41, d / 6);
    s.position.z = -d / 2;
    g.add(s);
    const gloss = paint(c, { roughness: 0.22 });
    const cream = paint('#e9dfc4', { roughness: 0.5 });
    const half: [number, number][] = [[5, 0.6], [7.7, 4], [7.4, 8], [5.7, 11.6], [5.4, 14], [5.8, 17], [4.4, 19.4], [1.6, 20.1]];
    const outline: [number, number][] = [[0, 0], ...half, ...half.map(([x, y]): [number, number] => [-x, y]).reverse()];
    const inset = (f: number) => outline.map(([x, y]): [number, number] => [x * f, 10 + (y - 10) * f]);
    slab(s, outline, 0.9, 4.3, gloss);
    slab(s, inset(0.985), 5.2, 0.05, cream);
    slab(s, inset(0.95), 5.25, 0.05, gloss);
    disc(s, 2.45, 0.05, 0, 13, 5.3, cream);
    disc(s, 2.2, 0.05, 0, 13, 5.34, gloss);
    disc(s, 1.95, 0.05, 0, 13, 5.38, '#070707');
    box(s, 6, 1.3, 0.4, 0, 5.6, 5.45, '#3b281d', 0.15);
    box(s, 2, 15.4, 0.9, 0, 19.6, 4.75, gloss, 0.2);
    box(s, 2.1, 20, 0.25, 0, 15, 5.4, '#3b281d');
    slab(s, [[-1, 35], [-1.6, 36.2], [-1.5, 38.5], [-1.7, 40.4], [-0.7, 40.7], [0, 41], [0.7, 40.7], [1.7, 40.4], [1.5, 38.5], [1.6, 36.2], [1, 35]], 4.6, 0.6, gloss);
    for (const a of SIDES) for (let n = 0; n < 3; n++) box(s, 0.8, 0.45, 0.35, a * 2, 36.2 + n * 1.5, 4.85, CHROME, 0.15);
    guitarFittings(s, { nut: 35, bridge: 6.2, end: 15, face: 5.55, inlay: '#efe9da' });
  },
  box(g, w, d, h, c) {
    box(g, w, h, d, 0, 0, 0, c, 0.8);
  },
  side: smallTable,
  cubby(g, w, d, h, c) {
    // Two wide openings over three smaller ones, with a recessed plinth.
    const shelf = new THREE.Group();
    shelf.scale.set(w / 35, h / 25, d / 12);
    g.add(shelf);
    const oak = wood(shade(c, 0.9));
    box(shelf, 33, 22, 0.4, 0, 2, -5.7, shade(c, 0.74));
    box(shelf, 33, 2, 9, 0, 0, 0, oak);
    for (const s of SIDES) {
      box(shelf, 0.8, 24.2, 11.6, s * 16.9, 0, 0, c, 0.16);
      box(shelf, 0.7, 10, 11.1, s * 5.6, 2.8, 0.05, oak, 0.12);
    }
    box(shelf, 0.7, 10.6, 11.1, 0, 13.6, 0.05, oak, 0.12);
    for (const y of [2, 12.8]) box(shelf, 33, 0.8, 11.6, 0, y, 0.1, c, 0.24);
    box(shelf, 35, 0.8, 12, 0, 24.2, 0, wood(c), 0.28);

    const covers = ['#eee6db', '#bca38d', '#f6f1e8', '#a19c91'];
    covers.forEach((color, i) => {
      box(shelf, 1.3, 8.2 - i * 0.4, 6, -15.5 + i * 1.4, 13.6, 1.8, color, 0.1);
      box(shelf, 9, 0.5, 7, 10 + i * 0.2, 13.6 + i * 0.5, 1.6, color, 0.08);
    });
    cylinder(shelf, 4.4, 4, 7, -11.2, 2.8, 0.6, '#ede3d5', 32);
    box(shelf, 3, 0.9, 0.4, -11.2, 8.1, 4.9, '#b77b47', 0.15);
    for (const [x, y] of [[-5, 13.6], [11, 2.8]]) {
      cylinder(shelf, 2.1, 1.8, 3, x, y, 2, '#fff4e6', 32);
      cylinder(shelf, 0.8, 2.1, 1.3, x, y + 3, 2, '#fff4e6', 32);
      cylinder(shelf, 1, 0.8, 1, x, y + 4.3, 2, '#fff4e6', 32);
    }
  },
  etable: shoeShelf,
  shoebench: shoeBench,
  librarybench: libraryBench,
  plantshelf: plantShelf,
  boxshelf: boxShelf,
  hookrail: hookRail,
  archmirror: archMirror,
  olive: oliveBranches,
  jute: juteRug,
  lowshelf: lowShelf,
  wallshelf: wallShelf,
  openshelf: openShelf,
  lounge: loungeChair,
  sledchair: sledChair,
  sledottoman: sledOttoman,
  pouf,
  recordconsole: recordConsole,
  turntable,
  recordledge: recordLedge,
  walltv: wallTelevision,
  cornershelf: cornerShelf,
  librarycase: libraryCase,
  walllibrary: wallLibrary,
  halflibrary: halfLibrary,
  readingnook: readingNook,
  sconce,
  catcabinet: catCabinet,
  figtree: figTree,
  pothos,
  hoya,
  fern: bostonFern,
  calathea,
  peperomia,
  palm: parlorPalm,
  moneytree: moneyTree,
  basket,
  throw: throwBlanket,
  boxbed: boxBed,
  desklibrary: deskLibrary,
  lantern,
  paperlamp: paperLamp,
  'marble-lamp': domeLamp,
  winerack: wineRack,
  gallery: galleryWall,
  wallpanel: wallPanel,
  slatscreen: slatScreen,
  banquette,
  columntable: columnTable,
  pedestal: pedestalTable,
  railchair: railChair,
  amp: guitarAmp,
  pebble: pebbleTable,
  drape,
  picture: painting('picture'),
};

/** Gives an object that is not built in its shape. */
export const addModel = (type: string, model: Model) => { MODELS[type] = model; };
export const modelOf = (type: string): Model | undefined => MODELS[type];

export function buildModel(i: Item): THREE.Group {
  const g = new THREE.Group();
  (MODELS[i.type] ?? MODELS.box)(g, i.w, i.d, i.h, i.color);
  layTextures(g);
  return g;
}
