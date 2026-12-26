// The Sun, the planets and their moons: from out in space, and as the points of light they are from Earth.
import { AU, C, BODIES, EARTH_R, PLANETS, planet, earth, moon, offset, sighted, bodyTurn } from '../astro.js';
import { MOONS, moonsOf, moonPath, reachOf } from '../moons.js';
import { shadeOn, shadeInstead, shineOn, sunLeft, moonExposure } from '../shadow.js';
import { FAR, RINGS, STANDINS, shadowOn, sizeOf } from '../swap.js';
import { RAD, add, sub, mul, dot, len, unit, angle, clamp, lerp, smooth } from '../math.js';
import { MakeTime, Illumination, Body } from '../vendor/astronomy.js';
import { LOOK, LEAST, SHINE, AS_STAR, AS_BRIGHT } from './looks.js';
import { lineBatch } from './frame.js';

const DAY = 864e5,
  YEAR = 365.2564 * DAY,
  GROWS = 1.6, // seconds in which one world in the Moon's place grows or shrinks into another
  WAITS = 6; // and how many it waits for a map that is late. After that it begins with a blurry one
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
/** Whether there is room for the name of a planet at that spot on the picture, or it would lie on the Sun. */
function besideSun(f, { x, y }) {
  const sun = f.screen(f.rel([0, 0, 0])),
    d = len(f.eye);
  return sun ? smooth(6, 20, Math.hypot(x - sun.x, y - sun.y) - f.pixels(shownRadius(f, 'sun', d), d)) : 1;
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
  const { globe, draw, mapOf, wear, veil } = studio;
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

  /** Draw one world as it was at a moment. `at` and `radius` are in drawing units. `own` is for one that is not where it belongs: { turn, shade, near }. */
  function drawWorld(f, key, ball, ms = f.ms, own = null) {
    const turned = { ...ball, turn: own?.turn ?? bodyTurn(key, ms) };
    if (key === 'sun') {
      const maps = studio.sunMaps();
      if (maps) globe.sun(f, turned, maps);
    } else if (key === 'earth') {
      const maps = studio.earthMaps();
      if (!maps) return;
      if (f.gap) globe.shake.inside(f, { ...turned, gap: f.gap }, f.gap.wave);
      globe.earth(f, { ...turned, shade: own?.shade ?? shadeOn(key, ms), gap: own ? null : f.gap }, { ...maps, ...(own?.bare && { clouds: null }), moon: own ? [0, 0, 0] : moonlight(ms), near: own ? {} : studio.near(key), rings: own ? null : layer.ringed?.(f) });
    } else {
      const look = LOOK[key],
        size = f.pixels(ball.radius, len(ball.at)),
        ringMap = key === 'saturn' ? mapOf('ring') : null,
        plain = look.plain && { map: studio.white, gain: look.plain, vivid: 1 },
        worn = plain && size < 12 ? plain : (wear(key, size * f.px.ratio) ?? plain); // a moon as small as a dot needs no map
      if (!worn) return;
      Object.assign(turned, { flat: look.flat, long: look.long });
      if (own) turned.shade = own.shade;
      else if (BODIES[key].of || size > 20) turned.shade = shadeOn(key, ms);
      const real = radiusOf(key) * f.scale,
        larger = smooth(1.2, 4, ball.radius / real), // drawn as a sign rather than a place, so its night side should show too
        longer = key === 'moon' && !own ? moonExposure(ms) : 1,
        open = aperture(f, turned) * longer,
        dress = { ...look, ...worn },
        near = own ? own.near : MOONS[key] && shineOn(key, ms);
      (key === 'moon' && !own && layer.dug ? layer.dug : globe.planet)(f, turned, {
        ...dress,
        ringMap,
        gain: mul(dress.gain, open),
        haze: look.haze && mul(look.haze, open),
        glow: (0.0015 + 0.22 * larger) / longer,
        aired: own || key === 'moon' ? 1 : 0,
        near: studio.near(key),
        shine: near && { ...near, color: mul(SHINE[own ? 'earth' : MOONS[key].of], near.power * open) },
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
      { toMoon, wide, size, left, stop, high, echo } = f.daystar,
      air = 1 / Math.max(0.03, Math.sin((Math.max(high, 0) + 1.5) * RAD));
    if (!maps) return;
    globe.daystar(f, { ...ball, fade: ball.fade * f.ground }, maps, {
      moon: { dir: toMoon, size, wide },
      left,
      stop,
      echo,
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

  /** How something is turned when it stands in the Moon's place. Moons go on showing the Earth one side, and planets keep their axis and their day. */
  const turnThere = (key, ms) => bodyTurn(MOONS[key] || key === 'hole' ? 'moon' : key, ms);
  /** What else there is to know about it: it is lit by the Earth, and once a month it can be in the Earth's shadow. */
  const placeThere = (key, ms) => {
    const near = shineOn('moon', ms);
    return { turn: turnThere(key, ms), shade: shadeInstead(sizeOf(key), ms), near };
  };
  /** Whether the pictures that it is made of are here. Asking for them also fetches them. */
  const dressed = key => key === 'hole' || (key === 'earth' ? !!studio.earthMaps() : [mapOf(key), key !== 'saturn' || mapOf('ring')].every(Boolean));
  /** How far one has given way to the other, from 0 to 1, and how large the ball is meanwhile, in km. The one that comes waits for its map, but not forever. */
  function change(f, { instead } = layer) {
    if (!instead.was) return { s: 1, km: (instead.now = sizeOf(instead.key)) };
    instead.late ??= instead.since + WAITS;
    if (!dressed(instead.key) && f.seconds < instead.late) instead.since = Math.max(instead.since, f.seconds);
    const gone = clamp((f.seconds - instead.since) / GROWS),
      s = gone * gone * (3 - 2 * gone);
    instead.now = Math.exp(lerp(Math.log(instead.from ?? sizeOf(instead.was)), Math.log(sizeOf(instead.key)), s));
    return { s, km: instead.now };
  }
  /** Whether the Moon is there too, as a small one next to it. Around the new Moon there would be nothing to see of it. */
  const compares = ({ at, sun }) => layer.instead.beside && layer.instead.key !== 'moon' && dot(at, sun) < Math.cos(16 * RAD);
  /** Another world, or two of them while one makes way for the other, in the Moon's place in the sky. `w` is where that is. */
  function drawInstead(f, w) {
    const { instead } = layer,
      { at, d, ms, sun } = w,
      { s, km } = change(f),
      size = key => sizeOf(key) / d,
      radius = km / d,
      one = (key, fade, where = at, r = radius) => {
        if (fade <= 0 || key === 'hole' || f.pixels(r, 1) < 0.2) return;
        const flat = LOOK[key]?.flat ?? 0,
          own = placeThere(key, ms),
          ball = { at: where, radius: r, sun, fade: fade * f.sky * f.exposure },
          map = key === 'saturn' && mapOf('ring'),
          byDay = smooth(-0.06, 0.18, dot(f.sun, f.zenith)) * f.air.uLit[0]; // unless this very world hides the Sun. Sunlit clouds are still several times as bright as the blue sky, and bare ground hardly
        drawWorld(f, key, ball, ms, own);
        veil(f, { ...ball, turn: own.turn, flat, fade: ball.fade * f.ground, clear: lerp(0.1, clamp(1.15 - 1.3 * STANDINS[key].light, 0.35, 1), byDay), day: byDay, dark: own.shade.uShade.slice(0, 4) }, map ? { map, from: 1.24, to: RINGS } : null);
      };
    if (compares(w)) one('moon', smooth(0.7, 1, s), besideIt(f, at, size(instead.key), instead.key, ms), size('moon'));
    if (s === 1) instead.was = null;
    // The one that goes stays behind the other until that is opaque. It must not look out at the poles of one that is flat.
    if (instead.was) one(instead.was, 1 - smooth(0.55, 1, s), at, radius * (1 - (LOOK[instead.key]?.flat ?? 0) * smooth(0, 0.3, s)));
    one(instead.key, smooth(0, 0.7, s));
    return radius;
  }
  /** The same, seen from out in space. `w` is the Moon's place there, with the size of what stands in it. */
  function drawOutside(f, { at, radius, size }, fade) {
    const { instead } = layer,
      { key, was } = instead,
      { s } = change(f),
      sun = sunFrom(f, 'moon'),
      spot = f.screen(at);
    for (const [one, share] of [[was, 1], [key, s]]) if (one && share && one !== 'hole' && size > 0.2) drawWorld(f, one, { at, radius, sun, fade: fade * share }, f.ms, placeThere(one, f.ms));
    if (s === 1) instead.was = null;
    if (spot && !instead.was) f.label({ id: 'instead', x: spot.x, y: spot.y + (key === 'hole' ? 8 : size + 4), text: calledThere(key), kind: 'world', rank: 9, fade });
    return false; // the names on its ground would be those of the Moon
  }
  /** Where to show the Moon itself for comparison: a little to the left, or on a phone below, where there is more room. Next to Saturn it is above the pole, past the rings. */
  function besideIt(f, at, radius, key, ms) {
    const pole = key === 'saturn' && turnThere(key, ms).map(row => row[2]),
      [x, y] = pole ? [dot(pole, f.right), dot(pole, f.up)] : f.px.w < f.px.h ? [-0.6, -0.8] : [-1, 0.25],
      long = Math.hypot(x, y) * (pole && y < 0 ? -1 : 1),
      way = add(mul(f.right, x / long), mul(f.up, y / long)),
      across = unit(sub(way, mul(at, dot(way, at)))),
      rim = pole && unit(sub(across, mul(pole, dot(across, pole)))), // out to the edge of the rings on that side, which can be closer to us than Saturn is
      wide = Math.max(Math.asin(radius), rim ? angle(at, unit(add(at, mul(rim, RINGS * radius)))) : 0),
      off = wide + sizeOf('moon') / FAR + (pole ? 0.075 : key === 'hole' ? 0.1 : 0.055) * f.fov * RAD * (key === 'hole' ? 1 : smooth(0, 0.1, wide / (f.fov * RAD))) + 0.01 * f.fov * RAD;
    return add(mul(at, Math.cos(off)), mul(across, Math.sin(off)));
  }
  const calledThere = key => (key === 'hole' ? 'Black hole' : key === 'moon' ? 'The Moon' : nameOf(key).replace('The ', ''));
  /** What it is called, right below it, what the small one next to it is, and what the dark dot on it. */
  function nameInstead(f, w, radius, observer, also) {
    const { at, ms, sun } = w,
      { key, was } = layer.instead,
      size = f.pixels(radius, 1),
      name = (id, dir, drop, text, rank) => {
        const on = !f.behindHills(dir) && f.screen(dir);
        if (on) f.label({ id, x: on.x, y: on.y + drop, text, kind: 'world', rank, fade: f.sky * f.ground });
      },
      drop = key === 'hole' ? 8 : size * (1 - (LOOK[key]?.flat ?? 0) / 2) + 6,
      sunny = angle(at, sun) < 1.6 * radius && dot(sun, f.up) < dot(at, f.up); // the Sun is where the name would be
    if (was) return;
    name('instead', at, sunny ? -drop - 19 : drop, calledThere(key), 19);
    if (compares(w)) name('beside', besideIt(f, at, radius, key, ms), f.pixels(sizeOf('moon') / sizeOf(key) * radius, 1) + 4, 'The Moon', 18);
    const spot = size > 60 && shadowOn(key, ms);
    if (spot) name('shadow', unit(sub(spot, observer)), f.pixels(EARTH_R / sizeOf(key) * radius, 1) + 2, 'The Earth’s shadow', 17);
    if (size > 200 && !MOONS[key] && key !== 'hole') also(key, { at, radius }, ms);
    const on = f.screen(at);
    if (on) inSky.push({ key: 'instead', ...on, size });
  }

  const inSky = []; // what the last frame had, for pointing at: { key, x, y, size }
  const layer = {
    inSky,
    /** The Earth as it was at another moment, somewhere else. Nobody remembers its clouds. */
    ghost: (f, ball, ms) => drawWorld(f, 'earth', ball, ms, { turn: bodyTurn('earth', ms), shade: shadeOn('earth', ms), bare: true }),
    /** What stands where the Moon is, if anything does: { key, was, since, beside }. `was` is what stood there before, and gives way from second `since` on. `beside` shows the Moon next to it. */
    instead: null,
    /** Draws the Moon with words in its ground instead, while there are any. See words.js. */
    dug: null,
    change,
    dressed,
    /** Whether one is still giving way to another. */
    get busy() {
      return !!layer.instead?.was;
    },
    /** Every world's place out in space this frame. A planet's moons are among them once it is close enough to be drawn at its real size. */
    place(f, where) {
      const one = (key, p, fade = 1) => {
          const q = sub(p, f.eye),
            d = len(q),
            shown = key === 'moon' && layer.instead ? change(f).km : lerp(shownRadius(f, key, d), radiusOf(key), f.by); // next to a spacecraft, all is as large as it would look from there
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
      if (f.space > 0) for (const { key, size, at, radius } of world) if (key !== 'moon' || !(layer.instead || layer.dug)) lean(f, key, size, { at, radius, sun: sunFrom(f, key) });
      if (f.sky > 0.02 && f.fov < 8 && !layer.instead)
        for (const key of layer.dug ? ['mars', 'mercury'] : ['moon', 'mars', 'mercury']) {
          const { d, ms, at, sun } = seen(f, key, observer),
            size = f.pixels(radiusOf(key), d);
          lean(f, key, size, { at, radius: f.radiusFor(size, 1), sun }, ms);
        }
    },
    drawOrbits(f, fade, ms = f.ms) {
      const lines = lineBatch(f.px.ratio);
      for (const key of Object.keys(PLANETS)) {
        const points = orbit(key, ms).map(p => f.rel(f.squash(p)));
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
      if (key === 'sun' && (f.by > 0.5 || f.lift > 0.5)) return false; // next to a spacecraft it is a blinding light, see gl/model.js, and over a dark city it comes up through the air, see umbra.js
      if (key === 'moon' && layer.instead) return drawOutside(f, w, fade);
      const lit = f.off ? f.sunless.reached(key) : 1;
      if (key === 'sun' && !lit) return false; // see sunless.js
      if (f.shapes?.has(key)) return false; // it is drawn in its real shape, see small.js
      if (f.by && size < 1) return (drawAsStar(f, w, fade * f.by), false);
      drawWorld(f, key, { at, radius, sun: sunFrom(f, key), fade: fade * lerp(0.24, 1, lit) });
      const behind = key !== 'earth' && f.hidden(at),
        clear = MOONS[key] ? smooth(16, 34, f.pixels(reachOf(key), w.d)) : key === 'sun' || size > 20 || !spot ? 1 : besideSun(f, spot), // moons crowd around their planet from far away, and planets around the Sun
        named =
          !behind &&
          size < 190 &&
          (key !== 'moon' || f.dist < 4e6 || f.flybys > 0.5) &&
          (key !== 'earth' || f.dist > 3e5) &&
          (!(f.umbra || f.lift || f.loose || f.adrift) || key === 'moon') &&
          !f.aboard &&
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
    /** The Sun and the Moon once they are dark, as they stand in the sky over a place: [key, way there, radius in drawing units]. */
    darkOnes: (f, observer) =>
      ['sun', 'moon']
        .filter(key => f.sunless.shines(key) < 0.01)
        .map(key => {
          const { at, d } = seen(f, key, observer);
          return [key, at, f.radiusFor(largeEnough(f, f.pixels(radiusOf(key), d)), 1)];
        }),
    /** The Sun, Moon and planets where they are in the sky, seen from Earth. `also` is called for those big enough to show their ground. */
    drawInSky(f, observer, chosen, also) {
      inSky.length = 0;
      const points = [],
        { instead } = layer,
        { star } = f, // stands in for the Sun, and is not drawn here
        all = WORLDS.filter(key => key !== 'earth' && (key !== instead?.key || key === 'moon') && !((f.rings?.hurry || f.burst?.hurry || f.spotted?.hurry) && key !== 'sun') && !(star && (key === 'sun' || (key !== 'moon' && !star.planets)))).map(key => ({ ...seen(f, key, observer), fade: 1 })); // what stands in for the Moon is gone from its own place
      // Zoom in on a planet, and its moons come into view.
      for (const home of [...all])
        for (const key of FAMILY[home.key]) {
          const fade = smooth(10, 30, f.pixels(reachOf(key), home.d)),
            w = fade > 0 && f.screen(home.at) && { ...seen(f, key, observer), fade, home };
          if (w) all.push(w);
        }
      for (const w of all.sort((a, b) => b.d - a.d)) {
        const { key, at, d, ms, sun, fade, home } = w;
        if (key === 'moon' && instead) {
          nameInstead(f, w, drawInstead(f, w), observer, also);
          continue;
        }
        const lit = f.sunless ? f.sunless.shines(key) : 1; // see sunless.js
        if (lit <= 0 && !(key === 'sun' && f.sunless.echo < 60)) continue;
        if (f.hidden(at, true) && !(key === 'sun' && (instead || f.sunless)) && !(key === 'moon' && star)) continue;
        if (key === 'moon' && f.daystar && !(star?.half > 0.02) && angle(at, f.daystar.toSun) < 0.05) continue; // a new Moon is lost in sunlight, or in front of the Sun
        const real = f.pixels(radiusOf(key), d),
          spot = f.screen(at),
          big = key === 'sun' || key === 'moon',
          mag = big ? 0 : Math.max(brightness(key, f.ms) - (star ? 2.5 * Math.log10(star.light) : 0), -6) + (f.sunless ? f.sunless.dazzled - 2.5 * Math.log10(lit) : 0);
        if (!spot && real < 200) continue;
        const size = big && !instead && !star ? largeEnough(f, real) : real,
          round = big || real > (home ? 0.9 : 4),
          apart = home ? angle(at, home.at) : 1,
          behind = home && d > home.d && apart < radiusOf(home.key) / home.d;
        if (round) {
          const radius = f.radiusFor(size, 1),
            ball = { at, radius, sun, fade: f.sky * f.exposure * fade * (star?.moonlight ?? 1) * (key === 'sun' ? 1 : lit) };
          if (key === 'sun' && f.daystar) {
            if (f.rings) f.rings.sun = { ...ball }; // it goes on after them, see rings.js
            else drawDaystar(f, ball);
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
  return layer;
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
