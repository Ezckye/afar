// Black holes: what they do to light, to time, and to whoever comes close. This is Schwarzschild's solution of 1916, for one that doesn't turn.
// Lengths are counted in radii of its horizon, times in how long light takes for one of those, and u is 1 over the distance from its middle.

import { clamp, lerp, smooth } from './math.js';

const { PI, sqrt, sin, cos, abs } = Math;
export const LIGHT = 299792.458; // km/s
/** How large the horizon is for every Sun that went into it, in km. */
export const PER_SUN = (2 * 1.32712440018e11) / LIGHT ** 2;
/** From the middle: where light can go around in circles, and the closest circle that matter can stay on. */
export const LIGHT_RING = 1.5,
  LAST_ORBIT = 3;
/** Light that would pass the middle closer than this, if nothing bent it, falls in. */
export const CAUGHT = (3 * sqrt(3)) / 2;

/* ---------- Who is looking ---------- */

/**
 * Somebody at a distance r who stays where they are, or who has let go at `from` and falls. `energy` is what they would have left of theirs far
 * away, and `speed` how fast r shrinks on their own watch, in both cases for a mass of 1. Nobody can stay put at the horizon or below it.
 */
export const hovering = r => ({ r, energy: sqrt(1 - 1 / r), speed: 0 });
export const falling = (r, from = Infinity) => {
  const energy = sqrt(1 - 1 / from);
  return { r, energy, speed: sqrt(Math.max(energy * energy - 1 + 1 / r, 0)) };
};
/** Light that comes from an angle `a` off the middle: how much redder or bluer it is than out in space. 1 is as it was, and 2 twice as blue. */
export const shiftAt = ({ energy, speed }, a) => 1 / (energy - speed * cos(a));
/** How large the dark circle looks: from its middle to its edge, in radians. */
export function edgeOf({ r, energy, speed }) {
  const lean = CAUGHT / r,
    a = Math.asin(Math.min(1, (lean * energy) / Math.hypot(1, lean * speed))),
    off = Math.atan(lean * speed);
  return (r > LIGHT_RING ? a : PI - a) - off;
}

/* ---------- Where light goes ---------- */

/** How many rays we follow, how many places we keep on the way of each, and how far around the middle they go at most. */
export const RAYS = 384,
  STEPS = 128,
  AROUND = 2.75 * PI;
/** Rays crowd together at the edge of the dark circle, where the least difference sends them somewhere else. `s` goes from -1 to 1. */
const angleOf = (s, edge) => edge + (s < 0 ? edge : PI - edge) * s ** 3;
/** How bent a ray gets that goes around for good, before we stop following it. */
const STRIDES = 160,
  STRIDE = AROUND / STRIDES,
  DEEP = 1e3;

/**
 * Follow the light back that reaches somebody from all sides. As the hole is round, it only matters how far off its middle they look, and each
 * ray stays in a plane. For each of RAYS angles, `ends` has how far around the middle the ray gets, counted from straight above the one who
 * looks, until it is out among the stars or, in the dark circle, at the horizon. `path` has u at STEPS places, evenly spread over that way. If the one who
 * looks is inside the horizon, `begins` has how far around it was where the light came in. Even in the dark circle some light comes from outside then: that of
 * things right above the horizon.
 */
export function followLight(who, path = new Float32Array(RAYS * STEPS), ends = new Float32Array(RAYS), begins = new Float32Array(RAYS)) {
  const edge = edgeOf(who),
    h = STRIDE,
    pull = u => u * (1.5 * u - 1), // how the path bends
    us = new Float64Array(STRIDES + 1), // u after each stride, and how fast it grows there
    vs = new Float64Array(STRIDES + 1);
  for (let i = 0; i < RAYS; i++) {
    const s = ((i + 0.5) / RAYS) * 2 - 1,
      a = angleOf(s, edge),
      energy = who.energy - who.speed * cos(a),
      far = energy / (sin(a) * who.r), // 1 over how far from the middle it would pass
      rising = who.speed - who.energy * cos(a) > 0, // on its way back it goes away from the hole
      lost = s < 0; // it is in the dark circle
    let u = 1 / who.r,
      v = (rising ? -1 : 1) * sqrt(Math.max(far * far - u * u + u ** 3, 0)),
      n = 0,
      end = AROUND,
      begin = 0;
    us[0] = u;
    vs[0] = v * h;
    while (n < STRIDES) {
      // A step of Runge and Kutta's fourth order.
      const a1 = pull(u),
        u2 = u + (v * h) / 2,
        v2 = v + (a1 * h) / 2,
        a2 = pull(u2),
        u3 = u + (v2 * h) / 2,
        v3 = v + (a2 * h) / 2,
        a3 = pull(u3),
        u4 = u + v3 * h,
        v4 = v + a3 * h,
        a4 = pull(u4);
      u += (h / 6) * (v + 2 * v2 + 2 * v3 + v4);
      v += (h / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
      if (u > 1) v = Math.sign(v) * sqrt(far * far - u * u + u ** 3); // deep inside, the least error here would send it somewhere else
      n++;
      us[n] = u = Math.min(u, DEEP * 4);
      vs[n] = v * h;
      const k = n - 1;
      if (!begin && us[k] >= 1 && u < 1) begin = (k + crossed(us[k] - 1, vs[k], u - 1, vs[n])) * h;
      if (lost ? v < 0 || u < 1 : u > 0) continue;
      const sign = lost ? -1 : 1,
        goal = lost ? 1 : 0;
      end = (k + crossed((us[k] - goal) * sign, vs[k] * sign, (u - goal) * sign, vs[n] * sign)) * h;
      break;
    }
    ends[i] = end;
    begins[i] = begin;
    for (let k = 0, o = i * STEPS; k < STEPS; k++) {
      const x = ((k / (STEPS - 1)) * end) / h,
        j = Math.min(Math.floor(x), n - 1);
      path[o + k] = between(us[j], vs[j], us[j + 1], vs[j + 1], x - j);
    }
  }
  return { edge, path, ends, begins };
}
/** A smooth curve from a to b with the slopes da and db, at t from 0 to 1. */
function between(a, da, b, db, t) {
  const t2 = t * t,
    t3 = t2 * t;
  return a * (2 * t3 - 3 * t2 + 1) + da * (t3 - 2 * t2 + t) + b * (3 * t2 - 2 * t3) + db * (t3 - t2);
}
/** Where on the way from one stride to the next such a curve comes down to zero. */
function crossed(a, da, b, db) {
  let lo = 0,
    hi = 1;
  for (let n = 0; n < 30; n++) {
    const t = (lo + hi) / 2;
    if (between(a, da, b, db, t) > 0) lo = t;
    else hi = t;
  }
  return lo;
}

/** How finely the places of the stars are worked out, for once around the middle and back. */
export const SHOWN = 1024;
/**
 * The other way around: where a star shows up. For SHOWN angles around the middle, from 0 to a full turn, the angle off the middle under which
 * its light arrives, and how many times as much of it there is. The first half is for the star itself, and the second for its other image, whose
 * light went around the far side.
 */
export function starsThrough({ edge, ends }, out = new Float32Array(SHOWN * 2)) {
  const half = RAYS / 2,
    /** Behind the edge, how far around light goes grows with the logarithm of how close to the edge it passes. */
    at = i => Math.log(((i + 0.5) / RAYS) * 2 - 1);
  let i = RAYS - 1;
  const angles = new Float64Array(SHOWN + 2);
  for (let k = -1; k <= SHOWN; k++) {
    const turn = ((k + 0.5) / SHOWN) * 2 * PI;
    while (i > half + 1 && ends[i - 1] < turn) i--;
    // Between the ray that ends before it and the one that ends after it.
    const t = (turn - ends[i]) / (ends[i - 1] - ends[i]),
      s = Math.exp(at(i) + t * (at(i - 1) - at(i)));
    angles[k + 1] = angleOf(Math.min(s, 1), edge);
  }
  for (let k = 0; k < SHOWN; k++) {
    const turn = ((k + 0.5) / SHOWN) * 2 * PI,
      a = angles[k + 1],
      grown = abs((angles[k + 2] - angles[k]) / ((4 * PI) / SHOWN));
    out[k * 2] = a;
    out[k * 2 + 1] = (sin(a) * grown) / Math.max(abs(sin(turn)), 1e-3);
  }
  return out;
}

/* ---------- The gas around it ---------- */

/** How long gas takes for one round, as seen from far away, and how fast it goes for someone who stays there, as a share of the speed of light. */
export const roundAt = r => 2 * PI * sqrt(2 * r ** 3);
export const speedAt = r => sqrt(0.5 / (r - 1));
/** How hot a thin disk is, for its hottest place at 1. It ends at the last orbit, because from there everything falls in. */
const heat = r => r ** -0.75 * (1 - sqrt(LAST_ORBIT / r)) ** 0.25;
const HOTTEST = heat(LAST_ORBIT * (49 / 36));
export const heatAt = r => (r > LAST_ORBIT ? heat(r) / HOTTEST : 0);

/* ---------- Time and tides ---------- */

/** How much slower time goes for someone who stays at r than far away: 0.5 is half as fast. */
export const paceAt = r => sqrt(Math.max(1 - 1 / r, 0));
/** How much somebody would weigh who stays at r from a hole of so many suns, with an engine or on a platform: in times their weight on Earth. */
export const weightAt = (suns, r) => (LIGHT * 1000) ** 2 / (2 * PER_SUN * suns * 1000 * r * r * paceAt(r)) / 9.81;
/** How long the fall takes on the watch of the one who falls, from rest at `from` down to r. */
export function fallTime(from, r = 0) {
  const x = r / from;
  return from ** 1.5 * (sqrt(x * (1 - x)) + Math.acos(sqrt(x)));
}
/** How far from the middle someone is who let go at `from`, so long ago on their own watch. */
export function fallTo(from, t) {
  let lo = 0,
    hi = from;
  for (let n = 0; n < 60; n++) {
    const r = (lo + hi) / 2;
    if (fallTime(from, r) > t) lo = r;
    else hi = r;
  }
  return (lo + hi) / 2;
}
/** How much harder a hole of so many suns pulls at the feet than at the head of somebody 2 m tall, in times the weight on Earth. `r` in radii. */
export function stretchAt(suns, r) {
  const radius = PER_SUN * suns * 1000;
  return ((LIGHT * 1000) ** 2 * 2) / (radius ** 2 * r ** 3) / 9.81;
}
/** Where that gets to be ten times the weight on Earth, which nobody can take for long, in radii from the middle. */
export const tornAt = (suns, most = 10) => (stretchAt(suns, 1) / most) ** (1 / 3);

/* ---------- Where things show up ---------- */

/**
 * Where a thing shows up that is `r` from the middle, and `turn` around it from straight above the one who looks: so far off the middle, in
 * radians. `light` is what followLight has found. More than half a turn is the way around the far side.
 */
export function seenAt({ edge, path, ends }, turn, r) {
  const goal = 1 / r,
    /** How deep a ray is by then. Those of the dark circle may have fallen in, and others be gone. */
    deep = i => {
      if (turn >= ends[i]) return i < RAYS / 2 ? DEEP : 0;
      const x = (turn / ends[i]) * (STEPS - 1),
        k = Math.floor(x),
        o = i * STEPS + k;
      return path[o] + (path[o + 1] - path[o]) * (x - k);
    };
  let lo = 0,
    hi = RAYS - 1;
  while (hi - lo > 1) {
    const i = (lo + hi) >> 1;
    if (deep(i) >= goal) lo = i;
    else hi = i;
  }
  const a = deep(lo),
    b = deep(hi),
    t = a > b ? Math.min(1, Math.max(0, (a - goal) / (a - b))) : 0;
  return angleOf(((lo + (a > 2 ? 1 : t) + 0.5) / RAYS) * 2 - 1, edge);
}

/* ---------- The film of the fall ---------- */

/** Whoever falls in lets go here, in radii. The film ends where nobody knows what comes next. */
export const FROM = 20,
  END = 0.03;
/**
 * How it plays: r for every twentieth of a second. In truth it gets faster and faster, and the last part would be over in no time. So here it slows down
 * as it gets close, most of all around the horizon.
 */
const FPS = 20,
  film = [];
{
  const pace = r => 0.135 * (r > 0.8 ? lerp(0.6, 1, smooth(1.6, 5, r)) : lerp(1.5, 0.6, smooth(0.1, 0.7, r)));
  for (let x = Math.log(FROM), t = 0; x > Math.log(END); t += 1 / FPS) {
    film.push(Math.exp(x));
    x -= (pace(Math.exp(x)) * (1 - Math.exp(-t / 3))) / FPS; // whoever lets go begins slowly
  }
}
/** How many seconds it takes. */
export const TAKES = (film.length - 1) / FPS;
/** How far from the middle we are so many seconds into it. */
export const filmAt = t => {
  const x = clamp(t * FPS, 0, film.length - 1),
    i = Math.min(Math.floor(x), film.length - 2);
  return lerp(film[i], film[i + 1], x - i);
};
/** And back: when that is. */
export const filmTo = r => {
  const i = film.findIndex(v => v <= r);
  return (i < 0 ? film.length - 1 : i) / FPS;
};
