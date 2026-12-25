// Builds the plugin into plugins/home-planner: the app, the planner program and the skills. Holds nobody's homes.
// The result is committed, because people install the plugin straight from this repository.
//   npm run build
import { build as bundle } from 'esbuild';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { build } from 'vite';

const root = path.resolve(import.meta.dirname ?? path.dirname(new URL(import.meta.url).pathname), '..');
const { version, license } = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8')) as { version: string; license: string };
const plugin = path.join(root, 'plugins', 'home-planner');
await rm(plugin, { recursive: true, force: true });
await mkdir(plugin, { recursive: true });

await build({ root, logLevel: 'warn', build: { outDir: path.join(plugin, 'app'), emptyOutDir: true } });
await bundle({
  entryPoints: [path.join(root, 'server/cli.ts')], outfile: path.join(plugin, 'planner.mjs'), bundle: true, platform: 'node', format: 'esm', target: 'node18',
  define: { PLANNER_VERSION: JSON.stringify(version) }, minifySyntax: true, legalComments: 'none', logLevel: 'warning',
});
await cp(path.join(root, 'skills'), path.join(plugin, 'skills'), { recursive: true, filter: (f) => !path.basename(f).startsWith('.') });
for (const file of ['README.md', 'LICENSE']) await cp(path.join(root, file), path.join(plugin, file));
const licenses = await Promise.all(['three', '@fontsource-variable/instrument-sans'].map(async (name) =>
  `${name}\n\n${await readFile(path.join(root, 'node_modules', name, 'LICENSE'), 'utf8')}`));
await writeFile(path.join(plugin, 'THIRD_PARTY.txt'), licenses.join(`\n${'-'.repeat(80)}\n\n`));

const json = async (file: string, value: unknown) => {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(value, null, 2) + '\n');
};
const about = {
  name: 'home-planner', version, license,
  description: 'Turn photos, floor plans and measurements of a home into a 3D model on your own computer, and try furniture layouts in it.',
};
await json(path.join(plugin, '.claude-plugin', 'plugin.json'), { ...about, author: { name: 'Home Planner' }, keywords: ['home', 'floor plan', 'furniture', '3d'] });
await json(path.join(plugin, '.codex-plugin', 'plugin.json'), {
  ...about, author: { name: 'Home Planner' }, keywords: ['home', 'floor plan', 'furniture', '3d'], skills: './skills/',
  interface: {
    displayName: 'Home Planner', shortDescription: 'Your home in 3D, to try furniture layouts in', longDescription: about.description,
    developerName: 'Home Planner', category: 'Productivity', capabilities: ['Interactive', 'Write'],
    defaultPrompt: ['Set up my home in the planner', 'Add this piece of furniture from a photo', 'Open my home planner'],
  },
});
await json(path.join(root, '.claude-plugin', 'marketplace.json'), {
  name: 'home-planner', owner: { name: 'Home Planner' }, metadata: { description: about.description },
  plugins: [{ name: about.name, source: './plugins/home-planner', description: about.description, version }],
});
// Codex reads its own list. The skills beside it in .agents are links for working in this repository.
await json(path.join(root, '.agents', 'plugins', 'marketplace.json'), {
  name: 'home-planner', interface: { displayName: 'Home Planner' },
  plugins: [{
    name: about.name, source: { source: 'local', path: './plugins/home-planner' },
    policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' }, category: 'Productivity',
  }],
});

// This repository goes to other people, so nothing from anyone's own home may slip in. private-words.txt is not in git. It lists
// what to look for, one per line: your name, your address.
const own = await readFile(path.join(root, 'private-words.txt'), 'utf8').catch(() => '');
const words = [...own.split('\n').map((w) => w.trim().toLowerCase()).filter(Boolean), '/' + 'users/', '@' + 'gmail.com'];
const SKIP = new Set(['node_modules', '.git', 'dist', 'private-words.txt', 'CLAUDE.local.md']);
const walk = async (folder: string): Promise<string[]> => (await Promise.all((await readdir(folder, { withFileTypes: true }))
  .filter((f) => !SKIP.has(f.name) && !f.isSymbolicLink())
  .map((f) => (f.isDirectory() ? walk(path.join(folder, f.name)) : [path.join(folder, f.name)])))).flat();
for (const file of await walk(root)) {
  if (/\.(png|jpe?g|webp|heic|mov|mp4|zip)$/i.test(file)) throw new Error(`${file} is a picture, video or archive. Check whose it is before it goes public.`);
  const text = (await readFile(file, 'latin1')).toLowerCase();
  for (const word of words) if (text.includes(word)) throw new Error(`${file} contains "${word}". Personal details must stay out of this repository.`);
}
console.log(`Built version ${version}: ${(await walk(plugin)).length} files in ${path.relative(process.cwd(), plugin)}`);
