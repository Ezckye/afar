// A mirror on the Moon that faces you: how late you see yourself in it. No page, no picture, only sums, so that it can be tested.
import { len } from './math.js';
import { moonAt } from './walk.js';

/** In kilometers a second, and the radii of the Earth and the Moon in kilometers. */
const LIGHT = 299792.458,
  EARTH = 6371,
  MOON = 1737.4;

/** How far away the mirror is, from the ground where the Moon is overhead to the middle of its near side. In kilometers. */
export const farTo = ms => len(moonAt(ms)) - EARTH - MOON;
/** There and back, in seconds. */
export const lateBy = km => (2 * km) / LIGHT;
/** Where the light is that left `s` seconds ago: 0 is here, 1 is at the mirror, and it is on its way back after that. It sets out again as soon as it is back. */
export function lightAt(s, late) {
  const p = (((s / late) % 1) + 1) % 1;
  return { x: p < 0.5 ? 2 * p : 2 - 2 * p, back: p >= 0.5 };
}
/** Out of pictures taken at the times `at`, in any order, the last one that has arrived. -1 if none has. */
export function arrived(at, now, late) {
  let best = -1;
  for (let i = 0; i < at.length; i++) if (at[i] <= now - late && (best < 0 || at[i] > at[best])) best = i;
  return best;
}
/** How wide a telescope has to be to tell `size` meters apart on something `km` away, in green light: Rayleigh's rule. In kilometers. */
export const telescopeFor = (size, km) => (1.22 * 550e-9 * km * 1000) / size / 1000;
