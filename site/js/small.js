// Small worlds whose real shape is known: asteroids, comets and little moons. Where each of them is, which way it has turned, and what it would be
// like to stand on it.
import { DAY, bodyTurn, offset, planet } from './astro.js';
import { MOONS } from './moons.js';
import { TAU, RAD, add, cross, mul, rotX, rotZ, times, transpose, unit } from './math.js';

/** Noon on 1 January 2000, which is what their paths and days are counted from. */
const NOON = Date.UTC(2000, 0, 1, 12);
const turns = ({ start, pace }, ms) => (start + ((pace * (ms - NOON)) / DAY) % 1) * TAU;

/**
 * Which others of our pages are about one of these: asteroids by their number, or by their first name as long as they have none, comets by the name
 * of their page, and moons by their planet. It is here so that nobody has to fetch the list for a button. A test keeps the two together.
 */
export const SHAPED = {
  rocks: {
    1: 'ceres', 2: 'pallas', 3: 'juno', 4: 'vesta', 7: 'iris', 10: 'hygiea', 16: 'psyche', 21: 'lutetia', 44: 'nysa', 45: 'eugenia', 87: 'sylvia', 130: 'elektra', 216: 'kleopatra',
    243: 'ida', 253: 'mathilde', 433: 'eros', 704: 'interamnia', 951: 'gaspra', 1620: 'geographos', 2063: 'bacchus', 2867: 'steins', 4179: 'toutatis', 4769: 'castalia', 6489: 'golevka',
    25143: 'itokawa', 52246: 'donaldjohanson', 65803: 'didymos', 66391: 'moshup', 98943: 'torifune', 99942: 'apophis', 101955: 'bennu', 152830: 'dinkinesh', 153591: 'sn263',
    162173: 'ryugu', 469219: 'kamooalewa', 486958: 'arrokoth', '1998 KY26': 'ky26',
  },
  comets: { halley: 'halley', rosetta: '67p' },
  moons: {
    mars: ['phobos', 'deimos'],
    jupiter: ['metis', 'amalthea', 'thebe'],
    saturn: ['pan', 'daphnis', 'atlas', 'prometheus', 'pandora', 'epimetheus', 'janus', 'telesto', 'calypso', 'helene', 'hyperion', 'phoebe'],
    uranus: ['puck'],
    neptune: ['larissa', 'proteus'],
    pluto: ['nix', 'hydra'],
  },
};

/** The list as it comes from data/small.json, by name, from small to large. `size` is along the axes that a world turns in, and `sides` along its own, where that differs. */
export const readSmall = ({ worlds }) => new Map(worlds.map(w => [w.key, w]));

/** Where something is on its path, in km from what it goes around. */
export function spotOn(path, ms) {
  const { size, e, near, on } = path,
    mean = Math.atan2(Math.sin(turns(path, ms)), Math.cos(turns(path, ms))); // from -π to π
  let E = e > 0.8 ? Math.PI * Math.sign(mean || 1) : mean;
  for (let i = 0; i < 40; i++) {
    const step = (E - e * Math.sin(E) - mean) / (1 - e * Math.cos(E));
    E -= step;
    if (Math.abs(step) < 1e-14) break;
  }
  return add(mul(near, size * (Math.cos(E) - e)), mul(on, size * Math.sqrt(1 - e * e) * Math.sin(E)));
}
/** What it goes around: a planet, another small world, or nothing if that is the Sun. */
export const homeOf = w => w.of ?? w.beside ?? null;
/** From the middle of what it goes around, in km. We know some moons of Mars better than the list does. */
const offsetOf = (w, ms) => (w.of && MOONS[w.key] ? offset(w.key, ms) : spotOn(w.path, ms));
/** Where one of them is, in km from the Sun. */
export function placeOf(all, w, ms) {
  const p = offsetOf(w, ms);
  if (w.of) return add(planet(w.of, ms), p);
  return w.beside ? add(placeOf(all, all.get(w.beside), ms), p) : p;
}
/** Which way it has turned, as rows that turn its own axes into those of the sky. North is where z points, and longitude 0 is at x. */
export function turnOf(w, ms) {
  if (MOONS[w.key]) return bodyTurn(w.key, ms);
  const { held, axes, wobble } = w.turn;
  if (held) {
    // It always shows the same side to what it goes around.
    const z = unit(cross(w.path.near, w.path.on)),
      y = unit(cross(z, mul(spotOn(w.path, ms), -1)));
    return transpose([cross(y, z), y, z]);
  }
  let m = [axes.slice(0, 3), axes.slice(3, 6), axes.slice(6)];
  if (wobble) m = times(m, times(rotZ(turns(wobble, ms)), rotX(wobble.tilt * RAD)));
  return times(m, rotZ(turns(w.turn, ms)));
}
/** The axis that it turns around, or that a tumbling one turns around in the slowest of its two ways. North is up. */
export const axisOf = (w, ms) => (w.turn.axes && !MOONS[w.key] ? [2, 5, 8].map(i => w.turn.axes[i]) : turnOf(w, ms).map(row => row[2]));
/** How long it takes to turn once, in ms. Those that always face their planet take as long as a round. */
export const dayOf = w => DAY / Math.abs(w.turn.held ? w.path.pace : w.turn.wobble ? Math.max(Math.abs(w.turn.pace), Math.abs(w.turn.wobble.pace)) : w.turn.pace);
/** How long it takes to go around, in ms. */
export const yearOf = w => DAY / Math.abs(w.path.pace);
/** From end to end, in km. */
export const longest = w => Math.max(...w.size);

// --- What it is like there ----------------------------------------------------------------------------------------------------------

/** The pull between two kilograms a meter apart, and what we are used to on Earth. */
const G = 6.6743e-11,
  AT_HOME = 9.81;
/**
 * How dense those are that nobody has weighed, in tons per cubic meter: like others of their kind that have been visited or that have moons.
 * Stony ones hold a lot of empty space, dark ones more, and the little moons of Saturn are snow with room to spare.
 */
const DENSE = { near: 2.2, with: 2.2, belt: 2.6, comet: 0.5, far: 0.4, saturn: 0.5, jupiter: 0.86, uranus: 1.3, neptune: 1.3 },
  LOOSE = { donaldjohanson: 1.4 };
/** Its mass in kg, and whether somebody has measured that. */
export function massOf(w) {
  if (w.mass) return { mass: w.mass, known: true };
  return { mass: (4 / 3) * Math.PI * (w.r * 1000) ** 3 * 1000 * (LOOSE[w.key] ?? DENSE[w.of ?? w.kind]), known: false };
}
/** How strongly it pulls on what lies on it, on average, in meters per second squared. How much of that is lost at its equator, because it turns. */
export function pullOf(w) {
  const r = w.r * 1000,
    out = Math.max(w.size[0], w.size[1]) * 500,
    spin = TAU / (dayOf(w) / 1000);
  return { pull: (G * massOf(w).mass) / r ** 2, lost: w.turn.held || w.turn.wobble ? 0 : spin ** 2 * out };
}
/** How fast something has to go to leave it for good, in meters per second. */
export const escapeFrom = w => Math.sqrt((2 * G * massOf(w).mass) / (w.r * 1000));
/** A jump that takes us half a meter up on Earth. */
const JUMP = Math.sqrt(2 * AT_HOME * 0.5);
/** What that jump does there: how high we get, in meters, and after how many seconds we are down again. Nothing if we never are. */
export function leap(w, speed = JUMP) {
  const r = w.r * 1000,
    pull = G * massOf(w).mass,
    left = pull / r - speed ** 2 / 2; // what is missing to get away
  if (left <= 0) return null;
  const half = pull / (2 * left), // straight up and down again is half of a very thin ellipse, and this is half as long as that
    turn = Math.acos(Math.max(-1, 1 - r / half));
  return { high: 2 * half - r, seconds: 2 * Math.sqrt(half ** 3 / pull) * (Math.PI - turn + Math.sin(turn)) };
}
/** How long something takes to fall from so many meters up, in seconds. */
export const fallOf = (w, from = 1.5) => Math.sqrt((2 * from) / pullOf(w).pull);
/** What somebody weighs there, as so many kilograms would feel on Earth. */
export const weightOn = (w, kg = 70) => (kg * pullOf(w).pull) / AT_HOME;

// --- All of them in a row ------------------------------------------------------------------------------------------------------------

/** How much room there is between two of them, next to how large they are. */
const GAP = 0.32;
/** Where they stand in the row, in km from its start: by name, { at, half }. Each takes as much room as it needs, whichever way it has turned. */
export function rowOf(all) {
  const spots = new Map();
  let end = 0;
  for (const w of all.values()) {
    const half = w.row.radius,
      at = end + (spots.size ? half * (1 + GAP * 2) : 0);
    spots.set(w.key, { at, half });
    end = at + half;
  }
  return spots;
}
/**
 * The row as the camera sees it. How far away we stand decides who is in the middle of the picture, and from farther away that is always one that comes
 * later in the row, even if it is a little smaller. `reach` is how far we stand from one, counted in how far it goes out from its middle.
 */
export function rideOf(spots, reach = 3.4) {
  let far = 0;
  const stops = [...spots].map(([key, { at, half }]) => ({ key, at, far: (far = Math.max(half * reach, far * 1.08)) })),
    last = stops.length - 1,
    /** How far away we stand when we are at stop number i, or on the way to the next. */
    logAt = i => {
      const x = Math.min(Math.max(i, 0), last),
        n = Math.min(Math.floor(x), last - 1);
      return Math.log(stops[n].far) + (x - n) * Math.log(stops[n + 1].far / stops[n].far);
    };
  return {
    /** How far away to stand to have one in the middle. */
    before: key => stops.find(s => s.key === key).far,
    /** Where along the row the middle of the picture is, from so far away. */
    middle(dist) {
      const i = stops.findIndex(s => s.far > dist);
      if (i === 0) return stops[0].at;
      if (i < 0) return stops[last].at;
      const [a, b] = [stops[i - 1], stops[i]];
      return a.at + ((b.at - a.at) * (dist - a.far)) / (b.far - a.far);
    },
    /** How far away to stand on a ride along all of it, from 0 to 1: everyone gets about the same time, and there are no jolts. */
    along(share) {
      const i = share * last,
        n = 8;
      let sum = 0;
      for (let k = -n; k <= n; k++) sum += logAt(i + (k / n) * Math.min(2, i, last - i));
      return Math.exp(sum / (2 * n + 1));
    },
  };
}
