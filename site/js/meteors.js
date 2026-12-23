// Meteor showers: which are on, when each is at its best, how many meteors you would see from where you are, and how they fly.
import { EARTH_R, earth, lookToward } from './astro.js';
import { night, sunHeight, moonSky } from './place.js';
import { RAD, clamp, dot, fromSky, lerp, mul, sub } from './math.js';

const DAY = 864e5,
  MIN = 6e4;

/**
 * From the calendar of the International Meteor Organization for 2027. For each shower: its first and last day, as month * 100 + day; where
 * the Sun is among the stars at the peak, in degrees, which is the same point of Earth's trip every year; the spot in the sky that the
 * meteors come from; how fast they are, in km a second; how many times more there are with each step that they get fainter; and how many an
 * hour one person sees at the peak under a perfect sky with that spot overhead. 0 means that it can be anything: one or so most years.
 *
 * The last list says how sharp the peak is, where that has been measured (Jenniskens, 1994): how steeply it rises and falls and, for some,
 * how much of it is a broad hump under a sharp peak, and how steeply that rises and falls.
 */
const TABLE = {
  quadrantids: ['Quadrantids', 1228, 112, 283.15, 230, 49, 41, 2.1, 80, [2.5, 2.5, 0.15, 0.37, 0.45]],
  gammaUrsaeMinorids: ['Gamma Ursae Minorids', 110, 122, 298, 228, 67, 31, 3, 3],
  alphaCentaurids: ['Alpha Centaurids', 131, 220, 319.4, 211, -58, 58, 2, 6, [0.18, 0.18]],
  lyrids: ['Lyrids', 414, 430, 32.32, 271, 34, 49, 2.1, 18, [0.22, 0.22]],
  piPuppids: ['Pi Puppids', 415, 428, 33.5, 110, -45, 18, 2, 0],
  etaAquariids: ['Eta Aquariids', 419, 528, 45.5, 338, -1, 66, 2.4, 50, [0.08, 0.08]],
  etaLyrids: ['Eta Lyrids', 505, 514, 50, 291, 43, 43, 3, 3],
  arietids: ['Daytime Arietids', 514, 624, 76.7, 43, 24, 38, 2.8, 30],
  juneBootids: ['June Bootids', 622, 702, 90.3, 221, 48, 18, 2.2, 0],
  julyPegasids: ['July Pegasids', 701, 720, 108, 347, 11, 63, 3, 3],
  julyDraconids: ['July Gamma Draconids', 725, 731, 125.13, 280, 51, 27, 3, 5],
  capricornids: ['Alpha Capricornids', 703, 815, 128, 307, -10, 23, 2.5, 5, [0.041, 0.041]],
  deltaAquariids: ['Southern Delta Aquariids', 712, 823, 128, 340, -16, 41, 2.5, 25, [0.091, 0.091]],
  etaEridanids: ['Eta Eridanids', 731, 819, 135, 41, -11, 64, 3, 3],
  perseids: ['Perseids', 717, 824, 140, 48, 58, 59, 2.2, 110, [0.35, 0.35, 0.25, 0.05, 0.092]],
  kappaCygnids: ['Kappa Cygnids', 803, 828, 144, 286, 59, 23, 3, 3, [0.069, 0.069]],
  aurigids: ['Aurigids', 828, 905, 158.6, 91, 39, 66, 2.5, 6, [0.19, 0.19]],
  septemberPerseids: ['September Epsilon Perseids', 905, 921, 166.7, 48, 40, 64, 2.5, 8],
  camelopardalids: ['October Camelopardalids', 1005, 1006, 192.58, 164, 79, 47, 2.5, 5],
  draconids: ['Draconids', 1006, 1010, 195.4, 263, 56, 20, 2.6, 5],
  epsilonGeminids: ['Epsilon Geminids', 1014, 1027, 205, 102, 27, 70, 3, 3, [0.082, 0.082]],
  orionids: ['Orionids', 1002, 1107, 208, 95, 16, 66, 2.5, 20, [0.12, 0.12]],
  leonisMinorids: ['Leonis Minorids', 1019, 1027, 211, 162, 37, 62, 3, 2, [0.14, 0.14]],
  southernTaurids: ['Southern Taurids', 920, 1120, 223, 52, 15, 27, 2.3, 7, [0.026, 0.026]],
  northernTaurids: ['Northern Taurids', 1020, 1210, 230, 58, 22, 29, 2.3, 5, [0.026, 0.026]],
  leonids: ['Leonids', 1106, 1130, 235.27, 152, 22, 71, 2.5, 15, [0.55, 0.55, 0.17, 0.025, 0.15]],
  monocerotids: ['Alpha Monocerotids', 1115, 1125, 239.32, 117, 1, 65, 2.4, 0],
  novemberOrionids: ['November Orionids', 1114, 1206, 246, 91, 16, 43, 3, 3],
  phoenicids: ['Phoenicids', 1120, 1205, 249.5, 8, -27, 15, 2.8, 0],
  andromedids: ['Andromedids', 1112, 1210, 254, 25, 51, 18, 3, 5],
  puppidVelids: ['Puppid-Velids', 1201, 1215, 255, 123, -45, 44, 2.9, 10, [0.034, 0.034]],
  decemberMonocerotids: ['December Monocerotids', 1201, 1219, 257, 100, 8, 41, 3, 3, [0.25, 0.25]],
  sigmaHydrids: ['Sigma Hydrids', 1203, 1220, 257, 125, 2, 58, 3, 7, [0.1, 0.1]],
  geminids: ['Geminids', 1204, 1220, 262.2, 112, 33, 35, 2.6, 150, [0.59, 0.81, 0.2, 0.09, 0.31]],
  ursids: ['Ursids', 1217, 1226, 270.7, 217, 76, 33, 2.8, 10, [0.9, 0.9, 0.17, 0.08, 0.2]],
  comaeBerenicids: ['Comae Berenicids', 1204, 130, 271, 164, 29, 65, 3, 3],
};

/** What stays the same from year to year. */
export const SHOWERS = Object.fromEntries(
  Object.entries(TABLE).map(([key, [name, first, last, sun, ra, dec, speed, faint, best, shape]]) => [
    key,
    { key, name, first, last, sun, ra, dec, from: fromSky(ra, dec), speed, faint, best: best || 1, varies: !best, shape },
  ]),
);

/**
 * Nights when it rained shooting stars, by shower and year: when it was at its worst, how many an hour that was under a perfect sky with
 * their spot overhead, how many minutes before and after there were half as many, and a place that saw it. The figures for 1833 and 1966 are
 * from Brown (1999), for 2001 from the International Meteor Organization, and for 1933 from Ellison, who stood there and counted.
 */
export const STORMS = {
  'leonids/1833': {
    ms: Date.parse('1833-11-13T09:00Z'),
    best: 60000,
    half: [140, 100],
    place: { name: 'New Haven, Connecticut', lat: 41.31, lon: -72.93, tz: 'America/New_York' },
  },
  'draconids/1933': {
    ms: Date.parse('1933-10-09T20:10Z'),
    best: 7000,
    half: [20, 32],
    place: { name: 'Armagh, Northern Ireland', lat: 54.35, lon: -6.65, tz: 'Europe/London' },
  },
  'leonids/1966': {
    ms: Date.parse('1966-11-17T11:54Z'),
    best: 90000,
    half: [16, 16],
    place: { name: 'Kitt Peak, Arizona', lat: 31.96, lon: -111.6, tz: 'America/Phoenix' },
  },
  /** Much of Asia and Australia saw this one, so if you live there, see it from your own place. */
  'leonids/2001': {
    ms: Date.parse('2001-11-18T18:20Z'),
    best: 2600,
    half: [75, 60],
    place: { name: 'the hills of South Korea', lat: 36.2, lon: 128.9, tz: 'Asia/Seoul' },
    wide: true,
  },
};
for (const [key, storm] of Object.entries(STORMS)) {
  const [of, year] = key.split('/');
  Object.assign(storm, { key, of, year: +year });
}

/** How far Earth is along its orbit, counted by where the Sun is among the stars, in degrees. */
export function solarLongitude(ms) {
  const [x, y, z] = earth(ms),
    tilt = 23.4392911 * RAD;
  return ((Math.atan2(-y * Math.cos(tilt) - z * Math.sin(tilt), -x) / RAD) % 360 + 360) % 360;
}
const turned = (a, b) => ((a - b + 540) % 360) - 180; // from b to a, the short way
/** When a shower peaks, in the year nearest to `ms`. */
export function peakOf(key, ms) {
  let t = ms;
  for (let i = 0; i < 6; i++) t += (turned(SHOWERS[key].sun, solarLongitude(t)) / 360) * 365.2422 * DAY;
  return t;
}
/** Its first and last moment around a peak. */
export function spanOf(key, peak) {
  const { first, last } = SHOWERS[key],
    day = (code, year) => Date.UTC(year, Math.floor(code / 100) - 1, code % 100),
    year = new Date(peak).getUTCFullYear(),
    from = [year - 1, year].map(y => day(first, y)).findLast(t => t <= peak),
    to = [year, year + 1].map(y => day(last, y) + DAY).find(t => t > peak);
  return [from, to];
}

/** How many an hour, under a perfect sky with their spot overhead. */
export function strength(key, ms, peak = peakOf(key, ms)) {
  const { shape, best, sun } = SHOWERS[key],
    [from, to] = spanOf(key, peak);
  if (ms < from || ms > to) return 0;
  const off = turned(solarLongitude(ms), sun),
    side = off < 0 ? 0 : 1;
  if (!shape) return best * 10 ** (-(ms - peak) / ((side ? to : from) - peak)); // a tenth of it is left on the first and the last day
  const [up, down, broad = 0, slowUp = 0, slowDown = 0] = shape,
    drop = (a, b) => 10 ** (-Math.abs(off) * (side ? b : a));
  return best * ((1 - broad) * drop(up, down) + broad * drop(slowUp, slowDown));
}
/** The same during a storm. */
export const stormAt = ({ ms: peak, best, half }, ms) => best * 0.5 ** (((ms - peak) / MIN / half[ms < peak ? 0 : 1]) ** 2);

/**
 * The faintest stars you can see far from any city, by how bright the Moon and the last of the twilight make the sky. The sky is added up
 * in light, with a perfect night as one; the Moon's share is after Krisciunas and Schaefer (1991), and so is its loss in the air when low.
 */
export function faintest(place, ms) {
  const { el, lit } = moonSky(place, ms),
    sun = sunHeight(place, ms),
    dusk = 10 ** (0.4 * (21.6 - 14 + (sun + 6))), // a magnitude for each degree
    phase = Math.acos(clamp(2 * lit - 1, -1, 1)) / RAD, // 0 when full
    air = 1 / Math.max(0.06, Math.sin(el * RAD)),
    moon = el > 0 ? 26 * 10 ** (-0.4 * (0.026 * phase + 4e-9 * phase ** 4 + 0.172 * (air - 1.15))) : 0,
    sky = 21.6 - 2.5 * Math.log10(1 + dusk + moon);
  return 7.93 - 5 * Math.log10(10 ** (4.316 - sky / 5) + 1);
}
/** What is left of so many an hour, for one person far from city lights: `rate` is under a perfect sky with their spot `from` overhead. */
export function seenFrom(place, { from, faint }, rate, ms) {
  const { el } = lookToward(place, from, ms);
  return el <= 0 ? 0 : rate * Math.sin(el * RAD) * faint ** (Math.min(6.5, faintest(place, ms)) - 6.5);
}
/** The best moment in the dark hours of one night: { ms, count, az, el }. Null if their spot stays below the horizon. */
export function bestOf(place, key, dark, peak) {
  let best = null;
  const shower = SHOWERS[key];
  for (let t = dark.start; t <= dark.end; t += 20 * MIN) {
    const count = seenFrom(place, shower, strength(key, t, peak), t);
    if (count > (best?.count ?? 0)) best = { ms: t, count };
  }
  return best && { ...best, ...lookToward(place, shower.from, best.ms) };
}
/** The best moment of the nights around a peak, with the dark hours it falls in: { ms, count, az, el, dark }. */
export function bestNear(place, key, peak) {
  let best = null,
    from = peak - 1.5 * DAY;
  for (let i = 0; i < 3; i++) {
    const dark = night(place, from);
    if (!dark || dark.start > peak + 1.2 * DAY) break;
    const found = bestOf(place, key, dark, peak);
    if (found && !(found.count <= best?.count)) best = { ...found, dark };
    from = dark.end + 60 * MIN;
  }
  return best;
}

/**
 * How bright they are, on the scale of the stars, among those that people notice. Faint ones are the most common but also the easiest to
 * miss: of those three steps above the faintest star you see one in fifteen, and of those six steps above it more than half (Koschack and
 * Rendtel, 1990). Returns what turns a number from 0 to 1 into the brightness of one of them.
 */
export function brightnesses(faint, limit) {
  const steps = [];
  let sum = 0;
  for (let mag = -6; mag <= limit; mag += 0.25) steps.push([mag, (sum += faint ** mag / (1 + 10 ** (0.47 * (5.8 - limit + mag))))]);
  return luck => steps.find(([, so]) => so >= luck * sum)[0];
}
/**
 * How one of them flies, for someone who sees it light up in the direction `dir`: from where to where, in km from their eyes, and for how
 * long. A shower flies side by side, like rain, so all seem to come from the one spot `from`. `up` is overhead, and `bright` runs from 0 to 1.
 */
export function flight(dir, { from, speed }, up, bright) {
  const high = 88 + speed * 0.36, // the fast ones light up sooner
    down = EARTH_R * dot(dir, up),
    far = Math.sqrt(down ** 2 + 2 * EARTH_R * high + high ** 2) - down,
    long = Math.min(140, lerp(9, 28, bright) / Math.max(0.1, dot(from, up))), // near the horizon they skim the air
    start = mul(dir, far);
  return { start, end: sub(start, mul(from, long)), seconds: long / speed };
}
