// 3I/ATLAS, the comet from another star, from on board: where it is, how fast, and how much sun it gets. No page, no picture, only sums, so that it can be tested.
import { AU } from './astro.js';
import { along, pathOf } from './comets.js';
import { len } from './math.js';

/** Its path as it was before it met Jupiter, from JPL's Small-Body Database. After that it differs by less than anybody could see here. */
export const PATH = pathOf({ q: 1.3565, e: 6.1396, i: 175.113, node: 322.157, w: 128.012, tp: (2460977.98 - 2440587.5) * 864e5 });
const day = text => Date.parse(`${text}T12:00Z`);
/** Where the film begins and ends, and what one can jump to: when, and what to look at. */
export const FROM = day('2024-06-01'),
  UNTIL = day('2027-06-01');
export const STOPS = {
  dark: { ms: FROM, look: 'sun' },
  mars: { ms: Date.parse('2025-10-03T05:00Z'), look: 'mars' },
  summer: { ms: PATH.tp, look: 'sun' },
  jupiter: { ms: Date.parse('2026-03-16T12:00Z'), look: 'jupiter' },
  gone: { ms: day('2035-01-01'), look: 'sun' },
};
/** What the sentence is about, each until the day behind it. */
const STAGES = [
  ['dark', day('2025-07-01')],
  ['found', day('2025-09-18')],
  ['mars', day('2025-10-14')],
  ['summer', day('2025-11-24')],
  ['earth', day('2026-01-14')],
  ['leaving', day('2026-02-20')],
  ['jupiter', day('2026-04-10')],
  ['gone', Infinity],
];
export const stageOf = ms => STAGES.find(([, end]) => ms < end)[0];

/** Where it is from the Sun in km, how far that is in au, its speed in km/s, how much sunlight there is next to the Earth's, and how warm a bare gray ball would be there, in °C. */
export function aboard(ms) {
  const [x, y, z, ...v] = along(PATH, ms),
    at = [x, y, z],
    au = len(at) / AU;
  return { at, au, speed: len(v), sun: 1 / au ** 2, warm: 278.6 / Math.sqrt(au) - 273.15 };
}
/** How fast the film goes: a year in half a minute out there, and slower next to the Sun, where more happens. */
export const pace = ms => {
  const near = Math.min(1, Math.abs(ms - PATH.tp) / (150 * 864e5));
  return 45e4 + 9e5 * near * near;
};
export const readVisitor = (what = '') => (!what ? { stop: '' } : Object.hasOwn(STOPS, what) ? { stop: what } : null);
