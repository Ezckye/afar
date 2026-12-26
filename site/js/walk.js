// How to follow something on which forces act: one step after the other, each as long as it can be. And where the Moon and the Sun are meanwhile, and how they pull. Lengths are in km, speeds in km a
// second, and times in seconds after some moment. Places are counted from the middle of the Earth, along the axes of the sky.
import { EARTH_F, EARTH_R, bodyTurn, compass, earth, ground, moon } from './astro.js';
import { apply, clamp, cross, len, mul, sub } from './math.js';

/** How hard they pull: the constant of gravity times what they weigh. */
export const PULL = 398600.4418,
  PULL_MOON = 4902.8,
  PULL_SUN = 1.32712440018e11;
/** How fast the Earth turns, in radians a second. */
export const SPIN = 7.2921159e-5;

// --- Where the Moon and the Sun are -------------------------------------------------------------------------------------------------------------
/** The way of something that moves smoothly, from where it is every so many ms. Only the places that somebody asks for are worked out. */
function guide(where, every) {
  const known = new Map(),
    at = n => {
      let p = known.get(n);
      if (!p) {
        if (known.size > 3000) known.clear();
        known.set(n, (p = where(n * every)));
      }
      return p;
    },
    slope = (n, i) => (at(n - 2)[i] - 8 * at(n - 1)[i] + 8 * at(n + 1)[i] - at(n + 2)[i]) / 12;
  let last = NaN,
    c = null;
  return (ms, out) => {
    const n = Math.floor(ms / every),
      x = ms / every - n;
    if (n !== last) {
      c = [0, 1, 2].map(i => {
        const [p, q, a, b] = [at(n)[i], at(n + 1)[i], slope(n, i), slope(n + 1, i)];
        return [p, a, 3 * (q - p) - 2 * a - b, 2 * (p - q) + a + b];
      });
      last = n;
    }
    for (let i = 0; i < 3; i++) out[i] = c[i][0] + x * (c[i][1] + x * (c[i][2] + x * c[i][3]));
    return out;
  };
}
/** From the middle of the Earth to the middle of the Moon, and to that of the Sun. */
export const toMoon = guide(ms => sub(moon(ms), earth(ms)), 3 * 36e5),
  toSun = guide(ms => mul(earth(ms), -1), 12 * 36e5);
export const moonAt = ms => toMoon(ms, [0, 0, 0]);
export const speedOfMoon = ms => mul(sub(moonAt(ms + 3e4), moonAt(ms - 3e4)), 1 / 60),
  speedOfEarth = ms => mul(sub(toSun(ms - 3e5, [0, 0, 0]), toSun(ms + 3e5, [0, 0, 0])), 1 / 600);

/** How the Moon and the Sun pull on something near the Earth, on top of whatever is in `out` already. The Earth falls toward them, too, and only the difference counts. */
export function tides(ms, withMoon = true) {
  const m = [0, 0, 0],
    s = [0, 0, 0];
  return (t, [x, y, z], out) => {
    const at = ms + t * 1000;
    toSun(at, s);
    if (withMoon) toMoon(at, m);
    for (let i = withMoon ? 0 : 1; i < 2; i++) {
      const [b, much] = i ? [s, PULL_SUN] : [m, PULL_MOON],
        [dx, dy, dz] = [b[0] - x, b[1] - y, b[2] - z],
        near = much / (dx * dx + dy * dy + dz * dz) ** 1.5,
        far = much / (b[0] * b[0] + b[1] * b[1] + b[2] * b[2]) ** 1.5;
      out[3] += dx * near - b[0] * far;
      out[4] += dy * near - b[1] * far;
      out[5] += dz * near - b[2] * far;
    }
  };
}

// --- One step after the other -------------------------------------------------------------------------------------------------------------------
/** The steps of Dormand and Prince: where to look on the way, how much each of these counts, and how much the result can be off. */
const WHEN = [1 / 5, 3 / 10, 4 / 5, 8 / 9, 1, 1],
  WAYS = [
    [1 / 5],
    [3 / 40, 9 / 40],
    [44 / 45, -56 / 15, 32 / 9],
    [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729],
    [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656],
    [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84],
  ],
  OFF = [71 / 57600, 0, -71 / 16695, 71 / 1920, -17253 / 339200, 22 / 525, -1 / 40];
/** Goes on from one moment to the next, in steps that are as long as they can be. Each gives { t, p, v }. */
export function* walk(rule, from, exact = 1e-9) {
  const slopes = Array.from({ length: 7 }, () => new Float64Array(6)),
    y = Float64Array.of(...from.p, ...from.v),
    next = new Float64Array(6);
  let { t } = from,
    h = clamp(len(from.v) * 12, 0.5, 12);
  rule(t, y, slopes[0]);
  for (;;) {
    for (let i = 0; i < 6; i++) {
      for (let n = 0; n < 6; n++) {
        let sum = 0;
        for (let k = 0; k <= i; k++) sum += WAYS[i][k] * slopes[k][n];
        next[n] = y[n] + h * sum;
      }
      rule(t + WHEN[i] * h, next, slopes[i + 1]);
    }
    const off = [0, 1, 2, 3, 4, 5].map(n => h * OFF.reduce((sum, w, k) => sum + w * slopes[k][n], 0)),
      r = Math.hypot(next[0], next[1], next[2]),
      bad = Math.max(Math.hypot(off[0], off[1], off[2]) / (exact * r), Math.hypot(off[3], off[4], off[5]) / (exact * Math.sqrt((2 * PULL) / r)));
    if (bad <= 1) {
      t += h;
      y.set(next);
      slopes[0].set(slopes[6]);
      yield { t, p: [y[0], y[1], y[2]], v: [y[3], y[4], y[5]] };
    }
    h *= clamp(0.9 * bad ** -0.2, 0.2, 5);
  }
}
/** Between two steps: where it was `x` of the way in time from one to the other, and how fast. */
export function between(a, b, x) {
  const h = b.t - a.t,
    [x2, x3] = [x * x, x * x * x],
    [i, j, k, l] = [2 * x3 - 3 * x2 + 1, (x3 - 2 * x2 + x) * h, 3 * x2 - 2 * x3, (x3 - x2) * h],
    [m, n, o] = [(6 * (x2 - x)) / h, 3 * x2 - 4 * x + 1, 3 * x2 - 2 * x];
  return {
    t: a.t + x * h,
    p: [0, 1, 2].map(c => i * a.p[c] + j * a.v[c] + k * b.p[c] + l * b.v[c]),
    v: [0, 1, 2].map(c => m * (a.p[c] - b.p[c]) + n * a.v[c] + o * b.v[c]),
  };
}
/** The moment between two steps from which on something is true. */
export function since(a, b, test) {
  let [from, to] = [0, 1];
  for (let i = 0; i < 44; i++) {
    const x = (from + to) / 2;
    if (test(between(a, b, x))) to = x;
    else from = x;
  }
  return between(a, b, to);
}
/** Where it is at some moment, and how fast: { t, p, v }, from all of the `steps`. */
export function stepAt({ steps }, t) {
  let [low, high] = [0, steps.length - 1];
  if (t <= 0) return steps[0];
  if (t >= steps[high].t) return steps[high];
  while (high - low > 1) {
    const i = (low + high) >> 1;
    if (steps[i].t > t) high = i;
    else low = i;
  }
  return between(steps[low], steps[high], (t - steps[low].t) / (steps[high].t - steps[low].t));
}

// --- On the ground ------------------------------------------------------------------------------------------------------------------------------
/** How far it is from the middle of the Earth to the ground, for somebody `high` toward the pole: the sine of the latitude. */
export const groundAt = high => 1 / Math.sqrt((1 - high * high) / EARTH_R ** 2 + (high / (EARTH_R * (1 - EARTH_F))) ** 2);
/** East, north and up at a place at some moment, along the axes of the sky, where that is, `high` km above the ground, and how it rides along as the Earth turns. */
export function standAt(place, ms, high = 0) {
  const turn = bodyTurn('earth', ms),
    { east, north, up } = compass(place.lat, place.lon),
    p = apply(turn, ground(place.lat, place.lon, high)),
    pole = [turn[0][2], turn[1][2], turn[2][2]];
  return { turn, pole, p, east: apply(turn, east), north: apply(turn, north), up: apply(turn, up), rides: mul(cross(pole, p), SPIN) };
}
