import * as THREE from 'three';
import type { Item, Point } from '../types';
import type { Planner } from '../data/planner';
import { clearance } from '../fit/clearance';
import type { Issue } from '../fit/check';
import { roleOf } from '../furniture/catalog';
import { floorAt, type Plan } from '../geometry/plan';
import { corners, sector } from '../geometry/shapes';
import { clear, linear } from './primitives';

export interface Tag {
  at: THREE.Vector3;
  text: string;
  distance?: boolean;
}

const HOVER = '#2f8fff';
const SELECTED = '#ffb93f';
const PROBLEM = '#d2452c';
const SWING = '#e2ab58';
const RULER = '#1d2327';

const tintOf = (color: string) => new THREE.MeshBasicMaterial({
  color, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
});
const HOVER_TINT = tintOf(HOVER);
const PROBLEM_TINT = tintOf(PROBLEM);

/** Tints a piece and outlines its footprint, in red for a problem. Pass no piece to clear the highlight. */
export function drawHover(g: THREE.Group, piece?: THREE.Object3D, item?: Item, problem = false) {
  // The tint borrows the piece's own geometry, so only the outline is ours to free.
  for (const o of g.children) {
    if (!(o instanceof THREE.Line)) continue;
    o.geometry.dispose();
    o.material.dispose();
  }
  g.clear();
  if (!piece || !item) return;
  piece.updateWorldMatrix(true, true);
  piece.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const tint = new THREE.Mesh(o.geometry, problem ? PROBLEM_TINT : HOVER_TINT);
    tint.matrixAutoUpdate = false;
    tint.matrix.copy(o.matrixWorld);
    g.add(tint);
  });
  const c = corners(item);
  line(g, [...c, c[0]], problem ? PROBLEM : HOVER, piece.position.y + 1);
}

function line(g: THREE.Group, points: Point[], color: string, y = 1) {
  const o = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(points.map(([x, z]) => new THREE.Vector3(x, y, z))),
    new THREE.LineBasicMaterial({ color: linear(color), depthTest: false, transparent: true }),
  );
  o.renderOrder = 9;
  g.add(o);
}

function doorSwings(g: THREE.Group, p: Plan, issues: Issue[]) {
  for (const d of p.doors) {
    if (d.unused) continue;
    const blocked = issues.some((i) => i.door === d.id);
    // An entrance is drawn open, so its swing only matters when something is in the way.
    if (d.opening.entrance && !blocked) continue;
    const shape = new THREE.Shape(sector([0, 0], d.radius, d.closed, d.open).map(([x, y]) => new THREE.Vector2(x, y)));
    const slice = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshBasicMaterial({
        color: linear(blocked ? PROBLEM : SWING),
        transparent: true,
        opacity: blocked ? 0.5 : 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    slice.rotation.x = Math.PI / 2;
    slice.position.set(d.hinge[0], d.level + 0.8, d.hinge[1]);
    g.add(slice);
  }
}

/** Redraws door swings, outlines and distance lines. `bare` leaves only what marks the selection. Returns the text to place over the scene. */
export function drawOverlay(g: THREE.Group, planner: Planner, issues: Issue[], walking: boolean, bare = false): Tag[] {
  clear(g, true);
  const { plan, items, selected } = planner;
  const tags: Tag[] = [];
  if (!bare) doorSwings(g, plan, issues);

  const problems = new Set(issues.flatMap((i) => i.items));
  items.forEach((i, k) => {
    // At eye level, outlines of problem pieces would show through walls.
    const active = planner.selection.includes(k);
    if (active || (problems.has(k) && !walking && !bare)) {
      const c = corners(i);
      line(g, [...c, c[0]], active ? SELECTED : PROBLEM, floorAt(plan, i.x, i.y) + (i.z ?? 0) + 1);
    }
    if (active) {
      const rug = roleOf(i) === 'rug';
      tags.push({ at: new THREE.Vector3(i.x, floorAt(plan, i.x, i.y) + (i.z ?? 0) + (rug ? 1 : i.h + 4), rug ? i.y + i.d / 2 - 6 : i.y), text: i.name });
    }
  });

  if (planner.selection.length === 1) {
    const c = clearance(plan, items, selected);
    const level = floorAt(plan, items[selected].x, items[selected].y) + (items[selected].z ?? 0) + 3;
    const [x0, y0, x1, y1] = c.box;
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    const rulers: [number, Point, Point][] = [
      [c.west, [x0, my], [x0 - c.west, my]],
      [c.north, [mx, y0], [mx, y0 - c.north]],
      [c.east, [x1, my], [x1 + c.east, my]],
      [c.south, [mx, y1], [mx, y1 + c.south]],
    ];
    for (const [distance, from, to] of rulers) {
      if (distance < 1 || !Number.isFinite(distance)) continue;
      line(g, [from, to], RULER, level);
      tags.push({
        at: new THREE.Vector3((from[0] + to[0]) / 2, level, (from[1] + to[1]) / 2),
        text: `${Math.round(distance)}"`,
        distance: true,
      });
    }
  }
  return tags;
}
