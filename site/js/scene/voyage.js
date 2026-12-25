// The flight that never stops speeding up, from outside: the way from home to the ship as a line, with a tick for every birthday, the stars and galaxies that it comes close to, and in the end the
// ball of all that anybody can ever get to. Around it is the usual map, with everything where it is today. The sums are in ../boost.js, and app/voyage.js says what is shown.
import { EARTH_R, ECLIPTIC_UP, earth } from '../astro.js';
import { UPS } from '../camera.js';
import { LY } from '../stars.js';
import { EDGE } from '../galaxies.js';
import { reach } from '../boost.js';
import { MIDDLE, MLY } from './galaxies.js';
import { add, clamp, cross, dot, len, lerp, mul, slerp, smooth, sub, unit } from '../math.js';
import { DASHED, lineBatch } from './frame.js';

const AMBER = [1, 0.71, 0.18],
  PALE = [0.8, 0.88, 1],
  SKY = [0.42, 0.68, 1];

/**
 * From which side to look at a way from the Earth that is `km` long, as a direction at a right angle to it: at first from the day side of the Earth, then from above the paths of the planets, and at last
 * from above the disk of the Milky Way.
 */
export function sideOf({ dir, ms }, km) {
  const log = Math.log10(km),
    beside = (...ways) => unit(ways.map(v => sub(v, mul(dir, dot(v, dir)))).find(v => len(v) > 0.25)),
    // Of two sides that are as good, the one that takes less turning
    next = (v, was) => (dot(v, was) < 0 ? mul(v, -1) : v),
    toSun = unit(mul(earth(ms), -1)),
    day = beside(toSun, UPS.earth),
    planets = next(beside(ECLIPTIC_UP, toSun), day),
    ours = next(beside(UPS.galaxy, unit(MIDDLE)), planets);
  return slerp(slerp(day, planets, smooth(5.6, 8.6, log)), ours, smooth(11.5, 15.5, log));
}
/**
 * What one comes closest to on a way, compared to how far out it is: { at, along, off, text, act }, with `along` for how far out that is, and `off` for how far beside the way, in light-years. `things`
 * are { at, text, act }, with `at` in light-years from the Sun. No two of them are right next to each other.
 */
export function passing(dir, things) {
  const list = [];
  for (const p of things
    .map(it => ({ ...it, along: dot(it.at, dir) }))
    .map(it => ({ ...it, off: len(sub(it.at, mul(dir, it.along))) }))
    .filter(({ along, off }) => along > 3 && off < (along < 1e5 ? 0.12 : 0.05) * along)
    .sort((a, b) => a.off / a.along - b.off / b.along))
    if (list.length < 9 && list.every(q => Math.abs(Math.log(p.along / q.along)) > 0.55)) list.push(p);
  return list.sort((a, b) => a.along - b.along);
}

/** Is that something that this page looks at? */
export const isVoyage = key => key.startsWith('way:');

export function voyageLayer(studio) {
  const { draw, bubble } = studio;
  let many = 0, // flights so far, because a camera that flies away still asks where the last one was
    rest = {},
    since = 0;
  const layer = {
    /**
     * What there is to see, or null: { ms, dir, far, middle, you, marks, past }. `ms` is when it set out from the Earth, `dir` where to, and `far` how many light-years the ship has come. `middle`
     * is the share of the way at which the camera looks, `you` is the name beside the ship, `marks` are ticks on the way, [light-years, text], and `past` is what it comes close to:
     * { at, text, act }, with `at` in light-years from the Sun.
     */
    show: null,
    /** What the camera turns around: a point on the way from home to the ship. */
    focus: 'way:0',
    on: 0,
    get busy() {
      return layer.on > 0 && layer.on < 1;
    },
    where(key) {
      if (rest[key]) return rest[key].at;
      const { show } = layer;
      return show && key === layer.focus ? add(earth(show.ms), mul(show.dir, show.middle * (EARTH_R + show.far * LY))) : null;
    },
    /** z points along the way. */
    axes(name) {
      if (rest[name]) return rest[name].axes;
      const { show } = layer;
      if (!show || name !== layer.focus) return null;
      const x = unit(cross(Math.abs(show.dir[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], show.dir));
      return { x, y: cross(show.dir, x), z: show.dir };
    },
    /** Whoever goes away, or takes another way, flies on from where this one was. */
    leave() {
      if (!layer.show) return;
      rest = { [layer.focus]: { at: layer.where(layer.focus), axes: layer.axes(layer.focus) } };
      many++;
      Object.assign(layer, { focus: `way:${many}`, show: null });
    },
    prepare(f, view) {
      const here = !!layer.show && view.mode === 'world' && view.focus === layer.focus,
        step = clamp((f.seconds - since) / 0.7);
      since = f.seconds;
      layer.on = f.calm ? +here : clamp(layer.on + step * (here ? 1 : -1));
      f.voyage = layer.show ? layer.on * (1 - f.sky) : 0;
      // What has its name from here doesn't get another one from the map around it.
      f.passing = new Set(f.voyage ? (layer.show.past ?? []).map(({ act }) => Object.values(act)[0]) : []);
    },
    draw(f) {
      const { show } = layer;
      if (!show || f.voyage < 0.01) return;
      const { dir, far } = show,
        fade = f.voyage,
        from = earth(show.ms),
        at = ly => f.rel(add(from, mul(dir, EARTH_R + ly * LY))), // from the ground on
        lines = lineBatch(f.px.ratio),
        home = f.screen(at(0)),
        ship = f.screen(at(far)),
        // Things of the picture itself, whatever is behind them
        spot = (x, y) => mul(f.ray(x, y), 0.5);
      drawBall(f, from, fade);
      if (far * LY > 100) {
        const shares = [0, 0.01, 0.03, 0.08, 0.2, 0.4, 0.7, 1];
        lines.path(shares.map(t => at(far * t)), t => [...AMBER, fade * lerp(0.5, 1, t)], { width: 2 });
        // And where it goes on to
        [1, 1.25, 1.5, 1.75].forEach((t, i) => lines.add(at(far * t), at(far * (t + 0.25)), [...PALE, fade * (0.42 - 0.1 * i)], { width: 1.2, kind: DASHED, from: i * 12, to: (i + 1) * 12 }));
      }
      for (const it of show.past ?? []) drawPast(f, lines, it, show, fade);
      if (home && ship) {
        const [dx, dy] = [ship.x - home.x, ship.y - home.y],
          long = Math.hypot(dx, dy),
          [ux, uy] = [dx / long, dy / long];
        let last = long; // how far the last tick is from home, in pixels
        for (const [ly, text] of (show.marks ?? []).filter(([ly]) => ly <= far).reverse()) {
          const p = f.screen(at(ly));
          if (!p) continue;
          const here = Math.hypot(p.x - home.x, p.y - home.y),
            alpha = fade * smooth(10, 26, here) * (last === long ? 1 : smooth(6, 14, last - here));
          if (alpha < 0.05) break;
          last = here;
          lines.add(spot(p.x - uy * 6, p.y + ux * 6), spot(p.x + uy * 6, p.y - ux * 6), [1, 1, 1, 0.9 * alpha], { width: 1.8 });
          f.label({ id: `voyage ${text}`, x: p.x, y: p.y, text, kind: 'floor', rank: 16, fade: alpha * smooth(18, 40, here), room: 9, sides: ['', ' under'] });
        }
      }
      draw.drawLines(f, lines.list);
      if (ship) {
        draw.drawMoving(f.view, [...unit(at(far)), 1, 1, 1, -1.2], { uPx: f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.7, 1.3), uZoom: 0, uFade: fade, uTwinkle: 0, uBall: f.hide });
        if (show.you) f.label({ id: 'voyage you', ...ship, text: show.you, kind: 'here', rank: 24, fade, sure: true, sides: ['', ' flip', ' over'] });
      }
    },
  };
  /** Something real beside the way, with a line to the point where the ship is closest to it. */
  function drawPast(f, lines, { at, text, act }, { ms, dir, far }, fade) {
    const from = earth(ms),
      to = sub(mul(at, LY), from),
      along = dot(to, dir),
      share = along / (far * LY),
      strong = fade * smooth(0.05, 0.12, share) * smooth(1.12, 1, share);
    if (strong < 0.03) return;
    const thing = f.rel(add(from, to));
    lines.add(f.rel(add(from, mul(dir, along))), thing, [...PALE, 0.55 * strong], { width: 1.1 });
    const on = !f.hidden(thing) && f.screen(thing);
    if (on) f.label({ id: `voyage at ${text}`, ...on, text, kind: 'star', rank: 15, fade: strong, act });
  }
  /** As far as anybody can ever get, however fast they are, inside of all that can be seen. */
  function drawBall(f, from, fade) {
    const wide = f.dist / MLY / 1000, // billions of light-years
      strong = fade * smooth(2, 12, wide);
    if (strong < 0.01) return;
    const all = reach() * LY,
      eye = mul(sub(f.eye, from), 1 / all);
    bubble(f, { eye, color: SKY, fade: strong, rim: 1.6 * f.px.ratio, glow: 0.05 });
    nameRim(f, eye, all, 'As far as anybody can ever get', strong * smooth(8, 20, wide));
    nameRim(f, mul(sub(f.eye, from), 1 / (EDGE * MLY)), EDGE * MLY, 'As far as anybody can see', fade * smooth(30, 60, wide));
  }
  /** A name at the upper edge of a ball around home, `r` km large, from `eye`, which is measured in its radii. */
  function nameRim(f, eye, r, text, fade) {
    const away = len(eye);
    if (fade < 0.05 || away < 1.05) return;
    const back = mul(eye, 1 / away),
      over = unit(sub(f.up, mul(back, dot(f.up, back)))),
      // The rim that one sees is a little on this side of the middle.
      rim = add(mul(back, 1 / away), mul(over, Math.sqrt(1 - 1 / away ** 2))),
      on = f.screen(mul(sub(rim, eye), r * f.scale));
    if (on) f.label({ id: `voyage ${text}`, ...on, text, kind: 'hoop', rank: 18, fade, sides: [' over', ' under'] });
  }
  return layer;
}
