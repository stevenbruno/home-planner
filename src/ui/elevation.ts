import { roomAt } from '../geometry/plan';
import { holdsThings } from '../furniture/catalog';
import type { Planner } from '../data/planner';
import type { Item } from '../types';
import { connectScrub } from './scrub';

interface Surface {
  name: string;
  x: number;
  y: number;
  z: number;
}

function furnitureTop(item: Item): Surface {
  // Leave the center of a desk or media console free for the laptop or TV.
  const offset = item.type === 'desk' || item.type === 'tv' ? item.w * 0.3 : 0;
  const angle = item.rot * Math.PI / 180;
  return {
    name: item.name,
    x: item.x + offset * Math.cos(angle),
    y: item.y + offset * Math.sin(angle),
    z: Math.round(((item.z ?? 0) + item.h) * 100) / 100,
  };
}

/** Shows the panel for the selected pieces, with their name, elevation and what they stand on. */
export function connectElevation(planner: Planner) {
  const panel = document.querySelector<HTMLElement>('#specs')!;
  const title = panel.querySelector<HTMLElement>('#specs-title')!;
  const input = panel.querySelector<HTMLInputElement>('#height')!;
  const raise = panel.querySelector<HTMLButtonElement>('#raise')!;
  const lower = panel.querySelector<HTMLButtonElement>('#lower')!;
  const select = panel.querySelector<HTMLSelectElement>('#surface')!;
  let surfaces: Surface[] = [];

  function update() {
    panel.hidden = !planner.current;
    if (panel.hidden) return;
    const height = planner.elevation;
    const max = planner.maxElevation;
    input.value = String(height);
    input.max = String(max);
    input.title = 'Inches above the floor · Option/Alt + ↑ or ↓';
    lower.disabled = height <= 0;
    raise.disabled = height >= max;
    const single = planner.selection.length === 1;
    title.textContent = single ? planner.current!.name : `${planner.selection.length} pieces`;
    surfaces = [];
    if (single) {
      planner.items.forEach((item, index) => {
        if (index !== planner.selected && holdsThings(item)) surfaces.push(furnitureTop(item));
      });
      for (const { name, rect: [x0, y0, x1, y1], top, surface } of planner.plan.fixtures) {
        if (surface) surfaces.push({ name: name[0].toUpperCase() + name.slice(1), x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: top! });
      }
    }
    select.replaceChildren(new Option('Place on…', ''), new Option('Floor', 'floor'));
    surfaces.forEach(({ name, x, y, z }, index) => {
      const room = roomAt(planner.plan, x, y);
      const label = room ? `${room.name} · ${name}` : name;
      const option = new Option(`${label} · ${z}″`, String(index));
      option.disabled = z > max;
      select.add(option);
    });
  }

  panel.querySelector<HTMLButtonElement>('.close')!.onclick = () => planner.select(-1);
  lower.onclick = () => planner.setElevation(planner.elevation - 1);
  raise.onclick = () => planner.setElevation(planner.elevation + 1);
  input.onchange = () => {
    planner.setElevation(input.valueAsNumber);
    input.value = String(planner.elevation);
  };
  input.onkeydown = e => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      planner.setElevation(planner.elevation + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 6 : 1));
    }
    if (e.key === 'Escape') input.value = String(planner.elevation);
    if (e.key === 'Escape' || e.key === 'Enter') input.blur();
  };
  connectScrub(input, planner, 'z');
  select.onchange = () => {
    const target = select.value;
    select.value = '';
    select.blur();
    if (target === 'floor') planner.setElevation(0);
    else if (target) {
      const { x, y, z } = surfaces[Number(target)];
      planner.edit({ x, y, z });
    }
  };
  planner.on(change => {
    if (change === 'selection' || change === 'items') update();
    if (change === 'moved' && input.valueAsNumber !== planner.elevation) update();
  });
}
