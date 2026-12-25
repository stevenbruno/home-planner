# The files of a home

## Directions and units

Everything is in inches. Seen from above, x runs right and y runs **down**. North is up the page, at small y. The rooms start at x = 0, y = 0. "North" is only a direction on the drawing: turn the home so that its long side runs along x.

A rectangle is `[x0, y0, x1, y1]`: left, top, right, bottom. Rooms are measured between the faces of their walls, and the walls stand outside them. So with a 5-inch wall between them, one room ends at x = 120 and the next starts at x = 125. Outer walls have negative coordinates on the north and west.

## space.json

A studio with a bathroom:

```json
{
  "format": 1,
  "units": "inches",
  "name": "Studio",
  "ceiling": 96,
  "rooms": [
    {"id": "main", "name": "Main room", "areas": [[0, 0, 240, 144]], "main": true},
    {"id": "bath", "name": "Bathroom", "areas": [[245, 0, 311, 96]], "floor": "tile"}
  ],
  "walls": [
    {"id": "north", "rect": [-5, -5, 316, 0]},
    {"id": "west", "rect": [-5, 0, 0, 144], "openings": [{"kind": "window", "from": 40, "to": 100, "sill": 30, "top": 84}]},
    {"id": "south", "rect": [-5, 144, 245, 149], "openings": [{"kind": "door", "id": "front", "name": "front door", "from": 196, "to": 232, "hinge": "to", "swings": "north", "entrance": true}]},
    {"id": "divider", "rect": [240, 0, 245, 144], "openings": [{"kind": "door", "id": "bath-door", "name": "bathroom door", "from": 60, "to": 90, "swings": "east"}]},
    {"id": "bath-south", "rect": [245, 96, 316, 101]},
    {"id": "bath-east", "rect": [311, 0, 316, 96]}
  ],
  "fixtures": [
    {"id": "counter", "kind": "counter", "rect": [100, 0, 172, 25], "sink": 0.3},
    {"id": "stove", "kind": "stove", "rect": [172, 0, 202, 27]},
    {"id": "fridge", "kind": "fridge", "rect": [204, 0, 234, 30]},
    {"id": "tub", "kind": "tub", "rect": [281, 0, 311, 60], "facing": "west"},
    {"id": "toilet", "kind": "toilet", "rect": [246, 5, 272, 23], "facing": "east"},
    {"id": "basin", "kind": "basin", "rect": [278, 78, 300, 96], "facing": "north"}
  ]
}
```

Every `id` starts with a letter and holds letters, digits and dashes. Colors look like `#8b8f93`.

### The home

| Field | |
|---|---|
| `format`, `units` | Always `1` and `"inches"` |
| `name` | Shown in the planner |
| `ceiling` | Height over the main floor, 60 to 240 |
| `sun` | Optional `[x, y]`, the way toward the sun. Left out, it shines in on the side with the most glass |

### Rooms

| Field | |
|---|---|
| `id`, `name` | Never change an `id` later |
| `areas` | One rectangle, or several that touch for an L-shaped room |
| `main` | `true` for the living room. New furniture goes there |
| `floor` | `planks` (usual), `tile`, `carpet` or `concrete` |
| `floorColor`, `wallColor` | Optional |
| `level` | Floor height against the main floor, such as `-6` for a sunken room |
| `baseboard` | `false` for none |
| `light` | Rooms open to each other can share a word here, such as `"front"`, so light flows between them |
| `downlights` | Ceiling lights as `[[x, y], …]`. Left out, they are spread evenly. `[]` for none |
| `exposure` | Optional `[day, night]` brightness at eye level. Usual is `[1.25, 1.5]`; raise it for a room without windows |

Rooms open to each other with no wall between simply share an edge. Closets you can see into are small rooms; ones that stay shut can be a `blocked` fixture.

### Walls

| Field | |
|---|---|
| `id` | |
| `rect` | The wall seen from above. The long way decides which way it runs. 4 to 6 inches thick inside, 5 to 12 outside |
| `openings` | See below |
| `whole` | `true` to keep it at full height in the view from above, where walls in the way are cut low |
| `shelving` | `true` draws open floor-to-ceiling shelves instead of a wall. It needs one `open` opening, 3 inches from its high end |

Let walls meet or overlap a little at the corners. One long wall can serve several rooms.

### Openings

`from` and `to` are x for a wall that runs across and y for one that runs down, in the same coordinates as everything else, not from the end of the wall. Heights are over the floor.

| Kind | Fields |
|---|---|
| `window` | `sill` (30), `top` (84). `rail` is the height of a bar across the middle, for sash windows. `light` makes it brighter (`1.3`) or dimmer (`0.5`) |
| `door` | `id`, `name`, `swings`, `hinge`, `top` (80). `double` for two leaves, `entrance` for the front door, `style`: `flat` or `panel` |
| `open` | A passage without a door. `top` (80) |

`swings` is the side of the wall that the door opens to: `north` or `south` for a wall that runs across, `east` or `west` for one that runs down. `hinge` is the end with the hinges: `from`, the end with the smaller coordinate, or `to`. For a sliding or pocket door, use `open`.

### Fixtures

Built-in things that furniture has to go around. `rect` is the space it takes and `facing` the way its front points, `south` unless given. `height` and `color` are optional.

| Kind | |
|---|---|
| `counter` | Base cabinets with a top. `sink` puts a sink at that share of its length, 0 to 1. `drawers: true` for a stack of drawers |
| `uppers` | Wall cabinets, about 12 deep. `bottom` is their underside, usually 54 |
| `bar` | An island or breakfast bar. `overhang` as `{"front": 10, "back": 1, "start": 1, "end": 1}` |
| `stove`, `microwave`, `fridge` | A microwave hangs, with `bottom` as its underside |
| `radiator`, `pipe` | |
| `column` | A pillar, chimney breast or bump in a wall, up to the ceiling. Never change its `id` later |
| `barn-door` | A sliding door parked against a wall |
| `shower`, `tub`, `toilet`, `basin` | `facing` is away from the wall behind it. For a tub or shower, it is the open long side |
| `stairs` | `facing` is the side you step on from |
| `block` | Any other solid box, such as a washing machine, with `height` |
| `blocked` | Not drawn. Keeps furniture out, for a shut closet |

## Layouts

`layouts/original.json` is the first layout. It cannot be deleted in the planner. Without it, the home starts empty. Others get a short id as file name.

```json
{
  "name": "Current",
  "format": 1,
  "units": "inches",
  "drawnIn": {"rooms": {"main": [[0, 0, 240, 144]], "bath": [[245, 0, 311, 96]]}, "columns": {}},
  "items": [
    {"type":"sofa","x":120,"y":126,"rot":180,"w":80,"d":35,"h":31,"color":"#8b8f93"},
    {"type":"side","x":74,"y":125,"rot":0,"w":8,"d":38,"h":24,"color":"#a9774a"},
    {"type":"tablelamp","x":74,"y":125,"rot":0,"w":10,"d":10,"h":18,"z":24,"color":"#4f6b73"}
  ]
}
```

- **`drawnIn`** holds every room's `areas` by id, and every `column` as `{"rect": […], "facing": "…"}`, copied from `space.json` as it is now. It is how furniture finds its place after a wall moves, so it has to match the space the positions were worked out in.
- **`x`, `y`** are the middle of the piece. **`w`, `d`, `h`** are its width, depth and height before turning.
- **`rot`** turns it clockwise seen from above. At 0 its back is to the north and it faces south, 90 faces west, 180 north and 270 east. A sofa against the north wall has `rot` 0 and `y` = half its depth.
- **`z`** is the height of the underside, for things on furniture or on walls. Leave it out on the floor.
- Pictures, mirrors and shelves on a wall need the back flat against it: `y` = half the depth on a north wall.
- Leave `name` out, unless this piece has a name of its own.
- Optional, after the name: `"walls": {"main": "#e3cdb4"}` paints rooms by id, and `"unusedDoors": ["bath-door"]` lets furniture stand in front of a door that is kept shut.

## Other versions of the building

`space.<name>.json` beside `space.json` is another version of the building, such as one with a wall taken out. Keep the same room ids. A layout with `"space": "<name>"` after its name uses it.
