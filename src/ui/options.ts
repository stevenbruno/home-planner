import type { Planner } from '../data/planner';
import { optionsFor } from '../furniture/options';

/** Swatches for the parts of the one selected piece that come in several colors. */
export function connectOptions(planner: Planner) {
  const place = document.querySelector<HTMLElement>('#options')!;
  let shown = '';
  let updates: (() => void)[] = [];

  function build(type: string) {
    updates = [];
    place.replaceChildren(...optionsFor({ type }).map(({ part, key, choices }) => {
      const row = document.createElement('div');
      row.className = 'option';
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', part + ' color');
      const heading = document.createElement('div');
      const name = document.createElement('span');
      heading.append(part, name);
      const swatches = document.createElement('div');
      swatches.className = 'swatches';
      row.append(heading, swatches);

      const choose = (color: string) => {
        if (planner.current && planner.current[key] !== color) planner.edit({ [key]: color });
      };
      const buttons = choices.map(([label, color]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.title = label;
        b.setAttribute('aria-label', label);
        b.style.setProperty('--swatch', color);
        b.onclick = () => choose(color);
        return b;
      });
      const custom = document.createElement('input');
      custom.type = 'color';
      custom.title = 'Another color';
      custom.setAttribute('aria-label', `Another ${part.toLowerCase()} color`);
      // Fires once, when the color picker closes, so one pick is one undo step.
      custom.onchange = () => {
        choose(custom.value);
        custom.blur();
      };
      swatches.append(...buttons, custom);

      updates.push(() => {
        const now = planner.current![key].toLowerCase();
        const at = choices.findIndex(([, color]) => color === now);
        name.textContent = choices[at]?.[0] ?? 'Custom';
        buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === at)));
        custom.classList.toggle('chosen', at < 0);
        custom.value = now;
      });
      return row;
    }));
  }

  planner.on((change) => {
    if (change !== 'selection' && change !== 'items') return;
    const type = planner.selection.length === 1 ? planner.current?.type ?? '' : '';
    // Only built again for another kind of piece, so a swatch keeps the keyboard's focus.
    if (type !== shown) build(shown = type);
    if (type) for (const update of updates) update();
  });
}
