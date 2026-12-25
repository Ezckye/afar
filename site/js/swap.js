// What if another world stood where the Moon is? How large it would look over your town, how light it would make the night, how it would pull,
// and when it would come up, be full, or hide the Sun. Everything else stays as it is: its path, its distance and the time of day are the Moon's.
import { BODIES, DAY, EARTH_R, SUN_R, bodyTurn, earth, lookToward, moon, sighted } from './astro.js';
import { MakeTime, SearchMoonPhase } from './vendor/astronomy.js';
import { standing } from './camera.js';
import { leftOf, onward } from './eclipses.js';
import { LOOK } from './scene/looks.js';
import { DEG, add, angle, clamp, dot, len, mul, smooth, sub, unit } from './math.js';

const MIN = 6e4,
  siteOf = (place, ms) => standing(place, ms).site;
/** How far away the Moon is on average, in km, and how much light it gives when it is full, in lux. */
export const FAR = 384400,
  FULL_MOON = 0.25;
/** The constant of gravity times 10^24 kg, in km³ per second², and what the Earth weighs, in 10^24 kg. */
const G = 66743,
  EARTH = 5.9722;

/**
 * Who can stand in for the Moon, from the narrowest to the widest: what it weighs, in 10^24 kg, and how much of the sunlight it sends back when
 * it is full (its geometric albedo). From NASA's planetary fact sheets. The black hole weighs as much as the Moon.
 */
export const STANDINS = {
  moon: { mass: 0.07346, light: 0.12 },
  pluto: { mass: 0.01303, light: 0.52 },
  io: { mass: 0.08932, light: 0.62 },
  mercury: { mass: 0.3301, light: 0.142 },
  titan: { mass: 0.13455, light: 0.22 },
  mars: { mass: 0.64169, light: 0.17 },
  venus: { mass: 4.8673, light: 0.689 },
  earth: { mass: 5.9722, light: 0.434 },
  neptune: { mass: 102.409, light: 0.442 },
  uranus: { mass: 86.811, light: 0.488 },
  saturn: { mass: 568.32, light: 0.499 },
  jupiter: { mass: 1898.13, light: 0.538 },
  hole: { mass: 0.07346, light: 0 },
};
/** Its radius in km. A black hole's is that of the edge from behind which nothing comes back. */
export const sizeOf = key => (key === 'hole' ? 1.0911e-7 : BODIES[key].r);
/** Out to where Saturn's rings reach, in radii of Saturn: the outer edge of the A ring. */
export const RINGS = 2.27;

/** How wide a ball looks from so far away, in degrees. */
export const wideAt = (r, far = FAR) => 2 * Math.asin(Math.min(1, r / far)) * DEG;
/** And how many full Moons fit side by side across it. */
export const moonsWide = key => wideAt(sizeOf(key)) / wideAt(BODIES.moon.r);

/** How much light it would give when it is full, next to the full Moon: by its size, and how bright its ground or its clouds are. */
export function lightOf(key) {
  const area = k => sizeOf(k) ** 2 * (1 - (LOOK[k]?.flat ?? 0));
  return (STANDINS[key].light * area(key)) / (STANDINS.moon.light * area('moon'));
}
/** How much brighter Saturn is with its rings, by how far they are open: the sine of that angle. It is what astronomers reckon with. */
export const withRings = open => 10 ** (0.4 * Math.abs(open) * (2.6 - 1.2 * Math.abs(open)));
/** What share of that light is left when it is not full. `turned` is the angle between the Sun and us, as seen from there, in radians. */
export function lightLeft(key, turned) {
  if (!LOOK[key]?.falloff && key !== 'earth' && key !== 'titan') {
    const phase = turned * DEG; // bare ground is by far the brightest when the Sun stands right behind us, so half a Moon gives far less than half the light
    return 10 ** (-0.4 * (0.026 * phase + 4e-9 * phase ** 4));
  }
  return (Math.sin(turned) + (Math.PI - turned) * Math.cos(turned)) / Math.PI; // clouds are lit more evenly
}

/** The point on it where the middle of the Earth's shadow falls, for those that are larger than that shadow. Null if it misses them, as on most days. */
export function shadowOn(key, ms) {
  const r = sizeOf(key),
    home = earth(ms),
    away = unit(home),
    to = sub(moon(ms), home),
    along = dot(to, away),
    left = along ** 2 - len(to) ** 2 + r ** 2;
  return r > 2 * EARTH_R && along > 0 && left > 0 ? add(home, mul(away, along - Math.sqrt(left))) : null;
}

/** How strong the tides would be, next to those that the Moon makes. */
export const tidesOf = key => STANDINS[key].mass / STANDINS.moon.mass;
/** How long it and the Earth would take to go around each other once, in days, with the gravity that it really has. */
export const monthOf = key => (2 * Math.PI * Math.sqrt(FAR ** 3 / (G * (EARTH + STANDINS[key].mass)))) / (DAY / 1000);

/** Where it stands in the sky over a place: how far around from the north and how high, in degrees, and how far away it is, in km. */
export function standsAt(place, ms) {
  const v = sighted('moon', ms, siteOf(place, ms)),
    far = len(v),
    { az, el } = lookToward(place, mul(v, 1 / far), ms);
  return { az, el, far, dir: mul(v, 1 / far) };
}
/** How light the night is because of it, over a place: in lux, before the ground gets in the way. */
export function luxAt(key, ms, far = len(sub(moon(ms), earth(ms)))) {
  const p = moon(ms),
    way = unit(sub(p, earth(ms))),
    turned = angle(mul(p, -1), mul(way, -1)),
    rings = key === 'saturn' ? withRings(dot(bodyTurn('saturn', ms).map(row => row[2]), way)) : 1;
  return FULL_MOON * lightOf(key) * rings * lightLeft(key, turned) * (FAR / far) ** 2;
}
/** How much of the Sun it leaves for someone at a place, from 0 to 1, and how far its edge has gone past the edge of the Sun, in radians. */
export function sunPast(key, site, ms) {
  const toSun = unit(mul(site, -1)),
    there = sighted('moon', ms, site),
    wide = Math.asin(SUN_R / len(site)),
    size = Math.asin(Math.min(1, sizeOf(key) / len(there))),
    apart = angle(toSun, unit(there));
  return { left: leftOf(size / wide, apart / wide), deep: size - apart - wide, wide, size, toSun, toMoon: unit(there) };
}

export const sunLeft = (key, place, ms) => sunPast(key, siteOf(place, ms), ms).left;

/**
 * The same with how bright that leaves the sky: `overhead`, and `around` toward eight points of the compass, where it is lit by the Sun as
 * people hundreds of kilometers away see it. `around` is null as long as nobody there misses any of the Sun. `deep` goes from 0 to 1 while the last of that light goes.
 */
export function skyUnder(key, place, ms) {
  const here = sunPast(key, siteOf(place, ms), ms),
    eyes = left => left ** 0.28,
    none = { ...here, deep: 0, overhead: 1, around: null };
  if (here.deep < -0.05 - 2 * here.wide) return none;
  const around = Array.from({ length: 8 }, (_, i) => eyes([150, 300, 450].reduce((sum, km) => sum + sunPast(key, siteOf(onward(place, i * 45, km), ms), ms).left / 3, 0)));
  return here.left === 1 && around.every(l => l === 1) ? none : { ...here, deep: smooth(0, 0.0045, here.deep), overhead: eyes(here.left), around };
}

// --- When there is something to see -------------------------------------------------------------------------------------------------

/** Step through time until something is so, then halve the gap until the moment is known to the minute. Null if it doesn't happen. */
function first(is, from, reach, step) {
  let a = from;
  if (is(a)) return a;
  for (let b = a + step; b <= from + reach; a = b, b += step) {
    if (!is(b)) continue;
    while (b - a > MIN / 2) {
      const middle = (a + b) / 2;
      if (is(middle)) b = middle;
      else a = middle;
    }
    return b;
  }
  return null;
}
const heightAt = (place, ms) => standsAt(place, ms).el;

/** When it next comes over the horizon there: the first of it, and when all of it is up. Null close to the poles, where the Moon can stay up or down for days. */
export function riseOf(key, place, from) {
  const half = wideAt(sizeOf(key)) / 2,
    down = first(t => heightAt(place, t) < -half - 0.5, from, 1.2 * DAY, 10 * MIN),
    edge = down && first(t => heightAt(place, t) > -half, down, 1.2 * DAY, 10 * MIN),
    all = edge && first(t => heightAt(place, t) > half, edge, 0.6 * DAY, 10 * MIN);
  return all ? { edge, all } : null;
}
const sunUp = (place, ms) => lookToward(place, unit(mul(earth(ms), -1)), ms).el;
/** From when to when it is up there: [{ from, to }]. */
export function upBetween(key, place, from, to) {
  const half = wideAt(sizeOf(key)) / 2,
    out = [];
  for (let t = from; t < to; t += 10 * MIN) {
    if (heightAt(place, t) < -half) continue;
    if (out.at(-1)?.to === t) out.at(-1).to = t + 10 * MIN;
    else out.push({ from: t, to: t + 10 * MIN });
  }
  return out;
}
/**
 * The next moment that it is up and the night is dark: right away, or in the evening, or some days from now while the Moon is new. Where it
 * doesn't get dark for weeks, by day. Null if the Moon doesn't come up there at all.
 */
export function seenFrom(place, from, high = 14) {
  const dark = t => sunUp(place, t) < -5,
    up = (t, least) => heightAt(place, t) > least;
  if (dark(from) && up(from, high / 2)) return from;
  return first(t => up(t, high) && dark(t), from, 20 * DAY, 10 * MIN) ?? first(t => up(t, high), from, 20 * DAY, 10 * MIN);
}

const phase = (which, ms) => SearchMoonPhase(which, MakeTime(new Date(ms)), 40).date.getTime();
/** When it is next full. */
export const fullMoon = from => phase(180, from);
/** The night of the next full Moon, when it stands at a height where the land is in the picture too. */
export function fullOver(place, from, high = 30) {
  const full = fullMoon(from - DAY / 2),
    hours = Array.from({ length: 145 }, (_, i) => full + (i - 72) * 10 * MIN).filter(t => t > from),
    off = t => Math.abs(heightAt(place, t) - high) + (sunUp(place, t) < -6 ? 0 : 60) + Math.abs(t - full) / (60 * MIN);
  return hours.reduce((best, t) => (off(t) < off(best) ? t : best), hours[0]);
}
/** The next new Moons. Around these, it can stand in front of the Sun. */
export function newMoons(from, many = 13) {
  const out = [];
  for (let at = from - 2 * DAY; out.length < many; at = out.at(-1) + 3 * DAY) out.push(phase(0, at));
  return out;
}
/**
 * Whether it hides all of the Sun around a new Moon, and when that can be watched there, because it begins or ends by day:
 * { ms, ends, from, to }. `ends` tells that the Sun comes back at `ms`. The largest take the Sun away for almost two days, every month. Null if nothing is to be seen.
 */
export function hidesSun(key, place, newMoon, after = 0) {
  const at = t => sunPast(key, siteOf(place, t), t),
    gone = t => at(t).deep > 0, // its edge is past the edge of the Sun, all around
    reach = (wideAt(sizeOf(key)) / 2 + 2.5) * 2.2 * 60 * MIN; // it moves about half a degree an hour past the Sun
  // It only ever comes closer to the Sun, or goes away from it. So close in on the moment when it is closest.
  let [a, b] = [newMoon - reach, newMoon + reach];
  while (b - a > MIN / 4) {
    const third = (b - a) / 3;
    if (at(a + third).deep < at(b - third).deep) a += third;
    else b -= third;
  }
  const middle = (a + b) / 2;
  if (!gone(middle)) return null;
  const turn = way => {
      let [dark, light] = [middle, middle + way * reach];
      while (Math.abs(light - dark) > 1000) {
        const half = (dark + light) / 2;
        if (gone(half)) dark = half;
        else light = half;
      }
      return dark;
    },
    [from, to] = [turn(-1), turn(1)],
    seen = ms => ms > after && sunUp(place, ms) > 4;
  return seen(from) ? { ms: from, ends: false, from, to } : seen(to) ? { ms: to, ends: true, from, to } : null;
}

// --- In words -----------------------------------------------------------------------------------------------------------------------

/** What so much light is like, from the darkest to the brightest: [from so many lux, words]. */
export const LIKE = [
  [0, 'Hardly any light'],
  [0.05, 'About as light as under the full Moon'],
  [0.45, 'A few times as light as under the full Moon'],
  [4, 'Enough light to read by'],
  [30, 'As light as a cloudy evening at sunset'],
  [100, 'As light as by day under the darkest storm clouds'],
  [300, 'As light as at sunset on a clear day'],
  [800, 'As light as on an overcast day'],
];
export const likeOf = lux => LIKE.findLast(([from]) => lux >= from)[1];
/**
 * How far it turns the night into day on the picture, from 0 to 1. Eyes go by how many times brighter something is, so this does too. It stays
 * well below a day even for Jupiter: next to a disk as bright as sunlit clouds, the air it lights up is more than a hundred times darker.
 */
export const dayByNight = lux => 0.56 * clamp(Math.log10(Math.max(lux, 1e-3) / 0.6) / Math.log10(5e4 / 0.6)) ** 1.35;
