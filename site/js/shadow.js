// Eclipses: what stands between a world and the Sun, and how much sunlight gets past it.
import { BODIES, SUN_R, planet, offset, bodyTurn } from './astro.js';
import { moonsOf, monthOf } from './moons.js';
import { LOOK } from './scene/looks.js';
import { sub, mul, dot, len, unit } from './math.js';

const DAY = 864e5;
/** Who can get in the way: a moon's planet, or a planet's moons. */
const others = key => (key === 'sun' ? [] : key === 'earth' ? ['moon'] : BODIES[key].of ? [BODIES[key].of] : moonsOf(key));

/**
 * Whatever throws a shadow on a world right now: `at` is its middle, in km from the middle of the world, and `ahead` how far that is
 * toward the Sun. `aside` is how far it is off the line to the Sun, and `soft` how wide the Sun looks from there, as a slope.
 */
export function castersOn(key, ms) {
  const p = planet(key, ms),
    far = len(p),
    toSun = mul(p, -1 / far),
    soft = SUN_R / far;
  return others(key)
    .map(by => {
      const at = BODIES[key].of ? mul(offset(key, ms), -1) : offset(by, ms),
        ahead = dot(at, toSun);
      return { by, at, ahead, aside: len(sub(at, mul(toSun, ahead))), soft };
    })
    .filter(c => c.ahead > 0 && c.aside < BODIES[c.by].r + BODIES[key].r + c.ahead * soft);
}

const NONE = new Float32Array(16);
/** The same for the graphics card, measured in radii of the world. */
export function shadeOn(key, ms) {
  const casters = castersOn(key, ms).slice(0, 4),
    { r } = BODIES[key];
  if (!casters.length) return { uShade: NONE, uShadePole: [0, 0, 1, 0], uSunWide: 1 };
  const balls = new Float32Array(16);
  casters.forEach(({ at, by }, i) => balls.set([...mul(at, 1 / r), BODIES[by].r / r], i * 4));
  const { by, soft } = casters[0],
    flat = BODIES[key].of ? (LOOK[by]?.flat ?? 0) : 0; // moons are round, but the giant planets are not
  return { uShade: balls, uShadePole: [...(flat ? bodyTurn(by, ms).map(row => row[2]) : [0, 0, 1]), flat / (1 - flat)], uSunWide: soft };
}

/** How much of the Sun a moon can see past its planet, from 0 to 1, looking from the middle of the moon. */
export function sunLeft(key, ms) {
  const [c] = castersOn(key, ms);
  if (!c) return 1;
  const wide = c.ahead * c.soft,
    { r } = BODIES[c.by];
  return Math.min(1, Math.max(0, (c.aside - r + wide) / (2 * wide)));
}
/** If a moon is in the shadow of its planet: whose shadow it is, and when the Sun comes out again. Otherwise null. */
export function shadowOver(key, ms) {
  if (sunLeft(key, ms) > 0) return null;
  const step = (monthOf(key) * DAY) / 200;
  let low = ms,
    high = ms + step;
  while (sunLeft(key, high) === 0) high += step;
  while (high - low > 2e3) {
    const middle = (low + high) / 2;
    if (sunLeft(key, middle) > 0) high = middle;
    else low = middle;
  }
  return { by: BODIES[key].of, until: high };
}

/** The light a planet throws on the night side of its moon: which way it comes from, and how strong it is next to sunlight. */
export function shineOn(key, ms) {
  const { of } = BODIES[key],
    v = offset(key, ms),
    far = len(v),
    lit = Math.acos(Math.min(1, Math.max(-1, dot(unit(mul(planet(of, ms), -1)), mul(v, 1 / far))))); // how far the moon stands from the planet's noon
  return { from: mul(v, -1 / far), wide: BODIES[of].r / far, power: (BODIES[of].r / far) ** 2 * (((Math.PI - lit) * Math.cos(lit) + Math.sin(lit)) / Math.PI) };
}
