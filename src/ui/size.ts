import type { Dimension, Planner } from '../data/planner';
import { MIN_SIZE } from '../data/format';
import { connectScrub } from './scrub';

/** Width, depth and height fields for the one selected piece. */
export function connectSize(planner: Planner) {
  const fields = [...document.querySelectorAll<HTMLElement>('[data-size]')].map((row) => {
    const axis = row.dataset.size as Dimension;
    const input = row.querySelector('input')!;
    const [more, less] = row.querySelectorAll('button');
    const size = () => planner.current?.[axis] ?? 0;

    const update = () => {
      row.hidden = planner.selection.length !== 1;
      if (row.hidden) return;
      const max = planner.maxSize(axis);
      input.value = String(Math.round(size() * 100) / 100);
      input.max = String(max);
      less.disabled = size() <= MIN_SIZE;
      more.disabled = size() >= max;
    };

    less.onclick = () => planner.resize(axis, size() - 1);
    more.onclick = () => planner.resize(axis, size() + 1);
    input.onchange = () => {
      planner.resize(axis, input.valueAsNumber);
      update();
    };
    input.onkeydown = (e) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        planner.resize(axis, size() + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 6 : 1));
      }
      if (e.key === 'Escape') update();
      if (e.key === 'Escape' || e.key === 'Enter') input.blur();
    };
    connectScrub(input, planner, axis);
    return update;
  });
  planner.on((change) => {
    if (change === 'selection' || change === 'items') for (const update of fields) update();
  });
}
