# Working on Home Planner

```bash
npm install
npm run dev
```

Then open <http://localhost:5181>. Node 18 or later. It opens the folder chosen with `npm run planner -- setup <folder>`, which is remembered in `~/.home-planner/`. Set `HOME_PLANNER_FOLDER` to use another one.

## Releasing

1. Raise `version` in `package.json`. People who have the plugin only get an update when it changes.
2. Run `npm run build`, then `claude plugin validate ./plugins/home-planner --profile directory --strict`, which checks it against the rules of Anthropic's plugin directory. The build writes `plugins/home-planner/`, `.claude-plugin/marketplace.json` for Claude Code and `.agents/plugins/marketplace.json` for Codex, which are committed. Never edit those by hand.
3. Commit and push.

To try the plugin before that, run `/plugin marketplace add <path to this folder>` in Claude Code, then `/plugin install home-planner@home-planner`. For Codex, run `codex plugin marketplace add <path to this folder>` and `codex plugin add home-planner@home-planner` in a terminal. The ChatGPT app for Mac has the `codex` program inside it, in `Contents/Resources/codex-cli/bin/`.

This repository is meant to be public. Homes, photos and layouts belong in the folder with your homes, never here. List your name and address in `private-words.txt`, which git ignores, and the build stops when one of them, or any picture other than the icon, turns up. The icon is `assets/icon.png`.

## Where things are kept

In the person's own folder, outside this repository and the plugin, so that updates never touch it:

- `homes/<home>/space.json` holds the building. `space.<name>.json` beside it is another version of it.
- `homes/<home>/layouts/original.json` holds the first layout and `layouts/<id>.json` each other one, with one line per piece. Pieces have no `name` unless they have one of their own.
- `homes/<home>/backups/` holds each layout as it was before the first change of a day, for ten days of changes.
- `objects/` holds objects people added, shared by all homes.

Every change in the page saves to the active layout file right away. If files change on disk, open pages pick that up within a second or two.

Each layout also records the rooms it was last saved in (`drawnIn`). When a room in `space.json` changes, each piece moves to keep its distance to its nearest wall.

## Code

| Path | What it does |
|---|---|
| `src/geometry/` | The home file and what is worked out from it; snapping; refitting furniture to changed rooms |
| `src/fit/` | Overlaps, door swings and clearances |
| `src/furniture/` | Catalog of pieces and their 3D models |
| `src/scene/` | Rendering, cameras, mouse and keyboard |
| `src/ui/` | Toolbar, help, selection and objects panels, and styles |
| `src/data/` | File format, and the layout with its undo history and saving |
| `server/` | The local program: homes folder, web server and checks. Vite uses the same code while developing |
| `skills/` | What agents read. Run `npm run catalog` after adding a built-in object |
| `scripts/` | The plugin build |

`npm test` runs the tests and `npm run typecheck` checks types. The tests use the home in `tests/apartment.ts` and the layouts in `data/`, so leave those as they are.
