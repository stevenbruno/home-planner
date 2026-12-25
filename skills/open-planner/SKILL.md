---
name: open-planner
description: Open the home planner so the person can see their home in 3D and move furniture. Use when someone asks to open, start, show, stop or troubleshoot the planner, or asks where their homes are kept.
---

# Open the planner

The planner is one program, `planner.mjs`. It sits two folders above this file, which is `${CLAUDE_PLUGIN_ROOT}/planner.mjs` in Claude. It needs Node 18 or later and nothing else.

If your commands run in a sandbox, as in Codex, ask for permission to run `planner.mjs` outside it, every command included. Inside, `setup` and `start` fail with EPERM, and `status` says the planner is not running when it is. Writing in the person's folder may need permission too.

1. Run `node <path>/planner.mjs status`.
2. If it says no folder has been chosen, there is no home yet: use the `create-home` skill.
3. Run `node <path>/planner.mjs start`. It prints the address, such as `http://localhost:4747`. It keeps running after this command ends, so do not run it in the background yourself. If it is already running, it only prints the address.
4. Open that address in a browser tool if there is one, and give the person the link.

`stop` stops it. `check` looks for mistakes in the homes, layouts and objects.

The planner only answers on this computer. Agents that run somewhere else, in the cloud for example, cannot show it: say so and suggest running this in Claude Code or Codex on the person's own computer.

## What people can do in it

Answer from this list. **?** in the planner shows the mouse and keyboard controls.

- Cmd-click (Ctrl-click on Windows and Linux) a piece to select it. Then drag it, turn it with R, or change its size and color in the panel. A plain drag moves the camera.
- Double-click the floor to stand there. Drag to look, W A S D to walk, Esc to go back.
- **O** opens the Objects panel to add things. New objects come from the `create-object` skill.
- N switches between day and night.
- The menu at the bottom left of the toolbar holds the layouts: copy, rename, delete. With more than one home, it also switches homes.

## Changing files for someone

Everything is in the person's own folder, which `status` prints.

```
homes/<home>/space.json             the building
homes/<home>/layouts/<id>.json      one file per layout, one line per piece
homes/<home>/layouts/deleted/       layouts deleted in the planner
homes/<home>/backups/               each layout as it was before the first change of a day
objects/                            objects made for this person
```

- The open planner saves every change at once, and picks up changes made to the files within a second or two. Read a layout again right before editing it.
- To put a deleted layout back, move its file up out of `deleted/`.
- Never delete someone's homes, layouts or objects without asking.
