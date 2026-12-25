import type { Dimension, Planner } from '../data/planner';

/** How far the pointer moves for one inch. */
const PX_PER_INCH = 3;
/** Less than this is a click. */
const THRESHOLD = 3;
const MODIFIERS = new Set(['Shift', 'Meta', 'Control', 'Alt']);

/**
 * Lets a number be dragged left and right, by whole inches, or six at a time with Shift. A click still
 * edits it. The change is one undo step, and Esc during the drag gives it up.
 */
export function connectScrub(input: HTMLInputElement, planner: Planner, what: Dimension | 'z') {
  let stop: ((keep: boolean) => void) | undefined;

  input.addEventListener('pointerdown', (e) => {
    // While typing, the pointer selects text as usual.
    if (e.button || !e.isPrimary || stop || document.activeElement === input) return;
    e.preventDefault();
    // Saves what was being typed in another field.
    (document.activeElement as HTMLElement | null)?.blur();
    input.setPointerCapture(e.pointerId);

    const start = input.valueAsNumber;
    const lowest = Number(input.min) - start;
    const highest = Number(input.max) - start;
    let last = e.clientX;
    let travel = 0;
    let shown = 0;
    let dragging = false;

    const move = (m: PointerEvent) => {
      if (m.pointerId !== e.pointerId) return;
      if (!dragging) {
        if (Math.abs(m.clientX - e.clientX) < THRESHOLD) return;
        dragging = true;
        last = m.clientX;
        document.body.classList.add('scrubbing');
        planner.startAdjusting();
        return;
      }
      travel += (m.clientX - last) / PX_PER_INCH * (m.shiftKey ? 6 : 1);
      last = m.clientX;
      // Turning back at a limit takes effect at once.
      travel = Math.min(highest, Math.max(lowest, travel));
      const next = travel === highest || travel === lowest ? travel : Math.round(travel);
      if (next === shown) return;
      shown = next;
      planner.adjust(what, start + next);
    };
    // Nothing else may change the layout halfway through.
    const key = (k: KeyboardEvent) => {
      if (!dragging || MODIFIERS.has(k.key)) return;
      k.preventDefault();
      k.stopImmediatePropagation();
      if (k.key === 'Escape') stop?.(false);
    };
    const up = (u: PointerEvent) => {
      if (u.pointerId !== e.pointerId) return;
      const clicked = !dragging;
      stop?.(true);
      if (!clicked) return;
      input.focus();
      input.select();
    };
    const lost = () => stop?.(true);

    stop = (keep) => {
      stop = undefined;
      input.removeEventListener('pointermove', move);
      input.removeEventListener('pointerup', up);
      input.removeEventListener('lostpointercapture', lost);
      window.removeEventListener('keydown', key, true);
      document.body.classList.remove('scrubbing');
      if (input.hasPointerCapture(e.pointerId)) input.releasePointerCapture(e.pointerId);
      if (dragging) planner.stopAdjusting(keep);
    };
    input.addEventListener('pointermove', move);
    input.addEventListener('pointerup', up);
    input.addEventListener('lostpointercapture', lost);
    window.addEventListener('keydown', key, true);
  });
}
