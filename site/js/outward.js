// Out from a photo on the ground: straight up from the grass of one's own city, with the camera getting away by about the same factor each second, until all that can be seen is in the picture. And back. Lengths are in km, times in
// ms, and `log` is always the logarithm of how many km the camera is away from the photo.
import { AU, C, DAY, EARTH_R, earth, moon } from './astro.js';
import { UPS, anglesOf, standing } from './camera.js';
import { LY } from './stars.js';
import { noonOf, standsAt } from './suns.js';
import { through } from './loose.js';
import { DEG, add, clamp, cross, dot, len, lerp, mul, slerp, smooth, sub, unit } from './math.js';

/** So many degrees the camera sees from top to foot. */
export const FOV = 42;
const HALF = Math.tan((FOV / 2) * (Math.PI / 180));

// --- How long it takes ---------------------------------------------------------------------------------------------------------------------------
/**
 * What there is to see on the way: when, in seconds of the film, from how many km above the photo, and its mark on the strip. A narrow picture shows less from side to side, so there the camera gets farther away for the same. The first stage is
 * the photo itself, which fills the picture. About each of them, about/outward.js has a sentence.
 */
export const STAGES = [
  { key: 'you', at: 0, tick: 'You' },
  { key: 'park', at: 3.6, km: 0.0045 },
  { key: 'town', at: 7.8, km: 0.42, tick: 'Town' },
  { key: 'high', at: 11.9, km: 11.5, tick: '10 km' },
  { key: 'space', at: 15.6, km: 105 },
  { key: 'station', at: 19.4, km: 900, tick: 'Space' },
  { key: 'swarm', at: 23.6, km: 2.1e4 },
  { key: 'moon', at: 27.8, km: 1e6, tick: 'Moon' },
  { key: 'sun', at: 32, km: 5e8, tick: 'Sun' },
  { key: 'planets', at: 36, km: 1.35e10, tick: 'Planets' },
  { key: 'voyager', at: 39.7, km: 7.5e10 },
  { key: 'star', at: 44.8, km: 7e13, tick: 'Next star' },
  { key: 'stars', at: 48.4, km: 1.2e16 },
  { key: 'galaxy', at: 52, km: 1.2e18, tick: 'Milky Way' },
  { key: 'andromeda', at: 57.4, km: 5.5e19, tick: 'Andromeda' },
  { key: 'dots', at: 62, km: 1.5e21 },
  { key: 'walls', at: 65.8, km: 9e21 },
  { key: 'quasars', at: 69.8, km: 1.6e23 },
  { key: 'edge', at: 73.8, km: 1.41e24, tick: 'The edge' },
];
/** At these seconds we have only come so far, in km, or Voyager 1, our Galaxy, its neighbor and the walls of galaxies would be out of sight before anybody could look at them. */
const LINGER = [
  [42, 1.5e11],
  [54.6, 3.4e18],
  [60, 2e20],
  [68, 2.6e22],
];
/**
 * No map of the whole Earth shows single houses, so there is a made-up ground around the photo. Between the first two heights, in km, it gives way to the colors of the real map, and between the others the pattern of its streets fades from
 * that, too, before the film says that this is the real place.
 */
export const OPENS = [0.7, 2.6];
export const FADES = [3.2, 11.5];
/** How long the picture stands still, in seconds: at first on the photo, at the edge of everything, and in the end on the photo again. And how long it takes to get back to it. */
export const RESTS = { first: 1.1, edge: 3.9, dive: 7, last: 4 };
/** The nearest and the farthest that somebody can go by hand. */
export const NEAREST = 1.2e-4,
  FARTHEST = 2.9e24;
/** From this height on the shape of the picture matters, and before it, everybody sees the same from the same height. */
const LOWEST = 0.1;
/** How much farther away a picture has to be taken from that is `shape` times as wide as high, to show as much from side to side. */
export const fartherFor = shape => clamp(1 / (1.12 * shape), 1, 2);
/**
 * The film: { long, at, when, edge, back, home, stages }. `at` gives the logarithm of the distance at a second of it, and `when` the second at which it is that far on the way out. It rests at the edge from `edge` to `back`, and is
 * at the photo again at `home`. `start` is from how far away the photo fills the picture, and `shape` how many times as wide as high that is.
 */
export function filmOf(start, shape) {
  const more = Math.log10(fartherFor(shape)),
    logOf = km => logFor(km * 10 ** (more * smooth(LOWEST, 100, km))),
    logs = STAGES.map(({ km }) => (km ? logOf(km) : Math.log10(start))),
    points = [...STAGES.map(({ at }, i) => [i ? at : RESTS.first, logs[i]]), ...LINGER.map(([at, km]) => [at, logOf(km)])].sort((a, b) => a[0] - b[0]),
    way = through(points, 0.12),
    edge = STAGES.at(-1).at,
    back = edge + RESTS.edge,
    home = back + RESTS.dive,
    first = logs[0],
    last = logs.at(-1);
  return {
    long: home + RESTS.last,
    edge,
    back,
    home,
    stages: STAGES.map((s, i) => ({ ...s, log: logs[i] })),
    at: u => (u <= RESTS.first ? first : u < edge ? way(u) : u < back ? last : u < home ? lerp(last, first, softly((u - back) / RESTS.dive)) : first),
    when(log) {
      if (log <= first) return 0;
      let [low, high] = [RESTS.first, edge];
      for (let i = 0; i < 50; i++) {
        const middle = (low + high) / 2;
        if (way(middle) < log) low = middle;
        else high = middle;
      }
      return log >= last ? edge : (low + high) / 2;
    },
  };
}
/** From 0 to 1, slowly at both ends. It goes down fast through the emptiest part and lands gently. */
const softly = x => {
  const s = clamp(x);
  return s * s * s * (s * (6 * s - 15) + 10);
};
/** Which stage we have come to: the last one that is behind us, or 'back' on the way back, and 'again' when the photo fills the picture again. An address only knows the first two digits of a distance, so one that is nearly there counts. */
const NEARLY = 0.025;
export function stageAt(film, u) {
  if (u >= film.home - 0.9) return 'again';
  if (u >= film.back) return 'back';
  const log = film.at(u) + NEARLY;
  return film.stages.findLast((s, i) => i && log >= s.log)?.key ?? 'you';
}

// --- Where the camera is -------------------------------------------------------------------------------------------------------------------------
/** A photo fills the picture if at least so much of its longer side can be seen then. */
const KEEPS = 0.42;
/**
 * How a print lies below the camera at first: { start, by }. Its photo fills what one can see of the picture. If it is much too tall for that, there is grass at its sides, and if it is much too wide, the whole print lies in the grass. `start` is
 * from how far away one looks, in km, and `by` is how far the middle of the photo lies to the right of the spot that the camera looks at, and how far above it, in meters. `print` comes from paperOf() in lawn.js, and `free` is what can be
 * seen, counted from that spot, in halves of the picture's height: { left, right, up, down, top }. The header covers the uppermost `top` of it.
 */
export function firstLook({ photo: [w, h], paper, mid }, { left, right, up, down, top = 0 }) {
  const [across, high] = [(left + right) / 2, (up + down) / 2],
    [x, y] = [w / 2 / across, h / 2 / high], // from where one side fits exactly, before the lens comes into it
    fills = Math.min(x, y) > KEEPS * Math.max(x, y),
    whole = !fills && y < x,
    far = whole ? Math.max(paper[0] / 2 / (0.95 * across), paper[1] / 2 / (0.9 * (up - top))) : 0.985 * (fills ? Math.min(x, y) : 0.5 * y),
    over = h / 2 / far - high; // so much of a tall one doesn't fit above the middle, and below it. More of its foot is hidden than of its top, because faces are at the top.
  return { start: far / HALF / 1000, by: [((right - left) / 2) * far, whole ? -mid : ((up - down) / 2 - 0.3 * over) * far] };
}
/** A direction that is as far above the plane of the planets as above that of our Galaxy, from which both look good. */
const HIGH = 33;
export const SLANTED = (() => {
  const { sun: e, galaxy: g } = UPS,
    a = Math.sin(HIGH / DEG) / (1 + dot(e, g)),
    flat = add(mul(e, a), mul(g, a));
  return unit(add(flat, mul(unit(cross(g, e)), Math.sqrt(1 - dot(flat, flat)))));
})();
/** Over the day side of the Earth, a little north of where the Sun is overhead. */
export const daySide = ms => unit(add(mul(unit(earth(ms)), -1), [0, 0, 0.28]));
/** From so far out one looks from the direction `from` at first, with `north` at the top, and turns until our Galaxy and the planets both look good. Angles are for the way up of the Galaxy. */
export function lookFrom(log, from, north = UPS.earth) {
  const dir = slerp(from, SLANTED, smooth(6.6, 13.5, log)),
    { lon, lat } = anglesOf(UPS.galaxy, dir),
    // Lean the picture so that what is below stands upright at first.
    right = unit(cross(mul(dir, -1), UPS.galaxy)),
    over = cross(right, mul(dir, -1)),
    roll = Math.atan2(dot(north, right), dot(north, over)) * DEG;
  return { lon, lat, dist: 10 ** log, roll: roll * (1 - smooth(6.2, 10.5, log)), k: 1 };
}
/** Between these logarithms of a distance the camera swings around to the day side. Until then it stays straight above the city. */
const SWINGS = [3.45, 4.5];
export function poseAt(log, place, ms) {
  const { up, north } = standing(place, ms),
    turn = smooth(...SWINGS, log);
  return lookFrom(log, slerp(up, daySide(ms), turn), unit(add(mul(north, 1 - turn), mul(UPS.earth, turn)))); // next to a pole, only the ground itself knows where its north is
}
/**
 * The camera looks at the photo on the ground at first, and at the middle of the Earth later. On the way that spot sinks into the ground so gently that the ground goes on getting farther away all the time. This says how much of the
 * way up from the middle of the Earth is left, for somebody who is so far from that spot.
 */
const HOLDS = 2 * EARTH_R;
const risen = dist => HOLDS ** 2 / (HOLDS ** 2 + dist * dist);
/** Where that spot is, in km from the middle of the Earth. */
export const spotAt = (dist, place, ms) => mul(standing(place, ms).up, EARTH_R * risen(dist));
/** How high above the ground the camera is then. */
export const heightAt = dist => dist - EARTH_R * (1 - risen(dist));
/** How far away from the photo the camera is, in km, if `log` is the logarithm of how far it is from the spot that it looks at. That is what everybody gets to see. */
export const awayAt = log => heightAt(10 ** log);
/** The other way around. */
export function logFor(km) {
  let dist = km;
  for (let i = 0; i < 24; i++) dist = km + EARTH_R * (1 - risen(dist));
  return Math.log10(dist);
}

// --- The day -------------------------------------------------------------------------------------------------------------------------------------
/** Noon of today over a place. */
export function noonAt(place, now) {
  const ten = 6e5;
  return noonOf(place, Math.floor((now - DAY / 2) / ten) * ten);
}
/** The light that falls on the ground there: which way the Sun is as [east, north, up], its light, that of the sky, and the color of the air. When the Sun is low, a camera lets in more of it. */
export function lightAt(place, ms) {
  const { az, el } = standsAt(place, ms),
    [a, e] = [az / DEG, el / DEG],
    up = Math.sin(e),
    left = Math.exp(-0.12 / Math.max(up, 0.045)) * smooth(-1.2, 1.5, el),
    day = smooth(-14, 5, el),
    sun = [1, 0.95 - 0.12 * smooth(22, 2, el), 0.86 - 0.34 * smooth(26, 2, el)].map(v => 2.2 * v * left),
    sky = [0.3, 0.38, 0.5].map((v, i) => v * lerp([0.1, 0.13, 0.2][i], 1, day)),
    all = sky[1] + sun[1] * Math.max(0, up) * 1.35,
    more = clamp((1.72 / all) ** 0.62, 0.7, 2.6);
  return { way: [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), up], sun: sun.map(v => v * more), sky: sky.map(v => v * more), air: [0.36, 0.5, 0.72].map(v => v * lerp(0.12, 1, day)), el };
}

// --- What is told ----------------------------------------------------------------------------------------------------------------------------------
/** How far the next star is, in light-years: Proxima Centauri. */
export const NEXT = 4.2465;
/** What there is to say about this very day, over this place: how old the sunlight on the photo is, in seconds, how far away the Moon is, and when the light left the next star that gets here now. */
export function factsAt(place, ms) {
  const site = add(earth(ms), mul(standing(place, ms).up, EARTH_R));
  return { sunlight: len(site) / C, moon: len(sub(moon(ms), site)), star: ms - NEXT * 365.25 * DAY };
}

// --- Addresses ---------------------------------------------------------------------------------------------------------------------------------------
const UNITS = { cm: 1e-5, m: 1e-3, km: 1, au: AU, ly: LY, kly: 1e3 * LY, mly: 1e6 * LY, gly: 1e9 * LY },
  MOST = { cm: 1e-3, m: 1, km: 1.5e7, au: 0.1 * LY, ly: 1e3 * LY, kly: 1e6 * LY, mly: 1e9 * LY, gly: Infinity };
/** A distance in an address: "15cm", "2m", "35km", "30au", "4.2ly", "2.5mly", "46gly". */
export function sizeWord(km) {
  const [unit_] = Object.entries(MOST).find(([, most]) => km < most * 0.9995),
    n = km / UNITS[unit_];
  return `${n < 100 ? Number(n.toPrecision(2)) : Math.round(n / 10 ** (Math.floor(Math.log10(n)) - 1)) * 10 ** (Math.floor(Math.log10(n)) - 1)}${unit_}`;
}
/** Reads what comes after the name of the page: { at }, a logarithm as above, or null for the film from the beginning. Undefined if it means nothing. */
export function readOutward(what = '') {
  if (!what) return { at: null };
  const [, n, of] = what.toLowerCase().match(/^(\d{1,9}(?:\.\d{1,6})?)(cm|m|km|au|ly|kly|mly|gly)$/) ?? [];
  if (!of || !+n) return null;
  return { at: logFor(clamp(n * UNITS[of], NEAREST, FARTHEST)) };
}
export const outwardWhat = ({ at }) => (at === null ? '' : sizeWord(awayAt(at)));
