// Gravity lets go of you, and only of you: how you rise from your city, where the wind takes you, and where you are a year later. Nothing pushes you up but the turning of the Earth, because you go
// straight on while the ground bends away below you, and the air, which carries whatever is in it a little. The Sun and the Moon still pull. Lengths are in km, speeds in km a second, and times in
// seconds after that moment. Places are counted from the middle of the Earth, along the axes of the sky.
import { EARTH_F, EARTH_R, earth } from './astro.js';
import { PULL_SUN, SPIN, groundAt, since, speedOfEarth, standAt, stepAt, tides, walk } from './walk.js';
import { DEG, RAD, TAU, add, apply, clamp, cross, dot, len, lerp, mul, sub, transpose, unit } from './math.js';
import { num } from './words.js';

export const MIN = 60,
  HOUR = 3600,
  DAY = 86400,
  YEAR = 365.256 * DAY;
/** How heavy you are, in kg, and how dense, in kg for a cubic meter: about as much as water, or nobody could float in it. */
export const WEIGHT = 70,
  DENSE = 1000;
/** How hard the Earth pulls on everybody else, in km a second for every second. */
export const PULLS = 9.80665e-3;
/** So fast somebody falls who lies flat on the air near the ground: 55 meters a second. That says how hard air holds you back, whichever way you move. */
const FALLS = 0.055,
  /** Higher up than this, in km, there is too little air to matter. */
  TOP = 140;

// --- The air ---------------------------------------------------------------------------------------------------------------------------------------
/** What a kilometer of air does to the pressure, in kelvins. */
const HEAVY = 34.16319,
  GAS = 287.053;
/** How hard the air presses so high up in a layer, in pascals. */
const pushIn = ({ from, warm, slope, push }, h) => push * (slope ? (warm / (warm + slope * (h - from))) ** (HEAVY / slope) : Math.exp((-HEAVY * (h - from)) / warm));
/** The layers of the U.S. Standard Atmosphere of 1976: from how high up, how warm it is there, and how that changes with every kilometer. */
const LAYERS = [
  [0, 288.15, -6.5],
  [11, 216.65, 0],
  [20, 216.65, 1],
  [32, 228.65, 2.8],
  [47, 270.65, 0],
  [51, 270.65, -2.8],
  [71, 214.65, -2],
].reduce((all, [from, warm, slope]) => [...all, { from, warm, slope, push: all.length ? pushIn(all.at(-1), from) : 101325 }], []);
/** The air so many km above the sea: { dense, push, warm }, in kg for a cubic meter, in pascals and in kelvins. */
export function airAt(km) {
  const z = Math.min(km, 84.8),
    h = (6356.766 * z) / (6356.766 + z), // up there, everything weighs a little less
    layer = LAYERS.findLast(l => h >= l.from) ?? LAYERS[0],
    warm = layer.warm + layer.slope * (h - layer.from),
    push = pushIn(layer, h) * Math.exp((z - km) / 5.9);
  return { dense: push / (GAS * warm), push, warm };
}
const NEAR_SEA = airAt(0).dense;

/** No wind at all, and how it is otherwise: { air: [[so many km above the ground, toward the east, toward the north], …] from the lowest to the highest, high: how high the ground is above the sea }. */
export const CALM = { air: [], high: 0 };
/** Close to the ground, grass holds the wind back. So many km up it stops altogether. */
const GRASS = 3e-5;
export function windAt({ air }, h) {
  if (!air.length) return [0, 0];
  const [low, east, north] = air[0];
  if (h <= low) {
    const much = Math.log(1 + Math.max(0, h) / GRASS) / Math.log(1 + low / GRASS);
    return [east * much, north * much];
  }
  const i = air.findIndex(level => level[0] >= h);
  if (i < 0) return air.at(-1).slice(1);
  const [a, b] = [air[i - 1], air[i]],
    x = (h - a[0]) / (b[0] - a[0]);
  return [lerp(a[1], b[1], x), lerp(a[2], b[2], x)];
}

// --- The way ---------------------------------------------------------------------------------------------------------------------------------------
/** The Earth is a little flat, and so the way up from its ground doesn't lead away from its middle, but is this much closer to its axis. */
const LEANS = 1 / (1 - EARTH_F) ** 2 - 1;
/** East, north and up somewhere above the ground. `pole` is the axis, and `x` any way square to it, for whoever stands right on that. */
function compassAt([x, y, z], pole, aside) {
  const r = Math.hypot(x, y, z),
    out = [x / r, y / r, z / r],
    up = unit(add(out, mul(pole, LEANS * dot(out, pole)))),
    round = cross(pole, up),
    east = len(round) > 1e-9 ? unit(round) : aside;
  return { east, north: cross(up, east), up };
}
/** How high something is above the ground. */
const above = (p, pole) => {
  const r = len(p);
  return r - groundAt(dot(p, pole) / r);
};
/** What moves you: air that holds you back or takes you along, air that carries you, and the Moon and the Sun. After `airy` seconds, there is no air anymore. */
function forces({ ms, pole, aside, winds }, airy = Infinity) {
  const others = tides(ms);
  return (t, y, out) => {
    const p = [y[0], y[1], y[2]],
      v = [y[3], y[4], y[5]],
      h = above(p, pole);
    let push = [0, 0, 0];
    if (h < TOP && t < airy) {
      const { dense } = airAt(h + winds.high),
        { east, north, up } = compassAt(p, pole, aside),
        [e, n] = windAt(winds, h),
        moves = add(mul(cross(pole, p), SPIN), add(mul(east, e), mul(north, n))),
        slips = sub(v, moves);
      push = add(mul(up, (PULLS * dense) / DENSE), mul(slips, (-PULLS * (dense / NEAR_SEA) * len(slips)) / FALLS ** 2));
    }
    for (let i = 0; i < 3; i++) {
      out[i] = v[i];
      out[i + 3] = push[i];
    }
    others(t, y, out);
  };
}
/** Let go of somebody: { place, ms, winds }. Gives the way that they take: { steps, turn, pole, … }, for so many days, and with air only for the first `airy` seconds. */
export function letGo({ place, ms, winds = CALM, days = 14, airy }) {
  const { turn, pole, p, rides } = standAt(place, ms),
    way = { place, ms, winds, turn, pole, aside: [turn[0][0], turn[1][0], turn[2][0]], steps: [{ t: 0, p, v: rides }] };
  for (const step of walk(forces(way, airy), way.steps[0])) {
    way.steps.push(step);
    if (step.t > days * DAY) break;
  }
  way.seconds = way.steps.at(-1).t;
  return way;
}

/** How high you are above the ground after so many seconds. */
export const heightAt = (way, t) => Math.max(0, above(stepAt(way, t).p, way.pole));
/** How fast you rise, and how fast you go over the ground, as if that didn't turn: { up, over }, in km a second. */
export function speedAt(way, t) {
  const { p, v } = stepAt(way, t),
    { up } = compassAt(p, way.pole, way.aside),
    own = sub(v, mul(cross(way.pole, p), SPIN)),
    rise = dot(own, up);
  return { up: rise, over: len(sub(own, mul(up, rise))) };
}
/** Which place on the Earth is below you: { lat, lon }. */
export function under(way, t) {
  const [x, y, z] = apply(transpose(way.turn), stepAt(way, t).p),
    lon = (Math.atan2(y, x) - SPIN * t) * DEG;
  return { lat: Math.atan2(z, Math.hypot(x, y) * (1 - EARTH_F) ** 2) * DEG, lon: ((((lon + 180) % 360) + 360) % 360) - 180 };
}
/** Where you are after so many seconds, for a picture: { lat, lon, high, aside }, with `aside` for how far east and north of the place where it began, all in km. */
export function placeAt(way, t) {
  const { lat, lon } = t > 0 ? under(way, t) : way.place,
    east = (((lon - way.place.lon + 540) % 360) - 180) * RAD * Math.cos(((lat + way.place.lat) / 2) * RAD) * EARTH_R;
  return { lat, lon, high: heightAt(way, t), aside: [east, (lat - way.place.lat) * RAD * EARTH_R] };
}
/** When you are that high, or null if you don't get there in time. */
export function when(way, h) {
  if (h <= 0) return 0;
  const i = way.steps.findIndex(s => above(s.p, way.pole) >= h);
  return i < 1 ? null : since(way.steps[i - 1], way.steps[i], s => above(s.p, way.pole) >= h).t;
}
/** East, north and up, where you are. */
export const compassOf = (way, t) => compassAt(stepAt(way, t).p, way.pole, way.aside);
/**
 * What takes you up when it begins: { turns, floats }, each in km a second for every second. `turns` is because you go straight on while the ground follows a circle, and `floats` because of the air
 * that would be where you are.
 */
export function lifts(place, high = 0) {
  const { p, up, pole } = standAt(place, 0),
    out = sub(p, mul(pole, dot(p, pole)));
  return { turns: SPIN ** 2 * dot(out, up), floats: (PULLS * airAt(high).dense) / DENSE };
}
/** How heavy a thing would have to be for you to stay on the ground if you held on to it, in kg. */
export const holds = (place, high) => {
  const { turns, floats } = lifts(place, high);
  return (WEIGHT * (turns + floats)) / PULLS;
};

// --- A year later ----------------------------------------------------------------------------------------------------------------------------------
/** How long your own year is: the time in which you go around the Sun, in seconds, once the Moon is far away. */
export function yearOf(way, t = 40 * DAY) {
  const { p, v } = stepAt(way, t),
    ms = way.ms + t * 1000,
    from = add(earth(ms), p),
    fast = add(speedOfEarth(ms), v),
    size = 1 / (2 / len(from) - dot(fast, fast) / PULL_SUN);
  return TAU * Math.sqrt(size ** 3 / PULL_SUN);
}
/** When you meet the Earth again, how close, and how fast it passes: { t, km, fast }. That is if you have about as long a year as the Earth. Otherwise null. Without its air, you could go right through it. */
export function meets(way) {
  let best = null;
  way.steps.forEach((b, i) => {
    const a = way.steps[i - 1];
    if (!a || b.t < 0.7 * YEAR || dot(a.p, a.v) >= 0 || dot(b.p, b.v) < 0) return;
    const at = since(a, b, s => dot(s.p, s.v) >= 0),
      km = above(at.p, way.pole);
    if (!best || km < best.km) best = { t: at.t, km, fast: len(at.v) };
  });
  return best;
}
/**
 * Now and then, the Earth comes right up to you. Then the last part of your way is through its air, which slows you down and takes you along until you leave it again, just as at the beginning. That changes the
 * `way` from there on, and gives what `meets` is then: { t, km: 0, fast, low, stay }, with how low it gets and for how many seconds you stay.
 */
function caught(way, met) {
  let [far, near] = [met.t - 2 * DAY, met.t];
  for (let i = 0; i < 40; i++) {
    const t = (far + near) / 2;
    if (above(stepAt(way, t).p, way.pole) < TOP) near = t;
    else far = t;
  }
  const from = { ...stepAt(way, near), t: near };
  way.steps = [...way.steps.filter(s => s.t < near), from];
  let low = TOP,
    left = null;
  for (const step of walk(forces(way), from)) {
    const h = above(step.p, way.pole);
    if (h > TOP) left ??= since(way.steps.at(-1), step, s => above(s.p, way.pole) > TOP).t;
    way.steps.push(step);
    low = Math.min(low, h);
    if (step.t > near + 3 * DAY) break;
  }
  way.seconds = way.steps.at(-1).t;
  return { t: near, km: 0, fast: len(from.v), low, stay: (left ?? way.seconds) - near };
}
/** If the Earth stays farther away than that, in km, nobody would say that it comes back. The Moon is 384,400 km away. */
const CLOSE = 5e5;
/** For that long after you let go there is air around you, or none at all. */
const AIRY = 100 * DAY;
/** If your year is another one: how long until you have gained or lost a whole lap, in seconds. */
export const lapOf = year => Math.abs((year * YEAR) / (year - YEAR));
/** How far ahead of the Earth you are on its way around the Sun when a year is over, in km. Behind it, that is less than 0. */
function aheadAfterAYear(way) {
  const { p } = stepAt(way, YEAR);
  return dot(p, unit(speedOfEarth(way.ms + YEAR * 1000)));
}
/** Where you are the farthest from the Earth before you meet it again: { t, km }. */
export function farthest(way, before = way.meets?.t ?? way.seconds) {
  return way.steps.reduce((far, { t, p }) => (t < before && len(p) > far.km ? { t, km: len(p) } : far), { t: 0, km: 0 });
}
/**
 * The moments within a day from `from` on at which one has to let go for the Earth to come back after a year: at two times of the day, the turning of the Earth neither helps you along on your way around the
 * Sun nor holds you back. Gives a way for each, with `meets` on it, and `slip` for how many km farther away the Earth passes for every second that you are off. In between it gives null, so that a page can
 * go on with other things.
 */
export function* returnsFor({ place, from, winds = CALM }) {
  const at = ms => letGo({ place, ms: Math.round(ms), winds, days: 420, airy: AIRY }),
    n = 8,
    step = (DAY * 1000) / n;
  let a = { ms: from, off: aheadAfterAYear(at(from)) };
  yield null;
  for (let i = 1; i <= n; i++) {
    const b = { ms: from + i * step, off: aheadAfterAYear(at(from + i * step)) };
    yield null;
    if (a.off * b.off < 0) {
      let [low, high] = [a, b];
      for (let k = 0; k < 9 && high.ms - low.ms > 6e4; k++) {
        // Between a straight line and the middle: that way it can't get stuck on one side.
        const x = clamp(low.off / (low.off - high.off), 0.02, 0.98),
          ms = lerp(low.ms, high.ms, k % 3 === 2 ? 0.5 : x),
          mid = { ms, off: aheadAfterAYear(at(ms)) };
        if (mid.off * low.off > 0) low = mid;
        else high = mid;
        yield null;
      }
      // Now one is off by minutes at most. The square of the distance at which the Earth passes is a parabola there, so three tries say where its lowest point is.
      let best = Math.abs(low.off) < Math.abs(high.off) ? low.ms : high.ms,
        way = null,
        slip = 0;
      for (const wide of [9e4, 1e4]) {
        const tries = [];
        for (const x of [-1, 0, 1]) {
          const met = meets(at(best + x * wide));
          tries.push(met ? (met.km + EARTH_R) ** 2 : Infinity); // see meets(): that is as good as its middle, because the Earth is nearly round
          yield null;
        }
        const bend = (tries[0] + tries[2]) / 2 - tries[1];
        if (!(bend > 0) || !Number.isFinite(bend)) break;
        best += clamp((tries[0] - tries[2]) / (4 * bend), -3, 3) * wide;
        slip = Math.sqrt(bend) / (wide / 1000);
      }
      way = at(best);
      const met = meets(way);
      if (met?.km < CLOSE) yield Object.assign(way, { slip, far: farthest(way, met.t), meets: met.km < TOP ? caught(way, met) : met });
    }
    a = b;
  }
}

// --- The films -------------------------------------------------------------------------------------------------------------------------------------
/** The three ways to watch: from beside you, from outside, and a whole year as the Earth sees it. */
export const WAYS = ['here', 'outside', 'year'];
/** So many seconds the film is as slow as it would really be. That nearly nothing happens is what nobody expects. */
const REAL = 6;
/** What one passes on the way up, by its height in km above the sea, or above the ground if that has a `g`. And for how many seconds the film stays with it. */
const PASSES = [
  ['trees', { g: 0.012 }, 4.2],
  ['steady', { g: 0.06 }, 4.4],
  ['tower', { g: 0.33 }, 4.4],
  ['half', { h: 5.5 }, 4.2],
  ['everest', { h: 8.849 }, 4.4],
  ['planes', { h: 10.7 }, 4.8],
  ['suit', { h: 19.1 }, 4.4],
  ['thin', { h: 42 }, 4.2],
  ['space', { h: 100 }, 5],
  ['straight', { h: 1500 }, 5.6],
];
/** The way of the Moon around us, in km. */
export const TO_MOON = 384400;
/**
 * What there is to tell from beside you: [name, from when on, when there is most to see of it, for how long the film stays with it], in seconds. `cloud` is { low, top } in km above the ground, or null. What
 * would come too soon after something else is left out: in the mountains one begins high up already.
 */
export function stagesHere(way, cloud = null) {
  const { high } = way.winds,
    list = PASSES.map(([key, { g, h }, long]) => [key, when(way, g ?? h - high), long]);
  if (cloud) list.push(['cloud', when(way, cloud.low), 4.6, true], ['above', when(way, cloud.top + 0.12), 4.4, true]);
  list.push(['day', DAY, 4.8, true], ['moon', when(way, TO_MOON), 6, true]);
  const all = list.filter(([key, t]) => t > 30 || key === 'trees').sort((a, b) => a[1] - b[1]),
    close = (a, b) => b && Math.abs(Math.log(a[1] / b[1])) < 0.1,
    kept = all.filter((s, i) => s[3] || !(close(s, all[i - 1]) || close(s, all[i + 1])));
  return [['ready', 0, 0, 0], ['go', 1e-3, 4, REAL], ['room', REAL, REAL + 1, 4], ...kept.map(([key, t, long]) => [key, t, t * 1.06, long])];
}
/** From outside, by how long ago it was. `free` is when there is too little air left to take you along. */
export function stagesOutside(way) {
  const free = when(way, 42),
    moon = when(way, TO_MOON);
  return [
    ['start', 0, 0, 5],
    ['free', free, free * 1.15, 6],
    ['quarter', 6 * HOUR, 6.2 * HOUR, 6],
    ['day', DAY, 1.02 * DAY, 6],
    ['moon', moon, moon * 1.02, 5],
  ]
    .filter(([, t]) => Number.isFinite(t))
    .sort((a, b) => a[1] - b[1]);
}
/** And a whole year: up to where you meet the Earth again, or past a year if you don't. */
export function stagesYear({ meets, far, ...way }) {
  const moon = when(way, TO_MOON),
    back = meets?.t,
    turns = back && Math.max(back - 80 * DAY, lerp(far.t, back, 0.2)); // when it is plain to see that it comes closer again
  return [
    ['start', 0, 0, 5],
    ...(moon ? [['moon', moon, moon * 1.03, 5]] : []),
    ['planet', 40 * DAY, 45 * DAY, 6],
    ...(back
      ? [['far', far.t, far.t, 6], ['back', turns, lerp(turns, back, 0.4), 6], ['near', back - 1.6 * DAY, back - 0.8 * DAY, 6], ['meets', back - 0.02 * DAY, back, 7]] // prettier-ignore
      : [['half', 182 * DAY, 185 * DAY, 6], ['whole', 365 * DAY, 366 * DAY, 6]]), // prettier-ignore
  ].sort((a, b) => a[1] - b[1]);
}

/** A line through points [x, y] that is smooth everywhere and never turns back (Fritsch and Carlson, 1980): gives y for an x. `first` is how steep it begins. */
export function through(points, first) {
  const n = points.length - 1,
    steep = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0])),
    lean = points.map((_, i) => (i === 0 ? first : i === n ? steep[n - 1] : steep[i - 1] * steep[i] <= 0 ? 0 : (2 * steep[i - 1] * steep[i]) / (steep[i - 1] + steep[i])));
  lean[0] = Math.min(lean[0], 3 * steep[0]);
  return x => {
    const i = clamp(points.findIndex(p => p[0] >= x) - 1, 0, n - 1),
      [[a, ya], [b, yb]] = [points[i], points[i + 1]],
      h = b - a,
      s = clamp((x - a) / h);
    return ya + s * h * lean[i] + s * s * (3 * (yb - ya) - h * (2 * lean[i] + lean[i + 1])) + s ** 3 * (2 * (ya - yb) + h * (lean[i] + lean[i + 1]));
  };
}
/**
 * A film as { long, at, when }: how many seconds it lasts, what time it is at a second of it, and at which second it is so late. It stays with each of its stages for as long as that says. Beside you it begins as
 * slowly as it would really be, and from then on, time goes by faster and faster, until the last thing that there is to see. A whole year goes by at an even pace. It never goes on for longer than `most`, which is
 * how far a way has been worked out, in seconds.
 */
export function filmOf(stages, { real = true, most = Infinity } = {}) {
  const slow = real ? REAL : 0,
    [first, ...rest] = stages.filter(([, t]) => t >= slow),
    points = [[slow, real ? Math.log(first[1]) : first[1]]];
  let u = slow + first[3];
  for (const [, t, , long] of rest) {
    points.push([u, real ? Math.log(t) : t]);
    u += long;
  }
  const [a, b] = points.slice(-2),
    last = points.at(-1),
    more = ((b[1] - a[1]) / (b[0] - a[0])) * 0.5 * (u - last[0]);
  points.push([u, real ? Math.min(last[1] + Math.min(more, Math.log(1.3)), Math.log(most)) : Math.min(last[1] + more, most)]);
  const line = through(points, real ? 1 / slow : 0),
    at = x => (x <= slow ? Math.max(0, x) : real ? Math.exp(line(Math.min(x, u))) : line(Math.min(x, u)));
  function whenIs(t) {
    if (t <= slow) return Math.max(0, t);
    let [low, high] = [slow, u];
    for (let i = 0; i < 44; i++) at((low + high) / 2) < t ? (low = (low + high) / 2) : (high = (low + high) / 2);
    return high;
  }
  return { long: u, at, when: whenIs };
}
/** By how much a time in an address may be off, see looseWhat(). */
const grain = t => (t < 1 ? 0 : t < 100 ? 0.05 : t < 3 * HOUR ? 0.05 * MIN : t < 2 * DAY ? 0.005 * HOUR : 0.05 * DAY);
/** Which of them it is. One that comes from an address doesn't miss its stage by that little. */
export const stageAt = (stages, t) => stages.findLast(([, from]) => t >= from - grain(from) - 1e-6)?.[0] ?? stages[0][0];

/** A height in words: "46 cm", "2.4 m", "330 m", "1.3 km", "27,600 km". */
export const highIn = km => (km < 9.95e-4 ? `${Math.round(km * 1e5)} cm` : km < 9.95e-3 ? `${(km * 1e3).toFixed(1)} m` : km < 0.9995 ? `${Math.round(km * 1e3)} m` : km < 9.95 ? `${km.toFixed(1)} km` : `${num(km < 1e4 ? km : km < 1e5 ? Math.round(km / 100) * 100 : Math.round(km / 1000) * 1000)} km`);
/** What is on the scale of heights beside you, by its height above the ground: { key, h, name }, or with a `text` that says it all. `cloud` is { low, top }, or null. */
export const thingsFor = ({ winds: { high } }, cloud = null) =>
  [
    ['hoop', 0.00305, 'Basketball hoop'],
    ['trees', 0.012, 'Treetops'],
    ['liberty', 0.093, 'Statue of Liberty'],
    ['eiffel', 0.33, 'Eiffel Tower'],
    ...(cloud ? [['clouds', cloud.low, 'Clouds']] : [['burj', 0.828, 'Burj Khalifa']]),
    ['everest', 8.849 - high, 'Mount Everest'],
    ['suit', 19.1 - high, 'Spacesuit needed'],
    ['jump', 41.4 - high, 'The highest jump'],
    ['space', 100 - high, 'Space begins'],
    ['station', 424, 'Space station'],
    ['low', 2000, 'End of the low orbits'],
    ['radius', 6371, 'The Earth’s radius'],
    ['gps', 20200, 'GPS'],
    ['tv', 35786, 'TV satellites'],
    ['half', TO_MOON / 2, '', 'Halfway to the Moon'],
    ['moon', TO_MOON, '', 'As far as the Moon'],
  ].map(([key, h, name, text]) => ({ key, h, name, text }));

// --- Its address -----------------------------------------------------------------------------------------------------------------------------------
const UNITS = { s: 1, min: MIN, h: HOUR, d: DAY };
const short = (x, digits) => String(Number(x.toFixed(digits)));
/** What stands in the address after "let-go/": which way to watch, whether to let go now instead of at the moment that brings the Earth back, and so long after it, if the film doesn't run. */
export function looseWhat({ way = WAYS[0], now = false, at = null }) {
  const after = at === null ? null : at < 100 ? `${short(at, 1)}s` : at < 3 * HOUR ? `${short(at / MIN, 1)}min` : at < 2 * DAY ? `${short(at / HOUR, 2)}h` : `${short(at / DAY, 1)}d`;
  return [way !== WAYS[0] && way, way === 'year' && now && 'now', after].filter(Boolean).join('/');
}
/** And back: { way, now, at }, or null if it says something else. */
export function readLoose(what = '') {
  const page = { way: WAYS[0], now: false, at: null };
  for (const [i, part] of what.split('/').filter(Boolean).entries()) {
    const [, n, unit] = part.match(/^(\d{1,5}(?:\.\d{1,2})?)(s|min|h|d)$/) ?? [];
    if (i === 0 && WAYS.indexOf(part) > 0) page.way = part;
    else if (i === 1 && part === 'now' && page.way === 'year') page.now = true;
    else if (unit && page.at === null) page.at = clamp(n * UNITS[unit], 0, 400 * DAY);
    else return null;
  }
  return page;
}
