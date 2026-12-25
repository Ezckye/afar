// How high the night is: the shadow of the Earth over the visitor's city, seen from the side, and the way straight up through it. The sums are in ../umbra.js, app/umbra.js says what is shown,
// and gl/umbra.js draws the light.
import { EARTH_R, SUN_R, bodyTurn, compass, earth } from '../astro.js';
import { DEG, RAD, add, apply, clamp, cross, dot, len, lerp, mul, smooth, sub, unit } from '../math.js';
import { shadows } from '../gl/umbra.js';
import { glares } from '../gl/burst.js';
import { dipAt, sunFrom, tall, umbraWhat } from '../umbra.js';
import { lineBatch } from './frame.js';

/** Is that something that this page looks at? */
export const isUmbra = key => key.startsWith('umbra:');
/** On the ride, what the camera turns around is so many km in front of it. */
export const CLOSE = 0.25;
/** How far below the horizontal the camera looks at a height, in degrees, if it sees `fov` of them. So the edge of the world is always as far below the middle of the picture. */
export const tiltAt = (h, fov) => dipAt(h) - 0.12 * fov;

export function umbraLayer(studio) {
  const { gl, draw } = studio;
  let paint = null,
    blind = null,
    many = 0, // looks so far, because a camera that flies away still asks where the last one was
    rest = {};
  const layer = {
    /**
     * What there is to see, or null: { place, which, north, high, clear, mid, top }. `high` is where the first ray of the Sun gets to, `clear` where all of it is up, `mid` how high the point is that
     * the camera looks at, and `top` how far up the line goes, all in km. `north` is 1 if the Sun passes on that side of the city at midnight, or else -1. `at` is how high the ride is, and
     * `ladder` says where to draw what one passes on the way: { left, gap, top, tenfold, half }, on which side of the picture and at most how far from its edge and from the header, in pixels. `floors` are those things, see FLOORS in ../umbra.js.
     */
    show: null,
    /** What the camera looks at from the side: a point on the way straight up. And where it is on the ride: at the end of that way. */
    side: 'umbra:side:0',
    ride: 'umbra:ride:0',
    /** How much there is to see from the side, and of the ride, from 0 to 1. */
    on: 0,
    lift: 0,
    get busy() {
      return layer.on + layer.lift > 0 && ((layer.on > 0 && layer.on < 1) || (layer.lift > 0 && layer.lift < 1) || !layer.show || layer.calm === false);
    },
    /** East, north and up at the city, in the axes of the sky. */
    stand(ms) {
      const turn = bodyTurn('earth', ms),
        { place } = layer.show,
        c = compass(place.lat, place.lon);
      return { east: apply(turn, c.east), north: apply(turn, c.north), up: apply(turn, c.up) };
    },
    where(key, ms) {
      if (rest[key]) return add(earth(ms), rest[key].at);
      if (!layer.show || (key !== layer.side && key !== layer.ride)) return null;
      return add(earth(ms), mul(layer.stand(ms).up, EARTH_R + (key === layer.ride ? layer.show.at : layer.show.mid)));
    },
    /** x points to where the Sun is under the horizon, and z straight up. So from the side it is always on the left, and on the ride always straight ahead. */
    axes(name, ms) {
      if (rest[name]) return rest[name].axes;
      if (!layer.show || (name !== layer.side && name !== layer.ride)) return null;
      const { north, up } = layer.stand(ms),
        sun = unit(mul(earth(ms), -1)),
        flat = sub(sun, mul(up, dot(sun, up))),
        x = unit(add(flat, mul(north, 0.01 * layer.show.north))); // when the Sun is right below us, hold on to where it is at midnight
      return { x, y: cross(up, x), z: up };
    },
    /** Whoever goes away, or looks at another night, flies on from where this one was. */
    leave(ms) {
      if (!layer.show) return;
      rest = Object.fromEntries([layer.side, layer.ride].map(name => [name, { at: sub(layer.where(name, ms), earth(ms)), axes: layer.axes(name, ms) }]));
      many++;
      Object.assign(layer, { side: `umbra:side:${many}`, ride: `umbra:ride:${many}`, show: null });
    },
    prepare(f, view) {
      const here = key => !!layer.show && view.mode === 'world' && view.focus === key,
        step = Math.min(1, (f.seconds - (layer.seconds ?? f.seconds)) / 0.7),
        toward = (was, on) => (f.calm ? +on : clamp(was + step * (on ? 1 : -1)));
      layer.on = toward(layer.on, here(layer.side));
      layer.lift = toward(layer.lift, here(layer.ride));
      layer.seconds = f.seconds;
      layer.calm = f.calm;
      f.umbra = layer.on * f.space;
      f.lift = layer.lift * f.space;
      layer.sun = f.lift > 0 ? sunAhead(f) : null;
      f.dawn = layer.sun ? smooth(-4, -0.5, Math.log10(Math.max(1e-9, layer.sun.light[0]))) * f.lift : 0;
    },
    /** On the ride, the Sun comes up. */
    drawRide(f) {
      const { show, sun } = layer;
      if (!show || f.lift < 0.01) return;
      if (sun) drawSun(f, sun);
      if (show.ladder) drawLadder(f, show);
    },
    /** From far out, the thousands of satellites around the Earth would run together into one white ring. This is how much of them to show. */
    crowd: f => (1 - 0.8 * f.umbra * smooth(2e4, 9e4, f.dist)) * (1 - 0.94 * f.lift * smooth(4e3, 2.6e4, layer.show?.at ?? 0)),
    /** From the side. */
    draw(f) {
      const { show } = layer;
      if (!show || f.umbra < 0.01) return;
      const { up } = layer.stand(f.ms),
        { x } = layer.axes(layer.side, f.ms),
        home = earth(f.ms),
        at = f.rel(home),
        sun = unit(mul(home, -1)),
        across = cross(up, x),
        side = unit(cross(across, sun)),
        tall = (f.dist / f.zoom) * 2; // how many km fit into the height of the picture
      paint ??= shadows(gl);
      paint.sheet(f, {
        at,
        radius: EARTH_R * f.scale,
        across,
        sun,
        side,
        mid: mul(up, 1 + show.mid / EARTH_R),
        wide: (tall * 0.62) / EARTH_R,
        cell: tall / 150 / EARTH_R,
        half: Math.asin(SUN_R / len(home)),
        fade: f.umbra,
      });
      drawLine(f, show, at, up);
    },
  };
  const NIGHT = [0.62, 0.72, 0.95, 0.8],
    EMBER = [1, 0.35, 0.12, 1],
    GOLD = [1, 0.8, 0.42, 1],
    WHITE = [1, 1, 1, 1];
  /** A color, but only so much of it. */
  const much = ([r, g, b, a], by) => [r, g, b, a * by],
    mix4 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  /** What the way up looks like at a height: gray in the dark, red where the first light is, and then like the Sun. */
  const colorAt = (h, { high, clear }) => (h < high ? NIGHT : mix4(EMBER, GOLD, Number.isFinite(clear) ? clamp((h - high) / (clear - high)) : 0.4));

  /** What a press on a name does: go up there. */
  const rideTo = ({ which }, at) => ({ umbra: umbraWhat({ which, ride: true, at }) });

  /** Straight up from the city, with the things on it that are not too close to each other. */
  function drawLine(f, show, at, up) {
    const { high, clear, top } = show,
      lines = lineBatch(f.px.ratio),
      fade = f.umbra,
      spot = h => add(at, mul(up, (EARTH_R + h) * f.scale)),
      piece = (from, to, last = 1, width = 2.2, n = 24) => {
        if (to <= from) return;
        lines.path(
          Array.from({ length: n + 1 }, (_, i) => spot(lerp(from, to, i / n))),
          t => much(colorAt(lerp(from, to, t), show), fade * lerp(1, last, t)),
          { width },
        );
      },
      free = Math.min(clear, top);
    piece(0, Math.min(high, top) * 0.999999, 1, 1.6);
    if (high > 0 && high < top) piece(high, free);
    if (high < top) piece(Math.max(free, high), top, 0);
    // A tick for each thing, straight across the picture, whichever way the line goes.
    const ground = f.screen(spot(0)),
      first = high > 0 && high < top ? f.screen(spot(high)) : null;
    for (const { key, h, name, aside } of show.floors ?? []) {
      const on = aside && h < top * 0.93 && f.screen(spot(h));
      if (!on || !ground) continue;
      const near = Math.min(Math.hypot(on.x - ground.x, on.y - ground.y), first ? Math.hypot(on.x - first.x, on.y - first.y) : Infinity),
        alpha = fade * smooth(16, 30, near);
      if (alpha < 0.05) continue;
      lines.add(mul(f.ray(on.x - 5, on.y), 0.5), mul(f.ray(on.x + 5, on.y), 0.5), much(WHITE, 0.8 * alpha), { width: 1.6 });
      f.label({ id: `umbra ${key}`, ...on, text: `${name}, ${tall(h)}`, kind: 'floor', rank: 12, fade: alpha, room: 7, act: rideTo(show, h) });
    }
    draw.drawLines(f, lines.list);
    if (first) f.label({ id: 'umbra high', ...first, text: high < 0.02 ? 'Sunrise' : `Sunrise\n${tall(high)} up`, kind: 'mark', rank: 24, fade, sure: true, sides: ['', ' flip'] });
  }
  /**
   * Beside the ride: how high everything is that one passes, with ourselves in the middle, on a scale where ten times as high is always equally far. What is still above us comes down as we go
   * up. Drawn on the picture, because clips are to have it, too.
   */
  function drawLadder(f, show) {
    const { at, high, ladder } = show,
      { left, gap, top, tenfold } = ladder,
      fade = f.lift,
      free = (f.px.w / f.px.ratio) * (1 - f.cover.right),
      x = left ? gap : free - Math.min(gap, 0.3 * free),
      middle = f.centre[1],
      half = Math.max(40, Math.min(ladder.half, middle - top)),
      sides = left ? [''] : ['', ' flip'],
      lines = lineBatch(f.px.ratio),
      spot = (x, y) => mul(f.ray(x, y), 0.5),
      yOf = h => middle - Math.log10(h / at) * tenfold,
      hOf = y => at * 10 ** ((middle - y) / tenfold),
      seen = y => fade * smooth(1, 0.62, Math.abs(y - middle) / half),
      across = (h, from, to, color, width) => {
        const y = yOf(h),
          alpha = seen(y);
        if (alpha > 0.02) lines.add(spot(x + from, y), spot(x + to, y), much(color, alpha), { width });
        return { x, y, alpha };
      },
      n = 40;
    for (let i = 0; i < n; i++) {
      const [a, b] = [i, i + 1].map(k => middle + half - (2 * half * k) / n),
        mid = (a + b) / 2;
      if (hOf(a) > 1e-3) lines.add(spot(x, a), spot(x, b), much(colorAt(hOf(mid), show), 0.75 * seen(mid)), { width: 1.4 });
    }
    // The steps get narrower toward each power of ten, and that shows how the scale works.
    for (let e = Math.floor(Math.log10(hOf(middle + half))); e <= Math.log10(hOf(middle - half)); e++)
      for (let k = 1; k < 10; k++) across(k * 10 ** e, 0, k === 1 ? -11 : -5, colorAt(k * 10 ** e, show), 1.2);
    const name = (key, text, h, kind, rank) => {
      const { y } = across(h, 0, 11, kind === 'floor' ? WHITE : EMBER, kind === 'floor' ? 1.6 : 2.6),
        alpha = seen(y) * (kind === 'floor' ? smooth(0.72, 0.36, (y - middle) / half) : 1); // what is behind us soon doesn't matter any more, and the Sun comes up there
      if (alpha > 0.06) f.label({ id: `ladder ${key}`, x, y, text: `${text}, ${tall(h)}`, kind, rank: rank - Math.abs(y - middle) / 24, fade: alpha, sides, sure: true, room: 12, act: rideTo(show, h) });
    };
    for (const { key, h, name: text } of show.floors ?? []) name(key, text, h, 'floor', 26);
    if (high > 0) name('high', 'Sunrise', high, 'floor dawn', 60);
    lines.add(spot(x - 11, middle), spot(x + 11, middle), much(WHITE, fade), { width: 2.8 });
    draw.drawLines(f, lines.list);
  }
  /** The Sun at the edge of the world, from its first red spark until it blinds us. */
  function drawSun(f, { light, to, half, down, high, seen }) {
    const most = Math.max(...light);
    if (most < 1e-8) return;
    paint ??= shadows(gl);
    paint.sunrise(f, { to, half, down, high, fade: f.lift });
    blind ??= glares(gl);
    const strong = smooth(-6, 0, Math.log10(most));
    blind(f, { to: seen, power: 9e3 * strong ** 2.2, needle: 7 * strong, hue: light.map(v => (v / most) ** 0.6), fade: f.lift, seconds: f.calm ? 0 : f.seconds, up: seen });
  }
  /** What there is of the Sun from where we are: its light, which way it is, and which way the light seems to come from. */
  function sunAhead(f) {
    const from = sub(f.eye, earth(f.ms)),
      high = Math.max(0.01, len(from) - EARTH_R),
      up = unit(from),
      way = mul(f.eye, -1),
      to = unit(way),
      half = Math.asin(SUN_R / len(way)),
      { light, down } = sunFrom(high, -Math.asin(clamp(dot(to, up), -1, 1)) * DEG, half * DEG),
      flat = unit(add(sub(to, mul(up, dot(to, up))), mul(f.up, 1e-6)));
    return { light, to, half, high, down: mul(up, -1), seen: add(mul(flat, Math.cos(down * RAD)), mul(up, -Math.sin(down * RAD))) };
  }
  return layer;
}
