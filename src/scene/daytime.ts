import * as THREE from 'three';
import { linear, paint } from './primitives';

/** three.js 0.128 multiplied light by pi internally; current releases leave it to the caller. */
export const LIGHT = Math.PI;

// Surfaces that shine by day or by night. They are shared, so one change reaches every piece.
/** Lampshade cloth with a warm bulb behind it. */
export const SHADE = paint('#fff0cf', { emissive: linear('#ffcf86'), emissiveIntensity: 0 });
/** The wires and seams of a paper shade, which let less light through. */
export const SEAM = paint('#ecdcb8', { emissive: linear('#e8ae62'), emissiveIntensity: 0 });
export const GLASS = paint('#738c9a', { emissive: linear('#c6e1f5'), roughness: 0.12 });
export const CEILING = paint('#f7f6f3', { roughness: 0.95 });
export const DOWNLIGHT = new THREE.MeshBasicMaterial();

interface Time {
  /** What is left of the light that bounces more often than the probes follow. */
  fill: number;
  sky: THREE.Color;
  ground: THREE.Color;
  /** Strength of the sky's light through the windows, relative to midday. */
  window: number;
  windowColor: THREE.Color;
  /** Soft light from the ceiling, which grounds things with a shadow right below them. */
  overhead: number;
  overheadColor: THREE.Color;
  sun: number;
  sunColor: THREE.Color;
  bulb: number;
  /** Light on the outer faces of the building. */
  outside: THREE.Color;
  /** Which of a room's two exposures holds at eye level, as eyes adjust, and the exposure looking down on them all. */
  exposure: 0 | 1;
  overview: number;
}

export const DAY: Time = {
  fill: 0.2 * LIGHT, sky: new THREE.Color('#f4f6ff'), ground: new THREE.Color('#e8dccb'),
  window: 0.8, windowColor: new THREE.Color('#e9f1ff'), overhead: 0.9, overheadColor: new THREE.Color('#fff8ee'), sun: 11, sunColor: new THREE.Color('#ffe2b8'), bulb: 0,
  outside: new THREE.Color(0.62, 0.62, 0.64), exposure: 0, overview: 1,
};
export const NIGHT: Time = {
  fill: 0.03 * LIGHT, sky: new THREE.Color('#aebfe0'), ground: new THREE.Color('#8d8580'),
  window: 0, windowColor: new THREE.Color('#9db9ff'), overhead: 0.3, overheadColor: new THREE.Color('#ffc890'), sun: 0, sunColor: new THREE.Color('#9db9ff'), bulb: 5 * LIGHT,
  outside: new THREE.Color(0.1, 0.11, 0.14), exposure: 1, overview: 1.45,
};

/** Turns the shared surfaces to day or night and says how bright the lights should be. */
export function setTime(night: boolean): Time {
  SHADE.emissiveIntensity = night ? 1.6 : 0;
  SEAM.emissiveIntensity = night ? 1.3 : 0;
  GLASS.color.set(night ? '#0d1420' : '#738c9a');
  GLASS.emissive.set(night ? '#1b2c52' : '#dcebff');
  GLASS.emissiveIntensity = night ? 0.35 : 4;
  DOWNLIGHT.color.copy(linear(night ? '#4a4844' : '#fff8e8'));
  return night ? NIGHT : DAY;
}
