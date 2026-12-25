import * as THREE from 'three';
import type { Wall } from '../geometry/plan';
import { isVertical } from '../geometry/space';
import { box, cylinder, paint, shade } from '../scene/primitives';
import { Books } from './books';
import { wood } from './finishes';
import { pottedPlant } from './potted';

const WALNUT = '#7a5236';
const BOARD = 1.25;
const TOE = 3;
/** The posts beside the doorway. The one past it is the end of the wall. */
const BOOKCASE_POST = 3;
/** Shelves below the one that runs over the doorway. */
const ROWS = 6;

/** What stands at the end of a row in place of books, by row from the floor and then bay. */
const DISPLAY: Record<string, 'plant' | 'vase' | 'bowl'> = {
  '1,1': 'bowl', '2,0': 'plant', '3,1': 'vase', '4,0': 'vase', '5,1': 'plant', '6,0': 'bowl',
};

function vase(g: THREE.Group, x: number, y: number) {
  const glaze = paint('#ddd3c3', { roughness: 0.85 });
  cylinder(g, 2.4, 1.6, 3, x, y, 0, glaze, 32);
  cylinder(g, 1.1, 2.4, 2.4, x, y + 3, 0, glaze, 32);
  cylinder(g, 1.3, 1.1, 1.4, x, y + 5.4, 0, glaze, 32);
}

/**
 * Floor-to-ceiling walnut shelving that stands in for a wall, with a doorway through it and one more
 * shelf above the doorway. It is open at the back, and books face both rooms. Cut off at `height`.
 */
export function bookcaseWall(parent: THREE.Group, { rect: [x0, y0, x1, y1], openings: [door] }: Wall, height: number) {
  const vertical = isVertical([x0, y0, x1, y1]);
  const [start, end] = vertical ? [y0, y1] : [x0, x1];
  const depth = vertical ? x1 - x0 : y1 - y0;
  // Built with x along the wall and the front facing west, or south.
  const g = new THREE.Group();
  g.position.set(vertical ? (x0 + x1) / 2 : x0, 0, vertical ? y0 : (y0 + y1) / 2);
  if (vertical) g.rotation.y = -Math.PI / 2;
  parent.add(g);
  const walnut = wood(WALNUT);
  const post = wood(shade(WALNUT, 0.86));

  const inner = door.from - start - BOOKCASE_POST;
  const length = end - start;
  const upright = (left: number, width: number, look: THREE.Material) =>
    box(g, width, height, depth, left + width / 2, 0, 0, look);
  const middle = (inner - BOARD) / 2;
  upright(0, BOARD, walnut);
  upright(middle, BOARD, walnut);
  upright(inner, BOOKCASE_POST, post);
  upright(length - BOOKCASE_POST, BOOKCASE_POST, post);

  const shelf = (left: number, right: number, y: number) => {
    if (y + BOARD <= height + 0.01) box(g, right - left, BOARD, depth - 0.3, (left + right) / 2, y, 0, walnut);
  };
  const pitch = (door.top - TOE) / ROWS;
  const bays = [[BOARD, middle], [middle + BOARD, inner]];
  const front = new Books();
  const back = new Books();

  const stock = (row: number, bay: number, left: number, right: number, y: number, tall: number) => {
    const seed = 101 + row * 7 + bay * 3;
    const display = DISPLAY[`${row},${bay}`];
    const end = display ? right - 10.5 : right;
    const each = depth / 2 - 0.7;
    // Two rows back to back. The one facing the bedroom is built turned around.
    front.fill(left, end, y, tall, depth / 2 - 0.6, each, seed, !display && (row + bay) % 2 === 0);
    back.fill(-end, -left, y, tall, depth / 2 - 0.6, each, seed + 50, !display && (row + bay) % 2 === 1);
    const x = right - 5;
    if (display === 'plant') pottedPlant(g, x, y, seed);
    if (display === 'vase') vase(g, x, y);
    if (display === 'bowl') cylinder(g, 3.4, 1.5, 2.4, x, y, 0, paint('#8a7a68', { roughness: 0.9 }), 32);
  };

  for (let row = 0; row <= ROWS; row++) {
    const under = TOE + row * pitch;
    const y = under + BOARD;
    const top = row < ROWS ? under + pitch : height - BOARD;
    for (const [bay, [left, right]] of bays.entries()) {
      shelf(left, right, under);
      if (top <= height) stock(row, bay, left, right, y, top - y);
    }
    if (row === ROWS && y < height) {
      const [left, right] = [inner + BOOKCASE_POST, length - BOOKCASE_POST];
      shelf(left, right, under);
      stock(row, 2, left, right, y, top - y);
    }
  }
  if (height > door.top + BOARD) shelf(0, length, height - BOARD);
  for (const [left, right] of bays) box(g, right - left, TOE, depth - 2, (left + right) / 2, 0, 0, post);

  front.addTo(g);
  const turned = new THREE.Group();
  turned.rotation.y = Math.PI;
  g.add(turned);
  back.addTo(turned);
}
