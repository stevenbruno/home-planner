import { connectElevation } from './elevation';
import { connectOptions } from './options';
import { connectSize } from './size';
import type { Planner } from '../data/planner';
import type { Placing } from '../scene/placing';
import type { View } from '../scene/view';

const isMac = /Mac/.test(navigator.platform);
const mod = isMac ? 'Cmd' : 'Ctrl';
const coarse = matchMedia('(pointer:coarse)').matches;
type Row = [keys: string[], action: string];
/** What the help panel lists. Keys that work together share a row. */
const HELP: [title: string, rows: Row[]][] = coarse ? [
  ['Camera', [
    [['Drag'], 'Look around'],
    [['Pinch'], 'Zoom the 3D view'],
    [['Double-tap'], 'Stand on that spot'],
  ]],
  ['Furniture', [
    [['Tap'], 'Select'],
    [['Drag'], 'Move the selection'],
  ]],
] : [
  ['Camera', [
    [['Drag'], 'Look around, or two fingers on a trackpad'],
    [['Scroll'], 'Zoom or walk, or pinch on a trackpad'],
    [['Space', 'Drag'], 'Pan'],
    [['Q', 'E'], 'Turn'],
    [['Double-click'], 'Stand on that spot of the floor'],
    [['Esc'], 'Back to the 3D view'],
  ]],
  ['Standing inside', [
    [['W', 'A', 'S', 'D'], 'Walk'],
    [['X', 'Z'], 'Rise and sink'],
  ]],
  ['Furniture', [
    [[mod, 'Click'], 'Select'],
    [[mod, 'Shift', 'Click'], 'Add or remove from selection'],
    [['Drag'], 'Move the selection'],
    [['Shift', 'Drag'], 'Move in a straight line'],
    [['←', '↑', '↓', '→'], 'Nudge, or six inches with Shift'],
    [['R'], 'Rotate 15°, or 90° with Shift'],
    [[mod, 'X'], 'Cut'],
    [[mod, 'V'], 'Pick up what was cut, then click to place'],
    [['Delete'], 'Remove'],
    [['Esc'], 'Deselect'],
  ]],
  ['App', [
    [[mod, 'Z'], 'Undo, or redo with Shift'],
    [['O'], 'Open or close objects'],
    [['N'], 'Day or night'],
    [[mod, '.'], 'Hide or show the controls'],
  ]],
];
const PLACE = coarse ? 'Tap where the new piece should go. It turns red where it does not fit.'
  : 'Click where the new piece should go. R turns it, Esc gives it up. It turns red where it does not fit.';

function fillHelp(panel: HTMLElement) {
  panel.replaceChildren(...HELP.map(([title, rows]) => {
    const section = document.createElement('section');
    const heading = document.createElement('h2');
    heading.textContent = title;
    const list = document.createElement('dl');
    for (const [keys, action] of rows) {
      const term = document.createElement('dt');
      term.append(...keys.map((key) => {
        const cap = document.createElement('kbd');
        cap.textContent = key;
        return cap;
      }));
      const detail = document.createElement('dd');
      detail.textContent = action;
      list.append(term, detail);
    }
    section.append(heading, list);
    return section;
  }));
}

/** Wires up the toolbar, the help panel, the prompt shown while placing a piece, and the notice shown when files cannot be read or written. */
export function connectControls(planner: Planner, view: View, placing: Placing) {
  connectSize(planner);
  connectElevation(planner);
  connectOptions(planner);
  const hint = document.getElementById('hint')!;
  const notice = document.getElementById('notice')!;
  const leave = document.getElementById('leave')!;
  fillHelp(document.getElementById('help')!);
  placing.onChange = () => {
    // The panels would cover part of the home, so they step aside.
    document.body.classList.toggle('placing', !!placing.item);
    hint.textContent = placing.item ? PLACE : '';
  };
  // Esc does this too, but a touch screen has no Esc.
  view.onMode = () => { leave.hidden = !coarse || !view.walking; };
  leave.onclick = () => view.leave();
  view.show('3d');

  const night = document.getElementById('night')!;
  const setNight = (on: boolean) => {
    view.setNight(on);
    night.setAttribute('aria-checked', String(on));
    night.title = on ? 'Switch to day (N)' : 'Switch to night (N)';
  };
  night.onclick = () => {
    const on = night.getAttribute('aria-checked') !== 'true';
    setNight(on);
    localStorage.setItem('time', on ? 'night' : 'day');
  };
  setNight(localStorage.getItem('time') === 'night');
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'n' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (e.target instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    night.click();
  });

  // Buttons show a focus ring only while the keyboard is moving between them. Without this, any
  // shortcut pressed after a click puts a ring on the button that was clicked.
  const root = document.documentElement;
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const inMenu = e.target instanceof Element && e.target.closest('#version-menu');
    if (e.key === 'Tab' || (inMenu && /^Arrow(Up|Down)$/.test(e.key))) root.classList.add('tabbing');
  }, true);
  window.addEventListener('pointerdown', () => root.classList.remove('tabbing'), true);

  // Works from any field too, since the way back must not depend on what has focus.
  window.addEventListener('keydown', (e) => {
    if (e.key !== '.' || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (e.repeat) return;
    const bare = document.body.classList.toggle('bare');
    view.setBare(bare);
    // Nothing hidden keeps the keyboard.
    if (bare) (document.activeElement as HTMLElement | null)?.blur();
  });

  planner.on((change) => {
    if (change === 'status') notice.textContent = planner.problem;
  });
}
