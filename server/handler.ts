import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { HttpError, type PlannerFolder } from './files';

const MAX_BODY = 1_000_000;
const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);
/** How often to look for files that changed. Polling works the same on every system and in synced folders. */
const LOOK_MS = 1000;

const TYPES: Record<string, string> = { '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

/** Other websites open in the same browser must not be able to reach these files. */
export function assertLocal(req: IncomingMessage) {
  const { host = '', origin } = req.headers;
  let hostname = '';
  try {
    hostname = new URL(`http://${host}`).hostname;
  } catch {
    // Falls through to the refusal below.
  }
  if (!LOCAL.has(hostname) || (origin !== undefined && origin !== `http://${host}`) || req.headers['sec-fetch-site'] === 'cross-site') {
    throw new HttpError(403, 'Only the planner may use these files.');
  }
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  if (!req.headers['content-type']?.startsWith('application/json')) {
    throw new HttpError(415, 'Send JSON.');
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new HttpError(413, 'That is too large.');
    chunks.push(chunk);
  }
  try {
    return (JSON.parse(Buffer.concat(chunks).toString('utf8')) ?? {}) as Record<string, unknown>;
  } catch {
    throw new HttpError(400, 'That is not valid JSON.');
  }
}

/** Tells open pages when files change, whoever changed them: an agent, an editor, git or another tab. */
function watcher(folder: PlannerFolder) {
  const pages = new Set<ServerResponse>();
  let timer: NodeJS.Timeout | undefined;
  let last = '';
  const look = async () => {
    const now = await folder.signature().catch(() => last);
    if (last && now !== last) for (const page of pages) page.write('event: changed\ndata: 1\n\n');
    last = now;
    timer = pages.size ? setTimeout(look, LOOK_MS) : undefined;
  };
  return (req: IncomingMessage, res: ServerResponse) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write('retry: 2000\n\n');
    pages.add(res);
    req.on('close', () => pages.delete(res));
    if (!timer) {
      last = '';
      timer = setTimeout(look, 0);
    }
  };
}

/** Answers /api and /objects. Returns false for anything else. */
export function folderHandler(folder: PlannerFolder, about: Record<string, unknown> = {}) {
  const watch = watcher(folder);
  // One request at a time, so two quick writes land in the order they were made.
  let queue: Promise<unknown> = Promise.resolve();

  const route = async (req: IncomingMessage, url: URL): Promise<unknown> => {
    const at = `${req.method} ${url.pathname}`;
    const home = url.searchParams.get('home');
    if (at === 'GET /api/health') return { app: 'home-planner', folder: folder.root, pid: process.pid, ...about };
    if (at === 'GET /api/homes') return folder.homes();
    if (at === 'GET /api/objects') return folder.objects();
    if (at === 'GET /api/versions') return folder.home(home).versions();
    if (at === 'GET /api/project') return { home, ...await folder.home(home).load(url.searchParams.get('version') ?? undefined) };
    if (at === 'POST /api/versions' || at === 'DELETE /api/versions' || at === 'PUT /api/project') {
      const body = await readJson(req);
      const files = folder.home(body.home);
      return req.method === 'POST' ? files.changeVersion(body) : req.method === 'PUT' ? files.save(body) : files.deleteVersion(body);
    }
    throw new HttpError(404, 'Not found.');
  };

  return (req: IncomingMessage, res: ServerResponse): boolean => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const isObject = url.pathname.startsWith('/objects/');
    if (!isObject && !url.pathname.startsWith('/api/')) return false;
    const answer = (status: number, type: string, body: string | Buffer) => {
      res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Cross-Origin-Resource-Policy': 'same-origin', 'X-Content-Type-Options': 'nosniff' });
      res.end(body);
    };
    const refuse = (e: unknown) => {
      if (!(e instanceof HttpError)) console.error(e);
      answer(e instanceof HttpError ? e.status : 500, 'application/json', JSON.stringify({ error: e instanceof Error ? e.message : String(e) }));
    };
    try {
      assertLocal(req);
    } catch (e) {
      refuse(e);
      return true;
    }
    if (isObject) {
      folder.objectFile(url.pathname.slice('/objects/'.length))
        .then(({ name, data }) => answer(200, TYPES[path.extname(name).toLowerCase()], data)).catch(refuse);
    } else if (url.pathname === '/api/events') watch(req, res);
    else queue = queue.then(() => route(req, url).then((body) => answer(200, 'application/json', JSON.stringify(body)), refuse));
    return true;
  };
}
