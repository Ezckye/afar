// The camera that follows a snowball on its way, and how fast the film of it runs. Close to the ground it stays close, and out in the dark it backs off, so that
// there is always a world in the picture, and the ball always crosses it at the same speed. toss.js knows where the ball is.
import { EARTH_R, ECLIPTIC_UP, MOON_R, SUN_R, bodyTurn } from './astro.js';
import { DEG, RAD, add, angle, apply, clamp, cross, dot, len, lerp, mix, mul, smooth, spin, sub, transpose, unit } from './math.js';
import { fromEarth, fromSun, heightAt, moonAt } from './toss.js';

/** The camera is so many times as far from the ball as that is from the nearest world, */
const BACK = 3.2,
  /** but never closer than to one so many km above the ground of each. */
  LEAST = { earth: 420, moon: 520, sun: 5e5 },
  /** How far the ball gets in a second, as an angle seen from the camera. */
  PACE = 0.27,
  /** And how fast the camera may back off or come closer: by a factor of e in so much of a second. */
  ZOOM = 1.7,
  /** The film is never shorter or longer than this, in seconds. */
  SHORT = 6,
  LONG = 24;

/** Moments to look at, closer together where more happens: { t, e, m, s } with the places as seen from the Earth, the Moon and the Sun. */
function momentsOf(path) {
  const { steps, near, seconds, sun, ms } = path,
    list = [],
    look = t => {
      const e = fromEarth(path, t),
        s = fromSun(path, t);
      list.push({ t, e, s, m: sub(e, moonAt(ms + t * 1000)), high: heightAt(path, t) });
    };
  for (let i = 0; i < steps.length - 1; i++) for (let n = 0; n < 3; n++) look(lerp(steps[i].t, steps[i + 1].t, n / 3));
  look(near);
  if (sun) {
    // On the way out it still is next to the Earth for a while, and at the other end the Sun comes up fast.
    const rest = seconds - near;
    for (let i = 1; i <= 60; i++) look(near + Math.min(rest * 0.08, near) * (i / 60) ** 2);
    const from = list.at(-1).t,
      ends = path.kind === 'sun';
    for (let i = 1; i <= 160; i++) look(ends ? seconds - (seconds - from) * (1 - i / 160) ** 1.8 : from + (seconds - from) * (i / 160) ** (path.kind === 'out' ? 2 : 1));
  }
  return list;
}

/** A frame to count angles from: `z` is up, and `x` points back from where it is going, turned by `side` degrees. */
function frameOf(ahead, z, side) {
  const y = unit(cross(z, ahead)), // level, to the left of the way
    h = cross(y, z),
    [c, s] = [Math.cos(side * RAD), Math.sin(side * RAD)];
  // Turned about z: what points back is -h, and a quarter turn from that is -y.
  return { x: add(mul(h, -c), mul(y, -s)), y: add(mul(h, s), mul(y, -c)), z };
}
/** From one frame to another, `share` of the way. `about` says which way around, if that is more or less half a turn. */
export function frameBetween(a, b, share, about) {
  if (share <= 0) return a;
  if (share >= 1) return b;
  // The turn that takes a to b, as a quaternion.
  const m = [0, 1, 2].map(i => [0, 1, 2].map(k => b.x[i] * a.x[k] + b.y[i] * a.y[k] + b.z[i] * a.z[k])),
    whole = m[0][0] + m[1][1] + m[2][2],
    squares = [1 + whole, 1 + 2 * m[0][0] - whole, 1 + 2 * m[1][1] - whole, 1 + 2 * m[2][2] - whole],
    i = squares.indexOf(Math.max(...squares)),
    rows = [
      [squares[0], m[2][1] - m[1][2], m[0][2] - m[2][0], m[1][0] - m[0][1]],
      [m[2][1] - m[1][2], squares[1], m[0][1] + m[1][0], m[0][2] + m[2][0]],
      [m[0][2] - m[2][0], m[0][1] + m[1][0], squares[2], m[1][2] + m[2][1]],
      [m[1][0] - m[0][1], m[0][2] + m[2][0], m[1][2] + m[2][1], squares[3]],
    ][i];
  let q = rows.map(v => v / (2 * Math.sqrt(squares[i])));
  if (about ? dot(q.slice(1), about) < 0 : q[0] < 0) q = q.map(v => -v);
  const axis = q.slice(1),
    much = Math.hypot(...axis);
  if (much < 1e-9) return b;
  const turn = 2 * Math.atan2(much, q[0]) * share,
    k = mul(axis, 1 / much),
    [x, z] = [spin(a.x, k, turn), spin(a.z, k, turn)];
  return { x, y: cross(z, x), z };
}

/**
 * How to film a throw. `from` is how far away the camera is when the ball leaves, `gap` how much ground should be in the picture at the end, in km, and `aspect` the
 * width of the picture over its height. Gives { seconds, distAt(t), axesAt(t), paceAt(t), doneAt(t), timeAt(done), lowAt(t) }, for moments counted from the throw.
 */
export function chase(path, { from = 2400, gap = 0, aspect = 1.6 } = {}) {
  const list = momentsOf(path),
    { kind, near, az, sun } = path,
    n = list.length,
    /** On a narrow picture there is less room for two worlds side by side. */
    beside = clamp(1.35 / aspect, 1, 2.6),
    ends = kind === 'round' || kind === 'lands' ? Math.max(LEAST.earth, gap * 0.8) : LEAST.earth;
  let gone = 0;
  list.forEach((l, i) => (l.gone = gone += i ? len(sub(l.e, list[i - 1].e)) : 0));
  const homeward = list.findLast(l => l.t <= near).gone;
  for (const l of list) {
    // What is there to see from here: how far away each world is, and how much it matters.
    const share = clamp(l.gone / homeward),
      room = lerp(Math.max(LEAST.earth, from / BACK), LEAST.earth, smooth(0.04, 0.55, share)) + (ends - LEAST.earth) * smooth(0.45, 0.95, share),
      worlds = [
        [Math.max(0, l.high) + room, l.e, EARTH_R],
        [Math.max(0, len(l.m) - MOON_R) + LEAST.moon, l.m, MOON_R],
        [Math.max(0, len(l.s) - SUN_R) + LEAST.sun, l.s, SUN_R],
      ];
    if (sun || kind !== 'moon') worlds.splice(1, 1); // the Moon only matters to what hits it
    if (!sun) worlds.splice(1 + (kind === 'moon'), 1);
    const weight = worlds.map(([d]) => d ** -4),
      all = weight.reduce((a, b) => a + b);
    l.far = BACK * all ** -0.25; // as far as the nearest one, and halfway between two a little less
    l.weight = weight.map(w => w / all);
    l.worlds = worlds;
  }
  if (sun) {
    // Whoever goes around the Sun is best seen with all of the way.
    const wide = kind === 'circles' ? 2.5 * path.highest : 0;
    for (const l of list) {
      const out = smooth(near * 0.6, near + (path.seconds - near) * (kind === 'circles' ? 0.22 : 0.05), l.t);
      if (wide) l.far = Math.exp(lerp(Math.log(l.far), Math.log(Math.max(wide, l.far)), out));
      l.far *= lerp(1, beside, out);
      // The Sun only comes to the middle as fast as we back off, so that the ball doesn't leave the picture meanwhile.
      l.centred = wide && Math.min(1, (0.4 * out ** 0.7 * l.far) / len(l.s));
    }
  }
  // How long each part of the way takes on the film.
  let film = 0;
  for (let i = 0; i < n; i++) {
    const l = list[i],
      was = list[i - 1];
    if (was) {
      const way = l.worlds.reduce((sum, [, p], k) => sum + l.weight[k] * len(sub(p, was.worlds[k][1])), 0);
      film += Math.hypot(way / (PACE * Math.sqrt(l.far * was.far)), Math.log(l.far / was.far) / ZOOM);
    }
    l.film = film;
  }
  const seconds = clamp(film, SHORT, LONG);
  for (const l of list) l.film *= seconds / film;

  // Which way is up. That is away from the Earth, and then away from where it comes down.
  const turned = (l, k) => {
      const z = unit(l.e),
        across = unit(sub(path.normal, mul(z, dot(path.normal, z))));
      return frameOf(cross(across, z), z, k);
    },
    middle = list[Math.floor(n / 2)],
    onMoon = l => {
      const z = unit(l.m),
        across = unit(sub(path.normal, mul(z, dot(path.normal, z))));
      return frameOf(cross(across, z), z, az);
    };
  let about = null;
  if (kind === 'moon') {
    // Halfway there, the Earth is on one side and the Moon on the other. It is half a turn from one up to the other, so take the shorter way around.
    const z = unit(middle.e),
      to = unit(middle.m);
    about = dot(cross(z, to), path.normal) >= 0 ? path.normal : mul(path.normal, -1);
    for (const l of list) l.far *= lerp(1, beside, Math.sin(Math.PI * smooth(0.2, 0.8, l.film / seconds)) ** 2);
  }
  const level = v => unit(sub(v, mul(ECLIPTIC_UP, dot(v, ECLIPTIC_UP)))),
    leaves = sun && list.find(l => l.t >= near),
    ahead = sun && (kind === 'circles' ? level(sub(list[list.indexOf(leaves) + 1].s, leaves.s)) : level(mul(leaves.s, kind === 'out' ? 1 : -1))),
    overhead = sun && frameOf(ahead, ECLIPTIC_UP, az),
    onSun = l => frameOf(ECLIPTIC_UP, unit(l.s), az);

  /** Which two of them a moment lies between, and how far along. */
  const between = (value, of) => {
      let [low, high] = [0, n - 1];
      if (value >= of(list[high])) return [list[high - 1], list[high], 1];
      while (high - low > 1) {
        const i = (low + high) >> 1;
        if (of(list[i]) > value) high = i;
        else low = i;
      }
      const [a, b] = [list[low], list[high]];
      return [a, b, clamp((value - of(a)) / (of(b) - of(a) || 1))];
    },
    timeOf = l => l.t,
    filmOf = l => l.film;
  return {
    seconds,
    distAt(t) {
      const [a, b, x] = between(t, timeOf);
      return Math.exp(lerp(Math.log(a.far), Math.log(b.far), x));
    },
    /** How many seconds go by in one second of the film. */
    paceAt(t) {
      const [a, b] = between(t, timeOf);
      return (b.t - a.t) / Math.max(1e-6, b.film - a.film);
    },
    /** How much of the film is over at a moment, from 0 to 1, and the other way around. */
    doneAt(t) {
      const [a, b, x] = between(t, timeOf);
      return lerp(a.film, b.film, x) / seconds;
    },
    timeAt(done) {
      const [a, b, x] = between(done * seconds, filmOf);
      return lerp(a.t, b.t, x);
    },
    axesAt(t) {
      const l = { e: fromEarth(path, t), s: fromSun(path, t) },
        done = this.doneAt(t);
      if (kind === 'moon') {
        l.m = sub(l.e, moonAt(path.ms + t * 1000));
        return frameBetween(turned(l, az), onMoon(l), smooth(0.2, 0.8, done), about);
      }
      if (!sun) return turned(l, az);
      const out = this.doneAt(near),
        leaving = frameBetween(turned(l, az), overhead, smooth(out * 0.45, Math.min(0.95, out * 1.35), done));
      return kind === 'sun' ? frameBetween(leaving, onSun(l), smooth(lerp(out, 1, 0.35), 0.93, done)) : leaving;
    },
    /** How much the camera looks at the Sun instead of the ball, from 0 to 1. */
    centredAt(t) {
      const [a, b, x] = between(t, timeOf);
      return lerp(a.centred || 0, b.centred || 0, x);
    },
    /** How low the camera can go around the ball without touching the ground, in degrees, from so far away. */
    lowAt(t, far = this.distAt(t)) {
      const [a, b, x] = between(t, timeOf);
      return Math.max(...a.worlds.map(([, p, r], i) => lowest(mix(p, b.worlds[i][1], x), r * 1.012, far)));
    },
  };
}
/** From how far below the ball one can look at it, in degrees, before the ground of a world comes in between. `p` is the way from the middle of that to the ball. */
function lowest(p, r, far) {
  const d = len(p);
  return Math.asin(clamp((r * r - d * d - far * far) / (2 * d * far), -0.97, 0.97)) * DEG;
}
/** A throw that is over soon is drawn as whoever stands on the turning Earth would see it, from the city to where it comes down. All others go by the stars. */
const byGround = ({ kind, seconds, top }) => (kind === 'lands' || kind === 'round') && seconds < 8 * 3600 && top < 6e4;
/**
 * Points to draw the way through: { grounded, points }, each { t, s, film } with the place as seen from the Sun, and either `own`, which turns with the Earth, or
 * `e`, as seen from the middle of that. `film` says how much of the film is over then, in seconds, if there is one.
 */
export function traceOf(path, film = null) {
  const { steps, near, seconds, sun, ms } = path,
    grounded = byGround(path),
    points = [],
    look = t => {
      const e = fromEarth(path, t);
      points.push({ t, e, s: fromSun(path, t), film: film && film.doneAt(t) * film.seconds, own: grounded && apply(transpose(bodyTurn('earth', ms + t * 1000)), e) });
    };
  for (let i = 0; i < steps.length - 1; i++) {
    const [a, b] = [steps[i], steps[i + 1]],
      n = clamp(Math.ceil(angle(a.p, b.p) / 0.02), 1, 12);
    for (let k = 0; k < n; k++) look(lerp(a.t, b.t, k / n));
  }
  look(near);
  if (sun) {
    const from = film ? film.doneAt(near) : 0;
    for (let i = 1; i <= 240; i++) look(film ? film.timeAt(lerp(from, 1, i / 240)) : lerp(near, seconds, (i / 240) ** 1.6));
  }
  return { grounded, points };
}
/** How far to turn from one bearing to another, from -180 to 180 degrees. */
export const apartBy = (a, b) => ((((a - b + 180) % 360) + 360) % 360) - 180;
/** From which side to film: the camera goes around the ball by so many degrees until it sees the way from the side, by the shorter way. */
export function sideFor(lon, az, wide = 68) {
  const now = lon + az;
  return [wide, -wide].map(to => apartBy(to, now)).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
}
