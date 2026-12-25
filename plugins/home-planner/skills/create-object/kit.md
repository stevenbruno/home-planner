# An object's file

A plain JavaScript module with a default export. It cannot import anything. All it needs comes in `kit`.

```js
export default {
  name: 'Slat armchair',
  category: 'Seating',
  size: [28, 31, 32],
  color: '#8d9a86',
  role: 'seat',
  words: ['armchair', 'easy chair'],
  build(g, { w, d, h, color }, kit) {
    kit.fitted(g, w, d, h, (g) => { /* draw */ });
  },
};
```

| Field | |
|---|---|
| `name` | Up to 60 characters. Two or three words is best |
| `category` | `Seating`, `Tables`, `Beds`, `Storage`, `Lighting`, `Textiles`, `Walls`, `Decor`, `Music & TV` or `Other` |
| `size` | `[width, depth, height]` in inches |
| `color` | The part that can be recolored, such as `#8d9a86` |
| `build(g, size, kit)` | Draws into the three.js group `g` |
| `like` | Instead of `build`: the type of a built-in object to draw it as, such as `'sofa'` |
| `picture`, `crop` | Instead of `build`: a png, jpg or webp beside the file, hung in a frame of the given color. `crop` is `[x, y, width, height]` in pixels. Make `size` the same shape as the image, 1.3 deep |
| `role` | `seat` tucks under tables. `top` lets seats tuck under it. `rug` never gets in the way. `mounted` hangs flat on a wall. `soft` may lie on sofas and beds |
| `hangsAt` | Height of the underside, for things on a wall |
| `flatTop` | `true` if things can stand on it |
| `small` | `true` if it goes on top of furniture |
| `soft` | `true` if pillows can lie on it |
| `bulb` | If it gives light: `{ height, strength }`, both 0 to 1. `height` is a share of the object's height |
| `words` | Other names people search for |

## The kit

Sizes in inches. `x` and `z` are the middle of a part and `y` its **underside**. A look is a color like `'#8b8f93'` or a material.

| | |
|---|---|
| `box(g, w, h, d, x, y, z, look, radius?)` | Width, **height**, depth. Edges are eased a little. Give a larger radius for cushions, 0 for none |
| `cylinder(g, top, bottom, h, x, y, z, look, sides?)` | Radius at the top and the bottom |
| `slab(g, [[x, y], …], z, thick, material, bevel?)` | A flat shape with a smooth outline, its back at `z` |
| `solid(g, geometry, look)` | Any three.js geometry as a mesh with shadows. Returns the mesh, to place and turn it |
| `fitted(g, w, d, h, draw)` | Draws at natural size, then stretches to `w`, `d`, `h`, standing on the floor and centered |
| `wood(color)`, `cloth(color)` | Materials with grain and weave, in real scale |
| `paint(color, { metalness, roughness, … })` | Plain material. Paint is about 0.8 rough, metal 0.35 with metalness 0.6 |
| `shade(color, factor)` | Darker below 1, lighter above |
| `dice(seed)` | Returns a function that gives repeatable numbers from 0 to 1 |
| `mergeGeometries([…])` | Joins geometries into one |
| `pottedPlant(g, x, y, seed, { pot, leaves, scale })` | A small plant in a pot |
| `new Books()` | `.fill(x0, x1, y, tall, front, depth, seed, stack)` fills a shelf from `x0` to `x1`, then `.addTo(g)` |
| `THREE` | All of three.js |

All of these except `fitted` and `solid` place parts for you. Boxes, cylinders and solids return their mesh, so `.rotation.x = -0.2` tilts one around its middle.

Useful in three.js: `LatheGeometry` for turned parts, `TubeGeometry` along a `CatmullRomCurve3` for bent rods and cords, `TorusGeometry` for rims. Use `side: kit.THREE.DoubleSide` for open or thin surfaces.
