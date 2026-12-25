// When to look at the sky of another place from the visitor's city, and where to: in a night as dark as they get there, toward where our Galaxy will lie well once we
// have flown out of it. And when to look at the same stars by day.
import { NORTH } from './elsewhere.js';
import { noonOf, standsAt as sunAt } from './suns.js';
import { standsAt as moonAt } from './swap.js';
import { standing } from './camera.js';
import { earth, lookToward } from './astro.js';
import { DEG, clamp, dot, smooth, unit } from './math.js';

const MIN = 6e4,
  HOUR = 36e5,
  DAY = 864e5;
/** How to stand, in degrees: toward the side where the stars rise highest, or somewhat beside it. */
const TURNS = [0, 12, -12, 24, -24, 38, -38, 55, -55, 80, -80, 180],
  HEIGHTS = [40, 36, 44, 48];

/** How much light the Moon gives there, next to a full Moon high up. */
export function moonlightAt(place, ms) {
  const m = moonAt(place, ms);
  return m.el < 0 ? 0 : (dot(m.dir, unit(earth(ms))) * 0.5 + 0.5) ** 3 * smooth(-1, 20, m.el);
}
let found = null;
/**
 * The next moment without the Sun and the Moon at which some part of the sky stands well from where one looks out of the disk of our Galaxy, so that we see that
 * from above, leaning a little, once we are outside of it: { at, az, alt, dir }. If it is such a night already, that is now. `sunny` is whether the Sun comes up on the
 * day after it.
 */
export function momentFor(place, now) {
  const from = Math.floor(now / (10 * MIN)) * 10 * MIN,
    id = [place.lat, place.lon, from].join();
  if (found?.id === id) return found;
  const south = place.lat >= 0 ? 180 : 0;
  let best = null,
    until = from + 8 * DAY;
  for (let t = from; t < until; t += 10 * MIN) {
    if (t + 10 * MIN >= until && best.score > 8 && t < from + 200 * DAY) until += 8 * DAY; // where it stays light for weeks, wait for the end of the summer
    const { el } = sunAt(place, t),
      dusk = Math.max(0, el + 18) * 1.2 + Math.max(0, el + 13) * 3 + ((t - from) / DAY) * 0.02;
    if (best && dusk > best.score) continue;
    const light = dusk + 200 * moonlightAt(place, t); // a little of it already hides a third of the stars
    if (best && light > best.score) continue;
    const { toward } = standing(place, t);
    for (const alt of HEIGHTS)
      for (const turn of TURNS) {
        const az = (south + turn + 360) % 360,
          dir = toward(az, alt),
          off = Math.abs(Math.asin(clamp(dot(dir, NORTH), -1, 1)) * DEG), // how far from the band of the Milky Way
          score = light + 8 * smooth(8, 30, Math.abs(off - 56)) + Math.abs(turn) / 300 + Math.abs(alt - 40) / 30;
        if (!best || score < best.score) best = { id, at: Math.max(t, now), az, alt, dir, score };
      }
    if (best.score < 1) until = Math.min(until, t === from ? t : t + 7 * HOUR); // who can look right now won't be made to wait. Or else, see if there is something better in that night
  }
  best.sunny = sunAt(place, noonOf(place, best.at)).el > 9;
  return (found = best);
}
/**
 * The same sky by day: from the end of the night, `from`, to when the Sun is up and what gives most of the light there stands on another side of the sky, `to`, with
 * where to look then. `at` is the night, and `dir` the way to that light.
 */
export function dayFor(place, { at, dir }) {
  const noon = noonOf(place, at);
  let best = null,
    from = noon,
    low = 90;
  for (let t = noon - 12 * HOUR; t < noon + 9 * HOUR; t += 10 * MIN) {
    const sun = sunAt(place, t);
    if (t < noon && (sun.el < -14 || sun.el < low)) [from, low] = [t, Math.min(low, sun.el)]; // in short nights, when it is lowest
    if (sun.el < 9) continue;
    const { az, el } = lookToward(place, dir, t),
      apart = Math.abs(((az - sun.az + 540) % 360) - 180),
      score = Math.min(el, 45) + Math.min(apart, 110) * 0.4 + Math.min(sun.el, 25) * 0.4;
    if (el > 22 && apart > 55 && score > (best?.score ?? 0)) best = { to: t, az, alt: Math.min(el, 60), score };
  }
  // Or else at noon, with the Sun behind us
  best ??= { to: noon, az: (sunAt(place, noon).az + (place.lat >= 0 ? 125 : -125) + 360) % 360, alt: 38 };
  return { from, to: best.to, az: best.az, alt: best.alt };
}
