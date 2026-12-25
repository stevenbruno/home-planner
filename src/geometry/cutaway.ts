import { roomAt, type Plan, type Wall } from './plan';

/** Inches of floor a wall may hide before it is cut low, and the lower figure at which it comes back. */
const HIDE = 24;
const RESTORE = 16;

/**
 * Whether a full-height wall would hide too much of a room from a camera at (x, y, height).
 * The gap between the two limits keeps walls from flickering while orbiting.
 */
export function blocksView(p: Plan, w: Wall, camera: { x: number; y: number; height: number }, wasCut: boolean): boolean {
  if (w.whole) return false;
  const [x0, y0, x1, y1] = w.rect;
  const vertical = y1 - y0 > x1 - x0;
  const offset = vertical ? camera.x - (x0 + x1) / 2 : camera.y - (y0 + y1) / 2;
  const away = -Math.sign(offset);
  // Only a room on the far side can be hidden. Outside there is nothing to see.
  const hidesRoom = [0.1, 0.5, 0.9].some((t) =>
    vertical
      ? roomAt(p, away > 0 ? x1 + 6 : x0 - 6, y0 + (y1 - y0) * t)
      : roomAt(p, x0 + (x1 - x0) * t, away > 0 ? y1 + 6 : y0 - 6));
  if (!hidesRoom) return false;
  const above = camera.height - p.ceil;
  const hidden = above > 0 ? (p.ceil * Math.abs(offset)) / above : Infinity;
  return hidden > (wasCut ? RESTORE : HIDE);
}
