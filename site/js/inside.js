// The inside of the Earth, and how the waves of an earthquake cross it.
//
// How fast waves go at each depth is known from a century of earthquakes: this is the model called IASP91 (Kennett and Engdahl, 1991).
// A wave bends wherever its speed changes, the way light does in glass. So we send out rays from an earthquake in every direction, follow
// them, and write down when they pass each depth. ObsPy's TauP does the same, and test/quakes.test.js compares the two.
import { RAD, DEG, clamp, lerp } from './math.js';

/** The Earth as seismologists take it: a ball of this many km. */
const R = 6371;
/** How far from the middle its core reaches, and the solid ball inside that, in radii of the Earth. */
export const CORE = 1 - 2889 / R,
  INNER_CORE = 1 - 5153.9 / R;
/** How deep each layer of the model reaches, and how fast P and S waves are in it, in km a second: a sum of powers of r / R. */
const LAYERS = [
  [20, [5.8], [3.36]],
  [35, [6.5], [3.75]],
  [120, [8.78541, -0.74953], [6.706231, -2.248585]],
  [210, [25.41389, -17.69722], [5.7502, -1.2742]],
  [410, [30.78765, -23.25415], [15.24213, -11.08552]],
  [660, [29.38896, -21.40656], [17.70732, -13.50652]],
  [760, [25.96984, -16.93412], [20.7689, -16.53147]],
  [2740, [25.1486, -41.1538, 51.9932, -26.6083], [12.9303, -21.259, 27.8988, -14.108]],
  [2889, [14.4947, -1.47089], [8.16616, -1.58206]],
  [5153.9, [10.03904, 3.75665, -13.67046]], // liquid, and S waves can't cross a liquid
  [R, [11.24094, 0, -4.09689]],
];
/** What is left of a wave past the edge of the core, and past that of the inner core. */
const LEFT = [1, 0.8, 0.35];

/** The table of when waves pass: this many depths, evenly from the middle to the ground, and this many directions, half a degree apart. */
export const DEPTHS = 129,
  ANGLES = 361;
const RAYS = 1000,
  STEP = 2 * DEG, // radians to steps of the table
  AROUND = 2 * (ANGLES - 1);

/** Thin shells from the ground down, with an edge at every depth of the table and of the model, and where the earthquake is. */
function shellsFor(wave, source) {
  const shells = [];
  let top = R;
  for (const [deep, ...speeds] of LAYERS) {
    const speed = speeds[wave],
      foot = R - deep;
    if (!speed) break;
    const at = r => speed.reduceRight((sum, k) => sum * (r / R) + k, 0),
      edges = [foot, source, ...Array.from({ length: DEPTHS }, (_, i) => (i * R) / (DEPTHS - 1))];
    for (const r of new Set(edges.filter(r => r >= foot && r < top).sort((a, b) => b - a))) {
      const v1 = at(top),
        v2 = at(r),
        power = r ? Math.log(v1 / v2) / Math.log(top / r) : 0, // in a thin shell speed goes by a power of r, and then the sums in `follow` are exact
        row = (top / R) * (DEPTHS - 1);
      shells.push({
        top,
        e1: top / v1,
        e2: r / v2,
        k: 1 / (1 - power),
        zone: deep <= 2889 ? 0 : deep < R ? 1 : 2,
        row: Math.abs(row - Math.round(row)) < 1e-6 ? Math.round(row) : -1, // of the table, if its top is one of those depths
      });
      top = r;
    }
  }
  return shells;
}
/**
 * One ray, by the number that stays the same all along it: `p`, the radius over the speed where it runs level. `far` and `late` are how
 * far around it is and when, at the top of each shell, had it come down from the ground. `turn` is the same for where it turns back up.
 */
function follow(shells, p) {
  const far = new Float64Array(shells.length + 1).fill(NaN),
    late = new Float64Array(shells.length + 1).fill(NaN);
  far[0] = late[0] = 0;
  for (let i = 0; i < shells.length; i++) {
    const { e1, e2, k, zone } = shells[i];
    if (p >= e1) return { far, late, turn: [far[i], late[i]], zone }; // too level to get in
    const a = Math.acos(p / e1),
      t = Math.sqrt(e1 * e1 - p * p);
    if (p >= e2) return { far, late, turn: [far[i] + k * a, late[i] + k * t], zone };
    far[i + 1] = far[i] + k * (a - Math.acos(p / e2));
    late[i + 1] = late[i] + k * (t - Math.sqrt(e2 * e2 - p * p));
  }
  return { far, late, turn: null, zone: -1 }; // the core has stopped it
}

/**
 * When the first waves of an earthquake pass every depth and direction, in seconds, and how strong they are there, from 0 to 1. There are
 * two such tables: for those that come straight, and for those that bounced off the core.
 */
function trace(wave, depth) {
  const source = R - depth,
    shells = shellsFor(wave, source),
    from = shells.findIndex(s => s.top === source), // the shell just below it
    core = shells.findIndex(s => s.zone > 0),
    wall = core < 0 ? shells.length : core,
    table = () => ({ time: new Float32Array(DEPTHS * ANGLES).fill(Infinity), power: new Float32Array(DEPTHS * ANGLES) }),
    [straight, bounced] = [table(), table()],
    level = Math.max(shells[from].e1, from ? shells[from - 1].e2 : 0); // for a ray that starts out sideways

  /** Between two neighboring rays, waves pass at every moment in between. Angles past the far side of the Earth are on their way back. */
  function fill({ time, power }, row, a, t, b, u, left) {
    if (a > b) [a, b, t, u] = [b, a, u, t];
    a *= STEP;
    b *= STEP;
    for (let j = Math.ceil(a); j <= b; j++) {
      const i = ((j % AROUND) + AROUND) % AROUND,
        o = row * ANGLES + (i < ANGLES ? i : AROUND - i),
        s = b > a ? t + ((u - t) * (j - a)) / (b - a) : t;
      if (s < time[o]) time[o] = s;
      if (left > power[o]) power[o] = left;
    }
  }
  let last = null;
  for (let n = 0; n <= RAYS; n++) {
    const ray = follow(shells, level * Math.sin((n / (RAYS + 0.01)) ** 1.6 * 90 * RAD)), // the first goes straight down, and more of them near it
      { far, late, turn, zone } = ray,
      [away, when] = [far[from], late[from]]; // from the ground down to the earthquake
    ray.low = shells.findLastIndex((s, m) => s.row >= 0 && m >= from && far[m] === far[m]);
    if (last) {
      const [away2, when2] = [last.far[from], last.late[from]],
        near = Math.abs(far[wall] - last.far[wall]) >= 0, // both got to the core
        together = turn && last.turn && zone === last.zone && Math.abs(turn[0] - last.turn[0]) < 0.25; // if not, they went different ways
      for (let m = 0; m < shells.length; m++) {
        const { row } = shells[m],
          [a, t, b, u] = [far[m], late[m], last.far[m], last.late[m]];
        if (row < 0 || !(a + b >= 0)) continue;
        if (m >= from) fill(straight, row, a - away, t - when, b - away2, u - when2, LEFT[shells[m].zone]);
        else fill(straight, row, away - a, when - t, away2 - b, when2 - u, 1);
        if (together) fill(straight, row, 2 * turn[0] - away - a, 2 * turn[1] - when - t, 2 * last.turn[0] - away2 - b, 2 * last.turn[1] - when2 - u, LEFT[zone]);
        if (near && m < wall)
          fill(bounced, row, 2 * far[wall] - away - a, 2 * late[wall] - when - t, 2 * last.far[wall] - away2 - b, 2 * last.late[wall] - when2 - u, 1);
      }
      if (last.turn && last.low > from && last.low !== ray.low) {
        // It was the last to get this deep, and runs almost level here. Close the gap between its way down and its way up.
        const [a, t] = [last.turn[0] - last.far[last.low], last.turn[1] - last.late[last.low]],
          [b, u] = [last.turn[0] - away2, last.turn[1] - when2];
        fill(straight, shells[last.low].row, b - a, u - t, b + a, u + t, LEFT[last.zone]);
      }
    }
    last = ray;
  }
  [straight, bounced].forEach(mend);
  return { straight, bounced };
}
/** Carry the times on into the shadows, so that blending there does no harm, and give those soft edges. */
function mend({ time, power }) {
  for (let row = 1; row < DEPTHS; row++) {
    const at = row * ANGLES,
      lit = power.slice(at, at + ANGLES),
      known = lit.reduce((list, p, i) => (p ? [...list, i] : list), []);
    if (!known.length) time.fill(1e4, at, at + ANGLES);
    for (let i = 0, k = 0; i < ANGLES && known.length; i++) {
      while (k < known.length - 1 && known[k + 1] <= i) k++;
      const [a, b] = [known[k], known[Math.min(k + 1, known.length - 1)]];
      if (!lit[i]) time[at + i] = i < a || a === b ? time[at + a] : lerp(time[at + a], time[at + b], (i - a) / (b - a));
      let sum = 0;
      for (let j = -3; j <= 3; j++) sum += lit[clamp(i + j, 0, ANGLES - 1)];
      power[at + i] = sum / 7;
    }
  }
  // In the very middle, all directions are one.
  time.fill(time[ANGLES], 0, ANGLES);
  power.fill(power[ANGLES], 0, ANGLES);
}

let known = {};
/** The tables for an earthquake this many km down: { p, s }. Working them out takes a moment, so the last ones are kept. */
export function wavesFrom(depth) {
  const from = clamp(Math.round(depth / 5) * 5, 0, 750);
  if (known.from !== from) known = { from, p: trace(0, from), s: trace(1, from) };
  return known;
}
/** How many seconds after an earthquake its P or S waves reach a place that many degrees away. Null where the core keeps them away. */
export function arrival(wave, degrees, depth) {
  const { time, power } = wavesFrom(depth)[wave].straight,
    x = clamp(degrees, 0, 180) * 2,
    i = Math.min(ANGLES - 2, Math.floor(x)),
    o = (DEPTHS - 1) * ANGLES + i;
  return lerp(power[o], power[o + 1], x - i) > (degrees < 143 ? 0.5 : 0) ? lerp(time[o], time[o + 1], x - i) : null;
}
