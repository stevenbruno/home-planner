import type { HomeApi } from '../data/api';
import type { Planner } from '../data/planner';
import { ORIGINAL, type Version } from '../data/protocol';

const DOTS = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4.5v.01M10 10v.01M10 15.5v.01"/></svg>';
const CHECK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m3 10 5 5 9-10"/></svg>';

/** The version picker: a menu of layouts, each with its own small menu to rename or delete it. */
export function connectVersions(planner: Planner, initial: Version[], { changeVersion, deleteVersion, listVersions }: HomeApi) {
  const toggle = document.querySelector<HTMLButtonElement>('#version-toggle')!;
  const label = toggle.querySelector('span')!;
  const menu = document.querySelector<HTMLElement>('#version-menu')!;
  const list = menu.querySelector<HTMLElement>('#version-list')!;
  const create = menu.querySelector<HTMLButtonElement>('#create-version')!;
  const message = menu.querySelector('output')!;
  const actions = menu.querySelector<HTMLElement>('#version-actions')!;
  const rename = actions.querySelector<HTMLButtonElement>('#rename-version')!;
  const remove = actions.querySelector<HTMLButtonElement>('#delete-version')!;
  let versions = initial;
  /** The version whose small menu was opened last. */
  let target = initial[0];
  let editor: HTMLFormElement | null = null;

  function button(text: string, onclick: () => void) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.onclick = onclick;
    return b;
  }

  const currentName = () => versions.find(v => v.id === planner.version)?.name ?? '';

  /** Shows the current name, or "..." and as much of its end as fits. */
  function fitLabel() {
    const name = currentName();
    label.textContent = name;
    const letters = [...name];
    while (label.scrollWidth > label.clientWidth && letters.length > 1) {
      letters.shift();
      label.textContent = '...' + letters.join('').trimStart();
    }
  }

  function render() {
    const name = currentName();
    fitLabel();
    toggle.title = name;
    toggle.setAttribute('aria-label', 'Layout version: ' + name);
    editor = null;
    create.hidden = false;
    list.replaceChildren(...versions.map(v => {
      const row = document.createElement('div');
      row.className = 'version-row';
      row.dataset.id = v.id;
      const open = button(v.name, () => void run(() => show(v.id), true));
      open.title = v.name;
      if (v.id === planner.version) open.setAttribute('aria-current', 'true');
      let wasOpen = false;
      const more = button('', () => { if (!wasOpen) openActions(v, more); });
      // Pressing the button of an open menu closes it, and the click must not open it again.
      more.onpointerdown = () => { wasOpen = target === v && actions.matches(':popover-open'); };
      more.onkeydown = () => { wasOpen = false; };
      more.className = 'more';
      more.innerHTML = DOTS;
      more.setAttribute('aria-label', 'Options for ' + v.name);
      more.setAttribute('aria-haspopup', 'true');
      row.append(open, more);
      return row;
    }));
  }

  function openActions(v: Version, from: HTMLElement) {
    target = v;
    remove.textContent = 'Delete';
    remove.disabled = v.id === ORIGINAL;
    remove.title = remove.disabled ? 'The original layout cannot be deleted' : '';
    actions.showPopover();
    const at = from.getBoundingClientRect();
    actions.style.left = Math.min(at.right + 6, innerWidth - actions.offsetWidth - 8) + 'px';
    actions.style.top = Math.min(at.top, innerHeight - actions.offsetHeight - 8) + 'px';
    rename.focus();
  }

  /** Turns a row into a name field. */
  function edit(place: HTMLElement, name: string, save: (name: string) => Promise<void>) {
    render();
    message.value = '';
    const form = document.createElement('form');
    form.className = 'version-row';
    const input = document.createElement('input');
    input.required = true;
    input.maxLength = 60;
    input.autocomplete = 'off';
    input.setAttribute('aria-label', 'Version name');
    input.value = name;
    input.oninput = () => { message.value = ''; };
    const submit = document.createElement('button');
    submit.className = 'more';
    submit.innerHTML = CHECK;
    submit.setAttribute('aria-label', 'Save version name');
    form.append(input, submit);
    form.onsubmit = e => {
      e.preventDefault();
      void run(() => save(input.value), place === create);
    };
    if (place === create) {
      create.hidden = true;
      create.after(form);
    } else list.querySelector(`[data-id="${place.dataset.id}"]`)!.replaceWith(form);
    editor = form;
    input.select();
  }

  function stopEditing() {
    editor?.remove();
    message.value = '';
    render();
  }

  async function show(id: string) {
    await planner.switchVersion(id);
    const url = new URL(location.href);
    if (id === ORIGINAL) url.searchParams.delete('version');
    else url.searchParams.set('version', id);
    history.replaceState(null, '', url);
  }

  async function run(act: () => Promise<void>, close = false) {
    menu.inert = true;
    message.value = '';
    try {
      await act();
      versions = await listVersions();
      editor?.remove();
      render();
      if (close) {
        menu.hidePopover();
        // The scene takes the keyboard back, for Esc and walking.
        toggle.blur();
      }
    } catch (error) {
      message.value = (error as Error).message;
    } finally {
      menu.inert = false;
      editor?.querySelector('input')!.focus();
    }
  }

  create.onclick = () => {
    const names = versions.map(v => v.name.toLowerCase());
    let n = names.length + 1;
    while (names.includes('version ' + n)) n++;
    edit(create, 'Version ' + n, async name => {
      await planner.ensureSaved();
      const { id } = await changeVersion('copy', planner.version, name);
      await show(id);
    });
  };
  rename.onclick = () => {
    const { id, name } = target;
    actions.hidePopover();
    const row = list.querySelector<HTMLElement>(`[data-id="${id}"]`);
    if (row) edit(row, name, async next => {
      await planner.ensureSaved();
      await changeVersion('rename', id, next);
    });
  };
  remove.onclick = () => {
    if (remove.textContent === 'Delete') {
      remove.textContent = 'Confirm delete';
      return;
    }
    const { id } = target;
    actions.hidePopover();
    void run(async () => {
      if (id === planner.version) await show(ORIGINAL);
      await deleteVersion(id);
    });
  };

  menu.addEventListener('beforetoggle', e => {
    if (e.target !== menu || (e as ToggleEvent).newState !== 'open') return;
    stopEditing();
    const at = toggle.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(at.left, innerWidth - 308)) + 'px';
    menu.style.bottom = innerHeight - at.top + 10 + 'px';
  });
  menu.addEventListener('toggle', e => {
    if (e.target === menu && (e as ToggleEvent).newState === 'open') {
      list.querySelector<HTMLElement>('[aria-current]')?.focus();
    }
  });
  window.addEventListener('resize', () => menu.hidePopover());
  list.addEventListener('scroll', () => actions.hidePopover());
  menu.onkeydown = e => {
    // Keys pressed here must not move furniture or the camera.
    if (!e.metaKey && !e.ctrlKey) e.stopPropagation();
    if (editor && e.key === 'Escape') {
      e.preventDefault();
      stopEditing();
      list.querySelector<HTMLElement>('[aria-current]')?.focus();
    }
    if (editor || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
    e.preventDefault();
    const inActions = actions.matches(':popover-open');
    const stops = inActions
      ? [rename, remove].filter(b => !b.disabled)
      : [...list.querySelectorAll<HTMLButtonElement>('button:first-child'), create];
    const row = document.activeElement?.closest('.version-row');
    const now = stops.findIndex(b => b === document.activeElement || (!!row && row.contains(b)));
    stops[(now + (e.key === 'ArrowDown' ? 1 : -1) + stops.length) % stops.length].focus();
  };

  render();
  // The room for the name changes with the window, and its length when the font arrives.
  new ResizeObserver(fitLabel).observe(label);
  document.fonts.addEventListener('loadingdone', fitLabel);
  return async () => {
    const next = await listVersions().catch(() => versions);
    if (JSON.stringify(next) === JSON.stringify(versions)) return;
    versions = next;
    if (!editor) render();
  };
}
