# Home Planner

Turn photos, floor plans and measurements of a home into a 3D model, and try furniture layouts in it. Your agent does the setup. The planner runs on your own computer, and your homes stay in a folder you choose.

What you give your agent in the chat, photos included, goes to the company that runs it, like anything else you send it.

## Needs

- Claude Code or Codex on your own computer
- [Node](https://nodejs.org) 18 or later
- A browser with 3D graphics

## Install

`<source>` is the folder or GitHub repository that holds this plugin.

In Claude Code:

```
/plugin marketplace add <source>
/plugin install home-planner@home-planner
```

In Codex, run these in a terminal, then start a new chat:

```
codex plugin marketplace add <source>
codex plugin add home-planner@home-planner
```

Codex asks before it runs the planner, because the planner works outside Codex's sandbox: it opens a page on your computer and saves to your folder.

## Use

| Skill | |
|---|---|
| `create-home` | Sets up your home from photos, a video, a floor plan or measurements, with your furniture if you like |
| `create-object` | Adds a piece of furniture or decor from a photo or a description |
| `open-planner` | Opens the planner another day |

Start with "Set up my home in the planner" and add what you have. One real measurement in each room makes the sizes right.

Only right-angled rooms can be drawn for now.

In the repository, `GUIDE.md` describes everything the planner can do and `DEVELOPING.md` how to work on the code.

## License

[PolyForm Noncommercial 1.0.0](LICENSE): free to use, change and share for any noncommercial purpose. The parts made by others keep their own licenses, listed in `THIRD_PARTY.txt` in the plugin.
