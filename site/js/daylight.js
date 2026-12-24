// Day and night on other worlds: how high the Sun stands over a place, when it next comes up there, and when the light is good.
import { planet, bodyTurn, compass, DAY } from './astro.js';
import { standing } from './camera.js';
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

/**
 * A good moment to look down at something that stands on the Earth, and from where: { ms, lon }. The Sun is on its way down, and shines from the side for someone
 * who looks more or less to the north, from `lon` degrees around, counted from the south by way of the east. Where the Sun hardly rises now, go on to a day when
 * it does.
 */
export function goodLight(place, from = Date.now()) {
  const apart = a => ((((a + 180) % 360) + 360) % 360) - 180;
  for (let day = 0; day < 200; day += 8) {
    const all = Array.from({ length: 97 }, (_, i) => {
        const ms = from + day * DAY + i * 9e5,
          { site, north, east, up } = standing(place, ms),
          sun = unit(mul(site, -1));
        return { ms, high: dot(sun, up), east: dot(sun, east), south: -dot(sun, north) };
      }),
      most = Math.max(...all.map(a => a.high));
    if (most < 0.28) continue;
    const want = Math.min(most * 0.72, 0.66),
      best = all.filter(a => a.east < 0).reduce((a, b) => (Math.abs(b.high - want) < Math.abs(a.high - want) ? b : a)),
      sun = Math.atan2(best.east, best.south) * DEG,
      [left, right] = [apart(sun + 58), apart(sun - 58)];
    return { ms: best.ms, lon: Math.abs(left) <= Math.abs(right) ? left : right };
  }
  return { ms: from, lon: 0 };
}
