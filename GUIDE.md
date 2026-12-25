# Using the planner

In the 3D view, walls are drawn at full height and any wall between you and a room drops low as you orbit unless its file says it stays `whole`.

The planner opens in the 3D view. Double-click the floor to stand at that spot, and again to go somewhere else. Drag to look around. **Esc** goes back to the 3D view; if a piece is selected, the first press deselects it. On a touch screen, a button in the toolbar goes back.

The controls sit along the bottom. **?** lists the mouse and keyboard controls.

## Day and night

The sun and moon switch beside the version picker changes the time of day. Lamps are off by day and on at night. The browser remembers the choice; it is not part of the layout.

By day the sun comes in through the windows, from the side the home file says or the one with the most glass. After you move something, the light that bounces off walls and floors is measured again while the picture is still, so it settles over a few seconds. Day and night are both kept ready, so switching fades from one to the other at once. The picture is a little softer while the camera moves.

## Layout versions

Use the version picker in the toolbar to switch layouts. **Create new**, at the end of the menu, copies the current layout. The three dots beside a version rename or delete it. Press Enter to save a name, or Esc to cancel. The original layout cannot be deleted. Deleted versions move to `layouts/deleted/`; move a file back up to restore it. Switching keeps the camera in place and resets undo history. The URL remembers which version is open.

## Homes

With more than one home, the version menu starts with a picker for them. Each home is a `space.json` file, described in [skills/create-home/format.md](skills/create-home/format.md). A layout can use another version of the building (`"space"`), paint rooms (`"walls"`) and mark doors that are kept shut (`"unusedDoors"`), as described there. Copying a version keeps all three.

## Plants and cats

Hanging hoya, Boston fern, calathea, ripple peperomia, parlor palm and money tree are all on the ASPCA's list of plants that are [not toxic to cats](https://www.aspca.org/pet-care/animal-poison-control/cats-plant-list). The plants built into shelves and bookcases are hoya.

Pothos and the fiddle-leaf fig are toxic to cats, so they are not offered. Their models are kept only so that older layout files still open; the list is `TOXIC` in `src/furniture/catalog.ts`.

## Size

Selecting a piece opens a panel on the left. There you can set its **Width**, **Depth** and **Height** in inches. Drag a number left or right to change it, click it to type, use the arrows beside it, or press ↑/↓ in a field for one inch at a time (Shift for six, also while dragging). Esc gives up a drag. Depth grows out from the back, so a piece against a wall stays there. Width grows from the middle, or away from a wall or piece that one side is touching. Pieces standing on top move with the height. Each change can be undone.

## Colors

Some pieces have parts to choose a color for, under the sizes in the same panel. For now that is the cushion of the library bench, and the fabric of the teak-framed lounge chair and its footstool. Click a swatch, or the color wheel for any other color. To offer this for another piece, list its part and colors in `src/furniture/options.ts`.

## Paintings

Select a painting like any other piece. Drag it to slide it along the wall under the pointer, up, down or across to another wall. It turns to hang flat. The arrow keys move it one inch within its wall (Shift for six). Changing the width or height keeps its proportions. A painting disappears with its wall when that wall is cut low, unless it is selected.

Floating shelves hang and move the same way, but width, depth and height change separately. Things standing on a shelf do not move with it unless they are selected too.

Corner library shelves turn a corner: the short run follows the wall on the left as you face them. Their depth sets how far it reaches.

To add a picture, use the `create-object` skill, or write an object file with `picture` as in [skills/create-object/kit.md](skills/create-object/kit.md).

## Elevation

Book piles, table lamps, wine racks, plants, vases and record players go on top of furniture or a counter when you point at it, both when you add them and when you drag them. Point at the floor to put them down there. One that stands on a wall shelf, or that you raised to a height of your own, keeps its height when dragged.

Select a piece and choose **Place on…** to move it to a furniture top or the bar. **Floor** lowers it in place. **Elevation** sets the underside in inches above the floor. Use the minus and plus buttons or Option/Alt + ↑/↓ for one inch at a time. Hold Shift for six inches. A group moves by the same vertical distance, measured from the lowest base.

Throw pillows and the bed throw may lie on sofas, chairs, benches and beds without counting as an overlap. Set their elevation to rest them on the seat or mattress.

The queen bed in a curtained alcove is one piece: bed, screen, shelf, reading lights and curtains. Its color is the curtains. The open side is on the right as you face the head.

Placement is a one-time move. To move a plant with its stand, select both with Cmd/Ctrl-Shift-click.

## Walking

The front door stands open.

Drag to look around, with the mouse button down or with two fingers on a trackpad. Moving the mouse alone never moves the camera. Pinching or a mouse wheel walks forward and back.

Hold **W A S D** to walk. You pick up speed, coast to a stop, and can turn at the same time. The outer walls stop you; furniture and inner walls do not.

Hold **X** to rise and **Z** to sink, for a look from up near the ceiling or down by the floor. Double-clicking the floor brings back normal eye height.

## Turning the camera

Click and drag, or move two fingers on a trackpad. Both do the same: they look around at eye level and orbit in the 3D view. Pinch or use a mouse wheel to zoom, or to walk at eye level.

Holding **Q** or **E** turns left or right. It eases in, and glides to a stop on release.

## Day and night

Press **N**, or use the sun and moon switch, to change between day and night.

## Hiding the controls

Press Cmd/Ctrl + . to hide every button and label, along with the door swings and problem outlines, and again to bring them back. Reloading the page also brings them back. A problem reading or writing files still shows.

## Moving in a straight line

Hold Shift while dragging a piece to keep it on a straight line, along or across the home, whichever way it has mostly moved. Paintings and shelves on a wall slide level or straight up and down, and stay on their wall. Shift can be pressed or released during the drag.

## Cut and paste

Cmd/Ctrl + X cuts the selected piece. Cmd/Ctrl + V puts it on the cursor, and a click sets it down. This also works after switching to another version. Several cut pieces are placed one after another. Pasting again adds another copy. Until a cut piece is placed it is kept with the deleted pieces.

## Objects

Open the panel with the books button or **O**. It is one list of every object: the furniture catalog, everything in the layout and everything deleted from it (the last 300 per version). Pieces of the same model and color share a row when they have the same name or nearly the same size (within a quarter). Adding from it gives the size in the layout, or the usual one. Pieces go by their name in the catalog; a piece can also have a name of its own in the layout file, and it turns up when you search for it, also after it is deleted. Search looks through all of it and knows everyday words such as “couch”; the buttons under it narrow the list to one kind of object.

Click an object to add it. It does not land right away: it follows the cursor, highlighted, until you click where it should go. It turns red where it does not fit, though you can still put it there. **R** turns it 15 degrees (90 with Shift), **Esc** gives it up, and dragging, walking and turning the camera work as usual meanwhile. Things that hang follow the walls. The panel steps aside until the piece is down. With the keyboard, Enter adds the piece at a free spot. Undo puts back something just deleted where it was.

The “2 here” badge on a row says how many are in the layout. Click it to select one, and again for the next.

To add an object that is not in the list, ask a coding agent. **+** in the panel says how. It draws a new model from a photo or a description with the `create-object` skill, as one file in the `objects` folder. `/?object=<type>` shows one object from four sides.

Pieces added with the keyboard start in the room you are standing in, otherwise in the main room. If the planner cannot find a clear spot, it selects the new object near the center for manual placement.
