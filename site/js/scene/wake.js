// Where the Earth has been. Close by, a ring for each of the last minutes stands where it was then, and out there it leaves its path behind: a wave, a
// corkscrew or a circle, depending on what we measure against. The numbers are in ../wake.js.
import { AU, EARTH_R, bodyTurn, earth, ground, planet } from '../astro.js';
import { add, apply, clamp, cross, dot, len, lerp, mul, smooth, sub, unit } from '../math.js';
import { LAP, earthThen, farFrom, lapOf, middleAt, moving, squeezeAt, stepOf, sunThen, uprightOver } from '../wake.js';
import { distance } from '../words.js';
import { wakes } from '../gl/wake.js';
import { lineBatch } from './frame.js';

const MINUTE = 6e4,
  EARTHLY = [0.72, 0.87, 1],
  SUNNY = [1, 0.8, 0.46],
  AMBER = [1, 0.78, 0.36],
  PALE = [0.8, 0.88, 1];
/** The other planets near the Sun leave paths too. How long a lap takes them, in laps of the Earth, and their color. */
const OTHERS = { mercury: [0.24085, [0.75, 0.7, 0.66]], venus: [0.6152, [1, 0.9, 0.66]], mars: [1.88085, [1, 0.55, 0.36]] };
const RINGS = 60,
  /** Which of them get a name, for so many minutes between two. */
  NAMED = { 1: [1, 5, 15, 60], 10: [1, 3, 6, 18] };
/** How far between two sizes we are, by ratio, from 0 to 1. */
const between = (a, b, x) => smooth(Math.log(a), Math.log(b), Math.log(x));

export function wakeLayer({ gl, draw }, worlds) {
  let paint = null,
    laps = null;
  const layer = {
    /**
     * What to show, or null: { ms, at, way, back, beads, goal, today, name, since, place }. `ms` is the day it is about, and `at` the moment that we are at,
     * or null for now. `way` is how the Sun moves, in km a second, and `back` the direction that all of it came from. `beads` are moments to mark on the
     * way: [text, ms, whether it matters]. `goal` is what to say about the place of that day, `today` about where we are now, and `name` about the place
     * where the Earth was at `at`. `since` is when the page was opened, and `place` where on the Earth it happened. `shown` is how much there is to see of
     * the rings, from 0 to 1.
     */
    path: null,
    /** Things to look at whose names start with "wake:", and axes to count angles from. */
    where: (key, ms, dist) => (layer.path ? middleAt(layer.path.at ?? ms, ms, layer.path.way, dist) : earth(ms)),
    axes: name => (name === 'wake' && layer.path ? uprightOver(layer.path.back) : null),
    /** Whether something moves, so that the picture has to be drawn again and again: the rings, or all of it as it comes and goes. */
    get busy() {
      return layer.on > 0 && (layer.close || layer.on < 1);
    },
    /** How much of it there is to see, from 0 to 1. */
    on: 0,
    close: false,

    /**
     * `f.wake`: whether all this is what we look at. `f.past`: the same point of view, but for the worlds as they were at the moment that we are at, and where
     * they were then. Null if that is now.
     */
    prepare(f, view) {
      const { path } = layer,
        here = !!path && view.focus === 'wake:',
        step = (f.seconds - layer.seconds) / 0.7;
      layer.on = f.calm ? +here : clamp(layer.on + (step < 1 ? step : 1) * (here ? 1 : -1));
      layer.seconds = f.seconds;
      f.wake = here ? 1 : 0;
      f.wakes = f.space * layer.on;
      layer.close = here && f.dist < 2e6;
      f.past = null;
      if (here) layer.squeeze = squeezeAt(view.dist); // on the way out, the picture stays as it was
      if (!here) return;
      // From close to the Earth, the names of the other planets would only be in the way.
      const { label } = f,
        quiet = l => (/^world(?!moon|sun)/.test(l.id) ? { ...l, fade: l.fade * (1 - nearly(f)) } : l);
      if (path.at === null) return void (f.label = l => label.call(f, quiet(l)));
      const gone = sunThen(path.at, f.ms, path.way, layer.squeeze);
      f.past = Object.assign(Object.create(f), { ms: path.at, eye: sub(f.eye, gone), rel: p => f.rel(add(p, gone)), label: l => label.call(f, { ...quiet(l), id: `then ${l.id}`, act: null }) });
    },
    /** The Earth of that day. It is long gone from there, so from close by there is little to see of it. */
    drawEarth(f, { at, radius, size }) {
      const { path } = layer,
        near = nearly(f);
      worlds.ghost(f, { at, radius, sun: unit(mul(earth(path.at), -1)), fade: f.space * lerp(1, 0.42, near) }, path.at);
      const spot = f.screen(at);
      if (spot) f.label({ id: 'earth then', x: spot.x, y: spot.y + size + 4, text: 'Earth', kind: 'world', rank: 20, fade: f.space * (1 - near) });
    },

    draw(f) {
      const { path } = layer;
      if (!path) return;
      const now = f.ms,
        at = path.at ?? now,
        { squeeze } = layer,
        /** Where the Earth was, on this picture. */
        spot = then => f.rel(earthThen(then, now, path.way, squeeze)),
        sunny = then => f.rel(sunThen(then, now, path.way, squeeze)),
        lines = lineBatch(f.px.ratio),
        far = f.wakes * between(0.006, 0.12, f.dist / AU),
        near = f.wakes * nearly(f) * (path.shown ?? 1);
      if (far > 0.01) drawPaths(f, lines, { path, now, at, squeeze, far, spot, sunny });
      if (near > 0.01) drawRings(f, lines, { path, now, at, near, spot });
      draw.drawLines(f, lines.list);
      drawEnds(f, { path, now, at, near, spot, sunny });
    },
  };
  /** How close to the Earth we are, from 0 to 1: whether the minutes matter, or the years. */
  const nearly = f => 1 - between(0.004, 0.03, f.dist / AU);

  /** One round spot, as large as a star of that brightness. */
  const dot_ = (f, points) => points.length && draw.drawMoving(f.view, points, { uPx: f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.7, 1.3), uZoom: 0, uFade: 1, uTwinkle: 0, uBall: f.hide });

  // --- Through the years -----------------------------------------------------------------------------------------------------------------
  function drawPaths(f, lines, { path, now, at, squeeze, far, spot, sunny }) {
    paint ??= wakes(gl);
    laps ??= {
      earth: paint.make(lapOf(now)),
      ...Object.fromEntries(Object.entries(OTHERS).map(([key, [long]]) => [key, paint.make(lapOf(now, 96, ms => planet(key, ms), long * LAP))])),
    };
    const eye = mul(sub(f.eye, sunThen(at, now, path.way, squeeze)), 1 / AU),
      reach = Math.max(5, (3.6 * f.dist) / AU),
      still = len(path.way) < 1, // against the Sun, all laps are the same one
      one = (lap, long, color, width, fade) => {
        const gone = (now - at) / LAP / long,
          all = (now - path.ms) / LAP / long;
        paint.draw(f, lap, {
          back: mul(path.way, (-long * LAP) / 1000 / squeeze / AU),
          at: [Math.floor(gone), gone % 1],
          eye,
          laps: still ? 1 : all,
          more: still ? 0 : 6 / long,
          color,
          width,
          fade: fade * far,
          reach,
        });
      };
    for (const [key, [long, color]] of Object.entries(OTHERS)) one(laps[key], long, color, 1, 0.34);
    if (!still) lines.add(sunny(path.ms), sunny(now), [...SUNNY, 0.42 * far], { width: 1.2 });
    one(laps.earth, 1, EARTHLY, 1.8, 1);
    const points = [];
    for (const [text, ms, matters] of path.beads) {
      const p = spot(ms),
        d = (len(p) * f.dist) / AU,
        on = !f.hidden(p) && f.screen(p),
        close = 1 / (1 + (d / 26) ** 1.4);
      if (points.length < 7 * 150) points.push(...unit(p), 1, 0.96, 0.9, lerp(4.6, 0.6, close) - (matters ? 1 : 0) + (1 - far) * 6);
      if (on) f.label({ id: `bead${ms}`, ...on, text, kind: matters ? 'star lit' : 'star', rank: matters ? 19 : 9 + 6 * close - 0.001 * d, fade: far * (matters ? 1 : lerp(0.35, 1, close)) });
    }
    dot_(f, points);
  }
  /** The two ends of the way: from close to the Earth, the place that it is all about, far down the row of rings. And from back there, the Sun of today, as one more star. */
  function drawEnds(f, { path, now, at, near, spot, sunny }) {
    const then = path.at !== null,
      away = (from, to) => (f.px.w / f.px.ratio < 760 ? '' : `, ${distance(farFrom(from, to, path.way))} away`), // a phone has no room for that
      end = (id, p, color, mag, text, kind, fade) => {
        if (fade < 0.02 || f.hidden(p)) return;
        dot_(f, [...unit(p), ...color, mag + 5 * (1 - fade)]);
        const on = f.screen(p);
        if (on) f.label({ id, x: on.x, y: on.y + (kind === 'world' ? 9 : 0), text, kind, rank: 21, fade });
      };
    if (!then || Math.abs(at - path.ms) > 6e7) end('goal', spot(path.ms), [1, 0.96, 0.9], 1, path.goal + away(path.ms, at), 'star lit', near);
    if (!then) return;
    const p = sunny(now),
      gone = (len(sub(p, sunny(at))) * f.dist) / AU,
      real = Math.max(1, len(sunThen(at, now, path.way)) / AU);
    end('today', p, SUNNY, Math.max(-7, -26.74 + 5 * Math.log10(real)), near > 0.5 ? path.today + away(at, now) : 'The Sun today', 'world', f.wakes * smooth(2, 7, gone));
  }

  // --- Minute by minute ------------------------------------------------------------------------------------------------------------------
  /** The outline of a ball as large as the Earth. */
  function ring(f, lines, at, color, width) {
    const d = len(at),
      r = EARTH_R * f.scale;
    if (d < r * 1.02) return 0;
    const size = f.pixels(r, d),
      cut = (r / d) ** 2,
      middle = mul(at, 1 - cut),
      wide = r * Math.sqrt(1 - cut),
      out = unit(at),
      a = unit(cross(out, f.up)),
      b = cross(a, out),
      n = clamp(Math.round(size * 0.8), 16, 120);
    if (size < 1.2) return size;
    let last = null;
    for (let i = 0; i <= n; i++) {
      const w = (i / n) * 2 * Math.PI,
        p = add(middle, add(mul(a, wide * Math.cos(w)), mul(b, wide * Math.sin(w))));
      if (last) lines.add(last, p, color, { width });
      last = p;
    }
    return size;
  }
  const ago = (minutes, word) => `${minutes >= 60 ? (minutes === 60 ? 'An hour' : `${minutes / 60} hours`) : minutes === 1 ? 'A minute' : `${minutes} minutes`} ${word}`;
  function drawRings(f, lines, { path, now, at, near, spot }) {
    const step = stepOf(len(moving(at, path.way))),
      then = path.at !== null,
      named = NAMED[step] ?? [1, 6];
    for (let i = RINGS; i >= 1; i--)
      for (const way of then ? [1, -1] : [-1]) {
        const ms = at + way * i * step * MINUTE;
        if (ms > now) continue;
        const p = spot(ms),
          size = ring(f, lines, p, [...PALE, near * lerp(0.62, 0.1, (i / RINGS) ** 0.6)], 1.1),
          on = named.includes(i) && size > 1.5 && f.screen(add(p, mul(f.up, EARTH_R * f.scale)));
        if (on && dot(p, f.fwd) > 0) f.label({ id: `ring${way * i}`, x: on.x, y: on.y - 11, text: ago(i * step, way > 0 ? 'later' : then ? 'earlier' : 'ago'), kind: 'ring', rank: 12 - i / 60, fade: near * 0.9 });
      }
    if (then) return nameSpot(f, lines, { path, at, near, spot });
    // The one from when this page was opened.
    const p = spot(path.since),
      gone = len(sub(p, spot(now))) / (EARTH_R * f.scale);
    if (gone < 0.12) return;
    const shown = near * smooth(0.12, 0.5, gone),
      size = ring(f, lines, p, [...AMBER, shown], 2),
      on = size > 1.5 && f.screen(add(p, mul(f.up, EARTH_R * f.scale)));
    if (on) f.label({ id: 'opened', x: on.x, y: on.y - 12, text: 'You opened this page here', kind: 'ring', rank: 20, fade: shown });
  }
  /** What the place is that we have come to, and where on the Earth it happened. */
  function nameSpot(f, lines, { path, at, near, spot }) {
    const p = spot(at),
      radius = EARTH_R * f.scale,
      size = ring(f, lines, p, [...AMBER, near], 2.2),
      on = f.screen(add(p, mul(f.up, radius)));
    if (on) f.label({ id: 'then', x: on.x, y: on.y - 14, text: path.name, kind: 'world', rank: 22, fade: near });
    if (!path.place || size < 30) return;
    const { lat, lon, name } = path.place,
      foot = mul(apply(bodyTurn('earth', at), ground(lat, lon)), f.scale),
      town = f.screen(add(p, foot));
    if (town) f.label({ id: 'city', ...town, text: name, kind: 'here', rank: 21, fade: near * (dot(foot, p) < 0 ? 1 : 0.45) });
  }
  return layer;
}
