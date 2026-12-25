import { withNames, withoutNames } from './format';
import { ORIGINAL, type Home, type Project, type Saved, type Version } from './protocol';

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  const payload = JSON.stringify(body);
  try {
    res = await fetch('/api/' + path, {
      method,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: payload,
      // Browsers reject keepalive bodies over 64 KiB, possible with deletion history.
      keepalive: !!payload && new TextEncoder().encode(payload).length <= 65536,
    });
  } catch {
    throw new Error('The planner has stopped. Ask your agent to open it again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `The planner answered ${res.status}.`);
  return data as T;
}

const query = (values: Record<string, string>) => '?' + new URLSearchParams(values);

export const listHomes = () => call<Home[]>('GET', 'homes');
/** The files of objects that people added themselves, with a mark that changes when the file does. */
export const listObjects = () => call<string[]>('GET', 'objects');

/** The layouts of one home. */
export const homeApi = (home: string) => ({
  load: async (id = ORIGINAL): Promise<Project> => {
    const project = await call<Project>('GET', 'project' + query({ home, version: id }));
    return { ...project, items: withNames(project.items), deleted: withNames(project.deleted ?? []) };
  },
  save: (project: Saved) => call<{ ok: true }>('PUT', 'project', {
    ...project, home, items: withoutNames(project.items), deleted: withoutNames(project.deleted ?? []),
  }),
  listVersions: () => call<Version[]>('GET', 'versions' + query({ home })),
  changeVersion: (action: 'copy' | 'rename', id: string, name: string) => call<Version>('POST', 'versions', { home, action, id, name }),
  deleteVersion: (id: string) => call<{ ok: true }>('DELETE', 'versions', { home, id }),
});
export type HomeApi = ReturnType<typeof homeApi>;

/** Says when files change on disk, and keeps trying when the planner restarts. */
export const onFilesChanged = (listener: () => void) => {
  const events = new EventSource('/api/events');
  events.addEventListener('changed', listener);
  return events;
};
