// The dead star that beats like somebody's heart. Some 4,300 pulsars are known: burnt-out stars, a few miles wide, that turn as evenly as a clock, and that we hear once in each turn.
// This works out how long somebody's heartbeat is from how they tap along with it, which star turns once in that time, and what that means out there.
// Times are in seconds, lengths in kilometers, unless it says otherwise. Knows nothing about the page, so that it can be tested.
import { ONWARD, INWARD, NORTH, galactic } from './elsewhere.js';
import { add, clamp, cross, dot, fromSky, mul, sub, unit } from './math.js';

export const LIGHT = 299792.458;
/** Kilometers in a kiloparsec, and light-years. */
export const KPC = 3.0856775814913673e16;
export const KPC_LY = 3261.5638;
/** Half as wide as such a star is, and as it looks, because its own gravity bends the light so that one sees around its edge. For one of 1.4 Suns. */
export const R = 12;
export const SEEN = R / Math.sqrt(1 - 4.135 / R);
export const YEAR = 31557600;
/** What somebody may ask for, in beats a minute. */
export const SLOWEST = 1;
export const FASTEST = 1500;
/** So many beats are needed before we believe them, and so many are enough. */
export const LEAST = 8;
export const ENOUGH = 16;
/** A heart at rest: the mean of 30 studies of healthy adults is 926 thousandths of a second from one beat to the next. */
export const RESTING = 60 / 0.926;

/** Hearts that aren't human, in beats a minute. */
export const HEARTS = { hummingbird: 1200, mouse: 600, cat: 130, elephant: 30, whale: 37 };

/** The list as it is fetched, as one object for each star, the fastest first. `at` is where it is, in kiloparsecs from the Sun, or null. */
export function pulsarsFrom(data) {
  const names = data.name.split(' ');
  return names.map((name, i) => {
    const far = data.far[i],
      kind = Number(data.kind[i]),
      dir = fromSky(data.ra[i], data.dec[i]);
    return { i, name, turn: data.turn[i], ra: data.ra[i], dec: data.dec[i], dir, at: far ? mul(dir, far) : null, ly: far * KPC_LY, slower: data.slower[i] * 1e-18, wide: data.wide[i] / 1000, year: data.year[i] ? data.year[i] + 1900 : 0, home: data.homes[data.home[i]] ?? '', heard: kind === 0 && !!far };
  });
}
/** "J0152-1637" as astronomers write it. The catalog marks names that may still change with "_P". */
export const nameOf = ({ name }) => `PSR ${name.replace(/_.*$/, '').replace('-', '−')}`;

/** The star whose turn is closest to so many seconds, out of those that we hear in the radio and whose distance is known. */
export function closest(stars, seconds) {
  let best = null;
  for (const s of stars) if (s.heard && (!best || Math.abs(s.turn - seconds) < Math.abs(best.turn - seconds))) best = s;
  return best;
}
/** How well one of them keeps time with a beat of `seconds`, if that may be off by `off`: from 0 to 1. */
export const fits = (turn, seconds, off) => Math.exp(-0.5 * ((turn - seconds) / off) ** 2);
/** How many keep time with it well enough that it could be any of them. */
export const howMany = (stars, seconds, off) => stars.reduce((n, s) => n + (s.at && fits(s.turn, seconds, off) > 0.135), 0);

/**
 * What the taps say, in milliseconds: { beat, off, n, short, long }, all in seconds, or null if there are too few. A line through all of them is much better than the time between
 * two. Whoever leaves one out, or hits twice, doesn't spoil it.
 */
export function beatOf(taps) {
  if (taps.length < 3) return null;
  const gaps = taps.slice(1).map((t, i) => t - taps[i]),
    usual = [...gaps].sort((a, b) => a - b)[gaps.length >> 1],
    points = [[0, taps[0]]],
    plain = [];
  for (const t of taps.slice(1)) {
    const [n, last] = points.at(-1),
      gap = (t - last) / usual;
    if (gap < 0.5) continue;
    points.push([n + Math.max(1, Math.round(gap)), t]);
    if (Math.round(gap) === 1) plain.push((t - last) / 1000);
  }
  const m = points.length;
  if (m < 3) return null;
  const x = points.reduce((s, p) => s + p[0], 0) / m,
    y = points.reduce((s, p) => s + p[1], 0) / m,
    xx = points.reduce((s, p) => s + (p[0] - x) ** 2, 0),
    beat = points.reduce((s, p) => s + (p[0] - x) * (p[1] - y), 0) / xx,
    rest = points.reduce((s, p) => s + (p[1] - y - beat * (p[0] - x)) ** 2, 0) / (m - 2);
  return { beat: beat / 1000, off: Math.max(Math.sqrt(Math.max(rest, 225) / xx) / 1000, 1e-4), n: points.at(-1)[0] + 1, short: Math.min(...plain, beat / 1000), long: Math.max(...plain, beat / 1000) };
}

/** What there is to say about one of them. */
export function aboutStar({ turn, ly, slower }) {
  return {
    apart: LIGHT * turn, // from one beat to the next, on their way through space
    onTheWay: (ly * YEAR) / turn, // so many are between it and us
    fast: (2 * Math.PI * R) / turn, // its equator, in kilometers a second
    later: slower * YEAR, // so much longer each turn is after a year
    beats: slower ? 1 / slower : 0, // since it was born, if it was born turning much faster and has slowed down as a magnet does
    age: slower ? turn / (2 * slower) / YEAR : 0, // for that, in years
  };
}
/**
 * How it stands: { x, y, z }, with z what it turns around and x toward us, and `lean`, the angle between its beam and that axis. Nobody knows that for most of them. We only know that the beam comes by here, so the axis is
 * as close to the north of the Galaxy as that allows.
 */
export function standOf(star) {
  const us = mul(star.dir, -1),
    high = Math.acos(clamp(dot(us, NORTH), -1, 1)),
    lean = clamp(high, 0.87, 1.22), // 50 to 70 degrees
    side = unit(sub(NORTH, mul(us, dot(us, NORTH)))),
    z = unit(add(mul(us, Math.cos(lean)), mul(side, Math.sin(lean)))),
    x = unit(sub(us, mul(z, dot(us, z))));
  return { x, y: cross(z, x), z, lean };
}
/** Where a place, in kiloparsecs from the Sun, is as seen from the middle of the Galaxy, along the axes of its picture. */
export const inGalaxy = p => [dot(p, ONWARD), dot(p, INWARD) - 8.15, dot(p, NORTH)];
export const MIDDLE = mul(galactic(0, 0), 8.15);

/** No picture may flash more than three times a second. So a fast one is shown so many times slower. */
export const slowed = turn => Math.max(1, Math.ceil(0.5 / turn - 0.2));

/** What an address asks for: '', "72", "71.85" or the name of an animal. Null if it can't be read. */
export function readHeart(what = '') {
  if (!what) return { rate: null, key: '' };
  if (Object.hasOwn(HEARTS, what)) return { rate: HEARTS[what], key: what };
  const rate = /^\d{1,4}(\.\d{1,2})?$/.test(what) ? Number(what) : NaN;
  return rate >= SLOWEST && rate <= FASTEST ? { rate, key: String(rate) } : null;
}

const RATE = 24000;
/** What a heart sounds like: two low thumps, with something in them that small loudspeakers can play, too. */
export function thump() {
  const at = (t, f, long) => (t < 0 ? 0 : Math.sin(2 * Math.PI * f * t) * Math.exp(-t / long) * Math.min(1, t / 0.004));
  return Float32Array.from({ length: 0.42 * RATE }, (_, i) => {
    const t = i / RATE;
    return 0.6 * at(t, 62, 0.05) + 0.3 * at(t, 124, 0.035) + 0.12 * at(t, 248, 0.02) + 0.35 * at(t - 0.26, 78, 0.035) + 0.2 * at(t - 0.26, 156, 0.025);
  });
}
/** What a radio telescope makes of such a star: a short burst of noise, about as long as its beam needs to come by. */
export function knock(wide, turn) {
  const long = clamp(wide || turn * 0.04, 0.006, 0.06);
  let seed = 7,
    low = 0;
  return Float32Array.from({ length: Math.round(4 * long * RATE) }, (_, i) => {
    seed = (seed * 16807) % 2147483647;
    low += 0.45 * (seed / 1073741823.5 - 1 - low);
    const t = (i / RATE - 1.6 * long) / long;
    return 0.8 * low * Math.exp(-2.8 * t * t);
  });
}
export const SOUND = RATE;
