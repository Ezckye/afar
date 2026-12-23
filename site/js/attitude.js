// Which way each spacecraft is turned, and where its moving parts are: solar wings follow the Sun, dishes point at Earth.
//
// Every model has the same axes: x is forward, or whichever way the craft points, y is to its left and z is up. A `turn` is a matrix from
// those axes to the ones of the sky.
import { RAD, sub, mul, dot, cross, unit, len, transpose, apply, spin, smooth, clamp } from './math.js';

/** Point x along `ahead`, and z as close to `up` as that allows. */
export function pointing(ahead, up) {
  const x = unit(ahead),
    y = unit(cross(up, x));
  return transpose([x, y, cross(x, y)]);
}
/** Keep z exactly along `up`, and x as close to `ahead` as that allows. */
export function upright(up, ahead) {
  const z = unit(up),
    y = unit(cross(z, ahead));
  return transpose([cross(y, z), y, z]);
}

const STILL = [
  [1, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 1, 0],
];
/** A joint turned by an angle around an axis through a point, as three rows of four. */
function hinge(at, axis, angle) {
  const rows = transpose([
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ].map(v => spin(v, axis, angle))),
    moved = sub(at, apply(rows, at));
  return rows.map((row, i) => [...row, moved[i]]);
}
/** One joint that hangs on another. */
const onto = (a, b) => a.map(row => [0, 1, 2, 3].map(j => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j] + (j === 3 ? row[3] : 0)));

const X = [1, 0, 0],
  Y = [0, 1, 0];
/**
 * The Space Station. The long beam carries four pairs of wings. Each side turns around the beam once an orbit, and each wing around its
 * own mast, until all of them face the Sun. The white radiators behind the beam do the opposite and keep their edges to it.
 */
function station(sun) {
  const flat = Math.hypot(sun[0], sun[2]),
    around = Math.atan2(sun[0], sun[2]),
    tilt = Math.atan2(flat, sun[1]),
    theta = Math.atan2(sun[2], sun[0]), // 0 with the Sun straight ahead, a quarter turn when it is overhead
    edge = Math.abs(theta) % Math.PI,
    radiator = (theta < 0 ? 1 : -1) * (edge < Math.PI / 2 ? edge : edge - Math.PI),
    swing = smooth(8 * RAD, 0, Math.abs(edge - Math.PI / 2)), // they swing across when the Sun passes over
    turned = radiator * (1 - swing);
  return {
    port: [Y, around],
    starboard: [Y, around],
    ...Object.fromEntries(['2A', '4A', '2B', '4B'].map(k => [k, [X, tilt + Math.PI]])),
    ...Object.fromEntries(['1A', '3A', '1B', '3B'].map(k => [k, [X, tilt]])),
    portRadiator: [Y, turned],
    starboardRadiator: [Y, turned],
  };
}

/** Solar wings on a mast from left to right, that lie flat at rest: how far they turn to face the Sun. */
const wingsTo = sun => [Y, Math.atan2(sun[0], sun[2])];

/**
 * The craft you can fly up to. The name is its number in the catalog of satellites, or its key among the spacecraft (see craft.js).
 * `model` is the file, `turn` says which way it faces, and `joints` how far its moving parts have turned, given the way to the Sun in its
 * own axes. We stop `far` meters away, on one of its good `sides`: degrees to the left of straight ahead, and degrees up. `gap` is where
 * we can see past it when the Sun comes up behind it: meters to the side of its middle, and below that. `shady` craft show us a side
 * that the Sun never reaches, so we bring more light.
 */
export const CLOSE = {
  25544: {
    model: 'iss',
    turn: level,
    joints: station,
    far: 150,
    gap: [18, 15],
    sides: [
      [34, 17],
      [-34, 17],
      [146, 24],
      [-146, 24],
    ],
  },
  // The door shades the tube, so it is on the side of the Sun.
  20580: {
    model: 'hubble',
    turn: aimed,
    joints: sun => ({ wings: wingsTo(sun), door: [Y, -105 * RAD] }),
    far: 23,
    gap: [3, 3],
    sides: [
      [48, 16],
      [-48, 16],
      [130, 20],
      [-130, 20],
    ],
  },
  25867: {
    model: 'chandra',
    turn: aimed,
    joints: sun => ({ wings: wingsTo(sun) }),
    far: 24,
    gap: [3, 3],
    sides: [
      [46, 34],
      [-46, 34],
    ],
  },
  webb: {
    model: 'webb',
    turn: ({ aim, sun }) => pointing(aim ?? across(sun), mul(sun, -1)),
    far: 30,
    gap: [0, 0],
    shady: true,
    sides: [
      [38, 14],
      [-38, 14],
    ],
  },
  voyager1: { ...voyager(), far: 19 },
  voyager2: { ...voyager(), far: 19 },
  pioneer10: { ...pioneer(), far: 12 },
  pioneer11: { ...pioneer(), far: 12 },
  // Everything hides in the shadow of its heat shield.
  parker: {
    model: 'parker',
    turn: ({ sun }) => pointing(sun, NORTH),
    far: 11,
    gap: [0, 0],
    shady: true,
    sides: [
      [52, 18],
      [-52, 18],
    ],
  },
};

/** North of the paths that the planets take around the Sun. */
const NORTH = [0, -0.39777716, 0.91748206];
/** The way that is as far north as it can be at right angles to `way`. */
const across = way => unit(sub(NORTH, mul(way, dot(NORTH, way))));

/** Flying level: z away from the planet below, x along the path. */
function level({ up, along }) {
  return upright(up, along);
}
/** A telescope: x to what it looks at, and z as close to the Sun as that allows. */
function aimed({ aim, sun }) {
  return pointing(aim ?? across(sun), sun);
}
/** Far from home, x is where the dish points: at Earth. */
function calling({ up }) {
  return pointing(mul(up, -1), NORTH);
}
function voyager() {
  return {
    model: 'voyager',
    turn: calling,
    gap: [0, 0],
    sides: [
      [50, 20],
      [-50, 20],
    ],
  };
}
function pioneer() {
  return {
    model: 'pioneer',
    turn: calling,
    gap: [0, 0],
    sides: [
      [50, 20],
      [-50, 20],
    ],
  };
}

/** The rows of every joint of a model, for the graphics card: the craft itself first, then its joints in the order of the file. */
export function jointRows(model, craft, toSun, turn) {
  const sun = apply(transpose(turn), toSun),
    moved = craft.joints?.(sun) ?? {},
    all = [STILL];
  for (const { name, on, at } of model.joints) {
    const own = moved[name] ? hinge(at, ...moved[name]) : STILL;
    all.push(on ? onto(all[on], own) : own);
  }
  return new Float32Array(all.flat(2));
}

/**
 * The sunlight that reaches a satellite, as red, green and blue from 0 to 1. `p` is its place from the middle of the Earth in km. In the
 * last half minute before the Sun sets behind the Earth its light crosses more and more air, which takes out blue first and red last.
 */
export function sunlightAt(p, sun) {
  const ahead = dot(p, sun);
  if (ahead >= 0) return [1, 1, 1];
  const aside = len(sub(p, mul(sun, ahead))),
    wide = -ahead * 0.00465, // how large the Sun looks from there, measured at the edge of the Earth
    sum = [0, 0, 0],
    n = 9;
  for (let i = 0; i < n; i++) {
    const y = ((i + 0.5) / n) * 2 - 1,
      high = aside + y * wide - 6371, // how far above the ground that part of the Sun's light passes
      share = Math.sqrt(1 - y * y);
    if (high < 0) continue;
    AIR.forEach((k, c) => (sum[c] += share * Math.exp(-k * LONGER * Math.exp(-high / 8))));
  }
  return sum.map(v => clamp(v / ALL));
}
/** How much red, green and blue light a path straight up through the air loses. Along the edge of the Earth it is 75 times as much. */
export const AIR = [0.056, 0.136, 0.266],
  LONGER = 75;
const ALL = Array.from({ length: 9 }, (_, i) => Math.sqrt(1 - (((i + 0.5) / 9) * 2 - 1) ** 2)).reduce((a, b) => a + b);
