import * as THREE from 'three';
import { box, paint } from './primitives';

/** The part of an image to show, in pixels from its top left corner. */
export type Crop = [x: number, y: number, width: number, height: number];

const loaded = new Map<string, THREE.Material>();

/** Gets the image for a kind of picture ready. Without one it shows as a blank canvas. */
export async function loadPicture(type: string, url: string, crop?: Crop) {
  const map = await new THREE.TextureLoader().loadAsync(url);
  const { width: w, height: h } = map.image as { width: number; height: number };
  const [x, y, width, height] = crop ?? [0, 0, w, h];
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.offset.set(x / w, 1 - (y + height) / h);
  map.repeat.set(width / w, height / h);
  loaded.set(type, paint('#ffffff', { map, roughness: 0.92 }));
}

/** A framed painting with its back at -z. The color is the frame. */
export const painting = (type: string) => (g: THREE.Group, w: number, d: number, h: number, color: string) => {
  const canvas = Math.min(0.09, d / 4);
  box(g, w, h, d - canvas, 0, 0, -canvas / 2, color, 0.08);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(Math.max(0.1, w - 0.5), Math.max(0.1, h - 0.5)), loaded.get(type) ?? paint('#e9e4da'));
  face.position.set(0, h / 2, d / 2);
  face.receiveShadow = true;
  g.add(face);
};
