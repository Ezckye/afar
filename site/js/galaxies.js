// The galaxies around us: where each of them is, and what is known of it, as tools/make-galaxies.py packed it. Lengths here are in millions of
// light-years, and places are measured from the Sun, along the axes of astro.js.
import { DEG, RAD, clamp, cross, fromSky, lerp, unit } from './math.js';

const LIGHT = 299792.458, // km a second
  HUBBLE = 67.66, // how fast space grows: km a second, for each megaparsec. Planck collaboration, 2018
  MATTER = 0.3111, // how much of what there is is matter. The rest makes it grow faster and faster
  MEGAPARSEC = 3.2615638,
  /** How old the universe would be if it had always grown at today's pace, in billions of years. */
  WHOLE = 977.792 / HUBBLE;

// --- Space that grows ---------------------------------------------------------------------------------------------------------

/**
 * Light from far away had to cross space that was growing all the time. Its waves have grown along with it, and by how much, the redshift, is what can
 * be measured. From that follow how far away something is today, and how long its light took. Both are added up here once, in small steps.
 */
const STEPS = 6000,
  FARTHEST = 1100, // the redshift of the oldest light there is
  at = i => (FARTHEST + 1) ** (i / STEPS) - 1,
  FAR = new Float64Array(STEPS + 1),
  AGO = new Float64Array(STEPS + 1);
for (let i = 1; i <= STEPS; i++) {
  const from = at(i - 1),
    to = at(i),
    z = (from + to) / 2,
    pace = Math.sqrt(MATTER * (1 + z) ** 3 + 9e-5 * (1 + z) ** 4 + 1 - MATTER); // early on, light itself was what weighed most
  FAR[i] = FAR[i - 1] + ((to - from) / pace) * (LIGHT / HUBBLE) * MEGAPARSEC;
  AGO[i] = AGO[i - 1] + ((to - from) / pace / (1 + z)) * WHOLE;
}
const along = (list, i) => {
  const n = clamp(Math.floor(i), 0, STEPS - 1);
  return lerp(list[n], list[n + 1], clamp(i - n));
};
/** How far something with this redshift is today. */
export const farOf = z => along(FAR, (Math.log1p(z) / Math.log1p(FARTHEST)) * STEPS);
/** Where that is in the lists above. */
function stepOf(mly) {
  let lo = 0,
    hi = STEPS;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (FAR[mid] < mly) lo = mid;
    else hi = mid;
  }
  return lo + clamp((mly - FAR[lo]) / (FAR[hi] - FAR[lo]));
}
/** The redshift of something that is so far away. */
export const redshiftOf = mly => (FARTHEST + 1) ** (stepOf(mly) / STEPS) - 1;
/** How long ago its light set out, in millions of years. */
export const agoOf = mly => (mly < 3 ? mly : along(AGO, stepOf(mly)) * 1000);
/** How far away the oldest light comes from: the edge of what can be seen. */
export const EDGE = FAR[STEPS];

// --- What is packed ------------------------------------------------------------------------------------------------------------

/** What kinds there are. In the same order as in make-galaxies.py. */
export const KINDS = ['unknown', 'elliptical', 'lenticular', 'Sa', 'Sb', 'Sc', 'Sd', 'irregular', 'peculiar', 'spheroidal', 'dwarf irregular', 'globular'];
const step = (n, least, most, steps) => least * (most / least) ** (n / (steps - 1)),
  /** Steps of equal ratios, once for all. */
  scale = (least, most) => Float32Array.from({ length: 256 }, (_, n) => step(n, least, most, 256)),
  LIGHTS = scale(1e-8, 1e2),
  WIDTHS = scale(1e-5, 2);

/** Those near us, one by one. */
export function openNear(buffer) {
  const bytes = new Uint8Array(buffer),
    n = new DataView(buffer).getUint32(0, true);
  let from = 4;
  const next = size => bytes.subarray(from, (from += n * size)),
    three = b => i => b[3 * i] | (b[3 * i + 1] << 8) | (b[3 * i + 2] << 16),
    two = b => i => b[2 * i] | (b[2 * i + 1] << 8),
    [a, b, c] = [three(next(3)), three(next(3)), two(next(2))],
    [light, wide, ratio, turn, kind] = [next(1), next(1), next(1), next(1), next(1)],
    [speed, group, crowd] = [two(next(2)), two(next(2)), next(1)];
  if (from !== bytes.length) throw new Error('galaxies.bin has another shape');
  const place = new Float32Array(3 * n),
    far = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    far[i] = step(c(i), 0.01, 1e4, 65536);
    const dir = fromSky((a(i) / 2 ** 24) * 360, (b(i) / (2 ** 24 - 1)) * 180 - 90);
    for (let k = 0; k < 3; k++) place[3 * i + k] = dir[k] * far[i];
  }
  const groups = new Uint16Array(n);
  let most = 0;
  for (let i = 0; i < n; i++) most = Math.max(most, (groups[i] = group(i)));
  const members = new Uint16Array(most + 1);
  for (const g of groups) if (g) members[g]++;
  return {
    n,
    /** Where each of them is, three numbers each, and how far that is from us. */
    place,
    far,
    /** How much light each gives, next to our own Galaxy, and how wide it is. */
    light: Float32Array.from(light, v => LIGHTS[v]),
    wide: Float32Array.from(wide, v => WIDTHS[v]),
    kind: Uint8Array.from(kind, v => v & 15),
    /** How crowded it is around it, from 0 to 255. */
    crowd,
    /** Which group or cluster it belongs to, and how many of each there are. 0 is none. */
    groups,
    members,
    /** All there is to know of one. */
    of: i => ({
      i,
      ra: (a(i) / 2 ** 24) * 360,
      dec: (b(i) / (2 ** 24 - 1)) * 180 - 90,
      far: far[i],
      light: LIGHTS[light[i]],
      wide: WIDTHS[wide[i]],
      ratio: ratio[i] / 255,
      /** How it is turned in the sky, in degrees from the north by way of the east, and whether anybody has written that down. */
      angle: ((turn[i] & 127) / 127) * 180,
      sure: turn[i] > 127,
      kind: KINDS[kind[i] & 15],
      /** Whether it has a bar: "", "none", "slight" or "strong". */
      bar: ['', 'none', 'slight', 'strong'][(kind[i] >> 4) & 3],
      /** How anybody knows how far it is: from its "redshift", or it was "measured", itself or its "group". */
      how: ['redshift', 'measured', 'group', 'redshift'][kind[i] >> 6],
      /** How fast it moves away from us, in km a second. */
      speed: speed(i) - 1000,
      group: groups[i],
    }),
  };
}

/** One part of the great map of the Sloan survey: eight bytes for each. */
export function openSloan(buffer) {
  const words = new Uint32Array(buffer),
    n = words.length / 2,
    place = new Float32Array(3 * n),
    look = new Uint8Array(4 * n);
  for (let i = 0; i < n; i++) {
    const a = words[2 * i],
      b = words[2 * i + 1],
      ra = ((a >>> 13) / (2 ** 19 - 1)) * 2 * Math.PI,
      dec = ((b >>> 13) / (2 ** 19 - 1)) * 84 * RAD - 12 * RAD,
      far = ((((a & 8191) << 2) | ((b >>> 11) & 3)) / 32767) * 8500,
      c = Math.cos(dec) * far;
    place[3 * i] = c * Math.cos(ra);
    place[3 * i + 1] = c * Math.sin(ra);
    place[3 * i + 2] = Math.sin(dec) * far;
    look[4 * i] = ((b >>> 7) & 15) * 17; // blue to red
    look[4 * i + 1] = ((b >>> 3) & 15) * 17; // how bright
    look[4 * i + 2] = ((b & 7) * 255) / 7; // how crowded it is there
    look[4 * i + 3] = 0;
  }
  return { n, place, look };
}
/** How much light one of the great map gives, next to our own Galaxy, from the second of its four numbers. */
export const lightOf = byte => 0.01 * 1600 ** (byte / 255);

/** Quasars: [name, ra, dec, redshift, how bright it looks]. */
export function openQuasars(rows) {
  const place = new Float32Array(3 * rows.length),
    look = new Uint8Array(4 * rows.length);
  rows.forEach(([, ra, dec, z, mag], i) => {
    const far = farOf(z);
    fromSky(ra, dec).forEach((v, k) => (place[3 * i + k] = v * far));
    look.set([0, clamp((20 - (mag ?? 18)) / 8, 0.1, 1) * 255, 140, 0], 4 * i);
  });
  return { n: rows.length, place, look };
}

/**
 * How a galaxy lies in space: the way its disk faces, and a way along its long side, from how it looks in our sky. A round disk that looks half as wide as
 * it is long leans by 60 degrees. Which side of it is nearer, its shape doesn't tell, so `flip` picks one.
 */
export function lying({ ra, dec, ratio, angle }, flip) {
  const out = fromSky(ra, dec),
    north = [-Math.sin(dec * RAD) * Math.cos(ra * RAD), -Math.sin(dec * RAD) * Math.sin(ra * RAD), Math.cos(dec * RAD)],
    east = unit(cross(north, out)),
    [c, s] = [Math.cos(angle * RAD), Math.sin(angle * RAD)],
    long = [0, 1, 2].map(k => north[k] * c + east[k] * s),
    short = cross(out, long),
    // Seen exactly from the side a disk would still not look like a line, because it is a fifth as thick as it is wide.
    lean = Math.acos(Math.sqrt(clamp((ratio * ratio - 0.03) / 0.97))) * (flip ? -1 : 1);
  return { long, up: unit([0, 1, 2].map(k => -out[k] * Math.cos(lean) + short[k] * Math.sin(lean))), lean: Math.abs(lean) * DEG };
}

/** The page of a galaxy on the map, by [name, catalog number, what it is] in our list of the sky's sights, or null if it isn't on the map. */
export const onMap = ([, code, what]) =>
  ELSEWHERE[code] ?? (/galaxy/i.test(what) && !ABSENT.has(code) ? `@${slugOf(code.replace(/^M(?=\d)/, 'M '))}` : null);
/** Some have another number on the map, and some clusters a page. */
const ELSEWHERE = {
    M102: '@ngc-5866',
    LMC: '@large-magellanic-cloud',
    SMC: '@small-magellanic-cloud',
    'NGC 3180': '@ngc-3184',
    'NGC 4038': '@antennae',
    'NGC 4676': '@mice-galaxies',
    'NGC 5906': '@ngc-5907',
    'NGC 6622': '@ngc-6621',
    'NGC 6845': '@klemola-30',
    'IC 5173': '@southern-integral-sign',
    'ACO 426': 'perseus',
    'ACO 1060': 'hydra',
    'ACO 1656': 'coma',
    'ACO 2151': 'hercules',
  },
  /** And these aren't on it. They are too faint for the surveys, or behind the disk of our own Galaxy, or there is more than one of them. */
  ABSENT = new Set(
    `NGC 3745|NGC 3750|NGC 3754|NGC 4170|IC 1365|PGC 2248|PGC 2345|PGC 2796|PGC 2906|PGC 14212|PGC 14225|PGC 17716|PGC 26071|PGC 29152|PGC 31923|PGC 32907|PGC 34696|PGC 36723|PGC 36733|PGC 36742|PGC 41861|PGC 42911|PGC 43345|PGC 44014|PGC 45927|PGC 49560|PGC 50779|PGC 52283|PGC 58985|PGC 64180|PGC 69457|PGC 71938|PGC 86622|PGC 139235|VV 786|ESO 252-18A`.split(
      '|',
    ),
  );
/** "NGC 1275" as it stands in an address: "ngc-1275". */
export const slugOf = name =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f’']/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9+]+/g, '-')
    .replace(/^-|-$/g, '');
