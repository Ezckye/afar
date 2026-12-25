// An aurora over the visitor's own city: how strong a storm that takes, how high the light of the great storms of the past would stand there, and how such a night goes.
//
// Auroras hang on the lines of the Earth's magnetic field. A storm from the Sun pushes them toward the equator, and the stronger it is, the farther they come. So what counts for
// a place isn't where it lies on the map, but on which line. magnet.js follows the real ones. Around the place, the field is then taken to be that of a bar magnet which stands
// there as steeply as the real one: that is close enough for what can be seen from one spot, and gl/lights.js can work it out for every pixel.
//
// Latitudes are magnetic ones, in degrees, 0 at the magnetic equator, and count toward the nearer magnetic pole. Heights are in km above the ground. A `shell` stands for all of
// the lines that would come down at one latitude: it is that latitude, so 60 is a line that goes out to 4 radii of the Earth.
import { DEG, RAD, clamp, lerp, smooth } from './math.js';
import { sunHeight } from './place.js';
import { noonOf } from './suns.js';

const R = 6371;
/** Up to where the red light reaches. This is what the studies of the old storms go by. */
export const TOPS = 400;

// --- Lines ---------------------------------------------------------------------------------------------------------------------------------------
/** On which shell something is, that high over a latitude. */
export const shellAt = (lat, high) => Math.acos(Math.cos(lat * RAD) * Math.sqrt(R / (R + high))) * DEG;
/** Over which latitude a shell passes through a height. It is 0 if it never gets there. */
export const latOf = (shell, high) => Math.acos(Math.min(1, Math.cos(shell * RAD) * Math.sqrt((R + high) / R))) * DEG;
/** How steeply a bar magnet's field goes into the ground at a latitude, and the latitude where it is that steep. */
export const dipAt = lat => Math.atan(2 * Math.tan(lat * RAD)) * DEG;
export const latOfDip = dip => Math.atan(Math.tan(dip * RAD) / 2) * DEG;
/** How high something stands in the sky, that is `away` degrees closer to the pole: from 0 at the horizon there by way of 90 overhead to 180 at the opposite one. */
export function standsAt(away, high) {
  const el = Math.atan2(Math.cos(away * RAD) - R / (R + high), Math.sin(away * RAD)) * DEG;
  return el < -90 ? el + 360 : el;
}
/** And how far away it is, if one sees it that high. */
export const awayFrom = (el, high) => Math.acos((R / (R + high)) * Math.cos(el * RAD)) * DEG - el;

// --- Storms --------------------------------------------------------------------------------------------------------------------------------------
/**
 * How strong a storm it takes for curtains of light to stand right over a latitude, in nanoteslas: by so much it weakens the field at the equator. This is what
 * Love and others found in 2025 from where people have seen that. Two out of three storms lie between `least` and `most`. None of them came farther than 20 degrees.
 */
export function neededFor(lat) {
  const shell = Math.log((R + 250) / R / Math.cos(lat * RAD) ** 2),
    nt = Math.exp((3.9825 - shell) / 0.5478);
  return { nt, least: nt * Math.exp(-0.2413), most: nt * Math.exp(0.2413) };
}
/** Closer to the magnetic equator than this, no storm in the books has put them overhead, and closer to the poles than the other, an ordinary night will do. */
export const NEVER = 19.5,
  ORDINARY = 62;
/** The field at the equator, in nanoteslas, to say what a storm takes away from it. */
export const FIELD = 31000;

/**
 * Great auroras of the past. `nt` is how strong the storm was, as far as anybody knows, `over` the lowest latitude at which its red light stood overhead, and `power` how bright it was,
 * and `peak` when it was at its strongest. `there` is a place where people wrote down what they saw: when that was, how the field lay there in those years, how far the light had come at
 * that moment, if that was less, and for a single arc how `high` it was in km, for how many shells it went on (`wide`) and how far to both sides (`long`, with 111 km to 1).
 *
 * The studies count those latitudes as if the Earth were a plain bar magnet. Here they were worked out again with the real field of each year, from the same reports: see
 * tools/make-lights.py. That puts the light of 1872 in the zenith of Jacobabad at 19.5 degrees, and an hour earlier in that of Shanghai at 25.2.
 */
export const STORMS = {
  1770: {
    date: 'September 17, 1770', over: 26, nt: null, peak: null, power: 1, hue: [0.35, 1, 0.12],
    there: { name: 'Kyoto', lat: 35.01, lon: 135.77, tz: 'Asia/Tokyo', ms: Date.UTC(1770, 8, 17, 14, 30), field: { lat: 26.2, dip: 44.1, turned: 1 } },
  },
  1859: {
    date: 'September 2, 1859', over: 22.5, nt: 950, peak: Date.UTC(1859, 8, 2, 6, 20), power: 1, hue: [0.7, 1, 0.2],
    there: { name: 'Santiago', lat: -33.47, lon: -70.67, tz: 'America/Santiago', ms: Date.UTC(1859, 8, 2, 7), field: { lat: -21.5, dip: -36.9, turned: 15.7 } },
  },
  1872: {
    date: 'February 4, 1872', over: 19.5, nt: 834, peak: Date.UTC(1872, 1, 4, 18), power: 1, hue: [0.5, 1, 0.45],
    there: { name: 'Shanghai', lat: 31.22, lon: 121.44, tz: 'Asia/Shanghai', ms: Date.UTC(1872, 1, 4, 17, 54), field: { lat: 25.2, dip: 45.9, turned: -2.1 }, over: 25.2, high: 270, wide: 2.7, long: 1.4, power: 0.8, hue: [0.3, 1, 0.3] },
  },
  1909: {
    date: 'September 25, 1909', over: 32.5, nt: 595, peak: Date.UTC(1909, 8, 25, 17), power: 0.8, hue: [0.7, 1, 0.15],
    there: { name: 'Matsuyama', lat: 33.84, lon: 132.77, tz: 'Asia/Tokyo', ms: Date.UTC(1909, 8, 25, 16, 48), field: { lat: 27.1, dip: 47.7, turned: -4.5 } },
  },
  1989: {
    date: 'March 13, 1989', over: 36, nt: 589, peak: Date.UTC(1989, 2, 14, 2), power: 0.8, hue: [0.8, 1, 0.15],
    there: { name: 'New Orleans', lat: 29.95, lon: -90.07, tz: 'America/Chicago', ms: Date.UTC(1989, 2, 14, 2), field: { lat: 41, dip: 60.5, turned: 2.4 } },
  },
  2024: {
    date: 'May 10, 2024', over: 33.5, nt: 412, peak: Date.UTC(2024, 4, 11, 2), power: 0.6, hue: [0.7, 1, 0.3],
    there: { name: 'Chirimoyos', lat: 23.43, lon: -105.8, tz: 'America/Mazatlan', ms: Date.UTC(2024, 4, 11, 4, 30), field: { lat: 31.4, dip: 50.5, turned: 6.6 }, power: 0.35 },
  },
}; // prettier-ignore
export const YEARS = Object.keys(STORMS);
/** The one that came closest to the equator. */
export const FARTHEST = YEARS.reduce((a, b) => (STORMS[b].over < STORMS[a].over ? b : a));

/**
 * The strongest storms since 1957, when people began to work out for every hour by how much the field at the equator is weakened: [nanoteslas, the day on which it was most], all down
 * to 268. From the World Data Center in Kyoto, as https://www.spaceweatherlive.com/en/auroral-activity/top-50-geomagnetic-storms.html had them on December 25, 2026. Days that follow
 * each other are one storm here.
 */
export const SINCE = 1957;
export const STRONGEST = Object.entries({
  '1989-03-14': 589, '1959-07-15': 429, '1957-09-13': 427, '1958-02-11': 426, '2003-11-20': 422, '2024-05-11': 412, '1967-05-26': 387, '2001-03-31': 387, '2003-10-30': 383, '2004-11-08': 374,
  '1991-11-09': 354, '1960-11-13': 339, '2024-10-11': 335, '1958-07-08': 330, '1960-04-01': 327, '1960-04-30': 325, '1982-07-14': 325, '1957-09-05': 324, '1981-04-13': 311, '1986-02-09': 307,
  '1957-09-23': 303, '1958-09-04': 302, '2000-07-16': 300, '1991-03-25': 298, '2000-04-07': 292, '2001-11-06': 292, '1982-09-06': 289, '1992-05-10': 288, '1960-10-07': 287, '1970-03-08': 284,
  '1990-04-10': 281, '1961-10-28': 272, '2001-04-11': 271, '1989-10-21': 268,
}).map(([day, nt]) => [nt, day]); // prettier-ignore
/**
 * How often a storm was at least that strong. Down to the weakest in the list, that is { times, last }, with the day of the last one or null. Weaker ones are too many to list, so it is { yearly }:
 * from 1957 to 2006 there were 387 with 100 nanoteslas or more and 71 with 200 or more, by https://www.raa-journal.org/issues/all/2013/v13n6/202203/P020220325487282624497.pdf
 */
export function oftenOver(nt) {
  const days = STRONGEST.filter(([much]) => much >= nt).map(([, day]) => day).sort(); // prettier-ignore
  if (nt >= STRONGEST.at(-1)[0]) return { times: days.length, last: days.at(-1) ?? null };
  return { yearly: (387 / 50) * (nt / 100) ** (Math.log(71 / 387) / Math.LN2) };
}

/** How bright the light is (1 is a great storm), and how much of it is red and violet next to the green. */
const LOOKS = { ordinary: { power: 0.34, red: 0.12, violet: 0.25 }, great: { power: 1, red: 1, violet: 0.4 } };
/** On the side of the pole, the light of a great storm ends about here: the ring grows much wider on its outer side than on the inner one. */
const ENDS = 69;

/**
 * How high a light stands that begins on one shell and goes on for so many, over a latitude: { el, inside, back }. `el` goes from 0 at the horizon on the side of the pole by way of
 * 90 overhead to 180 on the other side. For most places it is the edge on the side of the equator. Close to a pole one stands `inside` the ring, and looks back at its other edge.
 * `back` is whether most of the light is on that side, which begins a little sooner.
 */
export function heightOf({ shell, wide }, lat) {
  const at = Math.abs(lat),
    near = latOf(shell + wide, TOPS) - at,
    inside = near < -0.5;
  return { inside, back: near < 2, el: standsAt(inside ? near : latOf(shell, TOPS) - at, TOPS) };
}
/** The same as a number of degrees above whichever horizon is closer to it. */
export const upTo = ({ el, inside }) => (inside ? 180 - el : el);

/**
 * What there would be to see over a place. `lat` is the magnetic latitude of the place, and `key` one of the storms, or "enough" for as strong a one as it takes to stand right
 * over it. Where that can't be had, it is the one that came farthest. With `there`, it is that storm as people saw it from there. Gives { shell, wide, long, power, green, red, violet, nt, kind, el, inside, back }:
 * `shell` is where the light begins on the side of the equator, `wide` how many shells it goes on for, `long` how far to both sides, with 111 km to 1, and `el` how high its red tops
 * would stand (see heightOf).
 */
export function lightOver(lat, key, there = null) {
  const at = Math.abs(lat),
    kind = key !== 'enough' ? 'past' : at >= ORDINARY ? 'ordinary' : at >= NEVER ? 'enough' : 'never',
    storm = STORMS[kind === 'never' ? FARTHEST : key],
    // So that the first curtains, which begin a little inside of it, are over the place about 250 km up. The middle of a single arc is over its own place
    shell = storm ? shellAt(there?.over ?? storm.over, there?.high ?? TOPS) - (there?.wide ?? 0) * 0.6 : Math.min(shellAt(at, 250) - 1.5, 68),
    great = storm ? 1 : smooth(ORDINARY, 50, at),
    mixed = Object.fromEntries(Object.keys(LOOKS.great).map(k => [k, lerp(LOOKS.ordinary[k], LOOKS.great[k], great)])),
    [green, red, violet] = there?.hue ?? storm?.hue ?? [1, mixed.red, mixed.violet],
    wide = there?.wide ?? Math.max(4.5, ENDS - shell);
  return {
    kind,
    shell,
    wide,
    long: there?.long ?? 1e3,
    power: there?.power ?? storm?.power ?? mixed.power,
    green,
    red,
    violet,
    nt: storm ? storm.nt : kind === 'enough' ? neededFor(at).nt : null,
    ...heightOf({ shell, wide }, lat),
  };
}
/** Which of the storms put its light over that latitude, or as good as that. */
export const reached = lat => YEARS.filter(y => STORMS[y].over <= Math.abs(lat) + 0.5);

/** As much light as from a full Moon, in lux. Great auroras were as bright as that for a while. */
export const MOONLIGHT = 0.25;
/** How much light falls on the ground, in lux, when the light goes from the horizon up to there. */
export const luxUnder = ({ power, long }, el) => (long < 9 ? 0.1 : 0.6) * MOONLIGHT * power * ((1 - Math.cos(clamp(el, 0, 180) * RAD)) / 2);

/** As one would say it: 917 becomes 900, and 324 becomes 320. */
export const roughly = nt => (nt > 500 ? Math.round(nt / 50) * 50 : Math.round(nt / 10) * 10);

// --- A night -------------------------------------------------------------------------------------------------------------------------------------
/** How strongly each of its bursts flares up, when, and for how long, in shares of the night. */
const BURSTS = [[0.55, 0.27, 0.05], [1, 0.5, 0.075], [0.7, 0.71, 0.05]]; // prettier-ignore
/** From dusk (0) to dawn (1): how far the light has come (0 on a quiet night, 1 at its farthest), and how bright it is next to its best. It is what such nights are like, not one that was measured. */
export function courseOf(share) {
  const burst = BURSTS.reduce((sum, [much, at, wide]) => sum + much * Math.exp(-(((share - at) / (share < at ? wide * 0.55 : wide * 1.5)) ** 2)), 0),
    come = smooth(0.04, 0.47, share) * (1 - 0.75 * smooth(0.6, 1, share));
  return { come: clamp(come * 0.86 + 0.14 * Math.min(1, burst)), bright: clamp(0.1 + 0.28 * come + 0.62 * burst) };
}
/**
 * The next night over a place, or the one that is on: { start, end, best }. It runs from dusk to dawn, and `best` is a good moment to look up: `now` if it is dark enough already, or else
 * the middle of that night. In summer, far from the equator, it may be weeks until there is one. Null if there is none at all.
 */
export function nightFrom(place, now) {
  const DAY = 864e5,
    STEP = 3e5,
    low = (t, by) => sunHeight(place, t) < by,
    noon = noonOf(place, now - DAY);
  for (let d = 0; d < 230; d++) {
    const mid = noon + (d + 0.5) * DAY;
    if (!low(mid, -9)) continue;
    let [start, end] = [mid, mid];
    while (low(start, -4) && mid - start < DAY / 2) start -= STEP;
    while (low(end, -4) && end - mid < DAY / 2) end += STEP;
    if (low(now, -12) && now >= start && now < end) return { start, end, best: now };
    if (now < mid) return { start, end, best: mid };
  }
  return null;
}
/** Where the light begins when it has come so far. On a quiet night it is at home, close to the pole. */
export const HOME = 66;
export const shellOn = ({ shell }, come) => lerp(Math.max(HOME, shell), shell, come);

// --- The page ------------------------------------------------------------------------------------------------------------------------------------
/** "1872", "1872/there/camera", "space", or null for anything else. Without a storm it is one that is just strong enough. */
export function readLights(what = '') {
  const parts = what.split('/').filter(Boolean),
    take = list => (list.includes(parts[0]) ? parts.shift() : null),
    key = take(YEARS) ?? 'enough',
    view = take(['there', 'space']) ?? 'sky',
    camera = !!take(['camera']),
    film = !!take(['night']);
  return parts.length || (view === 'there' && key === 'enough') ? null : { key, view, camera, film };
}
export const lightsWhat = ({ key = 'enough', view = 'sky', camera, film }) => [key !== 'enough' && key, view !== 'sky' && view, camera && 'camera', film && 'night'].filter(Boolean).join('/');
