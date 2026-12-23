// The plates of the Earth's crust: which one a place rides on, and what each does to its neighbors. The data comes from tools/make-plates.py.
import { compass } from './astro.js';
import { add, angle, clamp, cross, dot, len, mul, unit } from './math.js';

/** What two plates do where they meet. */
export const APART = 0,
  PAST = 1,
  TOGETHER = 2;
const R = 6371;

/** `edges` are the runs to draw: { left, right, kind, pace, points }, with `points` as directions from the middle of the Earth. */
export function makePlates({ plates, edges: packed }) {
  const byCode = new Map(Object.entries(plates).map(([code, [name, area]]) => [code, { code, name, area, key: keyOf(name) }]));
  const edges = packed.map(([left, right, kind, pace, at]) => ({
    left,
    right,
    kind,
    pace,
    points: Array.from({ length: at.length / 2 }, (_, i) => compass(at[i * 2 + 1] / 100, at[i * 2] / 100).up),
  }));
  const parts = edges.flatMap(({ left, right, points }) =>
    points.slice(1).map((b, i) => {
      const a = points[i],
        n = cross(a, b);
      return { left, right, a, b, n: unit(n), long: len(n) };
    }),
  );

  /** The plate under a place: the one on our side of the edge that is closest. */
  function under({ lat, lon }) {
    const { up } = compass(lat, lon);
    let least = Infinity,
      best = null,
      square = 0;
    for (const p of parts) {
      const high = dot(up, p.n),
        flat = cross(p.n, up),
        between = dot(flat, p.a) <= 0 && dot(flat, p.b) >= 0, // is our spot right beside this piece?
        off = between ? Math.abs(Math.asin(clamp(high, -1, 1))) : Math.acos(clamp(Math.max(dot(up, p.a), dot(up, p.b)), -1, 1));
      // At a corner two pieces are equally close. The one we face more squarely tells which side we are on.
      if (off < least - 1e-7 || (off < least + 1e-7 && Math.abs(high) > square)) [least, best, square] = [Math.min(off, least), high > 0 ? p.left : p.right, Math.abs(high)];
    }
    return best;
  }

  /** What a plate does to each of its neighbors, the ones it moves fastest against first: { other, kind, pace, long }. `pace` is in mm a year. */
  function neighbors(code) {
    const all = new Map();
    for (const e of edges) {
      if (e.left !== code && e.right !== code) continue;
      const other = e.left === code ? e.right : e.left,
        n = all.get(other) ?? { other, kinds: [0, 0, 0], long: 0, went: 0 },
        long = e.points.slice(1).reduce((sum, p, i) => sum + Math.acos(clamp(dot(p, e.points[i]), -1, 1)) * R, 0);
      n.kinds[e.kind] += long;
      n.long += long;
      n.went += long * e.pace;
      all.set(other, n);
    }
    return [...all.values()]
      .map(({ other, kinds, long, went }) => ({ other, kind: kinds.indexOf(Math.max(...kinds)), pace: went / long, long }))
      .sort((a, b) => b.pace - a.pace);
  }
  /** The middle of its edges, and how far it is from there to the farthest of them, in radians. Good enough to look at a small one. */
  function frame(code) {
    const mine = parts.filter(p => p.left === code || p.right === code),
      middle = unit(mine.reduce((sum, { a, b, long }) => add(sum, mul(add(a, b), long)), [0, 0, 0]));
    return { middle, reach: Math.max(...mine.map(({ a }) => angle(a, middle))) };
  }
  return { byCode, edges, under, neighbors, frame, find: key => [...byCode.values()].find(p => p.key === key) ?? null };
}
/** For addresses: "Juan de Fuca" becomes juan-de-fuca. */
const keyOf = name =>
  name
    .toLowerCase()
    .replace(/[^a-z ]/g, '')
    .replace(/ /g, '-');
