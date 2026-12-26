// Your way after gravity has let go of you, seen from outside. Either as the stars see it: the Earth turns, and you go straight on. Or for a whole year, as the Earth sees it, with the Sun always on the same side.
// The way itself is worked out in ../loose.js, and app/loose.js says what is shown.
import { EARTH_R, bodyTurn, earth, ground } from '../astro.js';
import { TO_MOON } from '../loose.js';
import { speedOfEarth, stepAt } from '../walk.js';
import { add, apply, clamp, cross, dot, len, lerp, mul, smooth, sub, unit } from '../math.js';
import { DASHED, lineBatch } from './frame.js';

/** Is that something that this page looks at? */
export const isAdrift = key => /^adrift:/.test(key);
const AMBER = [1, 0.71, 0.18],
  PALE = [0.8, 0.88, 1],
  SUNNY = [1, 0.86, 0.5];
/** For the view of a year: toward the Sun, back along the way of the Earth, and straight up from that way. */
function sunward(ms) {
  const x = unit(mul(earth(ms), -1)),
    z = unit(cross(earth(ms), speedOfEarth(ms)));
  return { x, y: cross(z, x), z };
}
const inAxes = ({ x, y, z }, [a, b, c]) => add(add(mul(x, a), mul(y, b)), mul(z, c));

/** All of a way as the Earth sees it in the course of a year: [{ t, p }], with p in km toward the Sun, back along the way of the Earth, and up. */
export const turnedWay = way =>
  way.steps.map(({ t, p }) => {
    const { x, y, z } = sunward(way.ms + t * 1000);
    return { t, p: [dot(p, x), dot(p, y), dot(p, z)] };
  });
/** Where you are on it after so many seconds. */
export function turnedAt(way, t) {
  const { p } = stepAt(way, t),
    { x, y, z } = sunward(way.ms + t * 1000);
  return [dot(p, x), dot(p, y), dot(p, z)];
}

export function adriftLayer(studio) {
  const { draw } = studio;
  let many = 0, // ways so far, because a camera that flies away still asks where the last one was
    rest = {};
  const layer = {
    /**
     * What there is to see, or null: { way, t, mid, year, city, you, marks }. `way` is from letGo(), `t` how many seconds later it is, and `mid` the point that the camera looks at, in km from the middle of the Earth. `year` is
     * the same way as the Earth sees it, see turnedWay(), and then `mid` is meant like that, too. `city` is the name of the place, `you` what stands beside you, and `marks` are ticks on the way, [seconds, text].
     */
    show: null,
    focus: 'adrift:0',
    on: 0,
    get busy() {
      return layer.on > 0 && layer.on < 1;
    },
    where(key, ms) {
      if (rest[key]) return add(earth(ms), rest[key].at);
      const { show } = layer;
      if (!show || key !== layer.focus) return null;
      return add(earth(ms), show.year ? inAxes(sunward(ms), show.mid) : show.mid);
    },
    axes(name, ms) {
      if (rest[name]) return rest[name].axes;
      if (!layer.show || name !== layer.focus) return null;
      return layer.show.year ? sunward(ms) : { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
    },
    /** Whoever goes away, or watches another way, flies on from where this one was. */
    leave(ms) {
      if (!layer.show) return;
      rest = { [layer.focus]: { at: sub(layer.where(layer.focus, ms), earth(ms)), axes: layer.axes(layer.focus, ms) } };
      Object.assign(layer, { focus: `adrift:${++many}`, show: null });
    },
    prepare(f, view) {
      const here = !!layer.show && view.mode === 'world' && view.focus === layer.focus,
        step = Math.min(1, (f.seconds - (layer.seconds ?? f.seconds)) / 0.6);
      layer.on = f.calm ? +here : clamp(layer.on + step * (here ? 1 : -1));
      layer.seconds = f.seconds;
      f.adrift = layer.on * (1 - f.sky);
    },
    draw(f) {
      const { show } = layer;
      if (!show || f.adrift < 0.01) return;
      const home = earth(f.ms),
        lines = lineBatch(f.px.ratio);
      if (show.year) overYear(f, show, home, lines);
      else pastEarth(f, show, home, lines);
      draw.drawLines(f, lines.list);
    },
  };
  const point = (f, at, [r, g, b], mag) =>
    draw.drawMoving(f.view, [...unit(at), r, g, b, mag], { uPx: f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.7, 1.3), uZoom: 0, uFade: f.adrift, uTwinkle: 0, uBall: f.hide });
  /** Only what the Earth doesn't hide. */
  const open = (f, p) => (f.hidden(p) ? null : p);

  /** As the stars see it: the city goes around with the ground, and you don't. */
  function pastEarth(f, show, home, lines) {
    const { way, t, city } = show,
      fade = f.adrift,
      at = p => f.rel(add(home, p)),
      { place, ms } = way,
      spot = s => apply(bodyTurn('earth', ms + s * 1000), ground(place.lat, place.lon, 8)), // a little above the ground, so that it isn't cut by it
      you = stepAt(way, t).p,
      high = len(you) - EARTH_R,
      near = smooth(12 * EARTH_R, 4 * EARTH_R, f.dist);
    // The circle that the city goes around on, and how far it has come.
    if (near > 0.02) {
      const day = 86164;
      lines.path(Array.from({ length: 97 }, (_, i) => open(f, at(spot((i / 96) * day)))), [1, 1, 1, 0.22 * fade * near], { width: 1.1 }); // prettier-ignore
      const n = Math.max(2, Math.ceil(Math.min(t, day) / 900));
      lines.path(Array.from({ length: n + 1 }, (_, i) => open(f, at(spot((i / n) * Math.min(t, day))))), [1, 1, 1, 0.85 * fade * near], { width: 1.8 }); // prettier-ignore
    }
    // Hour by hour, how high you are above the ground right below you.
    for (let h = 1; h <= 24 && h * 3600 <= t; h++) {
      const p = stepAt(way, h * 3600).p,
        far = len(p) - EARTH_R,
        foot = at(mul(p, (EARTH_R + 10) / len(p))),
        alpha = 0.34 * fade * smooth(120, 900, far) * smooth(1.1, 0.4, (far / f.dist) * 2.4 - 0.4 * (h % 3 === 0 ? 1 : 0));
      if (alpha > 0.02 && !f.hidden(foot)) lines.add(foot, at(p), [...PALE, alpha], { width: 1 });
    }
    const passed = way.steps.filter(s => s.t < t);
    lines.path([...passed.map(s => open(f, at(mul(s.p, Math.max(1, (EARTH_R + 8) / len(s.p)))))), open(f, at(you))], [...AMBER, fade], { width: 2.4 }); // prettier-ignore
    // And straight on from there
    const { v } = stepAt(way, t),
      ahead = smooth(60, 400, high) * fade,
      along = unit(v);
    if (ahead > 0.02)
      [0, 1, 2, 3].forEach(i => {
        const piece = 0.13 * f.dist;
        lines.add(at(add(you, mul(along, piece * i))), at(add(you, mul(along, piece * (i + 1)))), [...PALE, ahead * (0.5 - 0.12 * i)], { width: 1.2, kind: DASHED, from: i * 12, to: (i + 1) * 12 });
      });
    if (f.dist > 5e5) ring(f, lines, p => at(p), sunward(f.ms), smooth(5e5, 9e5, f.dist) * fade);
    const now = at(spot(t)),
      here = open(f, now) && f.screen(now),
      mine = at(mul(you, Math.max(1, (EARTH_R + 8) / len(you)))),
      me = open(f, mine) && f.screen(mine);
    if (here && near > 0.05) {
      point(f, now, [1, 1, 1], -0.4);
      if (!me || Math.hypot(me.x - here.x, me.y - here.y) > 14 || t === 0) f.label({ id: 'adrift city', ...here, text: city, kind: 'here', rank: 22, fade: fade * near, sure: true, sides: [' under', '', ' flip', ' over'] });
    }
    const middle = near < 0.5 && f.screen(at([0, 0, 0]));
    if (middle) f.label({ id: 'adrift earth', x: middle.x, y: middle.y + f.pixels(EARTH_R, f.dist) + 4, text: 'Earth', kind: 'world', rank: 24, fade: fade * (1 - near), sure: true, sides: [''] });
    if (me) {
      point(f, mine, SUNNY, -2);
      if (show.you) f.label({ id: 'adrift you', ...me, text: show.you, kind: 'mark', rank: 26, fade, sure: true, sides: ['', ' over', ' flip'] });
    }
  }

  /** The way of the Moon, as a scale. */
  function ring(f, lines, at, axes, fade) {
    const points = Array.from({ length: 121 }, (_, i) => mul(add(mul(axes.x, Math.cos((i / 60) * Math.PI)), mul(axes.y, Math.sin((i / 60) * Math.PI))), TO_MOON));
    lines.path(points.map(at), [...PALE, 0.4 * fade], { width: 1.1 });
    const top = points.map(p => f.screen(at(p))).filter(Boolean).sort((a, b) => a.y - b.y)[0]; // prettier-ignore
    if (top && f.pixels(TO_MOON, f.dist) > 30) f.label({ id: 'adrift moon', ...top, text: 'The path of the Moon', kind: 'floor', rank: 14, fade: 0.9 * fade, sides: [' over'] });
  }

  /** As the Earth sees it: the Sun is always on the same side of the picture. */
  function overYear(f, show, home, lines) {
    const { t, year, marks = [] } = show,
      axes = sunward(f.ms),
      fade = f.adrift,
      at = p => f.rel(add(home, inAxes(axes, p))),
      you = show.at,
      passed = year.filter(s => s.t < t),
      all = [...passed.map(s => at(s.p)), at(you)],
      arrow = (dir, long, color, text, id) => {
        const from = at(mul(dir, 0.1 * long)),
          to = at(mul(dir, long));
        lines.path(Array.from({ length: 13 }, (_, i) => at(mul(dir, lerp(0.12, 1, i / 12) * long))), k => [...color, fade * lerp(0, 0.75, k)], { width: 1.4 }); // prettier-ignore
        const [a, b] = [f.screen(from), f.screen(to)];
        if (!a || !b) return;
        const l = Math.hypot(b.x - a.x, b.y - a.y) || 1,
          [ux, uy] = [(b.x - a.x) / l, (b.y - a.y) / l],
          ray = (x, y) => mul(f.ray(x, y), 0.5);
        for (const s of [1, -1]) lines.add(ray(b.x, b.y), ray(b.x - 9 * ux + 5 * s * uy, b.y - 9 * uy - 5 * s * ux), [...color, 0.75 * fade], { width: 1.4 });
        const flat = Math.abs(ux) > 0.7; // then its name stands over it, and clear of what is at its foot
        f.label({ id: `adrift ${id}`, x: lerp(a.x, b.x, 0.62), y: lerp(a.y, b.y, 0.62) - 6 * flat, text, kind: 'floor', rank: 18, fade, sure: true, sides: flat ? [' over'] : ['', ' flip'] });
      };
    ring(f, lines, at, { x: [1, 0, 0], y: [0, 1, 0] }, fade);
    if (f.pixels(EARTH_R, f.dist) < 12) {
      arrow([1, 0, 0], 0.1 * f.dist, SUNNY, 'To the Sun', 'sun');
      arrow([0, -1, 0], 0.1 * f.dist, PALE, 'The way of the Earth', 'way');
    }
    lines.path(all, k => [...AMBER, fade * lerp(0.45, 1, k)], { width: 2.4 });
    // A tick for every month
    const line = passed.length > 2 ? [...passed, { t, p: you }] : [];
    for (const [when, text] of marks) {
      const i = line.findIndex(s => s.t >= when);
      if (i < 1) continue;
      const [a, b] = [line[i - 1], line[i]],
        x = (when - a.t) / (b.t - a.t),
        p = f.screen(at(a.p.map((v, k) => lerp(v, b.p[k], x)))),
        q = f.screen(at(b.p)),
        o = f.screen(at(a.p));
      if (!p || !q || !o) continue;
      const l = Math.hypot(q.x - o.x, q.y - o.y) || 1,
        [ux, uy] = [(q.x - o.x) / l, (q.y - o.y) / l],
        ray = (x, y) => mul(f.ray(x, y), 0.5),
        apart = Math.hypot(p.x - f.screen(at([0, 0, 0]))?.x, p.y - f.screen(at([0, 0, 0]))?.y);
      lines.add(ray(p.x - uy * 6, p.y + ux * 6), ray(p.x + uy * 6, p.y - ux * 6), [1, 1, 1, 0.9 * fade], { width: 1.8 });
      if (apart > 46) f.label({ id: `adrift ${text}`, x: p.x, y: p.y, text, kind: 'floor', rank: 12, fade, room: 9, sides: ['', ' flip', ' under'] });
    }
    const me = f.screen(at(you)),
      earthly = f.screen(at([0, 0, 0]));
    if (earthly && f.pixels(EARTH_R, f.dist) < 6) {
      point(f, at([0, 0, 0]), [0.62, 0.78, 1], -1.6);
      f.label({ id: 'adrift earth', ...earthly, text: 'Earth', kind: 'here', rank: 24, fade, sure: true, sides: [' flip', ' under', ''] });
    }
    if (me) {
      point(f, at(you), SUNNY, -2);
      if (show.you) f.label({ id: 'adrift you', ...me, text: show.you, kind: 'mark', rank: 26, fade, sure: true, sides: ['', ' flip', ' over'] });
    }
  }
  return layer;
}
