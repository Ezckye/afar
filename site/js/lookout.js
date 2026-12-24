// Watching a rocket from the ground: where to stand, where in the sky it is, when its sound gets there, and what the film of it looks like.
// Angles are in degrees, distances in km, and times in seconds after it leaves the ground.
import { EARTH_R, compass } from './astro.js';
import { poseAt } from './ascent.js';
import { inSunlight } from './liftoffs.js';
import { curve, paced, parting } from './shots.js';
import { DEG, RAD, add, clamp, cross, dot, len, lerp, mul, smooth, spin, sub } from './math.js';

/** Sound goes this far in a second, in km. */
export const SOUND = 0.34;
/** How high our eyes are above the ground. */
export const EYES = 0.003;
/** Haze hides whatever is lower than this, near the pad and from far away. */
const HAZE = 2,
  FAR_HAZE = 3;

/** What lies between us and the pad. */
export const SEA = 0,
  GRASS = 1,
  STEPPE = 2,
  SAND = 3,
  TREES = 4;
/**
 * On which side of a spaceport there is land to stand on, as compass bearings from the pad, clockwise from the first to the second, what lies
 * between there and the pad, and how high the hills behind it reach, in degrees. Taken from the coastlines of Natural Earth. The hills are a guess
 * from what the land is like there.
 */
const AROUND = {
  'cape-canaveral': [200, 345, SEA, 0.1],
  vandenberg: [25, 160, GRASS, 1.4],
  starbase: [345, 375, SEA, 0.05],
  wallops: [245, 405, SEA, 0.1],
  kodiak: [315, 360, GRASS, 2],
  'west-texas': [0, 360, SAND, 1.6],
  kwajalein: [180, 330, SEA, 0.05],
  kourou: [135, 335, TREES, 0.6],
  andoya: [80, 200, GRASS, 4],
  saxavord: [205, 245, GRASS, 1.2],
  esrange: [0, 360, TREES, 1],
  baikonur: [0, 360, STEPPE, 0.1],
  plesetsk: [0, 360, TREES, 0.3],
  vostochny: [0, 360, TREES, 0.5],
  'kapustin-yar': [0, 360, STEPPE, 0.1],
  yasny: [0, 360, STEPPE, 0.4],
  jiuquan: [0, 360, SAND, 0.2],
  taiyuan: [0, 360, GRASS, 3],
  xichang: [0, 360, GRASS, 6],
  wenchang: [250, 385, SEA, 0.3],
  sriharikota: [190, 360, SEA, 0.1],
  tanegashima: [248, 338, SEA, 1.2],
  uchinoura: [248, 338, SEA, 2.4],
  kii: [250, 385, TREES, 2.5],
  naro: [290, 340, SEA, 2.5],
  sohae: [340, 380, GRASS, 1.5],
  semnan: [0, 360, SAND, 2.5],
  shahroud: [0, 360, SAND, 2.5],
  palmachim: [25, 200, SAND, 0.4],
  mahia: [0, 25, GRASS, 2.5],
  bowen: [95, 335, GRASS, 2],
  woomera: [0, 360, SAND, 0.2],
  alcantara: [205, 335, TREES, 0.2],
  hammaguir: [0, 360, SAND, 0.4],
  'san-marco': [200, 310, SEA, 0.1],
};
const AT_SEA = [0, 360, SEA, 0],
  ANYWHERE = [0, 360, GRASS, 0.3];

const turn = a => ((a % 360) + 360) % 360,
  /** From one bearing to another, from -180 to 180. */
  between = (a, b) => turn(b - a + 180) - 180;

/** The place so many km from another, in the direction of a compass bearing. */
export function placeFrom({ lat, lon }, bearing, km) {
  const { up, east, north } = compass(lat, lon),
    way = add(mul(north, Math.cos(bearing * RAD)), mul(east, Math.sin(bearing * RAD))),
    [x, y, z] = spin(up, cross(up, way), km / EARTH_R);
  return { lat: Math.asin(clamp(z, -1, 1)) * DEG, lon: Math.atan2(y, x) * DEG };
}

/**
 * Where to stand to watch a launch: { lat, lon, km, bearing, over, hills }, with the bearing from the pad to us. As far to the side as the land
 * allows, so that it flies across our sky, and neither toward us nor straight away. Larger rockets can be seen from farther off, and have to be.
 */
export function standFor({ key, afloat }, pad, azimuth, tall) {
  const [from, to, over, hills] = AROUND[key] ?? (afloat ? AT_SEA : ANYWHERE),
    km = clamp(Math.round(tall / 10), 4, 10),
    noon = pad.lat < 0 ? 0 : 180, // stand on this side, and the Sun is behind us
    nearest = way => {
      const past = turn(way - from),
        long = to - from;
      if (past <= long) return { bearing: from + past, off: 0 };
      return past - long < 360 - past ? { bearing: to, off: past - long } : { bearing: from, off: 360 - past };
    },
    cost = ({ bearing, off }) => off + 0.05 * Math.abs(between(bearing, noon)),
    [best] = [azimuth + 90, azimuth - 90].map(nearest).sort((a, b) => cost(a) - cost(b)),
    bearing = turn(best.bearing);
  return { ...placeFrom(pad, bearing, km), km, bearing, over, hills };
}

/** Someone's eyes: where they are, from the middle of the Earth and along its axes, and which way is up, east and north there. */
const eyesAt = place => {
  const c = compass(place.lat, place.lon);
  return { ...c, at: mul(c.up, EARTH_R + EYES) };
};
/** Where a point is from there: { az, el, km }. */
function lookAt({ at, up, east, north }, p) {
  const v = sub(p, at),
    km = len(v);
  return { az: turn(Math.atan2(dot(v, east), dot(v, north)) * DEG), el: Math.asin(clamp(dot(v, up) / km, -1, 1)) * DEG, km };
}

/**
 * A launch as seen from a `place` on the ground: { at(t), pad, sound, heard(t), first, last, top, lit }. `at` says where it is: { az, el, km }. `sound` is when
 * the sound of the liftoff arrives, and `heard(t)` the moment that we hear at `t`, or null if it is still quiet; both only for a place `near` the
 * pad. `first` and `last` are when it can be seen, `top` when it stands highest, `lit` when it comes out of the shadow of the Earth, if it is dark
 * on the ground, and `shade` when it goes back in there. `sun` is the way to the Sun, along the axes of the Earth. Null if it never comes up over the
 * horizon.
 */
export function seeFrom({ flight, pad, azimuth, place, near, sun }) {
  const eyes = eyesAt(place),
    where = t => poseAt(flight, pad, azimuth, t).at,
    at = t => lookAt(eyes, where(t)),
    least = near ? HAZE : FAR_HAZE,
    end = flight.end + 10;
  let first = near ? 0 : null,
    last = null,
    top = 0,
    most = -90,
    lit = null,
    shade = null;
  const dark = dot(eyes.up, sun) < Math.sin(-4 * RAD);
  for (let t = 0; t <= end; t++) {
    const { el } = at(t);
    if (el > most) [most, top] = [el, t];
    if (el >= least) {
      first ??= t;
      last = t;
    }
    if (dark && inSunlight(where(t), sun)) lit ??= t;
    else if (lit !== null) shade ??= t;
  }
  if (last === null) return null;
  if (lit <= first + 3 || lit >= last) lit = null;
  const sound = near ? at(0).km / SOUND : null;
  return {
    at,
    pad: at(0),
    first,
    last,
    top,
    most,
    lit,
    shade: lit !== null && shade !== null && shade < last - 5 ? shade : null,
    dark,
    near: !!near,
    sound,
    heard(t) {
      if (sound === null || t < sound) return null;
      let [a, b] = [0, t];
      for (let i = 0; i < 30; i++) {
        const mid = (a + b) / 2;
        if (mid + at(mid).km / SOUND > t) b = mid;
        else a = mid;
      }
      return a;
    },
  };
}

/** What happens on the way up that one can see or hear from there, in order: [what, seconds after it leaves the ground]. */
export function sightsOf({ times: T, shape: { stages, sides }, end }, see) {
  const list = [];
  if (see.near) {
    const light = Math.min(sides ? T.sides.light : Infinity, stages[0].late ? Infinity : T.stages[0].light);
    if (light < 0) list.push(['light', light]);
    list.push(['leave', 0], ['sound', see.sound]);
  } else list.push(['rise', see.first]);
  if (sides && !sides.stays) list.push(['sides', T.sides.off]);
  T.stages.forEach(({ off, light }, i) => {
    if (off < end && !i) list.push(['first', off]);
    if (i === 1 && light < end) list.push(['second', light]);
  });
  if (see.lit !== null) list.push(['lit', see.lit]);
  if (see.shade !== null) list.push(['shade', see.shade]);
  if (see.top < see.last - 20 && see.top > see.first + 20) list.push(['top', see.top]);
  list.push(see.last < end ? ['gone', see.last] : ['end', end]);
  return list.filter(([, t]) => t >= (see.near ? -60 : see.first) && t <= see.last + 0.5).sort((a, b) => a[1] - b[1]);
}

const LOOK = 5, // seconds of quiet before its engines light
  ZOOM = 2.7, // and how long it takes to get to the telescope or back, in seconds of the film
  /** How much of the height of the picture a rocket on its pad fills, and one in the telescope. */
  SMALL = 1 / 7.5,
  LARGE = 1 / 13,
  /** The horizon stays this far below the middle, clear of what is written there, as long as the rocket is not too high above it. In heights of the picture. */
  LOW = 0.2,
  HIGH = 0.31,
  /** The widest and the narrowest picture, in degrees. */
  WIDEST = 68,
  CLOSEST = 0.3;
/** How far above the middle the rocket is, if it were `x` with the horizon at its place. When that would be too far up, let go of the horizon, and it comes back down. */
const risen = x => (x < 0.2 ? x : x < 0.42 ? x - (x - 0.2) ** 2 / 0.44 : lerp(HIGH, 0.12, smooth(0.42, 0.95, x)));
/** The larger of two, without a corner where they are the same. */
const larger = (a, b) => (a ** 6 + b ** 6) ** (1 / 6);

/**
 * The film of it, made like that of ../shots.js. Until the sound has arrived, time goes at its own pace. `shot(t, room, close)` is where to look then:
 * { az, alt, fov }. `room` is how wide and how high the open part of the picture is, in heights of the whole, and `close` asks for a telescope all the time.
 */
export function filmFrom(flight, see) {
  const { times: T, end, shape } = flight,
    light = Math.min(0, T.sides?.light ?? 0, ...T.stages.map(s => s.light)),
    from = see.near ? light - LOOK : see.first - 4,
    to = see.last < end ? see.last : end + 8,
    // What is worth a look through a telescope: from when to when.
    parts = [
      ...(T.sides && !shape.sides.stays ? [[T.sides.off - 2, T.sides.off + 6]] : []),
      ...(T.stages[0].off < end && shape.stages.length > 1 ? [[parting(T.stages[0]), Math.max(T.stages[0].off, T.stages[1].light) + 5]] : []),
    ].filter(([a, b]) => a > see.first && b < see.last),
    quiet = see.near ? see.sound + 3 : from,
    even = clamp((to - from) / 40, 1, 11),
    pace = t => (see.near ? lerp(1, 19, smooth(quiet, quiet + 130, t)) : even),
    rate = t => clamp(Math.min(pace(t), ...parts.map(([a, b]) => 1.6 + 0.4 * Math.max(0, a - t, t - b))), 1, 19),
    film = paced(from, to, rate),
    { seen } = film,
    // Where the telescope is needed: 1 there, and 0 for the bare eye.
    keys = [];
  for (const [a, b] of parts) {
    const [x, y] = [seen(a), seen(b)];
    if (keys.length && x - ZOOM < keys.at(-1)[0] + 1.5) keys.length -= 1; // stay with it until the next thing happens
    else keys.push([x - ZOOM, 0], [x, 1]);
    keys.push([y, 1], [y + ZOOM, 0]);
  }
  const near = see.near && keys.length ? curve(keys) : () => 0,
    size = t => (flight.span(t).long / 1000 / see.at(t).km) * DEG,
    first = size(0) / SMALL;
  return {
    ...film,
    arrives: from,
    /** How close we look at a moment, from 0 for the bare eye to 1 for the telescope. */
    close: t => near(seen(t)),
    shot(t, { wide, high }, close = 0) {
      const { az, el } = see.at(t),
        tele = Math.max(near(seen(t)), close),
        late = smooth(see.top, see.top + 90, t),
        open = see.near ? larger(first, el / (LOW + HIGH)) : 50,
        eyes = Math.min(lerp(open, Math.max(open, 46), late), WIDEST),
        glass = clamp(size(t) / LARGE, CLOSEST, first),
        fov = Math.exp(lerp(Math.log(eyes), Math.log(glass), tele)),
        up = el / eyes - LOW,
        above = lerp(risen(up), Math.min(up, 0.08), late), // where it stands in the picture, from the middle. Later on there has to be room for the gas behind it
        alt = el - above * (1 - tele) * fov,
        // Leave some room for where it came from.
        side = clamp(0.5 * between(az, see.near ? see.pad.az : az), ...[-1, 1].map(s => (s * 0.3 * fov * Math.min(wide / high, 1.6)) / Math.max(0.3, Math.cos(el * RAD))));
      return { az: turn(az + side * (1 - tele)), alt: Math.min(alt, 88), fov: clamp(2 * DEG * Math.atan(Math.tan((fov * RAD) / 2) / high), CLOSEST, 100) };
    },
  };
}
