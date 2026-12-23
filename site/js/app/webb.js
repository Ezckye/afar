// What the space telescopes are looking at.
import { state, scene } from './state.js';
import { HOUR } from './time.js';
import { PLANETS, planet, earth } from '../astro.js';
import { sub, toSky } from '../math.js';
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

/** What it is, in plain words: "a spiral galaxy", "Jupiter's moon Europa". */
export function subjectOf(visit) {
  if (!visit.moving) return subject(visit);
  const body = bodyIn(visit.target);
  if (!body) return subject(visit);
  const satellite = visit.target.match(MOONS)?.[0];
  return (
    PLANETS[body].name +
    (satellite && body !== satellite.toLowerCase() ? `’s moon ${upper(satellite.toLowerCase())}` : '')
  );
}

/** The constellation a spot is in: its Latin and English names, and its place in our list. */
export function constellationAt({ ra, dec }) {
  const c = Constellation(ra / 15, dec),
    i = scene.sky.constellations?.findIndex(x => x.id === c.symbol) ?? -1;
  return { latin: c.name, english: scene.sky.constellations?.[i]?.en, i };
}
