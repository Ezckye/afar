// A snowball on its way from the visitor's city: the ball itself, the path behind it and before it, where that ends, and the sling that it is thrown with.
// The sums are in ../toss.js, and ../chase.js says where the camera is.
import { EARTH_R, MOON_R, bodyTurn, compass, earth, ground, moon } from '../astro.js';
import { TAU, add, apply, clamp, cross, dot, len, lerp, mul, rotX, rotZ, smooth, sub, times, unit } from '../math.js';
import { fromEarth, fromSun, heightAt, moonAt } from '../toss.js';
import { snowball } from '../gl/snowball.js';
import { DASHED, lineBatch } from './frame.js';

/** Every throw has a name of its own, like "toss:3", so that the camera can fly from the last ball to the next one. */
export const isBall = key => key.startsWith('toss:');
/** How many pixels from the middle of the ball to its edge. */
const SIZE = 10,
  WHITE = [1, 1, 1],
  /** Under every line lies a darker and wider one, or it would be lost over clouds and ice. */
  SHADE = [0, 0, 0],
  /** One dash and the gap after it, in seconds of the film, and before there is one, as a part of how far away we are. */
  DASH = 0.07,
  DASH_LONG = 0.022;

export function tossLayer({ gl, draw }) {
  let paint = null,
    spun = 0,
    many = 0,
    rest = null; // where the last one was when we left it: { name, of, at, axes }
  const layer = {
    /**
     * What there is to see, or null: { place, path, trace, film, flying, over, end, pull }. `path` is the way it goes, or would go, and `trace` that in points.
     * `film` is what chase() has made of it, `end` what to write where it comes down, `over` when it did, in seconds of the page, and `pull` is where the sling is
     * held: { x, y, live, full }, in pixels from the ball.
     */
    show: null,
    /** What to look at, and the name of the axes to count angles from. */
    focus: 'toss:0',
    /** How much of it there is to see, from 0 to 1. */
    on: 0,
    /** Set while the camera moves with it. */
    moving: false,
    get busy() {
      return layer.on > 0 && (layer.on < 1 || !layer.show || layer.moving || pulsing());
    },
    /** Where the ball is, from the Sun. */
    ballAt(ms) {
      const { place, path, flying } = layer.show;
      if (!flying) return add(earth(ms), apply(bodyTurn('earth', ms), ground(place.lat, place.lon, 0.002)));
      const t = clamp((ms - path.ms) / 1000, 0, path.seconds);
      return t <= path.near ? add(earth(ms), fromEarth(path, t)) : fromSun(path, t);
    },
    /** What the camera looks at. That is the ball, and later sometimes the Sun. */
    where(key, ms) {
      if (key === rest?.name) return add(middleOf(rest.of, ms), rest.at);
      const { show } = layer;
      if (key !== layer.focus || !show) return null;
      const at = layer.ballAt(ms);
      return show.flying ? mul(at, 1 - show.film.centredAt((ms - show.path.ms) / 1000)) : at;
    },
    axes(name, ms) {
      if (name === rest?.name) return rest.axes;
      if (name !== layer.focus || !layer.show) return null;
      const { place, path, film, flying } = layer.show;
      if (flying) {
        const t = clamp((ms - path.ms) / 1000, 0, path.seconds);
        return { ...film.axesAt(t), low: Math.max(-80, film.lowAt(t)) };
      }
      const turn = bodyTurn('earth', ms),
        { east, north, up } = compass(place.lat, place.lon);
      return { x: mul(apply(turn, north), -1), y: apply(turn, east), z: apply(turn, up), low: 8 };
    },
    /** Whoever goes away, or throws another one, flies on from where this one was, next to the world that was there, whatever the clock says then. */
    leave(ms) {
      const { show, focus } = layer;
      if (!show) return;
      const { path, flying } = show,
        t = path && (ms - path.ms) / 1000,
        of = !flying ? 'earth' : path.kind === 'moon' ? (t > path.seconds / 2 ? 'moon' : 'earth') : t > path.near ? 'sun' : 'earth';
      rest = { name: focus, of, at: sub(layer.where(focus, ms), middleOf(of, ms)), axes: layer.axes(focus, ms) };
      layer.focus = `toss:${++many}`;
      layer.show = null;
    },
    prepare(f, view) {
      const here = !!layer.show && view.mode === 'world' && view.focus === layer.focus,
        step = (f.seconds - (layer.seconds ?? f.seconds)) / 0.5;
      layer.on = f.calm ? +here : clamp(layer.on + (step < 1 ? step : 1) * (here ? 1 : -1));
      layer.seconds = f.seconds;
      f.toss = layer.on * f.space;
    },
    /** Which two worlds can hide it. */
    hiders: () => ['earth', layer.show?.flying && layer.show.path.sun ? 'sun' : 'moon'],

    draw(f) {
      const { show } = layer;
      if (!show || f.toss < 0.01) return;
      const { path, trace, flying, pull } = show,
        at = f.rel(layer.ballAt(f.ms)),
        t = flying ? clamp((f.ms - path.ms) / 1000, 0, path.seconds) : 0,
        lines = lineBatch(f.px.ratio);
      if (trace) drawWay(f, lines, show, { t, at });
      if (flying && t <= path.near) drawPlumb(f, lines, path, t, at);
      if (path) drawEnd(f, lines, show, t);
      draw.drawLines(f, lines.list);
      paint ??= snowball(gl);
      const d = len(at),
        from = sub(layer.ballAt(f.ms), earth(f.ms)),
        size = SIZE * clamp(f.px.h / f.px.ratio / 900, 0.85, 1.25);
      if (flying && f.ms !== layer.ms && !f.calm) spun += 0.05;
      layer.ms = f.ms;
      if (!f.hidden(at)) paint.draw(f, { at, r: f.radiusFor(size, d), sun: f.sun, lit: sunAt(from, f.sun), axes: times(rotZ(spun), rotX(0.6 + spun * 0.31)), fade: f.toss });
      if (flying) return;
      if (pull) drawSling(f, at, pull, size);
      // Where it is thrown from, on the side where the sling isn't.
      const on = f.screen(at);
      if (on) f.label({ id: 'toss home', x: on.x, y: on.y + (pull?.y > 8 ? -size - 27 : size + 9), text: show.place.name, kind: 'lump', rank: 22, fade: f.toss });
    },
  };
  const middleOf = (world, ms) => (world === 'sun' ? [0, 0, 0] : world === 'moon' ? moon(ms) : earth(ms)),
    pulsing = () => !!layer.show.over && layer.seconds - layer.show.over < 2.4;
  /** How much of the Sun gets to a place around the Earth. */
  const sunAt = (p, sun) => {
    const along = dot(p, sun);
    return along > 0 ? 1 : smooth(EARTH_R * 0.99, EARTH_R * 1.012, len(sub(p, mul(sun, along))));
  };

  /** The path behind it, and what is still to come. */
  function drawWay(f, lines, { path, trace, film, flying }, { t, at }) {
    const { grounded, points } = trace,
      home = f.rel(earth(f.ms)),
      turn = grounded && bodyTurn('earth', f.ms),
      /** Next to the Earth, the way is that around the Earth, and later that around the Sun. */
      loose = path.sun ? smooth(path.near * 0.8, path.near * 1.6, t) : 0,
      place = p => {
        if (grounded) return add(home, mul(apply(turn, p.own), f.scale));
        const near = add(home, mul(p.e, f.scale));
        if (!loose) return near;
        const far = f.rel(p.s);
        return loose === 1 ? far : add(mul(near, 1 - loose), mul(far, loose));
      },
      fade = f.toss,
      long = DASH_LONG * f.dist * f.scale;
    let last = null,
      dash = 0;
    const stroke = (a, b, done, from, to) => {
      const mine = done ? [2, 0.95] : [1.8, 0.8];
      lines.add(a, b, [...SHADE, 0.3 * fade], { width: mine[0] + 3.2 });
      lines.add(a, b, [...WHITE, mine[1] * fade], done ? { width: mine[0] } : { width: mine[0], kind: DASHED, from, to });
    };
    for (const p of points) {
      const spot = place(p);
      if (last) {
        const from = film ? last.film / DASH : dash,
          to = film ? p.film / DASH : dash + len(sub(spot, last.spot)) / long;
        if (!flying || last.t >= t) stroke(last.spot, spot, false, from, to);
        else if (p.t <= t) stroke(last.spot, spot, true);
        else {
          const x = (t - last.t) / (p.t - last.t);
          stroke(last.spot, at, true);
          stroke(at, spot, false, lerp(from, to, x), to);
        }
        dash = to;
      }
      last = { t: p.t, film: p.film, spot };
    }
  }
  /** Straight down from the ball to the ground, to see how high it is. */
  function drawPlumb(f, lines, path, t, at) {
    const high = heightAt(path, t),
      p = fromEarth(path, t),
      fade = f.toss * smooth(7000, 3000, high) * smooth(20, 90, high) * smooth(3, 14, f.pixels(high, f.dist));
    if (fade < 0.02) return;
    const foot = f.rel(add(earth(f.ms), mul(p, 1 - high / len(p))));
    lines.add(at, foot, [...SHADE, 0.2 * fade], { width: 3.4 });
    lines.add(at, foot, [...WHITE, 0.5 * fade], { width: 1 });
    circle(f, lines, foot, unit(p), 4, [...WHITE, 0.7 * fade], 1.4, 14);
  }
  /** A ring that lies on the ground, so many pixels wide. */
  function circle(f, lines, at, n, pixels, color, width, many = 44) {
    const r = f.radiusFor(pixels, len(at)),
      a = unit(cross(n, Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])),
      b = cross(n, a),
      spot = i => add(at, add(mul(a, r * Math.cos((i / many) * TAU)), mul(b, r * Math.sin((i / many) * TAU))));
    let last = spot(0);
    for (let i = 1; i <= many; i++) {
      const next = spot(i);
      lines.add(last, next, color, { width });
      last = next;
    }
  }
  /** Where it comes down. For the Moon, that is where the Moon will be by then. */
  function drawEnd(f, lines, { place, path, trace, flying, over, end }, t) {
    const { kind } = path,
      last = trace?.points.at(-1);
    if (kind === 'moon') {
      const then = moonAt(path.ms + path.seconds * 1000),
        now = sub(moon(f.ms), earth(f.ms)),
        at = f.rel(add(earth(f.ms), then)),
        d = len(at),
        r = Math.max(MOON_R * f.scale, f.radiusFor(6, d)),
        fade = f.toss * smooth(1.5, 6, len(sub(now, then)) / MOON_R) * smooth(4, 7.5, f.pixels(len(then) * f.scale, d));
      if (fade > 0.02) {
        circle(f, lines, at, mul(f.fwd, -1), f.pixels(r, d), [...WHITE, 0.75 * fade], 1.5);
        const on = f.screen(at);
        if (on && end) f.label({ id: 'toss then', x: on.x, y: on.y + f.pixels(r, d) + 5, text: end, kind: 'lump', rank: 23, fade });
      }
      if (t > path.seconds * 0.98) ringAt(f, lines, f.rel(add(moon(f.ms), mul(unit(path.moon.off), MOON_R))), unit(path.moon.off), { over, fade: f.toss });
      return;
    }
    if (!last || (kind !== 'lands' && kind !== 'round')) return;
    // On a long way, the Earth turns below it. What will be there in the end is somewhere else for now.
    const fade = f.toss * (trace.grounded ? 1 : flying ? smooth(0.9, 0.97, t / path.seconds) : 0);
    if (fade < 0.01) return;
    const p = trace.grounded ? apply(bodyTurn('earth', f.ms), last.own) : last.e,
      at = f.rel(add(earth(f.ms), p));
    if (dot(p, at) > -0.02 * len(p) * len(at)) return; // on the other side of the Earth
    ringAt(f, lines, at, unit(p), { over, fade });
    const on = f.screen(at);
    if (on && end && (flying || end !== place.name)) f.label({ id: 'toss end', ...on, text: end, kind: 'thrown', rank: 24, fade });
  }
  function ringAt(f, lines, at, n, { over, fade }) {
    circle(f, lines, at, n, 17, [...SHADE, 0.3 * fade], 5);
    circle(f, lines, at, n, 17, [...WHITE, 0.95 * fade], 2);
    if (!over || f.calm) return;
    // It has come down: rings run outward, as on water.
    for (const late of [0, 0.35, 0.7]) {
      const x = (f.seconds - over - late) / 1.6;
      if (x > 0 && x < 1) circle(f, lines, at, n, lerp(17, 92, 1 - (1 - x) ** 2), [...WHITE, 0.8 * (1 - x) * fade], 2);
    }
  }

  /** The two bands that hold the ball, and the ring that one holds them by. All of it lies flat on the picture, in front of everything. */
  function drawSling(f, at, { x, y, live, full }, size) {
    const on = f.screen(at);
    if (!on) return;
    const lines = lineBatch(f.px.ratio),
      flat_ = (px, py) => mul(f.ray(on.x + px, on.y + py), 0.02),
      far = Math.hypot(x, y),
      fade = f.toss,
      round = (cx, cy, r, color, options, many = 40) => {
        for (let i = 0; i < many; i++) {
          const [a, b] = [i, i + 1].map(n => (n / many) * TAU);
          lines.add(flat_(cx + r * Math.cos(a), cy + r * Math.sin(a)), flat_(cx + r * Math.cos(b), cy + r * Math.sin(b)), color, options);
        }
      };
    if (live) {
      // As far as one has to pull for it to go all the way around the Earth.
      round(0, 0, full, [...SHADE, 0.22 * fade], { width: 4 }, 90);
      round(0, 0, full, [...WHITE, 0.42 * fade], { width: 1.2 }, 90);
    }
    if (far > size + 4) {
      const [ux, uy] = [x / far, y / far],
        grip = live ? 15 : 13,
        side = size * 0.95;
      for (const way of [1, -1]) {
        const [a, b] = [flat_(-uy * side * way, ux * side * way), flat_(x - ux * grip * 0.9 - uy * grip * 0.45 * way, y - uy * grip * 0.9 + ux * grip * 0.45 * way)];
        lines.add(a, b, [...SHADE, 0.34 * fade], { width: 5 });
        lines.add(a, b, [...WHITE, 0.9 * fade], { width: 1.8 });
      }
      round(x, y, grip, [...SHADE, 0.34 * fade], { width: 6 });
      round(x, y, grip, [...WHITE, fade], { width: live ? 3 : 2.2 });
    }
    draw.drawLines(f, lines.list);
  }

  return layer;
}
