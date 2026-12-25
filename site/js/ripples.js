// Gravitational waves that have passed through the Earth: when, from where, and what they did to whoever lives there. Without a page or a picture.
//
// The list comes from tools/sources/waves.mjs, and the shape of each wave from chirp.js. A wave stretches everything across its way in one direction
// while it squeezes it in the other, and a moment later the other way around. Along its way it changes nothing.
import { C, EARTH_R, bodyTurn, compass } from './astro.js';
import { chirp, leftover } from './chirp.js';
import { DEG, RAD, add, angle, apply, clamp, cross, dot, fromSky, mul, transpose, unit } from './math.js';

// --- The list ------------------------------------------------------------------------------------------------------------------------------
/**
 * What a row of data/waves.json holds, in this order: what it is called, its moment in seconds as GPS counts them, both masses in Suns, how far away
 * in megaparsecs, and at least and at most, how much the universe has stretched it, the spin along the orbit, the mass that was left, how clearly it was
 * heard, the chance that it was real if that is under 99 percent, how large a part of the sky it may have come from in square degrees, who heard it,
 * the spin of what was left, its strongest light in units of 10^49 watts, and how many Suns turned into waves.
 */
export const FIELDS = ['name', 'gps', 'm1', 'm2', 'mpc', 'near', 'far', 'z', 'chi', 'mf', 'snr', 'p', 'area', 'net', 'af', 'lpeak', 'erad'];
export const objectOf = row => Object.fromEntries(FIELDS.map((key, i) => [key, row[i] ?? null]));

const GPS_BEGAN = Date.UTC(1980, 0, 6);
/** From GPS seconds to ours. GPS knows no leap seconds: 17 of them had come by 2015, and one more at the end of 2016. */
export const utcOf = gps => GPS_BEGAN + (gps - (gps < 1167264018 ? 17 : 18)) * 1000;

/** All waves, the oldest first. Those that no catalog has yet are alerts, and of those we only know when they came, and how rarely noise looks like that. */
export function listOf({ events, alerts = [] }) {
  const blank = objectOf([]);
  return [...events.map(objectOf), ...alerts.map(([name, gps, far]) => ({ ...blank, name, gps, odds: far, alert: true }))]
    .map(e => {
      const from = Object.hasOwn(DIRECTIONS, e.name) ? DIRECTIONS[e.name] : null;
      return { ...e, ms: utcOf(e.gps), from, mpc: from?.mpc ?? e.mpc };
    })
    .sort((a, b) => a.gps - b.gps);
}

/**
 * Where some of them came from, in degrees on the sky. That is known for few: these are the middles of what was announced to telescopes at the time, and
 * for the one with a flash of light, its galaxy. `rough` is for the first one, of which only half a circle is known. `by` is the announcement: a number is
 * one of NASA's circulars.
 */
export const DIRECTIONS = {
  GW150914: { ra: 81, dec: -69.75, rough: true, by: 'https://ligo.org/?p=211' },
  GW170814: { ra: 47.75, dec: -44.95, by: 'https://arxiv.org/abs/1709.09660' },
  GW170817: { ra: 197.4504, dec: -23.3815, seen: true, mpc: 40, by: 21529 }, // telescopes found the flash in the galaxy NGC 4993, 130 million light-years away
  GW200129_065458: { ra: 318.34, dec: 4.57, by: 27026 },
  GW200311_115853: { ra: 2.25, dec: -8.23, by: 27382 },
  GW240413_022019: { ra: 161.75, dec: 7.67, by: 36082 },
  GW240527_230910: { ra: 56.5, dec: -47.62, by: 36554 },
  GW240615_113620: { ra: 7.75, dec: 45.67, by: 36704 },
  GW240621_195059: { ra: 48, dec: 45.33, by: 36733 },
  GW240915_001357: { ra: 114, dec: -49.92, by: 37513 },
  GW240919_061559: { ra: 53.75, dec: 36.5, by: 37559 },
  GW240925_005809: { ra: 291.5, dec: 6.58, by: 37687 },
  GW241009_220455: { ra: 353.75, dec: 67.03, by: 37779 },
  GW241102_124058: { ra: 344.75, dec: 40.9, by: 38065 },
  GW241110_124123: { ra: 201, dec: -35.95, by: 38157 },
  GW250119_190238: { ra: 14, dec: 26.8, by: 38991 },
  GW250207_115645: { ra: 162.75, dec: 36.07, by: 39605 },
  GW250328_054027: { ra: 144.75, dec: 10.88, by: 39900 },
  GW250331_013448: { ra: 31.75, dec: 31.4, by: 39953 },
  GW250725_040944: { ra: 233, dec: -36.1, by: 41168 },
  GW250727_200148: { ra: 97.25, dec: -35.75, by: 41188 },
  GW250813_021200: { ra: 135.5, dec: 74.08, by: 41350 },
  GW250830_102418: { ra: 325.75, dec: -77.6, by: 41607 },
};

// --- What it was ---------------------------------------------------------------------------------------------------------------------------
/** Lighter than this, in Suns, and it is taken for a neutron star. */
const STAR = 3;
export const kindOf = ({ m1, m2 }) => (m1 === null || m2 === null ? 'unknown' : m1 < STAR ? 'stars' : m2 < STAR ? 'mixed' : 'holes');
/** What came together, in a few words. Nobody has found a neutron star heavier than 2.3 Suns for sure. */
export const paired = e => ({ holes: 'two black holes', stars: 'two neutron stars', mixed: e.m2 < 2.3 ? 'a black hole and a neutron star' : 'a black hole and something small', unknown: 'something nobody has weighed yet' })[kindOf(e)];
/** For waves of which no more is known than when they came: the pair in the middle of all that are. */
export const USUAL = { m1: 35.5, m2: 24.1, mpc: 2205, z: 0.4, chi: 0.05 };
/** The shape of a wave, as chirp.js tells it, from so many seconds before its strongest moment. */
export function waveOf(e, seconds = 8) {
  const { m1, m2, mpc, z, chi, mf, af } = kindOf(e) === 'unknown' ? USUAL : e;
  return chirp({ m1, m2, mpc: mpc ?? USUAL.mpc, z: z ?? 0, chi: chi ?? 0, mf, af }, seconds);
}
/** How many Suns turned into waves, or null if nobody knows. Neutron stars leave no clear answer. */
export const burned = e => (kindOf(e) === 'holes' || kindOf(e) === 'mixed' ? (e.erad ?? (e.m1 + e.m2) * (1 - leftover((e.m1 * e.m2) / (e.m1 + e.m2) ** 2, e.chi ?? 0).mass)) : null);

const MPC_M = 3.0856776e22,
  /** What the full Moon sends us, in watts for each square meter: the Sun is 14 steps of the astronomers' scale brighter, and gives 1361. */
  MOONLIGHT = 1361 / 10 ** (0.4 * 14);
/** The strongest moment of the wave as light, counted in full Moons. All of it goes through whoever stands there. */
export const moonsOf = ({ lpeak, mpc }) => (lpeak && mpc ? (lpeak * 1e49) / (4 * Math.PI * (mpc * MPC_M) ** 2) / MOONLIGHT : null);

/** How much a thing of so many meters gets longer or shorter, at most. */
export const stretched = (size, meters) => (size / 2) * meters;
export const PROTON = 1.68e-15; // meters across

/** What the universe is made of, and how fast it grows, in km a second for each megaparsec (Planck 2018). */
const MATTER = 0.3111,
  HUBBLE = 67.66;
/** How many years ago a wave set off that comes from so many megaparsecs away. The universe has grown meanwhile, so it goes back step by step until it is that far. */
export function yearsAgo(mpc) {
  const step = 1e-4,
    long = 977.79e9 / HUBBLE; // years, if it had always grown as fast as now
  let [z, way, years] = [0, 0, 0];
  while ((1 + z) * way < mpc && z < 20) {
    const then = 1 + z + step / 2,
      slice = step / Math.sqrt(MATTER * then ** 3 + 1 - MATTER);
    way += (C / HUBBLE) * slice;
    years += (long * slice) / then;
    z += step;
  }
  return years;
}

/** Somewhere in the universe, two black holes meet every two to ten minutes (Smith and Thrane 2018). How many that makes in so many seconds, at least and at most. */
export const unnoticed = seconds => [seconds / 600, seconds / 120];

// --- What happened at a place --------------------------------------------------------------------------------------------------------------
const spot = v => ({ lat: Math.asin(clamp(v[2], -1, 1)) * DEG, lon: Math.atan2(v[1], v[0]) * DEG });
/**
 * How a wave from the direction `from` on the sky went through somebody at a place. `alt` is how high above the horizon it came from, `az` its compass
 * bearing, and `ms` when it got there if it was at the middle of the Earth at that moment. If it came from below, it had crossed `rock` km of the Earth by
 * then, and had come into the ground at `other`. If it came from above, `deep` km were still ahead of it, and `other` is where it came out again.
 */
export function throughYou(from, { lat, lon }, ms) {
  const dir = apply(transpose(bodyTurn('earth', ms)), fromSky(from.ra, from.dec)),
    { up, north, east } = compass(lat, lon),
    high = dot(up, dir),
    way = 2 * high * EARTH_R; // through the ground, less than 0 if that was behind it
  return {
    alt: Math.asin(clamp(high, -1, 1)) * DEG,
    az: (Math.atan2(dot(dir, east), dot(dir, north)) * DEG + 360) % 360,
    ms: ms - ((high * EARTH_R) / C) * 1000,
    rock: Math.max(0, -way),
    deep: Math.max(0, way),
    other: spot(unit(add(up, mul(dir, -way / EARTH_R)))),
  };
}

/**
 * The wave that came closest to one of somebody's birthdays: { e, age, days }. `born` is a day like "1999-03-14", and `dayOf` tells which day it was at a
 * moment where they live, the same way. `days` is how many days after the birthday, or before it if it is less than 0. If there are two, it is the louder one.
 */
export function nearBirthday(list, born, dayOf) {
  const [year, month, day] = born.split('-').map(Number);
  let best = null;
  for (const e of list) {
    const then = Date.parse(dayOf(e.ms));
    for (const near of [-1, 0, 1]) {
      const y = new Date(then).getUTCFullYear() + near,
        days = Math.round((then - Date.UTC(y, month - 1, day)) / 864e5),
        age = y - year;
      if (age < 0 || (best && Math.abs(days) > Math.abs(best.days))) continue;
      if (!best || Math.abs(days) < Math.abs(best.days) || e.snr > best.e.snr) best = { e, age, days };
    }
  }
  return best;
}
/** Those that hold a record among all that are surely real: the heaviest pair, the one that stood out most clearly, and the one that sent the most power through us. */
export function recordsOf(list) {
  const most = value => list.filter(e => e.p === null).reduce((best, e) => ((value(e) ?? 0) > (value(best) ?? 0) ? e : best));
  return { heaviest: most(e => e.m1 + e.m2), loudest: most(e => e.snr), strongest: most(moonsOf) };
}
/** How many of them came between eleven in the evening and seven in the morning. `hourOf` tells the hour at a place. */
export const asleep = (list, hourOf) => list.filter(({ ms }) => [23, 0, 1, 2, 3, 4, 5, 6].includes(hourOf(ms))).length;

/** One row for each year, with a place from 0 to 1 for every wave in it: [{ year, waves: [{ e, at }…] }…]. */
export function calendar(list) {
  const rows = new Map();
  if (!list.length) return [];
  for (let y = new Date(list[0].ms).getUTCFullYear(); y <= new Date(list.at(-1).ms).getUTCFullYear(); y++) rows.set(y, []);
  for (const e of list) {
    const year = new Date(e.ms).getUTCFullYear(),
      [a, b] = [Date.UTC(year, 0, 1), Date.UTC(year + 1, 0, 1)];
    rows.get(year).push({ e, at: (e.ms - a) / (b - a) });
  }
  return [...rows].map(([year, waves]) => ({ year, waves }));
}

// --- The picture ---------------------------------------------------------------------------------------------------------------------------
/** Two axes across the way of a wave, and its way. `dir` points to where it came from. Nobody knows how it was turned, so that is a choice. */
export function axesOf(dir) {
  const way = mul(dir, -1),
    a = unit(cross(Math.abs(way[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], way));
  return [a, cross(way, a), way];
}
/**
 * How far something moves when a wave with these two parts goes by, each from -1 to 1. `p` is where it is, from the middle of the Earth, and `much` the share of
 * that by which it moves at the strongest moment.
 */
export function moved(p, [a, b], [plus, turned], much) {
  const x = dot(p, a) * much,
    y = dot(p, b) * much;
  return add(mul(a, plus * x + turned * y), mul(b, turned * x - plus * y));
}
/** The two parts of a wave at a moment, from -1 to 1. */
export function partsOf(wave, t) {
  const { size, turns } = wave.at(t),
    s = size / wave.peak;
  return [s * Math.cos(turns), s * Math.sin(turns)];
}

/**
 * How to show a wave. Its length on the picture is true to scale with the Earth, and only the time is slower: `slow` is how many times. `wide` is how much
 * room the picture should have around the middle of the Earth, `reach` how far the strings go, both in km, `much` how far everything moves (see moved), and
 * `from` and `to` are when the film runs, in seconds.
 */
export function planOf(wave) {
  const pitch = wave.at(0).pitch,
    long = C / pitch, // one turn of the wave where it is strongest
    wide = clamp(14 * long, 11000, 32000),
    slow = clamp(pitch / 4, (5 * C) / (2 * wide), (14 * C) / (2.55 * wide)), // no more than four turns a second, or eyes can't follow, unless that would take forever
    reach = 1.7 * wide,
    much = clamp(0.24 * Math.sqrt(long / EARTH_R), 0.045, 0.2); // short waves would only look like fur if they moved everything as far as long ones
  return { pitch, long, wide, slow, reach, much, from: -(1.25 * wide) / C - 3 / slow, to: (1.3 * wide) / C + 0.6 / slow };
}
/** A wave as a table for the graphics card: from `t0` on, every `step` seconds, both parts from -1 to 1, how strong it is, and how long one turn is, in radii of the Earth. Rows are `across` long. */
export function tableOf(wave, { pitch, reach, from, to }, across = 1024) {
  const step = 1 / (36 * Math.max(pitch, wave.stars ? pitch : 1.6 * pitch)),
    t0 = from - (1.02 * reach) / C,
    count = Math.ceil((to + (1.02 * reach) / C - t0) / step),
    down = Math.ceil(count / across),
    data = new Float32Array(across * down * 4);
  for (let i = 0; i < across * down; i++) {
    const t = t0 + i * step,
      [plus, turned] = partsOf(wave, t);
    data.set([plus, turned, Math.hypot(plus, turned), C / EARTH_R / Math.max(wave.at(t).pitch, 1)], i * 4);
  }
  return { data, across, down, t0, step };
}

/**
 * From which side to look, as a direction from the middle of the Earth: at the wave from the side, with the city in view, north not too far off, and rather by day.
 * `tall` is for pictures that are higher than wide, where the wave should come from above rather than from the side. Tries many and takes the best.
 */
export function sideOf(dir, city, tall, sun) {
  let best = null,
    least = Infinity;
  for (let i = 0; i < 1500; i++) {
    const z = 1 - (2 * i + 1) / 1500,
      a = i * 2.399963, // spread evenly over a ball, like the seeds of a sunflower
      r = Math.sqrt(1 - z * z),
      eye = [r * Math.cos(a), r * Math.sin(a), z],
      right = unit(cross([0, 0, 1], eye)),
      up = cross(eye, right),
      off = angle(eye, city) * DEG,
      slant = Math.abs(90 - angle(eye, dir) * DEG),
      steep = Math.abs(Math.atan2(dot(dir, up), Math.abs(dot(dir, right)))) * DEG, // how far from level the wave runs across the picture
      cost =
        (Math.max(0, off - 42) / 12) ** 2 + (Math.max(0, 16 - off) / 12) ** 2 + (Math.max(0, slant - 5) / 8) ** 2 + Math.max(0, 0.35 - dot(eye, sun)) ** 2 + (Math.abs(z) > 0.77 ? ((Math.abs(z) - 0.77) * 8) ** 2 : 0) + ((tall ? 74 - steep : steep - 34) / 40) ** 2;
    if (cost < least) [best, least] = [eye, cost];
  }
  return best;
}
/** Where to let a wave come from if nobody knows: down from high over the city, on the side where it looks best. */
export function anySide(city, tall) {
  const right = unit(cross([0, 0, 1], city)),
    up = cross(city, right),
    lean = (tall ? 38 : 52) * RAD,
    way = unit(add(mul(right, tall ? 0.35 : 0.8), mul(up, city[2] < 0 ? -0.6 : 0.6)));
  return unit(add(mul(city, Math.cos(lean)), mul(way, Math.sin(lean))));
}

// --- Its sound -----------------------------------------------------------------------------------------------------------------------------
/**
 * The last seconds of a wave as sound, `rate` numbers a second: { samples, octaves }. Small speakers can't play tones as low as those of black holes, so those
 * are played two octaves higher, and the very low ones three. Neutron stars get high enough by themselves.
 */
export function soundOf(wave, rate) {
  const { pitch } = wave.at(0),
    octaves = pitch > 700 ? 0 : pitch > 70 ? 2 : 3,
    seconds = octaves ? 1.2 : 6,
    after = Math.min(wave.to, 0.06) + 0.02,
    samples = new Float32Array(Math.round((seconds + after) * rate));
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate - seconds,
      { size, turns } = wave.at(t),
      begins = clamp((t + seconds) / (0.25 * seconds)),
      ends = clamp((after - t) / 0.03);
    samples[i] = (size / wave.peak) * Math.sin(2 ** octaves * turns) * begins * begins * ends * 0.8;
  }
  return { samples, octaves };
}
