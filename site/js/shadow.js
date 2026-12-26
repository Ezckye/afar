// Eclipses: what stands between a world and the Sun, and how much sunlight gets past it.
import { BODIES, C, SUN_R, planet, earth, moon, offset, bodyTurn } from './astro.js';
import { moonsOf, monthOf } from './moons.js';
import { LOOK } from './scene/looks.js';
import { sub, mul, dot, len, unit, clamp, smooth } from './math.js';

const DAY = 864e5;
/** Who can get in the way: a moon's planet, or a planet's moons. */
const others = key => (key === 'sun' ? [] : key === 'earth' ? ['moon'] : BODIES[key].of ? [BODIES[key].of] : moonsOf(key));
/** How wide a ball's shadow starts out, in km. The air around the Earth holds back sunlight up to 88 km high. */
const blocks = key => (key === 'earth' ? 6459 : BODIES[key].r);
/** Where something was when it threw the shadow that lands on a world now, as seen from the middle of that world. */
const casting = (by, key, ms, at) => sub(planet(by, ms - (len(at) / C) * 1000), planet(key, ms));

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
      const about = BODIES[key].of ? mul(offset(key, ms), -1) : offset(by, ms),
        near = dot(about, toSun) > 0 && len(sub(about, mul(toSun, dot(about, toSun)))) < 1.1 * (blocks(by) + BODIES[key].r + dot(about, toSun) * soft),
        at = near ? casting(by, key, ms, about) : about,
        ahead = dot(at, toSun);
      return { by, at, ahead, aside: len(sub(at, mul(toSun, ahead))), soft, parallax: BODIES[key].r / far };
    })
    .filter(c => c.ahead > 0 && c.aside < blocks(c.by) + BODIES[key].r + c.ahead * soft);
}

const NONE = new Float32Array(16);
/** The same for the graphics card, measured in radii of the world. */
export function shadeOn(key, ms) {
  const casters = castersOn(key, ms).slice(0, 4),
    { r } = BODIES[key];
  if (!casters.length) return { uShade: NONE, uShadePole: [0, 0, 1, 0], uSunWide: [1, 0] };
  const balls = new Float32Array(16);
  casters.forEach(({ at, by }, i) => balls.set([...mul(at, 1 / r), blocks(by) / r], i * 4));
  const { by, soft, parallax } = casters[0],
    flat = BODIES[key].of ? (LOOK[by]?.flat ?? 0) : 0; // moons are round, but the giant planets are not
  return { uShade: balls, uShadePole: [...(flat ? bodyTurn(by, ms).map(row => row[2]) : [0, 0, 1]), flat / (1 - flat)], uSunWide: [soft, parallax] };
}

/** The Earth's shadow on something else that stands where the Moon is, with a radius of `r` km. */
export function shadeInstead(r, ms) {
  const p = moon(ms),
    far = len(p),
    at = casting('earth', 'moon', ms, sub(earth(ms), p));
  if (dot(at, p) > 0) return { uShade: NONE, uShadePole: [0, 0, 1, 0], uSunWide: [1, 0] }; // it is between the Sun and us
  const balls = new Float32Array(16);
  balls.set([...mul(at, 1 / r), blocks('earth') / r]);
  return { uShade: balls, uShadePole: [0, 0, 1, 0], uSunWide: [SUN_R / far, r / far] };
}

/** How much of the Sun a moon can see past its planet, from 0 to 1, looking from the middle of the moon. */
export function sunLeft(key, ms) {
  const [c] = castersOn(key, ms);
  if (!c) return 1;
  const wide = c.ahead * c.soft;
  return clamp((c.aside - blocks(c.by) + wide) / (2 * wide));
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

/**
 * The shadow of the Earth where the Moon is: `off` is how far its middle is from the middle of the Moon, square to the sunlight, `full` how far the full shadow reaches from there, and `half` the half-shadow, all in km. Null if it is nowhere near.
 */
export function shadowAtMoon(ms) {
  const [c] = castersOn('moon', ms),
    wide = c && c.ahead * c.soft;
  return c ? { off: sub(c.at, mul(unit(mul(moon(ms), -1)), c.ahead)), full: blocks('earth') - wide, half: blocks('earth') + wide } : null;
}
/**
 * During an eclipse of the Moon, how many times longer to expose than for a full Moon. Cameras and eyes do the same: while part of the Moon
 * is still in sunlight the rest looks black, and once it is all in the shadow, that turns out to be red.
 */
export function moonExposure(ms, shadow = shadowAtMoon(ms)) {
  if (!shadow) return 1;
  const { full, half } = shadow,
    aside = len(shadow.off),
    { r } = BODIES.moon,
    n = 7;
  let sum = 0,
    count = 0;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const [x, y] = [((2 * i) / (n - 1) - 1) * r, ((2 * j) / (n - 1) - 1) * r];
      if (Math.hypot(x, y) > r) continue;
      const off = Math.hypot(aside + x, y);
      sum += smooth(full, half, off) + (off < full ? 1.2e-3 * Math.exp(-3.6 * (1 - off / full)) : 0);
      count++;
    }
  return (sum / count) ** -0.82;
}

/** The light a planet throws on the night side of its moon: which way it comes from, and how strong it is next to sunlight. */
export function shineOn(key, ms) {
  const { of } = BODIES[key],
    v = offset(key, ms),
    far = len(v),
    lit = Math.acos(Math.min(1, Math.max(-1, dot(unit(mul(planet(of, ms), -1)), mul(v, 1 / far))))); // how far the moon stands from the planet's noon
  return { from: mul(v, -1 / far), wide: BODIES[of].r / far, power: (BODIES[of].r / far) ** 2 * (((Math.PI - lit) * Math.cos(lit) + Math.sin(lit)) / Math.PI) };
}
