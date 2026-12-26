// What eyes would make of the famous photos of space. Somebody stands right in front of the thing, so close that it fills the view, and looks. At the same moment, Hubble opens its shutter at home.
//
// It is a race between two ways to see. Up there, far more of its light falls into an eye each second than into the telescope down here. But an eye starts anew after about a tenth of a
// second, and a camera adds up everything for hours. And the cells that eyes use at night know no colors.
//
// Everything here is plain calculation. scene/eyes.js draws it, app/eyes.js runs the page, and the photos, the maps of how bright each thing is and its stars are made by tools/make-eyes.py.
import { RAD, clamp, smooth } from './math.js';

/** So wide is the longer side of a photo for whoever stands in front of it, in degrees. */
export const FILLS = 70;
/** After so many seconds an eye starts anew: what has fallen into it before no longer counts. */
export const KEEPS = 0.1;
/** The moment at which the race begins, in seconds. There is no zero on a strip where ten times as long is always equally far. */
export const FIRST = 1e-3;
/** After so many minutes in the dark, eyes are as good as they get. */
export const READY = 40;

/** What light falls through, in cm²: the pupil of a young eye in the dark, 7 mm wide, and Hubble's mirror of 2.4 m, of which the middle third is covered. */
const PUPIL = Math.PI * 0.35 ** 2,
  MIRROR = Math.PI * (120 ** 2 - 39.6 ** 2),
  /** How much of the sky its cameras see at once, in square minutes of arc (https://hst-docs.stsci.edu/hsp). */
  WFC3 = 2.7 ** 2,
  ACS = (202 / 60) ** 2,
  WFPC2 = 5.7,
  /** Which colors the day cells see: the green of oxygen, and the white of many stars together or of fast electrons. */
  GREEN = [0.52, 1, 0.8],
  WHITE = [1, 0.97, 0.9];
/**
 * The nine photos. `photo` is the name that ESA gave it, `w` and `h` how large our copy is, `wide` how many minutes of arc it shows from its left to its right, `ra`, `dec` and `turn` where it lies on
 * the sky, `ly` how far away the thing is,
 * `took` for how many seconds Hubble looked, `when`, and `field` how much its camera saw at once. `clear` is how many times brighter it is without the dust on the way to us, `day` how
 * bright it is to the eye's cells for the day against those for the night, and `hue` which color the first ones see. `look` is the spot at which the film looks closer, from the upper left corner of the
 * photo, and `cut` where the line stands at first.
 *
 * How long: for the Pillars, the Cat's Eye, the Butterfly and both galaxies, see NASA's page of each photo. Orion: 104 fields with 1915 seconds each (Robberto et al. 2013,
 * https://arxiv.org/abs/1304.4866, table 3). Ring: O'Dell et al. 2013 (https://arxiv.org/abs/1301.6636). Crab: eight fields with 11,700 seconds each (program 8222,
 * https://www.stsci.edu/hst-program-info/download/hst/list/8222/). Veil: six with 6345 (program 14056, https://archive.stsci.edu/prepds/heritage/veil/).
 */
export const SIGHTS = {
  pillars: { photo: 'heic1501a', w: 1534, h: 1600, wide: 4.529, ra: 274.719657, dec: -13.839437, turn: 34.98, ly: 6500, took: 109800, when: '2014', field: WFC3, clear: 8, day: 0.145, hue: GREEN, look: [0.6, 0.42], cut: 0.5 },
  orion: { photo: 'heic0601a', w: 1600, h: 1600, wide: 30.027, ra: 83.790532, dec: -5.413978, turn: 0, ly: 1500, took: 199160, when: '2004 and 2005', field: ACS, clear: 4.5, day: 0.146, hue: GREEN, look: [0.444, 0.45], cut: 0.42 },
  'cats-eye': { photo: 'heic0414a', w: 800, h: 800, wide: 1.1724, ra: 269.638567, dec: 66.632819, turn: 144.64, ly: 3000, took: 4320, when: '2002', field: ACS, clear: 1.26, day: 0.137, hue: GREEN, look: [0.5, 0.5], cut: 0.5 },
  ring: { photo: 'heic1310a', w: 1600, h: 1600, wide: 2.1, ra: 283.396718, dec: 33.028925, turn: 11.7, ly: 2300, took: 9010, when: '2011', field: WFC3, clear: 1.35, day: 0.145, hue: GREEN, look: [0.5, 0.27], cut: 0.5 },
  butterfly: { photo: 'heic0910h', w: 1373, h: 1600, wide: 2.3506, ra: 258.432322, dec: -37.103475, turn: -128.4, ly: 3800, took: 23400, when: '2009', field: WFC3, clear: 3.4, day: 0.155, hue: GREEN, look: [0.53, 0.44], cut: 0.5 },
  crab: { photo: 'heic0515a', w: 1600, h: 1600, wide: 6.4076, ra: 83.635534, dec: 22.015241, turn: 0, ly: 6500, took: 93600, when: '1999 to 2002', field: WFPC2, clear: 4.6, day: 0.38, hue: WHITE, look: [0.52, 0.5], cut: 0.5 },
  veil: { photo: 'heic1520a', w: 1600, h: 1067, wide: 7.1138, ra: 311.427589, dec: 30.964977, turn: 137.66, ly: 2100, took: 38070, when: '2015', field: WFC3, clear: 1, day: 0.14, hue: GREEN, look: [0.55, 0.42], cut: 0.5 },
  whirlpool: { photo: 'heic0506a', w: 1280, h: 888, wide: 9.5616, ra: 202.468074, dec: 47.213174, turn: -91.908, ly: 31e6, took: 32400, when: '2005', field: ACS, clear: 1.1, day: 0.5, hue: WHITE, look: [0.385, 0.48], cut: 0.385 },
  sombrero: { photo: 'opo0328a', w: 1600, h: 897, wide: 9.572, ra: 189.99703, dec: -11.622746, turn: -5.02, ly: 28e6, took: 36720, when: '2003', field: ACS, clear: 1.16, day: 0.62, hue: WHITE, look: [0.5, 0.5], cut: 0.5 },
};
export const KEYS = Object.keys(SIGHTS);
/** Where one of them lies on the sky, as photoAxes in gl/tiles.js wants it. */
export function placeOf(key) {
  const { w, h, wide, ra, dec, turn } = SIGHTS[key];
  return { w, h, ra, dec, rot: turn, sw: wide / 60, sh: (wide / 60) * (h / w), rx: 0.5, ry: 0.5 };
}

// --- How much light there is -------------------------------------------------------------------------------------------------------------------------------------

/** How much of a view a flat picture takes up, in steradians, for whoever looks straight at its middle from so close that its longer side fills so many degrees. */
export function solidOf(w, h, fills = FILLS) {
  const half = Math.tan((fills * RAD) / 2) / Math.max(w, h),
    [a, b] = [w * half, h * half];
  return 4 * Math.atan((a * b) / Math.sqrt(1 + a * a + b * b));
}
/** How long the longer side of a photo is in our sky, in minutes of arc. */
export const longSide = ({ w, h, wide }) => wide * Math.max(1, h / w);
/** How far in front of it one has to stand, in light-years. */
export const standOff = key => (SIGHTS[key].ly * Math.tan((longSide(SIGHTS[key]) / 60) * RAD)) / (2 * Math.tan((FILLS * RAD) / 2));
/** How much light of it an eye up there catches, and Hubble's camera at home, each second: what light falls through times how much of the sky it comes from, in cm² and steradians. */
export function catches(key) {
  const { w, h, wide, field } = SIGHTS[key];
  return { eye: PUPIL * solidOf(w, h), hubble: MIRROR * Math.min((wide * wide * h) / w, field) * (RAD / 60) ** 2 };
}
/** So many times as much falls into one eye up there as into Hubble's camera. The dust on the way isn't counted, which takes even more from Hubble. */
export const timesMore = key => catches(key).eye / catches(key).hubble;
/** After so many seconds, as much has fallen into the camera as an eye ever holds at a time. */
export const evenAt = key => KEEPS * timesMore(key);

const NIGHT = 1700, // lumens a watt for the cells of the night, where they see best
  PHOTON = 3.97e-19; // the energy of one particle of green light, 501 nm, in joules
/**
 * About how many particles of light its camera counts each second. `mean` is how bright the thing is on average to eyes right in front of it, in cd/m². One in four that fall onto the mirror
 * comes through lenses and filters and is counted. This is right within a factor of three or so: other filters let through more or less than the one for green.
 */
export const countsEach = (key, mean) => ((mean / SIGHTS[key].clear / NIGHT / PHOTON) * catches(key).hubble * 1e-4) / 4;

// --- What eyes can see -------------------------------------------------------------------------------------------------------------------------------------------

/** Eyes never have it darker than this, in cd/m²: a little light of their own is always there. */
export const DARKEST = 1e-5;
/** So many times more difference it takes for somebody who just looks, against people in a laboratory who know what to look for. Under a dark sky it is between 1.4 and 2.4, says the study below. */
export const REAL = 1.6;
const SQUARE = (180 / Math.PI) ** 2, // square degrees in a steradian
  /** How well a small spot has to stand out, times its size, in steradians, in front of something `b` bright. */
  small = b => Math.max(6.505e-4 * b ** -0.25 - 8.461e-4, 1.772e-4 * b ** -0.25 + 7.167e-5) ** 2;
/**
 * By what share a patch of so many square degrees has to differ from its surroundings of `b` cd/m² for people to notice it at all. H. R. Blackwell measured that in 1946 with young, trained
 * observers, and Crumey 2014 (https://arxiv.org/abs/1405.4209) fitted this to his results.
 */
export function justSeen(degrees, b) {
  const light = Math.max(b, DARKEST),
    large = Math.max(7.633e-3 * light ** -0.25 - 7.174e-3, 2.72e-3),
    log = Math.log10(light),
    p = light < 0.193 ? 0.6 : light < 3.4 ? 0.8861 + 0.4 * log : 1.146 - 0.0885 * log;
  return ((small(light) / (degrees / SQUARE)) ** p + large ** p) ** (1 / p);
}
/** The faintest star that can just be seen in front of something `b` bright, in magnitudes. */
export function faintest(b) {
  const light = Math.max(b, DARKEST);
  return -2.5 * Math.log10((REAL * small(light) * light) / 2.54e-6);
}
/**
 * After so many minutes in the dark, how much light from before is still in the way, as if there were a veil that is so many cd/m² bright: for the cells of the day, and for those of the night. The
 * first ones are ready after some minutes. The others are dazzled at first, overtake them after about seven, and need up to forty until they are as good as they get
 * (https://webvision.pitt.edu, "Light and dark adaptation"). How fast: Cameron, Mahroo and Lamb 2006, https://pmc.ncbi.nlm.nih.gov/articles/PMC1819465.
 */
export function veil(minutes) {
  const day = 10 ** (-1.4 + 4.4 * Math.exp(-minutes / 1.4)),
    night = 10 ** (4.5 - 1.6 * minutes) + 10 ** (-0.55 - 0.27 * (minutes - 7)) + 10 ** (-4 - 0.067 * (minutes - 20));
  return [day, Math.max(DARKEST, night)];
}
/** What is in the way after both have looked for so many seconds. Without the light, the eyes are used to the dark before the race begins. */
export const inTheWay = (seconds, light) => veil(light ? seconds / 60 : READY);
/** After so many seconds, whoever comes from the light sees the first of it. `patch` is how bright its brightest spot three degrees wide is. */
export function glimmerAt(key, patch) {
  const seen = minutes => veil(minutes).some((b, night) => patch * (night ? 1 : SIGHTS[key].day) > REAL * justSeen(9, b) * b);
  let [from, to] = [0, READY];
  for (let i = 0; i < 30; i++) seen((from + to) / 2) ? (to = (from + to) / 2) : (from = (from + to) / 2);
  return to * 60;
}

/**
 * Smaller and smaller copies of a map, each half as wide and half as high as the one before it, and soft enough for that. What is on one of them and not on the next is of one size: that is how the
 * page finds out whether somebody sees it. `data` goes row by row.
 */
export function smaller({ w, h, data }) {
  const all = [{ w, h, data }];
  while (Math.min(all.at(-1).w, all.at(-1).h) > 8) {
    const it = all.at(-1);
    all.push(halved(halved(it, true), false));
  }
  return all;
}
/** Half as wide, or half as high. */
function halved({ w, h, data }, across) {
  const from = across ? w : h,
    to = from >> 1,
    other = across ? h : w,
    [step, next] = across ? [1, w] : [w, 1],
    out = new Float32Array(to * other),
    [outStep, outNext] = across ? [1, to] : [other, 1];
  for (let j = 0; j < to; j++) {
    const at = ((j + 0.5) * from) / to - 0.5,
      first = Math.floor(at) - 2,
      parts = Array.from({ length: 6 }, (_, i) => [clamp(first + i, 0, from - 1), Math.exp(-((first + i - at) ** 2) / 2)]),
      sum = parts.reduce((s, [, much]) => s + much, 0);
    for (const [i, much] of parts) for (let k = 0; k < other; k++) out[j * outStep + k * outNext] += (data[i * step + k * next] * much) / sum;
  }
  return across ? { w: to, h, data: out } : { w, h: to, data: out };
}

// --- The race ----------------------------------------------------------------------------------------------------------------------------------------------------

/** What there is to say while both look, in turn, and for how many seconds the film stays with it. The eyes are used to the dark already, or somebody comes straight from the light. */
const FILM = {
  dark: { start: 6, ahead: 5, again: 5.5, even: 6, still: 7.5 },
  light: { start: 4, blind: 6, glimmer: 8, best: 6 },
};
/** After how many seconds each of them begins, in order: [name, seconds]. The last one is when Hubble is done. */
export function stagesOf(key, light, patch) {
  const { took } = SIGHTS[key],
    more = timesMore(key),
    seen = clamp(light ? glimmerAt(key, patch) : 0, 5, 0.8 * READY * 60);
  return light
    ? [['start', FIRST], ['blind', 1], ['glimmer', seen], ['best', READY * 60], ['done', took]]
    : [['start', FIRST], ['ahead', KEEPS], ['again', KEEPS * Math.sqrt(more)], ['even', KEEPS * more], ['still', 60], ['done', took]];
}
/** Which of them it is after so many seconds. */
export const stageAt = (stages, seconds) => stages.findLast(([, from]) => from <= seconds * (1 + 1e-9))?.[0] ?? stages[0][0];

const SOFT = 0.7; // seconds: the film changes its pace no faster than that
/** The film: `long` is how long it is, `at(s)` how long both have looked after `s` seconds of it, and `of(seconds)` the other way round. */
export function filmOf(key, light, patch) {
  const stages = stagesOf(key, light, patch),
    lasts = stages.slice(0, -1).map(([name]) => FILM[light ? 'light' : 'dark'][name]),
    log = stages.map(([, seconds]) => Math.log10(seconds)),
    ends = lasts.reduce((all, s) => [...all, all.at(-1) + s], [0]),
    long = ends.at(-1);
  /** The sum of the logarithm up to there. Between two moments, that is its mean. */
  const sum = s => {
    let all = 0;
    for (let i = 0; i < lasts.length && s > ends[i]; i++) {
      const t = Math.min(s, ends[i + 1]) - ends[i];
      all += log[i] * t + ((log[i + 1] - log[i]) * t * t) / (2 * lasts[i]);
    }
    return all;
  };
  const at = s => {
    const t = clamp(s, 0, long),
      around = Math.min(SOFT, t, long - t);
    return t <= 0 ? FIRST : t >= long ? SIGHTS[key].took : 10 ** ((sum(t + Math.max(around, 1e-3)) - sum(t - Math.max(around, 1e-3))) / (2 * Math.max(around, 1e-3)));
  };
  const of = seconds => {
    let [from, to] = [0, long];
    for (let i = 0; i < 40; i++) at((from + to) / 2) < seconds ? (from = (from + to) / 2) : (to = (from + to) / 2);
    return seconds >= SIGHTS[key].took ? long : from;
  };
  return { long, light, at, of };
}

/** So many times closer the film looks from the first minute on, because by then the photo looks finished from farther away. Whoever comes from the light has seen that before. */
export const NEARER = 3;
/** And so many seconds it goes on after Hubble is done: it steps back again, and the line goes once over all of it. */
export const AFTER = 9;
const BACK = 2; // seconds, for the step back
/** How many times closer the film looks after so many seconds of it. */
export const nearerAt = ({ long, light }, s) => (light ? 1 : NEARER ** (smooth(-2.6, 0, s - (long - FILM.dark.still)) * smooth(long + BACK, long, s)));
/** Where the line is after so many seconds, from where it was at first: once to the left, over to the right, and back. */
export function sweepAt({ long }, s, from) {
  const t = clamp((s - long - BACK) / (AFTER - BACK)),
    stops = [from, 0.05, 0.95, from],
    ends = [0, 0.24, 0.72, 1],
    i = t < ends[1] ? 0 : t < ends[2] ? 1 : 2;
  return stops[i] + (stops[i + 1] - stops[i]) * smooth(ends[i], ends[i + 1], t);
}

/** How long that is, in as few words as will do: "0.004 seconds", "12 seconds", "25 minutes", "30.5 hours". */
export function lookedFor(seconds) {
  if (seconds < 0.095) return `${seconds.toFixed(3)} seconds`;
  if (seconds < 9.95) return `${seconds.toFixed(1)} seconds`;
  if (seconds < 99.5) return `${Math.round(seconds)} seconds`;
  if (seconds < 5970) return `${Math.round(seconds / 60)} minutes`;
  return `${(seconds / 3600).toFixed(1).replace('.0', '')} hours`;
}

// --- Its address -------------------------------------------------------------------------------------------------------------------------------------------------

const UNITS = { s: 1, min: 60, h: 3600 };
/** What stands in the address after "your-eyes/": which photo, whether one comes from the light, and after how long, if the film doesn't run. */
export function eyesWhat({ key = KEYS[0], light = false, at = null }) {
  const [n, unit] = at === null ? [] : at < 95 ? [Number(at.toPrecision(2)), 's'] : at < 5970 ? [Math.round(at / 60), 'min'] : [Number((at / 3600).toFixed(1)), 'h'];
  return [key === KEYS[0] && !light && at === null ? '' : key, light && 'from-the-light', at !== null && `${n}${unit}`].filter(Boolean).join('/');
}
/** And back: { key, light, at }, or null if there is no such photo. */
export function readEyes(what = '') {
  const [name, ...rest] = what.split('/'),
    known = Object.hasOwn(SIGHTS, name),
    parts = known ? rest : name ? [name, ...rest] : rest,
    page = { key: known ? name : KEYS[0], light: false, at: null };
  for (const part of parts) {
    const [, n, unit] = part.match(/^(\d{1,6}(?:\.\d{1,3})?)(s|min|h)$/) ?? [];
    if (part === 'from-the-light' && !page.light) page.light = true;
    else if (unit && page.at === null) page.at = clamp(n * UNITS[unit], FIRST, SIGHTS[page.key].took);
    else return null;
  }
  return page;
}
