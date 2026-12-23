// The moons of the other planets: where they are, and which way they face. Our own Moon is in astro.js.
import { MakeTime } from './vendor/astronomy.js';
import { TAU, RAD, apply, cross, mul, times, transpose, unit, rotZ } from './math.js';
import { FRAMES, WAVES } from './moonwaves.js';

/**
 * `of` is the planet a moon goes around and `r` its radius in km. Each of them always shows its planet the same face, and `under` is the
 * longitude right below the planet. That should be 0, but maps count from craters that were measured before we knew it well.
 */
export const MOONS = {
  phobos: { name: 'Phobos', of: 'mars', r: 11.4, under: 0 },
  deimos: { name: 'Deimos', of: 'mars', r: 6, under: 0 },
  io: { name: 'Io', of: 'jupiter', r: 1821.5, under: -0.4 },
  europa: { name: 'Europa', of: 'jupiter', r: 1560.8, under: -1.5 },
  ganymede: { name: 'Ganymede', of: 'jupiter', r: 2631.2, under: -2.4 },
  callisto: { name: 'Callisto', of: 'jupiter', r: 2410.3, under: 0.9 },
  mimas: { name: 'Mimas', of: 'saturn', r: 198.2, under: 2.3 },
  enceladus: { name: 'Enceladus', of: 'saturn', r: 252.1, under: -4 },
  tethys: { name: 'Tethys', of: 'saturn', r: 531, under: -0.5 },
  dione: { name: 'Dione', of: 'saturn', r: 561.4, under: -0.7 },
  rhea: { name: 'Rhea', of: 'saturn', r: 763.5, under: -2.8 },
  titan: { name: 'Titan', of: 'saturn', r: 2574.7, under: 2.1 },
  iapetus: { name: 'Iapetus', of: 'saturn', r: 734.3, under: -3.3 },
  miranda: { name: 'Miranda', of: 'uranus', r: 235.8, under: 0.9 },
  ariel: { name: 'Ariel', of: 'uranus', r: 578.9, under: 0.7 },
  umbriel: { name: 'Umbriel', of: 'uranus', r: 584.7, under: 0.7 },
  titania: { name: 'Titania', of: 'uranus', r: 788.9, under: 0.7 },
  oberon: { name: 'Oberon', of: 'uranus', r: 761.4, under: 0.7 },
  triton: { name: 'Triton', of: 'neptune', r: 1352.6, under: 3.7 },
  charon: { name: 'Charon', of: 'pluto', r: 606, under: 0 },
};
/** The moons of a planet, nearest first. */
export const moonsOf = planet => Object.keys(MOONS).filter(key => MOONS[key].of === planet);
const SATURNS = moonsOf('saturn');

/** Charon hangs still over longitude 0 of Pluto, so all we need is how far away it is, and Pluto's own turning. */
const CHARON = { far: 19596, days: 6.38723 };
/** How long a moon takes to go around, in days. That is also how long a day on it lasts, more or less. */
export const monthOf = key => (key === 'charon' ? CHARON.days : TAU / WAVES[key].speed);
/** How far from the middle of its planet a moon is on average, in km. */
export const reachOf = key => (key === 'charon' ? CHARON.far : WAVES[key].size);

const LEAP = Date.parse('2017-01-01'), // when clocks last got an extra second
  BEHIND = 69.184 / 86400;
/** Days since noon on 1 January 2000, in the even time that orbits keep. Our clocks run a little behind it, by as much as the Earth has slowed. */
const days = ms => {
  const { ut, tt } = MakeTime(new Date(ms));
  return ms < LEAP ? tt : ut + BEHIND;
};

/** How far a moon of Saturn is ahead of its average place because of the slowest pulls, some of which last for decades. */
function swing(key, t) {
  let sum = 0;
  for (const [what, much, phase, speed, other] of WAVES[key].waves)
    if (what === 1 && other === undefined) sum += much * Math.sin(phase + speed * t);
  return sum;
}
/** A moon's orbit on a day: its size, how far along the moon is on average, and which way the ellipse stretches and tilts. */
function orbitOf(key, t) {
  const o = WAVES[key],
    [stretch, tilt] = [[...o.stretch], [...o.tilt]];
  let size = 1,
    along = o.start + o.speed * t + (o.faster ?? 0) * t * t;
  for (const [what, much, phase, speed, ...others] of o.waves) {
    let a = phase + speed * t;
    for (let i = 0; i < others.length; i += 2) a += others[i + 1] * swing(SATURNS[others[i]], t);
    if (what === 0) size += much * Math.cos(a);
    else if (what === 1) along += much * Math.sin(a);
    else {
      const pair = what === 2 ? stretch : tilt;
      pair[0] += much * Math.cos(a);
      pair[1] += much * Math.sin(a);
    }
  }
  return { size: size * o.size, along, stretch, tilt };
}
/** From the plane of an orbit to J2000 axes. */
function tilted({ tilt: [q, p] }, [x, y, z], of) {
  const c = 2 * Math.sqrt(1 - p * p - q * q);
  return apply(FRAMES[of], [
    x * (1 - 2 * p * p) + y * 2 * p * q + z * p * c,
    x * 2 * p * q + y * (1 - 2 * q * q) - z * q * c,
    y * q * c - x * p * c + z * (1 - 2 * p * p - 2 * q * q),
  ]);
}
/** The point of an ellipse at an angle, counted as if the ellipse had been stretched into a circle. */
function onOrbit(e, angle, of) {
  const [k, h] = e.stretch,
    b = 1 / (1 + Math.sqrt(1 - k * k - h * h)),
    [c, s] = [Math.cos(angle), Math.sin(angle)];
  return tilted(e, [e.size * ((1 - h * h * b) * c + h * k * b * s - k), e.size * ((1 - k * k * b) * s + h * k * b * c - h), 0], of);
}
/** The angle at which the moon itself is. */
function angleOf({ along, stretch: [k, h] }) {
  let a = along;
  for (let i = 0; i < 6; i++) a -= (a - k * Math.sin(a) + h * Math.cos(a) - along) / (1 - k * Math.cos(a) - h * Math.sin(a));
  return a;
}

/** Where a moon is, in km from the middle of its planet. `planetTurn` is how Pluto has turned, for Charon. */
export function moonOffset(key, ms, planetTurn) {
  if (key === 'charon') return apply(planetTurn, [CHARON.far, 0, 0]);
  const e = orbitOf(key, days(ms));
  return onOrbit(e, angleOf(e), MOONS[key].of);
}
/** The way a moon has come: `n` points once around the planet, starting just behind the moon and going back. */
export function moonPath(key, ms, planetTurn, n = 128) {
  const back = i => ((i + 0.2) / n) * TAU;
  if (key === 'charon')
    return Array.from({ length: n }, (_, i) => apply(planetTurn, [CHARON.far * Math.cos(back(i)), -CHARON.far * Math.sin(back(i)), 0]));
  const e = orbitOf(key, days(ms)),
    a = angleOf(e);
  return Array.from({ length: n }, (_, i) => onOrbit(e, a - back(i), MOONS[key].of));
}
/**
 * Which way a moon has turned, as rows turning its own axes into J2000. By agreement north is the pole on Earth's side of the solar
 * system, also for moons that turn the other way.
 */
export function moonTurn(key, ms, planetTurn) {
  if (key === 'charon') return times(planetTurn, rotZ(Math.PI));
  const e = orbitOf(key, days(ms)),
    { of, under } = MOONS[key];
  const toPlanet = tilted(e, [-Math.cos(e.along), -Math.sin(e.along), 0], of),
    axis = tilted(e, [0, 0, 1], of),
    north = unit(of === 'uranus' || of === 'neptune' ? mul(axis, -1) : axis);
  return times(transpose([toPlanet, cross(north, toPlanet), north]), rotZ(-under * RAD));
}
