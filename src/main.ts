import { connectLibrary } from './ui/library';
import '@fontsource-variable/instrument-sans';
import './ui/style.css';
import { homeApi, listHomes, listObjects, onFilesChanged } from './data/api';
import { Planner } from './data/planner';
import { ORIGINAL } from './data/protocol';
import { checkFit } from './fit/check';
import { loadObjects } from './furniture/custom';
import { connectInput } from './scene/input';
import { Placing } from './scene/placing';
import { View } from './scene/view';
import { chooseHome, connectHomes } from './ui/homes';
import { showObject } from './ui/preview';
import { connectVersions } from './ui/versions';
import { connectControls } from './ui/controls';

const stage = document.getElementById('stage')!;
const wait = document.getElementById('wait')!;

/** Shows why there is nothing to see, and tries again when the files change. */
function stop(message: string) {
  wait.textContent = message;
  onFilesChanged(() => location.reload());
}

async function open() {
  const objects = await listObjects();
  const problems = await loadObjects(objects);
  const params = new URL(location.href).searchParams;
  const wanted = params.get('object');
  if (wanted) {
    showObject(wanted, problems);
    onFilesChanged(() => location.reload());
    return;
  }

  const homes = await listHomes();
  const home = chooseHome(homes);
  if (!home) return stop('No homes yet. Use the /create-home skill in your agent chat and add photos, a floor plan or measurements.');
  const api = homeApi(home.id);
  const versions = await api.listVersions();
  const id = versions.find((v) => v.id === params.get('version'))?.id ?? ORIGINAL;
  const project = await api.load(id);
  document.title = `${home.name} · Home planner`;
  const planner = new Planner(project, api);
  const refreshVersions = connectVersions(planner, versions, api);
  connectHomes(planner, homes, home);
  const view = new View(stage, document.getElementById('tags')!, planner);
  const placing = new Placing(view, planner);
  connectControls(planner, view, placing);
  connectInput(stage, view, planner, placing);
  connectLibrary(planner, view, placing);

  const refreshFit = () => view.drawOverlay(checkFit(planner.plan, planner.items));
  planner.on((change) => {
    if (change === 'space') view.buildShell();
    if (change === 'items') view.buildFurniture();
    if (change === 'moved') for (const index of planner.selection) view.placeItem(index);
    if (change === 'items' || change === 'moved') refreshFit();
    if (change === 'selection') view.drawOverlay();
  });

  view.buildFurniture();
  refreshFit();
  wait.remove();
  if (problems.length) document.getElementById('notice')!.textContent = problems.join(' ');

  onFilesChanged(async () => {
    void planner.syncFromDisk();
    void refreshVersions();
    // A new or changed object needs its code loaded again.
    const now = await listObjects().catch(() => objects);
    if (now.join() === objects.join()) return;
    await planner.ensureSaved().then(() => location.reload(), () => {});
  });
  window.addEventListener('beforeunload', (e) => {
    if (planner.unsaved && planner.problem) e.preventDefault();
  });
  if (import.meta.env.DEV) Object.assign(window, { planner, view }); // for poking at from the console
}

try {
  await open();
} catch (e) {
  const message = e instanceof Error ? e.message : String(e);
  stop(/WebGL/.test(message) ? 'This browser cannot show 3D right now. Restart it, or open this page in another one.' : message);
  throw e;
}
