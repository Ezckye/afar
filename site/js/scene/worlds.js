// The Sun, the planets and their moons: from out in space, and as the points of light they are from Earth.
import { AU, C, BODIES, PLANETS, planet, earth, moon, offset, sighted, bodyTurn } from '../astro.js';
import { MOONS, moonsOf, moonPath, reachOf } from '../moons.js';
import { shadeOn, shineOn, sunLeft, moonExposure } from '../shadow.js';
import { RAD, add, sub, mul, dot, len, unit, angle, clamp, lerp, smooth } from '../math.js';
import { MakeTime, Illumination, Body } from '../vendor/astronomy.js';
import { LOOK, LEAST, SHINE, AS_STAR, AS_BRIGHT } from './looks.js';
import { lineBatch } from './frame.js';

const DAY = 864e5,
  YEAR = 365.2564 * DAY;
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
/** Those that are always in the picture. The moons of other planets join in when we come close enough. */
export const WORLDS = ['sun', ...Object.keys(PLANETS), 'moon'];
const FAMILY = Object.fromEntries(Object.keys(BODIES).map(key => [key, moonsOf(key)]));
export const radiusOf = key => BODIES[key]?.r ?? 0;
export const nameOf = key => BODIES[key].name;

/** The smallest a world is drawn out in space, as a radius in CSS pixels. Less so once we have left the solar system as a whole behind. */
const leastOf = (f, key) => LEAST[key] * lerp(1, 0.55, smooth(1, 0.07, f.dist / 1.5e8));
/** The radius to draw a world at, in km: its real one, unless that would be too small to see. */
export function shownRadius(f, key, d) {
  const real = radiusOf(key),
    least = leastOf(f, key);
  return f.pixels(real, d) >= least ? real : f.radiusFor(least, d);
}

/** Points of light are drawn a little larger on a large screen. */
const growth = f => clamp(f.px.h / f.px.ratio / 900, 0.75, 1.25);
/** The Sun and the Moon look tiny in a wide view of the sky, so there they are larger than life. In CSS pixels. */
const largeEnough = (f, real) => Math.max(real, 11 * growth(f));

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

  /** Draw one world as it was at a moment. `at` and `radius` are in drawing units. */
  function drawWorld(f, key, ball, ms = f.ms) {
    const turned = { ...ball, turn: bodyTurn(key, ms) };
    if (key === 'sun') {
      const maps = studio.sunMaps();
      if (maps) globe.sun(f, turned, maps);
    } else if (key === 'earth') {
      const maps = studio.earthMaps();
      if (!maps) return;
      if (f.gap) globe.shake.inside(f, { ...turned, gap: f.gap }, f.gap.wave);
      globe.earth(f, { ...turned, shade: shadeOn(key, ms), gap: f.gap }, { ...maps, moon: moonlight(ms), near: studio.near(key) });
    } else {
      const look = LOOK[key],
        size = f.pixels(ball.radius, len(ball.at)),
        ringMap = key === 'saturn' ? mapOf('ring') : null,
        plain = look.plain && { map: studio.white, gain: look.plain, vivid: 1 },
        worn = plain && size < 12 ? plain : (wear(key, size * f.px.ratio) ?? plain); // a moon as small as a dot needs no map
      if (!worn) return;
      Object.assign(turned, { flat: look.flat, long: look.long });
      if (BODIES[key].of || size > 20) turned.shade = shadeOn(key, ms);
      const real = radiusOf(key) * f.scale,
        larger = smooth(1.2, 4, ball.radius / real), // drawn as a sign rather than a place, so its night side should show too
        longer = key === 'moon' ? moonExposure(ms) : 1,
        open = aperture(f, turned) * longer,
        dress = { ...look, ...worn },
        near = MOONS[key] && shineOn(key, ms);
      globe.planet(f, turned, {
        ...dress,
        ringMap,
        gain: mul(dress.gain, open),
        haze: look.haze && mul(look.haze, open),
        glow: (0.0015 + 0.22 * larger) / longer,
        aired: key === 'moon' ? 1 : 0,
        near: studio.near(key),
        shine: near && { ...near, color: mul(SHINE[MOONS[key].of], near.power * open) },
        veiled: lerp(0.12, 0.96, smooth(Math.log(1000), Math.log(50), Math.log(size))),
      });
      if (ringMap) globe.rings(f, turned, ringMap);
    }
  }

  /** From next to a spacecraft, most worlds are only stars. */
  function drawAsStar(f, { key, p, d, at }, fade) {
    const sun = angle(p, sub(p, f.eye)), // between the Sun and us, as seen from that world: how much of its night side we see
      lit = (Math.sin(sun) + (Math.PI - sun) * Math.cos(sun)) / Math.PI,
      mag = AS_BRIGHT[key] + 5 * Math.log10((len(p) * d) / AU ** 2) - 2.5 * Math.log10(Math.max(lit, 1e-3));
    draw.drawMoving(f.view, [...unit(at), ...(AS_STAR[key] ?? [1, 1, 1]), mag], {
      uPx: f.px.ratio * growth(f),
      uZoom: 0.6 - f.glare * 3,
      uFade: fade * f.exposure * smooth(1.25, 1.05, f.glare),
      uTwinkle: 0,
      uBall: f.hide,
    });
  }

  /** The Sun from the ground, in the light that eyes see. Low down, the air makes it yellow and then red. */
  function drawDaystar(f, ball) {
    const maps = studio.sunMaps(),
      { toMoon, wide, size, left, stop, high } = f.daystar,
      air = 1 / Math.max(0.03, Math.sin((Math.max(high, 0) + 1.5) * RAD));
    if (!maps) return;
    globe.daystar(f, { ...ball, fade: ball.fade * f.ground }, maps, {
      moon: { dir: toMoon, size, wide },
      left,
      stop,
      north: bodyTurn('sun', f.ms).map(row => row[2]),
      tint: [0.012, 0.045, 0.11].map(k => Math.exp(-k * (air - 1))),
    });
  }

  /** Is this world big enough on the screen for finer ground to show? Then get it ready. `size` is its radius in CSS pixels. */
  function lean(f, key, size, ball, ms = f.ms) {
    if (size * f.px.ratio > 330) studio.lean(f, key, { ...ball, turn: bodyTurn(key, ms) });
  }
  /** A world as we see it from `observer`: its light left it a while ago, at `ms`. */
  function seen(f, key, observer) {
    const v = sighted(key, f.ms, observer),
      d = len(v),
      ms = f.ms - (d / C) * 1000;
    return { key, d, ms, at: unit(v), sun: unit(mul(planet(key, ms), -1)) };
  }

  const inSky = []; // what the last frame had, for pointing at: { key, x, y, size }
  return {
    inSky,
    /** Every world's place out in space this frame. A planet's moons are among them once it is close enough to be drawn at its real size. */
    place(f, where) {
      const one = (key, p, fade = 1) => {
          const q = sub(p, f.eye),
            d = len(q),
            shown = lerp(shownRadius(f, key, d), radiusOf(key), f.by); // next to a spacecraft, all is as large as it would look from there
          return { key, d, p, at: mul(q, f.scale), shown, radius: shown * f.scale, size: f.pixels(shown, d), fade };
        },
        list = WORLDS.map(key => one(key, where(key, f.ms, f.k)));
      return list.concat(
        ...list.map(({ key, p, d }) => {
          const fade = FAMILY[key].length && smooth(1, 1.6, f.pixels(radiusOf(key), d) / leastOf(f, key));
          return fade ? FAMILY[key].map(moon => one(moon, add(p, offset(moon, f.ms)), fade)) : [];
        }),
      );
    },
    /** Get finer ground ready for whatever we are close to. This comes before any drawing. `observer` is where the sky is seen from. */
    leanIn(f, world, observer) {
      if (f.space > 0) for (const { key, size, at, radius } of world) lean(f, key, size, { at, radius, sun: sunFrom(f, key) });
      if (f.sky > 0.02 && f.fov < 8)
        for (const key of ['moon', 'mars', 'mercury']) {
          const { d, ms, at, sun } = seen(f, key, observer),
            size = f.pixels(radiusOf(key), d);
          lean(f, key, size, { at, radius: f.radiusFor(size, 1), sun }, ms);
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
    /** The paths of a planet's moons, brightest just behind each one. They show while the planet is small. */
    drawPaths(f, w) {
      const lines = lineBatch(f.px.ratio),
        turn = w.key === 'pluto' ? bodyTurn('pluto', f.ms) : null,
        small = f.space * (1 - smooth(80, 150, w.size));
      for (const moon of small > 0 ? FAMILY[w.key] : []) {
        const reach = reachOf(moon),
          // Right next to a moon its path would be a line across the picture.
          fade = small * smooth(1, 1.6, f.pixels(radiusOf(w.key), w.d) / leastOf(f, w.key)) * smooth(0.12, 0.5, f.dist / reach) * smooth(6, 20, f.pixels(reach, w.d));
        if (fade > 0.01)
          lines.path(
            moonPath(moon, f.ms, turn).map(p => f.rel(add(w.p, p))),
            t => [0.78, 0.85, 1, fade * (0.09 + 0.45 * (1 - t) ** 3)],
          );
      }
      draw.drawLines(f, lines.list);
    },
    /** Draw a world out in space. Returns false if there was nothing to see. */
    draw(f, w, sunView) {
      const { key, at, radius, size } = w,
        spot = f.screen(at),
        fade = f.space * w.fade * (key === 'moon' ? smooth(3e9, 3e6, f.dist) : 1);
      if (w.d < w.shown * (key === 'earth' ? 1.000002 : 1.0005) || fade <= 0 || !(spot || size > 40)) return false;
      if (key === 'sun' && f.by > 0.5) return false; // next to a spacecraft it is a blinding light, see gl/model.js
      if (f.shapes?.has(key)) return false; // it is drawn in its real shape, see small.js
      if (f.by && size < 1) return (drawAsStar(f, w, fade * f.by), false);
      drawWorld(f, key, { at, radius, sun: sunFrom(f, key), fade });
      const behind = key !== 'earth' && f.hidden(at),
        clear = MOONS[key] ? smooth(16, 34, f.pixels(reachOf(key), w.d)) : 1, // moons crowd around their planet from far away
        named =
          !behind &&
          size < 190 &&
          (key !== 'moon' || f.dist < 4e6 || f.flybys > 0.5) &&
          (key !== 'earth' || f.dist > 3e5) &&
          !(key === 'pluto' && sunView < 0.5 && f.dist > 1e8);
      if (spot && named && clear)
        f.label({
          id: 'world' + key,
          x: spot.x,
          y: spot.y + size + 4,
          text: nameOf(key),
          kind: 'world',
          rank: (key === 'sun' ? 9 : key === 'earth' ? (f.dist < 3e9 ? 9 : 4) : MOONS[key] ? 3 + Math.min(1, radiusOf(key) / 2000) : 5) + (f.film && (!MOONS[key] || key === 'moon') ? 12 : 0),
          fade: fade * clear,
          act: { world: key },
        });
      return true;
    },
    /** Where the Moon stands in front of the Sun, as a ball that hides the stars behind it. */
    darkMoon(f) {
      const { toSun, toMoon, wide, size } = f.daystar,
        radius = f.radiusFor(largeEnough(f, f.pixels(wide, 1)), 1);
      return [...unit(add(toSun, mul(sub(toMoon, toSun), radius / wide))), radius * size];
    },
    /** The Sun, Moon and planets where they are in the sky, seen from Earth. `also` is called for those big enough to show their ground. */
    drawInSky(f, observer, chosen, also) {
      inSky.length = 0;
      const points = [],
        all = WORLDS.filter(key => key !== 'earth').map(key => ({ ...seen(f, key, observer), fade: 1 }));
      // Zoom in on a planet, and its moons come into view.
      for (const home of [...all])
        for (const key of FAMILY[home.key]) {
          const fade = smooth(10, 30, f.pixels(reachOf(key), home.d)),
            w = fade > 0 && f.screen(home.at) && { ...seen(f, key, observer), fade, home };
          if (w) all.push(w);
        }
      for (const w of all.sort((a, b) => b.d - a.d)) {
        const { key, at, d, ms, sun, fade, home } = w;
        if (f.hidden(at, true)) continue;
        if (key === 'moon' && f.daystar && angle(at, f.daystar.toSun) < 0.05) continue; // a new Moon is lost in sunlight, or in front of the Sun
        const real = f.pixels(radiusOf(key), d),
          spot = f.screen(at),
          big = key === 'sun' || key === 'moon',
          mag = big ? 0 : brightness(key, f.ms);
        if (!spot && real < 200) continue;
        const size = big ? largeEnough(f, real) : real,
          round = big || real > (home ? 0.9 : 4),
          apart = home ? angle(at, home.at) : 1,
          behind = home && d > home.d && apart < radiusOf(home.key) / home.d;
        if (round) {
          const radius = f.radiusFor(size, 1),
            ball = { at, radius, sun, fade: f.sky * f.exposure * fade };
          if (key === 'sun' && f.daystar) {
            drawDaystar(f, ball);
            ball.fade *= 1 - f.ground;
          }
          if (ball.fade > 0) {
            drawWorld(f, key, ball, ms);
            if (f.ground && key !== 'sun') globe.haze(f, ball);
          }
          if (real > 200) also(key, { at, radius }, ms);
        } else if (!behind && !(home && sunLeft(key, ms) < 0.1)) points.push(...at, ...(AS_STAR[key] ?? [1, 1, 1]), mag + 5 * (1 - fade));
        const faint = mag > 5,
          visible = spot && !behind && (big || (faint || home ? f.fov < 25 : f.daylight < 0.75)) && !f.behindHills(at);
        if (visible) inSky.push({ key, ...spot, size });
        // A moon gets its name when it stands clear of its planet.
        const clear = home ? smooth(10, 24, f.pixels(apart, 1) - f.pixels(radiusOf(home.key), home.d)) : 1,
          // In an eclipse, a planet just over the Sun has its name above it, clear of the corona.
          dark = visible && f.air.uLit[1] && f.screen(f.daystar.toSun),
          lift = dark && dark.y > spot.y && dark.y - spot.y < 110 && Math.abs(dark.x - spot.x) < 80;
        if (visible && clear && key !== 'pluto' && !(key === 'sun' && f.air.uLit[1]))
          f.label({
            id: 'sky' + key,
            x: spot.x,
            y: spot.y + (lift ? -28 : round ? size + 3 : 9),
            text: nameOf(key).replace('The ', ''),
            kind: 'world',
            rank: chosen === key ? 18 : home ? 3 + Math.min(1, radiusOf(key) / 2000) : faint ? 2 : 11,
            fade: f.sky * fade * clear,
            act: { inSky: key },
          });
      }
      if (points.length) {
        const uZoom = Math.max(0, Math.log2(45 / f.fov)) * 0.55 + 0.6 - f.daylight * 3.4;
        draw.drawMoving(f.view, points, {
          uPx: f.px.ratio * growth(f),
          uZoom,
          uFade: f.sky * f.exposure * (1 - smooth(0.74, 0.92, f.daylight)) * (1 - (f.daystar?.stop ?? 0)),
          uTwinkle: 0,
          uBall: f.hide,
        });
      }
    },
  };
}
/** Which way the Sun is from a world. Distances may be squeezed, but directions never are. */
const sunFrom = (f, key) => (key === 'sun' ? [0, 0, 1] : unit(mul(planet(key, f.ms), -1)));

const lights = new Map();
/** How bright a planet or a moon is tonight, on the scale astronomers use for stars. Lower is brighter. */
function brightness(key, ms) {
  const day = Math.floor(ms / DAY),
    known = lights.get(key);
  if (known?.day === day) return known.mag;
  const p = planet(key, ms),
    mag = MOONS[key]
      ? AS_BRIGHT[key] + 5 * Math.log10((len(p) * len(sub(p, earth(ms)))) / AU ** 2)
      : Illumination(Body[PLANETS[key].name], MakeTime(new Date(ms))).mag;
  lights.set(key, { day, mag });
  return mag;
}
