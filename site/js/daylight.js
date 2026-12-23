// Day and night on other worlds: how high the Sun stands over a place, and when it next comes up there.
import { planet, bodyTurn, compass, DAY } from './astro.js';
import { MOONS, monthOf } from './moons.js';
import { DEG, apply, transpose, unit, mul, dot, clamp } from './math.js';

/** From one noon to the next, in our days. A moon that always shows its planet the same face has a noon every time around. */
const NOONS = { mercury: 175.942, earth: 1, moon: 29.5306, mars: 1.02749, pluto: 6.3872 };
export const dayOf = world => (MOONS[world] ? monthOf(world) : (NOONS[world] ?? 1)) * DAY;

/** How high the Sun stands over a place on any world, in degrees. Below 0 it is night. */
export function sunOver(world, { lat, lon }, ms) {
  const toSun = apply(transpose(bodyTurn(world, ms)), unit(mul(planet(world, ms), -1)));
  return Math.asin(clamp(dot(compass(lat, lon).up, toSun), -1, 1)) * DEG;
}

/**
 * The moment nearest to `ms` when the Sun lights up a place, high enough to see it well. Near the poles we settle for less. Null where
 * the night goes on for years.
 */
export function daylight(world, place, ms) {
  const day = dayOf(world);
  const nearest = (height, reach, step) => {
    for (let t = 0; t <= reach; t += step)
      for (const at of [ms + t, ms - t]) if (sunOver(world, place, at) >= height) return at;
    return null;
  };
  // Low sunlight brings out hills. The maps of the moons have their shadows painted on, and only need light.
  for (const height of MOONS[world] ? [30, 12, 4, 1] : [12, 4, 1]) {
    const at = nearest(height, day * 0.55, day / 60);
    if (at !== null) return at;
  }
  return nearest(2, 400 * DAY, day * 5.077); // it is winter near a pole, so look for spring. The odd step tries every time of day
}

/** When the Sun next rises there, or null if it won't within a day of that world. */
export function nextSunrise(world, place, ms) {
  const day = dayOf(world),
    step = day / 120,
    up = t => sunOver(world, place, t) > 0;
  for (let a = ms; a < ms + day * 1.1; a += step) {
    if (up(a) || !up(a + step)) continue;
    let low = a,
      high = a + step;
    while (high - low > 1e4) {
      const middle = (low + high) / 2;
      if (up(middle)) high = middle;
      else low = middle;
    }
    return high;
  }
  return null;
}
