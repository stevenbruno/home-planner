import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { formatLayout, parseItems, parseLayout } from '../src/data/format';
import { ORIGINAL, type Home, type Project, type Version } from '../src/data/protocol';
import { carry } from '../src/geometry/carry';
import { footprintOf, parseFootprint, parseSpace, type Space } from '../src/geometry/space';
import type { Layout } from '../src/types';

// People's own folder:
//   homes/<home>/space.json              the building
//   homes/<home>/space.<name>.json       other versions of the building that a layout can ask for
//   homes/<home>/layouts/original.json   the first layout, then one file for each other version
//   homes/<home>/layouts/deleted/        layouts that were deleted in the app
//   homes/<home>/backups/                layouts as they were at the start of each day they changed
//   homes/<home>/reference/              photos and floor plans, which the app does not touch
//   objects/<type>.js                    objects they added, with any pictures beside them

export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));
const missing = (e: unknown) => (e as NodeJS.ErrnoException)?.code === 'ENOENT';

const fileId = /^[a-z0-9][a-z0-9-]{0,59}$/i;
const objectFile = /^[a-z][a-z0-9-]{0,59}\.js$/i;
/** Days of backups to keep for each layout. */
const BACKUPS = 10;
/** The name of a home's first layout until it has a file. */
const FIRST = 'Current';

const list = (directory: string) => readdir(directory).catch((e) => {
  if (missing(e)) return [] as string[];
  throw e;
});

async function read<T>(file: string, parse: (value: unknown) => T): Promise<T> {
  try {
    return parse(JSON.parse(await readFile(file, 'utf8')));
  } catch (e) {
    if (missing(e)) throw new HttpError(404, `${path.basename(file)} does not exist.`);
    throw new HttpError(500, `${path.basename(file)} could not be read. ${messageOf(e)}`);
  }
}

/** Writes beside the target and renames, so a crash never leaves half a file. Returns whether anything changed. */
async function write(file: string, text: string) {
  if ((await readFile(file, 'utf8').catch(() => null)) === text) return false;
  await writeFile(`${file}.tmp`, text);
  await rename(`${file}.tmp`, file);
  return true;
}

/** One home. Layout names are display text; only ids become file names. */
export function homeFiles(root: string) {
  const directory = path.join(root, 'layouts');
  const backups = path.join(root, 'backups');
  const fileFor = (id: unknown = ORIGINAL) => {
    if (typeof id !== 'string' || !fileId.test(id)) throw new HttpError(400, 'Invalid version.');
    return path.join(directory, id + '.json');
  };
  const spaceFor = (name?: string): Promise<Space> => read(path.join(root, name ? `space.${name}.json` : 'space.json'), parseSpace);

  /** A home that was just made has no layout yet, which is the same as an empty one. */
  const layoutFor = async (id: unknown): Promise<Layout> => {
    const file = fileFor(id);
    if (id !== undefined && id !== ORIGINAL) return read(file, parseLayout);
    return stat(file).then(() => read(file, parseLayout), async (e) => {
      if (!missing(e)) throw e;
      return { name: FIRST, drawnIn: footprintOf(await spaceFor()), items: [] };
    });
  };

  /** Keeps a layout as it was before the first change of the day. */
  const backUp = async (id: string) => {
    const day = new Date().toISOString().slice(0, 10);
    const kept = path.join(backups, `${id}.${day}.json`);
    if (await stat(kept).catch(() => null)) return;
    await mkdir(backups, { recursive: true });
    await copyFile(fileFor(id), kept).catch((e) => { if (!missing(e)) throw e; });
    const old = (await list(backups)).filter((f) => f.startsWith(`${id}.`)).sort().slice(0, -BACKUPS);
    await Promise.all(old.map((f) => rm(path.join(backups, f))));
  };

  const versions = async (): Promise<Version[]> => {
    const ids = (await list(directory)).filter((n) => n.endsWith('.json')).map((n) => n.slice(0, -5))
      .filter((id) => fileId.test(id) && id !== ORIGINAL);
    // A damaged copy must not prevent opening other layouts. Loading it still
    // reports the actual parse error, and save refuses to overwrite it.
    const [original, ...copies] = await Promise.all([ORIGINAL, ...ids].map(async (id) => {
      try {
        const { name } = await layoutFor(id);
        return { id, name };
      } catch {
        return { id, name: 'Unreadable · ' + id.slice(0, 8) };
      }
    }));
    return [original, ...copies.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))];
  };

  return {
    space: spaceFor,
    layout: layoutFor,
    versions,

    async changeVersion(body: unknown): Promise<Version> {
      const { action, id, name } = (body ?? {}) as Record<string, unknown>;
      if ((action !== 'copy' && action !== 'rename') || typeof id !== 'string' ||
          typeof name !== 'string' || !name.trim() || name.trim().length > 60) {
        throw new HttpError(400, 'Enter a version name of 1–60 characters.');
      }
      const layout = await layoutFor(id);
      const target = action === 'copy' ? randomUUID() : id;
      const label = name.trim();
      if ((await versions()).some((v) => v.id !== target && v.name.toLowerCase() === label.toLowerCase())) {
        throw new HttpError(409, 'That version name is already in use.');
      }
      await mkdir(directory, { recursive: true });
      await write(fileFor(target), formatLayout({ ...layout, name: label }));
      return { id: target, name: label };
    },

    /** Moves a version into layouts/deleted, so that it can still be put back by hand. */
    async deleteVersion(body: unknown): Promise<{ ok: true }> {
      const { id } = (body ?? {}) as Record<string, unknown>;
      if (typeof id !== 'string') throw new HttpError(400, 'Invalid version.');
      if (id === ORIGINAL) throw new HttpError(400, 'The original layout cannot be deleted.');
      const file = fileFor(id);
      const kept = path.join(directory, 'deleted');
      await mkdir(kept, { recursive: true });
      await rename(file, path.join(kept, path.basename(file))).catch((e) => {
        throw missing(e) ? new HttpError(404, 'That version no longer exists.') : e;
      });
      return { ok: true };
    },

    async load(version = ORIGINAL): Promise<Project> {
      const layout = await layoutFor(version);
      const space = await spaceFor(layout.space);
      const now = footprintOf(space);
      return {
        version, space, walls: layout.walls, unusedDoors: layout.unusedDoors,
        items: carry(layout.items, layout.drawnIn, now),
        deleted: carry(layout.deleted ?? [], layout.drawnIn, now),
      };
    },

    async save(body: unknown): Promise<{ ok: true }> {
      const v = (body ?? {}) as Record<string, unknown>;
      let changed: Pick<Layout, 'drawnIn' | 'items' | 'deleted'>;
      try {
        changed = { drawnIn: parseFootprint(v.drawnIn), items: parseItems(v.items), deleted: parseItems(v.deleted ?? []) };
      } catch (e) {
        throw new HttpError(400, messageOf(e));
      }
      const id = v.version ?? ORIGINAL;
      const file = fileFor(id);
      // A file that cannot be read is left for a person to fix, not replaced.
      const layout = await layoutFor(id);
      await mkdir(directory, { recursive: true });
      await backUp(id as string);
      await write(file, formatLayout({ ...layout, ...changed }));
      return { ok: true };
    },
  };
}

export type HomeFiles = ReturnType<typeof homeFiles>;

/** The folder that people keep their homes and objects in. */
export function plannerFolder(root: string) {
  const homes = path.join(root, 'homes');
  const objects = path.join(root, 'objects');

  const homeIds = async () => {
    const found = await Promise.all((await list(homes)).filter((id) => fileId.test(id)).sort().map(async (id) =>
      (await stat(path.join(homes, id, 'space.json')).catch(() => null) ? id : '')));
    return found.filter(Boolean);
  };
  const marked = async (directory: string, names: string[]) => Promise.all(names.map(async (name) => {
    const s = await stat(path.join(directory, name)).catch(() => null);
    return { name, mark: s ? `${Math.round(s.mtimeMs)}-${s.size}` : '' };
  }));

  return {
    root,

    home(id: unknown): HomeFiles {
      if (typeof id !== 'string' || !fileId.test(id)) throw new HttpError(400, 'Invalid home.');
      return homeFiles(path.join(homes, id));
    },

    async homes(): Promise<Home[]> {
      return Promise.all((await homeIds()).map(async (id) => {
        const name = await homeFiles(path.join(homes, id)).space().then((s) => s.name, () => id);
        return { id, name };
      }));
    },

    /** The files of added objects. The mark after each changes with the file, so that browsers load it again. */
    async objects(): Promise<string[]> {
      const files = (await list(objects)).filter((f) => objectFile.test(f)).sort();
      return (await marked(objects, files)).map(({ name, mark }) => `${name}?v=${mark}`);
    },

    /** An object's file or picture. */
    async objectFile(name: string): Promise<{ name: string; data: Buffer }> {
      if (!/^[\w-]+\.(js|png|jpe?g|webp)$/i.test(name)) throw new HttpError(404, 'Not found.');
      const data = await readFile(path.join(objects, name)).catch((e) => {
        throw missing(e) ? new HttpError(404, 'Not found.') : e;
      });
      return { name, data };
    },

    /** Changes whenever a file that the app shows does. */
    async signature(): Promise<string> {
      const all = await Promise.all((await list(homes)).filter((id) => fileId.test(id)).map(async (id) => {
        const home = path.join(homes, id);
        const spaces = (await list(home).catch(() => [])).filter((f) => /^space(\.[\w-]+)?\.json$/.test(f));
        const layouts = (await list(path.join(home, 'layouts')).catch(() => [])).filter((f) => f.endsWith('.json'));
        return [id, await marked(home, spaces), await marked(path.join(home, 'layouts'), layouts)];
      }));
      return JSON.stringify([all, await marked(objects, (await list(objects)).filter((f) => !f.startsWith('.')))]);
    },
  };
}

export type PlannerFolder = ReturnType<typeof plannerFolder>;
