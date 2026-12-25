// A gravitational wave that sweeps over the Earth, and through the city of whoever watches. The sums are in ../ripples.js, and gl/ripples.js draws it.
import { C, EARTH_R, bodyTurn, ground } from '../astro.js';
import { add, apply, clamp, dot, mul, smooth, sub } from '../math.js';
import { moved, partsOf } from '../ripples.js';
import { ripples } from '../gl/ripples.js';

const AMBER = [1, 0.74, 0.28];
/** Strings on two tubes around the Earth, and rings that hold them together: how wide each tube is, in radii of the Earth, how many strings it has, and how bright. */
const TUBES = [
  [1.3, 20, 1],
  [1.95, 26, 0.7],
];

export function rippleLayer({ gl }) {
  let paint = null,
    kept = null, // the strings for the wave that was drawn last
    mine = null; // the one through the visitor's city
  const nameOf = (x, y) => `${x.toFixed(4)} ${y.toFixed(4)}`;
  function stringsFor({ plan }) {
    const reach = plan.reach / EARTH_R,
      strings = [],
      rings = [];
    for (const [r, n, bright] of TUBES) {
      for (let i = 0; i < n; i++) strings.push(r * Math.cos((i / n) * 2 * Math.PI), r * Math.sin((i / n) * 2 * Math.PI), bright, 0);
      const apart = reach / 9;
      for (let s = -9; s <= 9; s++) rings.push(s * apart, r, bright * 0.75, 1);
    }
    return { plan, strings: paint.make(strings), rings: paint.make(rings) };
  }

  const layer = {
    /**
     * What goes by, or null: { wave, plan, table, axes, ms, place, name, much }. `axes` are two across its way and its way, `ms` is when its strongest moment went through
     * the middle of the Earth, and `place` where the visitor is. `much` is how large everything moves.
     */
    show: null,
    /** How much of it there is to see, from 0 to 1. */
    on: 0,
    /** Whether the clock runs. It does so slowly that nobody else would notice. */
    runs: false,
    get busy() {
      return layer.runs || (layer.on > 0 && layer.on < 1);
    },
    prepare(f, view) {
      const here = !!layer.show && view.mode === 'world' && view.focus === 'earth',
        step = (f.seconds - (layer.seconds ?? f.seconds)) / 0.8;
      layer.on = f.calm ? +here : clamp(layer.on + (step < 1 ? step : 1) * (here ? 1 : -1));
      layer.seconds = f.seconds;
      if (layer.show) layer.was = layer.show;
      f.ripples = layer.was ? layer.on * f.space : 0;
      if (!f.ripples && paint) paint.free();
    },
    /** The Earth with the wave: `paint` draws the Earth as it always is. */
    draw(f, { at, radius }, earth) {
      const show = layer.was,
        { wave, plan, table, axes, ms, place, much } = show,
        now = (f.ms - ms) / 1000,
        early = smooth(plan.from, plan.from + 0.7 / plan.slow, now), // the picture begins somewhere in the wave, so let that come in softly
        state = { now, much: much * early * layer.on, way: axes };
      paint ??= ripples(gl);
      paint.load(table);
      if (kept?.plan !== plan) kept = stringsFor(show);
      const reach = plan.reach / EARTH_R,
        steps = Math.round(clamp((2 * plan.reach) / (plan.long / (f.quality < 0.95 ? 12 : 18)), f.quality < 0.95 ? 360 : 640, 2000)),
        all = { at, radius, reach, steps },
        fine = Math.min(1, f.pixels(EARTH_R, f.dist) / 60),
        both = side => {
          paint.lines(f, kept.rings, state, { ...all, steps: 96, side, fade: 0.34 * f.ripples * fine, width: 1, quiet: 0.45 });
          paint.lines(f, kept.strings, state, { ...all, side, fade: 0.62 * f.ripples, width: 1.15, quiet: 0.26 });
        };
      both(-1);
      const passes = Math.abs(now) < (1.1 * EARTH_R) / C + 0.0001 || partsNear(wave, now) > 0.004;
      if (passes) paint.earth(f, { at, radius }, state, { sun: apply(axes, f.sun), steps: f.quality < 0.7 ? 40 : f.quality < 1.2 ? 64 : 110 }, earth);
      else earth();
      both(1);
      if (place) drawPlace(f, show, state, { at, radius }, all);
    },
  };
  /** The strongest it is anywhere in the Earth. */
  const partsNear = (wave, now) => Math.max(...[-1, -0.5, 0, 0.5, 1].map(s => Math.hypot(...partsOf(wave, now - (s * EARTH_R) / C))));

  /** The city, moved along with the ground, and the string that runs through it. */
  function drawPlace(f, { wave, axes, place, name, ms }, state, { at, radius }, all) {
    const p = apply(bodyTurn('earth', f.ms), ground(place.lat, place.lon)),
      own = mul(p, 1 / EARTH_R),
      [x, y, s] = apply(axes, own),
      strong = partsOf(wave, state.now - (s * EARTH_R) / C),
      now = add(own, moved(own, axes, strong, state.much)),
      there = add(at, mul(now, radius)),
      seen = dot(sub(there, at), there) < 0.01 * radius * radius;
    if (mine?.key !== nameOf(x, y)) mine = { key: nameOf(x, y), line: paint.make([x, y, 1, 0]) };
    for (const side of [-1, 1]) paint.lines(f, mine.line, state, { ...all, side, fade: f.ripples, width: 2, calm: AMBER, moved: AMBER, inside: 0.4, quiet: 0.75, back: 0.8 });
    const on = f.screen(there);
    if (on) f.label({ id: 'here', ...on, text: name, kind: 'here', rank: 24, fade: f.ripples * (seen ? 1 : 0.5) });
  }
  return layer;
}
