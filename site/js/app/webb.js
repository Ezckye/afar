// What the space telescopes are looking at.
import { state, scene } from './state.js';
import { HOUR } from './time.js';
import { BODIES, planet, earth } from '../astro.js';
import { RAD, sub, mul, angle, fromSky, toSky } from '../math.js';
import { Constellation } from '../vendor/astronomy.js';
import { bodyIn, subject, upper } from '../words.js';

const MOONS = /ganymede|europa|callisto|titan|enceladus|triton|charon|\bio\b/i;

/** Webb's visit at a moment, or null if its schedule doesn't cover it. Between visits, the last one, marked `turning`. */
export function webbAt(ms) {
  const visit = state.data.telescopes?.webb.findLast(v => v.start <= ms);
  return visit && ms < visit.end + 5 * HOUR ? { ...visit, turning: ms > visit.end } : null;
}
export const webbNext = ms =>
  state.data.telescopes?.webb.find(v => v.start > ms && v.category !== 'Calibration');

/** Where in the sky that is. Things that move are found by the planet they belong to. */
export function spotOf(visit) {
  if (visit.ra !== undefined) return { ra: visit.ra, dec: visit.dec };
  const body = visit.moving && bodyIn(visit.target);
  return body ? toSky(sub(planet(body, visit.start), earth(visit.start))) : null;
}

/** Hubble's newest target that we know of, as { i, … }. The list is a day or so behind. It never looks close to the Sun. */
export function hubbleAt(ms) {
  const list = state.data.telescopes?.hubble ?? [],
    sun = mul(earth(ms), -1),
    i = list.findIndex(v => v.start <= ms && angle(fromSky(v.ra, v.dec), sun) > 50 * RAD);
  return i < 0 ? null : { i, ...list[i] };
}
/** Which way each of them points, for those we can fly up to: a direction in the sky, or null if nobody knows. */
export const AIMS = {
  webb(ms) {
    const visit = webbAt(ms),
      spot = visit && spotOf(visit);
    return spot && fromSky(spot.ra, spot.dec);
  },
  20580(ms) {
    const target = hubbleAt(ms);
    return target && fromSky(target.ra, target.dec);
  },
};

/** What it is, in plain words: "a spiral galaxy", "Jupiter's moon Europa". */
export function subjectOf(visit) {
  if (!visit.moving) return subject(visit);
  const body = bodyIn(visit.target);
  if (!body) return subject(visit);
  const satellite = visit.target.match(MOONS)?.[0];
  return (
    BODIES[body].name +
    (satellite && body !== satellite.toLowerCase() ? `’s moon ${upper(satellite.toLowerCase())}` : '')
  );
}

/** Four constellations have their names spelled in some other way in the library. */
const SPELLED = { Ant: 'Antlia', Boo: 'Boötes', Cam: 'Camelopardalis', PsA: 'Piscis Austrinus' };
/** The constellation a spot is in: its Latin and English names, and its place in our list. */
export function constellationAt({ ra, dec }) {
  const c = Constellation(ra / 15, dec),
    i = scene.sky.constellations?.findIndex(x => x.id === c.symbol) ?? -1;
  return { latin: SPELLED[c.symbol] ?? c.name, english: scene.sky.constellations?.[i]?.en, i };
}
/** The same in words: "Leo, the Lion", or just "Orion". */
export function starsAt(spot) {
  const { latin, english } = constellationAt(spot);
  return `${latin}${!english || english === latin ? '' : english.startsWith('Berenice') ? `, ${english}` : `, the ${english}`}`;
}
export const inStars = spot => `In ${starsAt(spot)}`;
