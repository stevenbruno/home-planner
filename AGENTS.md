# Home Planner source

- [DEVELOPING.md](DEVELOPING.md) says how to run, test and release this. `GUIDE.md` describes what the planner does; keep it current.
- The skills in `skills/` call `planner.mjs`, which exists only in the built plugin. In this repository run `npm run planner -- <command>` instead, as in `npm run planner -- check`.
- Homes and people's own objects live in their folder, which `npm run planner -- status` prints. Never copy anything from it into this repository, which is public.
- `plugins/home-planner/`, `.claude-plugin/` and `.agents/plugins/` are built. Change the source and run `npm run build`.
