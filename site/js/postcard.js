// A photo of yours, sent home by Voyager 1 as slowly as it sends today: dot after dot, as a ray of radio that gets longer than all the planets' paths are wide. Here is how long that takes, where its
// first and its last dot are, who can hear them, and how the film about it goes. Lengths are in km, and times in seconds after the first dot has left Voyager 1.
import { AU, C, EARTH_R, ECLIPTIC_UP, earth, lookToward } from './astro.js';
import { SITES } from './dsn.js';
import { through } from './loose.js';
import { RAD, TAU, clamp, cross, len, lerp, mul, smooth, sub, unit } from './math.js';

/** What Voyager's cameras took: so many lines with so many dots each, and so many bits for the brightness of each dot. */
export const SIDE = 800;
export const DOTS = SIDE * SIDE;
export const DEPTH = 8;
export const BITS = DOTS * DEPTH;
/** How many bits a second Voyager 1 sends these days. */
export const RATE = 160;
/** How long a dot takes, a line, and the whole photo, in seconds. */
export const DOT = DEPTH / RATE;
export const LINE = SIDE * DOT;
export const WHOLE = SIDE * LINE;
export const MIN = 60;
export const HOUR = 3600;
export const DAY = 86400;

// --- The way home ----------------------------------------------------------------------------------------------------------------------------------
/**
 * A photo that begins to leave at the moment `ms`. `craftAt` is where Voyager 1 is at a moment, in km from the Sun. `trip` is how long the first dot is under way, and `last` when the last one is here. That one takes some
 * seconds more or less, because meanwhile Voyager 1 and the Earth have moved.
 */
export function flightOf(ms, craftAt) {
  const underWay = since => {
    const from = craftAt(ms + since * 1000);
    let trip = DAY;
    for (let i = 0; i < 6; i++) trip = len(sub(earth(ms + (since + trip) * 1000), from)) / C;
    return trip;
  };
  return { ms, craftAt, trip: underWay(0), last: WHOLE + underWay(WHOLE) };
}
/**
 * The ray at a time: { from, to, dir, far, right, up, front, tail }. It goes from where Voyager 1 is to where the Earth is once the dots get there. `right` and `up` lie square to it: whoever looks down on it from
 * `up`, with the Earth ahead, has the photo upright before them, because its first line flies ahead. `front` and `tail` are how far away from Voyager 1 its first and its last dot are. They are counted from the Earth,
 * because Voyager 1 flies on: in a day, it gets a million kilometers further away.
 */
export function rayAt({ ms, craftAt, trip, last }, t) {
  const from = craftAt(ms + t * 1000),
    to = earth(ms + Math.max(t, trip) * 1000),
    way = sub(to, from),
    far = len(way),
    dir = unit(way),
    right = unit(cross(dir, ECLIPTIC_UP)),
    up = cross(right, dir);
  return { from, to, dir, far, right, up, front: clamp(far - C * (trip - t), 0, far), tail: t > WHOLE ? Math.max(0, far - C * (last - t)) : 0 };
}
/** How many of its dots have left, how many are here, and how long the ray between them is. */
export function stateAt({ trip, last }, t) {
  return {
    left: clamp(Math.floor(t / DOT + 1e-6), 0, DOTS),
    here: clamp(Math.floor(((t - trip) / (last - trip)) * DOTS + 1e-6), 0, DOTS),
    long: C * Math.max(0, clamp(t, 0, trip) - clamp(t - WHOLE, 0, last - WHOLE)),
  };
}
/** How many dots flew ahead of a point of the ray, by how far that is from Voyager 1, in km. */
export function dotsAhead({ trip, last }, t, { front, tail }) {
  const first = Math.max(0, ((t - trip) / (last - trip)) * DOTS),
    most = Math.min(t / DOT, DOTS),
    each = (most - first) / Math.max(front - tail, 1e-6);
  return s => first + (front - s) * each;
}
/** How high Voyager 1 stands over a place when a dot gets there, in degrees. */
export const highOver = (flight, place, t) => lookToward(place, mul(rayAt(flight, t).dir, -1), flight.ms + t * 1000).el;
/** Which of NASA's three sites sees it best at that time: { key, name, el, … }. */
export const heardAt = (flight, t) =>
  Object.values(SITES)
    .map(site => ({ ...site, el: highOver(flight, site, t) }))
    .sort((a, b) => b.el - a.el)[0];
/** Who hears it from the first dot to the last, one after the other: [{ key, name, from, to }]. */
export function shiftsOf(flight) {
  const list = [];
  for (let t = flight.trip; t <= flight.last; t += 5 * MIN) {
    const { key, name } = heardAt(flight, t);
    if (list.at(-1)?.key === key) list.at(-1).to = t;
    else list.push({ key, name, from: t, to: t });
  }
  return list;
}

// --- How faint it is -------------------------------------------------------------------------------------------------------------------------------
/** Its transmitter has 18 watts, and its dish sends them where they are needed: along the middle of the ray it is as if 1.2 million watts shone in all directions. The tone is that of X-band. */
const WATTS = 18 * 10 ** 4.82,
  HERTZ = 8.42043e9,
  PLANCK = 6.62607015e-34,
  /** So much of what falls on a dish gets into the receiver. */
  CATCHES = 0.7;
/** How many watts of it a dish of so many meters across catches, `km` away. */
export const caught = (km, across) => (WATTS / (4 * Math.PI * (km * 1000) ** 2)) * Math.PI * (across / 2) ** 2 * CATCHES;
/** And how many photons that is for every bit. */
export const photonsFor = (km, across) => caught(km, across) / (PLANCK * HERTZ) / RATE;

// --- The film --------------------------------------------------------------------------------------------------------------------------------------
/** Three ways to see it: as a film, for real, which takes as long as it takes, and as long as others would make it, see SENDERS. */
export const WAYS = ['film', 'live', 'long'];
/** So many seconds the film is as slow as Voyager 1. */
export const REAL = 9;
/**
 * Around the moment when the first dot gets here, the film is far slower than it really goes: from so many seconds before that until so many after it. It takes a moment to slow down. The bits of a dot are stripes, light
 * and dark ones, and no place on the picture may see more than three light ones a second.
 */
const CLOSE = 0.14,
  PASSES = 0.183,
  SLOWS = 0.35,
  /** In the end it goes on for so long, until the last dot has flown past the Earth, and so many seconds of the film are for that. */
  PAST = 3,
  PASSED = 1.5;
/** How far the paths of some planets are from the Sun, in AU. */
const PATHS = { neptune: 30.07, uranus: 19.19, saturn: 9.54, jupiter: 5.2 };
/** When the first dot comes as close to the Sun as a planet's path is, about. */
export const passes = ({ trip }, key) => trip - (PATHS[key] * AU) / C;
/** What there is to tell: [name, from when on, for how many seconds the film stays with it]. */
export function stagesOf(flight) {
  const { trip, last } = flight;
  return [
    ['send', 0, REAL],
    ['more', REAL, 4.2],
    ['line', LINE, 5],
    ['lines', 10 * LINE, 5.4],
    ['hour', HOUR, 5.4],
    ['whole', WHOLE, 6.4],
    ['alone', 11.4 * HOUR, 6.4],
    ['planets', passes(flight, 'neptune'), 5.4],
    ['close', passes(flight, 'jupiter'), 4.6],
    ['first', trip - CLOSE, 7.4],
    ['stations', trip + PASSES, 4.4],
    ['grows', trip + 0.05 * WHOLE, 8.6],
    ['home', last, 8],
  ];
}
/**
 * The film: { long, at, when }. It has four parts with scales of their own. At first it is as slow as the real thing. Then time goes by faster and faster until the photo is halfway, and slower and slower again until
 * its first dot is about to get here. That one is shown in slow motion, and then time speeds up once more.
 */
export function filmOf(flight) {
  const { trip, last } = flight,
    starts = {};
  let u = 0;
  for (const [key, , long] of stagesOf(flight)) {
    starts[key] = u;
    u += long;
  }
  const long = u,
    at = Object.fromEntries(stagesOf(flight).map(([key, t]) => [key, t])),
    half = t => Math.log(t / (trip - t)),
    part = (scale, back, first, points) => {
      const line = through(points.map(([v, t]) => [v, scale(t)]), first);
      return { from: points[0][0], to: points.at(-1)[0], at: v => back(line(v)) };
    },
    point = key => [starts[key], at[key]],
    early = part(half, x => trip / (1 + Math.exp(-x)), 1 / REAL, [[REAL, REAL], ...['line', 'lines', 'hour', 'whole', 'alone', 'planets', 'close', 'first'].map(point)]),
    // How fast it is by then, in seconds a second, and how slow it gets
    fast = (early.at(starts.first) - early.at(starts.first - 0.01)) / 0.01,
    brakes = v => SLOWS * (1 - Math.exp(-(v - starts.first) / SLOWS)),
    slow = (CLOSE + PASSES - fast * brakes(starts.stations)) / (starts.stations - starts.first - brakes(starts.stations)),
    parts = [
      { from: 0, to: REAL, at: v => v },
      early,
      { from: starts.first, to: starts.stations, at: v => trip - CLOSE + slow * (v - starts.first) + (fast - slow) * brakes(v) },
      part(t => Math.log(t - trip), x => trip + Math.exp(x), slow / PASSES, [[starts.stations, trip + PASSES], [starts.stations + 0.62 * (starts.grows - starts.stations), trip + LINE], point('grows'), [lerp(starts.grows, starts.home, 0.45), trip + 0.36 * WHOLE], point('home')]), // prettier-ignore
      { from: starts.home, to: long, at: v => last + PAST * smooth(starts.home, starts.home + PASSED, v) },
    ],
    now = v => {
      const x = clamp(v, 0, long);
      return parts.find(p => x <= p.to).at(x);
    };
  return {
    long,
    at: now,
    when(t) {
      if (t <= REAL) return Math.max(0, t);
      if (t >= last - 0.5) return starts.home + PASSED;
      let [low, high] = [REAL, starts.home];
      for (let i = 0; i < 48; i++) now((low + high) / 2) < t ? (low = (low + high) / 2) : (high = (low + high) / 2);
      return high;
    },
  };
}
/** For whoever waits until it is really here, a second is a second. It is like a film that goes on a little after the last dot. */
export const realOf = ({ last }) => ({ long: 1.02 * last, at: t => t, when: t => t });
/** How far it has got by then: it has just set out, it leaves, all of it flies, it comes in, or it is here. */
export const phaseAt = ({ trip, last }, t) => (t < 2 * LINE ? 'off' : t < WHOLE ? 'leaves' : t < trip ? 'flies' : t < last ? 'comes' : 'here');
/** By how much a time in an address may be off, see postcardWhat(). */
const grain = t => (t < 100 ? 0.05 : t < 3 * HOUR ? 0.05 * MIN : 0.005 * HOUR);
/** Which of them it is. One that comes from an address doesn't miss its stage by that little, but what happens when the first dot gets here is a matter of a tenth of a second. */
export const stageAt = (stages, t, exact = false) => stages.findLast(([key, from]) => t >= from - (exact || key === 'first' || key === 'stations' ? 1e-3 : grain(from)))?.[0] ?? stages[0][0];

// --- How it looks ----------------------------------------------------------------------------------------------------------------------------------
/** Half of the picture's height, as the tangent of the angle: the lens stays the same all the time. */
export const FOV = 42;
const HALF = Math.tan((FOV / 2) * RAD);
/** Its lines are laid out flat, or nobody would see more than a thread: so far that has come, from 0 to 1. */
export const laidAt = t => smooth(Math.log(1.6 * LINE), Math.log(16 * LINE), Math.log(Math.max(t, 1)));
/** How wide it is drawn: as wide as it is long by then. */
export const wideAt = t => C * clamp(t, 0, WHOLE);
/**
 * How far away to be, and what to look at, for a part of the ray to fill the picture from the foot to the top: { dist, near }, with `near` for how far beyond its near end that is. `long` is how long the part is, `across`
 * how wide it is laid out, and `low` how flat we look along it, in degrees. `up` and `down` are how much room there is above and below the middle, and `side` to the left and right of it, as shares of half the
 * picture's height.
 */
export function fit(long, low, { up, down, side }, across = 0) {
  const s = Math.sin(low * RAD),
    c = Math.cos(low * RAD),
    a = Math.min(up * HALF, 0.8 * (s / c)),
    b = down * HALF,
    ahead = a / (s - a * c),
    behind = b / (s + b * c),
    // It is widest a bit beyond its near end
    dist = Math.max(long / (ahead + behind), across && ((0.5 * across) / (side * HALF) + 0.34 * long * c) / (1 - ((behind - ahead) * c) / 2));
  return { dist, near: ((behind - ahead) * dist + long) / 2 };
}
/** Next to Voyager 1, in km. */
const BESIDE = 0.021;
/** And next to the Earth at first, where one dot fits between its rims. */
const SLABS = 1.12e5;
/**
 * Where the camera is: { along, aside, dist, lon, lat }. It looks at a point so many km along the ray from Voyager 1, and so far to its own right of that. `lon` is 0 behind it, `lat` is how far above. `room` is what the
 * card, the words, the header and the photo itself leave, as shares of half the picture's height: { up, down, side, craft, thread, home }. The first three are for fit(). `craft` is how far to the left Voyager 1 is in the
 * beginning, `thread` the same for the ray as long as the photo stands next to it, and `home` where the Earth is in the end: { left, sink, wide }, with `wide` for how wide it is. And `flat` is for poseOut(): { left, side }.
 */
export function poseAt(flight, t, room) {
  const { trip } = flight,
    { far } = rayAt(flight, t),
    ln = x => Math.log(Math.max(x, 1e-9)),
    // From beside the craft to where the front of the ray gets away as fast as we do
    off = smooth(ln(2.2), ln(6.5), ln(t)),
    turns = smooth(0, 0.8, off),
    // From there to where both Voyager 1 and the planets are in the picture, and then along with its front, closer and closer to the Earth
    both = smooth(WHOLE, WHOLE + 2.4 * HOUR, t),
    ahead = smooth(0.62 * trip, 0.8 * trip, t),
    left = Math.max(0, trip - t), // seconds until it is here
    to = C * left,
    low = lerp(46, 52, both * (1 - ahead)) - 10 * smooth(ln(3 * HOUR), ln(2), ln(left)) * smooth(0.5 * trip, 0.8 * trip, t),
    // The part of the ray that has to be in the picture
    start = lerp(0, far - 2 * to, ahead),
    stop = lerp(lerp(C * clamp(t, 4, WHOLE), 1.03 * far, both), far + to, ahead),
    whole = fit(stop - start, low, room, wideAt(t) * laidAt(t) * (1 - ahead)),
    near = ahead * Math.exp(lerp(ln(SLABS), ln((2 * EARTH_R) / (HALF * room.home.wide)), smooth(ln(1), ln(20 * MIN), ln(t - trip)))),
    dist = Math.hypot(whole.dist, near),
    there = near / dist, // 1 next to the Earth
    gone = smooth(trip + 0.4, trip + 2 * MIN, t), // the first dots are past
    aside = (lerp(room.craft, room.thread, turns) * (1 - smooth(REAL - 0.5, REAL + 4, t)) + room.home.left * gone) * HALF;
  if (off < 1) {
    const d = Math.exp(lerp(ln(BESIDE), ln(dist), off));
    return { along: (whole.near * d * off) / dist, aside: aside * d, dist: d, lon: lerp(58, 0, turns), lat: lerp(16, low, turns) };
  }
  return {
    along: start + whole.near + (gone * room.home.sink * HALF * dist) / Math.sin(low * RAD),
    aside: aside * dist,
    dist,
    lon: -16 * there * (1 - gone),
    lat: low,
  };
}

// --- How long it is as a ray -----------------------------------------------------------------------------------------------------------------------
let begins = 1.6 * EARTH_R;
/**
 * Spacecraft that send photos home, or have done so, the fastest first. `rate` is how many bits a second that went, `takes` how many seconds it is for this photo, and `long` how long it is as a ray, in km. To compare them, the
 * photos lie one behind the other: each `begins` and `ends` so far away from the middle of the Earth. For Voyager 1 at Jupiter it is known how long a photo took, with everything that had to be sent along.
 */
export const SENDERS = [
  { key: 'psyche', rate: 267e6 },
  { key: 'webb', rate: 28e6 },
  { key: 'mars', rate: 6e6 },
  { key: 'jupiter', rate: 115200, takes: 48 },
  { key: 'neptune', rate: 21600 },
  { key: 'pluto', rate: 2000 },
  { key: 'today', rate: RATE },
  { key: 'mariner', rate: 25 / 3 },
].map(({ key, rate, takes = BITS / rate }) => {
  const one = { key, rate, takes, long: takes * C, begins, ends: begins + takes * C };
  begins = 1.06 * one.ends;
  return one;
});
/** The film goes farther and farther out, from one of them to the next: so long it stays at the first, so long it takes to the next, and so long it stays at the last. */
const STAYS = 8,
  GOES = 6.6,
  RESTS = 7;
/** { long, at, when } as in filmOf(). What `at` gives is no time but which of SENDERS we have come to, with a fraction on the way to the next. It slows down at each of them. */
export function zoomOf() {
  const most = SENDERS.length - 1,
    long = STAYS + most * GOES + RESTS,
    at = u => {
      const x = clamp((u - STAYS) / GOES, 0, most);
      return x - (0.86 * Math.sin(TAU * x)) / TAU;
    };
  return {
    long,
    at,
    when(x) {
      if (x >= most) return long - RESTS;
      let [low, high] = [x > 0 ? STAYS : 0, x > 0 ? long - RESTS : 0];
      for (let i = 0; i < 40; i++) at((low + high) / 2) < x ? (low = (low + high) / 2) : (high = (low + high) / 2);
      return high;
    },
  };
}
/** Which of them it is about. The next one comes up from below, and is named before it is all there. */
export const senderAt = x => SENDERS[clamp(Math.floor(x + 0.58), 0, SENDERS.length - 1)];
/** How far it is from the Earth to the end of what one sees then, in km. */
export function reachAt(x, of = 'ends') {
  const i = clamp(Math.floor(x), 0, SENDERS.length - 2);
  return Math.exp(lerp(Math.log(SENDERS[i][of]), Math.log(SENDERS[i + 1][of]), x - i));
}
/** Where the camera is for that, as in poseAt(). */
export function poseOut(flight, x, room) {
  const { far } = rayAt(flight, 0),
    ends = reachAt(x),
    { dist, near } = fit(ends + 1.6 * EARTH_R, 48, { ...room, side: room.flat.side }, reachAt(x, 'long'));
  return { along: far - ends + near, aside: room.flat.left * HALF * dist, dist, lon: 0, lat: 48 };
}

// --- The marks -------------------------------------------------------------------------------------------------------------------------------------
/** In the glass of its camera there were small black marks, so that one could tell by how much a picture was bent. Each is about as wide as three dots: so much of the light is left around it. */
const DARK = [];
for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) DARK.push([x, y, 1 - Math.exp(-(x * x + y * y) / 2)]);
/** The photo as that camera takes it, with the `marks` from about/postcard.js: [line, dot, line, dot, …]. */
export function withMarks(gray, marks) {
  const out = Uint8Array.from(gray);
  for (let i = 0; i < marks.length; i += 2)
    for (const [x, y, left] of DARK) {
      const [row, col] = [marks[i] - 1 + y, marks[i + 1] - 1 + x]; // they were counted from 1
      if (row >= 0 && col >= 0 && row < SIDE && col < SIDE) out[row * SIDE + col] *= left;
    }
  return out;
}
/**
 * The photo in gray, as bright as it gets: from the red, green and blue of a picture that is SIDE dots wide and high. The darkest and the brightest dots out of a hundred may lose what is in them, so that the rest shows
 * more.
 */
export function grayOf(rgba) {
  const out = new Uint8Array(DOTS),
    many = new Uint32Array(256);
  for (let i = 0; i < DOTS; i++) many[(out[i] = Math.round(0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]))]++;
  const level = share => {
      let [sum, v] = [0, 0];
      while (v < 255 && (sum += many[v]) < share * DOTS) v++;
      return v;
    },
    [dark, bright] = [level(0.004), level(0.996)];
  if (bright - dark < 24) return out; // there is nothing on it, so leave it at that
  for (let i = 0; i < DOTS; i++) out[i] = Math.round(clamp((out[i] - dark) / (bright - dark)) * 255);
  return out;
}

/**
 * How many bits it takes if only the difference from one dot to the next is sent, as the Voyagers have done from Uranus on. This is not their own code but one of the same kind: Rice's, for sixteen dots at a time.
 */
export function packed(gray) {
  let bits = 0;
  for (let from = 0; from < gray.length; from += 16) {
    const steps = [];
    for (let i = from; i < Math.min(gray.length, from + 16); i++) {
      const before = i % SIDE ? gray[i - 1] : i ? gray[i - SIDE] : 0,
        step = ((gray[i] - before + 384) & 255) - 128; // the difference goes around, from 255 back to 0
      steps.push(step < 0 ? -2 * step - 1 : 2 * step);
    }
    let least = steps.length * DEPTH;
    for (let k = 0; k < 7; k++) least = Math.min(least, steps.reduce((sum, s) => sum + (s >> k) + 1 + k, 0));
    bits += 3 + least;
  }
  return bits;
}

/** What a browser has kept of a photo that is on its way, or null if there is nothing that makes sense. */
export function sane(kept) {
  if (!kept || typeof kept !== 'object') return null;
  const { at, first, home, own, pic, told, seen } = kept;
  if (![at, first, home].every(Number.isFinite) || at >= first || first >= home || !/^data:image\/(jpeg|png);base64,/.test(pic)) return null;
  return { at, first, home, own: !!own, pic, told: Number(told) || 0, seen: !!seen };
}

// --- Its address -----------------------------------------------------------------------------------------------------------------------------------
const UNITS = { s: 1, min: MIN, h: HOUR, d: DAY };
const short = (x, digits) => String(Number(x.toFixed(digits)));
/**
 * What stands in the address after "postcard/": the way to watch, and a moment: so long after the first dot has left, or `arrival` for when it gets here and `home` for when all of it is here. For `long` it is one of
 * SENDERS instead.
 */
export function postcardWhat({ way = WAYS[0], at = null }) {
  const after = at === null || typeof at === 'string' ? at : at < 100 ? `${short(at, 2)}s` : at < 3 * HOUR ? `${short(at / MIN, 1)}min` : at < 2 * DAY ? `${short(at / HOUR, 2)}h` : `${short(at / DAY, 1)}d`;
  return [way !== WAYS[0] && way, after].filter(Boolean).join('/');
}
/** And back: { way, at }, or null if it says something else. */
export function readPostcard(what = '') {
  const page = { way: WAYS[0], at: null };
  for (const [i, part] of what.split('/').filter(Boolean).entries()) {
    const [, n, unit] = part.match(/^(\d{1,5}(?:\.\d{1,2})?)(s|min|h|d)$/) ?? [];
    if (i === 0 && WAYS.indexOf(part) > 0) page.way = part;
    else if (page.at === null && page.way === 'film' && unit) page.at = clamp(n * UNITS[unit], 0, 2 * DAY);
    else if (page.at === null && page.way === 'film' && (part === 'arrival' || part === 'home')) page.at = part;
    else if (page.at === null && page.way === 'long' && SENDERS.some(({ key }) => key === part)) page.at = part;
    else return null;
  }
  return page;
}
/** The time that such a moment is. */
export const timeOf = ({ trip, last }, at) => (at === 'arrival' ? trip - CLOSE / 2 : at === 'home' ? last : at);
/** The other way round, for the address. */
export const momentOf = ({ trip, last }, t) => (Math.abs(t - trip) < 2 ? 'arrival' : t >= last - 1 ? 'home' : t);
