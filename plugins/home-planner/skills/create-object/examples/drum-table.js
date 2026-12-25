// A round side table: a turned top with a raised rim on a fluted drum. The color is the wood.
export default {
  name: 'Fluted drum table',
  category: 'Tables',
  size: [18, 18, 20],
  color: '#8a5a3a',
  flatTop: true,
  words: ['drum table', 'round side table'],
  build(g, { w, d, h, color }, kit) {
    const { solid, fitted, wood, shade, THREE } = kit;
    fitted(g, w, d, h, (g) => {
      const top = wood(color), base = wood(shade(color, 0.88));
      const turned = (profile) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 96);

      // The profile runs from the middle of the underside, around the edge, to the middle of the top.
      solid(g, turned([[0, 18.2], [8.3, 18.2], [8.9, 18.6], [9, 19.3], [8.8, 19.9], [8.5, 20], [8.3, 19.6], [0, 19.6]]), top);

      // One cylinder with its surface pushed in and out, instead of dozens of separate strips.
      const drum = new THREE.CylinderGeometry(7.4, 7.4, 17.4, 288, 1, true);
      const at = drum.attributes.position;
      for (let i = 0; i < at.count; i++) {
        const angle = Math.atan2(at.getZ(i), at.getX(i));
        const flute = 1 - 0.035 * Math.abs(Math.sin(angle * 18));
        at.setX(i, at.getX(i) * flute);
        at.setZ(i, at.getZ(i) * flute);
      }
      drum.computeVertexNormals();
      solid(g, drum, base).position.y = 9.6;
      solid(g, turned([[0, 0], [7.5, 0], [7.8, 0.3], [7.8, 0.9], [7.2, 1.1]]), base);
    });
  },
};
