/** Wheel events closer together than this belong to one movement. */
const PAUSE_MS = 150;

type Wheel = Pick<WheelEvent, 'deltaX' | 'deltaY' | 'deltaMode' | 'timeStamp'> & { wheelDeltaY?: number };

/** A mouse wheel turns in notches of 120, which browsers scale to something else. A trackpad reports the pixels it moved. */
const isNotch = (e: Wheel) =>
  e.deltaMode !== 0 || (e.deltaX === 0 && !!e.wheelDeltaY && e.wheelDeltaY % 120 === 0 && e.wheelDeltaY !== -3 * e.deltaY);

/** Tells two fingers on a trackpad from a mouse wheel. Browsers do not say, so the first event of a movement decides for the rest. */
export function trackpadDetector() {
  let last = -Infinity;
  let trackpad = false;
  return (e: Wheel) => {
    if (e.timeStamp - last > PAUSE_MS) trackpad = !isNotch(e);
    last = e.timeStamp;
    return trackpad;
  };
}
