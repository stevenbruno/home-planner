import type { Planner } from '../data/planner';
import type { Item } from '../types';
import type { Placing } from '../scene/placing';
import type { View } from '../scene/view';
import { thumbnail } from '../scene/thumbnail';
import { CATEGORIES, findObjects, type Entry } from '../furniture/objects';
import { place } from '../fit/place';
import { checkFit } from '../fit/check';
import './library.css';

const ALL = 'All';
const compact = () => matchMedia('(max-width: 800px)').matches;

export function connectLibrary(planner: Planner, view: View, placing: Placing) {
  const panel = document.querySelector<HTMLElement>('#library')!;
  const toggle = document.querySelector<HTMLButtonElement>('#library-toggle')!;
  const list = panel.querySelector<HTMLElement>('#objects')!;
  const search = panel.querySelector<HTMLInputElement>('#search')!;
  const message = panel.querySelector<HTMLElement>('#library-message')!;
  let filter = ALL;

  const filters = [ALL, ...Object.keys(CATEGORIES)].map((category) => {
    const button = document.createElement('button');
    button.textContent = category;
    button.onclick = () => {
      search.value = '';
      selectFilter(category);
    };
    return button;
  });
  panel.querySelector('#filters')!.append(...filters);

  function open(on: boolean) {
    panel.hidden = !on;
    toggle.setAttribute('aria-expanded', String(on));
    if (on) {
      message.textContent = '';
      render();
      if (!compact()) search.focus();
    } else {
      observer.disconnect();
      toggle.focus();
    }
  }

  function selectFilter(next: string) {
    filter = next;
    for (const button of filters) button.setAttribute('aria-pressed', String(button.textContent === filter));
    list.scrollTop = 0;
    message.textContent = '';
    render();
  }

  /**
   * Hands over a new piece to put down with the mouse or a finger. The keyboard adds it at a free spot
   * right away. `deleted` is the piece it brings back, if it was deleted from this layout.
   */
  function add(item: Item, e: MouseEvent, deleted?: Item) {
    if (e.detail === 0 || planner.full) return insert(item, deleted);
    placing.start(deleted ?? item, placed => placed && added(item), !!deleted);
    // The scene takes the keyboard, for R and Esc.
    (document.activeElement as HTMLElement | null)?.blur();
    if (compact()) open(false);
  }

  function insert(item: Item, deleted?: Item) {
    try {
      planner.add(place(planner.plan, planner.items, item, view.room), deleted);
    } catch (e) {
      message.textContent = (e as Error).message;
      return;
    }
    added(item);
  }

  function added(item: Item) {
    const issue = checkFit(planner.plan, planner.items).find(i => i.items.includes(planner.selected));
    message.textContent = issue?.text ?? 'Added ' + item.name;
    if (compact() && !panel.hidden) open(false);
  }

  const previews = new WeakMap<Element, Item>();
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      (target as HTMLImageElement).src = thumbnail(previews.get(target)!);
    }
  }, { root: list, rootMargin: '80px' });

  /** The rows of pieces in the layout, to mark the selected ones. */
  let rows: [HTMLElement, number[]][] = [];
  function highlight() {
    for (const [row, placed] of rows) row.classList.toggle('selected', placed.some(index => planner.selection.includes(index)));
  }

  function row({ item, placed, deleted }: Entry) {
    const box = document.createElement('div');
    box.className = 'object';
    const main = document.createElement('button');
    main.title = 'Add ' + item.name;
    const img = document.createElement('img');
    img.alt = '';
    previews.set(img, item);
    observer.observe(img);
    const size = document.createElement('small');
    size.textContent = [item.w, item.d, item.h].join(' × ') + '″';
    const info = document.createElement('span');
    info.append(item.name, size);
    main.append(img, info);
    main.onclick = e => add(item, e, deleted);
    box.append(main);
    if (placed.length) {
      box.classList.add('placed');
      const here = document.createElement('button');
      here.className = 'here';
      here.textContent = placed.length + ' here';
      here.title = 'Select it in the layout';
      here.setAttribute('aria-label', `${item.name}: ${placed.length} in the layout. Select ${placed.length > 1 ? 'the next one' : 'it'}`);
      here.onclick = () => {
        planner.select(placed[(placed.indexOf(planner.selected) + 1) % placed.length]);
        message.textContent = '';
        if (compact()) open(false);
      };
      box.append(here);
      rows.push([box, placed]);
    }
    return box;
  }

  function render() {
    if (panel.hidden) return;
    observer.disconnect();
    rows = [];
    const fragment = document.createDocumentFragment();
    const found = findObjects(planner.items, planner.deleted, search.value)
      .filter(entry => filter === ALL || filter === entry.category);
    for (const category of Object.keys(CATEGORIES)) {
      const entries = found.filter(entry => entry.category === category);
      if (!entries.length) continue;
      const heading = document.createElement('h3');
      heading.textContent = category;
      fragment.append(heading, ...entries.map(row));
    }
    if (!found.length) {
      const empty = document.createElement('p');
      empty.textContent = 'Nothing matches.';
      fragment.append(empty);
    }
    list.replaceChildren(fragment);
    highlight();
  }

  toggle.onclick = () => open(panel.hidden);
  window.addEventListener('keydown', e => {
    if (e.key.toLowerCase() !== 'o' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (e.target instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    // The panel is out of sight in both cases.
    if (placing.item || document.body.classList.contains('bare')) return;
    // Opening moves to the search field, which must not receive the letter.
    e.preventDefault();
    open(panel.hidden);
  });
  panel.querySelector<HTMLButtonElement>('#close-library')!.onclick = () => open(false);
  const hint = panel.querySelector<HTMLElement>('#create-hint')!;
  // A search looks through everything.
  search.oninput = () => selectFilter(ALL);
  panel.onkeydown = e => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      if (hint.matches(':popover-open')) hint.hidePopover();
      else if (search.value) { search.value = ''; selectFilter(filter); }
      else open(false);
    }
    if (e.key === ' ') e.stopPropagation();
  };
  planner.on(change => {
    // The end of a drag on a number reports once more.
    if (panel.hidden || planner.adjusting) return;
    if (change === 'items') {
      message.textContent = '';
      render();
    } else if (change === 'selection') highlight();
  });
  selectFilter(ALL);
}
