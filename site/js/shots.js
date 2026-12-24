// The film of a rocket on its way up: how fast time goes at each moment, so that nine minutes fit into one and a half, and where the camera is.
// Angles are counted as in scene/ascent.js: from the way it flies, to the left, and up.
import { DEG, RAD, clamp, cross, dot, lerp, mul, smooth, unit } from './math.js';

/** In seconds of the film: how long it takes to come down to the pad, and how long to look at it before the engines light. */
const DIVE = 6,
  LOOK = 4.5,
  /** And how long the camera has to get from one thing that happens to the next. */
  WAY = 3.2,
  /** How long it goes on after the engines have stopped, in seconds of the flight. */
  AFTER = 16,
  STEP = 0.25,
  /** Half of the height of the picture, as seen from 1 away, and how much of the picture a rocket fills when it just fits. */
  HALF = Math.tan(21 * RAD),
  FULL = 0.8;

/** A smooth curve through points that never goes beyond them: [x, y], sorted by x. */
export function curve(points) {
  const n = points.length,
    steep = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0])),
    at = points.map((_, i) => {
      if (!i || i === n - 1) return 0; // it starts and ends at rest
      const [a, b] = [steep[i - 1], steep[i]];
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    });
  return x => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (x > points[i + 1][0]) i++;
    const [[x0, y0], [x1, y1]] = [points[i], points[i + 1]],
      wide = x1 - x0,
      t = (x - x0) / wide,
      s = 1 - t;
    return y0 * (1 + 2 * t) * s * s + at[i] * wide * t * s * s + y1 * t * t * (3 - 2 * t) - at[i + 1] * wide * t * t * s;
  };
}

/** When it is time to look at a stage that has done its work and lets go. */
export const parting = ({ cut, off }) => Math.max(cut, off - 4) - 2;
/** The moments that are worth a closer look: from when to when, and how many seconds may pass there in each second of the film. */
function slowly({ times: T, end }, light) {
  const list = [
    [light - LOOK - DIVE, 12, 1],
    [T.press - 2, T.press + 2, 3.4],
    [end - 4, end + AFTER, 1.6],
  ];
  if (T.sides) list.push([T.sides.off - 2.5, T.sides.off + 7, 1.5]);
  T.stages.forEach((s, i) => {
    if (s.off < end) list.push([parting(s), Math.max(s.off, T.stages[i + 1].light) + 6, 1.6]);
  });
  if (T.nose < end) list.push([T.nose - 2, T.nose + 6, 1.8]);
  if (T.tower) list.push([T.tower - 1, T.tower + 3.5, 1.8]);
  return list;
}

/**
 * A film of a flight, from one of its moments to another, of which `rate(t)` seconds pass in each second. The answer has `takes`, how long the film is,
 * `seen(t)`, how many seconds of it are over by then, and `when(seen)`, the other way around.
 */
export function paced(from, to, rate) {
  const n = Math.ceil((to - from) / STEP),
    gone = new Float64Array(n + 1);
  for (let i = 1; i <= n; i++) gone[i] = gone[i - 1] + STEP / rate(from + (i - 0.5) * STEP);
  const seen = t => {
      const x = clamp((t - from) / STEP, 0, n - 1e-6),
        i = Math.floor(x);
      return lerp(gone[i], gone[i + 1], x - i);
    },
    when = s => {
      let [a, b] = [0, n];
      while (b - a > 1) {
        const m = (a + b) >> 1;
        if (gone[m] > s) b = m;
        else a = m;
      }
      return Math.min(to, from + (a + clamp((s - gone[a]) / (gone[b] - gone[a] || 1))) * STEP);
    };
  return { from, to, takes: seen(to), rate, seen, when };
}

/** Where the camera starts, in degrees from the way it flies: where the Sun lights what we see from the side, and the tower isn't in the way. `sun` is where that stands, along the same axes. */
function startAt([ahead, left, up]) {
  const from = Math.atan2(left, ahead) * DEG,
    apart = (a, b) => Math.abs(((((a - b + 180) % 360) + 360) % 360) - 180);
  let best = -60,
    least = Infinity;
  for (let a = 40; a <= 110; a += 5)
    for (const lon of [-a, a]) {
      const cost = (up > -0.07 ? Math.abs(apart(lon, from) - 45) : Math.abs(a - 60)) + (lon > 0 ? 12 : 0); // it is nicer when it flies to the right
      if (cost < least) [best, least] = [lon, cost];
    }
  return best;
}

/**
 * What a flight looks like as a film. `sun` is the direction of the Sun when it leaves. The answer has `from` and `to`, in seconds after it leaves the
 * ground, `rate(t)`, how fast time goes then, `seen(t)`, how many seconds of the film are over by then, `when(seen)`, the other way around, and
 * `shot(t)`, where the camera is: `lon` and `lat`, how far off it is as a multiple of what the rocket needs to fit into the picture (`fit`), how
 * far from its middle we look, in lengths of the rocket (`aim`), and `far`, from 1 out in space to 0 next to it.
 */
export function filmOf(flight, sun = [0, -1, 0.5]) {
  const { times: T, end, shape } = flight,
    light = Math.min(0, T.sides?.light ?? 0, ...T.stages.map(s => s.light)),
    slow = slowly(flight, light),
    from = slow[0][0],
    to = end + AFTER,
    arrives = light - LOOK,
    rate = t => clamp(Math.min(lerp(1.2, 34, smooth(8, 90, t)), ...slow.map(([a, b, r]) => r + 0.5 * Math.max(0, a - t, t - b))), 1, 34),
    film = paced(from, to, rate),
    { seen, when } = film;

  // The places of the camera, one after the other: [moment, lon, lat, fit, aim]. Those of the events come first, and the rest fill the time between them.
  const a = startAt(sun),
    side = Math.sign(a),
    first = Math.abs(a),
    all = [],
    held = [], // where it stays with something: { since, until, lon, lat, fit, aim, turn }
    put = (t, lon, lat, fit, aim, more) => {
      if (more || !all.some(k => Math.abs(seen(k.t) - seen(t)) < 1.7)) all.push({ t, lon: side * lon, lat, fit, aim });
    },
    /** Stay for as long as something happens, and go around it a little. */
    stay = (since, until, lon, lat, fit, aim, turn = 7) => held.push({ since, until, lon, lat, fit, aim, turn });
  put(arrives, first, 6, 1.7, -0.05, true);
  put(light + 0.4, first + 5, -3, 1.28, 0.02, true);
  put(3, first + 11, 1, 1.5, -0.1, true);
  put(12, first + 20, 14, 1.9, -0.28, true);
  if (T.sides && !shape.sides.stays) {
    const two = shape.sides.n === 2;
    stay(T.sides.off - 2.5, T.sides.off + 7, two ? 88 : 138, two ? 8 : -6, 1.75, -0.12);
  }
  T.stages.forEach((s, i) => s.off < end && stay(parting(s), Math.max(s.off, T.stages[i + 1].light) + 6, i ? 104 : 114, 12, 1.5, -0.12));
  if (T.nose < end) stay(T.nose - 2, T.nose + 6, 42, 17, 1.75, 0.08);
  stay(end - 4, end + 3, 128, 9, 2, -0.1, 10);
  held.sort((x, y) => x.since - y.since);
  held.forEach((h, i) => {
    // When the next thing happens soon after, leave this one in time to get there without a rush.
    const next = held[i + 1],
      latest = next ? when(seen(next.since) - WAY) : Infinity;
    if (h.until > latest) h.until = Math.max(latest, when(seen(h.since) + 1));
    if (next && next.since < h.until) next.since = when(seen(h.until) + WAY / 2);
    const { since, until, lon, lat, fit, aim, turn } = h;
    put(since, lon, lat, fit, aim, true);
    put(until, lon + turn, lat + 1, fit, aim, true);
  });
  put(30, (first + 125) / 2, 25, 2.1, -0.4);
  put(T.press, 116, 9, 1.7, -0.3);
  if (T.tower) put(T.tower + 1, 74, 10, 1.7, 0.1);
  // In a long quiet stretch, look at the Earth that goes by below.
  const moments = all.map(k => k.t).sort((x, y) => x - y),
    quiet = moments.slice(1).flatMap((until, i) => {
      const since = moments[i],
        long = seen(until) - seen(since);
      return since < 0 || long < 6 || held.some(h => since < h.until && until > h.since) ? [] : [{ middle: when(seen(since) + long / 2), long }];
    });
  for (const { middle } of quiet.sort((x, y) => y.long - x.long).slice(0, 2)) put(middle, 80, 27, 3, -0.2);
  all.sort((x, y) => x.t - y.t);
  const along = Object.fromEntries(['lon', 'lat', 'fit', 'aim'].map(what => [what, curve(all.map(k => [seen(k.t), k[what]]))]));
  return {
    ...film,
    arrives,
    shot(t) {
      const s = seen(t);
      return {
        lon: along.lon(s),
        lat: along.lat(s),
        fit: along.fit(s),
        aim: along.aim(s),
        far: Math.max(1 - smooth(0, 1, (t - from) / (arrives - from)), smooth(seen(end + 4), seen(to), s)),
      };
    },
  };
}

/** How far away to be, in km, so that a rocket fits into what is left open of a picture: so `wide` and so `high`, counted in heights of the whole picture. */
export function awayFor(flight, t, { lon, lat, fit }, room) {
  const lean = flight.climb.lean(t) * RAD,
    { long } = flight.span(t),
    along = [Math.sin(lean), 0, Math.cos(lean)],
    c = Math.cos(lat * RAD),
    out = [c * Math.cos(lon * RAD), c * Math.sin(lon * RAD), Math.sin(lat * RAD)],
    right = unit(cross(mul(out, -1), [0, 0, 1])),
    up = cross(out, mul(right, -1)),
    [wide, high] = [right, up].map(v => (Math.abs(dot(along, v)) + 0.12) * long * 0.5),
    need = Math.max(wide / room.wide, high / room.high) / HALF / FULL;
  return (Math.max(need, long * 0.8) * fit + (Math.abs(dot(along, out)) * long) / 2) / 1000;
}
