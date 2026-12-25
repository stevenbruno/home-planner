/** Widest strip along an edge that turns the camera, in pixels. */
const STRIP = 90;

/** How hard a pointer pulls toward an edge: -1 at the start, 1 at the end, 0 everywhere but the strips beside them. */
export function edgePull(at: number, size: number) {
  const strip = Math.min(STRIP, size * 0.1);
  if (!(strip > 0)) return 0;
  const near = Math.min(1, Math.max(0, 1 - at / strip));
  const far = Math.min(1, Math.max(0, 1 - (size - at) / strip));
  return far - near;
}
