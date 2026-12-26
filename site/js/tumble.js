// How something turns that is not a ball and hangs in empty space: it tumbles. And how the pull of a planet twists it while it passes.
//
// `turn` is a quaternion that leads from its own axes to those of the sky, and `spin` how fast it turns around its own axes, in radians per hour. `heavy` says how
// hard it is to turn around each of them, the last one counted as 1.
import { cross } from './math.js';

const plus = (a, b, k) => a.map((v, i) => v + b[i] * k);
/** One quaternion after the other. */
export const after = (a, b) => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
];
/** The same as three rows, for apply(). */
export const rowsOf = ([w, x, y, z]) => [
  [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
  [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
  [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
];
/** Between two turns that are close to each other. */
export function between(a, b, share) {
  const same = a.reduce((sum, v, i) => sum + v * b[i], 0) < 0 ? -1 : 1,
    q = a.map((v, i) => v + (same * b[i] - v) * share),
    n = Math.hypot(...q);
  return q.map(v => v / n);
}

/** What a pull does to it that comes from `way`, in its own axes: the near end is pulled more than the far one. `much` is three times GM over the distance cubed. */
export const twist = (heavy, way, much) => cross(way, way.map((v, i) => v * heavy[i])).map(v => v * much); // prettier-ignore
/** So many hours later. `pull(turn, hours)` gives the twist at a moment, in its own axes. Without one, it goes on by itself. */
export function later(heavy, [turn, spin], hours, pull = null, at = 0) {
  const faster = (q, w, t) => {
      const [a, b, c] = heavy,
        m = pull ? pull(q, t) : [0, 0, 0];
      return [(m[0] - (c - b) * w[1] * w[2]) / a, (m[1] - (a - c) * w[2] * w[0]) / b, (m[2] - (b - a) * w[0] * w[1]) / c];
    },
    onward = (q, w) => after(q, [0, ...w]).map(v => v / 2),
    half = hours / 2,
    a1 = faster(turn, spin, at),
    b1 = onward(turn, spin),
    a2 = faster(plus(turn, b1, half), plus(spin, a1, half), at + half),
    b2 = onward(plus(turn, b1, half), plus(spin, a1, half)),
    a3 = faster(plus(turn, b2, half), plus(spin, a2, half), at + half),
    b3 = onward(plus(turn, b2, half), plus(spin, a2, half)),
    a4 = faster(plus(turn, b3, hours), plus(spin, a3, hours), at + hours),
    b4 = onward(plus(turn, b3, hours), plus(spin, a3, hours)),
    sum = (v, i, a, b, c, d) => v + (hours / 6) * (a[i] + 2 * b[i] + 2 * c[i] + d[i]),
    q = turn.map((v, i) => sum(v, i, b1, b2, b3, b4)),
    n = Math.hypot(...q);
  return [q.map(v => v / n), spin.map((v, i) => sum(v, i, a1, a2, a3, a4))];
}
