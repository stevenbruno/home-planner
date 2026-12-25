import * as THREE from 'three';
import { LightProbeGridWebGL } from 'three/addons/lighting/LightProbeGridWebGL.js';
import { zoneAt, type Plan } from '../geometry/plan';
import type { Rect } from '../types';
import './shading';
import { mirrors } from '../furniture/casework';

/** Roughly the distance between probes, in inches. */
const SPACING = 44;
/** How long to measure light in one frame. */
const BUDGET_MS = 9;
/** Light keeps settling for this many rounds after a change, each adding a bounce. */
const ROUNDS = 3;

interface Room {
  probes: LightProbeGridWebGL;
  /** The room as its shiny things reflect it. */
  picture: THREE.WebGLRenderTarget | null;
  center: THREE.Vector3;
}

/** The light at one time of day, and how far measuring it has come. */
class Lighting {
  readonly group = new THREE.Group();
  rooms: Room[] = [];
  outside: LightProbeGridWebGL | null = null;
  round = 0;
  roundsLeft = 0;
  room = 0;
  probe = 0;
}

/**
 * Light that bounces around the rooms. It is measured from the scene itself, a little per frame, so walls tint what stands
 * near them and shiny things reflect the room they are in. Day and night are both kept ready, so either can show at once.
 */
export class Bounce {
  readonly group = new THREE.Group();
  private readonly day = new Lighting();
  private readonly night = new Lighting();
  /** The light in use. */
  private now = this.day;
  private readonly cube = new THREE.CubeCamera(6, 1500, new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }));
  private readonly blur: THREE.PMREMGenerator;
  private readonly plain: THREE.Texture;
  private plan: Plan | null = null;

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.group.add(this.day.group, this.night.group);
    this.use(false);
    this.blur = new THREE.PMREMGenerator(renderer);
    const grey = new THREE.Scene();
    grey.background = new THREE.Color(0.3, 0.3, 0.3);
    this.plain = this.blur.fromScene(grey).texture;
  }

  get busy() {
    return this.day.roundsLeft > 0 || this.night.roundsLeft > 0;
  }

  /** Whether the light to measure next is that of the night. What is on screen comes first. */
  get nextIsNight() {
    return (this.now.roundsLeft ? this.now : this.now === this.day ? this.night : this.day) === this.night;
  }

  use(night: boolean) {
    this.now = night ? this.night : this.day;
    this.day.group.visible = !night;
    this.night.group.visible = night;
  }

  /** `outside` is the even light on the outer faces of the building, by day and by night. */
  setPlan(p: Plan, outside: [THREE.Color, THREE.Color]) {
    this.plan = p;
    this.setUp(this.day, p, outside[0]);
    this.setUp(this.night, p, outside[1]);
  }

  private setUp(light: Lighting, p: Plan, outside: THREE.Color) {
    for (const r of light.rooms) {
      r.probes.dispose();
      r.picture?.dispose();
    }
    light.outside?.dispose();
    light.group.clear();
    const height = p.ceil - p.lowest;
    const count = (size: number) => Math.min(12, Math.max(2, Math.round(size / SPACING)));
    const room = ([x0, y0, x1, y1]: Rect): Room => {
      const wide = x1 - x0, depth = y1 - y0;
      const probes = new LightProbeGridWebGL(wide, height, depth, count(wide), 3, count(depth));
      probes.position.set((x0 + x1) / 2, height / 2 + p.lowest, (y0 + y1) / 2);
      light.group.add(probes);
      return { probes, picture: null, center: new THREE.Vector3((x0 + x1) / 2, 54, (y0 + y1) / 2) };
    };
    light.rooms = p.zones.map((z) => room(z.rect));

    // The outer faces of the building, which only the overview shows, get an even light.
    light.outside = new LightProbeGridWebGL(4000, 4000, 4000, 1, 1, 1);
    light.outside.priority = -1;
    light.group.add(light.outside);
    const sky = new THREE.Scene();
    sky.background = outside;
    light.outside.bake(this.renderer, sky);
    light.round = 0;
  }

  /** Measures the light again, starting from what is known so that nothing flickers. */
  restart() {
    for (const light of [this.day, this.night]) {
      light.roundsLeft = light.round ? ROUNDS - 1 : ROUNDS;
      light.room = light.probe = 0;
    }
  }

  /** The room around a point, as shiny things there reflect it. */
  pictureAt(x: number, y: number) {
    const room = this.plan && this.now.rooms[zoneAt(this.plan, x, y)];
    return room?.picture?.texture ?? this.plain;
  }

  /** Measures some more of the light in use. Show the closed building meanwhile. Returns whether a round is complete. */
  step(scene: THREE.Scene, budget = BUDGET_MS) {
    const { shadowMap } = this.renderer;
    const light = this.now;
    const drawShadows = shadowMap.render;
    // The shadows are up to date, and every batch would draw them again.
    shadowMap.render = () => {};
    mirrors.still = true;
    const end = performance.now() + budget;
    try {
      while (light.roundsLeft && performance.now() < end) {
        const { probes, center } = light.rooms[light.room];
        scene.environment = this.pictureAt(center.x, center.z);
        const { x, y, z } = probes.resolution;
        probes.bake(this.renderer, scene, { start: light.probe, count: 1, pass: light.round, near: 1, far: 1500 });
        if (++light.probe < x * y * z) continue;
        light.probe = 0;
        if (++light.room < light.rooms.length) continue;
        light.room = 0;
        light.round++;
        light.roundsLeft--;
        for (const r of light.rooms) this.photograph(r, scene);
        return true;
      }
    } finally {
      shadowMap.render = drawShadows;
      shadowMap.needsUpdate = false;
      mirrors.still = false;
    }
    return false;
  }

  private photograph(room: Room, scene: THREE.Scene) {
    this.cube.position.copy(room.center);
    this.cube.update(this.renderer, scene);
    const old = room.picture;
    room.picture = this.blur.fromCubemap(this.cube.renderTarget.texture as THREE.CubeTexture);
    old?.dispose();
  }
}
