// Standing on the asteroid Apophis on April 13, 2029, while the Earth passes: how the ground turns under your feet, and what stands in the sky.
//
// Its way past the Earth comes from JPL, see flybys.js. How it tumbles was worked out by Ďurech and others in 2026 from how its light goes up and down, and tools/apophis.mjs takes that on to this
// day. The pull of the Earth, which twists it on the way past, is added here. All times are in hours, counted from the moment when it is closest.
import { EARTH_R, bodyTurn, compass, earth, ground, moon } from './astro.js';
import { DEG, RAD, angle, apply, clamp, cross, dot, fromSky, len, lerp, mul, smooth, sub, transpose, unit } from './math.js';
import { between, later, rowsOf, twist } from './tumble.js';
import { placeAt } from './flybys.js';
import { through } from './loose.js';

export const HOUR = 36e5;
/** How it lies and spins about 34 hours before, see tools/apophis.mjs. */
export const START = { at: 1870689530816, heavy: [0.607, 0.9724, 1], turn: [0.16623, 0.97352, -0.13951, -0.07183], spin: [-0.012179, -0.134164, 0.156915] };
/**
 * Where we stand, in km from its middle and along its own axes: x leads to its long end, and z along its shortest side. tools/apophis-spot.mjs has gone through its whole shape for it: a level place where the
 * Earth stands on the horizon when it is closest. And the way up there, against the pull of all of it.
 */
export const SPOT = [0.02537, -0.15249, 0.07037];
export const UP = fromSky(272, 26.2);
/** How the ground lies around it: how much it rises for each meter to the east and to the north, and how it bends away: to the east, slantwise, and to the north. With these numbers it has the horizon of its shape. */
export const LAND = { slope: [0.102, 0.011], bends: [0.00485, -0.00045, 0.01109] };
const NORTH = unit(sub([0, 0, 1], mul(UP, UP[2]))),
  /** The mass of the Earth times the constant of gravity, in km³ per hour². */
  PULL = 398600.4418 * 3600 ** 2,
  /** One step of the sums, in hours. */
  STEP = 0.05,
  /** So many hours after the pass we stop. */
  LAST = 34;

/** How it turns, from START until a day after the pass: { pass, first, turns }. */
export function tumbling(pass) {
  const first = (START.at - pass.at) / HOUR,
    pull = (turn, t) => {
      const p = placeAt(pass, pass.at + t * HOUR);
      return p ? twist(START.heavy, apply(transpose(rowsOf(turn)), unit(mul(p, -1))), (3 * PULL) / len(p) ** 3) : [0, 0, 0];
    },
    turns = [START.turn];
  let state = [START.turn, START.spin];
  for (let t = first; t < LAST; t += STEP) {
    state = later(START.heavy, state, STEP, pull, t);
    turns.push(state[0]);
  }
  return { pass, first, turns, spin: state[1] };
}
/** Which way it has turned at a moment, as rows from its own axes to those of the sky. */
export function turnAt({ first, turns }, t) {
  const x = clamp((t - first) / STEP, 0, turns.length - 1.001),
    i = Math.floor(x);
  return rowsOf(between(turns[i], turns[i + 1], x - i));
}
/** East, north and up where we stand, in the axes of the sky. North is where its short axis points, nobody has drawn a map of it yet. */
export function standAt(ride, t) {
  const turn = turnAt(ride, t),
    [north, up] = [NORTH, UP].map(v => apply(turn, v));
  return { turn, east: cross(north, up), north, up };
}

// --- The ground ----------------------------------------------------------------------------------------------------------------------------------
/** How high it is, so many meters to the east and to the north of us. */
export const landAt = (x, y, { slope: [a, b], bends: [c, d, e] } = LAND) => a * x + b * y - (c * x * x + 2 * d * x * y + e * y * y) / 2;
/** How high the horizon stands on one side, in degrees, for eyes so many meters above the ground, or above another spot of it. */
export function lineAt(az, eye = 1.6, [x, y] = [0, 0], { slope: [a, b], bends: [c, d, e] } = LAND) {
  const [u, v] = [Math.sin(az * RAD), Math.cos(az * RAD)],
    rises = (a - c * x - d * y) * u + (b - d * x - e * y) * v;
  return Math.atan(rises - Math.sqrt(2 * eye * (c * u * u + 2 * d * u * v + e * v * v))) * DEG;
}
/** The same for a camera that is so many meters to the east, to the north and up from our feet. */
export const lineFrom = ([x, y, z], az) => lineAt(az, Math.max(0.1, z - landAt(x, y)), [x, y]);

// --- What stands in the sky ----------------------------------------------------------------------------------------------------------------------
const msOf = ({ pass }, t) => pass.at + t * HOUR;
/** Where Apophis is, in km from the middle of the Earth. */
export const from = (ride, t) => placeAt(ride.pass, msOf(ride, t));
const WHERE = {
  earth: () => [0, 0, 0],
  moon: ms => sub(moon(ms), earth(ms)),
  sun: ms => mul(earth(ms), -1),
};
/** Where a direction is in the sky over us: { az, el }, in degrees from north over east, and up from a level line. */
function skyAt(ride, t, dir) {
  const { east, north, up } = standAt(ride, t);
  return { az: (Math.atan2(dot(dir, east), dot(dir, north)) * DEG + 360) % 360, el: Math.asin(clamp(dot(dir, up), -1, 1)) * DEG };
}
/** Where something stands there: { dir, far, az, el }. */
export function seenAt(ride, key, t) {
  const way = sub(WHERE[key](msOf(ride, t)), from(ride, t)),
    far = len(way),
    dir = mul(way, 1 / far);
  return { dir, far, ...skyAt(ride, t, dir) };
}
/** How high it stands over the edge of the ground on that side, in degrees. Below 0 it is hidden. */
export function overGround(ride, key, t) {
  const { az, el } = seenAt(ride, key, t);
  return el - lineAt(az);
}
/** How wide the Earth looks from so many km away, in degrees. */
export const wideFrom = far => 2 * Math.asin(EARTH_R / far) * DEG;
/** The full Moon as we know it, in degrees. */
export const MOON_WIDE = 2 * Math.asin(1737.4 / 384400) * DEG;
/** Between the Sun and us, seen from the Earth, in radians: 0 when the Earth is full. */
const phaseAt = (ride, t) => angle(from(ride, t), WHERE.sun(msOf(ride, t)));
/** How much of the Earth's face is in daylight, from 0 to 1. */
export const litAt = (ride, t) => (1 + Math.cos(phaseAt(ride, t))) / 2;
/** How bright the Earth makes the ground when it stands overhead, in lux: sunlight in empty space, and the 43 percent of it that a full Earth sends straight back. */
export function shineAt(ride, t) {
  const a = phaseAt(ride, t);
  return ((1.28e5 * 0.434 * (Math.sin(a) + (Math.PI - a) * Math.cos(a))) / Math.PI) * (EARTH_R / len(from(ride, t))) ** 2;
}
/** How fast the Earth goes past, in km a second. */
export const speedPast = (ride, t) => (len(sub(from(ride, t + 0.01), from(ride, t - 0.01))) / 0.02 / 3600);

// --- Where to watch from ------------------------------------------------------------------------------------------------------------------------
/** Where somebody looks who follows the Earth, and in the end the Moon: { az, moon }, in degrees from north over east, and how much it is the Moon already, from 0 to 1. */
export function looksAt(ride, t) {
  const { az } = seenAt(ride, 'earth', t),
    moon = smooth(13.1, 14.9, t);
  return { az: moon ? az + (((seenAt(ride, 'moon', t).az - az + 540) % 360) - 180) * moon : az, moon };
}
/** A page on a computer: how wide it is for its height, and which parts of it the card and the header take. */
const PAGE = { shape: 1.6, right: 0.3, top: 0.08 };
/** The slope from the middle of a view to its edge, for so many degrees up, if so much of the picture is above the horizon and so much below the middle, in halves of its height. */
function slopeFor(high, above, below) {
  let [low, top] = [0.05, 1.2];
  for (let i = 0; i < 24; i++) {
    const k = (low + top) / 2;
    (Math.atan(above * k) + Math.atan(below * k)) * DEG < high ? (low = k) : (top = k);
  }
  return top;
}
/** So many meters the camera stays above the ground. To look up steeply from there, it comes closer to you. */
const LOWEST = 0.5;
/**
 * The picture at a moment. You stand to the right, and what there is to see to the left of you. The horizon has its place, and above it the camera takes in as much of the sky as that needs. The more that is,
 * the closer it comes, so that you stay as large as you are. The ground rises toward the Earth there, so while the Earth comes up or sinks in, the camera stands higher than you do.
 *
 * `shape` is how wide the picture is for its height, and `right`, `bottom` and `top` are how much of it the card, the words and the header take, from 0 to 1. Gives `face`, the way to the Earth in degrees
 * from north over east, what the camera looks at, `over` meters above your feet and `beside` meters to the left of you, how far from there it is, in meters, and in which direction, its `fov`, how much of the
 * covered part it gives way to, and where that is: `eye`, in meters to the east, to the north and up from your feet.
 */
export function viewAt(ride, t, { shape, right = 0, bottom = 0, top = 0 } = PAGE) {
  const free = shape * (1 - right),
    tall = free < (bottom > 0.15 ? 1.1 : 0.8),
    aside = tall ? 1 : 0.35,
    [middle, axis] = [right, bottom].map(x => (1 - x * aside) / 2),
    size = tall ? 5 : 3.55, // so many meters, where you stand, from the middle of the picture to its edge
    lifted = Math.max(1 - smooth(-2.6, -0.8, t), (tall ? 1 : 0.5) * smooth(1.6, 3.2, t) * (1 - smooth(6.4, 8.4, t))),
    over = lerp(1.95, 2.25, lifted),
    floor = tall ? axis + 0.06 : lerp(0.63, 0.5, lifted),
    side = Math.max(0, lerp(0.78, 0.64, smooth(0.5, 1.1, free)) - middle / (1 - right)) * free * 2,
    { az: face, moon } = looksAt(ride, t),
    [earth, sun, other] = ['earth', 'sun', 'moon'].map(key => seenAt(ride, key, t)),
    wide = lerp(wideFrom(earth.far), 2, moon),
    half = Math.tan((wide / 2) * RAD),
    // While the Earth comes up, the Sun is right above it.
    high = Math.max(lerp(earth.el, other.el, moon) + wide / 2 + 3, lerp(sun.el + 2.5, -3, smooth(-4.2, -2.8, t))),
    [above, below] = [2 * (axis - top), 2 * (floor - axis)],
    a = face * RAD;
  let line = lineAt(face),
    land = 0,
    view;
  for (let i = 0; i < 4; i++) {
    const slope = clamp(slopeFor(high - line, above, below), Math.max(Math.tan(16 * RAD), half / (0.64 * free)), Math.tan((tall ? 33 : 28) * RAD)),
      across = 2 * slope * shape,
      up = Math.max(line + Math.atan(below * slope) * DEG, high - Math.atan(above * slope) * DEG),
      turned = Math.min(tall ? Math.atan((middle - 0.36 * (1 - right)) * across) * DEG : 6 + 0.42 * wide, Math.atan((middle - 0.02) * across - half) * DEG),
      dist = Math.min(size / slope, up > 0 ? (over - land - LOWEST) / Math.sin(up * RAD) : Infinity),
      beside = side * dist * slope,
      out = dist * Math.cos(up * RAD),
      back = (face + 180 + turned) * RAD,
      eye = [out * Math.sin(back) - beside * Math.cos(a), out * Math.cos(back) + beside * Math.sin(a), over - dist * Math.sin(up * RAD)];
    view = { face, over, beside, dist, lon: -turned, lat: -up, fov: 2 * Math.atan(slope) * DEG, aside, eye };
    line = lineFrom(eye, face);
    land = landAt(eye[0], eye[1]);
  }
  return view;
}

// --- You and your city ---------------------------------------------------------------------------------------------------------------------------
/** How high Apophis stands over a city, and how high the Sun does, both in degrees. And the other way around: how high that city is over the edge of our ground, for a camera behind us. See viewAt(). */
export function overCity(ride, place, t, { eye } = pageAt(ride, t)) {
  const ms = msOf(ride, t),
    turn = bodyTurn('earth', ms),
    up = apply(turn, compass(place.lat, place.lon).up),
    here = apply(turn, ground(place.lat, place.lon)),
    high = way => Math.asin(clamp(dot(unit(way), up), -1, 1)) * DEG,
    way = sub(from(ride, t), here),
    { az, el } = skyAt(ride, t, unit(mul(way, -1)));
  return { el: high(way), sun: high(sub(WHERE.sun(ms), here)), over: el - lineFrom(eye, az) };
}
/** The view on a computer at a moment. It is the same for every city, so it is worked out once. */
const pages = new WeakMap();
function pageAt(ride, t) {
  if (!pages.has(ride)) pages.set(ride, new Map());
  const kept = pages.get(ride),
    key = Math.round(t * 1000);
  if (!kept.has(key)) kept.size > 400 && kept.clear(), kept.set(key, viewAt(ride, t));
  return kept.get(key);
}
/** A city has to stand so many degrees over the smooth ground, or stones may hide it. */
const CLEAR = 1.3;
/** How well one can make out a city from where we stand: the larger the Earth, and the farther the city is from its edge, the better. 0 if it can't be seen. At night, one sees its lights. */
function clearAt(ride, place, t) {
  const { el, sun, over } = overCity(ride, place, t);
  return el < 8 || over < CLEAR ? 0 : wideFrom(len(from(ride, t))) * Math.sin(el / DEG) * (sun < -4 ? 3 : 1);
}
/** The best moment for that between two others, or null. */
export function bestFor(ride, place, spans) {
  let best = null;
  for (const [a, b] of spans)
    for (let t = a; t <= b + 1e-6; t += 0.1) {
      const clear = clearAt(ride, place, t);
      if (clear > (best?.clear ?? 0)) best = { t: Math.round(t * 10) / 10, clear };
    }
  return best?.t ?? null;
}
/** The moment between two others when the middle of something first gets above or below the edge of the ground, or so many degrees above that. Null if it doesn't. */
export function crosses(ride, key, [first, last], height = 0) {
  const side = t => overGround(ride, key, t) > height,
    was = side(first);
  for (let t = first + 0.1; t <= last; t += 0.1) {
    if (side(t) === was) continue;
    let [a, b] = [t - 0.1, t];
    for (let i = 0; i < 14; i++) side((a + b) / 2) === was ? (a = (a + b) / 2) : (b = (a + b) / 2);
    return (a + b) / 2;
  }
  return null;
}

// --- The film ------------------------------------------------------------------------------------------------------------------------------------
/** From the moment when the edge of the Earth is about to come up until the Moon has gone by as well. */
export const FIRST = -5.3,
  END = 16;
/**
 * What there is to tell: [name, from when on, when there is most to see of it, for how many seconds the film stays with it]. Those with a mark at the end give way to the city of whoever watches, if that can
 * be seen best just then.
 */
const TELLS = [
  ['rise', FIRST, -4.4, 7],
  ['night', -4.1, -3.6, 6],
  ['rolls', -1.6, -1.1, 6.5, true],
  ['close', -0.5, 0, 9],
  ['day', 0.9, 1.2, 6, true],
  ['sinks', 2.4, 3.4, 7.5],
  ['again', 5.7, 6.8, 6],
  ['down', 10.7, 11.3, 7],
  ['full', 12.4, 12.9, 7.5],
  ['moon', 14.6, 15.6, 8],
];
/** Between these moments there is room for that city. What comes after it may begin sooner than usual, from these hours on, because it is true by then. */
const ROOM = [[-3.1, -0.9], [0.7, 1.9], [7.6, 9.9]], // prettier-ignore
  SOONER = { rolls: -2.6, day: 0.9, sinks: 1.4 };
/** Until when that city can be seen from there: then the Earth has turned it away, or our ground hides it. */
function goneAt(ride, place, t, end) {
  for (let x = t; x < end; x += 0.05) {
    const { el, over } = overCity(ride, place, x + 0.05);
    if (el < 4 || over < 0.6) return x;
  }
  return end;
}
export function stagesFor(ride, place) {
  const yours = bestFor(ride, place, ROOM),
    usual = s => s.slice(0, 4);
  if (yours === null) return TELLS.map(usual);
  const before = TELLS.filter(([, , best]) => best < yours),
    after = TELLS.filter(([, , best]) => best >= yours),
    start = yours - 0.2;
  if (before.at(-1)[4] && start - before.at(-1)[1] < 0.6) before.pop();
  const gone = goneAt(ride, place, yours, after[after[0][4] ? 1 : 0][1]);
  if (after[0][4]) {
    // Is there time left for what usually comes here?
    const [name, , best, long] = after.shift(),
      next = Math.max(gone, SOONER[name]),
      time = after[0][1] - next;
    if (gone < after[0][1] - 0.35 && time > 0.35) after.unshift([name, next, Math.max(best, next), Math.max(3, Math.min(1, time) * long)]);
  }
  const [name, from, ...more] = after[0];
  if (name in SOONER) after[0] = [name, clamp(gone, SOONER[name], from), ...more];
  else if (name === 'down' && from - gone > 0.35) after.unshift(['shadows', gone, (gone + from) / 2, 3.5]);
  return [...before, ['yours', start, yours, 6.5], ...after].map(usual);
}
/** A film of these stages, as { long, at, when }: how many seconds it lasts, how late it is at a second of it, and at which second it is that late. */
export function filmOf(stages) {
  const points = [];
  let u = 0;
  for (const [, t, , long] of stages) {
    points.push([u, t]);
    u += long;
  }
  points.push([u, END]);
  const line = through(points, (points[1][1] - points[0][1]) / points[1][0]),
    at = x => line(clamp(x, 0, u));
  function whenIs(t) {
    let [low, high] = [0, u];
    for (let i = 0; i < 40; i++) at((low + high) / 2) < t ? (low = (low + high) / 2) : (high = (low + high) / 2);
    return high;
  }
  return { long: u, at, when: whenIs };
}
/** Which of the stages it is. One that comes from an address doesn't miss its stage by a rounded number. */
export const stageAt = (stages, t) => stages.findLast(([, a]) => t >= a - 0.006)?.[0] ?? stages[0][0];

// --- Its address -----------------------------------------------------------------------------------------------------------------------------------
/** What stands in the address after "apophis/": how long before or after the moment when it is closest, if the film doesn't run. */
export const aboardWhat = ({ at = null } = {}) => (at === null ? '' : Math.abs(at) < 0.005 ? 'closest' : `${Number(Math.abs(at).toFixed(2))}h-${at < 0 ? 'before' : 'after'}`);
/** And back: { at }, or null if it says something else. */
export function readAboard(what = '') {
  if (!what) return { at: null };
  if (what === 'closest') return { at: 0 };
  const [, n, side] = what.match(/^(\d{1,2}(?:\.\d{1,2})?)h-(before|after)$/) ?? [];
  return side ? { at: clamp(side === 'before' ? -n : +n, FIRST, END) } : null;
}
