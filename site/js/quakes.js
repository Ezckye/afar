// Earthquakes: what the US Geological Survey reports about each one, and what that means in plain numbers.
import { arrival } from './inside.js';
import { compass } from './astro.js';
import { DEG, angle, clamp, lerp } from './math.js';
import { num, upper } from './words.js';

const EVERY_WEEK = 7 * 864e5;
/** Earthquakes from this size up are on the list, wherever they are. Smaller ones are missed in the middle of the oceans. */
export const LEAST = 4.5;

const WAYS = {
  N: 'north',
  NNE: 'north-northeast',
  NE: 'northeast',
  ENE: 'east-northeast',
  E: 'east',
  ESE: 'east-southeast',
  SE: 'southeast',
  SSE: 'south-southeast',
  S: 'south',
  SSW: 'south-southwest',
  SW: 'southwest',
  WSW: 'west-southwest',
  W: 'west',
  WNW: 'west-northwest',
  NW: 'northwest',
  NNW: 'north-northwest',
};
const STATES = { CA: 'California', NV: 'Nevada', OR: 'Oregon', WA: 'Washington', AK: 'Alaska', HI: 'Hawaii', 'B.C., MX': 'Mexico' };
const spelled = name => name.replace(/, (CA|NV|OR|WA|AK|HI|B\.C\., MX)$/, (_, short) => `, ${STATES[short]}`);
/**
 * Where it was. The Survey writes "55 km SSW of Sarangani, Philippines", or only "central Mid-Atlantic Ridge". `name` is short enough for
 * the picture, and `off` says how far from there it was, if it says so.
 */
export function placeIn(text) {
  const [, km, way, near] = text.match(/^(\d+) km ([NESW]{1,3}) of (.+)$/) ?? [];
  if (!near) return { name: upper(spelled(text || 'Somewhere remote')), off: null };
  return { name: spelled(near), off: `${km} km ${WAYS[way]} of ${spelled(near)}` };
}
/** One of theirs, as we keep them. `deep` is how many km down it was. Null for anything else that shook the ground, like a mine. */
export function quakeFrom({ id, properties: p, geometry }) {
  const [lon, lat, deep] = geometry?.coordinates ?? [];
  if (p.type !== 'earthquake' || !(p.mag > 0) || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { id, ms: p.time, mag: Math.round(p.mag * 10) / 10, lat, lon, deep: clamp(deep ?? 10, 0, 750), felt: p.felt ?? 0, alert: p.alert ?? null, ...placeIn(p.place ?? '') };
}
/** A whole list of theirs, strongest first, without what is older than a week. */
export const quakesFrom = ({ features }, now = Date.now()) =>
  features
    .map(quakeFrom)
    .filter(q => q && q.ms > now - EVERY_WEEK)
    .sort((a, b) => b.mag - a.mag || b.ms - a.ms);

/** What the Survey calls an earthquake of this size. */
export const sizeWord = mag => (mag >= 8 ? 'great' : mag >= 7 ? 'major' : mag >= 6 ? 'strong' : mag >= 5 ? 'moderate' : 'light');

/** How many a year are at least this strong. The Survey's counts from 2000 to 2021, and for the greatest, all since 1900. */
const COUNTS = [
  [4.5, 6500],
  [5, 1750],
  [6, 152],
  [7, 15],
  [8, 1.2],
  [8.5, 0.135],
  [9, 0.04],
];
const perYear = mag => {
  const i = clamp(COUNTS.findLastIndex(([m]) => m <= mag), 0, COUNTS.length - 2),
    [[a, x], [b, y]] = COUNTS.slice(i, i + 2);
  return Math.exp(lerp(Math.log(x), Math.log(y), clamp((mag - a) / (b - a))));
};
/** How often the Earth shakes at least this hard: "about every 2 days". */
export function often(mag) {
  const year = perYear(mag),
    days = 365.25 / year;
  if (year > 540) return `about ${num(year / 365.25)} times a day`;
  if (year > 240) return 'about once a day';
  if (days < 13) return `about every ${num(Math.max(2, days))} days`;
  if (days < 45) return `about every ${num(days / 7)} weeks`;
  if (year > 1.5) return `about ${num(year)} times a year`;
  return year > 0.7 ? 'about once a year' : `about once in ${num(1 / year)} years`;
}

/** The energy that its waves carry off, in joules. Every step of one on the scale is 28 times as much. */
export const energy = mag => 10 ** (5.24 + 1.44 * mag);
/** The electricity that a home in the United States used in 2022, in joules: 10,791 kWh. */
const HOME = 10791 * 3.6e6;
/** Two digits are all that these numbers are good for. */
const roughly = x => {
  const step = 10 ** Math.max(0, Math.floor(Math.log10(x)) - 1);
  return Math.round(x / step) * step;
};
/** That energy as the number of homes it could have run for a year: "1,900" or "1.5 million". */
export function homes(mag) {
  const n = roughly(energy(mag) / HOME);
  return n < 1e6 ? num(n) : `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0).replace('.0', '')} million`;
}

/** Degrees around the Earth from an earthquake to a place. */
export const degreesTo = (q, place) => angle(compass(q.lat, q.lon).up, compass(place.lat, place.lon).up) * DEG;
/** The long waves along the surface. They are the slowest: their middle goes 3.7 km every second, which is once around in three hours. */
export const SLOW = 3.7;
const AROUND = 40030; // km
/**
 * What a place noticed of it: how many degrees away it is, how many seconds the P, S and surface waves took to get there (null for those
 * that the core keeps away), and how far those last ones lifted and lowered the ground, in mm. That last is the rule for the magnitude
 * of surface waves turned around. It holds from 20 to 160 degrees away, for shallow earthquakes.
 */
export function noticed(q, place) {
  const degrees = degreesTo(q, place),
    known = q.deep < 60 && degrees > 20 && degrees < 160;
  return {
    degrees,
    km: (degrees / 360) * AROUND,
    p: arrival('p', degrees, q.deep),
    s: arrival('s', degrees, q.deep),
    slow: ((degrees / 360) * AROUND) / SLOW,
    sway: known ? (2 * 10 ** (q.mag - 1.66 * Math.log10(degrees) - 2)) / 1000 : null,
  };
}
/** A distance that small in words: "0.4 mm", "3 thousandths of a millimeter". */
export function small(mm) {
  if (mm >= 9.5) return `${num(mm / 10)} cm`;
  if (mm >= 0.95) return `${num(mm)} mm`;
  if (mm >= 0.095) return `${mm.toFixed(1)} mm`;
  const thousandths = Math.round(mm * 1000);
  return thousandths > 1 ? `${thousandths} thousandths of a millimeter` : 'a thousandth of a millimeter';
}
