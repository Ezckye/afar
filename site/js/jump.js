// The same jump on other worlds: how fast your legs would send you off there, how high that takes you, and when you are down again. And how to
// measure a jump with a phone.

/** The pull between two kilograms a meter apart, and what we are used to on the Earth. */
const G = 6.6743e-11;
export const AT_HOME = 9.81;

// --- The worlds ----------------------------------------------------------------------------------------------------------------------

/**
 * Those that one can jump on here: how large they are, in meters, and how strongly they pull, as their mass times G. Planets and moons are from
 * JPL's tables, the small ones from data/small.json. A test keeps the two together.
 */
const of = (key, name, km, pull) => ({ key, name, r: km * 1000, pull }),
  weighs = kg => kg * G;
export const WORLDS = [
  of('earth', 'Earth', 6371.0084, AT_HOME * 6371008.4 ** 2),
  of('mars', 'Mars', 3389.5, weighs(0.641691e24)),
  of('moon', 'Moon', 1737.4, 4902.8e9),
  of('titan', 'Titan', 2574.76, 8978.1371e9),
  of('pluto', 'Pluto', 1188.3, weighs(0.0130246e24)),
  of('ceres', 'Ceres', 469.72, weighs(9.38359e20)),
  of('enceladus', 'Enceladus', 252.1, 7.21037e9),
  of('phobos', 'Phobos', 11.077, weighs(1.06373e16)),
  of('deimos', 'Deimos', 6.272, weighs(1.441e15)),
  of('67p', '67P', 1.6496, weighs(9.982e12)),
  of('bennu', 'Bennu', 0.24504, weighs(7.3304e10)),
];
/** Others for the table, where nobody stands in our picture. */
export const MORE = [
  of('mercury', 'Mercury', 2439.4, weighs(0.330103e24)),
  of('venus', 'Venus', 6051.8, weighs(4.86731e24)),
  of('io', 'Io', 1821.49, 5959.91547e9),
  of('europa', 'Europa', 1560.8, 3202.7121e9),
  of('ganymede', 'Ganymede', 2631.2, 9887.83275e9),
  of('callisto', 'Callisto', 2410.3, 7179.2834e9),
  of('triton', 'Triton', 1352.6, 1428.49546e9),
  of('charon', 'Charon', 606, 106.1e9),
  of('vesta', 'Vesta', 261.62, weighs(2.59028e20)),
  of('mimas', 'Mimas', 198.2, 2.50349e9),
  of('eros', 'Eros', 8.4267, weighs(6.6864e15)),
];
export const worldOf = key => WORLDS.find(w => w.key === key) ?? MORE.find(w => w.key === key);
/** The six that stand side by side, in the order in which one is down again. */
export const SIX = ['earth', 'mars', 'moon', 'ceres', 'phobos', 'bennu'];
/** How strongly one pulls on what stands on it, in meters per second squared, and how fast one has to be to leave it for good. */
export const pullOn = w => w.pull / w.r ** 2;
export const farewell = w => Math.sqrt((2 * w.pull) / w.r);

// --- The jump ------------------------------------------------------------------------------------------------------------------------

/** For how many meters the legs push, and how much force they lose as they get faster, in newtons for each kilogram and meter per second. */
const PUSH = 0.35,
  LOSS = 10;
/**
 * How fast somebody leaves the ground where everything falls with `g`, who gets `high` meters up on the Earth. There, much of what legs can do goes
 * into holding us up. Where we weigh less, more of it is left to push us off. But legs lose force when they have to stretch faster, so it is not
 * all won. That is the usual model of a jump, by Samozino and others, 2012, with values from people who were measured.
 */
export function pushOff(high, g = AT_HOME) {
  const lost = (LOSS * PUSH) / 2,
    home = Math.sqrt(2 * AT_HOME * high),
    force = AT_HOME + (home ** 2 / 2 + lost * home) / PUSH;
  return Math.max(0, Math.sqrt(Math.max(0, lost ** 2 + 2 * PUSH * (force - g))) - lost);
}
/**
 * Straight up with so many meters per second, and what comes of it: how high it goes, when it is down again, and `at`, how high it is after so many
 * seconds. What gets away never comes down, and then both are Infinity. The pull gets weaker on the way up, which matters on the small ones.
 */
export function flight(w, speed) {
  const g = pullOn(w),
    flat = speed ** 2 / (2 * g);
  if (flat < w.r * 1e-5) {
    const seconds = (2 * speed) / g;
    return { speed, high: flat, seconds, at: t => (t <= 0 || t >= seconds ? 0 : t * (speed - (g * t) / 2)) };
  }
  // Up and down again is a very thin ellipse, and up for good is a very thin hyperbola. `half` is half as long as it is, and `turn` goes along it.
  const left = w.pull / w.r - speed ** 2 / 2,
    away = left <= 0,
    half = w.pull / (2 * Math.max(Math.abs(left), 1e-12)),
    pace = Math.sqrt(half ** 3 / w.pull),
    from = away ? Math.acosh(1 + w.r / half) : Math.acos(Math.max(-1, 1 - w.r / half)),
    time = turn => pace * (away ? Math.sinh(turn) - turn - Math.sinh(from) + from : turn - Math.sin(turn) - from + Math.sin(from)),
    until = 2 * Math.PI - from,
    seconds = away ? Infinity : time(until);
  return {
    speed,
    high: away ? Infinity : 2 * half - w.r,
    seconds,
    at(t) {
      if (t <= 0 || t >= seconds) return 0;
      let [lo, hi] = [from, away ? from + 1 : until];
      if (away) while (time(hi) < t) hi = from + (hi - from) * 2;
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        if (time(mid) < t) lo = mid;
        else hi = mid;
      }
      return Math.max(0, half * (away ? Math.cosh(lo) - 1 : 1 - Math.cos(lo)) - w.r);
    },
  };
}
/** The jump of somebody who gets `high` meters up on the Earth, somewhere else. */
export const jumpOn = (w, high) => flight(w, pushOff(high, pullOn(w)));
/** From how high one would have to step down on the Earth to land as hard. */
export const asFrom = speed => speed ** 2 / (2 * AT_HOME);

// --- Time ----------------------------------------------------------------------------------------------------------------------------

/** So many seconds of the film are real time. After that it goes faster and faster, because somebody has to come down after 23 minutes. */
export const REAL = 5;
/** From seconds of the film since the jump to seconds that have gone by, and back. */
export const gone = film => (film <= REAL ? film : REAL * Math.exp((film - REAL) / 5 + ((film - REAL) / 9.5) ** 2));
export function filmAt(seconds) {
  if (seconds <= REAL) return seconds;
  const a = 1 / 9.5 ** 2,
    b = 1 / 5;
  return REAL + (Math.sqrt(b * b + 4 * a * Math.log(seconds / REAL)) - b) / (2 * a);
}

// --- Measuring one with a phone --------------------------------------------------------------------------------------------------------

/** Somebody stands still if the readings of this many seconds differ by no more than so much, in meters per second squared. */
const CALM = 0.7,
  STEADY = 0.45;
/**
 * A phone tells sixty times a second how it is pushed, along its own three axes: [seconds, x, y, z], with gravity in it. Standing still, that is
 * just the push of the ground, and it tells which way is up. Whether a phone counts that push as plus or minus differs, and doesn't matter here.
 */
export function standing(list) {
  const end = list.at(-1)?.[0],
    last = list.filter(r => r[0] > end - CALM);
  if (last.length < 20 || end - list[0][0] < CALM) return null;
  const mean = [1, 2, 3].map(i => last.reduce((s, r) => s + r[i], 0) / last.length),
    off = Math.sqrt(last.reduce((s, r) => s + (r[1] - mean[0]) ** 2 + (r[2] - mean[1]) ** 2 + (r[3] - mean[2]) ** 2, 0) / last.length),
    weight = Math.hypot(...mean);
  return off < STEADY && weight > 8.5 && weight < 11 ? { up: mean.map(x => x / weight), weight } : null;
}
/** Longer than this in the air is more than people can do. Then somebody has thrown the phone. */
const THROWN = 1.02;
/**
 * The jump in a list of readings, or null as long as there is none: how long it lasted, and how high it went on the Earth.
 *
 * The easy way would be to look for the time in which nothing pushes the phone. But hands and arms go on moving after the feet have left the ground,
 * and then that finds less than half of it. So we look for the two edges: the push that ends all at once, and the hard landing.
 */
export function readJump(list, { up, weight }) {
  const push = list.map(r => r[1] * up[0] + r[2] * up[1] + r[3] * up[2] - weight),
    time = i => list[i][0],
    /** When it goes through a value on the way from one reading to the next. */
    between = (i, value) => time(i) + ((time(i + 1) - time(i)) * (value - push[i])) / (push[i + 1] - push[i]),
    most = (from, to) => push.reduce((m, p, i) => (time(i) >= from && time(i) <= to ? Math.max(m, p) : m), -Infinity),
    falls = -0.8 * weight,
    lands = -0.5 * weight;
  for (let i = 1; i < push.length - 1; i++) {
    // The end of the push: from well above our weight to nothing at all.
    if (!(push[i] > falls && push[i + 1] <= falls) || most(time(i) - 0.25, time(i)) < 5) continue;
    let off = between(i, falls) + 0.01;
    // Arms that were on their way up pull on the phone when the feet leave the ground, and that is hardest just then.
    const jolt = push.reduce((k, p, j) => (time(j) >= time(i) && time(j) < time(i) + 0.13 && (k < 0 || p < push[k]) ? j : k), -1);
    if (push[jolt] < -1.5 * weight) off = time(jolt);
    for (let j = i + 1; j < push.length - 1; j++) {
      if (time(j) - off < 0.15 || !(push[j] < lands && push[j + 1] >= lands)) continue;
      const before = push.filter((_, k) => time(k) > time(j) - 0.075 && k <= j);
      if (before.reduce((s, p) => s + p, 0) / before.length > -0.55 * weight || most(time(j), time(j) + 0.15) < 6) continue;
      const seconds = between(j, lands) - 0.01 - off;
      return { off, down: off + seconds, seconds, high: (AT_HOME * seconds ** 2) / 8, thrown: seconds > THROWN };
    }
  }
  return null;
}
