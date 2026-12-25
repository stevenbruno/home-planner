import type { Point } from '../types';
import type { Hung } from './hang';

/** Which way a drag has mostly gone so far: 0 for along x, 1 for along y. */
export const mainAxis = (from: Point, to: Point): 0 | 1 =>
  Math.abs(to[0] - from[0]) >= Math.abs(to[1] - from[1]) ? 0 : 1;

/** Moves only along one axis, keeping the starting place across it. */
export const alongAxis = (axis: 0 | 1, from: Point, to: Point): Point =>
  axis === 0 ? [to[0], from[1]] : [from[0], to[1]];

/** Slides a hung piece straight sideways or straight up and down. Null when that would take it to another wall. */
export function straightOnWall(from: Hung, to: Hung): Hung | null {
  const sideways = from.rot % 180 === 0 ? 'x' : 'y';
  const across = sideways === 'x' ? 'y' : 'x';
  if (to.rot !== from.rot || Math.abs(to[across] - from[across]) > 1) return null;
  const axis = mainAxis([from[sideways], from.z ?? 0], [to[sideways], to.z ?? 0]);
  return axis === 0 ? { ...from, [sideways]: to[sideways] } : { ...from, z: to.z };
}
