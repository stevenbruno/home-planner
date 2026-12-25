// A low armchair: an oak frame with slats behind loose seat and back cushions. The color is the fabric.
export default {
  name: 'Slat armchair',
  category: 'Seating',
  size: [28, 31, 32],
  color: '#8d9a86',
  role: 'seat',
  soft: true,
  words: ['easy chair', 'wooden armchair'],
  build(g, { w, d, h, color }, kit) {
    const { box, solid, fitted, wood, cloth, shade, THREE } = kit;
    fitted(g, w, d, h, (g) => {
      const oak = wood('#b98a58'), fabric = cloth(color), piping = cloth(shade(color, 0.86));
      const LEAN = -0.24;

      for (const x of [-12.9, 12.9]) {
        // The back leg leans and carries the back. It starts at the floor and ends at the top rail.
        const back = new THREE.CatmullRomCurve3([[0, 0, -10.5], [0, 13, -9.6], [0, 31, -14.4]].map((p) => new THREE.Vector3(...p)));
        solid(g, new THREE.TubeGeometry(back, 24, 0.95, 12), oak).position.x = x;
        solid(g, new THREE.SphereGeometry(0.95, 12, 8), oak).position.set(x, 31, -14.4);
        box(g, 1.8, 21, 1.8, x, 0, 12.4, oak);
        box(g, 2.6, 1.2, 27.5, x, 21, 0.6, oak, 0.5);
        box(g, 1.2, 2.6, 23, x, 10, 1.4, oak);
      }
      for (const z of [-9.6, 12.4]) box(g, 25, 2.6, 1.2, 0, 10, z, oak);

      // Everything on the back tilts together around the seat.
      const rest = new THREE.Group();
      rest.position.set(0, 13, -9.7);
      rest.rotation.x = LEAN;
      g.add(rest);
      box(rest, 25, 2.4, 1.1, 0, 15.6, 0, oak);
      box(rest, 25, 1.8, 1.1, 0, 1, 0, oak);
      for (let k = -4; k <= 4; k++) box(rest, 1.3, 13.2, 0.6, k * 2.6, 2.6, 0, oak);
      box(rest, 23.4, 16.5, 4.6, 0, 3.2, 2.9, fabric, 2);

      box(g, 24, 5, 22.5, 0, 12.4, 1.9, fabric, 2);
      box(g, 24.1, 0.35, 22.6, 0, 14.7, 1.9, piping, 0.15);
    });
  },
};
