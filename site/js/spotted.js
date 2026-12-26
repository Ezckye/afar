// Who could have found us? Most planets of other stars were found because they pass in front of their star and take away a little of its light. The Earth does that too, for whoever is in line with it and the Sun. Seen from here, those are
// in a spot right opposite to the Sun, and as wide as the Sun. In a year that spot goes once around the sky and leaves a strip of half a degree. Every star in that strip has a day of its own on which it could find us.
//
// Three things are easily forgotten. Light is on its way for years, and stars move on in the meantime, so one has to aim at where they will be. The plane in which the Earth goes around the Sun tilts by 47 seconds of arc in a century, and
// the strip tilts with it. And what they see out there is never the Earth of today.
//
// Everything here is plain calculation. scene/spotted.js draws it, and app/spotted.js runs the page.
import { AU, DAY, MOON_R, PLANETS, SUN_R, earth, moon, planet } from './astro.js';
import { through } from './loose.js';
import { noonOf } from './suns.js';
import { RAD, TAU, add, clamp, cross, dot, fromSky, mul, sub, unit } from './math.js';

/** A year in ms, and the noon from which years are counted here. */
export const YEAR = 365.25 * DAY,
  START = Date.UTC(2000, 0, 1, 12);
/** The year as a number that goes on with the days, like 2026.98, and back. */
export const yearOf = ms => 2000 + (ms - START) / YEAR;
export const momentOf = year => START + (year - 2000) * YEAR;
/** Half the width of the Sun in our sky, in radians. The spot is as wide as the Sun, and so is the strip. */
export const HALF = Math.asin(SUN_R / AU);
/** How large the Earth and the Moon are, in halves of the Sun's width. */
export const SIZES = { earth: 6371 / SUN_R, moon: MOON_R / SUN_R };
/** All of the Earth is in front of the Sun as long as it is no farther than this from the Sun's middle. */
export const WHOLE = 1 - SIZES.earth;

// --- The plane in which the Earth goes around ----------------------------------------------------------------------------------------------------------
/**
 * Which way is up from it, in the axes of astro.js: Vondrák, Capitaine and Wallace, "New precession expressions, valid for long time intervals" (2011, with the correction of 2012). The planets pull at it, and so it sways over tens of
 * thousands of years. The numbers are seconds of arc, as in ltpecl.c of ERFA (https://github.com/liberfa/erfa): what grows with the centuries, and what comes back after so many of them.
 */
const GROWS = [
    [5851.607687, -0.1189, -0.00028913, 1.01e-7],
    [-1600.8863, 1.1689818, -2e-7, -4.37e-7],
  ],
  SWAYS = [
    [708.15, -5486.751211, -684.66156, 667.66673, -5523.863691],
    [2309, -17.127623, 2446.28388, -2354.886252, -549.74745],
    [1620, -617.517403, 399.671049, -428.152441, -310.998056],
    [492.2, 413.44294, -356.652376, 376.202861, 421.535876],
    [1183, 78.614193, -186.387003, 184.778874, -36.776172],
    [622, -180.732815, -316.80007, 335.321713, -145.278396],
    [882, -87.676083, 198.296701, -185.138669, -34.74445],
    [547, 46.140315, 101.135679, -120.97283, 22.885731],
  ],
  SECOND = Math.PI / 648000,
  LEANS = 84381.406 * SECOND; // the axis of the Earth in the year 2000
export function poleAt(year) {
  const t = (year - 2000) / 100;
  let [p, q] = GROWS.map(([a, b, c, d]) => a + t * (b + t * (c + t * d)));
  for (const [round, pc, qc, ps, qs] of SWAYS) {
    const a = (TAU * t) / round;
    p += Math.cos(a) * pc + Math.sin(a) * ps;
    q += Math.cos(a) * qc + Math.sin(a) * qs;
  }
  p *= SECOND;
  q *= SECOND;
  const z = Math.sqrt(1 - p * p - q * q),
    [s, c] = [Math.sin(LEANS), Math.cos(LEANS)];
  return [p, -q * c - z * s, -q * s + z * c];
}

/** The axes of the plane in which the Earth goes around: x to where the Sun stands when spring begins, z straight up from it. */
export function planeAt(year) {
  const z = poleAt(year),
    x = unit(sub([1, 0, 0], mul(z, z[0])));
  return { x, y: cross(z, x), z };
}
/** How far around that is, in turns, from 0 to 1. */
export const turnOf = (p, { x, y }) => mod(Math.atan2(dot(p, y), dot(p, x)) / TAU);
const mod = x => x - Math.floor(x);

// --- Who is in the strip ---------------------------------------------------------------------------------------------------------------------------------
/**
 * Where to send light that leaves in a year so that it meets a star. `dir` is where we saw the star in 2000, `ly` how many light-years away it is, and `way` how it moves, in light-years a year. We see it where it was `ly` years ago, and
 * our light is on its way for as long again. So it will be where we are going to see it after twice that time.
 */
export const aimAt = ({ dir, ly, way }, year) => (ly && way ? unit(add(mul(dir, ly), mul(way, year - 2000 + 2 * ly))) : dir);
/**
 * How far the Earth is from the Sun when it stands in that direction, in km. It comes closest in January, and then the Sun looks 3 percent larger than in July, and the strip is that much wider. The path from "Approximate Positions of the
 * Planets" of JPL.
 */
function farAt(dir, plane, year) {
  const t = (year - 2000) / 100,
    long = 0.01671123 - 0.00004392 * t, // how stretched the path is
    from = (102.93768193 + 0.32327364 * t) * RAD; // where it is closest
  return (1.00000261 * AU * (1 - long * long)) / (1 + long * Math.cos(turnOf(dir, plane) * TAU - from));
}
/** How far above the middle of the strip a star is, in halves of its width, for light that leaves in that year. */
export function offAt(star, year) {
  const dir = aimAt(star, year),
    plane = planeAt(year),
    up = clamp(dot(dir, plane.z), -1, 1);
  return Math.asin(up) / Math.asin(SUN_R / farAt(dir, plane, year));
}
/** Whether light that leaves in that year shows the whole Earth in front of the Sun, once it gets there. */
export const seesUs = (star, year) => Math.abs(offAt(star, year)) < WHOLE;
/** Stars go on in a straight line, and the strip sways. So far back and ahead both of that is good for the date. */
const EVER = [-5000, 9000];
/** From when to when light leaves us that shows it there: { from, to, now }, as years. Of several such times, the one closest to `year` counts. An end that is farther off than anybody can say is null. The answer is null if there is none. */
export function spanOf(star, year) {
  const step = 10,
    found = [];
  let was = seesUs(star, EVER[0]),
    from = null;
  for (let y = EVER[0] + step; y <= EVER[1]; y += step) {
    const now = seesUs(star, y);
    if (now === was) continue;
    let [a, b] = [y - step, y];
    for (let k = 0; k < 14; k++) {
      const middle = (a + b) / 2;
      if (seesUs(star, middle) === was) a = middle;
      else b = middle;
    }
    if (now) from = b;
    else found.push({ from, to: b });
    was = now;
  }
  if (was) found.push({ from, to: null });
  const off = ({ from, to }) => Math.max(0, (from ?? -Infinity) - year, year - (to ?? Infinity)),
    best = found.sort((a, b) => off(a) - off(b))[0];
  return best ? { ...best, now: off(best) === 0 } : null;
}

// --- Its day ---------------------------------------------------------------------------------------------------------------------------------------------
/** Where a body is for somebody in that direction, next to the middle of the Sun: [to the right, up], in halves of the Sun's width. The north of the Earth's path is at the top, so the Earth goes from left to right. */
export function besideSun(at, dir, pole) {
  const right = unit(cross(pole, dir)),
    up = cross(dir, right);
  return [dot(at, right) / SUN_R, dot(at, up) / SUN_R];
}
const placeOf = { earth, moon };
/**
 * The next time after `from` at which the Earth passes in front of the Sun for a star: { ms, by, hours, enters, leaves, dir, pole }. `ms` is when the light passes the Earth, not when it gets there. `by` is how far above the middle of the Sun it
 * goes, in halves of the Sun's width, and may be too far for it to touch the Sun at all. Then `hours` is 0.
 */
export function crossingOf(star, from) {
  let ms = from;
  const aims = at => {
      const year = yearOf(at),
        pole = poleAt(year),
        dir = aimAt(star, year);
      return { pole, dir, side: unit(cross(pole, dir)) };
    },
    ahead = at => {
      const { dir, side } = aims(at),
        e = earth(at);
      return Math.atan2(-dot(e, side), dot(e, dir)); // the angle that the Earth still has to go
    };
  const first = ahead(ms);
  ms += ((first < 0 ? first + TAU : first) / TAU) * YEAR;
  for (let k = 0; k < 6; k++) ms += (ahead(ms) / TAU) * YEAR;
  if (ms < from) return crossingOf(star, from + 0.02 * YEAR);
  const { dir, pole } = aims(ms),
    [, by] = besideSun(earth(ms), dir, pole),
    [a, b] = [-1, 1].map(k => besideSun(earth(ms + (k * DAY) / 8), dir, pole)),
    speed = Math.hypot(b[0] - a[0], b[1] - a[1]) / 6, // in an hour
    reach = 1 + SIZES.earth,
    hours = Math.abs(by) < reach ? (2 * Math.sqrt(reach ** 2 - by ** 2)) / speed : 0;
  return { ms, by, hours, enters: ms - hours * 18e5, leaves: ms + hours * 18e5, dir, pole };
}
/** Where the Earth or the Moon is in front of the Sun during that crossing. */
export const inFront = (key, { dir, pole }, ms) => besideSun(placeOf[key](ms), dir, pole);

/** The edge of the Sun is less bright than its middle: `1 - 0.6 * (1 - cos)` is a good match for what eyes see (Allen's Astrophysical Quantities). */
const LIMB = 0.6;
/** Which share of the Sun's light a dark ball of size `k` takes away, so far from the middle of the Sun. */
export function missing(far, k) {
  const s = clamp((far - 1) / k, -1, 1), // the edge of the Sun is almost straight behind something so small
    covers = (Math.acos(s) - s * Math.sqrt(1 - s * s)) / Math.PI,
    level = Math.sqrt(1 - Math.min(far, 1) ** 2);
  return (k * k * covers * (1 - LIMB * (1 - level))) / (1 - LIMB / 3);
}
/** How much of it is missing at a moment of a crossing, with the Moon. */
export const missingAt = (crossing, ms) => ['earth', 'moon'].reduce((sum, key) => sum + missing(Math.hypot(...inFront(key, crossing, ms)), SIZES[key]), 0);

/** So many days the planets take for one round. */
const ROUNDS = { mercury: 87.969, venus: 224.701, earth: 365.256, mars: 686.98, jupiter: 4332.6, saturn: 10759, uranus: 30685, neptune: 60189 };
/** Which planets of ours pass in front of the Sun for somebody in that direction, by the paths that they are on now. */
export function crossersFrom(dir, ms) {
  return Object.entries(ROUNDS)
    .filter(([key, days]) => {
      // Look along one round for where it comes closest to that direction, and then more closely around there.
      let [best, at] = [-2, ms],
        step = (days * DAY) / 90;
      const look = t => {
        const near = dot(unit(planet(key, t)), dir);
        if (near > best) [best, at] = [near, t];
      };
      for (let k = 0; k < 90; k++) look(ms + k * step);
      for (let k = 0; k < 14; k++) {
        const middle = at;
        for (const s of [-0.5, 0.5]) look(middle + s * step);
        step *= 0.62;
      }
      const p = planet(key, at),
        off = Math.sqrt(Math.max(0, dot(p, p) - dot(p, dir) ** 2));
      return off < SUN_R - PLANETS[key].r;
    })
    .map(([key]) => key);
}

/**
 * Stars with planets that are too faint for the map of the stars: right ascension and declination in degrees, how far they get in a year to the east and to the north, in thousandths of a second of arc, how many light-years away they are, how
 * bright they look, their size and heat, in Suns and in kelvin, and how many planets are known. Places of 2016, motions and distances of the first two are Gaia's, by way of the list of Kaltenegger and Faherty (2021), and the rest comes from
 * NASA's Exoplanet Archive.
 */
const HOSTS = {
  'K2-240': [227.8493632, -17.8754537, -53.558, -52.391, 238.24, 13.37, 0.54, 3810, 2],
  'K2-155': [65.4696439, 21.3532526, 200.181, -76.775, 237.87, 12.77, 0.58, 4258, 3],
  'TOI-5082': [106.56958, 22.683148, 0, 0, 140.71, 8.25, 0.93, 5670, 1],
  'WASP-47': [331.20309, -12.019067, 0, 0, 863.6, 11.94, 1.16, 5565, 4],
};
/** The same as stars like all others: { name, dir, ly, way, mag, radius, kelvin, planets }. */
export const hosts = () =>
  Object.entries(HOSTS).map(([name, [ra, dec, east, north, ly, mag, radius, kelvin, planets]]) => {
    const there = fromSky(ra, dec),
      side = unit(cross([0, 0, 1], there)),
      way = mul(add(mul(side, east), mul(cross(there, side), north)), (ly * SECOND) / 1000);
    return { name, dir: unit(sub(mul(there, ly), mul(way, 16))), ly, way, mag, radius, kelvin, planets };
  });

/** A year as exactly as one can know it: "1960", "6500", "the year 900", "900 BC". */
export function roughly(year, now = 2026) {
  const step = Math.abs(year - now) < 300 || Math.abs(year) < 50 ? 10 : 100,
    y = Math.round(year / step) * step || 10;
  return y < 0 ? `${-y} BC` : y < 1000 ? `the year ${y}` : String(y);
}

// --- The film --------------------------------------------------------------------------------------------------------------------------------------------
/** So many seconds each part of it takes: the spot over one's own city, a year of it, the disc that all of those stars lie in, and the view from one of them. */
const PARTS = { spot: 15.5, year: 31.5, disc: 21, there: 22 };
/** The spot waits for each star that is told about: so many seconds, in which it only moves on by so many days. And before the year begins, and after it, it waits as well. */
const HOLD = 1.3,
  WITHIN = 0.5,
  WAITS = [2.2, 1.2];
/** How the year goes by: `marks` are the days on which it waits. Gives { at, when, marks }: the day at a second of the year, the second for a day, and the seconds at which it waits. */
export function paceOf(marks, seconds = PARTS.year) {
  const days = YEAR / DAY,
    stops = [0, ...marks, days],
    ways = stops.slice(1).map((d, i) => Math.max(d - stops[i], 0.1) ** 0.45),
    left = seconds - WAITS[0] - WAITS[1] - HOLD * marks.length,
    each = left / ways.reduce((a, b) => a + b, 0),
    points = [[0, 0], [WAITS[0], 0.02]],
    mids = [];
  let v = WAITS[0];
  marks.forEach((d, i) => {
    v += ways[i] * each;
    points.push([v, d - WITHIN / 2], [v + HOLD, d + WITHIN / 2]);
    mids.push(v + HOLD / 2);
    v += HOLD;
  });
  v += ways.at(-1) * each;
  points.push([v, days - 0.02], [seconds, days]);
  const line = through(points, 0),
    at = x => line(clamp(x, 0, seconds));
  function when(day) {
    let [low, high] = [0, seconds];
    for (let i = 0; i < 40; i++) at((low + high) / 2) < day ? (low = (low + high) / 2) : (high = (low + high) / 2);
    return high;
  }
  return { at, when, marks: mids };
}
/**
 * The film, as { long, parts, year, stages }: how many seconds it lasts, when each of its parts begins, how its year goes by, and what there is to tell: [name, from when on, when there is most to see of it]. `marks` are the stars that it
 * tells about on the way through the year: [name, day].
 */
export function filmOf(marks) {
  const parts = {};
  let long = 0;
  for (const [key, seconds] of Object.entries(PARTS)) {
    parts[key] = long;
    long += seconds;
  }
  const year = paceOf(marks.map(([, day]) => day)),
    { year: y, disc: d, there: t } = parts;
  return {
    long,
    parts,
    year,
    stages: [
      ['midnight', 0, 1.8],
      ['ring', 3.6, 6.6],
      ['inside', 8.2, 10.6],
      ['dims', 12, 14],
      ['moves', y, y + 0.9],
      ...marks.map(([key], i) => [`at ${key}`, y + year.marks[i] - 0.75, y + year.marks[i]]),
      ['round', d - 1.6, d - 0.4],
      ['disc', d + 1.4, d + 5],
      ['groove', d + 6, d + 9],
      ['sweeps', d + 11, d + 13.5],
      ['few', d + 16, d + 18.5],
      ['star', t, t + 4],
      ['faint', t + 5.4, t + 7.4],
      ['dot', t + 9.4, t + 13],
      ['dimmer', t + 14, t + 16.5],
      ['first', t + 18.4, long],
    ],
  };
}
/** Which of the stages it is. */
export const stageAt = ({ stages }, u) => stages.findLast(([, from]) => u >= from - 1e-6)?.[0] ?? stages[0][0];
/** Which of the parts it is. */
export const partAt = ({ parts }, u) => Object.keys(parts).findLast(key => u >= parts[key] - 1e-6) ?? 'spot';
/** The middle of the night over a place, by the Sun: the next one, or one that is not over for longer than two hours. */
export function midnightOf(place, now) {
  const ten = 6e5,
    noon = noonOf(place, Math.floor((now - DAY) / ten) * ten),
    ms = noon + DAY / 2;
  return ms < now - 7.2e6 ? ms + DAY : ms;
}

// --- The disc --------------------------------------------------------------------------------------------------------------------------------------------
/**
 * The light of the crossings goes out from the Sun to all sides of the strip, and to each of them once a year. So at every moment it lies there as one long spiral, with one light-year from turn to turn, like the groove of a record. This says how
 * many years ago the last of it has come by a star.
 */
export const cameBy = (star, ms) => {
  const plane = planeAt(yearOf(ms));
  return mod(turnOf(earth(ms), plane) - turnOf(star.dir, plane) - star.ly);
};

// --- Its address -------------------------------------------------------------------------------------------------------------------------------------------
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'],
  LAST = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** What stands in the address after "seen-from-afar/": one of the parts, a day of the year as [month, day], or the path of a star. */
export function spottedWhat({ part = null, day = null, star = null } = {}) {
  if (day) return `${MONTHS[day[0] - 1]}-${day[1]}`;
  return star ?? (part === 'spot' || part === 'disc' ? part : '');
}
/** And back: { part, day, star }, or null if it says something else. Whether there is such a star only the page knows. */
export function readSpotted(what = '') {
  const page = { part: null, day: null, star: null },
    [one, more] = what.split('/').filter(Boolean),
    [, name, n] = one?.match(/^([a-z]{3})-(\d{1,2})$/) ?? [],
    month = MONTHS.indexOf(name);
  if (more !== undefined) return null;
  if (!one) return page;
  if (month >= 0) return +n >= 1 && +n <= LAST[month] ? { ...page, day: [month + 1, +n] } : null;
  if (one === 'spot' || one === 'disc') return { ...page, part: one };
  return /^[a-z0-9][a-z0-9.+-]{1,40}$/.test(one) ? { ...page, star: one } : null;
}
