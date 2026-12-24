// Comets: the list of all of them, where they are, on paths of any shape, how bright they should be, and where sunlight blows their dust.
import { AU, DAY, ECLIPTIC_UP, earth, lookFrom } from './astro.js';
import { sunHeight } from './place.js';
import { RAD, add, clamp, cross, dot, len, mul, smooth, sub } from './math.js';

/** The pull of the Sun, in cubic km per second squared. */
export const PULL = 1.32712440041279e11;
const ROOT = Math.sqrt(PULL),
  /** Two sides of the plane of the Earth's path: toward the point where the Sun stands in March, and a quarter of a turn on. */
  X = [1, 0, 0],
  Y = cross(ECLIPTIC_UP, X);

/** What bends a path away from a straight line, for any shape: 1/2 and 1/6 where z is 0, and less or more the longer it goes around. */
function bend(z) {
  if (z > 1e-2) {
    const s = Math.sqrt(z);
    return [(1 - Math.cos(s)) / z, (s - Math.sin(s)) / (z * s)];
  }
  if (z < -1e-2) {
    const s = Math.sqrt(-z);
    return [(1 - Math.cosh(s)) / z, (Math.sinh(s) - s) / (-z * s)];
  }
  return [1 / 2 - (z / 24) * (1 - (z / 30) * (1 - z / 56)), 1 / 6 - (z / 120) * (1 - (z / 42) * (1 - z / 72))];
}

// --- Where it is -------------------------------------------------------------------------------------------------------------------

/**
 * A path around the Sun. `q` is how close it comes, in au, `e` its shape: a closed loop below 1, open at 1 and above. `i`, `w` and `node` are
 * the angles that say how it lies, in degrees, from the plane of the Earth's path. `tp` is when it is closest to the Sun, in ms.
 */
export function pathOf({ q, e, i, w, node, tp }) {
  const [ci, si, cw, sw, cn, sn] = [Math.cos(i * RAD), Math.sin(i * RAD), Math.cos(w * RAD), Math.sin(w * RAD), Math.cos(node * RAD), Math.sin(node * RAD)],
    lay = (x, y, z) => add(add(mul(X, x), mul(Y, y)), mul(ECLIPTIC_UP, z)),
    km = q * AU,
    a = e < 1 ? km / (1 - e) : Infinity;
  return {
    q: km,
    e,
    tp,
    /** Toward where it is closest to the Sun, and the way that it moves there. */
    near: lay(cn * cw - sn * sw * ci, sn * cw + cn * sw * ci, sw * si),
    on: lay(-cn * sw - sn * cw * ci, -sn * sw + cn * cw * ci, cw * si),
    /** How long one round takes, in ms. */
    round: e < 1 ? ((2 * Math.PI * Math.sqrt(a ** 3)) / ROOT) * 1000 : Infinity,
  };
}
/** Where it is and how it moves at a moment: x, y, z from the Sun in km, and km a second. */
export function along({ q, e, tp, near, on, round }, ms) {
  let t = ms - tp;
  if (round < Infinity) t -= Math.round(t / round) * round;
  const want = (ROOT * Math.abs(t)) / 1000,
    curl = (1 - e) / q,
    // Start from the answer for a path that is just open. The real one is farther along on a loop, and less far on a path that opens wide.
    p = (2 * q) / e || 1,
    most = curl > 0 ? Math.PI / Math.sqrt(curl) : Infinity,
    k = Math.sqrt(-curl);
  let far = Math.min(most, e > 1e-3 ? 2 * Math.sqrt(p) * Math.sinh(Math.asinh((1.5 * want) / (q * Math.sqrt(p))) / 3) : want / q),
    r = q,
    b = [0.5, 1 / 6];
  if (k * far > 3) far = Math.asinh((want * k ** 3 + Math.asinh((want * k ** 3) / e)) / e) / k; // long after, such a path is nearly straight
  for (let n = 0; n < 30; n++) {
    b = bend(curl * far * far);
    r = q + e * far * far * b[0];
    const step = (q * far + e * far ** 3 * b[1] - want) / r;
    far = Math.min(most, far - step);
    if (Math.abs(step) <= 1e-12 * far) break;
  }
  b = bend(curl * far * far);
  r = q + e * far * far * b[0];
  if (t < 0) far = -far;
  const wide = Math.sqrt(q * (1 + e)),
    s = far * (1 - curl * far * far * b[1]),
    [x, y] = [q - far * far * b[0], wide * s],
    [u, v] = [(-ROOT * s) / r, (ROOT * wide * (1 - curl * far * far * b[0])) / r];
  return [
    near[0] * x + on[0] * y,
    near[1] * x + on[1] * y,
    near[2] * x + on[2] * y,
    near[0] * u + on[0] * v,
    near[1] * u + on[1] * v,
    near[2] * u + on[2] * v,
  ];
}

/** Where something gets to that sets out from [x, y, z, u, v, w] and has `t` seconds, with the Sun pulling with `pull`. */
export function coast([x, y, z, u, v, w], t, pull = PULL) {
  const root = Math.sqrt(pull),
    r0 = Math.hypot(x, y, z),
    out = (x * u + y * v + z * w) / root,
    curl = 2 / r0 - (u * u + v * v + w * w) / pull,
    rest = 1 - curl * r0,
    want = root * t,
    k = Math.sqrt(-curl);
  let far = want / r0,
    b;
  if (k * far > 2) far = Math.min(far, Math.log((2 * k * k * want) / (out + rest / k)) / k);
  else if (curl > 0) far = Math.min(far, 3 / Math.sqrt(curl)); // no more than about half a round
  for (let n = 0; n < 40; n++) {
    const f2 = far * far;
    b = bend(curl * f2);
    const off = out * f2 * b[0] + rest * f2 * far * b[1] + r0 * far - want,
      r = out * far * (1 - curl * f2 * b[1]) + rest * f2 * b[0] + r0,
      turn = out * (1 - curl * f2 * b[0]) + rest * far * (1 - curl * f2 * b[1]),
      step = (5 * off) / (r + Math.sqrt(Math.abs(16 * r * r - 20 * off * turn)));
    far -= step;
    if (Math.abs(step) <= 1e-10 * Math.abs(far)) break;
  }
  b = bend(curl * far * far);
  const f = 1 - (far * far * b[0]) / r0,
    g = t - (far ** 3 * b[1]) / root;
  return [f * x + g * u, f * y + g * v, f * z + g * w];
}

// --- How bright --------------------------------------------------------------------------------------------------------------------

/**
 * How much more light dust sends on straight ahead, away from the Sun, than to the side: 1 at a right angle. `turn` is by how much the light
 * is turned on its way to us, in radians, so 0 is when the comet stands right in front of the Sun. After Marcus (2007).
 */
export function throughDust(turn) {
  const lobe = g => ((1 + g * g) / (1 + g * g - 2 * g * Math.cos(turn))) ** 1.5;
  return 0.5 * (0.95 * lobe(0.9) + 0.05 * lobe(-0.6) + 1);
}
/**
 * How bright a comet should be: `m` is how bright it would be one au from the Sun and from us, and `n` how fast it wakes up on its way in. Every
 * comet does as it likes, so this is only what one would expect. `sun` and `far` are how far it is from the Sun and from us, in au.
 */
export const brightness = ({ m, n }, sun, far, turn = Math.PI / 2) => m + 5 * Math.log10(far) + 2.5 * n * Math.log10(sun) - 2.5 * Math.log10(throughDust(turn));
/** The angle for that, from where the comet is and where we are, both from the Sun. */
export function turnOf(comet, home) {
  const way = [home[0] - comet[0], home[1] - comet[1], home[2] - comet[2]];
  return Math.acos(clamp(dot(comet, way) / (len(comet) * len(way)), -1, 1));
}

/** How much air its light comes through at a height above the horizon, in degrees: 1 straight up, and nearly 40 at the horizon. After Kasten and Young. */
export const airAt = el => 1 / (Math.sin(Math.max(0, el) * RAD) + 0.50572 * (Math.max(0, el) + 6.07995) ** -1.6364);
/**
 * The best moment to see one from a place, in the night that begins at a noon: { ms, az, el, mag, worth }. It has to be dark, and the comet up.
 * `worth` is how bright it is, less what the air takes and what is lost in the last light of dusk. Null if there is no such moment.
 */
export function bestInNight(place, comet, noon, step = 20 * 6e4) {
  let best = null;
  for (let ms = noon; ms < noon + DAY; ms += step) {
    const sun = sunHeight(place, ms);
    if (sun > -8) continue;
    const at = stateOf(comet, ms),
      look = lookFrom(place, at, ms);
    if (look.el < 1) continue;
    const mag = brightness(comet, len(at) / AU, look.km / AU, turnOf(at, earth(ms))),
      worth = mag + 0.28 * (airAt(look.el) - 1) + 0.3 * Math.max(0, sun + 14);
    if (!best || worth < best.worth) best = { ms, az: look.az, el: look.el, mag, worth };
  }
  return best;
}

// --- Its tails ------------------------------------------------------------------------------------------------------------------------

/** Into how many days we part the dust of a tail, by when it came off, and into how many sizes of grain. */
export const BANDS = 96,
  GRAINS = 16;
/** How hard sunlight pushes on each size, as a share of the Sun's pull: from pebbles to smoke. The finer ones shine more, all together. */
const PUSHES = Array.from({ length: GRAINS }, (_, i) => 0.004 * (0.94 / 0.004) ** (i / (GRAINS - 1))),
  SHARES = PUSHES.map(push => Math.sqrt(push) * (1 - smooth(0.05, 0.94, push)) ** 2);
/** A number from 0 to 1 that is always the same for the same n. */
const chance = n => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** How much dust comes off at a distance from the Sun, in au. Close in, twice as near gives four times as much, and farther out even more. */
const output = sun => 1 / (Math.max(0.03, sun) ** 2 * Math.max(1, sun) ** 2);

/**
 * Where the dust is that came off a comet in the last `span` days. Sunlight pushes on it, the more the finer it is: a grain feels only a part of
 * the Sun's pull, so it falls behind on a wider path of its own. `whereAt(ms)` gives the comet's place and speed. For each day, or part of
 * one, and each size of grain, `out` gets four numbers: how far that dust has got from the comet, in millions of km, and its part of all the
 * light that the tail sends out. The days are fixed, so that what came off on one of them can be followed as the clock runs. `rays` is by how
 * much one day differs from the next. If the comet fell apart, no dust comes off after `until`.
 */
export function dustOf(whereAt, ms, { span = 100, rays = 0.3, until = Infinity } = {}, out = new Float32Array(BANDS * GRAINS * 4)) {
  const here = whereAt(ms),
    step = (span * DAY) / BANDS,
    first = Math.floor(ms / step);
  let i = 0,
    all = 0;
  for (let n = 0; n < BANDS; n++) {
    const day = first - n,
      age = ms - day * step,
      then = whereAt(day * step),
      came = day * step > until ? 0 : output(len(then) / AU) * Math.min(1, age / step) * (1 - smooth(0.55, 1, age / (span * DAY))) * (1 + rays * (2 * chance(day) - 1));
    for (let g = 0; g < GRAINS; g++) {
      const there = coast(then, age / 1000, PULL * (1 - PUSHES[g])),
        light = (came * SHARES[g]) / Math.max(4e11, there[0] ** 2 + there[1] ** 2 + there[2] ** 2);
      out[i++] = (there[0] - here[0]) / 1e6;
      out[i++] = (there[1] - here[1]) / 1e6;
      out[i++] = (there[2] - here[2]) / 1e6;
      out[i++] = light;
      all += light;
    }
  }
  if (all) for (i = 3; i < out.length; i += 4) out[i] /= all;
  return out;
}
/** Which way its tail of gas points: with the wind from the Sun, which takes a while to pass, so the tail leans back a little. Not a unit vector. */
export const windAt = ([x, y, z, u, v, w], speed = 420) => {
  const r = Math.hypot(x, y, z);
  return [(x / r) * speed - u, (y / r) * speed - v, (z / r) * speed - w];
};

// --- The list ----------------------------------------------------------------------------------------------------------------------

/** The visitors from other stars had an ordinary name at first, and some lists still use it. */
const ALSO = { '2017 U1': '1I', '2019 Q4': '2I', '2025 N1': '3I' };
/**
 * A name without what the comet is called: 1P for 1P/Halley, 1995 O1 for C/1995 O1 (Hale-Bopp). One that broke has many, such as
 * 73P/Schwassmann-Wachmann 3-B or C/1965 S1-A (Ikeya-Seki), and then `piece` is the letter.
 */
export function codeOf(name) {
  const [, number, kind, early, late] = name.trim().match(/^(\d+)([PDI])(?:-([A-Z]{1,2}\d*))?(?:$|\/.*?(?:-([A-Z]{1,2}\d*))?$)/) ?? [];
  if (number) return { code: number + (kind === 'I' ? 'I' : 'P'), piece: early ?? late ?? '' };
  const [, code, piece] = name.trim().match(/^[PCDXA]\/(-?\d+ [A-Z]{1,2}\d*)(?:-([A-Z]{1,2}\d*))?(?:$| \()/) ?? [];
  return { code: ALSO[code] ?? code, piece: piece ?? '' };
}
/**
 * How bright one might be, at one au from the Sun and from us, if the lists don't say: the small ones that only satellites ever saw, next to the
 * Sun, and those from times when people had to find them with their eyes. Only good enough for the size of a dot.
 */
const guess = (year, q) => (year > 1978 && q < 0.1 ? 18 : year < 1700 ? 4 : year < 1880 ? 6 : year < 1950 ? 8 : year < 1995 ? 10 : 12);

/**
 * All that the file has, as things to work with. `key` is for addresses. `visits` are the exact paths of the great ones, each good for the years
 * around it, and `path` is for all other times. `mean` are the brightness and how fast it wakes up, and `known` is whether that is more than a guess.
 */
export function readComets({ comets, great }) {
  const special = new Map(Object.entries(great).map(([key, g]) => [g.code, { key, ...g }])),
    lay = ([q, e, i, w, node, day]) => pathOf({ q, e, i, w, node, tp: day * DAY });
  return comets.map(([name, q, e, i, w, node, day, m = null, n = null, since = null, gone = null], at) => {
    const { code } = codeOf(name),
      g = special.get(code),
      year = +(code.match(/^-?\d+(?= )/)?.[0] ?? since ?? 1900),
      path = lay([q, e, i, w, node, day]);
    return {
      at,
      name,
      code,
      key: g?.key ?? code.toLowerCase().replace(' ', '-'),
      great: !!g,
      path,
      visits: g?.paths.map(lay) ?? [],
      tilt: i,
      m: g?.m ?? m ?? guess(year, q),
      n: g?.n ?? n ?? 4,
      known: !!g || m !== null,
      year,
      since,
      gone: (g?.gone ?? gone ?? Infinity) * DAY,
      look: g?.look ?? null,
    };
  });
}
/** The path that fits best at a moment: the visit that is nearest in time, if there is one within half a round. */
export function pathFor({ visits, path }, ms) {
  let best = path,
    least = Infinity;
  for (const v of visits) {
    const off = Math.abs(ms - v.tp);
    if (off < least && off < v.round / 2) [best, least] = [v, off];
  }
  return best;
}
/**
 * Where one is and how it moves at a moment. The planets change its path a little from one visit to the next, so halfway between two that we
 * know, it goes over from the one path to the other.
 */
export function stateOf(comet, ms) {
  const path = pathFor(comet, ms),
    next = comet.visits.find(v => v !== path && (v.tp > path.tp) === (ms > path.tp) && Math.abs(v.tp - path.tp) < 1.5 * path.round),
    s = along(path, ms);
  if (!next) return s;
  const part = 0.5 * smooth(0.3, 0.5, (ms - path.tp) / (next.tp - path.tp));
  if (!part) return s;
  const other = along(next, ms);
  return s.map((x, i) => x + (other[i] - x) * part);
}
/** When it is closest to the Sun, on the round that it is on at a moment. */
export function closestDay(comet, ms) {
  const { tp, round } = pathFor(comet, ms);
  return round < Infinity ? tp + Math.round((ms - tp) / round) * round : tp;
}
/** When one is closest to the Earth, in the year before or after one of its visits, and how far that is: { ms, km }. */
export function nearestToUs(comet, visit) {
  const away = ms => len(sub(stateOf(comet, ms).slice(0, 3), earth(ms))),
    until = Math.min(comet.gone, visit + 380 * DAY);
  let ms = visit - 380 * DAY,
    km = away(ms);
  const look = at => {
    const far = at < until ? away(at) : Infinity;
    if (far < km) [ms, km] = [at, far];
  };
  for (let at = ms; at < until; at += 2 * DAY) look(at);
  for (let step = DAY; step > 6e4; step /= 2) for (const at of [ms - step, ms + step]) look(at);
  return { ms, km };
}
/** How bright it would look from one au away, at so many km from the Sun. */
export const awake = ({ m, n }, km) => m + 2.5 * n * Math.log10(km / AU);
/** How long before and after its closest day it is within so many km of the Sun, in ms. Zero if it never is. */
export function daysWithin({ q, e, round }, km) {
  if (km <= q) return 0;
  // Half a round at most. For a path that is open, anything that is long enough.
  let [a, b] = [0, Math.min(round / 2, 4e4 * DAY)];
  const path = { q, e, tp: 0, near: [1, 0, 0], on: [0, 1, 0], round };
  if (len(along(path, b).slice(0, 3)) <= km) return b;
  while (b - a > 6e4) {
    const m = (a + b) / 2;
    if (len(along(path, m).slice(0, 3)) > km) b = m;
    else a = m;
  }
  return b;
}
