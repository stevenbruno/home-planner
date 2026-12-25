import type { Planner } from '../data/planner';
import type { Home } from '../data/protocol';

const LAST = 'home';

/** The home the address asks for, else the one that was open last, else the first. */
export function chooseHome(homes: Home[]): Home | undefined {
  const find = (id: string | null) => homes.find((h) => h.id === id);
  const home = find(new URL(location.href).searchParams.get('home')) ?? find(localStorage.getItem(LAST)) ?? homes[0];
  if (home) localStorage.setItem(LAST, home.id);
  return home;
}

/** The picker above the layouts, for people with more than one home. */
export function connectHomes(planner: Planner, homes: Home[], current: Home) {
  const picker = document.querySelector<HTMLSelectElement>('#home-picker')!;
  picker.hidden = homes.length < 2;
  picker.replaceChildren(...homes.map(({ id, name }) => new Option(name, id, false, id === current.id)));
  picker.onchange = async () => {
    try {
      await planner.ensureSaved();
      location.search = String(new URLSearchParams({ home: picker.value }));
    } catch (e) {
      picker.value = current.id;
      document.querySelector('#version-menu > output')!.textContent = (e as Error).message;
    }
  };
}
