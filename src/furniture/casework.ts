import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { box, cylinder, paint, shade } from '../scene/primitives';
import { wood } from './finishes';
import { CATALOG } from './catalog';

function rounded(w: number, h: number, r: number) {
  const shape = new THREE.Shape();
  const x = w / 2 - r, y = h / 2 - r;
  for (const [i, sx, sy] of [[0, 1, 1], [1, -1, 1], [2, -1, -1], [3, 1, -1]]) {
    shape.absarc(x * sx, y * sy, r, i * Math.PI / 2, (i + 1) * Math.PI / 2, false);
  }
  shape.closePath();
  return shape;
}

/** Mirrors keep what they last showed while this is set, which saves drawing the scene again for each of them. */
export const mirrors = { still: false };

/** Mirror glass facing +z. */
function reflector(pane: THREE.BufferGeometry) {
  const glass = new Reflector(pane, { color: 0xbabbbb, textureWidth: 1024, textureHeight: 1024, multisample: 0 });
  glass.geometry.addEventListener('dispose', () => glass.dispose());
  // Skip recursive reflections when another mirror appears in the reflected view.
  const reflect = glass.onBeforeRender;
  glass.onBeforeRender = function (...args) {
    if (mirrors.still) return;
    mirrors.still = true;
    reflect.apply(this, args);
    mirrors.still = false;
  };
  return glass;
}

/** An upright with a half-round top, `inset` in from a w by h outline standing on y = 0. */
function arch(w: number, h: number, inset: number) {
  const r = w / 2 - inset;
  const shape = new THREE.Shape();
  shape.moveTo(-r, inset);
  shape.lineTo(r, inset);
  shape.absarc(0, h - w / 2, r, 0, Math.PI, false);
  shape.closePath();
  return shape;
}

/** A tall arched mirror in a slim wood frame, flat against the wall. */
export function archMirror(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const rim = arch(w, h, 0);
  rim.holes.push(arch(w, h, 0.9));
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(rim, { depth: d, bevelEnabled: false, curveSegments: 40 }), wood(c));
  frame.position.z = -d / 2;
  frame.castShadow = frame.receiveShadow = true;
  g.add(frame);
  const glass = reflector(new THREE.ShapeGeometry(arch(w, h, 0.8), 40));
  glass.position.z = d * 0.2;
  g.add(glass);
  const back = new THREE.Mesh(new THREE.ShapeGeometry(arch(w, h, 0.8), 40), wood(shade(c, 0.7)));
  back.rotation.y = Math.PI;
  back.position.z = -d / 2 + 0.05;
  g.add(back);
}

export function mirror(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  const g = new THREE.Group();
  parent.add(g);
  g.scale.set(w / 20, h / 66, d / 4);
  const walnut = wood(c === CATALOG.mirror.color ? '#784931' : c);
  const front = new THREE.Group();
  front.position.set(0, 33, 0.5);
  front.rotation.x = -0.024;
  g.add(front);
  const rim = rounded(19.4, 65.4, 3);
  rim.holes.push(rounded(18, 64, 2.3));
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(rim, {
    depth: 0.65, bevelSize: 0.29, bevelThickness: 0.29, bevelSegments: 5,
  }), walnut);
  frame.position.z = -0.325;
  frame.castShadow = frame.receiveShadow = true;
  front.add(frame);
  const pane = new THREE.ShapeGeometry(rounded(18.2, 64.2, 2.4));
  const back = new THREE.Mesh(pane, walnut);
  back.rotation.y = Math.PI;
  back.position.z = -0.22;
  front.add(back);
  front.add(reflector(pane.clone()));
  for (const s of [-1, 1]) {
    box(g, 1, 39, 0.9, s * 9.25, 0, -0.93, walnut, 0.35).rotation.x = 0.031;
    cylinder(g, 0.28, 0.28, 0.2, s * 9.86, 38.6, -0.15, '#b4915b').rotation.z = Math.PI / 2;
  }
  box(g, 19.4, 1, 0.9, 0, 0, -1.53, walnut, 0.38);
}

export function television(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  const g = new THREE.Group();
  parent.add(g);
  g.scale.set(w / 58, h / 20, d / 16);
  const oak = wood(c === CATALOG.tv.color ? '#d6b595' : c);
  box(g, 56.5, 19, 0.4, 0, 0.5, -7.6, '#705542');
  for (const y of [0, 12.7, 19]) box(g, 58, 1, 16, 0, y, 0, oak, 0.1);
  for (const s of [-1, 1]) {
    box(g, 1, 18, 16, s * 28.5, 1, 0, oak, 0.09);
    box(g, 0.75, 11.7, 15, s * 14, 1, 0.45, oak, 0.06);
  }
  box(g, 0.8, 18, 15, 0, 1, 0.4, oak, 0.06);
  for (const x of [-21, -7, 7, 21]) {
    box(g, 13, 11.4, 14.5, x, 1, 0.3, '#bcb4a9', 0.12);
    box(g, 12.95, 9.05, 0.35, x, 1.04, 7.72, '#f6f4ef', 0.09);
    box(g, 12.95, 2, 0.4, x, 10.36, 7.76, '#fffcf7', 0.06);
  }
  box(g, 11, 3.5, 10, -21, 13.7, 1, wood('#c48b4a'), 0.18);
  cylinder(g, 0.62, 0.62, 0.12, -21, 15.45, 6, '#382a22').rotation.x = Math.PI / 2;
  ['#f6f2e9','#918d86','#e7dece','#bdb6ab'].forEach((color, i) =>
    box(g, 9 + i % 2, 0.62, 8, -8, 13.7 + i * 0.63, 2, color, 0.1));
  box(g, 16, 2.3, 10, 10, 13.7, 1.5, '#383737', 0.24);
  box(g, 13, 0.15, 0.12, 10, 15, 6.5, '#141417');
  box(g, 6, 1, 5, 23, 13.7, 3.3, '#272729', 0.36);

  const width = Math.min(w * 0.85, 48);
  const black = paint('#191a1d', { roughness: 0.36 });
  box(parent, width * 0.49, 0.38, d * 0.54, 0, h, -1, black, 0.18);
  box(parent, 4, 4, 2, 0, h, -1.6, black, 0.3);
  box(parent, width, width * 0.572, 1.3, 0, h + 3, -1, black, 0.32);
  box(parent, width - 0.85, width * 0.572 - 1.05, 0.12, 0, h + 3.65, -0.31,
    paint('#343537', { roughness: 0.14 }), 0.06);
}
