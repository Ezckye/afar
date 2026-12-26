// What if the Sun went out? Its light stops everywhere on its surface at the same moment. What is on its way by then still arrives, so for eight minutes nobody on the Earth knows. Then its disc goes
// dark from the middle outward, because the middle is closer to us than the edge, by as much as light goes in 2.3 seconds. The corona around it only passes light on, so that goes out next, from the
// inside outward. And the planets shine on until the last light has been there and come back from them.
//
// In the other case the Sun is gone altogether, and its pull with it. Such news travels as fast as light too. From then on each planet goes straight on.
//
// Everything here is plain calculation. scene/sunless.js draws it, and app/sunless.js runs the page.
import { AU, C, SUN_R, earth, planet } from './astro.js';
import { faintest, veil } from './eyes.js';
import { noonOf, riseOf, standsAt } from './suns.js';
import { add, clamp, dot, len, mul, smooth, sub } from './math.js';

/** All times here are in seconds, counted from the moment at which the Sun was switched off. */
export const MIN = 60,
  HOUR = 3600,
  DAY = 86400,
  YEAR = 365.25 * DAY;

// --- The last light ------------------------------------------------------------------------------------------------------------------------------

/** So much later than the middle of the Sun does its edge go dark, in seconds: as long as light takes for half its width. */
export const SPAN = SUN_R / C;
/** When a way that changes a little on the way has been covered. `far` says how many km it is after so many seconds. */
function whenThere(far, start = 0) {
  let t = start;
  for (let i = 0; i < 6; i++) t = start + far(t) / C;
  return t;
}
/** When the middle of the Sun's disc goes dark for us, if it was switched off at `ms`. */
export const arrival = ms => whenThere(t => len(earth(ms + t * 1000)) - SUN_R);
/** How much of the disc is dark so many seconds after its middle: from the middle to the edge of the dark part, from 0 to 1. */
export const darkTo = s => Math.sqrt(1 - (1 - clamp(s / SPAN)) ** 2);
/** How much of its light is left by then. The edge of the Sun is less bright than its middle: `1 - 0.6 * (1 - cos)` is a good match for what eyes see (Allen's Astrophysical Quantities). */
export function lightLeft(s) {
  const c = 1 - clamp(s / SPAN);
  return (c * c * (1 + c)) / 2;
}
/**
 * How much of the corona is left `x` times as far out as light has come sideways since the middle of the Sun went dark. Along each line of sight, what is far behind the Sun is still lit, because
 * the way by there is longer. The gas gets thinner with the square of the distance, and so does the light that falls on it.
 */
export const coronaLeft = x => (x <= 0 ? 0 : (2 / Math.PI) * (Math.atan(x) + (x - 1 / x) / (x + 1 / x) ** 2));

/** What shines with borrowed light, in the order of how far it is from the Sun. */
export const BORROWERS = ['mercury', 'venus', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
const known = new Map();
const keep = (id, work) => {
  if (known.size > 400) known.clear();
  if (!known.has(id)) known.set(id, work());
  return known.get(id);
};
/** When the last light gets to a world. */
export const reaches = (key, ms) => keep(`to ${key} ${ms}`, () => (key === 'earth' ? arrival(ms) : whenThere(t => len(planet(key, ms + t * 1000)) - SUN_R)));
/** When it goes dark for us: the last light has to get there, and then from there to us. */
export const goesDark = (key, ms) =>
  keep(`by ${key} ${ms}`, () => {
    if (key === 'sun' || key === 'earth') return arrival(ms);
    const there = reaches(key, ms),
      at = planet(key, ms + there * 1000);
    return whenThere(t => len(sub(at, earth(ms + t * 1000))), there);
  });
/** How brightly a world shines in our sky `t` seconds after it was switched off, compared to before. */
export const shineOf = (key, ms, t) => lightLeft(t - goesDark(key, ms));

// --- What eyes make of it --------------------------------------------------------------------------------------------------------------------------

/** A night without a Moon and without lamps, in cd/m²: 21.9 magnitudes for each square second of arc. */
const NIGHT = 1.9e-4;
/** Down to this brightness, in cd/m², the cells of the day get better and better at seeing stars. */
const DAY_BEST = 0.0707;
/** The faintest star that can be seen, in magnitudes, so many seconds after the daylight ended. Eyes have cells for the day and for the night, and go by the better ones. */
export function faintestAfter(s) {
  const [day, night] = veil(s / MIN);
  return Math.max(faintest(Math.max(day, DAY_BEST)), faintest(night + NIGHT));
}
/** How well one sees by then what is large and faint, like the Milky Way, compared to eyes that are used to the dark: from 0 to 1. Only the cells of the night can do that. */
export const glowAfter = s => NIGHT / (NIGHT + veil(s / MIN)[1]);

// --- Without its pull ------------------------------------------------------------------------------------------------------------------------------

/** From where and how fast a planet goes straight on: { from, at, way }, in seconds, km and km/s. */
export const leaves = (key, ms) =>
  keep(`off ${key} ${ms}`, () => {
    const from = whenThere(t => len(planet(key, ms + t * 1000))),
      at = t => planet(key, ms + (from + t) * 1000);
    return { from, at: at(0), way: mul(sub(at(30), at(-30)), 1 / 60) };
  });
/** Where it is `t` seconds after the Sun has gone. */
export function placeAfter(key, ms, t) {
  const { from, at, way } = leaves(key, ms);
  return t < from ? planet(key, ms + t * 1000) : add(at, mul(way, t - from));
}
/** How far the planets are from the Sun on average, in times the Earth's distance. */
export const PATHS = { mercury: 0.387, venus: 0.723, earth: 1, mars: 1.524, jupiter: 5.203, saturn: 9.537, uranus: 19.19, neptune: 30.07 };
/** When a planet that goes straight on has come so far from where the Sun was, in seconds. */
export function crosses(key, ms, au) {
  const { from, at, way } = leaves(key, ms),
    [a, b, c] = [dot(way, way), dot(at, way), dot(at, at) - (au * AU) ** 2],
    d = b * b - a * c;
  return c >= 0 ? from : from + (-b + Math.sqrt(d)) / a;
}
/** From the one farthest in to the one farthest out, `t` seconds after. */
export const orderAt = (ms, t) => Object.keys(PATHS).sort((a, b) => len(placeAfter(a, ms, t)) - len(placeAfter(b, ms, t)));
/** When they stand in exactly the other order than now: the slower a planet, the farther out it was, and the less far it gets. */
export const turnedRound = ms =>
  keep(`order ${ms}`, () => {
    const now = Object.keys(PATHS).reverse().join();
    let [low, high] = [YEAR, 400 * YEAR];
    for (let i = 0; i < 40; i++) {
      const middle = (low + high) / 2;
      if (orderAt(ms, middle).join() === now) high = middle;
      else low = middle;
    }
    return high;
  });

// --- When to do it -----------------------------------------------------------------------------------------------------------------------------------

/** So high the Sun has to stand at noon, in degrees, for all to see. */
const HIGH = 6;
/**
 * When to switch it off over a city: at noon, today or on the next day on which the Sun stands high enough there. Gives { off, dark, evening, morning }: the moment itself in ms, and in seconds after
 * it when it gets dark, when the evening of that day would be over, and when the Sun would come up again. Where it doesn't set these days, there is no evening, and `morning` is a whole day later.
 */
export function momentsFor(place, now) {
  const ten = 10 * MIN * 1000,
    day = DAY * 1000,
    high = t => standsAt(place, t).el;
  let off = noonOf(place, Math.floor((now - day / 2) / ten) * ten);
  if (high(off) < HIGH) {
    for (let i = 0; i < 190 && high(off) < HIGH; i++) off += day;
    off = noonOf(place, off - day / 2); // noon has moved a little by then
  }
  let down = off;
  while (down < off + day && high(down) > -0.8) down += ten / 2;
  const rise = riseOf('sun', false, place, off);
  return { off, dark: arrival(off), evening: rise ? (down - off) / 1000 + 70 * MIN : null, morning: rise ? (rise.edge - off) / 1000 : DAY };
}

// --- The films ---------------------------------------------------------------------------------------------------------------------------------------

/**
 * The three ways to watch: over one's own city, from outside, and from outside without its pull. A film goes through the time since the Sun was switched off at a changing pace. It is made of pieces,
 * [so many seconds long, v => what time it is then], with v from 0 to 1.
 */
export const WAYS = ['here', 'outside', 'gone'];
/** Around the moment itself, a second of the film is a second. */
const BEFORE = 5,
  AFTERWARD = 11;
const PIECES = {
  /** `dark` is when the light ends here, and `morning` when the Sun would come up the next day. */
  here({ dark, morning }) {
    const slow = dark - BEFORE,
      ready = dark + 45 * MIN,
      night = morning - ready;
    return [
      [7.5, v => 7.5 * v + (slow - 7.5) * smooth(0, 1, v)],
      [BEFORE + AFTERWARD, v => slow + (BEFORE + AFTERWARD) * v],
      [12, v => dark + AFTERWARD * ((10 * MIN) / AFTERWARD) ** v], // stars come out
      [10, v => dark + MIN * (10 + 35 * v)], // and the Milky Way
      [15.5, v => ready + night * (0.05 * v + 2.86 * v * v - 1.91 * v ** 3)], // the whole night, calm at both ends
      [4.5, v => morning + 24 * MIN * v], // and nothing comes up but a dark ball
    ];
  },
  outside: () => [
    [10, v => 820 * v], // to Mars
    [13, v => 820 * (DAY / 820) ** v],
    [5, v => DAY * ((2.5 * YEAR) / DAY) ** v], // there is nothing on the way to the stars
    [28, v => YEAR * (2.5 + 97.5 * (0.22 * v + 0.78 * v ** 1.7))],
  ],
  /** `round` is when the planets stand in the other order. As far as they get, the picture grows by the same share in every second. */
  gone({ round }) {
    const slow = 33 * DAY,
      whole = Math.log(1 + (1.35 * round) / slow);
    return [
      [6, v => 5 * HOUR * v * v],
      [43, v => 5 * HOUR + slow * (Math.exp(whole * swing(v, 0.06, 0.16)) - 1)],
    ];
  },
};
/** From 0 to 1 at an even pace, but speeding up over the first part and slowing down over the last one. */
const swing = (v, first, last) => (v < first ? v ** 2 / (2 * first) : v > 1 - last ? 1 - (first + last) / 2 - (1 - v) ** 2 / (2 * last) : v - first / 2) / (1 - (first + last) / 2);
/** A film as { long, at, when }: how many seconds it lasts, what time it is at a second of it, and at which second it is so late. */
export function filmOf(way, moments = {}) {
  const pieces = PIECES[way](moments),
    long = pieces.reduce((sum, [n]) => sum + n, 0),
    at = u => {
      let left = clamp(u, 0, long);
      for (const [n, time] of pieces) {
        if (left <= n) return time(left / n);
        left -= n;
      }
      return pieces.at(-1)[1](1);
    };
  function when(t) {
    let [low, high] = [0, long];
    for (let i = 0; i < 44; i++) at((low + high) / 2) < t ? (low = (low + high) / 2) : (high = (low + high) / 2);
    return high;
  }
  return { long, at, when };
}

/** What there is to tell over a city: [name, from when on, when there is most to see of it], in seconds. */
export const stagesHere = ({ dark, evening, morning }) => [
  ['ready', 0, 0],
  ['way', 1e-3, 4 * MIN],
  ['now', dark - BEFORE, dark + 1.1],
  ['corona', dark + SPAN, dark + 4],
  ['black', dark + 9, dark + 25],
  ['stars', dark + 45, dark + 6 * MIN],
  ['milky', dark + 14 * MIN, dark + 25 * MIN],
  ['used', dark + 38 * MIN, dark + 45 * MIN],
  ['night', evening ?? dark + 6 * HOUR, evening === null ? dark + 9 * HOUR : (evening + morning) / 2],
  ['morning', morning, morning + 4 * MIN],
];
/** The stars that the last light comes to, and how many light-years away they are. */
export const STARS = { proxima: 4.25, sirius: 8.6, altair: 16.7, vega: 25, arcturus: 36.7 };
/** How bright the Sun looks from so many light-years away, in magnitudes. */
export const sunFrom = ly => 4.83 + 5 * Math.log10(ly / 32.616);
/** So far away it is as faint as the faintest stars that we can see. */
export const UNSEEN = 32.616 * 10 ** ((6.5 - 4.83) / 5);
/** From outside, each has its own moment, and right after that it can be seen best. */
const soon = list => list.map(([key, from]) => [key, from, from * 1.04]);
/** The same from outside: the light passes one after the other. `voyager` is when it gets to Voyager 1, in seconds. */
export const stagesOutside = (ms, voyager = DAY) =>
  soon([
    ['start', 0],
    ...['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'].map(key => [key, reaches(key, ms)]),
    ['voyager', voyager],
    ...Object.entries(STARS).map(([key, ly]) => [key, ly * YEAR]),
    ['unseen', UNSEEN * YEAR],
  ]);
/** And without its pull: first the news gets around, and then the Earth crosses one path after the other. */
export const stagesGone = ms =>
  soon([
    ['start', 0],
    ['earth', leaves('earth', ms).from],
    ['neptune', leaves('neptune', ms).from],
    ['line', 6 * DAY],
    ...['mars', 'jupiter', 'saturn', 'uranus', 'neptune'].map(key => [`past-${key}`, crosses('earth', ms, PATHS[key])]),
    ['moon', 9 * YEAR],
    ['round', turnedRound(ms)],
  ]);
/** Which of them it is. */
export const stageAt = (stages, t) => stages.findLast(([, from]) => t >= from - 1e-6)?.[0] ?? stages[0][0];

// --- Its address -------------------------------------------------------------------------------------------------------------------------------------

const UNITS = { s: 1, min: MIN, h: HOUR, d: DAY, y: YEAR };
const short = (x, digits) => String(Number(x.toFixed(digits)));
/** What stands in the address after "sun-off/": which way to watch, and so long after it was switched off, if the film doesn't run. */
export function sunlessWhat({ way = WAYS[0], at = null }) {
  const when =
    at === null
      ? null
      : at < 900
        ? `${short(at, 1)}s`
        : at < 3 * HOUR
          ? `${short(at / MIN, 1)}min`
          : at < 2 * DAY
            ? `${short(at / HOUR, 2)}h`
            : at < 2 * YEAR
              ? `${short(at / DAY, 1)}d`
              : `${short(at / YEAR, 1)}y`;
  return [way !== WAYS[0] && way, when].filter(Boolean).join('/');
}
/** And back: { way, at }, or null if it says something else. */
export function readSunless(what = '') {
  const page = { way: WAYS[0], at: null };
  for (const [i, part] of what.split('/').filter(Boolean).entries()) {
    const [, n, unit] = part.match(/^(\d{1,5}(?:\.\d{1,2})?)(s|min|h|d|y)$/) ?? [];
    if (i === 0 && WAYS.indexOf(part) > 0) page.way = part;
    else if (unit && page.at === null) page.at = clamp(n * UNITS[unit], 0, 100 * YEAR);
    else return null;
  }
  return page;
}
