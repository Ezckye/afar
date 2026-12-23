// Asteroids: how more than a million and a half of them fit in one file, where each of them is at any moment, and how they are named.
// The tool that makes the files reads this too. The graphics card does the same sums as `unpack` and `along`, in gl/rocks.js.
import { RAD } from './math.js';
import { AU, DAY, ECLIPTIC_UP } from './astro.js';

/** How many bytes each has in asteroids.bin, for its path, and in asteroid-ids.bin, for who it is. */
export const PATH = 12,
  CARD = 20;

/** The kinds, in the order of their numbers in the file. */
export const GROUPS = ['belt', 'near', 'hilda', 'ahead', 'behind', 'between', 'beyond'];

const TURN = 2 * Math.PI,
  [, TILT_SIN, TILT_COS] = ECLIPTIC_UP.map(Math.abs);
/** The slightest and the longest path that fits, in times the distance from the Earth to the Sun. Steps are as many percent everywhere: 0.004. */
export const LEAST = 0.3,
  STEP = Math.log(1e5) / (2 ** 18 - 1);
/** The Sun's pull: how far something as far from the Sun as the Earth is goes around it in a day. */
export const PACE = 0.01720209895;

/** The first asteroid was found on the first day of 1801. Days are counted from there. */
export const FIRST = Date.UTC(1801, 0, 1);
const LATELY = (Date.UTC(1990, 0, 1) - FIRST) / DAY,
  EARLY_STEPS = 1500,
  EARLY = LATELY / EARLY_STEPS;
/** The day it was found, in steps of 10 days since 1990 and 46 before, when there were only a few in a year. */
export const foundCode = day =>
  Math.max(0, Math.min(4095, Math.floor(day < LATELY ? day / EARLY : EARLY_STEPS + (day - LATELY) / 10)));
export const foundDay = code => (code < EARLY_STEPS ? code * EARLY : LATELY + (code - EARLY_STEPS) * 10);

/** Number k of thing i, always the same: 0 to 1. As in gl/shared.js. */
export function rnd(i, k) {
  let x = (Math.imul(i, 7919) + Math.imul(k, 104729) + 13) >>> 0;
  x = (Math.imul(x, 747796405) + 2891336453) >>> 0;
  x = Math.imul((x >>> ((x >>> 28) + 4)) ^ x, 277803737) >>> 0;
  return (((x >>> 22) ^ x) >>> 8) / 16777216;
}

/**
 * One path, as three whole numbers. `a` is its size, `e` how far it is from round, `i` its tilt, `node`, `peri` and `mean` its angles, all in
 * degrees, `found` the day it was found, and `size` and `group` are up to 15 and 7. `risk` is for those that must be watched.
 */
export function pack({ a, e, i, node, peri, mean, found, size, group, risk }) {
  const share = (x, bits) => Math.min(2 ** bits - 1, Math.max(0, Math.floor(x * 2 ** bits))),
    around = (x, bits) => share((((x % 360) + 360) % 360) / 360, bits);
  return [
    ((Math.min(2 ** 18 - 1, Math.max(0, Math.round(Math.log(a / LEAST) / STEP))) << 14) | around(mean, 14)) >>> 0,
    ((around(node, 12) << 20) | (around(peri, 12) << 8) | (size << 4) | ((risk ? 1 : 0) << 3) | group) >>> 0,
    // Steps are finer where paths are long and thin, and where they are nearly flat. Most are flat.
    ((share(1 - Math.sqrt(1 - Math.min(e, 0.99999)), 10) << 22) | (share(Math.sqrt(i / 180), 10) << 12) | foundCode(found)) >>> 0,
  ];
}

/**
 * And back, for number n of the file. It lies somewhere within a step, always at the same place, because millions of them on a grid would show
 * the grid. Angles are in radians here.
 */
export function unpack([x, y, z], n) {
  const shift = k => rnd(n, k),
    long = 1 - ((z >>> 22) + shift(4)) / 1024,
    tilt = (((z >>> 12) & 1023) + shift(5)) / 1024;
  return {
    a: LEAST * Math.exp(((x >>> 14) + shift(0) - 0.5) * STEP),
    mean: (((x & 16383) + shift(1)) / 16384) * TURN,
    node: (((y >>> 20) + shift(2)) / 4096) * TURN,
    peri: ((((y >>> 8) & 4095) + shift(3)) / 4096) * TURN,
    e: 1 - long * long,
    i: tilt * tilt * Math.PI,
    size: (y >>> 4) & 15,
    risk: !!((y >>> 3) & 1),
    group: y & 7,
    found: foundDay(z & 4095),
  };
}

/** The angle from the middle of a path to where something is, given how far around it would be if it always went at the same speed. */
export function anomaly(mean, e) {
  const m = nearest(mean);
  let E = m + 0.85 * e * Math.sign(m);
  for (let k = 0; k < 6; k++) {
    const s = e * Math.sin(E),
      c = e * Math.cos(E),
      f = E - s - m,
      g = 1 - c;
    E -= f / (g - (0.5 * f * s) / g); // Halley's way, which gets there faster than Newton's
  }
  return E;
}

/** The two directions of a path, toward its lowest point and a quarter of a turn on from there, on the axes that the whole page uses. */
export function axesOf({ node, peri, i }) {
  const [cn, sn, cp, sp, ci, si] = [Math.cos(node), Math.sin(node), Math.cos(peri), Math.sin(peri), Math.cos(i), Math.sin(i)],
    turned = (x, y, z) => [x, y * TILT_COS - z * TILT_SIN, y * TILT_SIN + z * TILT_COS];
  return [
    turned(cn * cp - sn * sp * ci, sn * cp + cn * sp * ci, sp * si),
    turned(-cn * sp - sn * cp * ci, -sn * sp + cn * cp * ci, cp * si),
  ];
}

/** How far it goes around in a day, in radians, and in how many years it does so once. */
export const paceOf = a => PACE / (a * Math.sqrt(a));
export const yearsOf = a => a * Math.sqrt(a);

/** How far Jupiter goes in a day, and where it would be at a moment if it always went at the same speed, as an angle from the spring point. */
export const JUPITER = (3034.74612775 * RAD) / 36525;
export const jupiterAt = ms => 34.39644051 * RAD + (JUPITER * (ms - Date.UTC(2000, 0, 1, 12))) / DAY;
/**
 * Jupiter doesn't let go of the Trojans and the Hildas. On average the first go around once for each of its rounds, and the second three times for
 * every two. If one is ahead of that, it swings back, over and over, taking a century or more for each swing. So by the group's number: how
 * many rounds for one of Jupiter's, and how far a swing gets in a day, in radians.
 */
export const HELD = { 2: [1.5, TURN / (270 * 365.25)], 3: [1, TURN / (148 * 365.25)], 4: [1, TURN / (148 * 365.25)] };
/** How far from the lowest point of its path something would be if it always went at the same speed, so many days after the date of the file, `epoch`. */
export function meanAt(o, days, epoch) {
  const own = paceOf(o.a);
  if (!HELD[o.group]) return o.mean + own * days;
  const [rounds, swing] = HELD[o.group],
    pace = rounds * JUPITER,
    low = o.node + o.peri,
    jupiter = jupiterAt(epoch),
    // How far it is ahead of the middle of its swing on the date of the file.
    off = o.group === 2 ? -nearest(3 * jupiter - 2 * o.mean - 3 * low) / 2 : nearest(o.mean + low - jupiter - ((o.group === 3 ? 1 : -1) * TURN) / 6);
  return o.mean + pace * days + off * (Math.cos(swing * days) - 1) + ((own - pace) / swing) * Math.sin(swing * days);
}
const nearest = angle => angle - TURN * Math.round(angle / TURN);

/** Where something is, in km from the Sun, so many days after the date of the file. */
export const placeOf = (o, days, epoch) => along(o, anomaly(meanAt(o, days, epoch), o.e));
/** The point of its path at an angle from the middle, 0 to 2π, in km from the Sun. */
export function along(o, E) {
  const [p, q] = (o.axes ??= axesOf(o)),
    x = o.a * (Math.cos(E) - o.e) * AU,
    y = o.a * Math.sqrt(1 - o.e * o.e) * Math.sin(E) * AU;
  return [p[0] * x + q[0] * y, p[1] * x + q[1] * y, p[2] * x + q[2] * y];
}

/** Counts how many were known at a moment, from how many were found in each month since the first. */
export function tally(months) {
  const sums = [0],
    monthAt = ms => {
      const d = new Date(ms),
        [y, m] = [d.getUTCFullYear(), d.getUTCMonth()],
        from = Date.UTC(y, m);
      return (y - 1801) * 12 + m + (ms - from) / (Date.UTC(y, m + 1) - from);
    };
  for (const n of months) sums.push(sums.at(-1) + n);
  return ms => {
    const at = Math.max(0, Math.min(months.length, monthAt(ms))),
      i = Math.floor(at);
    return Math.round(sums[i] + (months[i] ?? 0) * (at - i));
  };
}

/* ---------- Names ---------- */

/** I is left out, because it looks like a 1. */
const LETTERS = 'ABCDEFGHJKLMNOPQRSTUVWXYZ',
  SURVEYS = ['P-L', 'T-1', 'T-2', 'T-3'];
/** Days on which most of the asteroids of four old photographic surveys were found. */
const SURVEY_DAYS = [Date.UTC(1960, 8, 24), Date.UTC(1971, 2, 25), Date.UTC(1973, 8, 29), Date.UTC(1977, 9, 16)];

/**
 * An asteroid is first called after when it was found, such as 1999 JU3: J is the first half of May, and U3 counts on from A to Z and around again.
 * That fits in one whole number, and they sort in the order in which they were handed out. 0 if it is no such name.
 */
export function codeOf(text) {
  const survey = text.match(/^(\d{1,4}) (P-L|T-[123])$/);
  if (survey) return ((25 + SURVEYS.indexOf(survey[2])) << 19) | (+survey[1] << 5);
  const [, old, year, half, letter, count] = text.match(/^(A(?=\d{3} )|)(\d{3,4}) ([A-HJ-Y])([A-HJ-Z]?)(\d{0,5})$/) ?? [];
  if (!year || (count && !letter)) return 0;
  const y = old ? 1000 + +year : +year;
  if (y < 1801 || y > 2055 || +count > 16383) return 0;
  return (
    (((y - 1800) << 24) |
      ((LETTERS.indexOf(half) + 1) << 19) |
      ((+count | (old ? 8192 : 0)) << 5) |
      (letter ? LETTERS.indexOf(letter) + 1 : 0)) >>>
    0
  );
}
/** The same for what people type: 1999 ju3, 1999JU3 or 1999-ju3. */
export function readCode(typed) {
  const [, count, survey] = typed.match(/^(\d{1,4})[ -](p-?l|t-?[123])$/i) ?? [];
  if (survey) return codeOf(`${count} ${survey.toUpperCase().replace(/-?(.)$/, '-$1')}`);
  const [, year, letters, n] = typed.match(/^(a?\d{3,4})[ -]?([a-z]{1,2})[ -]?(\d{0,5})$/i) ?? [];
  return year ? codeOf(`${year.toUpperCase()} ${letters.toUpperCase()}${+n || ''}`) : 0;
}
export function nameOf(code) {
  const y = code >>> 24,
    half = (code >>> 19) & 31,
    count = (code >>> 5) & 16383,
    letter = code & 31;
  if (!code) return '';
  if (!y) return `${count} ${SURVEYS[half - 25]}`;
  const old = y < 125 && count & 8192; // names from before 1925 were made up later, and start with an A
  return `${old ? 'A' + String(y + 1800).slice(1) : y + 1800} ${LETTERS[half - 1]}${letter ? LETTERS[letter - 1] : ''}${(old ? count - 8192 : count) || ''}`;
}
/** The half month that a name stands for: its first day and the day after its last, in ms. */
export function whenOf(code) {
  const y = (code >>> 24) + 1800,
    half = ((code >>> 19) & 31) - 1;
  if (y === 1800) return half >= 24 ? [SURVEY_DAYS[half - 24], SURVEY_DAYS[half - 24] + DAY] : null;
  return [Date.UTC(y, half >> 1, half % 2 ? 16 : 1), Date.UTC(y, (half >> 1) + (half % 2), half % 2 ? 1 : 16)];
}

/* ---------- Who it is ---------- */

/** Sizes and lengths of days are kept on scales with steps of so many percent. 0 is for those that nobody has measured. */
const scale = (least, most, bits) => {
  const k = Math.log(most / least) / (2 ** bits - 2);
  return {
    code: x => (x > 0 ? Math.max(1, Math.min(2 ** bits - 1, 1 + Math.round(Math.log(x / least) / k))) : 0),
    value: c => (c ? least * Math.exp((c - 1) * k) : null),
  };
};
const WIDE = scale(0.0005, 3000, 12), // km
  LIGHT = scale(0.01, 1, 8), // the share of sunlight that it throws back
  SPIN = scale(0.003, 20000, 13); // hours

/**
 * What the file with who they are says about one of them: its `number`, if it has one, the `code` of its first name, the day it was `found` and
 * whether that is known `exactly`, how bright it is (`H`), whether it must be watched, `finder` as a place in the list of finders, its size in
 * km, how light it is, the hours in its day, in how many years it was seen (`times`), the last of them, and for those seen in only one, for
 * how many days (`arc`).
 */
export function writeCard(view, at, c) {
  const u = Math.min(511, c.arc ?? 0);
  view.setUint32(at, ((c.number << 8) | Math.min(255, c.times)) >>> 0, true);
  view.setUint32(at + 4, c.code, true);
  view.setUint32(at + 8, ((c.found << 15) | ((c.exactly ? 1 : 0) << 14) | ((c.risk ? 1 : 0) << 13) | brightCode(c.H)) >>> 0, true);
  view.setUint32(at + 12, ((c.finder << 18) | (WIDE.code(c.wide) << 6) | (u >> 3)) >>> 0, true);
  view.setUint32(at + 16, ((LIGHT.code(c.light) << 24) | (SPIN.code(c.day) << 11) | (Math.max(0, c.last - 1800) << 3) | (u & 7)) >>> 0, true);
}
const brightCode = H => (Number.isFinite(H) ? Math.max(1, Math.min(8191, Math.round((H + 5) * 100))) : 0);

export function readCard(view, at = 0) {
  const [a, code, b, c, d] = [0, 4, 8, 12, 16].map(k => view.getUint32(at + k, true)),
    H = b & 8191;
  return {
    number: a >>> 8,
    times: a & 255,
    code,
    found: b >>> 15,
    exactly: !!((b >>> 14) & 1),
    risk: !!((b >>> 13) & 1),
    H: H ? (H - 500) / 100 : null,
    finder: c >>> 18,
    wide: WIDE.value((c >>> 6) & 4095),
    light: LIGHT.value(d >>> 24),
    day: SPIN.value((d >>> 11) & 8191),
    last: ((d >>> 3) & 255) + 1800,
    arc: ((c & 63) << 3) | (d & 7),
  };
}

/** How wide something is, from how bright it is and how much of the light it throws back. */
export const wideFrom = (H, light) => (1329 / Math.sqrt(light)) * 10 ** (-H / 5);
