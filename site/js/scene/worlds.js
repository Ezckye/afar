// The Sun, the planets and the Moon: from out in space, and as the points of light they are from Earth.
import { SUN_R, MOON_R, PLANETS, planet, earth, moon, bodyTurn } from '../astro.js';
import { sub, mul, dot, len, unit, clamp, lerp, smooth } from '../math.js';
import { MakeTime, Illumination, Body } from '../vendor/astronomy.js';
import { lineBatch } from './frame.js';

const DAY = 864e5,
  YEAR = 365.2564 * DAY;
/**
 * How each world is lit. `gain` is how long we expose for, in red, green and blue: some maps are stored without their average color, and
 * this puts it back. `vivid` undoes how much stronger the differences in color are in the map. `steep` is how much measured slopes show,
 * `falloff` how a cloudy world dims toward its edge, `haze` the color of its air seen edge on, and `flat` how much its spin flattens it.
 */
const LOOK = {
  mercury: { gain: [1.44, 1.34, 1.22], steep: 0.5 },
  venus: { gain: [1.06, 0.995, 0.885], falloff: [0.95, 0.95, 0.96] },
  moon: { gain: [1.79, 1.75, 1.62], vivid: 0.25, steep: 0.62 },
  mars: { gain: [3.73, 2.17, 1.05], steep: 0.42, haze: [0.05, 0.05, 0.052] },
  jupiter: { gain: [0.95, 0.95, 0.95], falloff: [0.98, 0.95, 0.88], flat: 0.0649 },
  saturn: { gain: [0.95, 0.95, 0.95], falloff: [0.97, 0.94, 0.86], flat: 0.098 },
  uranus: { gain: [0.79, 1.17, 1.295], falloff: [0.86, 0.8, 0.77], flat: 0.0229 },
  neptune: { gain: [0.71, 1.11, 1.425], falloff: [0.86, 0.8, 0.77], flat: 0.0171 },
  pluto: { gain: [1.9, 1.9, 1.9], haze: [0.01, 0.014, 0.02] },
};
/** The smallest each world is drawn out in space, as a radius in CSS pixels. */
const LEAST = {
  sun: 15,
  mercury: 3.5,
  venus: 5.5,
  earth: 7,
  mars: 5,
  jupiter: 11,
  saturn: 9,
  uranus: 6.5,
  neptune: 6.5,
  pluto: 3,
  moon: 3,
};
/** Seen from Earth, planets are points of light until you lean in. These are their colors as stars. */
const AS_STAR = {
  mercury: [0.95, 0.88, 0.8],
  venus: [1, 0.96, 0.84],
  mars: [1, 0.62, 0.38],
  jupiter: [1, 0.92, 0.76],
  saturn: [1, 0.86, 0.6],
  uranus: [0.7, 0.95, 1],
  neptune: [0.55, 0.72, 1],
  pluto: [0.9, 0.85, 0.8],
};
const YEARS = {
  mercury: 0.2408,
  venus: 0.6152,
  earth: 1,
  mars: 1.8808,
  jupiter: 11.862,
  saturn: 29.457,
  uranus: 84.02,
  neptune: 164.8,
  pluto: 248,
};
export const WORLDS = ['sun', ...Object.keys(PLANETS), 'moon'];
export const radiusOf = key => (key === 'sun' ? SUN_R : key === 'moon' ? MOON_R : (PLANETS[key]?.r ?? 0));
export const nameOf = key => (key === 'sun' ? 'The Sun' : key === 'moon' ? 'The Moon' : PLANETS[key].name);

/** The radius to draw a world at, in km: its real one, unless that would be too small to see. */
export function shownRadius(f, key, d) {
  const real = radiusOf(key),
    least = LEAST[key] * lerp(1, 0.55, smooth(1, 0.07, f.dist / 1.5e8));
  return f.pixels(real, d) >= least ? real : f.radiusFor(least, d);
}

/** The Moon's light on Earth: which way it comes from, and how strong it is next to a full Moon. Half a Moon gives an eighth. */
function moonlight(ms) {
  const home = earth(ms),
    toMoon = unit(sub(moon(ms), home)),
    lit = (1 - dot(toMoon, unit(mul(home, -1)))) / 2;
  return mul(toMoon, lit ** 3);
}

/** Close to the ground in low sunlight, a camera lets in more light. How much more goes by the brightest ground in view. */
function aperture(f, { at, radius, sun }) {
  const near = smooth(1.4, 0.5, len(at) / radius - 1);
  if (!near) return 1;
  const [x, y] = f.centre,
    reach = (0.3 * f.px.h) / f.px.ratio;
  let high = -1; // how high the Sun stands there, from -1 to 1
  for (const [i, j] of [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const ray = f.ray(x + i * reach, y + j * reach),
      ahead = dot(ray, at),
      below = radius ** 2 - dot(at, at) + ahead ** 2, // under 0 if we look past the world, and then its edge counts
      spot = sub(mul(ray, ahead - Math.sqrt(Math.max(0, below))), at);
    high = Math.max(high, dot(unit(spot), sun));
  }
  const light = (2 * Math.max(high, 0)) / (Math.max(high, 0) + 0.7);
  return lerp(1, clamp(0.5 / (light + 0.02), 1, 6), near * smooth(-0.09, -0.01, high));
}

export function worldLayer(studio) {
  const { globe, draw, mapOf, wear } = studio;
  const orbits = new Map();
  function orbit(key, ms) {
    const known = orbits.get(key);
    if (known && Math.abs(known.ms - ms) < 400 * DAY) return known.path;
    const path = [],
      n = 144;
    for (let i = 0; i <= n; i++) path.push([...planet(key, ms + YEARS[key] * YEAR * (i / n - 0.5))]);
    orbits.set(key, { ms, path });
    return path;
  }

  /** Draw one world. `at` and `radius` are in drawing units, `size` in pixels. */
  function drawWorld(f, key, ball) {
    const turned = { ...ball, turn: bodyTurn(key, f.ms) };
    if (key === 'sun') {
      const maps = studio.sunMaps();
      if (maps) globe.sun(f, turned, maps);
    } else if (key === 'earth') {
      const maps = studio.earthMaps();
      if (maps) globe.earth(f, turned, { ...maps, moon: moonlight(f.ms), near: studio.near(key) });
    } else {
      const ringMap = key === 'saturn' ? mapOf('ring') : null,
        worn = wear(key, f.pixels(ball.radius, len(ball.at)) * f.px.ratio);
      if (!worn) return;
      turned.flat = LOOK[key].flat ?? 0;
      const real = radiusOf(key) * f.scale,
        larger = smooth(1.2, 4, ball.radius / real); // drawn as a sign rather than a place, so its night side should show too
      const look = LOOK[key],
        open = aperture(f, turned);
      globe.planet(f, turned, {
        ...worn,
        ringMap,
        ...look,
        gain: mul(look.gain, open),
        haze: look.haze && mul(look.haze, open),
        glow: 0.0015 + 0.22 * larger,
        near: studio.near(key),
      });
      if (ringMap) globe.rings(f, turned, ringMap);
    }
  }

  /** Is this world big enough on the screen for finer ground to show? Then get it ready. `size` is its radius in CSS pixels. */
  function lean(f, key, size, ball) {
    if (size * f.px.ratio > 330) studio.lean(f, key, { ...ball, turn: bodyTurn(key, f.ms) });
  }

  const inSky = []; // what the last frame had, for pointing at: { key, x, y, size }
  return {
    inSky,
    /** Every world's place out in space this frame, nearest last. */
    place(f, where) {
      return WORLDS.map(key => {
        const p = where(key, f.ms, f.k),
          q = sub(p, f.eye),
          d = len(q),
          shown = shownRadius(f, key, d);
        return { key, d, p, at: mul(q, f.scale), shown, radius: shown * f.scale, size: f.pixels(shown, d) };
      });
    },
    /** Get finer ground ready for whatever we are close to. This comes before any drawing. `observer` is where the sky is seen from. */
    leanIn(f, world, observer) {
      if (f.space > 0)
        for (const w of world) lean(f, w.key, w.size, { at: w.at, radius: w.radius, sun: unit(mul(w.p, -1)) });
      if (f.sky > 0.02 && f.fov < 8)
        for (const key of ['moon', 'mars', 'mercury']) {
          const p = key === 'moon' ? moon(f.ms) : planet(key, f.ms),
            v = sub(p, observer),
            size = f.pixels(radiusOf(key), len(v));
          lean(f, key, size, { at: unit(v), radius: f.radiusFor(size, 1), sun: unit(mul(p, -1)) });
        }
    },
    drawOrbits(f, fade) {
      const lines = lineBatch(f.px.ratio);
      for (const key of Object.keys(PLANETS)) {
        const points = orbit(key, f.ms).map(p => f.rel(f.squash(p)));
        lines.path(points, [0.78, 0.85, 1, 0.2 * fade], { width: key === 'earth' ? 1.4 : 1 });
      }
      draw.drawLines(f, lines.list);
    },
    /** Draw a world out in space. Returns false if there was nothing to see. */
    draw(f, w, sunView) {
      const nearEarth = w.key === 'moon' ? smooth(3e9, 3e6, f.dist) : 1,
        spot = f.screen(w.at),
        fade = f.space * nearEarth;
      if (w.d < w.shown * 1.0005 || fade <= 0 || !(spot || w.size > 40)) return false;
      drawWorld(f, w.key, {
        at: w.at,
        radius: w.radius,
        sun: w.key === 'sun' ? [0, 0, 1] : unit(mul(w.p, -1)),
        fade,
      });
      const behind = w.key !== 'earth' && f.hidden(w.at),
        named =
          !behind &&
          w.size < 190 &&
          (w.key !== 'moon' || f.dist < 4e6) &&
          (w.key !== 'earth' || f.dist > 3e5) &&
          !(w.key === 'pluto' && sunView < 0.5);
      if (spot && named)
        f.label({
          id: 'world' + w.key,
          x: spot.x,
          y: spot.y + w.size + 4,
          text: nameOf(w.key),
          kind: 'world',
          rank: w.key === 'sun' || w.key === 'earth' ? 9 : 5,
          fade,
          act: { world: w.key },
        });
      return true;
    },
    /** The Sun, Moon and planets where they are in the sky, seen from Earth. `also` is called for those big enough to show their ground. */
    drawInSky(f, observer, chosen, also) {
      inSky.length = 0;
      const points = [],
        grow = clamp(f.px.h / f.px.ratio / 900, 0.75, 1.25),
        seen = WORLDS.filter(key => key !== 'earth').map(key => {
          const p = key === 'moon' ? moon(f.ms) : planet(key, f.ms),
            v = sub(p, observer);
          return { key, p, d: len(v), at: unit(v) };
        });
      for (const w of seen.sort((a, b) => b.d - a.d)) {
        if (f.hidden(w.at, true)) continue;
        const real = f.pixels(radiusOf(w.key), w.d),
          spot = f.screen(w.at),
          big = w.key === 'sun' || w.key === 'moon',
          mag = big ? 0 : brightness(w.key, f.ms);
        if (!spot && real < 200) continue;
        const size = big ? Math.max(real, 11 * grow) : real;
        if (big || real > 4) {
          const radius = f.radiusFor(size, 1);
          drawWorld(f, w.key, { at: w.at, radius, sun: unit(mul(w.p, -1)), fade: f.sky * f.exposure });
          if (real > 200) also(w.key, { at: w.at, radius });
        } else points.push(...w.at, ...AS_STAR[w.key], mag);
        const faint = mag > 5,
          visible = spot && (big || (faint ? f.fov < 25 : f.daylight < 0.75)) && !f.behindHills(w.at);
        if (visible) inSky.push({ key: w.key, ...spot, size });
        if (visible && w.key !== 'pluto')
          f.label({
            id: 'sky' + w.key,
            x: spot.x,
            y: spot.y + (big || real > 4 ? size + 3 : 9),
            text: nameOf(w.key).replace('The ', ''),
            kind: 'world',
            rank: chosen === w.key ? 18 : faint ? 2 : 11,
            fade: f.sky,
            act: { inSky: w.key },
          });
      }
      if (points.length) {
        const uZoom = Math.max(0, Math.log2(45 / f.fov)) * 0.55 + 0.6 - f.daylight * 3.4;
        draw.drawMoving(f.view, points, {
          uPx: f.px.ratio * grow,
          uZoom,
          uFade: f.sky * f.exposure,
          uTwinkle: 0,
          uBall: f.hide,
        });
      }
    },
  };
}

const lights = new Map();
/** How bright a planet is tonight, on the scale astronomers use for stars. Lower is brighter. */
function brightness(key, ms) {
  const day = Math.floor(ms / DAY),
    known = lights.get(key);
  if (known?.day === day) return known.mag;
  const { mag } = Illumination(Body[PLANETS[key].name], MakeTime(new Date(ms)));
  lights.set(key, { day, mag });
  return mag;
}
