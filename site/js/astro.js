// Where things are. One frame everywhere: J2000 equatorial axes, the Sun at the origin, kilometres, times in ms since 1970.
import {
  MakeTime,
  HelioVector,
  GeoMoon,
  SiderealTime,
  Rotation_EQD_EQJ,
  Body,
  RotationAxis,
  SetDeltaTFunction,
  DeltaT_EspenakMeeus,
} from './vendor/astronomy.js';
import { RAD, DEG, add, sub, dot, len, unit, times, transpose, apply, rotZ, clamp } from './math.js';
import { MOONS, moonOffset, moonTurn } from './moons.js';

export const AU = 149597870.7,
  C = 299792.458,
  DAY = 864e5;
export const SUN_R = 695700,
  EARTH_R = 6378.137,
  EARTH_F = 1 / 298.257223563;
/** The pole of the ecliptic, used as "up" when looking at the solar system. */
export const ECLIPTIC_UP = [0, -Math.sin(23.4392911 * RAD), Math.cos(23.4392911 * RAD)];

/**
 * Planets keep an even time. Our clocks run behind it, because they wait for the Earth, which spins a little more slowly every century. How
 * many seconds they are behind, by days since noon on 1 January 2000: exactly 69.184 since the last leap second, at the end of 2016.
 */
SetDeltaTFunction(days => (days > 6209.5 ? 69.184 : DeltaT_EspenakMeeus(days)));

export const PLANETS = {
  mercury: { name: 'Mercury', r: 2439.7 },
  venus: { name: 'Venus', r: 6051.8 },
  earth: { name: 'Earth', r: EARTH_R },
  mars: { name: 'Mars', r: 3396.2 },
  jupiter: { name: 'Jupiter', r: 71492 },
  saturn: { name: 'Saturn', r: 60268 },
  uranus: { name: 'Uranus', r: 25559 },
  neptune: { name: 'Neptune', r: 24764 },
  pluto: { name: 'Pluto', r: 1188.3 },
};
export const MOON_R = 1737.4;
/** Every ball we can go to: its name, its radius in km, and for a moon, the planet that it goes around. */
export const BODIES = {
  sun: { name: 'The Sun', r: SUN_R },
  ...PLANETS,
  moon: { name: 'The Moon', of: 'earth', r: MOON_R },
  ...MOONS,
};

const time = ms => MakeTime(new Date(ms));
const km = v => [v.x * AU, v.y * AU, v.z * AU];
// astronomy-engine stores a rotation as columns; ours are rows.
const rows = r => [0, 1, 2].map(i => [r.rot[0][i], r.rot[1][i], r.rot[2][i]]);

/** Positions repeat within a frame, so remember the latest answer for each body. */
const memo = new Map();
const once = (key, ms, f) => {
  const m = memo.get(key);
  if (m && m[0] === ms) return m[1];
  const v = f();
  memo.set(key, [ms, v]);
  return v;
};

/** The middle of a planet, or of the Sun or any moon. */
export const planet = (key, ms) =>
  key === 'sun'
    ? [0, 0, 0]
    : key === 'moon'
      ? moon(ms)
      : once(key, ms, () =>
          MOONS[key] ? add(planet(MOONS[key].of, ms), offset(key, ms)) : km(HelioVector(Body[PLANETS[key].name], time(ms))),
        );
/** How Pluto has turned, which Charon needs to know. */
const plutoFor = (key, ms) => (key === 'charon' ? bodyTurn('pluto', ms) : null);
/** From the middle of a planet to one of its moons, in km. */
export const offset = (key, ms) =>
  key === 'moon' ? sub(moon(ms), earth(ms)) : once('to ' + key, ms, () => moonOffset(key, ms, plutoFor(key, ms)));
export const earth = ms => planet('earth', ms);
export const moon = ms => once('moon', ms, () => add(earth(ms), km(GeoMoon(time(ms)))));

/** From a place to where we see something from there. Light takes a while to arrive, so that is where it was when the light left it. */
export const sighted = (key, ms, from) => sub(planet(key, ms - (len(sub(planet(key, ms), from)) / C) * 1000), from);

/** Turns Earth-fixed coordinates (x at longitude 0, z at the north pole) into J2000 axes. */
export const earthTurn = ms =>
  once('turn', ms, () => times(rows(Rotation_EQD_EQJ(time(ms))), rotZ(SiderealTime(time(ms)) * 15 * RAD)));
/** How far the Earth has turned under the stars, in degrees: the right ascension of what stands highest at longitude 0. */
export const siderealAt = ms => SiderealTime(time(ms)) * 15;
/** Satellite orbits come in axes of the day. This turns them into J2000. */
export const dayTurn = ms => once('day', ms, () => rows(Rotation_EQD_EQJ(time(ms))));

/** The axis and spin of any planet or moon, as rows turning body coordinates into J2000. */
export const bodyTurn = (key, ms) =>
  once('axis' + key, ms, () => {
    if (key === 'earth') return earthTurn(ms);
    if (MOONS[key]) return moonTurn(key, ms, plutoFor(key, ms));
    const a = RotationAxis(
      key === 'sun' ? Body.Sun : key === 'moon' ? Body.Moon : Body[PLANETS[key].name],
      time(ms),
    );
    const north = [a.north.x, a.north.y, a.north.z],
      node = unit([-north[1], north[0], 0]);
    const y = [
      north[1] * node[2] - north[2] * node[1],
      north[2] * node[0] - north[0] * node[2],
      north[0] * node[1] - north[1] * node[0],
    ];
    return times(transpose([node, y, north]), rotZ(a.spin * RAD));
  });

/** A place on Earth, in Earth-fixed kilometres. */
export function ground(lat, lon, height = 0) {
  const s = Math.sin(lat * RAD),
    c = Math.cos(lat * RAD),
    e2 = EARTH_F * (2 - EARTH_F),
    n = EARTH_R / Math.sqrt(1 - e2 * s * s);
  return [
    (n + height) * c * Math.cos(lon * RAD),
    (n + height) * c * Math.sin(lon * RAD),
    (n * (1 - e2) + height) * s,
  ];
}

/** East, north and up at a place, in Earth-fixed axes. */
export function compass(lat, lon) {
  const [sa, ca, so, co] = [Math.sin(lat * RAD), Math.cos(lat * RAD), Math.sin(lon * RAD), Math.cos(lon * RAD)];
  return { east: [-so, co, 0], north: [-sa * co, -sa * so, ca], up: [ca * co, ca * so, sa] };
}

/** Where to look from a place on Earth to see a point in space: compass bearing and height above the horizon, in degrees. */
export function lookFrom(place, target, ms) {
  const back = transpose(earthTurn(ms)),
    site = ground(place.lat, place.lon, place.height ?? 0);
  const v = sub(apply(back, sub(target, earth(ms))), site),
    { east, north, up } = compass(place.lat, place.lon);
  return {
    az: (Math.atan2(dot(v, east), dot(v, north)) * DEG + 360) % 360,
    el: Math.asin(clamp(dot(v, up) / len(v), -1, 1)) * DEG,
    km: len(v),
  };
}

/** Same, for something so far away that only its direction matters. */
export function lookToward(place, dir, ms) {
  const v = apply(transpose(earthTurn(ms)), dir),
    { east, north, up } = compass(place.lat, place.lon);
  return {
    az: (Math.atan2(dot(v, east), dot(v, north)) * DEG + 360) % 360,
    el: Math.asin(clamp(dot(v, up), -1, 1)) * DEG,
  };
}

/**
 * Follow a radio signal at the speed of light. Going "down", it reaches `end` at time ms and we ask when it left the craft.
 * Going "up", it leaves `end` at ms and we ask when it reaches the craft. Returns the trip in seconds.
 */
export function lightTrip(craftAt, end, ms, way = 'down') {
  let s = 0;
  for (let i = 0; i < 8; i++) {
    const next = len(sub(craftAt(ms + (way === 'up' ? s : -s) * 1000), end)) / C;
    if (Math.abs(next - s) < 1e-6) return next;
    s = next;
  }
  return s;
}
