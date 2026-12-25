// A snowball, thrown from a city on the Earth as hard as one likes, with no air in its way: where it goes while the Earth, the Moon and the Sun pull on it,
// and how to aim. Lengths are in km, speeds in km a second, and times in seconds after the throw. As long as it is near the Earth, places are counted from the
// middle of that, along the axes of the sky. Once it has left for good, only the Sun matters, and they are counted from there.
import { AU, EARTH_F, EARTH_R, MOON_R, SUN_R, bodyTurn, compass, earth, ground, moon } from './astro.js';
import { DEG, RAD, TAU, add, angle, apply, clamp, cross, dot, len, lerp, mul, spin, sub, transpose, unit } from './math.js';

/** How hard they pull: the constant of gravity times what they weigh. */
const PULL = 398600.4418,
  PULL_MOON = 4902.8,
  PULL_SUN = 1.32712440018e11,
  /** The Earth is a little wider around the equator, and that pulls too. */
  FLAT = 1.08262668e-3,
  /** How fast it turns, in radians a second. */
  SPIN = 7.2921159e-5,
  /** The hand that lets go is so high above the ground. */
  HAND = 0.0018;
export const HOUR = 3600,
  DAY = 86400;
/** Beyond this distance the Sun pulls harder than the Earth. */
const GONE = 1.6e6,
  /** Whoever comes back as low as this has come all the way around. There would be air there, and mountains. */
  LOW = 100,
  /** How far out to follow what leaves the Solar System. */
  FAR = 45 * AU;

// --- Where the Moon and the Sun are ------------------------------------------------------------------------------------------------------------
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
const toMoon = guide(ms => sub(moon(ms), earth(ms)), 3 * 36e5),
  toSun = guide(ms => mul(earth(ms), -1), 12 * 36e5);
export const moonAt = ms => toMoon(ms, [0, 0, 0]);
const speedOfMoon = ms => mul(sub(moonAt(ms + 3e4), moonAt(ms - 3e4)), 1 / 60),
  speedOfEarth = ms => mul(sub(toSun(ms - 3e5, [0, 0, 0]), toSun(ms + 3e5, [0, 0, 0])), 1 / 600);

// --- The pull, and one step after the other ----------------------------------------------------------------------------------------------------
/** What pulls on it, and how much. `pole` is the axis of the Earth. */
function pulls(ms, pole, withMoon) {
  const m = [0, 0, 0],
    s = [0, 0, 0],
    [px, py, pz] = pole;
  return (t, y, out) => {
    const [x, y_, z] = y,
      r2 = x * x + y_ * y_ + z * z,
      r = Math.sqrt(r2),
      high = (x * px + y_ * py + z * pz) / r,
      j = (1.5 * FLAT * PULL * EARTH_R * EARTH_R) / (r2 * r2),
      k = -PULL / (r2 * r) + (j * (5 * high * high - 1)) / r,
      p = -2 * j * high;
    let ax = k * x + p * px,
      ay = k * y_ + p * py,
      az = k * z + p * pz;
    const at = ms + t * 1000;
    toSun(at, s);
    if (withMoon) toMoon(at, m);
    for (let i = withMoon ? 0 : 1; i < 2; i++) {
      // The Earth falls toward them too. Only the difference counts.
      const [b, much] = i ? [s, PULL_SUN] : [m, PULL_MOON],
        [dx, dy, dz] = [b[0] - x, b[1] - y_, b[2] - z],
        near = much / (dx * dx + dy * dy + dz * dz) ** 1.5,
        far = much / (b[0] * b[0] + b[1] * b[1] + b[2] * b[2]) ** 1.5;
      ax += dx * near - b[0] * far;
      ay += dy * near - b[1] * far;
      az += dz * near - b[2] * far;
    }
    out[0] = y[3];
    out[1] = y[4];
    out[2] = y[5];
    out[3] = ax;
    out[4] = ay;
    out[5] = az;
  };
}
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
function* walk(rule, from, exact = 1e-9) {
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
function between(a, b, x) {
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
function since(a, b, test) {
  let [from, to] = [0, 1];
  for (let i = 0; i < 44; i++) {
    const x = (from + to) / 2;
    if (test(between(a, b, x))) to = x;
    else from = x;
  }
  return between(a, b, to);
}
/** How far it is from the middle of the Earth to the ground, for somebody `high` toward the pole: the sine of the latitude. */
const groundAt = high => 1 / Math.sqrt((1 - high * high) / EARTH_R ** 2 + (high / (EARTH_R * (1 - EARTH_F))) ** 2);

// --- A throw -----------------------------------------------------------------------------------------------------------------------------------
/** East, north and up at a place at some moment, along the axes of the sky, and where that is. */
function standAt(place, ms) {
  const turn = bodyTurn('earth', ms),
    { east, north, up } = compass(place.lat, place.lon),
    p = apply(turn, ground(place.lat, place.lon, HAND)),
    pole = [turn[0][2], turn[1][2], turn[2][2]];
  return { turn, pole, p, east: apply(turn, east), north: apply(turn, north), up: apply(turn, up), rides: mul(cross(pole, p), SPIN) };
}
/** The direction `az` degrees from north and `el` above the ground. */
const wayOf = ({ east, north, up }, az, el) => add(mul(add(mul(east, Math.sin(az * RAD)), mul(north, Math.cos(az * RAD))), Math.cos(el * RAD)), mul(up, Math.sin(el * RAD)));
/** The other way around: how one throws for it to move like this. */
function throwFor({ east, north, up, rides }, v) {
  const own = sub(v, rides), // whoever throws moves along with the ground
    speed = len(own);
  return { speed, az: (Math.atan2(dot(own, east), dot(own, north)) * DEG + 360) % 360, el: Math.asin(clamp(dot(own, up) / speed, -1, 1)) * DEG };
}
/** As fast as it would have to go to stay on a circle just above the ground. */
export const CIRCLE = Math.sqrt(PULL / EARTH_R);
/**
 * Throw it: { place, ms, speed, az, el }. Gives { steps, kind, seconds, top, … }. `kind` is how it ends: "lands", "round" if it comes back to where it was thrown after a whole
 * lap, "moon", "still" if it goes on around the Earth, or once it has left that for good "sun", "circles" or "out". `top` is how high it got, `laps` how often it went around,
 * and `moon` when it was closest to the Moon: { km, t, off, v }, from the ground, and from the middle, and how it moved past that.
 */
export function flight(thrown, { most = 40 * DAY, exact, aiming = false } = {}) {
  const { place, ms, speed, az, el } = thrown,
    at = standAt(place, ms),
    start = { t: 0, p: at.p, v: add(mul(wayOf(at, az, el), speed), at.rides) },
    steps = [start],
    above = ({ p }) => {
      const r = len(p);
      return r - groundAt(dot(p, at.pole) / r);
    },
    rising = ({ p, v }) => dot(p, v) >= 0,
    /** From the middle of the Moon to it. */
    off = ({ t, p }) => sub(p, moonAt(ms + t * 1000)),
    leaving = s => dot(off(s), sub(s.v, speedOfMoon(ms + s.t * 1000))) >= 0;
  let a = start,
    top = 0,
    turned = 0,
    kind = null,
    closest = null;
  const nearest = s => ({ km: len(off(s)) - MOON_R, t: s.t, off: off(s), v: sub(s.v, speedOfMoon(ms + s.t * 1000)) });
  for (const next of walk(pulls(ms, at.pole, !aiming), start, exact)) {
    let b = next;
    if (len(b.p) > 2e5) {
      const passes = !leaving(a) && leaving(b) ? since(a, b, leaving) : null;
      const pass = nearest(passes ?? b);
      if (!closest || pass.km < closest.km) closest = pass;
      if (!aiming && closest.km < 0) {
        b = since(a, passes ?? b, s => len(off(s)) <= MOON_R);
        closest = nearest(b);
        kind = 'moon';
      }
    }
    if (!kind) {
      const lowest = turned > 1 && !rising(a) && rising(b) ? since(a, b, rising) : null;
      if (above(lowest ?? b) < 0) {
        b = since(a, lowest ?? b, s => above(s) < 0);
        kind = turned + angle(a.p, b.p) > TAU - 0.02 ? 'round' : 'lands';
      } else if (lowest && above(lowest) < LOW) {
        b = lowest;
        kind = 'round';
      } else if (len(b.p) > GONE) kind = 'away';
      else if (b.t > most) kind = 'still';
    }
    // On the way up and down, the highest point lies between two steps.
    const highest = rising(a) && !rising(b) ? since(a, b, s => !rising(s)) : b;
    top = Math.max(top, above(highest));
    turned += angle(a.p, b.p);
    steps.push(b);
    a = b;
    if (kind) break;
  }
  const out = { ...thrown, kind, steps, seconds: a.t, near: a.t, top, laps: turned / TAU, moon: closest, turn: at.turn, pole: at.pole, normal: unit(cross(start.p, start.v)), sun: null };
  if (kind === 'lands' || kind === 'round') {
    out.spot = spotUnder(out, a);
    out.far = apart(place, out.spot);
  }
  if (kind === 'away' && !aiming) Object.assign(out, onward(out, a));
  return out;
}
/** Which place on the Earth is below it at that moment. The Earth has turned on since the throw. */
export function spotUnder({ turn }, { t, p }) {
  const [x, y, z] = apply(transpose(turn), p),
    lon = Math.atan2(y, x) - SPIN * t;
  return { lat: Math.atan2(z, Math.hypot(x, y) * (1 - EARTH_F) ** 2) * DEG, lon: ((((lon * DEG + 180) % 360) + 360) % 360) - 180 };
}
/** From one place on the Earth to another along the ground, in km. */
export function apart(a, b) {
  const [u, v] = [a, b].map(({ lat, lon }) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)]);
  return angle(u, v) * 6371;
}

// --- Around the Sun ----------------------------------------------------------------------------------------------------------------------------
/** What becomes of it once the Earth has lost it. `kind` is "sun", "out" or "circles", and `sun` its path around the Sun. */
function onward({ ms }, last) {
  const then = ms + last.t * 1000,
    way = orbit(add(mul(toSun(then, [0, 0, 0]), -1), last.p), add(speedOfEarth(then), last.v)),
    seconds = last.t + (way.to - way.from) / way.pace;
  return { kind: way.kind, seconds, sun: { ...way, since: last.t }, lowest: way.lowest, highest: way.highest, year: way.a > 0 ? TAU / way.pace : Infinity };
}
/** The path of something that only the Sun pulls on, by the angles that Kepler counted in. */
function orbit(p, v) {
  const r = len(p),
    along = dot(p, v),
    a = 1 / (2 / r - dot(v, v) / PULL_SUN), // less than 0 if it never comes back
    size = Math.abs(a),
    round = cross(p, v),
    lean = mul(sub(mul(p, dot(v, v) - PULL_SUN / r), mul(v, along)), 1 / PULL_SUN),
    e = len(lean),
    x = mul(lean, 1 / e),
    y = unit(cross(round, x)),
    pace = Math.sqrt(PULL_SUN / size ** 3),
    root = along / Math.sqrt(PULL_SUN * size) / e, // the sine of where it is, or its cousin
    q = a * (1 - e),
    /** Angle to time, and where that is. */
    late = a > 0 ? E => E - e * Math.sin(E) : H => e * Math.sinh(H) - H,
    at = a > 0 ? E => add(mul(x, a * (Math.cos(E) - e)), mul(y, a * Math.sqrt(Math.max(0, 1 - e * e)) * Math.sin(E))) : H => add(mul(x, size * (e - Math.cosh(H))), mul(y, size * Math.sqrt(e * e - 1) * Math.sinh(H))),
    now = a > 0 ? Math.atan2(root, (1 - r / a) / e) : Math.asinh(root);
  let to, kind;
  if (a > 0) {
    const hits = q < SUN_R ? Math.acos(clamp((1 - SUN_R / a) / e, -1, 1)) : 0;
    kind = hits ? 'sun' : 'circles';
    to = hits ? (now < -hits ? -hits : TAU - hits) : now + TAU;
  } else {
    kind = q < SUN_R && now < 0 ? 'sun' : 'out';
    to = kind === 'sun' ? -Math.acosh((SUN_R / size + 1) / e) : Math.acosh((FAR / size + 1) / e);
  }
  return { a, e, x, y, pace, kind, angles: [now, to], from: late(now), to: late(to), late, at, lowest: q, highest: a > 0 ? a * (1 + e) : Infinity };
}
/** Where it is so many seconds after it has left the Earth behind. */
function aroundSun({ e, a, pace, from, late, at, angles }, seconds) {
  const goal = from + seconds * pace;
  let [low, high] = angles,
    E = lerp(low, high, 0.5);
  for (let i = 0; i < 60 && high - low > 1e-12; i++) {
    const off = late(E) - goal;
    if (Math.abs(off) < 1e-13 * (1 + Math.abs(goal))) break;
    if (off > 0) high = E;
    else low = E;
    const steep = a > 0 ? 1 - e * Math.cos(E) : e * Math.cosh(E) - 1,
      next = E - off / steep;
    E = next > low && next < high ? next : (low + high) / 2;
  }
  return at(E);
}

// --- Where it is -------------------------------------------------------------------------------------------------------------------------------
/** Near the Earth, so many seconds after the throw: { p, v } from the middle of the Earth. */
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
/** From the middle of the Earth to it, as long as it is near, and also when it isn't. */
export function fromEarth(path, t) {
  if (t <= path.near || !path.sun) return stepAt(path, t).p;
  return add(aroundSun(path.sun, Math.min(t, path.seconds) - path.sun.since), toSun(path.ms + t * 1000, [0, 0, 0]));
}
/** From the middle of the Sun to it. */
export const fromSun = (path, t) => (t <= path.near || !path.sun ? sub(stepAt(path, t).p, toSun(path.ms + t * 1000, [0, 0, 0])) : aroundSun(path.sun, Math.min(t, path.seconds) - path.sun.since));
/** The height above the ground, in km. */
export function heightAt(path, t) {
  const p = fromEarth(path, t),
    r = len(p);
  return r - groundAt(dot(p, path.pole) / r);
}

// --- The sling -------------------------------------------------------------------------------------------------------------------------------------
/** Pulled as far as it goes, it throws this hard, */
export const MOST = 12.6,
  /** and so far, a throw goes half around the Earth. */
  HALF_WAY = 0.7;
/** How hard it throws when it is pulled `share` of the way, from 0 to 1. The ball comes down farther and farther away, by the square of that, and then not at all. */
export function speedFor(share) {
  if (share > HALF_WAY) return lerp(CIRCLE, MOST, (Math.min(share, 1) - HALF_WAY) / (1 - HALF_WAY));
  const s = Math.sin(((share / HALF_WAY) ** 2 * Math.PI) / 2);
  return CIRCLE * Math.sqrt((2 * s) / (1 + s));
}
/** The other way around. Harder than it can, and it is pulled all the way. */
export function shareFor(speed) {
  if (speed > CIRCLE) return HALF_WAY + ((1 - HALF_WAY) * (Math.min(speed, MOST) - CIRCLE)) / (MOST - CIRCLE);
  const q = (speed / CIRCLE) ** 2;
  return HALF_WAY * Math.sqrt((Math.asin(q / (2 - q)) * 2) / Math.PI);
}

// --- How to aim --------------------------------------------------------------------------------------------------------------------------------
/** How far around the Earth it gets before it is down again, in radians, if that were a ball without the Moon. The ground turns on meanwhile. */
function reach(at, v) {
  const r = len(at.p),
    up = unit(at.p),
    rise = dot(v, up),
    level = sub(v, mul(up, rise)),
    along = len(level),
    q = (dot(v, v) * r) / PULL;
  if (q >= 2) return Infinity;
  if (rise <= 0) return q >= 1 ? TAU : 0;
  if (along < 1e-9) return 0;
  const slope = rise / along,
    way = 2 * Math.atan2(slope, (1 + slope * slope) / q - 1),
    turns = timeFor(r, q, slope, way) * SPIN,
    far = angle(up, spin(add(mul(up, Math.cos(way)), mul(level, Math.sin(way) / along)), at.pole, -turns));
  return way - (turns * dot(cross(at.pole, up), level)) / along > Math.PI ? TAU - far : far; // the long way round
}
/** The angle to throw at that carries farthest, in degrees. Faster than on a circle, that is flat. */
export function bestAngle({ place, ms, speed, az }) {
  const at = standAt(place, ms),
    far = el => reach(at, add(mul(wayOf(at, az, el), speed), at.rides)),
    part = (Math.sqrt(5) - 1) / 2;
  let [low, high] = [0, 90];
  if (far(0) >= Math.PI) return 0;
  // Close in on the highest point, always by the same part.
  let [a, b] = [high - part * (high - low), part * (high - low)],
    [fa, fb] = [far(a), far(b)];
  while (high - low > 1e-4) {
    if (fa > fb) {
      [high, b, fb, a] = [b, a, fa, b - part * (b - low)];
      fa = far(a);
    } else {
      [low, a, fa, b] = [a, b, fb, a + part * (high - a)];
      fb = far(b);
    }
  }
  return (low + high) / 2;
}
/** From `r`, `way` radians around the Earth to something `share` times as close to its middle: the slopes to set out with, as tangents. `q` is 1 for a circle and 2 to get away. */
function slopes(q, way, share) {
  const a = (1 - Math.cos(way)) / q,
    b = Math.sin(way),
    under = b * b - 4 * a * (a + Math.cos(way) - share);
  return under < 0 ? [] : [1, -1].map(side => (b + side * Math.sqrt(under)) / (2 * a));
}
/** How long it takes on that way, if only the Earth pulls. */
function timeFor(r, q, slope, way) {
  const level = q / (1 + slope * slope),
    [x, y] = [level - 1, level * slope],
    e = Math.hypot(x, y),
    a = r / (2 - q),
    from = Math.atan2(y, x),
    /** From the angle around the Earth to time. */
    late = w => {
      if (a > 0) {
        const E = 2 * Math.atan(Math.sqrt((1 - e) / (1 + e)) * Math.tan(w / 2)) + TAU * Math.round(w / TAU);
        return (E - e * Math.sin(E)) / Math.sqrt(PULL / a ** 3);
      }
      const H = 2 * Math.atanh(clamp(Math.sqrt((e - 1) / (e + 1)) * Math.tan(w / 2), -1 + 1e-15, 1 - 1e-15));
      return (e * Math.sinh(H) - H) / Math.sqrt(PULL / -(a ** 3));
    };
  return late(from + way) - late(from);
}
/** Every way to set out with some speed, as seen from the stars, for a direction. `share` is how much closer to the middle of the Earth we are than the goal: 0 if that is endlessly far. */
function* waysTo(at, dir, speed, share) {
  const r = len(at.p),
    up = unit(at.p),
    q = (speed * speed * r) / PULL,
    level = unit(sub(dir, mul(up, dot(dir, up)))),
    way = angle(up, dir);
  for (const [side, long] of [
    [1, way],
    [-1, TAU - way],
  ])
    for (const slope of slopes(q, long, share)) {
      // Whatever is fast enough to get away meets such a line twice, and the second time only on paper, coming back from beyond infinity.
      if (slope < 0 || (q >= 2 && Math.sin(long) * ((1 + slope * slope) / q - 1) - slope * Math.cos(long) > 0)) continue;
      const tilt = Math.atan(slope);
      yield { long, slope, q, r, v: mul(add(mul(level, side * Math.cos(tilt)), mul(up, Math.sin(tilt))), speed) };
    }
}
/** Nobody can throw flatter than this, in degrees: something always stands in the way. */
const LEAST = 3;
/** Straighten out a throw step by step, until `missed` says that it hits. Two numbers in, two numbers out. */
function straighten(first, missed, step, rounds = 9) {
  let [a, b] = first,
    off = missed(a, b);
  for (let i = 0; i < rounds && off; i++) {
    const [pa, pb] = [missed(a + step, b), missed(a, b + step)];
    if (!pa || !pb) return null;
    const m = [(pa[0] - off[0]) / step, (pb[0] - off[0]) / step, (pa[1] - off[1]) / step, (pb[1] - off[1]) / step],
      whole = m[0] * m[3] - m[1] * m[2];
    a -= (m[3] * off[0] - m[1] * off[1]) / whole;
    b -= (m[0] * off[1] - m[2] * off[0]) / whole;
    off = missed(a, b);
    if (off && Math.hypot(...off) < 1) break;
  }
  return off ? [a, b, Math.hypot(...off)] : null;
}
/** Onto the Moon, as slowly as it can be done from there at that moment. */
function aimAtMoon(place, ms) {
  const at = standAt(place, ms),
    r = len(at.p);
  let best = null;
  for (let speed = 11.04; speed < 11.9 && !best; speed += 0.02) {
    /** For each way there, how much later than the Moon it would be, by the days it is given. */
    const late = days => {
      const m = moonAt(ms + days * DAY * 1000);
      return [...waysTo(at, unit(m), speed, r / len(m))].map(w => ({ ...w, days, off: timeFor(w.r, w.q, w.slope, w.long) / DAY - days }));
    };
    let was = late(1.2);
    for (let days = 1.4; days < 6 && !best; days += 0.2) {
      const is = late(days);
      if (is.length === was.length)
        is.forEach((w, i) => {
          if (best || !(was[i].off * w.off <= 0) || Math.abs(w.off - was[i].off) > 0.6) return;
          let [from, to] = [days - 0.2, days];
          for (let n = 0; n < 24; n++) {
            const half = (from + to) / 2,
              on = late(half)[i];
            if (on && on.off * was[i].off > 0) from = half;
            else to = half;
          }
          const found = late(to)[i],
            thrown = found && throwFor(at, found.v);
          if (thrown && thrown.el > LEAST) best = thrown;
        });
      was = is;
    }
  }
  if (!best) return null;
  // That was with only the Earth. Now with everything, but as if the Moon let it pass right through.
  const plane = [];
  const done = straighten(
    [best.az, best.el],
    (az, el) => {
      const { moon: m } = flight({ place, ms, speed: best.speed, az, el }, { aiming: true, most: 8 * DAY, exact: 1e-10 });
      if (!m) return null;
      if (!plane.length) plane.push(unit(cross(m.v, at.up)), unit(cross(m.v, cross(m.v, at.up))));
      const miss = sub(m.off, mul(m.v, dot(m.off, m.v) / dot(m.v, m.v)));
      return plane.map(way => dot(miss, way));
    },
    2e-3,
  );
  return done && done[2] < 300 ? { speed: best.speed, az: (done[0] + 360) % 360, el: done[1] } : null;
}
/** Off toward a point of the sky, to be so fast once the Earth has let go of it. */
function aimAway(place, ms, goal) {
  const at = standAt(place, ms),
    left = len(goal),
    ways = [...waysTo(at, unit(goal), Math.sqrt(left * left + (2 * PULL) / len(at.p)), 0)].filter(w => w.long < Math.PI).map(({ v }) => throwFor(at, v));
  return ways.filter(({ el }) => el > LEAST).sort((a, b) => a.speed - b.speed)[0] ?? null;
}
/** How fast to be, as seen from the Earth, to stand still against the Sun, or to get away from it. */
function intoSun(ms) {
  return mul(speedOfEarth(ms), -1);
}
function outOfHere(ms) {
  const v = speedOfEarth(ms),
    needs = Math.sqrt((2 * PULL_SUN) / len(toSun(ms, [0, 0, 0]))) - len(v);
  return mul(unit(v), needs * 1.03);
}
/** Back onto one's own roof: up, and a little east, because the roof moves on. */
function aimHome(place, ms, speed = 6.6) {
  const done = straighten(
    [0, 0],
    (east, north) => {
      const level = Math.hypot(east, north),
        path = flight({ place, ms, speed, az: Math.atan2(east, north) * DEG, el: Math.acos(clamp(level / speed)) * DEG }),
        { spot } = path;
      return spot ? [(((spot.lon - place.lon + 540) % 360) - 180) * Math.cos(place.lat * RAD) * 111.2, (spot.lat - place.lat) * 111.2] : null;
    },
    1e-3,
  );
  return done && { speed, az: (Math.atan2(done[0], done[1]) * DEG + 360) % 360, el: Math.acos(clamp(Math.hypot(done[0], done[1]) / speed)) * DEG };
}
/** Once around the Earth, `az` degrees from north, some hundred km up at the highest point. */
function aimAround(place, ms, az = 60) {
  const at = standAt(place, ms),
    r = len(at.p),
    goal = Math.sqrt(PULL / r) * 1.03,
    way = wayOf(at, az, 0),
    along = dot(way, at.rides);
  return { speed: -along + Math.sqrt(along * along + goal * goal - dot(at.rides, at.rides)), az, el: 0 };
}
/**
 * How to throw it so that it goes to "around", "home", "moon", "sun" or "out": { ms, speed, az, el }. The Sun and the way out are only up at some hours of the day, so that may be
 * later than `ms`. Null if it can't be done from there within a day.
 */
export function aim(goal, place, ms) {
  if (goal === 'around') return { ms, ...aimAround(place, ms) };
  if (goal === 'home') {
    const thrown = aimHome(place, ms);
    return thrown && { ms, ...thrown };
  }
  if (goal === 'moon') {
    for (let hours = 0; hours < 25; hours += 1) {
      const thrown = aimAtMoon(place, ms + hours * 36e5);
      if (thrown) return { ms: ms + hours * 36e5, ...thrown };
    }
    return null;
  }
  const to = goal === 'sun' ? intoSun : outOfHere;
  for (let minutes = 0; minutes <= 1440; minutes += 10) {
    const then = ms + minutes * 6e4,
      thrown = aimAway(place, then, to(then));
    if (thrown) return { ms: then, ...thrown };
  }
  return null;
}
