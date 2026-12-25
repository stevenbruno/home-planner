import { floorAt, mainRoom, roomAt, type Plan, type Room, type Wall } from '../geometry/plan';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Item } from '../types';
import type { Planner } from '../data/planner';
import type { Issue } from '../fit/check';
import { buildModel } from '../furniture/models';
import { clear } from './primitives';
import { DAY, LIGHT, NIGHT, setTime } from './daytime';
import { drawHover, drawOverlay, type Tag } from './overlay';
import { blocksView } from '../geometry/cutaway';
import { bulbOf, hangs } from '../furniture/catalog';
import { wallBehind } from '../geometry/hang';
import { Bounce } from './bounce';
import { Finish } from './finish';
import { ground, placeGround } from './ground';
import { buildShell, shadowWalls, type CutawayWall, type ShellStyle } from './shell';

/** walk: standing wherever the floor was double-clicked. */
export type Mode = '3d' | 'plan' | 'walk';

const EYE_HEIGHT = 62;
/** How close the eye may come to the floor and the ceiling. */
const HEADROOM = 6;
const WALK_FOV = 68;
const GLIDE_MS = 700;
/** How long day takes to turn into night. */
const DUSK_MS = 600;
/** How long newly measured light takes to appear, and a picture to sharpen after moving. */
const LIGHT_MS = 350, SHARPEN_MS = 160;
/** How long the picture must rest before it is drawn in full detail. */
const REST_MS = 150;
/** How long things must rest before the bounced light is measured again. */
const SETTLE_MS = 250;
/** Smaller parts than this, in inches across, hardly change the light in a room. */
const TINY = 7;
/** How far the sun stands to the side for each inch of height, which keeps it low enough to come in through the windows. */
const SUN_SLOPE = Math.hypot(1, 0.34) / 0.52;
/**
 * Windows that light the rooms directly. Each needs a shadow map, and graphics cards take 16 pictures at a time for everything.
 * Smaller windows still glow, and what they give off reaches the rooms through the measured light.
 */
const MOST_WINDOWS = 4;

interface Pose {
  position: THREE.Vector3;
  turn: THREE.Quaternion;
  fov: number;
}

interface WindowLight {
  wall: Wall;
  middle: number;
  sill: number;
  top: number;
  width: number;
  strength: number;
}

/** The windows that light the rooms, the largest in each room first. When there are too many, those in one wall of a room share a light. */
function windowLights(p: Plan): WindowLight[] {
  const all = p.walls.flatMap((wall) => (wall.outward[0] || wall.outward[1] ? wall.openings : [])
    .filter((o) => o.kind === 'window')
    .map((o) => ({ wall, middle: (o.from + o.to) / 2, sill: o.sill, top: o.top, width: o.to - o.from, strength: o.light ?? 1 })));
  if (all.length <= MOST_WINDOWS) return all;
  const roomOf = ({ wall: { rect: [x0, y0, x1, y1], outward: [ox, oy] }, middle }: WindowLight) =>
    (ox ? roomAt(p, ox > 0 ? x0 - 2 : x1 + 2, middle) : roomAt(p, middle, oy > 0 ? y0 - 2 : y1 + 2))?.id ?? '';
  const shared = new Map<string, WindowLight>();
  for (const w of all) {
    const key = `${w.wall.id} ${roomOf(w)}`;
    const other = shared.get(key);
    if (!other) shared.set(key, { ...w });
    else {
      const width = other.width + w.width;
      const mix = (a: number, b: number) => (a * other.width + b * w.width) / width;
      Object.assign(other, { middle: mix(other.middle, w.middle), sill: mix(other.sill, w.sill), top: mix(other.top, w.top), strength: mix(other.strength, w.strength), width });
    }
  }
  const size = (w: WindowLight) => w.width * (w.top - w.sill);
  const sorted = [...shared.values()].sort((a, b) => size(b) - size(a));
  // Every room gets one before any gets two.
  const turn = new Map<WindowLight, number>(), had = new Map<string, number>();
  for (const w of sorted) {
    const room = roomOf(w), n = had.get(room) ?? 0;
    turn.set(w, n);
    had.set(room, n + 1);
  }
  return sorted.sort((a, b) => turn.get(a)! - turn.get(b)!).slice(0, MOST_WINDOWS);
}

/** About 2700 K. */
const BULB_COLOR = '#ffb873';

/** The 3D picture: what is drawn, and where it is seen from. */
export class View {
  mode: Mode = '3d';
  /** The piece a click would select, or -1. */
  hovered = -1;
  readonly camera = new THREE.PerspectiveCamera(36, 1, 2, 4000);
  readonly controls: OrbitControls;
  readonly canvas: HTMLCanvasElement;
  readonly shell = new THREE.Group();
  readonly furniture = new THREE.Group();

  private readonly overlay = new THREE.Group();
  private readonly highlight = new THREE.Group();
  /** A piece being placed: its model, then its highlight where it fits, then where it does not. */
  private readonly ghost = new THREE.Group();
  private readonly renderer = new THREE.WebGLRenderer({ alpha: true });
  private readonly finish = new Finish(this.renderer);
  private readonly bounced = new Bounce(this.renderer);
  /** The building in each style that has been needed, so that switching between them takes no time. */
  private readonly shells = new Map<ShellStyle, { group: THREE.Group; cutaway: CutawayWall[] }>();
  private readonly blockers = new THREE.Group();
  private readonly sun = new THREE.DirectionalLight();
  private readonly overhead = new THREE.DirectionalLight();
  /** Parts too small to matter for bounced light. */
  private tiny: THREE.Object3D[] = [];
  private settleAt = 0;
  private drawnAt = 0;
  /** Whether every shader is ready. */
  private prepared = false;
  /** Where the camera was for the last picture. */
  private readonly drawnFrom = new THREE.Matrix4();
  /** Whether the picture on screen was drawn with less detail, because it was moving. */
  private coarse = false;
  private readonly scene = new THREE.Scene();
  private readonly fill = new THREE.HemisphereLight();
  private readonly daylight: THREE.SpotLight[] = [];
  private night = false;
  private time = setTime(false);
  private style: ShellStyle | null = null;
  private cutaway: CutawayWall[] = [];
  private issues: Issue[] = [];
  private bare = false;
  private tags: Tag[] = [];
  private dirty = true;
  /** Where the viewer stands in 'walk' mode, and the direction they face. */
  private spot = { eye: new THREE.Vector3(), ahead: new THREE.Vector3(1, 0, 0) };
  /** Height still to climb after crossing a step in the floor. */
  private climb = 0;
  private lastFrame = 0;
  private glide: { from: Pose; to: Pose; start: number; mode: '3d' | 'walk' } | null = null;
  /** Called after the mode changes. */
  onMode = () => {};

  constructor(
    private readonly stage: HTMLElement,
    private readonly tagLayer: HTMLElement,
    private readonly planner: Planner,
  ) {
    const { renderer, scene } = this;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    this.canvas = renderer.domElement;
    stage.prepend(this.canvas);

    this.sun.castShadow = this.overhead.castShadow = true;
    scene.add(this.fill, this.sun, this.sun.target, this.overhead, this.overhead.target, this.bounced.group, this.blockers);
    scene.add(ground, this.shell, this.furniture, this.overlay, this.highlight, this.ghost);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.addEventListener('change', () => this.redraw());

    new ResizeObserver(() => {
      const before = this.camera.aspect;
      this.fitStage();
      if (Math.abs(before - this.camera.aspect) > 0.15 && !this.walking) this.show(this.mode);
    }).observe(stage);
    this.fitStage();
    renderer.setAnimationLoop(() => this.frame());
  }

  /** At eye level inside the home, rather than looking down on it. */
  get walking() {
    return this.mode !== '3d' && this.mode !== 'plan';
  }

  /** The room being viewed, for placing new pieces. */
  get room(): Room {
    const { x, z } = this.camera.position;
    const p = this.planner.plan;
    return (this.walking && roomAt(p, x, z)) || mainRoom(p);
  }

  private get wantedStyle(): ShellStyle {
    return this.walking ? 'inside' : this.mode === 'plan' ? 'low' : 'cutaway';
  }

  redraw() {
    this.dirty = true;
  }

  // ---- Contents ----

  buildShell() {
    clear(this.shell);
    this.shells.clear();
    const p = this.planner.plan;
    this.showShell(this.wantedStyle);
    clear(this.blockers);
    shadowWalls(this.blockers, p);
    placeGround(p);
    this.bounced.setPlan(p, [DAY.outside, NIGHT.outside]);
    this.updateDaylight();
    this.relight();
  }

  /** The building in a style, built when it is first needed. */
  private shellOf(style: ShellStyle) {
    let shell = this.shells.get(style);
    if (!shell) {
      const group = new THREE.Group();
      group.visible = style === this.style;
      shell = { group, cutaway: buildShell(group, this.planner.plan, style) };
      for (const c of shell.cutaway) c.low.visible = false;
      this.shells.set(style, shell);
      this.shell.add(group);
    }
    return shell;
  }

  private showShell(style: ShellStyle) {
    this.style = style;
    this.cutaway = this.shellOf(style).cutaway;
    for (const [s, { group }] of this.shells) group.visible = s === style;
  }

  /** Something that casts shadows or reflects light changed. */
  private relight() {
    this.renderer.shadowMap.needsUpdate = true;
    this.settleAt = performance.now() + SETTLE_MS;
    this.redraw();
  }

  private placeSun(p: Plan) {
    const { sun } = this;
    const middle = new THREE.Vector3(p.width / 2, p.ceil / 2, p.depth / 2);
    sun.target.position.copy(middle);
    const level = Math.hypot(...p.sun);
    const toward = new THREE.Vector3(p.sun[0] / level * SUN_SLOPE, 1, p.sun[1] / level * SUN_SLOPE).normalize();
    sun.position.copy(middle).addScaledVector(toward, Math.max(600, Math.hypot(p.width, p.depth)));
    const { camera } = sun.shadow;
    // The shadow map covers just the building as the sun sees it.
    const toSun = new THREE.Matrix4().lookAt(sun.position, middle, camera.up).setPosition(sun.position).invert();
    const seen = new THREE.Box3(new THREE.Vector3(-8, p.lowest - 2.5, -8), new THREE.Vector3(p.width + 8, p.ceil + 8, p.depth + 8)).applyMatrix4(toSun);
    Object.assign(camera, { left: seen.min.x, right: seen.max.x, bottom: seen.min.y, top: seen.max.y, near: -seen.max.z, far: -seen.min.z });
    camera.updateProjectionMatrix();
    sun.shadow.mapSize.set(2048, p.depth > p.width / 2 ? 2048 : 1024);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.25;
    sun.shadow.radius = 1.5;

    // This one hangs just below the ceiling, so that the roof does not block it.
    const { overhead } = this;
    const above = overhead.shadow.camera;
    overhead.target.position.set(middle.x, 0, middle.z);
    overhead.position.set(middle.x, p.ceil - 0.5, middle.z);
    Object.assign(above, { left: -middle.x - 8, right: middle.x + 8, bottom: -middle.z - 8, top: middle.z + 8, near: 0, far: p.ceil + 4 });
    above.updateProjectionMatrix();
    overhead.shadow.mapSize.set(2048, p.depth > p.width / 2 ? 2048 : 1024);
    overhead.shadow.bias = -0.003;
    overhead.shadow.normalBias = 0.3;
    overhead.shadow.radius = 7;
  }

  private updateDaylight() {
    const p = this.planner.plan;
    this.placeSun(p);
    for (const light of this.daylight) {
      this.scene.remove(light, light.target);
      light.dispose();
    }
    this.daylight.length = 0;

    // Keep the lights independent of wall cutaways so orbiting never turns one off.
    for (const { wall, middle, sill, top, width, strength } of windowLights(p)) {
      const [dx, dy] = [-wall.outward[0], -wall.outward[1]];
      const [x0, y0, x1, y1] = wall.rect;
      // Just inside the wall's inner face.
      const [x, y] = dx ? [dx > 0 ? x1 : x0, middle] : [middle, dy > 0 ? y1 : y0];
      const [a0, b0, a1, b1] = roomAt(p, x + dx * 2, y + dy * 2)?.areas.find((a) => x + dx * 2 >= a[0] && x + dx * 2 <= a[2] && y + dy * 2 >= a[1] && y + dy * 2 <= a[3]) ?? [0, 0, 160, 160];
      const reach = (dx ? a1 - a0 : b1 - b0) + 170;
      const light = new THREE.SpotLight(0xffffff, 0, reach, 1.35, 0.77, 0.72);
      light.userData.midday = 18 * LIGHT * strength * Math.min(2, Math.max(1, width / 60));
      light.position.set(x + 2 * dx, wall.base + sill + (top - sill) * 0.62, y + 2 * dy);
      light.target.position.set(x + 125 * dx, 5, y + 125 * dy);
      light.castShadow = true;
      // Light skims along the walls beside a window. A coarser map or a smaller bias puts stripes on them, and a larger bias
      // detaches shadows from what casts them.
      light.shadow.mapSize.set(2048, 2048);
      light.shadow.camera.near = 1;
      light.shadow.normalBias = 0.35;
      light.shadow.bias = -0.0005;
      light.shadow.radius = 3;
      this.daylight.push(light);
      this.scene.add(light, light.target);
    }
    this.lightUp();
  }

  /** Daylight with the lamps off, or moonlight with them on. */
  setNight(night: boolean) {
    if (night === this.night) return;
    this.finish.fade(DUSK_MS);
    this.night = night;
    this.lightUp();
    this.redraw();
  }

  /** Sets every light for a time of day. The measured light for the other time is kept, so this takes effect at once. */
  private lightUp(night = this.night) {
    this.time = setTime(night);
    this.bounced.use(night);
    const { fill, sun, overhead, time } = this;
    fill.color.copy(time.sky);
    fill.groundColor.copy(time.ground);
    fill.intensity = time.fill;
    sun.color.copy(time.sunColor);
    sun.intensity = time.sun;
    overhead.color.copy(time.overheadColor);
    overhead.intensity = time.overhead;
    for (const light of this.daylight) {
      light.color.copy(time.windowColor);
      light.intensity = light.userData.midday * time.window;
    }
    this.furniture.traverse((o) => {
      if (o instanceof THREE.PointLight) o.intensity = time.bulb * o.userData.strength;
    });
  }

  hover(index: number) {
    if (index === this.hovered) return;
    this.hovered = index;
    drawHover(this.highlight, this.furniture.children[index], this.planner.items[index]);
    this.redraw();
  }

  /** Gets a piece that is not in the layout yet ready to show, or puts it away. moveGhost makes it appear. */
  showGhost(item: Item | null) {
    const { ghost } = this;
    const [, ...tints] = ghost.children as THREE.Group[];
    for (const tint of tints) drawHover(tint);
    clear(ghost);
    ghost.visible = false;
    if (item) {
      const model = buildModel(item);
      const [fits, clashes] = [new THREE.Group(), new THREE.Group()];
      // Drawn around the origin, since the whole group moves and turns as one.
      const still = { ...item, x: 0, y: 0, rot: 0 };
      drawHover(fits, model, still);
      drawHover(clashes, model, still, true);
      ghost.add(model, fits, clashes);
    }
    this.renderer.shadowMap.needsUpdate = true;
    this.redraw();
  }

  moveGhost(item: Item, clash: boolean) {
    const { ghost } = this;
    ghost.position.set(item.x, floorAt(this.planner.plan, item.x, item.y) + (item.z ?? 0), item.y);
    ghost.rotation.y = (-item.rot * Math.PI) / 180;
    ghost.children[1].visible = !clash;
    ghost.children[2].visible = clash;
    ghost.visible = true;
    this.renderer.shadowMap.needsUpdate = true;
    this.redraw();
  }

  /** The nearest point on the building itself that a ray meets, leaving out what is hidden. */
  shellUnder(ray: THREE.Raycaster): THREE.Vector3 | null {
    const shown = (object: THREE.Object3D) => {
      for (let o: THREE.Object3D | null = object; o; o = o.parent) if (!o.visible) return false;
      return true;
    };
    return ray.intersectObject(this.shell, true).find((h) => shown(h.object))?.point ?? null;
  }

  /** Models of pieces that look the same as before are used again, which keeps resizing one piece smooth. */
  buildFurniture() {
    this.hover(-1);
    const built = new Map<string, THREE.Object3D[]>();
    for (const g of this.furniture.children) {
      const { look } = g.userData;
      if (built.has(look)) built.get(look)!.push(g);
      else built.set(look, [g]);
    }
    this.furniture.clear();
    this.planner.items.forEach((i, k) => {
      const look = [i.type, i.w, i.d, i.h, i.color].join('/');
      const same = built.get(look)?.pop();
      if (same) {
        same.userData.index = k;
        same.visible = true;
        this.furniture.add(same);
        this.placeItem(k);
        return;
      }
      const g = buildModel(i);
      g.userData = { ...g.userData, index: k, look };
      const lamp = bulbOf(i);
      if (lamp) {
        // No shadows: each would use one of the few texture slots, and a layout can hold many lamps.
        const bulb = new THREE.PointLight(BULB_COLOR, this.time.bulb * lamp.strength, 130, 0.8);
        bulb.userData.strength = lamp.strength;
        bulb.position.y = lamp.height;
        g.add(bulb);
      }
      this.furniture.add(g);
      this.placeItem(k);
    });
    for (const g of [...built.values()].flat()) clear(g);
    this.furniture.updateMatrixWorld(true);
    const bounds = new THREE.Box3(), size = new THREE.Vector3();
    this.tiny = [];
    this.furniture.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.boundingBox ?? o.geometry.computeBoundingBox();
      if (bounds.copy(o.geometry.boundingBox!).applyMatrix4(o.matrixWorld).getSize(size).length() < TINY) this.tiny.push(o);
    });
    this.relight();
  }

  /** Moves one piece without rebuilding its model. */
  placeItem(index: number) {
    const i = this.planner.items[index];
    const g = this.furniture.children[index];
    g.position.set(i.x, floorAt(this.planner.plan, i.x, i.y) + (i.z ?? 0), i.y);
    g.rotation.y = (-i.rot * Math.PI) / 180;
    this.relight();
  }

  /** Hides the door swings and the outlines of pieces with problems. */
  setBare(bare: boolean) {
    this.bare = bare;
    this.drawOverlay();
  }

  drawOverlay(issues = this.issues) {
    this.issues = issues;
    this.tags = drawOverlay(this.overlay, this.planner, issues, this.walking, this.bare);
    this.tagLayer.replaceChildren(
      ...this.tags.map((t) => {
        const e = document.createElement('span');
        e.textContent = t.text;
        if (t.distance) e.className = 'distance';
        return e;
      }),
    );
    this.redraw();
  }

  // ---- Camera ----

  show(mode: Mode) {
    this.glide = null;
    this.climb = 0;
    this.mode = mode;
    if (this.style !== this.wantedStyle) {
      if (this.style) this.showShell(this.wantedStyle);
      else this.buildShell();
      this.drawOverlay();
    }
    const { controls: c, camera, walking } = this;
    const plan = mode === 'plan';
    c.enableRotate = !plan;
    c.enableZoom = c.enablePan = !walking;
    c.rotateSpeed = walking ? -0.35 : 0.8;
    c.minDistance = walking ? 0 : 60;
    c.maxDistance = walking ? 1e4 : 1600;
    c.minPolarAngle = walking ? 0.3 : 0;
    c.maxPolarAngle = Math.PI * (walking ? 0.9 : 0.47);
    c.touches = { ONE: plan ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    this.setPanning(false);
    camera.fov = walking ? WALK_FOV : 36;
    camera.updateProjectionMatrix();
    if (walking) this.stand();
    else this.frameAll(plan);
    c.update();
    this.redraw();
    this.onMode();
  }

  /** Makes the left button pan. In the plan it always does. */
  setPanning(on: boolean) {
    this.controls.mouseButtons = {
      LEFT: on || this.mode === 'plan' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };
  }

  private frameAll(fromAbove: boolean) {
    const p = this.planner.plan;
    const { camera, controls } = this;
    const cx = p.width / 2;
    const cz = p.depth / 2 - 4;
    const t = Math.tan((camera.fov * Math.PI) / 360);
    const need = Math.max((p.width + 40) / 2 / (t * camera.aspect), (p.depth + 60) / 2 / t);
    if (fromAbove) {
      controls.target.set(cx, 0, cz);
      camera.position.set(cx, need * 1.12, cz + 0.5);
    } else {
      const far = need * (camera.aspect < 1 ? 1.26 : 1.22);
      controls.target.set(cx, p.ceil / 4, cz + 8);
      camera.position.set(cx + far * 0.06, far * 0.74, cz + far * 0.66);
    }
  }

  /** Steps the viewer forward and to the right, staying inside the building's outline. */
  walk(forward: number, right: number) {
    const d = this.camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    this.shiftViewer(d.x * forward - d.z * right, d.z * forward + d.x * right);
  }

  /** Raises or lowers the viewer, between the floor and the ceiling. Going to a view or a spot brings back the usual height. */
  rise(inches: number) {
    if (!inches || this.glide || !this.walking) return;
    const p = this.planner.plan;
    const { camera, controls } = this;
    const floor = floorAt(p, camera.position.x, camera.position.z);
    // Part of a step in the floor may still be on its way.
    const from = camera.position.y + this.climb;
    const by = THREE.MathUtils.clamp(from + inches, floor + HEADROOM, p.ceil - HEADROOM) - from;
    camera.position.y += by;
    controls.target.y += by;
    controls.update();
    this.redraw();
  }

  /**
   * Turns the camera by angles in radians. Inside, the viewer looks right and up. In the overview the camera travels
   * right and up around the home. The plan stays put.
   */
  turn(right: number, up: number) {
    if (this.glide || this.mode === 'plan') return;
    const { camera, controls, walking } = this;
    const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    const way = walking ? -1 : 1;
    from.theta += right * way;
    const tilt = -up * way;
    from.phi = THREE.MathUtils.clamp(from.phi + tilt, controls.minPolarAngle, controls.maxPolarAngle);
    from.makeSafe();
    const offset = new THREE.Vector3().setFromSpherical(from);
    if (walking) controls.target.copy(camera.position).sub(offset);
    else camera.position.copy(controls.target).add(offset);
    controls.update();
    this.redraw();
  }

  /** Moves the camera as dragging the scene by this many pixels does: turning or orbiting it, or sliding the plan. */
  drag(right: number, down: number) {
    if (this.glide) return;
    const { camera, controls } = this;
    if (this.mode !== 'plan') {
      const angle = (2 * Math.PI * Math.abs(controls.rotateSpeed)) / this.canvas.clientHeight;
      return this.turn(-right * angle, down * angle);
    }
    const seen = 2 * camera.position.distanceTo(controls.target) * Math.tan((camera.fov * Math.PI) / 360);
    const inches = seen / this.canvas.clientHeight;
    const by = new THREE.Vector3(-right * inches, 0, -down * inches);
    camera.position.add(by);
    controls.target.add(by);
    controls.update();
    this.redraw();
  }

  /** Glides to eye level above a point on the floor, from an overview or from elsewhere inside. */
  goTo(x: number, y: number) {
    const p = this.planner.plan;
    x = THREE.MathUtils.clamp(x, 6, p.width - 6);
    y = THREE.MathUtils.clamp(y, 6, p.depth - 6);
    const { camera } = this;
    const eye = new THREE.Vector3(x, EYE_HEIGHT + floorAt(p, x, y), y);
    const ahead = this.walking ? camera.getWorldDirection(new THREE.Vector3()) : this.openView(x, y);
    this.climb = 0;
    this.spot = { eye, ahead };
    const turn = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().lookAt(eye, eye.clone().add(ahead), camera.up));
    this.startGlide(this.pose(), { position: eye, turn, fov: WALK_FOV }, 'walk');
  }

  /** Glides back out to the 3D overview, from inside or on the way in. Returns false when already there. */
  leave(): boolean {
    if (!this.walking && this.glide?.mode !== 'walk') return false;
    const from = this.pose();
    this.show('3d');
    const to = this.pose();
    this.startGlide(from, to, '3d');
    return true;
  }

  private pose(): Pose {
    const { position, quaternion, fov } = this.camera;
    return { position: position.clone(), turn: quaternion.clone(), fov };
  }

  private startGlide(from: Pose, to: Pose, mode: '3d' | 'walk') {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.glide = { from, to, mode, start: still ? -Infinity : performance.now() };
    this.redraw();
  }

  /** The way with the longest clear sight line, favoring the way the camera already faces. */
  private openView(x: number, y: number) {
    const p = this.planner.plan;
    const facing = this.camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    let best = -1;
    const ahead = new THREE.Vector3();
    for (let k = 0; k < 24; k++) {
      const angle = (k * Math.PI) / 12;
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
      let clear = 0;
      while (clear < 240 && roomAt(p, x + dx * clear, y + dy * clear)) clear += 3;
      const score = clear * (1 + 0.3 * (dx * facing.x + dy * facing.z));
      if (score <= best) continue;
      best = score;
      ahead.set(dx, -0.14, dy);
    }
    return ahead.normalize();
  }

  /** Puts the camera at the spot. Orbiting a point just ahead of the eye is the same as turning your head. */
  private stand() {
    const { eye, ahead } = this.spot;
    this.camera.position.copy(eye);
    this.controls.target.copy(eye).addScaledVector(ahead, 2);
  }

  private advanceGlide() {
    if (!this.glide) return;
    const { camera } = this;
    const { from, to, start, mode: glideTo } = this.glide;
    const t = Math.min(1, (performance.now() - start) / GLIDE_MS);
    if (t < 1) {
      const eased = t * t * (3 - 2 * t);
      camera.position.lerpVectors(from.position, to.position, eased);
      camera.quaternion.slerpQuaternions(from.turn, to.turn, eased);
      camera.fov = THREE.MathUtils.lerp(from.fov, to.fov, eased);
      camera.updateProjectionMatrix();
      this.dirty = true;
      return;
    }
    this.glide = null;
    if (glideTo === 'walk' && !this.walking) return this.show('walk');
    if (glideTo === '3d') {
      camera.position.copy(to.position);
      camera.fov = to.fov;
      camera.updateProjectionMatrix();
      this.controls.update();
      return this.redraw();
    }
    this.stand();
    this.controls.update();
    this.redraw();
  }

  /** Eases the eye up or down a step in the floor. */
  private advanceClimb() {
    const now = performance.now();
    const seconds = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    if (!this.climb || this.glide) return;
    const rise = Math.abs(this.climb) < 0.02 ? this.climb : this.climb * (1 - Math.exp(-10 * seconds));
    this.climb -= rise;
    this.camera.position.y += rise;
    this.controls.target.y += rise;
    this.redraw();
  }

  private shiftViewer(dx: number, dy: number) {
    if (this.glide) return;
    const p = this.planner.plan;
    const { x: fromX, z: fromY } = this.camera.position;
    // Held at the outline one way, the viewer still slides along it the other way.
    const x = THREE.MathUtils.clamp(fromX + dx, 6, p.width - 6);
    const y = THREE.MathUtils.clamp(fromY + dy, 6, p.depth - 6);
    this.climb += floorAt(p, x, y) - floorAt(p, fromX, fromY);
    const by = new THREE.Vector3(x - fromX, 0, y - fromY);
    this.camera.position.add(by);
    this.controls.target.add(by);
    this.controls.update();
    this.redraw();
  }

  private fitStage() {
    const { clientWidth: w, clientHeight: h } = this.stage;
    if (!w || !h) return;
    this.finish.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.redraw();
  }

  /** Cuts the walls that stand between the camera and a room, and raises the rest. */
  private updateCutaway() {
    const { x, y: height, z: y } = this.camera.position;
    for (const c of this.cutaway) {
      const cut = blocksView(this.planner.plan, c.wall, { x, y, height }, c.low.visible);
      c.low.visible = cut;
      c.full.visible = !cut;
    }
    // Paintings and shelves go with their wall, except the ones being worked on.
    const cut = new Set(this.cutaway.filter((c) => c.low.visible).map((c) => c.wall.id));
    this.planner.items.forEach((i, k) => {
      if (!hangs(i) || !this.furniture.children[k]) return;
      const wall = cut.size && !this.planner.selection.includes(k) ? wallBehind(this.planner.plan, i) : undefined;
      this.furniture.children[k].visible = !wall || !cut.has(wall);
    });
  }

  // ---- Drawing, only when something changed ----

  /** Changes gradually around the walls between rooms, so that walking through a door does not flash. */
  private exposureAt(x: number, y: number) {
    let sum = 0, share = 0;
    for (const { rect: [x0, y0, x1, y1], exposure } of this.planner.plan.zones) {
      // How far inside, or outside when negative.
      const depth = Math.min(x - x0, x1 - x, y - y0, y1 - y);
      const weight = THREE.MathUtils.smoothstep(depth, -30, 30);
      sum += exposure[this.time.exposure] * weight;
      share += weight;
    }
    return share ? sum / share : this.time.overview;
  }

  /** While the picture is still, measures how light bounces around the rooms, a little per frame. */
  private measureLight() {
    const { bounced, furniture } = this;
    if (this.settleAt && performance.now() > this.settleAt) {
      this.settleAt = 0;
      bounced.restart();
    }
    if (!bounced.busy) {
      if (!this.prepared) this.finish.prepare(this.scene, this.camera);
      this.prepared = true;
      return;
    }
    // The probes see the building as it is, whatever the view cuts away or draws on top.
    const inside = this.shellOf('inside').group;
    const extras: THREE.Object3D[] = [...this.shell.children, ground, this.overlay, this.highlight, this.ghost, ...this.tiny];
    const shown = extras.map((o) => o.visible);
    const pieces = furniture.children.map((o) => o.visible);
    for (const o of extras) o.visible = false;
    for (const o of furniture.children) o.visible = true;
    inside.visible = true;
    const { night } = this;
    const other = bounced.nextIsNight !== night;
    if (other) this.lightUp(!night);
    const changed = bounced.step(this.scene) && !other;
    if (other) this.lightUp(night);
    extras.forEach((o, k) => { o.visible = shown[k]; });
    furniture.children.forEach((o, k) => { o.visible = pieces[k]; });
    if (!changed) return;
    this.finish.fade(LIGHT_MS);
    this.redraw();
  }

  private frame() {
    this.advanceGlide();
    this.advanceClimb();
    const { finish, scene, camera, time, walking } = this;
    const since = performance.now() - this.drawnAt;
    if (this.dirty) {
      camera.updateMatrixWorld();
      const from = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const moved = !from.equals(this.drawnFrom);
      this.drawnFrom.copy(from);
      // Two frames in a row mean that a piece is moving. A fade would leave a ghost behind when the camera moves.
      this.coarse = moved || (since < 60 && !finish.fading);
      if (moved) finish.stopFade();
      this.drawnAt = performance.now();
    } else if (this.coarse) {
      if (since < REST_MS) return;
      this.coarse = false;
      finish.fade(SHARPEN_MS);
    } else {
      if (finish.fading) finish.advanceFade();
      else if (since > REST_MS) this.measureLight();
      return;
    }
    this.dirty = false;
    this.updateCutaway();
    scene.environment = walking
      ? this.bounced.pictureAt(camera.position.x, camera.position.z)
      : this.bounced.pictureAt(this.planner.plan.width / 2, this.planner.plan.depth / 2);
    finish.exposure = walking ? this.exposureAt(camera.position.x, camera.position.z) : time.overview;
    finish.vignette = walking ? 0.35 : 0;
    finish.render(scene, camera, this.coarse);
    const { clientWidth: w, clientHeight: h } = this.stage;
    const v = new THREE.Vector3();
    this.tags.forEach((t, k) => {
      const e = this.tagLayer.children[k] as HTMLElement;
      v.copy(t.at).project(this.camera);
      const visible = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
      e.style.display = visible ? '' : 'none';
      e.style.left = `${((v.x + 1) / 2) * w}px`;
      e.style.top = `${((1 - v.y) / 2) * h}px`;
    });
  }
}
