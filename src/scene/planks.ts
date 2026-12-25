import * as THREE from 'three';

let texture: THREE.CanvasTexture | undefined;

/** Grey-white wood planks, drawn from a fixed seed so the floor looks the same every time. */
export function plankTexture(): THREE.CanvasTexture {
  if (texture) return texture;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const c = canvas.getContext('2d')!;
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    let x = -random() * 300;
    while (x < 1024) {
      const w = 260 + random() * 180;
      const tone = 188 + random() * 42;
      c.fillStyle = `rgb(${tone},${tone - 3},${tone - 9})`;
      c.fillRect(x, y, w, 64);
      for (let k = 0; k < 26; k++) {
        c.fillStyle = random() > 0.5
          ? `rgba(255,255,252,${random() * 0.4})`
          : `rgba(120,112,106,${random() * 0.28})`;
        c.fillRect(x + random() * w * 0.8, y + random() * 62, 30 + random() * 110, 1 + random() * 3);
      }
      c.fillStyle = 'rgba(80,74,70,.4)';
      c.fillRect(x, y, 1.5, 64);
      x += w;
    }
    c.fillRect(0, y, 1024, 1.2);
  }
  texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
