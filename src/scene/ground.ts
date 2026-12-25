import * as THREE from 'three';
import type { Plan } from '../geometry/plan';

/** Inches between lines: every foot, with a stronger line every five. */
const FOOT = 12, STRONG = 60;
/** How far from the middle of the home the lines are fully gone, in inches. */
const REACH = 1100;

const material = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { middle: { value: new THREE.Vector2() } },
  vertexShader: `
varying vec2 at;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  at = world.xz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`,
  fragmentShader: `
varying vec2 at;
uniform vec2 middle;
/** Lines about one pixel wide at any distance. Where they would crowd together they fade out instead of flickering. */
float lines(float size) {
  vec2 cell = at / size, wide = fwidth(cell);
  vec2 off = abs(fract(cell - 0.5) - 0.5) / max(wide, 1e-6);
  vec2 line = (1.0 - min(off, 1.0)) * (1.0 - smoothstep(0.15, 0.5, wide));
  return max(line.x, line.y);
}
void main() {
  float near = 1.0 - smoothstep(0.2, 1.0, distance(at, middle) / float(${REACH}));
  float shown = max(0.1 * lines(float(${FOOT})), 0.26 * lines(float(${STRONG}))) * near;
  if (shown < 0.002) discard;
  gl_FragColor = vec4(vec3(1.0), shown);
}`,
});

/** The ground the home stands on: thin white lines that fade into the dark. */
export const ground = new THREE.Mesh(new THREE.PlaneGeometry(2 * REACH, 2 * REACH).rotateX(-Math.PI / 2), material);

/** Centers the lines on the home, just below its lowest floor. */
export function placeGround(p: Plan) {
  ground.position.set(p.width / 2, p.lowest - 1, p.depth / 2);
  material.uniforms.middle.value.set(p.width / 2, p.depth / 2);
}
