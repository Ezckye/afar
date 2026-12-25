// Stars that explode in the sky over the visitor's city: which ones will do that one day, how bright it gets and for how long, when to look, and the ones that people really saw.
//
// Nobody can work out such a light to a tenth. So each kind of explosion here goes the way of one that telescopes have watched for years, moved to the distance of the star: see
// tools/make-bursts.py. Dust on the way is left out.
//
// Brightness counts as astronomers do it, in magnitudes: 5 less is a hundred times the light. The full Moon has -12.7, Venus -4.4, Sirius -1.5, and the faintest stars that one can see
// have 6. An `age` is in days since the explosion, as seen from here: the light has been on its way for hundreds of years by then.
import { earth, lookToward, moon, siderealAt } from './astro.js';
import { DEG, RAD, angle, clamp, fromSky, lerp, mul, sub, toSky, unit } from './math.js';
import { sunHeight } from './place.js';
import { noonOf } from './suns.js';

const HOUR = 36e5,
  DAY = 864e5;
/** How bright the full Moon is, Venus at its best, the brightest star, and the faintest one that an eye can see. */
export const MOON = -12.74,
  VENUS = -4.4,
  SIRIUS = -1.46,
  FAINTEST = 6;
/** By day, a point of light has to be about this bright, and one has to know where to look. Venus is, and the star of 1054 was for 23 days. */
export const BY_DAY = VENUS;

// --- How the light goes --------------------------------------------------------------------------------------------------------------------------
/**
 * The kinds of explosions. `level` is how bright the best of one is from 32.6 light-years, `rows` how many magnitudes it is below that by age, and `colors` how red it is: 0 is white, 1.5
 * orange. The first days of the red giant are an estimate, and so is what comes after the last measurement of each: `measured` is its age.
 */
export const KINDS = {
  /** A red giant. Its light stands almost still for a hundred days, and then falls off a cliff. After SN 1999em, and from day 550 on after SN 1987A, which had faded in the same way until then. */
  giant: {
    level: -17.08,
    measured: 3270,
    rows: [[0.5, 2.2], [1, 1.2], [2, 0.4], [3.5, 0], [7, -0.1], [15, -0.2], [25, -0.15], [40, -0.08], [60, 0.05], [80, 0.1], [95, 0.15], [105, 0.3], [112, 0.5], [118, 0.85], [124, 1.4], [130, 2.15], [137, 2.42], [150, 2.55], [180, 2.88], [200, 3.15], [250, 3.6], [300, 4.05], [350, 4.4], [400, 4.9], [450, 5.5], [500, 6], [550, 6.8], [600, 7.8], [650, 9.3], [700, 10.06], [800, 11.1], [900, 12.57], [1000, 13.1], [1100, 13.69], [1200, 14.14], [1400, 14.72], [1600, 15.19], [2930, 17.57], [3270, 17.81]], // prettier-ignore
    colors: [[1, 0], [4, -0.05], [10, 0.03], [14, 0.11], [20, 0.36], [30, 0.75], [40, 0.86], [50, 1], [80, 1.3], [100, 1.55], [115, 1.73], [130, 1.8], [150, 1.55], [200, 1.27], [300, 1.09], [400, 0.95], [500, 0.65], [700, 0.2]], // prettier-ignore
  },
  /** A blue giant, as the star of 1987 was one. It is smaller, so the light has to get out of a thicker cloud first, and is at its best only after 80 days. */
  blue: {
    level: -16.1,
    measured: 3270,
    rows: [[0.12, 3.4], [0.3, 3.14], [1, 1.92], [2, 1.62], [3, 1.53], [5, 1.49], [7, 1.54], [10, 1.43], [14, 1.33], [20, 1.24], [30, 1.04], [40, 0.76], [50, 0.44], [60, 0.2], [70, 0.06], [80, 0], [90, 0.02], [100, 0.23], [105, 0.42], [110, 0.69], [115, 0.98], [120, 1.2], [130, 1.41], [140, 1.52], [160, 1.73], [180, 1.94], [200, 2.16], [250, 2.64], [300, 3.1], [350, 3.58], [400, 4.07], [450, 4.59], [500, 5.19], [550, 5.99], [600, 6.99], [650, 8.52], [700, 9.25], [800, 10.28], [900, 11.76], [1000, 12.29], [1100, 12.88], [1200, 13.33], [1400, 13.91], [1600, 14.38], [2930, 16.76], [3270, 17]], // prettier-ignore
    colors: [[0.1, 0], [1, 0.07], [3, 0.26], [5, 0.55], [7, 0.81], [10, 1.11], [20, 1.5], [50, 1.63], [110, 1.69], [150, 1.65], [200, 1.51], [300, 1.22], [400, 0.96], [500, 0.78], [600, 0.46], [700, 0.14], [800, 0]], // prettier-ignore
  },
  /** One that has blown away its outer layers before. It is over sooner. After SN 2007gr. */
  bare: {
    level: -17.5,
    measured: 400,
    rows: [[2, 2], [4.5, 0.8], [7, 0.3], [10, 0.06], [14, 0], [18, 0.22], [20, 0.3], [25, 0.66], [30, 1.1], [40, 1.66], [50, 2], [60, 2.16], [80, 2.5], [100, 2.86], [120, 3.15], [150, 3.75], [200, 4.73], [400, 7.6], [900, 14.5]], // prettier-ignore
    colors: [[4, 0.29], [10, 0.53], [20, 0.92], [30, 1.17], [40, 1.28], [50, 1], [80, 0.84], [150, 0.64], [400, 0.5]], // prettier-ignore
  },
  /** A white dwarf that has got too heavy. All of these are about equally bright. After SN 2011fe. */
  dwarf: {
    level: -19.3,
    measured: 1590,
    rows: [[1, 5.7], [2, 4.2], [3, 3.3], [4, 2.7], [5, 2.24], [7, 1.42], [10, 0.68], [14, 0.16], [18, 0], [20, 0], [25, 0.12], [30, 0.39], [40, 0.99], [50, 1.62], [60, 2.1], [70, 2.4], [80, 2.68], [90, 2.93], [100, 3.19], [120, 3.68], [140, 4.14], [160, 4.59], [180, 4.92], [200, 5.32], [250, 6.13], [300, 6.97], [350, 7.85], [400, 8.5], [450, 9.28], [650, 11.26], [900, 13.7], [1040, 14.3], [1240, 15.3], [1590, 16.4]], // prettier-ignore
    colors: [[1, 0.18], [5, 0.08], [10, -0.08], [18, -0.05], [25, 0.14], [30, 0.32], [40, 0.89], [50, 1.15], [60, 1.06], [80, 0.84], [100, 0.56], [130, 0.25], [180, 0]], // prettier-ignore
  },
  /** Not the end of a star. Only the gas on its surface goes off, over and over again. After T Coronae Borealis in 1946, the only star that this is here for, so its `level` is what we see. */
  nova: {
    level: 2,
    measured: 12.3,
    rows: [[0.1, 4], [0.3, 0], [0.6, 0], [3.4, 2], [5.4, 3], [12.4, 6], [25, 7.5]], // prettier-ignore
    colors: [[0.3, 0], [20, 0.5]], // prettier-ignore
  },
  /** What is known of the star of 1054: like Venus while it was seen by day, and gone from the night sky after 642 days. In between, a straight line. */
  guest: { level: -6, measured: 0, rows: [[0, 0], [23, 1.6], [642, 12]], colors: [[0, 0.1], [30, 0.8], [100, 1.2], [300, 0.9]] }, // prettier-ignore
  /** And of the one of 1181: 185 days. */
  weak: { level: 0, measured: 0, rows: [[0, 0], [185, 6]], colors: [[0, 0.9]] },
};
/** The value of a table by its first column, in straight lines. */
function along(rows, x) {
  if (x <= rows[0][0]) return rows[0][1];
  const i = rows.findIndex(([at]) => at >= x);
  if (i < 0) return rows.at(-1)[1];
  const [[a, from], [b, to]] = [rows[i - 1], rows[i]];
  return lerp(from, to, (x - a) / (b - a));
}
/** How bright it is at an age. Before that there is the star itself, or for the old ones nothing that anybody knew of. After the last row it goes on fading like at the end of it. */
export function magAt({ kind, best, before = 9 }, age) {
  const { rows } = KINDS[kind],
    [first] = rows,
    [a, b] = rows.slice(-2);
  if (age <= Math.min(0, first[0])) return first[0] > 0 ? before : lerp(best, before, clamp((first[0] - age) / 3));
  if (age < first[0]) return lerp(before, best + first[1], Math.sqrt(age / first[0]));
  return best + (age > b[0] ? b[1] + ((age - b[0]) * (b[1] - a[1])) / (b[0] - a[0]) : along(rows, age));
}
/** How red it is at an age: see `starColor` in stars.js. */
export const rednessAt = ({ kind }, age) => along(KINDS[kind].colors, Math.max(age, 0));
/** Up to which age it is at least this bright. 0 if it never is. */
export function ageAt(burst, mag) {
  const bright = age => magAt(burst, age) <= mag;
  let [a, b] = [-1, 0];
  for (let age = 0; age < 9000; age = age < 30 ? age + 0.25 : age * 1.01) if (bright(age)) a = age;
  if (a < 0) return 0;
  b = a < 30 ? a + 0.25 : a * 1.01;
  for (let i = 0; i < 20; i++) bright((a + b) / 2) ? (a = (a + b) / 2) : (b = (a + b) / 2);
  return a;
}
/** Its light at the place, in lux, as everything here measures it: the full Moon gives a quarter of one. */
export const luxOf = mag => 0.25 * 10 ** (-0.4 * (mag - MOON));
/** How many full Moons that is. */
export const moonsOf = mag => luxOf(mag) / 0.25;

// --- Stars that are still there ------------------------------------------------------------------------------------------------------------------
/** Best known of those that will explode, with one that never explodes for good. `before` is how bright they are now. */
export const STARS = {
  betelgeuse: { name: 'Betelgeuse', kind: 'giant', hip: 27989, ra: 88.7927, dec: 7.4071, ly: 724, before: 0.45 },
  antares: { name: 'Antares', kind: 'giant', hip: 80763, ra: 247.3517, dec: -26.432, ly: 554, before: 1.06 },
  spica: { name: 'Spica', kind: 'giant', hip: 65474, ra: 201.2986, dec: -11.1612, ly: 250, before: 0.98 },
  rigel: { name: 'Rigel', kind: 'blue', hip: 24436, ra: 78.6345, dec: -8.2015, ly: 863, before: 0.18 },
  regor: { name: 'Regor', kind: 'bare', hip: 39953, ra: 122.3831, dec: -47.3366, ly: 1117, before: 1.75 },
  'ik-pegasi': { name: 'IK Pegasi', kind: 'dwarf', hip: 105860, ra: 321.6111, dec: 19.3756, ly: 151, before: 6.08 },
  't-crb': { name: 'T Coronae Borealis', kind: 'nova', hip: 78322, ra: 239.8757, dec: 25.9202, ly: 2990, before: 9.8 },
};
/** How bright a kind of explosion would be from so many light-years away. */
export const bestFrom = (kind, ly) => (kind === 'nova' ? KINDS.nova.level : KINDS[kind].level + 5 * Math.log10(ly / 32.6156));

/**
 * What is ahead of a star, from what about/stars.js `measure` makes of it: 'yes' if it will explode, 'perhaps', 'no', or null if we know too little. It takes about eight Suns to do that,
 * and heavy stars shine by far the most, so the light tells. The limits were set by stars whose mass is known, see test/burst.test.js. `power` is all of a star's light, next to that of
 * the Sun, and `suns` what we see of it.
 */
export function fateOf({ letter, size, power, suns, hip }) {
  if (hip in KNOWN) return KNOWN[hip];
  if (letter === 'W') return suns === undefined || suns > 1000 ? 'yes' : null; // in the catalog, a star like the Sun is marked as one of these
  if (!power) return null;
  if ('OB'.includes(letter)) return power >= 11000 ? 'yes' : power >= 6000 ? 'perhaps' : 'no';
  if (size === 1 || size === 2) return power >= 20000 ? 'yes' : power >= 7000 && letter !== 'M' ? 'perhaps' : 'no';
  return 'no';
}
/** Where the light alone would say something else than what is known. Achernar has six Suns, and shines so much because it spins so fast. IK Pegasi has a white dwarf at its side. */
const KNOWN = { 7588: 'no', 105860: 'yes', 78322: 'no' };
/** What kind of explosion to show for a star that will explode. The heaviest lose their outer layers before. Most blue ones swell to red giants first, but not those that have swollen already. */
export const kindFor = ({ letter, size, power }) => (letter === 'W' || power > 3e5 ? 'bare' : size === 1 && 'OBA'.includes(letter) ? 'blue' : 'giant');

// --- Those that people saw -----------------------------------------------------------------------------------------------------------------------
/** A moment by the old calendar, which was in use until 1582. */
function old(year, month, day, hour = 0) {
  const a = Math.floor((14 - month) / 12),
    y = year + 4800 - a,
    n = day + Math.floor((153 * (month + 12 * a - 3) + 2) / 5) + 365 * y + Math.floor(y / 4) - 32083;
  return (n - 2440588) * DAY + hour * HOUR;
}
/** A date the way people wrote it then: by the old calendar until 1582. */
export const dayOf = (year, month, day, hour = 0) => (year < 1582 ? old(year, month, day, hour) : Date.UTC(year, month - 1, day) + hour * HOUR);
/** How many days the old calendar was behind the one of today, for a moment before 1582. After that it is 0 here. */
export function behindBy(ms) {
  if (ms >= Date.UTC(1582, 9, 15)) return 0;
  const year = new Date(ms).getUTCFullYear();
  return Math.floor(year / 100) - Math.floor(year / 400) - 2;
}
/**
 * `zero` is when it exploded, or for those of 1054 and 1181 when it was first seen, `first` its age at that time, `there` the place of somebody who saw it, and `ms` when that was. The
 * moments of 1572 and 1604 are those at which the light of SN 2011fe fits best to what people wrote down, and the best brightness as well: see test/burst.test.js. That of 1006 is a guess.
 */
export const SEEN = {
  1006: {
    kind: 'dwarf', best: -7.5, ra: 225.533, dec: -41.95, zero: old(1006, 4, 27), first: 3.9, ms: old(1006, 5, 19, 19.8),
    there: { name: 'Cairo', lat: 30.03, lon: 31.24, tz: 'Africa/Cairo' },
  },
  1054: {
    kind: 'guest', best: -6, ra: 83.633, dec: 22.014, zero: old(1054, 7, 3, 20.1), first: 0, ms: old(1054, 7, 3, 20.1),
    there: { name: 'Kaifeng', lat: 34.8, lon: 114.35, tz: 'Asia/Shanghai' },
  },
  1181: {
    kind: 'weak', best: 0, ra: 13.297, dec: 67.5, zero: old(1181, 8, 6, 14), first: 0, ms: old(1181, 8, 6, 14),
    there: { name: 'Hangzhou', lat: 30.25, lon: 120.17, tz: 'Asia/Shanghai' },
  },
  1572: {
    kind: 'dwarf', best: -3.87, ra: 6.34, dec: 64.14, zero: old(1572, 11, 1), first: 5.5, ms: old(1572, 11, 11, 17),
    there: { name: 'Herrevad', lat: 56.09, lon: 13.24, tz: 'Europe/Stockholm' },
  },
  1604: {
    kind: 'dwarf', best: -2.74, ra: 262.675, dec: -21.483, zero: Date.UTC(1604, 9, 6), first: 3.7, ms: Date.UTC(1604, 9, 17, 17),
    there: { name: 'Prague', lat: 50.09, lon: 14.42, tz: 'Europe/Prague' },
  },
  1987: {
    kind: 'blue', best: 2.96, ra: 83.867, dec: -69.27, zero: Date.UTC(1987, 1, 23, 7, 35), first: 0, ms: Date.UTC(1987, 1, 24, 6),
    there: { name: 'Las Campanas', lat: -29.01, lon: -70.69, tz: 'America/Santiago' },
  },
}; // prettier-ignore
export const YEARS = Object.keys(SEEN);
/** What was written down about how bright they were, as [when, magnitude]: by Tycho Brahe about the star of 1572, and by astronomers in Korea and Europe about that of 1604. */
export const NOTES = {
  1572: [[11, 11, -3], [11, 16, -4], [12, 15, -2.4], [13, 15, -1.4], [15, 2, 0.3], [17, 1, 1.6], [20, 1, 2.5], [23, 1, 4], [23, 15, 4.2], [25, 1, 4.7], [26, 15, 5.3]].map(([m, d, mag]) => [old(1572 + Math.floor((m - 1) / 12), ((m - 1) % 12) + 1, d, 12), mag]), // prettier-ignore
  1604: [[9, 0.9], [10, 0.5], [11, -0.7], [12, -1.5], [15, -2.2], [17, -2.6], [28, -2.95], [36, -2.95], [41, -1.95], [45, -1.7], [47, -1.35], [95, 0.9], [105, 0], [112, 1], [123, 1.2], [146, 2.3], [179, 2.25], [194, 2.25], [203, 2.4], [317, 4.45], [333, 4.45], [348, 4.95], [373, 4.7]].map(([d, mag]) => [Date.UTC(1604, 9, d, 12), mag]), // prettier-ignore
};

/** All that the page needs to know about one of them. `star` is what is known of any other star: { name, hip, ra, dec, ly, before, kind }. */
export function burstOf(key, star = STARS[key]) {
  if (SEEN[key]) {
    const it = SEEN[key];
    return finish({ ...it, key, name: `The star of ${key}`, rest: (it.ms - it.zero) / DAY });
  }
  return star && finish({ ...star, key, first: 0, best: bestFrom(star.kind, star.ly), rest: star.kind === 'nova' ? 0.5 : star.kind === 'blue' ? 80 : star.kind === 'giant' ? 25 : 18 });
}
/** Its way in the sky, and up to which age there is something to see of it, as far as anybody can say. */
const finish = burst => ({ ...burst, dir: fromSky(burst.ra, burst.dec), last: Math.min(ageAt(burst, FAINTEST) * 1.05, KINDS[burst.kind].rows.at(-1)[0]) }); // for a place there is a better last day, see endFor

/** On the strip, the first weeks have as much room as a year has later: an age as a share of its length from 0 to 1, and the other way around. */
const BENT = 36;
export const shareOf = ({ last }, age) => Math.log1p((BENT * Math.max(age, 0)) / last) / Math.log1p(BENT);
export const ageFor = ({ last }, share) => (last * Math.expm1(share * Math.log1p(BENT))) / BENT;

// --- When to look --------------------------------------------------------------------------------------------------------------------------------
const turned = a => ((((a + 180) % 360) + 360) % 360) - 180;
/** The longitude at which the stars stand at `ms` as they do over `place` at `base`: in the film of six years the place goes around the Earth, and the sky holds still. */
export const lonFor = (place, base, ms) => turned(place.lon + siderealAt(base) - siderealAt(ms));
/** How high the Sun stands at `ms` over a place where the stars stand as they do at `base`. */
export const sunThen = (place, base, ms) => sunHeight({ ...place, lon: lonFor(place, base, ms) }, ms);
/** How high something in the sky gets over a place, in degrees. */
export const topOver = ({ lat }, dir) => 90 - Math.abs(lat - toSky(dir).dec);
/** Below this, houses and haze hide it. */
const LOW = 5;
/** The hills in the picture are up to so many degrees high, with some room for a name. */
const HILLS = 8;
const WELL = 42; // as high as it takes to see it well and still have the land in the picture
/** What a place has to offer at a moment: { ms, el, sun, moon }, with how much the Moon gets in the way, from 0 to 1. */
function lookAt(place, dir, ms) {
  const { el } = lookToward(place, dir, ms),
    sun = sunHeight(place, ms),
    toMoon = unit(sub(moon(ms), earth(ms))),
    full = clamp(1 - (180 - angle(toMoon, unit(mul(earth(ms), -1))) * DEG) / 130), // 1 when it is full
    up = lookToward(place, toMoon, ms).el > -2 ? 1 : 0;
  return { ms, el, sun, moon: up * full };
}
/**
 * The best moment to see something in the sky over a place, from `now` on: in the evening if that can be, in the dark, well up, and without the Moon. Or else at any time of the night, or in
 * another season. { ms, el, sun, moon }, or null if it never comes up there. For a film that starts so many days `before`, it has to be dark on that day as well, with the stars where they are
 * at that moment: the Sun stands farther east then, so that rules out the last hours of the night.
 */
export function momentFor(place, dir, now, before = 0) {
  const { lat } = place,
    { ra, dec } = toSky(dir),
    top = topOver(place, dir);
  if (top < LOW) return null;
  const aim = Math.min(WELL, top - 0.5),
    cos = (Math.sin(aim * RAD) - Math.sin(lat * RAD) * Math.sin(dec * RAD)) / (Math.cos(lat * RAD) * Math.cos(dec * RAD)),
    half = cos < -1 ? 0 : Math.acos(clamp(cos, -1, 1)) * DEG, // from there until it stands highest, as the Earth turns
    noon = noonOf(place, now - DAY),
    turn = DAY / 360.98565;
  let best = null;
  for (let n = 0; n < 366; n += n < 30 ? 1 : 4) {
    const middle = noon + (n + 0.5) * DAY,
      high = middle + turned(ra - siderealAt(middle) - place.lon) * turn;
    for (const ms of [high - half * turn, high - (half * turn) / 2, high, high + (half * turn) / 2, high + half * turn, middle - 5 * HOUR, middle - 3 * HOUR, middle, middle + 4 * HOUR]) {
      if (ms < now - MIN_AGO || Math.abs(ms - middle) > DAY / 2) continue;
      const found = lookAt(place, dir, ms);
      if (found.el < Math.min(LOW + 3, aim - 1) || found.sun > -11 || (before && sunThen(place, ms, ms - before * DAY) > -11)) continue;
      const late = clamp((ms - (middle - 3 * HOUR)) / HOUR, 0, 9), // after nine by the Sun
        bad = Math.abs(found.el - WELL) / 12 + 2.2 * found.moon + 0.15 * late + 0.014 * n + 0.5 * Math.min(n / 10, 1);
      if (!best || bad < best.bad) best = { ...found, bad };
    }
    if (best && 0.014 * n + 0.5 > best.bad) break; // nothing that comes later can be better
  }
  if (best) return best;
  if (before) return momentFor(place, dir, now);
  // Never in the dark, close to a pole. Then when it is highest and the Sun lowest.
  for (let n = 0; n < 366; n += 3) {
    const middle = noon + (n + 0.5) * DAY,
      found = lookAt(place, dir, middle + turned(ra - siderealAt(middle) - place.lon) * turn),
      bad = Math.max(found.sun, -12);
    if (!best || bad < best.bad) best = { ...found, bad };
  }
  return best;
}
const MIN_AGO = 6e5;
/** Where to go for a star that never comes up over the visitor's city. */
export const elsewhereFor = dir =>
  dir[2] < 0 ? { name: 'Cape Town', lat: -33.93, lon: 18.42, tz: 'Africa/Johannesburg' } : { name: 'Madrid', lat: 40.42, lon: -3.7, tz: 'Europe/Madrid' };
/** The best hour of the day around `ms`, from midnight to midnight by the Sun there: in the dark, and as high up as it takes. Or with `noon`, while the Sun is up. */
export function hourFor(place, dir, ms, noon = false) {
  const shift = (place.lon / 360) * DAY,
    from = Math.floor((ms + shift) / DAY) * DAY - shift;
  let best = null;
  for (let at = from; at < from + DAY; at += HOUR / 6) {
    const found = lookAt(place, dir, at),
      hidden = Math.max(0, 14 - found.el) / 3 + Math.max(0, HILLS - found.el) * 0.7, // a little daylight is better than a hill in front of it
      bright = noon ? Math.max(0, 14 - found.sun) / 3 : Math.max(0, found.sun + 12) / 3 + Math.max(0, found.sun + 8) * 0.6 + found.moon,
      bad = hidden + bright + Math.abs(found.el - WELL) / 40;
    if (!best || bad < best.bad) best = { ...found, bad };
  }
  return best;
}
/** The same for an age. */
const sunAt = (burst, place, base, age) => sunThen(place, base, base + (age - burst.rest) * DAY);
/** With the Sun so far below the horizon, the sky is dark. */
const DARK = -14;
/** The day to end with: the first dark one after the star has gone from the sky for our eyes. If that lies beyond all that anybody has measured, then the last dark one before. */
export function endFor(burst, place, base) {
  const gone = ageAt(burst, FAINTEST),
    known = KINDS[burst.kind].rows.at(-1)[0],
    on = gone < known;
  let darkest = null;
  for (let i = 1; i < 370; i++) {
    const age = on ? gone + 2 + i : known - i,
      sun = sunAt(burst, place, base, age);
    if (age <= burst.rest) break;
    if (sun < DARK) return age;
    if (!darkest || sun < darkest.sun) darkest = { age, sun };
  }
  return darkest?.age ?? burst.last;
}
/** While the stars stand still over a place, the Sun goes around once a year. The age at which one sees the star best by day, or null. `base` is the moment at which it is `rest` days old. */
export function dayFor(burst, place, base) {
  const until = Math.min(ageAt(burst, BY_DAY), burst.last);
  let best = null;
  for (let age = burst.rest; age < until; age += 2) {
    const ms = base + (age - burst.rest) * DAY,
      sun = sunThen(place, base, ms),
      off = angle(burst.dir, unit(mul(earth(ms), -1))) * DEG;
    if (sun < 12 || off < 35) continue;
    const good = Math.min(sun, 40) + Math.min(off, 80) * 0.5 - (age - burst.rest) * 0.05;
    if (!best || good > best.good) best = { age, good };
  }
  return best && Math.round(best.age);
}

// --- Its other messenger ---------------------------------------------------------------------------------------------------------------------------
/** Almost all of what is set free goes off as neutrinos, some 1e58 of them. How many come through each square meter here, from so many light-years away. */
export const neutrinosFrom = ly => 1e58 / (4 * Math.PI * (ly * 9.4607e15) ** 2);

// --- The page ------------------------------------------------------------------------------------------------------------------------------------
/** "betelgeuse", "1572/day-400", "rigel/film", "hip-26311", "all", or null for anything else. `day` is an age. */
export function readBurst(what = '') {
  const parts = what.split('/').filter(Boolean),
    key = /^(hip-\d{1,6}|all)$/.test(parts[0] ?? '') || Object.hasOwn(STARS, parts[0] ?? '') || Object.hasOwn(SEEN, parts[0] ?? '') ? parts.shift() : 'betelgeuse',
    day = /^day-\d{1,4}$/.test(parts[0] ?? '') ? +parts.shift().slice(4) : null,
    film = parts[0] === 'film' && !!parts.shift();
  return parts.length || (key === 'all' && (day !== null || film)) ? null : { key, day, film };
}
export const burstWhat = ({ key = 'betelgeuse', day = null, film }) => [(key !== 'betelgeuse' || day !== null || film) && key, day !== null && `day-${day}`, film && 'film'].filter(Boolean).join('/');
