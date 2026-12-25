// Rings around the Earth: over the visitor's city, where they light up the night and take away the Sun, and from space, with the shadow that they throw. What they do to
// the light is worked out in ../rings.js, and gl/rings.js draws them.
import { hoops } from '../gl/rings.js';
import { fill, texture } from '../gl/core.js';
import { AROUND, KINDS, daylightAt, decOf, glowAround, highOf, nightsUnder, onSides, sunLeft, sunOver, westOf } from '../rings.js';
import { DAY, EARTH_R, bodyTurn, earth } from '../astro.js';
import { DAYLIGHT, outshines } from '../suns.js';
import { RAD, add, clamp, cross, dot, lerp, mul, smooth, sub, unit } from '../math.js';

/** Seconds until they go all around the Earth. */
export const GROWS = 3.2;
/** What is written on them, and how far out. */
const NAMES = { c: ['C ring', 1.39], b: ['B ring', 1.74], gap: ['Cassini Division', 1.988], a: ['A ring', 2.14] };

export function ringLayer(studio) {
  const { gl, mapOf } = studio;
  let paint = null,
    glow = null, // how much light their shine gives the night side of the Earth: { map, of }
    last = null; // the light over a place, as last worked out
  const layer = {
    /**
     * Which rings there are: { kind, since, after, hurry, daily }, or null for none. They grow around the Earth `after` so many seconds, and `since` is when they began to, on the
     * clock of the page. While a year goes by in a `hurry`, the Moon and the planets would only flicker, so they stay away. And from space the Earth would spin 365 times,
     * so there the picture goes from the moment `daily` in whole days.
     */
    show: null,
    /** Whether they go all the way around by now. */
    whole: false,
    prepare(f) {
      f.rings = null;
      const { show } = layer;
      if (!show || f.away) return;
      const map = mapOf('ring');
      if (!map) return;
      show.since ??= f.seconds + (f.calm ? 0 : (show.after ?? 0));
      const pole = bodyTurn('earth', f.ms).map(row => row[2]),
        high = dot(f.sun, pole),
        eye = mul(sub(f.eye, earth(f.ms)), 1 / EARTH_R),
        { north, south } = onSides(high),
        gone = f.calm ? 1 : clamp((f.seconds - show.since) / GROWS),
        grown = 1 - (1 - gone) ** 2;
      layer.whole = gone >= 1;
      f.rings = { kind: show.kind, hurry: !!show.hurry, rock: show.kind === 'rock' ? 1 : 0, map, pole, eye, high, sides: dot(eye, pole) > 0 ? [north, south] : [south, north], grown, sun: null, light: null };
    },
    onPicture(ms) {
      const { daily } = layer.show ?? {};
      return daily ? daily + Math.round((ms - daily) / DAY) * DAY : ms;
    },
    get busy() {
      return !!layer.show && !layer.whole;
    },
    /** The light over a place at this moment: { lux, left, day, all, seems, out }. That is what the rings give, what they leave of the Sun, what the Sun would give without them, and all of it, how bright a day seems with that, and how far it outshines the stars. */
    over(f, { lat, lon }) {
      const { kind, grown } = f.rings,
        id = [kind, lat, lon, f.ms, grown].join();
      if (last?.id !== id) {
        const sun = sunOver({ lon }, f.ms),
          day = daylightAt(highOf(lat, sun)),
          left = lerp(1, sunLeft(kind, lat, sun), grown),
          lux = nightsUnder(kind, lat)(decOf(sun), westOf(sun)) * grown ** 2,
          all = day * left + lux;
        last = { id, lux, left, day, all, seems: day > 1 ? Math.min(1, all / day) ** 0.26 : 1, out: outshines(all / DAYLIGHT) };
      }
      return (f.rings.light = last);
    },
    /** Over a place on the ground. `sun` is how the Sun is to be drawn there, if it is up: see worlds.js. */
    drawInSky(f, here) {
      const { rings } = f,
        light = rings.light ?? { all: DAYLIGHT, left: 1 };
      paint ??= hoops(gl);
      const x = unit(sub(here.up, mul(rings.pole, dot(here.up, rings.pole)))),
        y = cross(rings.pole, x),
        both = { uEye: rings.eye, uPole: rings.pole, uSunny: f.sun, uRingMap: rings.map, uRock: rings.rock, uZenith: [...here.up, 1] };
      paint.draw(f, { ...both, uSides: rings.sides, uGrown: [...y, 0], uGrowth: rings.grown, uGain: (rings.rock ? 4.5 : 1.9) * (DAYLIGHT / clamp(light.all, 0.3, DAYLIGHT)) ** 0.055, uFade: f.ground * f.exposure });
      if (rings.sun) {
        const { at, radius, fade } = rings.sun,
          { wide, stop, high } = f.daystar,
          air = 1 / Math.max(0.03, Math.sin((Math.max(high, 0) + 1.5) * RAD));
        paint.sun(f, { ...both, uSunny: at, uTint: [0.012, 0.045, 0.11].map(k => Math.exp(-k * (air - 1))), uWide: radius, uTrue: radius < wide * 1.05 ? 1 : 0, uLeft: light.left, uStop: stop, uFade: fade * f.ground });
      }
      name(f, x, y, f.sky * f.ground, dir => dot(dir, here.up) > 0.1 && !f.behindHouses(dir));
    },
    /** From space, right after the Earth. */
    drawOutside(f) {
      const { rings } = f;
      paint ??= hoops(gl);
      paint.draw(f, { uEye: rings.eye, uPole: rings.pole, uSunny: f.sun, uRingMap: rings.map, uRock: rings.rock, uZenith: [0, 0, 1, 0], uSides: rings.sides, uGrown: [...unit(cross(rings.pole, rings.eye)), 0], uGrowth: rings.grown, uGain: 1.9, uFade: f.space * f.exposure });
      const x = unit(sub(rings.eye, mul(rings.pole, dot(rings.eye, rings.pole)))),
        y = cross(rings.pole, x);
      name(f, x, y, f.space, () => true);
    },
    /** What the Earth needs to know to be drawn with them: their shadow, and the light that they throw on its night side. */
    around(f) {
      const { rings } = f;
      if (!rings) return null;
      const dec = Math.round((Math.asin(rings.high) / RAD) * 2) / 2,
        of = `${rings.kind} ${dec}`;
      if (glow?.of !== of) {
        const source = { data: glowAround(rings.kind, dec), width: AROUND.hours, height: AROUND.lats },
          options = { mip: false, wrap: true, format: [gl.R8, gl.RED, gl.UNSIGNED_BYTE] };
        if (glow) fill(gl, glow.map, source, options);
        glow = { of, map: glow?.map ?? texture(gl, source, options) };
      }
      return { map: rings.map, rock: rings.rock, grown: rings.grown, glow: glow.map };
    },
  };

  /** Write the names of the rings on them, one below the other, where there is room to the left of the middle. `x` points in their plane to where we are, and `y` a quarter further east. */
  function name(f, x, y, fade, clear) {
    const { rings } = f,
      parts = KINDS[rings.kind];
    if (rings.grown < 1) return;
    const spotAt = (r, a, any) => {
      const dir = unit(sub(add(mul(x, r * Math.cos(a)), mul(y, r * Math.sin(a))), rings.eye));
      return (any || clear(dir)) && f.screen(dir);
    };
    const dark = Math.atan2(-dot(f.sun, y), -dot(f.sun, x)), // where the middle of the Earth's shadow lies
      inside = r => 1 - (dot(f.sun, x) * Math.cos(dark) + dot(f.sun, y) * Math.sin(dark)) ** 2 < 1 / r ** 2;
    if (rings.rock) return;
    for (const [key, [text, r]] of Object.entries(NAMES)) {
      const { from, to } = { from: parts.find(p => p.key === key).from, to: parts.findLast(p => p.key === key).to };
      let best = null;
      for (let a = -1.4; a <= 1.4; a += 0.1) {
        const on = spotAt(r, a);
        if (!on) continue;
        const [low, high] = [spotAt(from, a, true), spotAt(to, a, true)],
          tall = low && high ? Math.hypot(low.x - high.x, low.y - high.y) : 0,
          off = Math.abs(on.x - f.centre[0] * 0.62) + (tall < 13 ? 1e4 : 0) + (inside(r) && Math.abs(a - dark) < 0.5 ? 400 : 0);
        if (!best || off < best.off) best = { ...on, off };
      }
      if (best && best.off < 1e4) f.label({ id: 'hoop' + key, x: best.x, y: best.y, text, kind: 'hoop', rank: 12, fade: fade * smooth(0.9, 1, rings.grown) });
    }
    const on = inside(1.75) && spotAt(1.75, dark);
    if (on) f.label({ id: 'hoopdark', ...on, text: 'The Earth’s shadow', kind: 'hoop', rank: 13, fade, sides: ['', ' under'] });
  }
  return layer;
}
