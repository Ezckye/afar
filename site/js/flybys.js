// Asteroids on their way past the Earth. A path is a few points, with how fast it moves at each of them, close together where the Earth
// bends it. The tool that makes the file reads this too.
import { EARTH_R, MOON_R, earth, earthTurn, ground, offset } from './astro.js';
import { DEG, RAD, angle, apply, dot, len, mul, sub, transpose } from './math.js';

/** How far away the Moon is, on average, in km. */
export const LUNAR = 384400;
/** Each point of a path is seven numbers: seconds from the pass, the place in km from the middle of the Earth, and its speed in meters a second. */
export const EACH = 7;

/** The first and the last moment of a path. */
export const spanOf = ({ at, path }) => [at + path[0] * 1000, at + path[path.length - EACH] * 1000];

/** Where the moment `t`, in seconds from the pass, falls among the points: the number of the one before it. */
function before(path, t) {
  let a = 0,
    b = path.length / EACH - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (path[m * EACH] <= t) a = m;
    else b = m;
  }
  return a;
}
/** Where it is at a moment, in km from the middle of the Earth along J2000 axes. Null before the path begins and after it ends. */
export function placeAt({ at, path }, ms) {
  const t = (ms - at) / 1000;
  if (!(t >= path[0] && t <= path[path.length - EACH])) return null;
  // The one smooth curve between two points that has the right place and the right speed at both.
  const p = before(path, t) * EACH,
    q = p + EACH,
    h = path[q] - path[p],
    u = (t - path[p]) / h,
    [a, c] = [(1 + 2 * u) * (1 - u) ** 2, u * u * (3 - 2 * u)],
    [b, d] = [(u * (1 - u) ** 2 * h) / 1000, (u * u * (u - 1) * h) / 1000];
  return [1, 2, 3].map(i => path[p + i] * a + path[p + i + 3] * b + path[q + i] * c + path[q + i + 3] * d);
}
/** How fast it moves past the Earth, in km a second. */
export function speedAt(pass, ms) {
  const [from, to] = spanOf(pass),
    [a, b] = [Math.max(from, ms - 500), Math.min(to, ms + 500)];
  return b > a ? (len(sub(placeAt(pass, b), placeAt(pass, a))) / (b - a)) * 1000 : 0;
}

/** Moments along a path that show its shape: close together near the Earth, where it bends. `most` is about how many there are. */
export function beads(pass, most = 120) {
  const [from, to] = spanOf(pass);
  if (pass.near) {
    // It came close more than once. The points of its path lie closer together there, so go by those.
    const { at, path } = pass,
      times = Array.from({ length: path.length / EACH }, (_, i) => at + path[i * EACH] * 1000),
      parts = Math.max(1, Math.round(most / times.length));
    return [...times.slice(1).flatMap((t, i) => Array.from({ length: parts }, (_, j) => times[i] + ((t - times[i]) * j) / parts)), to];
  }
  const beat = Math.max(20, (pass.km / pass.v) * 1000), // how long it stays about as close as it gets
    [a, b] = [Math.asinh((from - pass.at) / beat), Math.asinh((to - pass.at) / beat)];
  return Array.from({ length: most }, (_, i) => Math.min(to, Math.max(from, pass.at + beat * Math.sinh(a + ((b - a) * i) / (most - 1)))));
}

/** When it is closest to something, and how close, in km between the two middles. `where` gives the place of the thing, seen from the Earth. */
export function closest(pass, where = () => [0, 0, 0]) {
  const far = ms => len(sub(placeAt(pass, ms), where(ms))),
    times = beads(pass, 300);
  let best = 0;
  times.forEach((t, i) => far(t) < far(times[best]) && (best = i));
  let [a, b] = [times[Math.max(0, best - 1)], times[Math.min(times.length - 1, best + 1)]];
  while (b - a > 200) {
    const [c, d] = [a + (b - a) / 3, b - (b - a) / 3];
    if (far(c) < far(d)) b = d;
    else a = c;
  }
  const at = (a + b) / 2;
  return { at, km: far(at) };
}
/** The same for the Moon. */
export const closestToMoon = pass => closest(pass, ms => offset('moon', ms));

/** How far from the Sun it stood in our sky while it came, four days before the pass, in degrees. Less than 90 is the daytime sky. */
export function cameFrom(pass) {
  const ms = Math.max(spanOf(pass)[0], pass.at - 4 * 864e5);
  return angle(placeAt(pass, ms), mul(earth(ms), -1)) * DEG;
}

/** The place on the ground right below a point, and how high the point is above it: { lat, lon, up }, in degrees and km. */
export function below(p, ms) {
  const [x, y, z] = apply(transpose(earthTurn(ms)), p),
    lon = Math.atan2(y, x) * DEG;
  let lat = Math.atan2(z, Math.hypot(x, y)) * DEG;
  // The Earth is a little flat, so straight up is not quite straight away from its middle.
  for (let i = 0; i < 4; i++) {
    const g = ground(lat, lon),
      off = sub([x, y, z], g),
      north = [-Math.sin(lat * RAD) * Math.cos(lon * RAD), -Math.sin(lat * RAD) * Math.sin(lon * RAD), Math.cos(lat * RAD)];
    lat += (dot(off, north) / len([x, y, z])) * DEG;
  }
  const g = ground(lat, lon);
  return { lat, lon, up: len(sub([x, y, z], g)) * Math.sign(len([x, y, z]) - len(g)) };
}

/** Where satellites hang still over the ground, such as those for TV: this far from the middle of the Earth. */
export const STILL = 42164;
export { EARTH_R, MOON_R };
