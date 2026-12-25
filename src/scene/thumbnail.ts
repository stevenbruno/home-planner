import * as THREE from 'three';
import type { Item } from '../types';
import { buildModel } from '../furniture/models';
import { clear } from './primitives';

// Render only visible library thumbnails. Reuse one canvas and cache matching pieces.
let renderer: THREE.WebGLRenderer | undefined;
const cache = new Map<string, string>();

export function thumbnail(item: Item, from: [number, number, number] = [440, 400, 800], pixels = 220) {
  const { type, w, d, h, color } = item;
  const key = [type, w, d, h, color, from, pixels].join('/');
  const cached = cache.get(key);
  if (cached) return cached;
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  }
  renderer.setSize(pixels, pixels);
  const scene = new THREE.Scene();
  const model = buildModel(item);
  const bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const radius = Math.max(size.x * 0.88 + size.z * 0.48, size.y * 0.93 + (size.x * 0.48 + size.z * 0.88) * 0.4) * 0.55;
  const camera = new THREE.OrthographicCamera(-radius, radius, radius, -radius, 0.1, 2000);
  camera.position.set(...from).add(center);
  camera.lookAt(center);
  const light = new THREE.DirectionalLight(0xfff7ef, 2.6);
  light.position.set(-3, 6, 4);
  scene.add(model, light, new THREE.HemisphereLight(0xffffff, 0xc7ccd4, 1.85));
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL();
  clear(model);
  if (cache.size >= 256) cache.delete(cache.keys().next().value!);
  cache.set(key, url);
  return url;
}
