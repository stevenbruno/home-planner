# Home Planner

Turn photos, floor plans and measurements of a home into a 3D model, and try furniture layouts in it. Your agent does the setup. The planner runs on your own computer, and your homes stay in a folder you choose.

What you give your agent in the chat, photos included, goes to the company that runs it, like anything else you send it.

## Needs

- Claude Code or Codex on your own computer
- [Node](https://nodejs.org) 18 or later
- A browser with 3D graphics

## Install

In Claude Code:

```
/plugin marketplace add stevenbruno/home-planner
/plugin install home-planner@home-planner
```

In Codex, run these in a terminal, then start a new chat:

```
codex plugin marketplace add stevenbruno/home-planner
codex plugin add home-planner@home-planner
```

Codex asks before it runs the planner, because the planner works outside Codex's sandbox: it opens a page on your computer and saves to your folder.

## Use

| Skill | |
|---|---|
| `create-home` | Sets up your home from photos, a video, a floor plan or measurements, with your furniture if you like |
| `create-object` | Adds a piece of furniture or decor from a photo or a description |
| `open-planner` | Opens the planner another day |

Things to say:

- "Set up my home in the planner", with what you have. One real measurement in each room makes the sizes right.
- "Add this chair to my planner", with a photo of it.
- "Open my home planner."

Only right-angled rooms can be drawn for now.

## What it runs, saves and sends

- **Runs:** `planner.mjs`, a Node program. It starts a small web server that only your own computer can reach, at `localhost:4747` or the next free port. It keeps running until you say "Stop the planner" or restart the computer. It also runs the object files in your folder, which are JavaScript that your agent writes, to draw and check them. They can do anything a program on your computer can, so only add ones you trust.
- **Saves:** homes, layouts, objects and copies of the photos you give, in the folder you choose. Which folder that is, and a log, go in `.home-planner` in your home folder. The page remembers the last home and day or night in your browser.
- **Sends:** the planner itself sends nothing. It has no accounts, tracking or ads, and the makers never see your home. Your agent does see what you give it, as said above.
- **Keeps:** everything until you delete it. Removing the plugin leaves your folder and `.home-planner` in place.

## When something is wrong

- **The planner does not start:** run `node --version`. It has to be 18 or later. Then ask your agent to stop the planner and open it again.
- **The page is empty or has no 3D:** try another browser, or turn on hardware acceleration in its settings.
- **Something else:** [open an issue](https://github.com/stevenbruno/home-planner/issues). Issues are public, so leave out photos and your address.
- **A security problem:** [report it privately](https://github.com/stevenbruno/home-planner/security/advisories/new).

## The code

In the repository, `GUIDE.md` describes everything the planner can do and `DEVELOPING.md` how to work on the code.

## License

[PolyForm Noncommercial 1.0.0](LICENSE): free to use, change and share for any noncommercial purpose. The parts made by others keep their own licenses, listed in `THIRD_PARTY.txt` in the plugin.
