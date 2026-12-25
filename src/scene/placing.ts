import * as THREE from 'three';
import type { Item } from '../types';
import type { Planner } from '../data/planner';
import { checkFit } from '../fit/check';
import { hangs, isSmall, roleOf } from '../furniture/catalog';
import { hangNear, hangUnderRay } from '../geometry/hang';
import { roomAt } from '../geometry/plan';
import { topUnderRay } from '../geometry/rest';
import { keepInside, snapToWalls } from '../geometry/snap';
import type { View } from './view';

/** A new piece that follows the pointer, highlighted, and joins the layout only when it is put down. */
export class Placing {
  /** The piece in hand. It stays where it was last shown while the pointer is somewhere it cannot go. */
  item: Item | null = null;
  /** Called when a piece is picked up, put down or given up. */
  onChange = () => {};

  /** False until the pointer first reaches a place for the piece. */
  private shown = false;
  private version = '';
  private cut?: Item;
  private finish: (placed: boolean) => void = () => {};
  private readonly down = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  constructor(private readonly view: View, private readonly planner: Planner) {
    planner.on((change) => {
      if (!this.item) return;
      // Turning to another piece or another version gives this one up.
      if (planner.version !== this.version || (change === 'selection' && planner.selection.length)) this.cancel();
      else if (change === 'items' || change === 'space') this.draw();
    });
  }

  /** `finish` hears whether the piece was put down or given up. `cut` says that the piece was cut from a layout. */
  start(item: Item, finish: (placed: boolean) => void, cut = false) {
    this.cancel();
    this.planner.select(-1);
    this.item = { ...item };
    this.cut = cut ? item : undefined;
    this.version = this.planner.version;
    this.finish = finish;
    this.view.showGhost(this.item);
    this.onChange();
  }

  /** Moves the piece to where the ray points. */
  follow(ray: THREE.Raycaster) {
    if (!this.item) return;
    const spot = this.spotUnder(ray, this.item, this.planner.items);
    if (!spot) return;
    Object.assign(this.item, spot);
    this.shown = true;
    this.draw();
  }

  /** Pieces on a wall always face the room. */
  rotate(degrees: number) {
    if (!this.item || hangs(this.item)) return;
    this.item.rot = ((this.item.rot + degrees) % 360 + 360) % 360;
    this.draw();
  }

  /** Puts the piece down where it is shown. */
  drop() {
    if (!this.item || !this.shown) return;
    const { item, cut } = this;
    this.end(() => this.planner.add(item, cut), true);
  }

  cancel() {
    if (this.item) this.end(() => {}, false);
  }

  private end(act: () => void, placed: boolean) {
    const { finish } = this;
    this.item = null;
    this.shown = false;
    this.view.showGhost(null);
    act();
    finish(placed);
    this.onChange();
  }

  private draw() {
    if (!this.item || !this.shown) return;
    this.view.moveGhost(this.item, checkFit(this.planner.plan, [this.item, ...this.planner.items], true).length > 0);
  }

  /** Where a piece goes when a ray points at the home: on a wall, on the floor, or for small things on top of `others`. */
  spotUnder(ray: THREE.Raycaster, item: Item, others: readonly Item[]): Partial<Item> | null {
    const p = this.planner.plan;
    if (hangs(item) && this.view.mode !== 'plan') return hangUnderRay(p, item, ray.ray, { right: 0, up: item.h / 2 });

    const small = isSmall(item);
    this.down.constant = small ? 0 : -(item.z ?? 0);
    const onFloor = ray.ray.intersectPlane(this.down, new THREE.Vector3());
    if (hangs(item)) return onFloor && hangNear(p, item, onFloor.x, onFloor.z);

    // Pointing at a wall means the floor in front of it, not the room behind it.
    const wall = this.view.shellUnder(ray);
    if (small) {
      const top = topUnderRay(p, others, item, ray.ray);
      // The counters are part of the building, so the ray meets both at once.
      if (top && top.distance < (wall?.distanceTo(ray.ray.origin) ?? Infinity) + 2) return { x: top.x, y: top.y, z: top.z };
    }
    if (wall) wall.addScaledVector(ray.ray.direction, -1);
    const reach = (at: THREE.Vector3 | null) => at?.distanceTo(ray.ray.origin) ?? Infinity;
    const inRoom = (at: THREE.Vector3 | null) => !!at && !!roomAt(p, at.x, at.z);
    const at = [wall, onFloor].filter(inRoom).sort((a, b) => reach(a) - reach(b))[0];
    if (!at) return null;
    const moved: Item = { ...item, x: Math.round(at.x), y: Math.round(at.z) };
    [moved.x, moved.y] = keepInside(p, moved);
    if (roleOf(item) !== 'rug') [moved.x, moved.y] = snapToWalls(p, moved);
    return { x: moved.x, y: moved.y, ...(small ? { z: undefined } : {}) };
  }
}
