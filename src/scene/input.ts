import * as THREE from 'three';
import type { Item, Point } from '../types';
import { MAX_ITEMS } from '../data/format';
import type { Planner } from '../data/planner';
import { hangs, isSmall, roleOf } from '../furniture/catalog';
import { floorAt, roomAt } from '../geometry/plan';
import { hangNear, hangUnderRay, type Grip } from '../geometry/hang';
import { isOnTop, topUnderRay } from '../geometry/rest';
import { snapToWalls } from '../geometry/snap';
import { alongAxis, mainAxis, straightOnWall } from '../geometry/straight';
import type { Placing } from './placing';
import type { View } from './view';
import { trackpadDetector } from './wheel';

/** Pointer travel, in pixels, that turns a click into a drag. */
const DRAG_START = 4;
/** Nudges closer together than this undo as one. */
const NUDGE_GROUP_MS = 800;

/** Fastest turn while Q or E is held, in radians per second. */
const TURN_SPEED = 1.31;
/** Seconds the turn takes to ease up to full speed, and to glide to a stop once the key is released. */
const TURN_EASE_IN = 1.4;
const TURN_EASE_OUT = 0.7;

/** Walking speed, in inches per second, and how quickly it is reached and lost. Higher is snappier. */
const WALK_SPEED = 72;
const WALK_RESPONSE = 8;
/** Speed of rising and sinking, in inches per second. */
const RISE_SPEED = 36;
/** Forward, right and up for each key that moves the viewer. */
const WALK_KEYS: Record<string, [number, number, number]> = {
  w: [1, 0, 0], s: [-1, 0, 0], a: [0, -1, 0], d: [0, 1, 0], x: [0, 0, 1], z: [0, 0, -1],
};

/** Inches walked per unit of wheel travel, how much further a pinch goes since it reports less, and the most per event. */
const WHEEL_STEP = 0.12;
const PINCH_BOOST = 10;
const WHEEL_LIMIT = 8;

const DOUBLE_CLICK_MS = 500;

const inField = (e: Event) => e.target instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);

/** Mouse, touch and keyboard control of the scene. */
export function connectInput(stage: HTMLElement, view: View, planner: Planner, placing: Placing) {
  const { canvas, controls } = view;
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const point = new THREE.Vector3();
  const fingers = new Set<number>();

  /** A press that has not become a drag. `tapped` is the piece a finger landed on. */
  let press: { x: number; y: number; tapped: number } | null = null;
  /** The selected piece being moved. dx and dy run from the grabbed point to its center. */
  /** `loose` is set for a small piece that may hop between the floor and furniture: from the grabbed point to the middle of its underside. */
  /** `from` is the piece as it was before the drag. */
  let drag: { index: number; from: Item; dx: number; dy: number; grip: Grip; loose: THREE.Vector3 | null; moved: boolean } | null = null;
  /** Last pointer position while space-dragging at eye level. */
  let slide: { x: number; y: number } | null = null;
  let space = false;

  /** Where the mouse is over the scene, so that pressing Cmd highlights without moving it. */
  let mouse: { clientX: number; clientY: number } | null = null;

  const aim = (e: { clientX: number; clientY: number }) => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2),
      view.camera,
    );
  };

  const shown = (object: THREE.Object3D) => {
    for (let o: THREE.Object3D | null = object; o; o = o.parent) if (!o.visible) return false;
    return true;
  };

  /** The one selected piece, when it hangs on a wall. */
  const hanging = () => {
    const i = planner.current;
    return i && planner.selection.length === 1 && hangs(i) ? i : undefined;
  };

  /** The piece under the pointer, unless a wall or fixture is in front of it. */
  const pieceUnder = (): { index: number; at: THREE.Vector3 } | null => {
    const piece = ray.intersectObjects(view.furniture.children, true).find((h) => shown(h.object));
    // The raycaster also hits hidden objects, such as the full version of a wall that is cut low.
    const solid = ray.intersectObjects(view.shell.children, true).find((h) => shown(h.object));
    if (!piece || (solid && solid.distance < piece.distance - 1)) return null;
    let o = piece.object;
    while (o.parent && o.parent !== view.furniture) o = o.parent;
    return { index: o.userData.index as number, at: piece.point };
  };

  /** The point on the floor or a rug under the pointer, unless something stands in front of it. */
  const floorUnder = (): THREE.Vector3 | null => {
    const hit = ray.intersectObjects([view.shell, view.furniture], true).find((h) => shown(h.object));
    if (!hit) return null;
    const { x, y, z } = hit.point;
    return roomAt(planner.plan, x, z) && y - floorAt(planner.plan, x, z) < 1 ? hit.point : null;
  };

  const cursor = (grabbing: boolean) => {
    canvas.style.cursor = grabbing ? 'grabbing' : space ? 'grab' : placing.item ? 'crosshair' : view.hovered >= 0 ? 'pointer' : '';
  };
  /** While Cmd or Ctrl is held, highlights the piece that a click would select. */
  const updateHover = (modifier: boolean) => {
    if (press || drag || slide) return view.hover(-1);
    let index = -1;
    if (modifier && !space && mouse && !placing.item) {
      aim(mouse);
      index = pieceUnder()?.index ?? -1;
    }
    view.hover(planner.selection.includes(index) ? -1 : index);
    cursor(false);
  };
  /** Keeps a piece being placed under the mouse, also while the camera moves. */
  const carryPiece = () => {
    if (!placing.item || !mouse || press || space) return;
    view.camera.updateMatrixWorld();
    aim(mouse);
    placing.follow(ray);
  };
  /** What was cut last. It outlives a change of version, so pieces can move between layouts. */
  let clipboard: Item[] = [];
  const cut = () => {
    clipboard = planner.items.filter((_, k) => planner.selection.includes(k)).map((i) => ({ ...i }));
    planner.removeSelected();
  };
  /** Puts cut pieces in hand, one after another. */
  const paste = ([next, ...rest]: Item[]) => {
    if (!next || planner.items.length >= MAX_ITEMS) return;
    placing.start(next, (placed) => placed && paste(rest), true);
    carryPiece();
    cursor(false);
  };
  let droppedAt = -Infinity;
  const holdSpace = (on: boolean) => {
    space = on;
    view.setPanning(on);
    cursor(false);
  };
  const endDrag = () => {
    if (drag?.moved) planner.endDrag();
    drag = null;
    controls.enabled = true;
  };

  // ---- Turning, while Q or E is held ----

  let turning = 0;
  let command = false;
  /** Which of Q and E are down. */
  const turnKeys = new Set<string>();
  /** Clicking, dragging and picking need a still camera. */
  const busy = () => command || space || press || drag || slide || fingers.size > 0;
  /** Runs from when a key goes down until the camera has glided to a stop. */
  const startTurn = () => {
    if (turning || busy() || !turnKeys.size) return;
    let last = performance.now();
    let power = 0; // 0 is still, 1 is full speed
    let wanted = 0;
    let speed = 0;
    const step = (now: number) => {
      if (busy() || (!turnKeys.size && power <= 0)) {
        turning = 0;
        return;
      }
      turning = requestAnimationFrame(step);
      const seconds = Math.min(0.05, Math.max(0, now - last) / 1000);
      last = now;
      // After the key is released, the camera coasts the way it was going.
      if (turnKeys.size) wanted = Number(turnKeys.has('e')) - Number(turnKeys.has('q'));
      power = THREE.MathUtils.clamp(power + (turnKeys.size ? seconds / TURN_EASE_IN : -seconds / TURN_EASE_OUT), 0, 1);
      // Following gradually softens a change from one key to the other.
      speed += (wanted * TURN_SPEED - speed) * Math.min(1, seconds * 8);
      view.turn(speed * THREE.MathUtils.smoothstep(power, 0, 1) * seconds, 0);
      carryPiece();
    };
    turning = requestAnimationFrame(step);
  };

  // ---- Walking, while W, A, S, D, X or Z is held ----

  const walkKeys = new Set<string>();
  let striding = false;
  /** Runs from the first key down until the viewer has coasted to a stop. */
  const startWalk = () => {
    if (striding) return;
    striding = true;
    let last = performance.now();
    const speed = [0, 0, 0];
    const step = (now: number) => {
      const seconds = Math.min(0.05, Math.max(0, now - last) / 1000);
      last = now;
      let forward = 0, right = 0, up = 0;
      if (!drag?.moved) for (const key of walkKeys) {
        forward += WALK_KEYS[key][0];
        right += WALK_KEYS[key][1];
        up += WALK_KEYS[key][2];
      }
      // Diagonals are no faster than walking straight.
      const pace = WALK_SPEED / Math.max(1, Math.hypot(forward, right));
      const follow = 1 - Math.exp(-WALK_RESPONSE * seconds);
      speed[0] += (forward * pace - speed[0]) * follow;
      speed[1] += (right * pace - speed[1]) * follow;
      speed[2] += (up * RISE_SPEED - speed[2]) * follow;
      if (!view.walking || (!walkKeys.size && Math.hypot(...speed) < 0.5)) {
        striding = false;
        return;
      }
      view.walk(speed[0] * seconds, speed[1] * seconds);
      view.rise(speed[2] * seconds);
      carryPiece();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  // ---- Pointer. The capture phase runs before OrbitControls sees the event. ----

  stage.addEventListener('pointerdown', (e) => {
    if (e.target !== canvas) return;
    // Even a click too quick for a frame to notice stops the turn. A key still held starts it again.
    cancelAnimationFrame(turning);
    turning = 0;
    fingers.add(e.pointerId);
    if (fingers.size > 1) {
      if (drag) endDrag();
      press = null;
      return;
    }
    if (e.button !== 0) return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();

    if (space) {
      cursor(true);
      if (view.walking) {
        slide = { x: e.clientX, y: e.clientY };
        controls.enabled = false;
      }
      return;
    }

    view.hover(-1);
    press = { x: e.clientX, y: e.clientY, tapped: -1 };
    if (placing.item) return; // a click puts it down, and a drag still moves the camera
    aim(e);
    const hit = pieceUnder();
    if (!hit) return;
    if (e.metaKey || e.ctrlKey) {
      planner.select(hit.index, e.shiftKey);
      if (!planner.selection.includes(hit.index)) {
        // The toggle already handled this click. Release must not clear the rest.
        press = null;
        e.stopPropagation();
        return;
      }
    } else if (!planner.selection.includes(hit.index)) {
      if (e.pointerType === 'touch') press.tapped = hit.index;
      return;
    }
    // Dragging across the height that was grabbed keeps the piece under the pointer.
    plane.constant = -hit.at.y;
    const i = planner.items[hit.index];
    const angle = i.rot * Math.PI / 180;
    const grip = {
      right: (hit.at.x - i.x) * Math.cos(angle) + (hit.at.z - i.y) * Math.sin(angle),
      up: hit.at.y - floorAt(planner.plan, i.x, i.y) - (i.z ?? 0),
    };
    // Something on a wall shelf, or raised by hand, keeps its height.
    const loose = planner.selection.length === 1 && isSmall(i) && (!i.z || isOnTop(planner.plan, planner.items, i))
      ? new THREE.Vector3(i.x - hit.at.x, -grip.up, i.y - hit.at.z) : null;
    drag = { index: hit.index, from: { ...i }, dx: i.x - hit.at.x, dy: i.y - hit.at.z, grip, loose, moved: false };
    controls.enabled = false;
  }, true);

  /** Moves the grabbed piece under the pointer. `straight` keeps it on the axis it has mostly moved along. */
  const dragTo = (at: { clientX: number; clientY: number }, straight: boolean) => {
    const grabbed = drag && planner.items[drag.index];
    if (!drag || !grabbed) return;
    aim(at);
    const p = planner.plan;
    const { from } = drag;
    const hung = hanging();
    if (hung && view.mode !== 'plan') {
      const under = hangUnderRay(p, hung, ray.ray, drag.grip);
      const spot = under && straight ? straightOnWall({ x: from.x, y: from.y, rot: from.rot, z: from.z }, under) : under;
      if (spot) planner.edit(spot, true);
      return;
    }
    if (drag.loose && !straight) {
      ray.ray.origin.add(drag.loose);
      const spot = placing.spotUnder(ray, grabbed, planner.items);
      if (spot) planner.edit(spot, true);
      return;
    }
    if (!ray.ray.intersectPlane(plane, point)) return;
    if (hung) {
      const spot = hangNear(p, hung, point.x + drag.dx, point.z + drag.dy);
      if (spot) planner.edit(spot, true);
      return;
    }
    const clamp = (v: number, max: number) => Math.max(4, Math.min(max - 4, Math.round(v)));
    const start: Point = [from.x, from.y];
    let to: Point = [clamp(point.x + drag.dx, p.width), clamp(point.z + drag.dy, p.depth)];
    const axis = mainAxis(start, to);
    if (straight) to = alongAxis(axis, start, to);
    const moved = { ...grabbed, x: to[0], y: to[1] };
    if (roleOf(moved) !== 'rug') to = snapToWalls(p, moved);
    // A wall beside the piece must not pull it off its line.
    if (straight) to = alongAxis(axis, start, to);
    const [x, y] = to;
    if (drag.loose) {
      // It still steps up onto furniture in its way, and down again after it.
      const above = floorAt(p, from.x, from.y) + (from.z ?? 0) + from.h;
      const top = topUnderRay(p, planner.items, grabbed, { origin: { x, y: above, z: y }, direction: { x: 0, y: -1, z: 0 } });
      planner.edit({ x, y, z: top?.z }, true);
      return;
    }
    // Snap the grabbed piece and translate the rest by exactly the same amount.
    planner.edit({ x, y }, true, drag.index);
  };

  window.addEventListener('pointermove', (e) => {
    mouse = e.pointerType !== 'touch' && e.target === canvas ? e : null;
    command = e.metaKey || e.ctrlKey;
    // With a button down this is a drag, of a piece or of the camera.
    if (!e.buttons) {
      updateHover(e.metaKey || e.ctrlKey);
      carryPiece();
    }
    if (slide) {
      view.walk((e.clientY - slide.y) * 0.3, (slide.x - e.clientX) * 0.3);
      slide = { x: e.clientX, y: e.clientY };
      return;
    }
    if (!drag || !press) return;
    const grabbed = planner.items[drag.index];
    if (!grabbed || !planner.selection.includes(drag.index)) return endDrag();
    if (!drag.moved) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG_START) return;
      drag.moved = true;
      planner.checkpoint();
    }
    dragTo(e, e.shiftKey);
  });

  const release = (e: PointerEvent) => {
    fingers.delete(e.pointerId);
    cursor(false);
    if (slide) {
      slide = null;
      controls.enabled = true;
    }
    if (drag) {
      endDrag();
    } else if (press && e.type === 'pointerup' && Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG_START) {
      if (placing.item) {
        // A finger has not pointed anywhere before it taps.
        aim(e);
        placing.follow(ray);
        press = null;
        placing.drop();
        droppedAt = performance.now();
        return cursor(false);
      }
      planner.select(press.tapped);
    }
    press = null;
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  canvas.addEventListener('dblclick', (e) => {
    if (placing.item || performance.now() - droppedAt < DOUBLE_CLICK_MS) return;
    if (space) return;
    aim(e);
    const spot = floorUnder();
    if (!spot) return;
    view.goTo(spot.x, spot.z);
  });

  // Two fingers on a trackpad do what dragging does. A pinch, which arrives as a wheel event with Ctrl, or a mouse wheel
  // walks at eye level and is left to OrbitControls to zoom elsewhere. Capturing keeps it from zooming on two fingers too.
  const fromTrackpad = trackpadDetector();
  stage.addEventListener('wheel', (e) => {
    if (e.target !== canvas) return;
    const twoFingers = fromTrackpad(e) && !e.ctrlKey;
    if (!twoFingers && !view.walking) return;
    e.preventDefault();
    e.stopPropagation();
    if (press || drag || slide) return;
    if (twoFingers) view.drag(-e.deltaX, -e.deltaY);
    else {
      const inches = -e.deltaY * WHEEL_STEP * (e.ctrlKey ? PINCH_BOOST : 1);
      view.walk(THREE.MathUtils.clamp(inches, -WHEEL_LIMIT, WHEEL_LIMIT), 0);
    }
    carryPiece();
  }, { capture: true, passive: false });

  // ---- Keyboard ----

  let lastNudge = 0;
  planner.on((change) => {
    if (change === 'selection' || change === 'items') lastNudge = 0;
  });
  const ARROWS: Record<string, [number, number]> = {
    arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1],
  };

  window.addEventListener('keydown', (e) => {
    if (inField(e)) return;
    if (e.code === 'Space') {
      if (!space && !stage.matches(':hover')) return;
      e.preventDefault();
      if (!space) holdSpace(true);
      return;
    }
    if (drag?.moved) return; // no undo or delete halfway through a drag
    const key = e.key.toLowerCase();
    if (e.metaKey || e.ctrlKey) {
      if (key === 'x' && planner.current && !e.repeat) {
        e.preventDefault();
        cut();
      }
      if (key === 'v' && clipboard.length && !e.repeat) {
        e.preventDefault();
        paste(clipboard);
      }
      if (key !== 'z') return;
      e.preventDefault();
      if (e.shiftKey) planner.redo();
      else planner.undo();
      return;
    }
    if (key === 'escape') {
      // The browser closes the help panel by itself, and one press does one thing.
      if (document.querySelector(':popover-open')) return;
      if (placing.item) placing.cancel();
      else if (planner.selection.length) planner.select(-1);
      else view.leave();
      return cursor(false);
    }
    const turn = key !== 'r' ? 0 : e.shiftKey ? 90 : 15;
    if (turn && placing.item) return placing.rotate(turn);
    if (key === 'q' || key === 'e') {
      turnKeys.add(key);
      return startTurn();
    }
    if (view.walking && WALK_KEYS[key]) {
      walkKeys.add(key);
      return startWalk();
    }
    const i = planner.current;
    if (!i) return;
    if (ARROWS[key]) {
      e.preventDefault();
      const step = e.shiftKey ? 6 : 1;
      // A hung piece moves within its wall: sideways, or up and down.
      const hung = hanging();
      const vertical = (e.altKey || !!hung) && ARROWS[key][1] !== 0;
      const elevation = planner.elevation - ARROWS[key][1] * step;
      if (vertical && Math.max(0, Math.min(planner.maxElevation, elevation)) === planner.elevation) return;
      const now = Date.now();
      if (now - lastNudge > NUDGE_GROUP_MS) planner.checkpoint();
      lastNudge = now;
      if (vertical) planner.setElevation(elevation, true);
      else if (hung) {
        const angle = i.rot * Math.PI / 180;
        planner.edit({ x: i.x + Math.cos(angle) * ARROWS[key][0] * step, y: i.y + Math.sin(angle) * ARROWS[key][0] * step }, true);
      } else planner.edit({ x: i.x + ARROWS[key][0] * step, y: i.y + ARROWS[key][1] * step }, true);
      planner.endDrag();
    } else if (turn) {
      if (!hanging()) planner.rotate(turn);
    } else if (key === 'delete' || key === 'backspace') {
      planner.removeSelected();
    }
  });
  window.addEventListener('keyup', (e) => {
    turnKeys.delete(e.key.toLowerCase());
    walkKeys.delete(e.key.toLowerCase());
    if (e.code !== 'Space' || !space) return;
    e.preventDefault();
    holdSpace(false);
  });
  for (const type of ['keydown', 'keyup'] as const) {
    window.addEventListener(type, (e) => {
      if (e.key !== 'Meta' && e.key !== 'Control') return;
      command = e.metaKey || e.ctrlKey;
      // macOS never reports a letter released while Cmd is down.
      if (command) {
        turnKeys.clear();
        walkKeys.clear();
      }
      updateHover(command);
      startTurn();
    });
  }
  // Shift takes hold or lets go at once, without waiting for the mouse to move.
  for (const type of ['keydown', 'keyup'] as const) {
    window.addEventListener(type, (e) => {
      if (e.key === 'Shift' && !e.repeat && drag?.moved && mouse) dragTo(mouse, e.shiftKey);
    });
  }
  document.documentElement.addEventListener('pointerleave', () => {
    mouse = null;
    updateHover(false);
  });
  window.addEventListener('blur', () => {
    if (space) holdSpace(false);
    mouse = null;
    turnKeys.clear();
    walkKeys.clear();
    updateHover(false);
  });
}
