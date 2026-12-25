import { defineConfig, type Plugin } from 'vite';
import { plannerFolder } from './server/files';
import { folderHandler } from './server/handler';
import { chosenFolder } from './server/settings';

/** Lets the page use the person's folder while developing. The plugin ships server/cli.ts for this instead. */
const folderPlugin: Plugin = {
  name: 'planner-folder',
  apply: 'serve',
  async configureServer(server) {
    const folder = await chosenFolder();
    if (!folder) throw new Error('No folder chosen. Set HOME_PLANNER_FOLDER, or run: npm run planner -- setup <folder>');
    const handle = folderHandler(plannerFolder(folder));
    server.middlewares.use((req, res, next) => { if (!handle(req, res)) next(); });
  },
};

export default defineConfig({
  plugins: [folderPlugin],
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
  server: { host: 'localhost', port: Number(process.env.PORT ?? 5181), strictPort: true },
});
