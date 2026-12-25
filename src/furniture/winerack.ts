import * as THREE from 'three';
import { box, cylinder, paint } from '../scene/primitives';
import { wood } from './finishes';

// The rack as designed, in inches: https://claude.ai/artifact/QmnmFHszw2gS8hqNj1TRnu
const WIDE = 16.75, TALL = 15, DEEP = 12.5; // the depth counts the necks
const INNER = 13.75, THICK = 0.75, LEG = 1.5, FOOT = 3.25;
const TOP = TALL - THICK, LEAN = Math.tan((4 * Math.PI) / 180);
const TIERS = [2.5, 8.5], PITCH = 4.25, CRADLE = 1.75, RAIL = 2.6875;
const BOTTLE = 1.48, LENGTH = 12;
const SIDES = [-1, 1];

/** How far a leg's middle is from the rack's middle at some height. */
const legAt = (y: number) => FOOT - y * LEAN;

function extruded(g: THREE.Object3D, shape: THREE.Shape, thick: number, look: THREE.Material) {
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -thick / 2);
  const uv = geometry.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / 12, uv.getY(k) / 12); // they come in inches
  const mesh = new THREE.Mesh(geometry, look);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** A rail with three half-round cradles in its upper edge. */
function railShape() {
  const s = new THREE.Shape();
  const center = 2.75, half = Math.sqrt(CRADLE ** 2 - (center - RAIL) ** 2);
  const start = Math.atan2(RAIL - center, half);
  s.moveTo(-INNER / 2, 0).lineTo(INNER / 2, 0).lineTo(INNER / 2, RAIL);
  for (const k of [1, 0, -1]) {
    s.lineTo(k * PITCH + half, RAIL);
    s.absarc(k * PITCH, center, CRADLE, start, -Math.PI - start, true);
  }
  return s.lineTo(-INNER / 2, RAIL).closePath();
}

/** A bottle lying down, its base at the origin and its neck toward +z. */
function bottle(g: THREE.Object3D, x: number, y: number, z: number, glass: string, foil: string) {
  const turned = (points: [number, number][], look: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.LatheGeometry(points.map(([r, at]) => new THREE.Vector2(r, at)), 32), look);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  };
  turned([[0, 0.3], [1.1, 0], [1.4, 0.05], [BOTTLE, 0.2], [BOTTLE, 7.3], [1.38, 7.8], [1.05, 8.4], [0.68, 8.9], [0.56, 9.4], [0.54, 10]],
    paint(glass, { roughness: 0.18 }));
  turned([[BOTTLE + 0.01, 2.3], [BOTTLE + 0.01, 5.9]], paint('#efe6d2', { roughness: 0.9 }));
  turned([[0.56, 9.7], [0.57, 11.4], [0.6, 11.45], [0.6, LENGTH - 0.05], [0.55, LENGTH], [0, LENGTH]], paint(foil, { roughness: 0.45 }));
}

/** An oak countertop rack with six bottles, necks to the front. The color is the wood. */
export function wineRack(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const all = new THREE.Group();
  all.scale.set(w / WIDE, h / TALL, d / DEEP);
  g.add(all);
  const rack = new THREE.Group();
  const back = FOOT + LEG / 2 / Math.cos((4 * Math.PI) / 180);
  rack.position.z = back - DEEP / 2; // the back feet mark the back
  all.add(rack);
  const look = wood(c), plug = paint('#5a3a26');

  for (const side of SIDES) {
    const x = side * (INNER / 2 + THICK / 2);
    for (const end of SIDES) {
      // Drawn from the side, then turned to face along the rack.
      const at = (y: number, edge: number) => new THREE.Vector2(-(end * legAt(y) + edge * (back - FOOT)), y);
      extruded(rack, new THREE.Shape([at(0, -1), at(0, 1), at(TOP, 1), at(TOP, -1)]), THICK, look)
        .position.x = x;
      const leg = rack.children.at(-1)!;
      leg.rotation.y = Math.PI / 2;
      for (const tier of TIERS) {
        for (const up of [0.5, 1.25]) {
          const dot = cylinder(rack, 0.1875, 0.1875, 0.1, side * (INNER / 2 + THICK - 0.04), 0, end * legAt(tier + 1.34), plug, 16);
          dot.rotation.z = Math.PI / 2;
          dot.position.y = tier + up;
        }
      }
    }
    // Rungs hold up the rails, and a cleat holds the top.
    const inside = side * (INNER / 2 - THICK / 2);
    for (const [top, long] of [[TIERS[0], 7], [TIERS[1], 6], [TOP, 5.5]]) box(rack, THICK, 1.5, long, inside, top - 1.5, 0, look);
  }

  for (const tier of TIERS) {
    for (const end of SIDES) extruded(rack, railShape(), THICK, look).position.set(0, tier, end * legAt(tier + 1.34));
  }

  // The top is beveled underneath, so its edge looks thin.
  const bevel = 0.375, deep = 7.25;
  box(rack, WIDE, THICK - bevel, deep, 0, TOP + bevel, 0, look, 0);
  const under = box(rack, WIDE, bevel, deep, 0, TOP, 0, look, 0);
  const corners = under.geometry.attributes.position;
  for (let k = 0; k < corners.count; k++) {
    if (corners.getY(k) > 0) continue;
    corners.setX(k, corners.getX(k) - Math.sign(corners.getX(k)) * bevel);
    corners.setZ(k, corners.getZ(k) - Math.sign(corners.getZ(k)) * bevel);
  }
  under.geometry.computeVertexNormals();

  const wines = [['#1d2f22', '#6b1f2a'], ['#23371f', '#b08d4a'], ['#1b2a20', '#2a2a2c'], ['#23371f', '#6b1f2a'], ['#1d2f22', '#2a2a2c'], ['#4a4a22', '#b08d4a']];
  const base = DEEP - back - LENGTH; // the necks mark the front
  wines.forEach(([glass, foil], k) => {
    bottle(rack, ((k % 3) - 1) * PITCH, TIERS[Math.floor(k / 3)] + 1 + BOTTLE, base, glass, foil);
  });
}
