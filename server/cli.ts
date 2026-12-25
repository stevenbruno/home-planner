import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, open, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import http from 'node:http';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkFolder } from './check';
import { plannerFolder } from './files';
import { assertLocal, folderHandler } from './handler';
import { chooseFolder, chosenFolder, settingsDirectory } from './settings';

// The planner as one program, for the skills to run: node planner.mjs <command>.

const self = fileURLToPath(import.meta.url);
const app = path.join(path.dirname(self), 'app');
const running = path.join(settingsDirectory, 'running.json');
const FIRST_PORT = 4747;
declare const PLANNER_VERSION: string;
/** Filled in by scripts/build-plugin.ts. */
const version = typeof PLANNER_VERSION === 'string' ? PLANNER_VERSION : 'development';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
};

interface Health { app?: string; folder?: string; pid?: number; version?: string }

const HELP = `node planner.mjs <command>
  status            which folder is in use, its homes, and whether the planner is running
  setup <folder>    use this folder for homes and objects, making it if needed
  start             start the planner and print its address
  stop              stop it
  check [home]      look for mistakes in the homes, layouts and objects`;

/** Answers for the planner on a port, or null when something else or nothing is there. */
const askHealth = (port: number) => new Promise<Health | null>((resolve) => {
  const req = http.get({ host: '127.0.0.1', port, path: '/api/health', timeout: 1500 }, (res) => {
    let body = '';
    res.on('data', (c) => { body += c; }).on('end', () => {
      try {
        const health = JSON.parse(body) as Health;
        resolve(health.app === 'home-planner' ? health : null);
      } catch {
        resolve(null);
      }
    });
  });
  req.on('error', () => resolve(null)).on('timeout', () => { req.destroy(); resolve(null); });
});

/** The planner that this program started, if it still runs. */
async function findRunning(): Promise<{ port: number; health: Health } | null> {
  try {
    const { port, pid } = JSON.parse(await readFile(running, 'utf8')) as { port: number; pid: number };
    const health = await askHealth(port);
    return health && health.pid === pid ? { port, health } : null;
  } catch {
    return null;
  }
}

async function needFolder(): Promise<string> {
  const folder = await chosenFolder();
  if (!folder) throw new Error('No folder has been chosen yet. Ask the person where to keep their homes, then run: setup <folder>');
  if (!existsSync(folder)) throw new Error(`The folder ${folder} is not there any more. Ask the person where it went, then run: setup <folder>`);
  return folder;
}

const address = (port: number) => `http://localhost:${port}`;
const syncedBy = (folder: string) => (/Mobile Documents|CloudStorage|OneDrive|Dropbox|Google Drive/i.test(folder) ? folder : null);

async function setup(given: string | undefined) {
  if (!given) throw new Error('Say which folder: setup <folder>');
  const folder = path.resolve(given.replace(/^~(?=$|[\\/])/, homedir()));
  if ([homedir(), path.parse(folder).root].includes(folder)) throw new Error('Choose a folder inside this one, such as "Home Planner".');
  const there = await stat(folder).catch(() => null);
  if (there && !there.isDirectory()) throw new Error(`${folder} is a file, not a folder.`);
  const inside = there ? (await readdir(folder)).filter((n) => !n.startsWith('.')) : [];
  const ours = inside.includes('homes');
  if (inside.length && !ours) throw new Error(`${folder} already holds other things. Choose an empty or new folder, such as "${path.join(folder, 'Home Planner')}".`);
  await mkdir(path.join(folder, 'homes'), { recursive: true });
  await mkdir(path.join(folder, 'objects'), { recursive: true });
  await chooseFolder(folder);
  console.log(`${ours ? 'Opened the existing folder' : 'Made the folder'} ${folder}`);
  if (syncedBy(folder)) console.log('This folder is synced online, so photos and layouts in it leave this computer. Tell the person.');
  const now = await findRunning();
  if (now && now.health.folder !== folder) {
    await stop();
    console.log('The planner was showing another folder, so it was stopped. Run start again.');
  }
}

async function status() {
  const folder = await chosenFolder();
  if (!folder) return console.log('folder: not chosen yet');
  console.log(`folder: ${folder}${existsSync(folder) ? '' : ' (missing)'}`);
  for (const { id, name } of existsSync(folder) ? await plannerFolder(folder).homes() : []) console.log(`home: ${id} (${name})`);
  const now = await findRunning();
  console.log(now ? `running: ${address(now.port)}` : 'running: no');
}

async function start() {
  const folder = await needFolder();
  const now = await findRunning();
  if (now && now.health.folder === folder && now.health.version === version) return console.log(address(now.port));
  if (now) await stop();
  await mkdir(settingsDirectory, { recursive: true });
  await rm(running, { force: true });
  const log = path.join(settingsDirectory, 'planner.log');
  const out = await open(log, 'w');
  const child = spawn(process.execPath, [self, 'serve'], { detached: true, stdio: ['ignore', out.fd, out.fd], windowsHide: true });
  child.unref();
  await out.close();
  for (let tries = 0; tries < 60; tries++) {
    await new Promise((r) => setTimeout(r, 150));
    const started = await findRunning();
    if (started) return console.log(address(started.port));
    if (child.exitCode !== null) break;
  }
  throw new Error(`The planner did not start. ${(await readFile(log, 'utf8')).trim()}`);
}

async function stop() {
  const now = await findRunning();
  if (!now) return console.log('It was not running.');
  process.kill(now.health.pid!);
  await rm(running, { force: true });
  console.log('Stopped.');
}

async function sendApp(req: http.IncomingMessage, res: http.ServerResponse) {
  const answer = (code: number, type: string, body: string | Buffer, keep = false) => {
    res.writeHead(code, { 'Content-Type': type, 'Cache-Control': keep ? 'max-age=31536000, immutable' : 'no-store', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin' });
    res.end(req.method === 'HEAD' ? undefined : body);
  };
  try {
    assertLocal(req);
    if (req.method !== 'GET' && req.method !== 'HEAD') return answer(405, 'text/plain', 'Not allowed.');
    const name = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
    const file = path.join(app, name === '/' ? 'index.html' : name);
    if (!file.startsWith(app + path.sep) || !TYPES[path.extname(file)]) return answer(404, 'text/plain', 'Not found.');
    answer(200, TYPES[path.extname(file)], await readFile(file), name.startsWith('/assets/'));
  } catch (e) {
    const code = (e as { status?: number }).status ?? 404;
    answer(code, 'text/plain', code === 403 ? 'Only the planner may use this.' : 'Not found.');
  }
}

async function serve() {
  const folder = await needFolder();
  const handle = folderHandler(plannerFolder(folder), { version });
  const server = http.createServer((req, res) => { if (!handle(req, res)) void sendApp(req, res); });
  let port = Number(process.env.HOME_PLANNER_PORT ?? FIRST_PORT);
  const last = port + 20;
  server.on('error', (e: NodeJS.ErrnoException) => {
    if (e.code !== 'EADDRINUSE' || port >= last) throw e;
    server.listen(++port, '127.0.0.1');
  });
  server.on('listening', () => {
    void writeFile(running, JSON.stringify({ port, pid: process.pid }));
    console.log(`Listening on ${address(port)}`);
  });
  server.listen(port, '127.0.0.1');
}

const [command = 'help', ...rest] = process.argv.slice(2);
try {
  if (command === 'setup') await setup(rest.join(' '));
  else if (command === 'status') await status();
  else if (command === 'start') await start();
  else if (command === 'stop') await stop();
  else if (command === 'serve') await serve();
  else if (command === 'check') {
    const { text, bad } = await checkFolder(plannerFolder(await needFolder()), rest[0]);
    console.log(`${text}\n\n${bad ? `${bad} problem${bad > 1 ? 's' : ''} to fix` : 'No problems'}`);
    process.exitCode = bad ? 1 : 0;
  } else console.log(HELP);
} catch (e) {
  console.error(e instanceof Error ? e.message : String(e));
  process.exitCode = 1;
}
