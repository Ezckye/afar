// How high the night is. Night is the shadow of the Earth, and whoever goes straight up from a dark city comes to its edge sooner or later: there the Sun rises.
//
// "Rises" means the same here as in any almanac: the first bit of the Sun could be seen over a clear horizon. The air helps with that, because it bends light around the Earth. On the ground
// it lifts the Sun by 34 minutes of arc. Up in space it does so twice, once on the way in and once on the way out. So in December the first red ray gets to somebody over Shanghai thousands of
// kilometres before the Sun itself has cleared the edge of the Earth.
//
// Everything is worked out in axes that turn with the Earth, in km. The Earth is as flat as it really is: over a city at 45 degrees that makes a difference of a few hundred kilometres.
import { EARTH_F, EARTH_R, SUN_R, earth, earthTurn, ground } from './astro.js';
import { DEG, RAD, apply, clamp, dot, len, lerp, mul, smooth, sub, transpose, unit } from './math.js';
import { num } from './words.js';

const MIN = 6e4,
  HOUR = 36e5,
  DAY = 864e5;
/** How far the air bends a ray that comes in along the ground, in degrees, and how many km up it is before there is only a third of the air left. */
const BENT = 34 / 60,
  THIN = 8;
/** Beyond this there is no night anywhere: the Sun looks larger than the Earth from there. */
export const TIP = 1.6e6;

/** The share of a bell curve that lies within x of its middle, to seven digits (Abramowitz and Stegun 7.1.26). */
function erf(x) {
  const t = 1 / (1 + 0.3275911 * x);
  return 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
}
/** How far the air has bent a ray that touched the ground somewhere behind the horizon, by the time it gets to somebody `h` km up, in degrees. */
export const bentAt = h => BENT * (1 + erf(Math.sqrt(Math.max(h, 0) / THIN)));
/** How much slower light is in the air at a height than in empty space. */
export const slowed = h => 1 + 2.8e-4 * Math.exp(-Math.max(h, 0) / THIN);
/** How far below the horizontal the edge of the Earth is, for somebody `h` km up: if there were no air, and as one sees it. The air lifts it a little, as it does with everything that is low. */
export const dipAt = h => Math.acos(EARTH_R / (EARTH_R + Math.max(h, 0))) * DEG;
export const seenAt = h => Math.acos((EARTH_R * slowed(0)) / ((EARTH_R + Math.max(h, 0)) * slowed(h))) * DEG;

// --- Over the edge -------------------------------------------------------------------------------------------------------------------------------
const STRETCH = 1 / (1 - EARTH_F), // so much longer along its axis, the Earth would be a ball
  round = v => [v[0], v[1], v[2] * STRETCH];
/** The way from the middle of the Earth to the Sun, in km, in axes that turn with the Earth. */
export const sunFixed = ms => apply(transpose(earthTurn(ms)), mul(earth(ms), -1));
/** How far the middle of the Sun stands over the edge of the Earth, as somebody at `p` would measure it if there were no air: { over, half }, in degrees. `half` is half of its width. */
export function overEdge(p, sun) {
  const to = sub(sun, p),
    away = len(to),
    s = mul(to, 1 / away),
    down = mul(p, -1 / len(p)),
    along = dot(s, down),
    aside = sub(s, mul(down, along)),
    side = len(aside) > 1e-9 ? unit(aside) : unit([-down[1], down[0], 1e-9]), // right behind the Earth, any side will do
    // Turn away from straight down until the ray only just touches the Earth.
    P = round(p),
    C = round(down),
    E = round(side),
    pe = dot(P, E),
    a = dot(P, P) * dot(E, E) - pe * pe - EARTH_R ** 2 * dot(E, E),
    b = -(EARTH_R ** 2) * dot(C, E),
    c = -(EARTH_R ** 2) * dot(C, C),
    edge = Math.atan2(-c, b + Math.sqrt(Math.max(0, b * b - a * c)));
  return { over: (Math.atan2(len(aside), along) - edge) * DEG, half: Math.asin(SUN_R / away) * DEG };
}
/** How much is missing until the first ray of the Sun gets there, in degrees. Above 0 it is up. `h` is how high that is over the ground. */
export function missing(p, sun, h) {
  const { over, half } = overEdge(p, sun);
  return over + half + bentAt(h) + seenAt(h) - dipAt(h);
}
/** The same until all of the Sun stands clear of the Earth. */
const uncovered = (p, sun) => {
  const { over, half } = overEdge(p, sun);
  return over - half;
};

/** The lowest height at which `isUp` is true, in km: 0 if it is so on the ground, and Infinity if it is nowhere up to the tip of the shadow. */
function lowest(isUp) {
  if (isUp(0)) return 0;
  let [a, b] = [Math.log(1e-4), Math.log(TIP)];
  if (!isUp(TIP)) return Infinity;
  for (let i = 0; i < 44; i++) {
    const mid = (a + b) / 2;
    if (isUp(Math.exp(mid))) b = mid;
    else a = mid;
  }
  return Math.exp(b);
}
/** How far up the night goes over a place, in km: 0 by day. That is where the first ray of the Sun gets to. */
export function heightAt(place, ms, sun = sunFixed(ms)) {
  return lowest(h => missing(ground(place.lat, place.lon, h), sun, h) >= 0);
}
/** Where the first bit of the Sun itself comes over the edge of the Earth. Below that, all light has come around it through the air. */
export function peekAt(place, ms, sun = sunFixed(ms)) {
  return lowest(h => {
    const { over, half } = overEdge(ground(place.lat, place.lon, h), sun);
    return over + half >= 0;
  });
}
/** Where all of the Sun is up. Infinity over the place that lies right opposite the Sun: from there, the Earth never lets go of the middle of it. */
export function clearAt(place, ms, sun = sunFixed(ms)) {
  return lowest(h => uncovered(ground(place.lat, place.lon, h), sun) >= 0);
}
/** Is something in the shadow of the Earth? `p` is where it is, in km from the middle of the Earth, in axes that turn with it. */
export const inShade = (p, sun) => missing(p, sun, len(p) - 6371) < 0;

// --- A whole night -------------------------------------------------------------------------------------------------------------------------------
/** How far the Sun is over the horizon at a height over a place, first ray and all, in degrees: below 0 it is night up there. */
const upThere = (place, h, ms) => missing(ground(place.lat, place.lon, h), sunFixed(ms), h);
/** The moment between two others, one before and one after, at which something changes from `was`. */
function turning(when, a, b, was) {
  for (let i = 0; i < 24; i++) {
    const mid = (a + b) / 2;
    if (when(mid) === was) a = mid;
    else b = mid;
  }
  return (a + b) / 2;
}
/** The middle of the night nearest to a moment, when the Sun is on the other side of the Earth. Good to a few seconds, and quick. */
export function midnightAt(place, near) {
  for (let i = 0; i < 2; i++) {
    const [x, y] = sunFixed(near),
      off = ((Math.atan2(y, x) * DEG - place.lon - 180) % 360 + 540) % 360 - 180; // the Sun goes west, by 15 degrees an hour
    near += (off / 15) * HOUR;
  }
  return near;
}
/** When the Sun is lowest in the night around such a middle: that is a little earlier or later, because the seasons go on. */
function deepest(place, middle) {
  const low = ms => upThere(place, 0, ms);
  let [best, step] = [middle, 5 * MIN];
  while (step > 500) {
    const next = [best - step, best + step].find(t => low(t) < low(best) && Math.abs(t - middle) < 3 * HOUR);
    if (next) best = next;
    else step /= 2;
  }
  return best;
}
/**
 * The night that is on over a place, or the next one: { from, to, mid, high, clear }. `mid` is when it goes up the highest, and `high` how far that is. Where the Sun stays down all day
 * long, `always` is set, and the night runs from noon to noon. Null if there is none in the next day or two: the Sun doesn't set there.
 */
export function nightOver(place, now) {
  // The last midnight, the next one, and the one after that.
  for (let near = midnightAt(place, now - DAY / 2); near < now + 1.6 * DAY; near = midnightAt(place, near + DAY)) {
    const mid = deepest(place, near);
    if (upThere(place, 0, mid) >= 0) continue;
    const dark = t => upThere(place, 0, t) < 0,
      edge = way => {
        let t = mid;
        while (dark(t) && Math.abs(t - mid) < DAY / 2) t += way * 10 * MIN;
        return Math.abs(t - mid) >= DAY / 2 ? null : turning(dark, t - way * 10 * MIN, t, true);
      },
      [from, to] = [edge(-1), edge(1)];
    if ((to ?? mid + DAY / 2) < now) continue;
    return { from: from ?? mid - DAY / 2, to: to ?? mid + DAY / 2, mid, high: heightAt(place, mid), clear: clearAt(place, mid), always: from === null && to === null };
  }
  return null;
}
/** From when to when the night goes up beyond a height: { from, to }, or null if it doesn't get there. */
export function above(place, night, h) {
  const dark = t => upThere(place, h, t) < 0;
  if (!dark(night.mid)) return null;
  const edge = (end, way) => {
    // On an evening in winter it may already be dark up there before the Sun sets down here: in the shade of the pole. So look a little beyond.
    let t = night.mid;
    while (dark(t) && Math.abs(t - night.mid) < DAY / 2) t += way * 10 * MIN;
    return Math.abs(t - night.mid) >= DAY / 2 ? end : turning(dark, t - way * 10 * MIN, t, true);
  };
  return { from: edge(night.from, -1), to: edge(night.to, 1) };
}
/** How fast the edge of the night goes up, in km an hour. Below 0 it comes down. */
export function climbAt(place, ms) {
  const [a, b] = [heightAt(place, ms - MIN / 2), heightAt(place, ms + MIN / 2)];
  return a && b && Number.isFinite(a + b) ? ((b - a) * HOUR) / MIN : 0;
}
/** The place that lies right opposite the Sun. Straight up from there, the night is as high as it gets: { lat, lon }. */
export function opposite(ms) {
  const [x, y, z] = mul(unit(sunFixed(ms)), -1);
  return { lat: Math.asin(clamp(z, -1, 1)) * DEG, lon: Math.atan2(y, x) * DEG };
}

// --- A whole year --------------------------------------------------------------------------------------------------------------------------------
/** Every night of the year that begins at a moment: how high it goes at midnight, in km. 0 means that the Sun stays up. */
export function yearOf(place, from) {
  const nights = [];
  let ms = midnightAt(place, from + DAY / 2);
  for (let i = 0; i < 365; i++) {
    nights.push({ ms, high: heightAt(place, ms) });
    ms = midnightAt(place, ms + DAY);
  }
  return nights;
}
/** The lowest and the highest of them, and how many there are without any night at all. */
export function endsOf(nights) {
  const dark = nights.filter(n => n.high > 0),
    by = (a, b) => a.high - b.high;
  return { lowest: [...dark].sort(by)[0], highest: [...dark].sort(by).at(-1), without: nights.length - dark.length };
}

// --- The Sun through the air ----------------------------------------------------------------------------------------------------------------------
/** How much red, green and blue light the air takes away on a path straight up, as in gl/earth.js, and how much air there is along the ground, out to space on one side. */
const TAKEN = [0.0464 + 0.01, 0.108 + 0.028, 0.265 + 0.0013],
  HAZE = 0.04, // dust and mist, but only in the lowest km
  ALONG = 38;
/** A ray from far away that would pass `x` km over the ground without the air: how high it passes with it. Below 1.8 km it ends on the ground. */
function passing(x) {
  const most = EARTH_R * (slowed(0) - 1);
  let z = Math.max(0, x - most);
  for (let i = 0; i < 4; i++) {
    const more = most * Math.exp(-z / THIN);
    z -= (z + more - x) / (1 - more / THIN);
  }
  return Math.max(0, z);
}
/**
 * What the air does to a ray that passes `z` km over the ground on its way to somebody `h` km up: { bent, left }. `bent` is in degrees, and `left` how much of its red, green and blue
 * gets there. With `rising` it comes from above the horizontal, so it has never been lower than that somebody.
 */
export function rayPast(z, h, rising = false) {
  const share = (rising ? -1 : 1) * erf(Math.sqrt(Math.max(h - z, 0) / THIN)),
    thin = Math.exp(-Math.max(z, 0) / THIN) * (1 + share);
  return { bent: BENT * thin, left: TAKEN.map(t => Math.exp(-(t * ALONG * thin + HAZE * ALONG * thin * Math.exp(-Math.max(z, 0) / 1.5)))) };
}
/**
 * What somebody `h` km up gets to see of the Sun: { light, down }. `light` is how much of its red, green and blue gets there, from 0 to 1, and `down` how far below the horizontal the middle of
 * that light is seen, in degrees. `under` is how far the middle of the Sun itself stands below the horizontal there, and `half` how far it is from there to its edge.
 */
export function sunFrom(h, under, half = 0.267) {
  const r = (EARTH_R + h) * slowed(h),
    edge = 90 - seenAt(h), // this and all below is counted from straight down
    sun = 90 - under,
    sum = [0, 0, 0],
    first = Math.max(edge, sun - half), // the air bends light by no more than 1.2 degrees, so all of it is seen between these two
    most = Math.max(first, sun + half) + 1.3,
    n = 260;
  let where = 0;
  // Go up from the edge of the Earth, in steps that are small where the air is, and see what part of the Sun each ray comes from.
  let last = first;
  for (let i = 1; i <= n; i++) {
    const to = first + (most - first) * (i / n) ** (first > edge ? 1 : 4),
      at = (last + to) / 2,
      wide = to - last,
      rising = at > 90,
      z = rising ? h : passing(r * Math.sin(at * RAD) - EARTH_R),
      { bent, left } = rayPast(z, h, rising),
      from = (at - bent) * RAD,
      cos = (Math.cos(half * RAD) - Math.cos(from) * Math.cos(sun * RAD)) / Math.max(1e-12, Math.sin(from) * Math.sin(sun * RAD)),
      across = cos >= 1 ? 0 : 2 * Math.acos(Math.max(cos, -1)) * Math.sin(at * RAD) * DEG;
    for (let k = 0; k < 3; k++) sum[k] += left[k] * across * wide;
    where += left[0] * across * wide * at;
    last = to;
  }
  return { light: sum.map(v => Math.min(1, v / (Math.PI * half * half))), down: 90 - (sum[0] ? where / sum[0] : edge) };
}

// --- The way up ---------------------------------------------------------------------------------------------------------------------------------
/** Nights that are lower than this, in km, are not worth a ride: any hill would do. */
export const LEAST = 0.5;
/** The ride begins here, in km: as high as the tallest houses. */
export const LOW = 0.3;
/** How many seconds it takes to go ten times higher, by how high we are: there is little to see at first, and a lot between the first satellites and the last. */
const SLOW = [[LOW, 2.8], [3, 2.9], [11, 3.8], [100, 4.4], [300, 5.6], [2000, 6], [2e4, 6], [6e4, 4], [2e6, 4]]; // prettier-ignore
/**
 * The ride straight up: { seconds, end, at(t) } with the height in km for a time in seconds. It slows down for the sunrise, which takes `rise` seconds from the first ray to the whole Sun,
 * and comes to rest a little higher.
 */
export function rideTo(high, clear, rise = 7) {
  const last = Number.isFinite(clear) ? clear * (clear / high) ** 0.45 : high * 1.18,
    whole = Number.isFinite(clear) ? clear : high * 1.12,
    n = 900,
    logs = [Math.log10(LOW), Math.log10(last)],
    span = Math.max(1e-6, Math.log10(whole / high)),
    pace = l => {
      const h = 10 ** l,
        i = Math.max(1, SLOW.findIndex(([to]) => to >= h)),
        [a, b] = [SLOW[i - 1], SLOW[i]],
        usual = lerp(a[1], b[1], clamp((l - Math.log10(a[0])) / Math.log10(b[0] / a[0]))),
        near = smooth(-1.1, 0, (l - Math.log10(high)) / span); // from a little before the first ray on
      return Math.exp(lerp(Math.log(usual), Math.log(rise / span), near));
    },
    times = [0];
  for (let i = 1; i <= n; i++) times.push(times[i - 1] + ((logs[1] - logs[0]) / n) * pace(lerp(logs[0], logs[1], (i - 0.5) / n)));
  // Off gently, and to a stop gently: the first and the last bit take twice as long.
  const soft = [1.6, 2.6],
    moving = times[n],
    seconds = moving + soft[0] + soft[1],
    passed = t => (t < 2 * soft[0] ? (t * t) / (4 * soft[0]) : t > seconds - 2 * soft[1] ? moving - (seconds - t) ** 2 / (4 * soft[1]) : t - soft[0]);
  return {
    seconds,
    end: last,
    at(t) {
      const by = clamp(passed(clamp(t, 0, seconds)), 0, moving);
      let [a, b] = [0, n];
      while (b - a > 1) {
        const mid = (a + b) >> 1;
        if (times[mid] <= by) a = mid;
        else b = mid;
      }
      return 10 ** lerp(logs[0], logs[1], (a + (by - times[a]) / (times[b] - times[a])) / n);
    },
    /** And how many seconds it takes to get to a height. */
    when(h) {
      let [a, b] = [0, seconds];
      for (let i = 0; i < 40; i++) this.at((a + b) / 2) < h ? (a = (a + b) / 2) : (b = (a + b) / 2);
      return (a + b) / 2;
    },
  };
}

/** Where a height is on the way from the start of the ride to its end, from 0 to 1, and back. Ten times as high is always equally far. */
export const shareOf = (h, end) => clamp(Math.log(h / LOW) / Math.log(end / LOW));
export const heightOf = (share, end) => LOW * (end / LOW) ** share;

// --- What is up there ---------------------------------------------------------------------------------------------------------------------------
/** A height in words, by the same rounding everywhere. */
export const tall = h => (h < 1 ? `${num(h * 1000)} m` : `${num(h)} km`);
/** What one passes on the way up, by its height in km. Those that are `aside` are also on the line that one sees from the side. */
export const FLOORS = [
  { key: 'tower', h: 0.828, name: 'Burj Khalifa' },
  { key: 'planes', h: 11, name: 'Planes' },
  { key: 'jump', h: 41.4, name: 'Alan Eustace’s jump' },
  { key: 'clouds', h: 82, name: 'Highest clouds' },
  { key: 'space', h: 100, name: 'Space begins', aside: true },
  { key: 'station', h: 424, name: 'Space station', aside: true },
  { key: 'low', h: 2000, name: 'End of the low orbits', aside: true },
  { key: 'radius', h: 6371, name: 'The Earth’s radius' },
  { key: 'gps', h: 20200, name: 'GPS', aside: true },
  { key: 'tv', h: 35786, name: 'TV satellites', aside: true },
  { key: 'quarter', h: 96100, name: 'A quarter of the way to the Moon', aside: true },
  { key: 'half', h: 192200, name: 'Halfway to the Moon', aside: true },
];
/** The ones that the card tells the hours of: when it gets dark up there, and when light. */
export const HOURS = ['planes', 'clouds', 'station', 'gps', 'tv'];
/** When it gets dark up there in a night, and when light: { key, name, h, from, to } for each, with null for both where the Sun never sets that night. */
export const hoursOf = (place, night) => HOURS.map(key => FLOORS.find(f => f.key === key)).map(({ key, name, h }) => ({ key, name, h, ...(above(place, night, h) ?? { from: null, to: null }) }));
/** How high satellites fly on average, in km, from the lowest to the highest. `turns` is how often each of them goes around in a day. */
export const heightsOf = turns => Float64Array.from(turns, n => Math.cbrt(398600.4418 / ((n * 2 * Math.PI) / 86400) ** 2) - 6371).sort();
/** How many of them are lower than that. */
export function below(heights, h) {
  let [a, b] = [0, heights.length];
  while (a < b) {
    const mid = (a + b) >> 1;
    if (heights[mid] < h) a = mid + 1;
    else b = mid;
  }
  return a;
}

// --- The view from the side ---------------------------------------------------------------------------------------------------------------------
/** How wide the camera's view is from there, in degrees. */
export const SIDE = 42;
/** Where to stand to see a night that is so high: { mid, dist, top }, all in km. The camera looks at a point `mid` over the ground, and the line goes up to `top`. `fov` is that of the camera. */
export function frameFor(high, fov = SIDE) {
  const top = Math.max(450, Math.min(high, 3e5) * 1.45),
    foot = -Math.min(1.3 * EARTH_R, 0.45 * top), // a piece of the ground, or all of the Earth
    half = (top - foot) / 2;
  return { mid: (top + foot) / 2, dist: half / Math.tan((fov / 2) * RAD) / 0.86, top: top * 1.02 };
}

/**
 * How fast to let a whole night go by: { seconds, rate(ms) }, with the rate in seconds of that night per second. The camera backs off as the night grows, and needs time for that. So it takes
 * `least` seconds, and longer where the shadow shoots up.
 */
export function paceOf(place, { from, to }, least = 24) {
  const n = 480,
    step = (to - from) / n,
    far = ms => Math.log(frameFor(heightAt(place, ms)).dist),
    costs = [];
  let last = far(from),
    seconds = 0;
  for (let i = 1; i <= n; i++) {
    const next = far(from + i * step);
    costs.push(Math.max(least / n, Math.abs(next - last) / 0.9));
    seconds += costs[i - 1];
    last = next;
  }
  return { seconds, rate: ms => step / 1000 / costs[clamp(Math.floor((ms - from) / step), 0, n - 1)] };
}

// --- Addresses ----------------------------------------------------------------------------------------------------------------------------------
/** Which night that is, whether to go up through it, and how high, if the ride is to stand still there. Null if it makes no sense. */
export function readUmbra(text = '') {
  const out = { which: 'now', ride: false, at: null };
  for (const part of text.split('/').filter(Boolean)) {
    const km = /^(\d+(?:\.\d+)?)km$/.exec(part);
    if (part === 'lowest' || part === 'highest') out.which = part;
    else if (part === 'ride') out.ride = true;
    else if (km && out.ride) out.at = Math.min(Math.max(+km[1], LOW), TIP);
    else return null;
  }
  return out;
}
export const umbraWhat = ({ which = 'now', ride = false, at = null }) => [which !== 'now' && which, ride && 'ride', ride && at !== null && `${+at.toPrecision(3)}km`].filter(Boolean).join('/');
