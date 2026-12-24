// Two galaxies that meet, worked out star by star.
//
// The stars themselves don't hit each other: there is far too much room between them. What bends their ways is the pull of the two galaxies as a whole, and
// that is all that is worked out here: each star moves by itself through the pull of two masses that swing past each other. Alar and Jüri Toomre found in
// 1972 that this is enough to draw long tails and bridges out of galaxies. What is missing is that the stars also pull on each other, and the gas.
//
// The masses are as in the program JSPAM by J. F. Wallin, A. J. Holincheck and A. Harvey, which was used to find the ways of 62 real pairs, so that what they
// found holds here, too: a halo of dark matter, a disk and a bulge. Lengths, masses and times are in units in which the constant of gravity is 1. How long and
// how heavy those are is another thing for each pair: see meeting() below.
import { TAU, add, clamp, cross, len, lerp, mul, smooth, sub } from './math.js';

// --- How a galaxy pulls ------------------------------------------------------------------------------------------------------------

/** How many steps the table of the pull has, and at which distance its middle is. The same as in gl/collide.js */
export const STEPS = 64,
  HALF = 0.3;
/** How much of the mass of a galaxy lies within each hundredth of the scale length of its disk, up to 20 of them. A unit has ten scale lengths. */
const WITHIN = (() => {
  const all = new Float64Array(2001),
    halo = new Float64Array(2001),
    disk = new Float64Array(2001),
    bulge = new Float64Array(2001);
  for (let i = 1; i <= 2000; i++) {
    const r = i / 100,
      shell = r * r * 0.01;
    halo[i] = halo[i - 1] + (Math.exp(-r * r * 0.01) / (r * r + 1)) * shell;
    disk[i] = disk[i - 1] + (Math.exp(-r) / 2) * shell;
    bulge[i] = bulge[i - 1] + Math.exp(-r * r * 25) * shell;
  }
  // The halo weighs 5.8 times as much as the disk, and the bulge a third of it. Without an end at 20, the halo would be a little heavier.
  const whole = (x => 1 / (1 - Math.sqrt(Math.PI) * x * Math.exp(x * x) * (1 - erf(x))))(0.1) / Math.sqrt(Math.PI) / 5;
  for (let i = 1; i <= 2000; i++) all[i] = (5.8 * whole * halo[i] + disk[i] + bulge[i] / bulge[2000] / 3) / 7.13333;
  return all;
})();
function erf(z) {
  // Abramowitz and Stegun, 7.1.26
  const t = 1 / (1 + 0.3275911 * z);
  return 1 - t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-z * z);
}
/** How strongly a galaxy with a mass of 1 pulls at such a distance. */
function pullOf(r) {
  const x = r * 10;
  if (x >= 20) return WITHIN[2000] / (r * r);
  const i = Math.floor(x * 100),
    mass = lerp(WITHIN[i], WITHIN[Math.min(2000, i + 1)], x * 100 - i);
  return (100 * mass) / (x * x + 0.1 * (0.51 - x));
}
/**
 * The same for our own Galaxy and Andromeda, whose haloes are known better, as far out as they reach: a disk, a bulge, and a halo that gets thinner on the way
 * out as Navarro, Frenk and White found in 1996. Here a unit is 15 kiloparsecs, so the stars around our Galaxy go as fast as they do, 230 kilometers a second.
 */
export function farPull(r) {
  const x = r / 0.19,
    halo = y => Math.log(1 + y) - y / (1 + y),
    mass = 0.07 * (1 - Math.exp(-x) * (1 + x)) + (0.013 * r ** 3) / (r * r + 9e-4) ** 1.5 + 0.917 * Math.min(1, halo(r / 1.2) / halo(12.5));
  return mass / (r * r + 1e-9);
}
/**
 * And how much two such haloes slow each other down, for each unit of speed: Chandrasekhar's law of 1943, with the dark matter as thin as it is so far out.
 * The number that it leaves open is set so that the two merge as fast as in the large calculations by others, see about/collide.js.
 */
export function farDrag(far, speed, [m1, m2]) {
  const r = Math.max(0.03, far),
    y = r / 1.2,
    halo = Math.log(1 + y) - y / (1 + y),
    thin = 0.0252 / (y * (1 + y) ** 2) / Math.max(1, Math.exp((y - 12.5) / 2)),
    around = Math.sqrt(((m1 + m2) / 2) * farPull(r) * r),
    x = Math.max(0.02, speed / around);
  return Math.min(40, (8 * Math.PI * m1 * m2 * Math.min(1, Math.max(0.1, halo / 1.677)) * thin * (erf(x) - ((2 * x) / Math.sqrt(Math.PI)) * Math.exp(-x * x))) / (x * around) ** 3);
}
/** The haloes of real galaxies reach much farther out than in that program. It makes no difference for what they do in passing, but it does for whether they come back. */
export const farther = r => 1 + clamp(r - 1, 0, 2);
/** The same as a table that a graphics card can read: the pull times (r + HALF)², in even steps of r / (r + HALF). */
export const pullTable = (mass = 1, pull = pullOf) =>
  Float32Array.from({ length: STEPS + 1 }, (_, i) => {
    const u = i / STEPS,
      r = u < 1 ? (HALF * u) / (1 - u) : 1e4;
    return mass * pull(r) * (r + HALF) ** 2;
  });
/** And how it is read. */
export function pullAt(table, r) {
  const x = (STEPS * r) / (r + HALF),
    i = Math.min(STEPS - 1, Math.floor(x));
  return lerp(table[i], table[i + 1], x - i) / ((r + HALF) * (r + HALF));
}

// --- The way of the two around each other ------------------------------------------------------------------------------------------

/**
 * Where the middles of both galaxies are at each step. `pair` says where the second one is next to the first, today (at 0), and how it moves: { at, by,
 * mass: [first, second] }, and optionally { pull, later, drag }: the pull of a mass of 1 until today and after it, and how much their haloes slow each other
 * down after today: a number, or a function of the distance, the speed and both masses. From today both are followed back to `from` and on to `until`. The point between them that both circle around stays where it is.
 */
export function wayOf(pair, from, until, step) {
  const { mass, drag = 0, pull = pullOf, later = pull } = pair,
    n0 = Math.ceil(-from / step),
    n1 = Math.ceil(until / step),
    path = new Float64Array(6 * (n0 + n1 + 1)),
    share = [-mass[1] / (mass[0] + mass[1]), mass[0] / (mass[0] + mass[1])];
  // Each feels the pull of the other. The finer the steps, the less it matters how they are made.
  const FINE = 4,
    all = mass[0] + mass[1],
    // As Chandrasekhar found in 1943, the faster it goes, the less it is slowed down.
    dragAt = (r, speed) => (mass[0] * mass[1]) / all / ((r * r + 0.3) * (speed * speed + 0.4)) ** 1.5;
  let closest = { t: 0, r: len(pair.at) };
  for (const way of [-1, 1]) {
    // No lists in here: this goes around a hundred thousand times.
    const h = (step / FINE) * way,
      on = way > 0;
    let [x, y, z] = pair.at,
      [u, v, w] = pair.by;
    const keep = k => path.set([x, y, z, u, v, w], 6 * (n0 + k)),
      push = () => {
        const r = Math.sqrt(x * x + y * y + z * z) + 1e-9,
          speed = Math.sqrt(u * u + v * v + w * w),
          a = (-all * (on ? later : pull)(r)) / r,
          slow = on && drag ? (drag.call ? drag(r, speed, mass) : drag * dragAt(r, speed)) : 0;
        u += (a * x - slow * u) * (h / 2);
        v += (a * y - slow * v) * (h / 2);
        w += (a * z - slow * w) * (h / 2);
      };
    keep(0);
    for (let k = 1; k <= (on ? n1 : n0); k++) {
      for (let j = 0; j < FINE; j++) {
        push();
        x += u * h;
        y += v * h;
        z += w * h;
        push();
      }
      keep(k * way);
      // The first time that they come close: in the past, or if they have never met, in the future.
      const r = Math.sqrt(x * x + y * y + z * z);
      if (r < closest.r && (!on || closest.t === (k - 1) * step)) closest = { t: k * way * step, r };
    }
  }
  const n = n0 + n1;
  return {
    ...{ step, n, today: n0, from: -n0 * step, until: n1 * step, closest, mass },
    /** Where they are at a time: the middle of the first and of the second, and how fast they go. */
    at(t) {
      const x = clamp((t + n0 * step) / step, 0, n),
        i = Math.min(n - 1, Math.floor(x)),
        read = o => [0, 1, 2].map(k => lerp(path[6 * i + o + k], path[6 * i + 6 + o + k], x - i)),
        [apart, by] = [read(0), read(3)];
      return share.map(s => ({ at: mul(apart, s), by: mul(by, s) }));
    },
    /** The middles of both at so many steps after the start: six numbers. */
    step6(i, out, o) {
      const k = 6 * clamp(i, 0, n);
      for (let j = 0; j < 3; j++) {
        out[o + j] = path[k + j] * share[0];
        out[o + 3 + j] = path[k + j] * share[1];
      }
    },
  };
}

/** So many kiloparsecs are a million light-years, and so many million years pass until something that goes a kilometer a second has gone a kiloparsec. */
const KPC = 306.601,
  AGES = 977.8,
  /** How fast the stars go around in our own Galaxy, in kilometers a second. The more light a galaxy has, the faster they are: Tully and Fisher, 1977. */
  AROUND = 225;
/**
 * All that it takes to show a pair: how both pull, their way and what a unit is. `p` is one of the list in about/collide.js. `far` is in millions of
 * light-years and `scale` how many seconds of arc a unit is in our sky, so the unit of length is known. That of the time follows from how fast the stars of
 * the first one go around, which can be told from how much light it gives. After today there is friction: the haloes slow each other down, and that is what
 * makes them merge in the end.
 */
export function meeting(p) {
  const { at, by, mass, wide, lie, begin, light = 1, second = 1, plain = [0, 0], pull = pullOf, later = pull === farPull ? pull : r => pullOf(r) * farther(r), drag = 4, lasts = 16 } = p,
    galaxies = [0, 1].map(g => {
      const table = pullTable(mass[g], pull);
      return { ...{ mass: mass[g], wide: wide[g], lie: lie[g].length === 3 ? across(lie[g]) : lieOf(...lie[g]), plain: plain[g], light: g ? second : 1 }, ...{ table, later: pullTable(mass[g], later), turns: Math.sqrt(pullAt(table, 0.6 * wide[g]) / (0.6 * wide[g])) } };
    }),
    // Close to the middle everything goes faster, and takes finer steps.
    step = Math.min(0.008, ...galaxies.map(g => 0.16 * Math.sqrt(0.05 / pullAt(g.table, 0.05)))),
    way = wayOf({ at, by, mass, pull, later, drag }, begin, lasts, step),
    apart = t => len(sub(...way.at(t).map(g => g.at))),
    kpc = p.kpc ?? (p.far * KPC * p.scale) / 206265,
    around = Math.sqrt(0.6 * wide[0] * pullAt(galaxies[0].table, 0.6 * wide[0])),
    kms = p.kms ?? (AROUND * light ** 0.25) / around,
    // If others have worked out when the two came closest, in millions of years, that is what the time is measured by.
    years = 1e6 * (p.ago ? p.ago / -way.closest.t : (AGES * kpc) / kms);
  // They have merged once they stay together.
  let merged = way.until;
  while (merged > begin && apart(merged) < 0.12 * (wide[0] + wide[1])) merged -= 0.02;
  if (merged > way.until - 0.5) merged = null;
  // After the first meeting they fly apart, until they turn around.
  let farthest = way.closest.t;
  for (let t = farthest; t < (merged ?? way.until); t += 0.05) if (apart(t) > apart(farthest)) farthest = t;
  // As long as they are far from each other, nothing happens to their stars. See make() in gl/collide.js.
  let first = 0;
  while (first < way.n && apart(way.from + first * step) > (p.near ?? 1e9)) first++;
  return { ...{ galaxies, way, step, first, apart, merged, farthest, years, unit: kpc / KPC }, ...{ kpc, kms, until: merged === null ? way.until : Math.min(way.until, merged + (p.stays ?? 2.6)) } };
}

// --- The stars ---------------------------------------------------------------------------------------------------------------------

/** How a disk lies: `tilt` out of the plane of the sky, turned by `turn`, both in degrees, as in the published models. The stars go around `up`. */
export function lieOf(turn, tilt) {
  const [c, s] = [Math.cos((tilt * Math.PI) / 180), Math.sin((tilt * Math.PI) / 180)],
    [d, e] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  return { x: [c * d, c * e, -s], y: [-e, d, 0], up: [s * d, s * e, c] };
}
/** The same for a disk of which we know only what its stars go around: `up`, of length 1. */
export function across(up) {
  const y = mul(cross(Math.abs(up[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], up), 1),
    l = len(y);
  return { x: cross(mul(y, 1 / l), up), y: mul(y, 1 / l), up };
}
/** Numbers that look like chance, but are the same for everybody, so that everybody sees the same stars. */
export function chance(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/**
 * What the light of a galaxy is made of. For each: how many of all stars, how far they stray from the plane, in radians, how much light, and how quickly
 * that gets less toward the rim. Knots are where stars are being born. Dust gives no light, it takes some.
 */
export const KINDS = {
  old: { share: 0.34, stray: 0.045, light: 0.6, short: 4 },
  young: { share: 0.28, stray: 0.012, light: 0.42, short: 2 },
  ball: { share: 0.12, light: 0.3, short: 1 },
  dust: { share: 0.18, stray: 0.009, light: 1, short: 2.7 },
  knots: { share: 0.08, stray: 0.012, light: 1, short: 2 },
};
const ORDER = Object.keys(KINDS);
/**
 * The stars of both galaxies at the start, each going around the middle of its own one: { place, speed, look, parts }. `galaxies` are { mass, wide, lie,
 * table, plain } each: how far it reaches, how it lies, how it pulls, and how much of it is just a ball of old stars, from 0 to 1. `look` has 4 numbers for
 * each star: how far out it began, next to the rim, its kind plus 8 for the second galaxy, a number by chance, and how much light it has. `parts` says where
 * in the list each kind begins. The last number of `place` is where in the disk the star would be after `ahead` if nothing came by, as an angle. That is what
 * the arms are drawn with where the disk has been torn apart, so that they are torn with it.
 */
export function starsOf(galaxies, middles, n, ahead = 0, seed = 7) {
  const place = new Float32Array(4 * n),
    speed = new Float32Array(4 * n),
    look = new Float32Array(4 * n),
    parts = {},
    rnd = chance(seed),
    bell = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(TAU * rnd());
  let i = 0;
  ORDER.forEach((kind, k) => {
    const { share, stray, light, short } = KINDS[kind],
      count = k === ORDER.length - 1 ? n - i : 2 * Math.round((n * share) / 2);
    parts[kind] = i;
    for (let j = 0; j < count; j++, i++) {
      const g = j % 2,
        { wide, lie, table, plain = 0, light: whole = 1 } = galaxies[g],
        round = kind === 'ball',
        // As many far out as close in, but the ones far out are faint. The tails are made of those, and must not fall apart into dots.
        u = rnd(),
        out = round ? 0.012 + (0.55 + 0.45 * plain) * u ** 1.8 : 0.02 + 0.98 * u,
        r = out * wide,
        node = TAU * rnd(),
        tilt = round ? Math.acos(1 - 2 * rnd()) : stray * bell(),
        a = TAU * rnd(),
        e1 = add(mul(lie.x, Math.cos(node)), mul(lie.y, Math.sin(node))),
        e2 = add(mul(add(mul(lie.x, -Math.sin(node)), mul(lie.y, Math.cos(node))), Math.cos(tilt)), mul(lie.up, Math.sin(tilt))),
        v = Math.sqrt(r * pullAt(table, r)),
        warm = round ? 0.25 : kind === 'old' ? 0.07 : 0.02,
        [vr, va] = [v * warm * bell(), v * (1 + 0.5 * warm * bell())],
        { at, by } = middles[g],
        c = Math.cos(a),
        s = Math.sin(a);
      place.set([...[0, 1, 2].map(q => at[q] + r * (c * e1[q] + s * e2[q])), (node + a + (v / r) * ahead) % TAU], 4 * i);
      speed.set([0, 1, 2].map(q => by[q] + (vr * c - va * s) * e1[q] + (vr * s + va * c) * e2[q]), 4 * i);
      const fades = round ? 1.8 * u ** 0.8 * Math.exp(-6.5 * out) * (0.4 + out * 8) : out * short * short * Math.exp(-out * short) * (kind === 'old' ? 1 : smooth(0.03, 0.22, out)),
        much = round ? lerp(light, 1.6, plain) : light * (1 - plain);
      look.set([out, k + 8 * g, rnd(), (whole * wide * wide * much * fades * 2) / count], 4 * i); // all disks shine about equally bright, large or small
    }
  });
  return { place, speed, look, parts, n };
}
/**
 * Move the stars on by so many steps, or back. `place` and `speed` have 4 numbers for each star, of which the first three count. `galaxies` have their
 * tables, `way` is theirs, and `first` the step at which the stars are. gl/collide.js does just the same. `each` is called after every step.
 */
export function moveOn(place, speed, galaxies, way, first, steps, each) {
  // Until today and after it they pull in different ways, see farther() above.
  const { today } = way,
    last = first + steps;
  if ((first < today && last > today) || (first > today && last < today)) {
    moveOn(place, speed, galaxies, way, first, today - first, each);
    return moveOn(place, speed, galaxies, way, today, last - today, each);
  }
  const n = place.length / 4,
    tables = galaxies.map(g => (Math.max(first, last) > today ? g.later : g.table)),
    back = steps < 0 ? -1 : 1,
    h = way.step * back,
    c = new Float64Array(6),
    pull = new Float64Array(3 * n);
  const pulls = () => {
    pull.fill(0);
    for (let g = 0; g < 2; g++) {
      const table = tables[g],
        [cx, cy, cz] = c.subarray(3 * g, 3 * g + 3);
      for (let i = 0, j = 0; i < n; i++, j += 3) {
        const x = place[4 * i] - cx,
          y = place[4 * i + 1] - cy,
          z = place[4 * i + 2] - cz,
          r = Math.sqrt(x * x + y * y + z * z) + 1e-6,
          far = r + HALF,
          at = (STEPS * r) / far,
          k = at | 0,
          much = (table[k] + (table[k + 1] - table[k]) * (at - k)) / (far * far * r);
        pull[j] -= much * x;
        pull[j + 1] -= much * y;
        pull[j + 2] -= much * z;
      }
    }
  };
  const push = by => {
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) speed[4 * i + k] += pull[3 * i + k] * by;
  };
  way.step6(first, c, 0);
  pulls();
  push(h / 2);
  for (let s = 1; s <= Math.abs(steps); s++) {
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) place[4 * i + k] += speed[4 * i + k] * h;
    way.step6(first + s * back, c, 0);
    pulls();
    push(s === Math.abs(steps) ? h / 2 : h);
    each?.(first + s * back);
  }
}
/**
 * The way of a single star that goes around in the disk of the first galaxy: so far out, and at such an angle when `it` begins to be worked out, at step
 * `first`. `it` is from meeting(). Three numbers for each step from there on.
 */
export function wayOfStar({ galaxies, way, first }, out, angle) {
  const [{ lie, table }] = galaxies,
    [{ at, by }] = way.at(way.from + first * way.step),
    [c, s, v] = [Math.cos(angle), Math.sin(angle), Math.sqrt(out * pullAt(table, out))],
    place = Float64Array.from([...[0, 1, 2].map(k => at[k] + out * (c * lie.x[k] + s * lie.y[k])), 0]),
    speed = Float64Array.from([...[0, 1, 2].map(k => by[k] + v * (c * lie.y[k] - s * lie.x[k])), 0]),
    all = new Float32Array(3 * (way.n - first + 1));
  all.set(place.subarray(0, 3));
  moveOn(place, speed, galaxies, way, first, way.n - first, i => all.set(place.subarray(0, 3), 3 * (i - first)));
  return all;
}

// --- Two of your own ---------------------------------------------------------------------------------------------------------------

/**
 * What a visitor can choose: how heavy the second one is, how close it comes, and which way both turn, as the tilt of their disks out of the plane in which
 * they fly. Each has a word for the address. Toomre and Toomre found in 1972 that this last thing makes the greatest difference.
 */
export const CHOICES = {
  size: { equal: { mass: 1, wide: 0.75 }, half: { mass: 0.5, wide: 0.55 }, small: { mass: 0.16, wide: 0.32 } },
  close: { through: 0.1, near: 0.5, far: 1.05 },
  spin: { along: [20, -25], against: [165, 200], mixed: [20, 200] },
};
/** The one that is behind such an address, "equal-near-along", or null. */
export function ownPair(words) {
  const chosen = words.split('-'),
    lists = Object.values(CHOICES);
  if (chosen.length !== lists.length || !lists.every((list, i) => Object.hasOwn(list, chosen[i]))) return null;
  const [second, by, tilts] = lists.map((list, i) => list[chosen[i]]);
  // At 0 they are as close as they get. They come from so far away that they were nearly at rest there, so the pull has made them as fast as they are.
  let fall = pullOf(2) * 2;
  for (let r = 1.99; r > by; r -= 0.02) fall += pullOf(r) * 0.02;
  const fast = Math.sqrt(1.94 * (1 + second.mass) * fall);
  return {
    ...{ at: [by, 0, 0], by: [0, fast, 0], mass: [1, second.mass], wide: [0.75, second.wide], lie: [[35, tilts[0]], [100, tilts[1]]] },
    ...{ begin: -3.2, lasts: 22, kpc: 28, kms: 190, arms: [1, 3], light: 1.4, drag: 4 },
  };
}
