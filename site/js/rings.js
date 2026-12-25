// What if the Earth had rings? How they would stand over any place, how much light they would give at night, and how much of the Sun they
// would take away by day.
//
// Rings are no sheet. They are a crowd of pieces that light has to find its way through, in and out again. So how bright they look follows from
// three things: how much of the crowd is in the way, how much light one piece throws back, and in which direction. All three are known for Saturn's:
// the first from stars that Cassini watched go behind them, the second from pictures by Hubble, the third from Voyager. See about/rings.js.
//
// Lengths are in radii of the Earth at its equator. The axes: x points over the meridian of the place, y a quarter of the way around to the east,
// and z over the north pole. The rings lie over the equator, so in the northern summer the Sun shines on their north side.
import { AU, DAY, EARTH_R, SUN_R, earth, earthTurn, ground } from './astro.js';
import { DEG, RAD, TAU, add, apply, clamp, dot, len, lerp, mul, rotZ, smooth, sub, transpose, unit } from './math.js';

/** Where the map of Saturn's rings (art/ring.webp) begins and ends, in radii of Saturn. Its own edges say so: see tools/make-rings.py. */
export const MAP = [1.1609, 2.3392];
/** How much of the rings is in the way at each step outward, going by that map. The numbers are from tools/make-rings.py. */
const STEP = 0.005,
  START = 1.235,
  THICK =
    '5 5 14 20 18 18 20 36 24 19 35 30 18 33 40 37 41 44 39 47 50 48 55 50 42 54 57 52 53 54 56 51 49 56 57 63 69 55 55 53 50 90 43 48 44 48 49 68 70 46 66 46 80 78 94 69 84 96 107 128 177 174 164 160 159 168 169 168 160 165 170 173 169 158 191 177 175 177 179 178 187 194 229 258 273 258 277 266 294 274 314 239 285 295 292 278 279 257 253 246 263 267 284 295 264 301 274 259 308 305 332 301 267 262 284 315 318 295 271 270 229 230 247 243 252 214 290 246 266 240 238 252 241 257 228 245 231 305 280 313 270 244 148 62 36 62 53 47 43 46 31 29 51 90 100 84 97 109 135 171 186 174 164 179 164 154 142 130 119 129 119 126 122 116 116 117 118 117 118 119 119 117 117 116 118 117 121 125 117 117 122 118 136 117 117 99 30 143 160 155 157 158 164 167 169 165 148'
      .split(' ')
      .map(n => n / 100);

/**
 * The two kinds. `ice` has the parts of Saturn's rings, made smaller in the same measure as the planet. That map was drawn by eye, so `gain` and `power` turn
 * what it says into how much of the crowd Cassini found there. `white` is how much red, green and blue light one piece throws back, chosen so that the rings
 * come out as bright as Hubble saw them. `rock` is what the Earth itself may have had: nobody knows its parts, so it is drawn without any.
 */
export const KINDS = {
  ice: [
    { key: 'c', from: 1.236, to: 1.5261, gain: 0.28, power: 1, white: [0.178, 0.163, 0.155] },
    { key: 'b', from: 1.5261, to: 1.7256, gain: 0.8, power: 1.5, white: [0.915, 0.796, 0.593] },
    { key: 'b', from: 1.7256, to: 1.8252, gain: 1.2, power: 1.5, white: [0.915, 0.796, 0.593] },
    { key: 'b', from: 1.8252, to: 1.9508, gain: 0.8, power: 1.5, white: [0.915, 0.796, 0.593] },
    { key: 'gap', from: 1.9508, to: 2.0251, gain: 0.16, power: 1, white: [0.41, 0.36, 0.3] },
    { key: 'a', from: 2.0251, to: 2.2694, gain: 0.39, power: 1.4, white: [0.62, 0.545, 0.432] },
  ],
  rock: [{ key: 'rock', from: 1.02, to: 3.476, thick: 0.02, white: [0.175, 0.15, 0.13] }],
};
export const innerOf = kind => KINDS[kind][0].from;
export const outerOf = kind => KINDS[kind].at(-1).to;
export const partAt = (kind, r) => KINDS[kind].find(p => r >= p.from && r < p.to) ?? null;
/** How much of the crowd is in the way of a light that goes straight through, so far out. At 1, a third of it gets past. */
export function thickAt(kind, r) {
  const part = partAt(kind, r);
  if (!part) return 0;
  return part.thick ?? part.gain * THICK[clamp(Math.floor((r - START) / STEP), 0, THICK.length - 1)] ** part.power;
}

// --- Light -----------------------------------------------------------------------------------------------------------------------------------
/** Sunlight above the air, in lux. */
export const SUNLIGHT = 133300;
/** The pieces send most of the light back to where it came from. This is how much by the angle between the Sun and us, seen from there: 1 on average. */
export const TOWARD = 3.092;
export const EVENLY = (() => {
  let sum = 0;
  for (let i = 0.5; i < 2000; i++) sum += (((i / 2000) * Math.PI) ** TOWARD * Math.sin((i / 2000) * Math.PI) * Math.PI) / 4000;
  return sum;
})();
export const thrownBack = turned => (Math.PI - turned) ** TOWARD / EVENLY;

/** How wide the Sun is from its middle to its edge, in radians. */
export const HALF = Math.asin(SUN_R / AU);
/** How steeply the Sun shines on the north and on the south side of the rings, when it stands so high over them (a sine). While it goes through their plane, it shines on both. */
export function onSides(high) {
  const z = clamp(high / HALF, -1, 1),
    north = Math.abs(z) === 1 ? Math.max(0, high) : HALF * (2 / Math.PI) * (z * (Math.PI / 4 + (z * Math.sqrt(1 - z * z) + Math.asin(z)) / 2) + (1 - z * z) ** 1.5 / 3);
  return { north, south: north - high };
}
/**
 * How much of the Sun's light a crowd that is so thick passes on to us, from the side that we see and through it from the other one. `lit` and `behind` say how
 * steeply the Sun shines on those two sides, and `seen` how steeply we look, all as sines. Multiplied by what one piece does, that is how bright they look, next to a
 * white sheet that faces the Sun. (Chandrasekhar's formulas for light that meets one piece on its way.)
 */
export function passedOn(thick, lit, behind, seen) {
  let light = lit > 0 ? (lit / (lit + seen)) * (1 - Math.exp(-thick * (1 / lit + 1 / seen))) : 0;
  if (behind > 0) light += Math.abs(behind - seen) < 1e-3 ? (thick / seen) * Math.exp(-thick / seen) : (behind / (behind - seen)) * (Math.exp(-thick / behind) - Math.exp(-thick / seen));
  return light;
}
/** How much of what is over one side of the rings is the Earth, so far out. */
export function earthOver(r) {
  const w = Math.sqrt(Math.max(r, 1.01) ** 2 - 1);
  return (Math.atan(1 / w) - w / Math.max(r, 1.01) ** 2) / Math.PI;
}
/** How much light the day side of the Earth throws there, next to the Sun's: a few hundredths at most. `noon` is 1 on the side of the rings toward the Sun and -1 on the other, `high` how high the Sun stands over the side in question, as a sine. */
export const earthshine = (r, noon, high) => 0.3 * clamp((0.8 * noon + 0.45 * high + 0.15) / 1.15) * earthOver(r);
/** How much of the Sun is left there, behind the Earth: 0 in its shadow, 1 outside. `along` is how far toward the Sun it lies, and `soft` blurs the edge. */
export const outOfShadow = (r, along, soft = 0.012) => (along >= 0 ? 1 : smooth(1 - soft, 1 + soft, Math.sqrt(Math.max(0, r * r - along * along))));
/** How bright the rings look from `eye` toward a point of them, for each of the three colors: 1 is a white sheet that faces the Sun. gl/rings.js does the same for each pixel. */
export function looksAt(kind, at, eye, sun) {
  const r = Math.hypot(at[0], at[1]),
    part = partAt(kind, r);
  if (!part) return [0, 0, 0];
  const ray = unit(sub(at, eye)),
    seen = Math.max(Math.abs(ray[2]), 1e-3),
    { north, south } = onSides(sun[2]),
    [lit, behind] = eye[2] > 0 ? [north, south] : [south, north],
    thick = thickAt(kind, r),
    along = dot(at, sun),
    direct = (thrownBack(Math.acos(clamp(-dot(ray, sun), -1, 1))) / 4) * passedOn(thick, lit, behind, seen) * outOfShadow(r, along),
    soft = (1 - Math.exp(-thick * (1 / seen + 2.5))) * earthshine(r, along / r, eye[2] > 0 ? sun[2] : -sun[2]);
  return part.white.map(w => w * (direct + soft));
}

// --- Over a place ----------------------------------------------------------------------------------------------------------------------------
/** Someone at a place, and which way is up there. Right on the equator the rings are nothing but a line, so we stay a little beside it. */
export const eyeAt = lat => mul(ground(Math.abs(lat) < 0.05 ? 0.05 : lat, 0), 1 / EARTH_R);
export const upAt = lat => [Math.cos(lat * RAD), 0, Math.sin(lat * RAD)];
/** The way to the Sun: how far north of the equator it stands, and how far west of the meridian, in degrees. Fifteen of those are an hour. */
export const sunAt = (dec, west) => [Math.cos(dec * RAD) * Math.cos(west * RAD), -Math.cos(dec * RAD) * Math.sin(west * RAD), Math.sin(dec * RAD)];
/** The same for a real moment over a real place. */
export const sunOver = ({ lon }, ms) => apply(rotZ(-lon * RAD), apply(transpose(earthTurn(ms)), unit(mul(earth(ms), -1))));
export const decOf = sun => Math.asin(sun[2]) * DEG;
export const westOf = sun => Math.atan2(-sun[1], sun[0]) * DEG;
/** How high it stands over the horizon there, in degrees. */
export const highOf = (lat, sun) => Math.asin(clamp(dot(sun, upAt(lat)), -1, 1)) * DEG;
/** Where a line of sight crosses the plane of the rings, or null. */
export function crosses(eye, dir) {
  const t = -eye[2] / dir[2];
  return t > 0 && Number.isFinite(t) ? add(eye, mul(dir, t)) : null;
}

/** How high the rings stand over the horizon at the meridian, so far out, in degrees. Under 0 they are below it. */
export const heightOf = (lat, r) => Math.asin(dot(unit(sub([r, 0, 0], eyeAt(lat))), upAt(lat))) * DEG;
/** From how far north or south nothing of them can be seen any more, in degrees. */
export function lastLat(kind) {
  let [low, high] = [0, 90];
  while (high - low > 1e-3) {
    const middle = (low + high) / 2;
    if (heightOf(middle, outerOf(kind)) > 0) low = middle;
    else high = middle;
  }
  return low;
}
export const inSight = (kind, lat) => Math.abs(lat) < lastLat(kind) - 0.2;

/** Which part of the rings the middle of the Sun is behind, or null. */
export function sunBehind(kind, lat, sun) {
  const at = crosses(eyeAt(lat), sun);
  return at && partAt(kind, Math.hypot(at[0], at[1]));
}
/** The Sun is as wide as this from its middle: points spread evenly over it, for what the rings leave of it. */
const OVER = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [0.6, i / 6]), ...Array.from({ length: 12 }, (_, i) => [0.88, (i + 0.5) / 12])].map(([r, a]) => [r * Math.cos(a * TAU), r * Math.sin(a * TAU)]);
/** How much of the Sun's light gets through the rings to a place, from 0 to 1. */
export function sunLeft(kind, lat, sun) {
  const eye = eyeAt(lat),
    side = unit([-sun[1], sun[0], 0]), // level with the rings
    up = [-sun[2] * side[1], sun[2] * side[0], sun[0] * side[1] - sun[1] * side[0]];
  let sum = 0;
  for (const [x, y] of OVER) sum += leftToward(kind, eye, unit(add(sun, add(mul(side, x * HALF), mul(up, y * HALF)))));
  return sum / OVER.length;
}
/** The same for a single line of sight. */
function leftToward(kind, eye, [x, y, z]) {
  const t = -eye[2] / z;
  if (!(t > 0 && t < 99)) return 1;
  return Math.exp(-thickAt(kind, Math.hypot(eye[0] + t * x, eye[1] + t * y)) / Math.abs(z));
}

/** What the air leaves of a light on its way down, by the sine of how high it stands. */
const airLeaves = high => Math.exp(-0.2 / (high + 0.05));
const FIELDS = 9,
  pieces = new Map();
/** The rings over a place, cut into small pieces. For each: the way there, how steeply we look at it, how far out it is, how thick, how much of its light counts on level ground, and where it lies. */
function piecesOver(kind, lat) {
  const key = `${kind} ${lat.toFixed(2)}`;
  if (pieces.has(key)) return pieces.get(key);
  const eye = eyeAt(lat),
    up = upAt(lat),
    list = [],
    [from, to] = [innerOf(kind), outerOf(kind)],
    [n, m] = [26, 60],
    half = Math.PI / 1.9;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const r = lerp(from, to, (i + 0.5) / n),
        a = lerp(-half, half, (j + 0.5) / m),
        at = [r * Math.cos(a), r * Math.sin(a), 0],
        way = sub(at, eye),
        far = len(way),
        ray = mul(way, 1 / far),
        high = dot(ray, up),
        area = (r * ((to - from) / n) * 2 * half) / m,
        part = partAt(kind, r);
      if (high > 0 && part) list.push(...ray, r, thickAt(kind, r), (((part.white[1] * area * Math.abs(ray[2])) / far ** 2) * high * airLeaves(high) * SUNLIGHT) / Math.PI, at[0], at[1], earthOver(r));
    }
  if (pieces.size > 20) pieces.clear();
  pieces.set(key, Float64Array.from(list));
  return pieces.get(key);
}
/** How much light the rings throw on level ground at a place, in lux. */
export function luxAt(kind, lat, sun) {
  const list = piecesOver(kind, lat),
    { north, south } = onSides(sun[2]),
    [lit, behind] = lat >= 0 ? [north, south] : [south, north],
    high = lat >= 0 ? sun[2] : -sun[2];
  let sum = 0;
  for (let i = 0; i < list.length; i += FIELDS) {
    const seen = Math.max(Math.abs(list[i + 2]), 1e-3),
      r = list[i + 3],
      thick = list[i + 4],
      along = list[i + 6] * sun[0] + list[i + 7] * sun[1],
      light = outOfShadow(r, along);
    let bright = (1 - Math.exp(-thick * (1 / seen + 2.5))) * 0.3 * clamp((0.8 * (along / r) + 0.45 * high + 0.15) / 1.15) * list[i + 8];
    if (light > 0) bright += (thrownBack(Math.acos(clamp(-(list[i] * sun[0] + list[i + 1] * sun[1] + list[i + 2] * sun[2]), -1, 1))) / 4) * passedOn(thick, lit, behind, seen) * light;
    sum += bright * list[i + 5];
  }
  return sum;
}
/** How much the Sun itself gives there, in lux: from full daylight down to the last of dusk. `high` is how high it stands, in degrees. */
export function daylightAt(high) {
  if (high > 0) return SUNLIGHT * Math.sin(high * RAD) * airLeaves(Math.sin(high * RAD)) * 0.85 + lerp(400, 12000, clamp(high / 60));
  return high < -18 ? 0 : 400 * 10 ** (0.36 * high * (1 + 0.0045 * high));
}
/** What a dark night without a Moon has anyway, in lux. */
export const STARLIGHT = 0.001;

// --- A year under them -----------------------------------------------------------------------------------------------------------------------
/** Where the Sun stands in the table of `nightsUnder`: steps that are finer around the equinoxes, when a day makes all the difference, and hours from noon to midnight. */
const DECS = 12,
  HOURS = 24,
  MOST = 23.5;
const nights = new Map();
/** The light of the rings at any time of any day, in lux, as a function of where the Sun is: how far north, and how far west of the meridian, in degrees. Worked out once for a place. */
export function nightsUnder(kind, lat) {
  const key = `${kind} ${lat.toFixed(2)}`;
  if (nights.has(key)) return nights.get(key);
  const table = new Float32Array((2 * DECS + 1) * (HOURS + 1));
  for (let i = 0; i <= 2 * DECS; i++)
    for (let j = 0; j <= HOURS; j++) {
      const s = i / DECS - 1;
      table[i * (HOURS + 1) + j] = Math.log(luxAt(kind, lat, sunAt(MOST * s * Math.abs(s), (180 * j) / HOURS)) + 1e-4);
    }
  const at = (dec, west) => {
    const s = clamp(Math.sign(dec) * Math.sqrt(Math.abs(dec) / MOST), -1, 1),
      x = Math.min((s + 1) * DECS, 2 * DECS - 1e-6),
      y = Math.min((Math.abs(((west + 540) % 360) - 180) / 180) * HOURS, HOURS - 1e-6),
      [i, j] = [Math.floor(x), Math.floor(y)],
      row = k => lerp(table[k * (HOURS + 1) + j], table[k * (HOURS + 1) + j + 1], y - j);
    return Math.exp(lerp(row(i), row(i + 1), x - i));
  };
  if (nights.size > 8) nights.clear();
  nights.set(key, at);
  return at;
}

/** The days of a year over a place: when each begins by the clock there, when the Sun stands highest, and how far north of the equator it is then. */
export const daysOver = (place, midnights) =>
  midnights.map(from => {
    const guess = from + DAY / 2,
      noon = guess - (westOf(sunOver(place, guess)) / 360) * DAY;
    return { from, noon, dec: decOf(sunOver(place, noon)) };
  });
/**
 * How light it is over a place all year, in lux: for each day a column and for each share of the day a row, from one midnight by the clock to the next. `sunny` is how
 * much of that the Sun gives, `taken` how much of the Sun's light the rings take away in that year, from 0 to 1, and `hours` for how many of them each day they take more than half.
 */
export function yearUnder(kind, { lat }, days, rows = 144) {
  const eye = eyeAt(lat),
    [ux, , uz] = upAt(lat),
    rings = nightsUnder(kind, lat),
    lux = new Float32Array(days.length * rows),
    sunny = new Float32Array(days.length * rows),
    hours = new Float32Array(days.length);
  let all = 0,
    got = 0;
  days.forEach(({ from, noon, dec }, i) => {
    const [cos, sin] = [Math.cos(dec * RAD), Math.sin(dec * RAD)];
    for (let j = 0; j < rows; j++) {
      const west = ((from + ((j + 0.5) / rows) * DAY - noon) / DAY) * 360,
        way = [cos * Math.cos(west * RAD), -cos * Math.sin(west * RAD), sin],
        high = Math.asin(clamp(way[0] * ux + way[2] * uz, -1, 1)) * DEG,
        day = daylightAt(high),
        left = day ? leftToward(kind, eye, way) : 1;
      if (high > 0) {
        all += day;
        got += day * left;
        if (left < 0.5) hours[i] += 24 / rows;
      }
      sunny[i * rows + j] = day * left;
      lux[i * rows + j] = day * left + rings(dec, west) + STARLIGHT;
    }
  });
  return { days, rows, lux, sunny, hours, taken: 1 - got / all };
}
/** From when to when in that year the Sun is behind the rings as it stands highest: [first day, last day] for each time that happens. A stretch that goes on over New Year begins late in the list. */
export function noonsBehind(kind, { lat }, days, much = kind === 'rock' ? 0.97 : 0.9) {
  const dark = days.map(({ dec }) => sunLeft(kind, lat, sunAt(dec, 0)) < much),
    out = [];
  dark.forEach((is, i) => {
    if (!is) return;
    if (out.at(-1)?.[1] === i - 1) out.at(-1)[1] = i;
    else out.push([i, i]);
  });
  if (out.length > 1 && out[0][0] === 0 && out.at(-1)[1] === days.length - 1) out.push([out.pop()[0], out.shift()[1]]);
  return out;
}
/** The day on which the rings leave least of the noon Sun, out of those, or null if they never do. */
export function darkestNoon(kind, { lat }, days) {
  let [best, least] = [null, 0.9];
  days.forEach((day, i) => {
    const left = daylightAt(highOf(lat, sunAt(day.dec, 0))) * sunLeft(kind, lat, sunAt(day.dec, 0));
    if (sunLeft(kind, lat, sunAt(day.dec, 0)) < 0.9 && (best === null || left < least)) [best, least] = [i, left];
  });
  return best;
}
/** Something in orbit goes through the plane of the equator twice each time around. Would it meet the rings there? `a` is the length of its orbit's half in km, `e` how long and thin it is, and `w` where it comes closest to the Earth, in radians from the equator. */
export const wouldHit = (kind, { a, e, w }) => [1, -1].some(side => partAt(kind, (a * (1 - e * e)) / (1 + side * e * Math.cos(w)) / EARTH_R));
/** How brightly their light shines on the night side of the Earth, for the picture of it from space: rows from the south pole to the north pole, and in each the hours from one noon to the next. From 0 for next to nothing to 255. */
export const AROUND = { lats: 20, hours: 24 };
export function glowAround(kind, dec) {
  const { lats, hours } = AROUND,
    out = new Uint8Array(lats * hours),
    last = lastLat(kind);
  for (let i = 0; i < lats; i++) {
    const lat = ((i + 0.5) / lats) * 180 - 90;
    if (Math.abs(lat) > last) continue;
    for (let j = 0; j <= hours / 2; j++) {
      const lux = luxAt(kind, lat, sunAt(dec, ((j + 0.5) / hours) * 360 - 180));
      out[i * hours + j] = out[i * hours + ((hours - 1 - j + hours) % hours)] = 255 * clamp(Math.log10(Math.max(lux, 1e-9) / 0.05) / 4.6);
    }
  }
  return out;
}

// --- The page ----------------------------------------------------------------------------------------------------------------------------------
/** Which moment or place, and which film from there. The first one goes without saying: the brightest night of the year, under Saturn's rings. */
export const VIEWS = ['night', 'noon', 'now', 'space'],
  FILMS = ['day', 'year'];
/** "noon", "rock/space", "ice/noon/year", or null for anything else. */
export function readRings(what = '') {
  const parts = what.split('/').filter(Boolean),
    take = list => (list.includes(parts[0]) ? parts.shift() : null),
    kind = take(Object.keys(KINDS)) ?? 'ice',
    view = take(VIEWS) ?? 'night',
    film = take(FILMS);
  return parts.length ? null : { kind, view, film };
}
export const whatOf = ({ kind, view, film }) => [kind, VIEWS.indexOf(view) > 0 && view, film].filter(Boolean).join('/');
/** When it is properly dark in the evening of a day: once the Sun is 14 degrees down, or at midnight where it never gets there. */
function eveningOf({ lat }, { noon, dec }) {
  const cos = (Math.sin(-14 * RAD) - Math.sin(lat * RAD) * Math.sin(dec * RAD)) / (Math.cos(lat * RAD) * Math.cos(dec * RAD));
  return noon + (Math.acos(clamp(cos, -1, 1)) / (2 * Math.PI)) * DAY;
}
/** The moments worth going to: the brightest night and the darkest noon. */
export const momentsOf = ({ place, days, bright, dark, low }) => ({ night: eveningOf(place, days[bright]), noon: days[dark ?? low].noon });

// --- The picture of a year -------------------------------------------------------------------------------------------------------------------
/** The colors of sunlight and of the light of the rings, from the dark up. */
const RAMPS = {
  sun: [[0, 0, 0], [26, 32, 46], [96, 108, 128], [255, 255, 255]],
  rings: [[0, 0, 0], [62, 36, 6], [166, 104, 18], [255, 196, 84]],
};
const onRamp = (ramp, t) => {
  const x = clamp(t) * (ramp.length - 1),
    i = Math.min(Math.floor(x), ramp.length - 2);
  return ramp[i].map((c, k) => lerp(c, ramp[i + 1][k], x - i));
};
/** The color of so much light, in lux, of which the Sun gives `share`. Each ten times more is a step, the way eyes see it. */
export function tintOf(all, share) {
  const steps = Math.log10(Math.max(all, 1e-3)),
    a = onRamp(RAMPS.sun, (steps + 0.4) / 5.2),
    b = onRamp(RAMPS.rings, (steps + 1) / 4);
  return a.map((v, k) => Math.round(lerp(b[k], v, share)));
}
/** Where a moment lies on it: from 0 to 1 across and down, or null. */
export function onYear({ days }, ms) {
  const i = days.findLastIndex(d => ms >= d.from),
    y = i < 0 ? 0 : (ms - days[i].from) / DAY;
  return i < 0 || y >= 1.05 ? null : { x: (i + 0.5) / days.length, y: clamp(y), day: i };
}
const FIVE = 3e5; // minutes, in ms
/** The moment under a point of it, to five minutes. */
export function momentAt({ days }, x, y) {
  const { from } = days[Math.min(days.length - 1, Math.floor(clamp(x) * days.length))];
  return from + Math.round((clamp(y, 0, 0.996) * DAY) / FIVE) * FIVE;
}
