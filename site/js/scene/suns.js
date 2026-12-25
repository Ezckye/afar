// Another star in the Sun's place, as seen from the ground. What is known about each is in ../suns.js. This works out what it is like at any
// moment, for the sky as well, and draws the star itself.
import { blazes } from '../gl/blaze.js';
import { SUNS, COMPANION, TODAY, companionAt, dazzles, farOf, halfOf, lampAt, lightOf, outshines, paperIn, seemsOf, skyOf, wayTo } from '../suns.js';
import { AU, SUN_R, earth } from '../astro.js';
import { RAD, clamp, cross, dot, fromSky, len, lerp, mix, mul, rotZ, smooth, sub, times, unit } from '../math.js';
import { lookOf } from './among.js';

/** How many seconds one star takes to give way to the next, how long everything stays as strange as it is at first, and how long eyes then need to get used to it. That is faster than they really are. */
export const GROWS = 1.6;
const STAYS = 1.8,
  LEARNS = 7;
const LEAST = 2e-5; // in radians: from nothing at all to a star is a long way, so it starts at this
const NOTHING = { hues: TODAY, hue: [1, 1, 1] };
/** How their axes stand: a little to the side, which shows for those that a fast spin has flattened. */
const AXIS = fromSky(200, 62),
  ACROSS = unit(sub([1, 0, 0], mul(AXIS, AXIS[0]))),
  TILT = [0, 1, 2].map(i => [ACROSS[i], cross(AXIS, ACROSS)[i], AXIS[i]]);

export function starLayer(studio) {
  const { gl, suns } = studio;
  let glare = null, // made when the first of them is there to be seen
    last = 0;
  const looks = new Map();
  /** What its surface looks like, in the color that eyes see. */
  function lookThere(key) {
    if (!looks.has(key)) {
      const { kind, kelvin, giant = 0, flat = 0 } = key === 'b' ? { ...COMPANION, kind: 'K' } : SUNS[key];
      const look = lookOf({ letter: kind, kelvin, giant, flat });
      looks.set(key, { ...look, limb: look.limb.map(v => v * 0.6), halo: 0, flames: 0 }); // even its edge outshines the sky
    }
    return looks.get(key);
  }
  const layer = {
    /**
     * Which star that is: { key, warm }, or null for the Sun. `was` is the one that gives way to it, `since` when that began, and `fresh` whether to
     * keep the eyes from getting used to it. `used` is how far they have, from 0 to 1. `name` is what to write next to it, and `second` next to the other one.
     */
    star: null,
    /** Is there so much light, or so large a star, that white words over the picture are hard to read? */
    glaring: false,
    /** What it is like at this moment. While one gives way to the other, everything is somewhere between the two. Null if it is the Sun. */
    now(f, up) {
      const { star } = layer;
      if (!star) return null;
      const s = star.was && !f.calm ? smooth(0, GROWS, f.seconds - star.since) : 1,
        dt = clamp(f.seconds - last, 0, 0.5);
      last = f.seconds;
      if (s === 1) star.was = null;
      const aim = star.fresh || (f.seconds < star.since + GROWS + STAYS && !f.calm) ? 0 : 1;
      star.used = f.calm ? aim : clamp((star.used ?? 0) + clamp(aim - (star.used ?? 0), -dt / 0.7, dt / LEARNS));
      star.settling = star.used !== (star.fresh ? 0 : 1);
      const used = star.used * star.used * (3 - 2 * star.used),
        [from, to] = [star.was ?? star, star],
        between = (value, least) => Math.exp(lerp(Math.log(Math.max(value(from), least)), Math.log(Math.max(value(to), least)), s)),
        light = between(w => lightOf(w.key, w.warm), 1e-9),
        half = between(w => halfOf(w.key, w.warm), LEAST),
        usedTo = w => (w === star ? used : (w.used ?? 1)), // the eyes were used to the one before
        [a, b] = [from, to].map(w => (w.key === 'hole' ? NOTHING : skyOf(SUNS[w.key], usedTo(w)))),
        own = w => (w.key === 'hole' ? NOTHING : skyOf(SUNS[w.key], usedTo(w) * 0.45)).hue, // it stays more colorful than white things in its light, since the glass takes away the glare
        seemsTo = w => lerp(Math.log(dazzles(light)), Math.log(Math.max(seemsOf(light), 1e-3)), usedTo(w)),
        dir = wayTo(f.ms),
        none = lightOf(to.key) ? (lightOf(from.key) ? 0 : 1 - s) : s, // how much of nothing it is
        seems = Math.exp(lerp(seemsTo(from), seemsTo(to), s)) * (1 - none);
      layer.glaring = seems > 1.3 || half > 0.2;
      return {
        key: to.key,
        dir,
        half: half <= LEAST * 1.01 ? 0 : half,
        lamp: lampAt(dir, up, half),
        light,
        seems,
        out: outshines(light) * (1 - none),
        hues: a.hues.flatMap((c, i) => mix(c, b.hues[i], s)),
        white: mix(...[from, to].map(w => (w.key === 'hole' ? [1, 1, 1] : paperIn(SUNS[w.key], usedTo(w)))), s),
        discs: [
          { key: from.key, fade: s < 1 && from.key !== to.key ? 1 : 0, hue: own(from) },
          { key: to.key, fade: from.key === 'hole' || from.key === to.key ? 1 : s, hue: own(to) },
        ],
        /** The planets stay where they are, so with the Earth somewhere else there is none of them. */
        planets: farOf(to.key, to.warm) === 1,
        moonlight: Math.min(1, light ** 0.15),
        pair: to.key === 'alpha' ? layer.second(f.ms, farOf(to.key, to.warm), s) : null,
      };
    },
    /** The other sun of Alpha Centauri, from the Earth: which way it stands, how wide it is and how much light it gives, next to the Sun today. */
    second(ms, far, fade) {
      const { to, far: apart } = companionAt(ms),
        way = sub(mul(to, apart * AU), mul(earth(ms), far)),
        d = len(way) / AU;
      return { dir: unit(way), half: (COMPANION.wide * SUN_R) / (d * AU), light: COMPANION.light / d ** 2, far: d, fade };
    },
    /** Is something still changing by itself? */
    get busy() {
      return !!layer.star && (!!layer.star.was || !!layer.star.settling);
    },
    /** Draw it where the Sun would be. `f.star` is what `now` gave. */
    draw(f) {
      const { star } = f,
        fade = f.sky * f.exposure * f.ground;
      if (star.pair && dot(star.pair.dir, f.zenith) > -0.02) one(f, 'b', { ...star.pair, hue: skyOf(COMPANION, 0.5).hue }, fade * star.pair.fade, 0.8);
      if (!star.half || dot(star.dir, f.zenith) < -Math.sin(star.half + 0.08)) return;
      for (const d of star.discs) if (d.fade && d.key !== 'hole') one(f, d.key, { ...star, hue: d.hue }, fade * d.fade, 1 - (star.discs[1].fade < 1 && d === star.discs[0] ? star.discs[1].fade : 0));
    },
    /** Write its name at it, and let it be the thing that is behind all others there: `things` are those that can be pressed. */
    name(f, things) {
      const { dir, half, key, pair } = f.star,
        { star } = layer;
      [[dir, half, star.name], pair && [pair.dir, pair.half, star.second]].forEach((one, i) => {
        const on = one && !f.behindHouses(one[0]) && f.screen(one[0]);
        if (!on || dot(one[0], f.zenith) < (i ? 0 : -Math.sin(half))) return;
        const size = f.pixels(Math.sin(one[1]), 1);
        things.unshift({ key: 'instead', ...on, size });
        if (one[2]) f.label({ id: 'skystar' + i, x: on.x, y: on.y + size + 4, text: one[2], kind: 'world', rank: key === 'hole' || i ? 13 : 17, fade: f.sky * f.ground });
      });
    },
  };

  /** One star: its surface, and the glare around it. */
  function one(f, key, { dir, half, hue }, fade, glaring) {
    const look = lookThere(key),
      share = (2 * half) / (f.fov * RAD), // of the height of the picture
      stop = smooth(0.012, 0.14, share), // the more of the picture it fills, the darker the glass that we look through
      radius = Math.max(Math.sin(half), f.radiusFor(1.4, 1)),
      turn = times(TILT, rotZ(f.calm ? 0 : f.seconds * 0.004));
    suns.draw(f, { at: dir, radius, turn, flat: look.flat, sun: mul(dir, -1), fade }, { ...look, hue: hue.map(v => v ** 2.2), power: look.power * lerp(7, 1.6, stop) }, [...f.zenith, 1]);
    glare ??= blazes(gl);
    glare(f, { to: dir, half, hue, fade: fade * glaring * lerp(1, 0.4, stop) });
  }
  return layer;
}
