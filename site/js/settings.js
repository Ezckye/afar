// How the picture is drawn, as far as a visitor can choose, and what follows from that on a device. Most choices can be left to the page,
// which is what `auto` stands for. See app/settings.js for the panel, and pace.js for how the page finds out what a device can do.
import { store } from './store.js';

/** What can be chosen, and between what. */
export const CHOICES = {
  /** How many of the screen's own pixels to draw, as a share across. */
  sharp: ['auto', 0.5, 0.75, 1],
  /** Pictures a second. `screen` is as many as the screen can show, whatever happens on it. */
  rate: ['auto', 30, 60, 'screen'],
  /** How finely gas and dust are worked out, and how sharp the maps are. */
  detail: ['auto', 'low', 'normal', 'high'],
  motion: ['auto', 'calm', 'full'],
  names: ['all', 'few', 'none'],
  data: ['auto', 'save', 'full'],
};
/** How bright the picture is, from the darkest to the brightest. */
export const BRIGHT = { least: 0.6, most: 1.8, step: 0.05 };
const USUAL = { sharp: 'auto', rate: 'auto', detail: 'auto', motion: 'auto', names: 'all', data: 'auto', bright: 1 };

/** Four ways to draw that need no thinking about the rest. `ratio` is how many pixels the screen has for one of the page's. */
export const WAYS = {
  auto: () => ({ sharp: 'auto', rate: 'auto', detail: 'auto' }),
  light: ratio => ({ sharp: ratio > 1.6 ? 0.5 : ratio > 1.2 ? 0.75 : 1, rate: 30, detail: 'low' }),
  even: ratio => ({ sharp: ratio > 1.2 ? 0.75 : 1, rate: 60, detail: 'normal' }),
  best: () => ({ sharp: 1, rate: 'screen', detail: 'high' }),
};
/** Which of them the choices add up to, or null if somebody mixed their own. */
export const wayOf = (own, ratio) => Object.keys(WAYS).find(key => Object.entries(WAYS[key](ratio)).every(([k, v]) => own[k] === v)) ?? null;

/** Whether nobody has chosen anything. */
export const isUsual = own => Object.entries(USUAL).every(([key, value]) => own[key] === value);

/** Whatever was saved, made into something we can rely on. */
export function read(saved) {
  const own = { ...USUAL };
  for (const key in CHOICES) if (CHOICES[key].includes(saved?.[key])) own[key] = saved[key];
  if (saved?.bright >= BRIGHT.least && saved.bright <= BRIGHT.most) own.bright = saved.bright;
  return own;
}
/** What this visitor chose. */
export const own = read(store.get('graphics'));
/** Change some of it. Only what differs from the usual is kept. */
export function choose(choices) {
  Object.assign(own, read({ ...own, ...choices }));
  store.set('graphics', Object.fromEntries(Object.entries(own).filter(([key, value]) => value !== USUAL[key])));
}

const DETAIL = { low: 0.5, normal: 1, high: 1.4 };
/** The most pixels the page draws without being asked to: a little more than on a 4K screen, and less on a phone. */
const PLENTY = 9e6,
  PLENTY_TOUCH = 5e6;
/**
 * The ways to draw on this device, the sharpest first: { ratio, detail }, with `ratio` in pixels for each of the page's. The page goes down
 * this list if the pictures come too slowly. `wide` and `high` are how large the picture is, in the page's pixels.
 */
export function stepsFor({ sharp, detail }, { ratio, wide, high, touch }) {
  const fixed = DETAIL[detail];
  if (sharp !== 'auto') return (fixed ? [fixed] : [1, 0.6, 0.4]).map(detail => ({ ratio: ratio * sharp, detail }));
  let r = Math.min(ratio, 2, Math.sqrt((touch ? PLENTY_TOUCH : PLENTY) / (wide * high))),
    d = 1;
  const steps = [];
  // First fewer pixels, as long as there is one for each of the page's. Then less detail, and only then fewer pixels than that.
  for (;;) {
    steps.push({ ratio: r, detail: fixed ?? d });
    if (r > 1.08) [r, d] = [Math.max(1, r * 0.84), r > 1.6 ? 1 : 0.8];
    else if (d > 0.55) d = 0.55;
    else if (r > 0.61) [r, d] = [Math.max(0.6, r * 0.84), d - 0.05];
    else break;
  }
  return steps.filter((s, i) => !i || s.ratio < steps[i - 1].ratio || s.detail < steps[i - 1].detail);
}
/** Longer than this between two pictures is a rest, and says nothing about what the device can do. */
export const REST = 46;
/**
 * How long to wait at least until the next picture, in ms. While something moves, `auto` goes as fast as the screen. `rests` says that nothing
 * has moved for a while, and then fewer will do.
 */
export const pauseAfter = ({ rate }, { moving = false, rests = false } = {}) =>
  rests && (rate === 'auto' || rate === 30) ? REST : rate === 30 ? 28 : rate === 60 || (rate === 'auto' && !moving) ? 10.5 : 0;
/** How many ms may lie between two pictures before it is too slow. */
export const smoothAt = ({ rate }) => (rate === 30 ? 42 : 21);

const asks = what => !!globalThis.matchMedia?.(what).matches;
/** Whether the device is set to less motion. */
export const STILL = '(prefers-reduced-motion: reduce)';
export const askedForLess = () => asks(STILL);
/** Whether things should keep still: no flights, no drifting. */
export const calm = () => own.motion === 'calm' || (own.motion === 'auto' && askedForLess());
/** Whether to fetch as little as possible. */
export const saving = () => own.data === 'save' || (own.data === 'auto' && !!globalThis.navigator?.connection?.saveData);
/** Whether this device gets the large pictures. Phones get them half the size, unless they are asked for. */
export const roomy = () =>
  !saving() &&
  own.detail !== 'low' &&
  (own.detail === 'high' || (Math.max(globalThis.screen?.width, globalThis.screen?.height) * (globalThis.devicePixelRatio || 1) > 2000 && !asks('(pointer: coarse)')));
/** How large a dot of a map may be before a finer one is fetched, next to the usual. `detail` is how finely the picture is drawn right now. */
export const grainOf = detail => (detail > 1.2 ? 0.72 : detail < 0.7 ? 1.5 : 1) * (saving() ? 1.7 : 1);

/** What the mouse rests on is always named. */
export const POINTED = 40;
const MAIN = 7,
  URGENT = 15;
/** The names to write on the picture, out of all there could be. Each has a `rank`, and the more important it is, the higher. */
export function namesOf(labels, { names }) {
  if (names === 'all') return labels;
  if (names === 'none') return labels.filter(l => l.rank >= POINTED);
  return [...labels].sort((a, b) => b.rank - a.rank).filter((l, i) => i < MAIN || l.rank >= URGENT);
}
