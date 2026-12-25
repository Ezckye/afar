// A photo that somebody took themselves, laid over the sky where it was taken. What to show of it is decided in ../app/mine.js, and what is known
// about it in ../mine.js. The painters are in ../gl/print.js.
import { NOTHING, printPainter } from '../gl/print.js';
import { lookingAt } from '../plate.js';
import { add, clamp, dot, lerp, mul, smooth, unit } from '../math.js';
import { lineBatch } from './frame.js';

/**
 * What can be moved softly: how much sky there is around the photo, how much of the paper is left, how loose its stars are on it, how bright it is, how much
 * there is to see of what it doesn't show, and the rings around its dots.
 */
const SOFT = { sky: 0, paper: 1, loose: 0, light: 1, marks: 0, rings: 1 };
/** How long that takes, in seconds. */
const TAKES = { sky: 1.6, paper: 0.8, loose: 0.25, light: 0.9, marks: 0.7, rings: 0.7 };
/** How bright a star has to be to keep its name while we fly past it. */
const TELLS = 2.2;

export function mineLayer({ gl, draw }, sky) {
  let paint = null,
    clock = null,
    here = 0; // it comes and goes softly
  const layer = {
    /** The photo on the graphics card, or null: { w, h, pose, … }. */
    print: null,
    /** Whether it is on the page now. A photo that isn't is kept for when it is needed again. */
    shown: false,
    /** What to show of it. See SOFT. */
    want: { ...SOFT },
    now: { ...SOFT },
    /**
     * Where the line is that it is taken off along: how far to the right of the middle of the view, in heights of the picture, or null. That way it stays
     * where it is on the photo when a card opens next to it.
     */
    cut: null,
    /** The same in CSS pixels from the left. */
    lineAt: f => f.centre[0] + layer.cut * (f.px.h / f.px.ratio),
    /** How far the film of its light is, in seconds, or -1. */
    film: -1,
    /** How many years from now it is among the stars, and how many light-years we have flown into the photo. */
    years: 0,
    ahead: 0,
    /** Stars to name while that goes on: [{ dir, ly, name, text, out, star, mag }], brightest first. */
    named: [],
    /** What it doesn't show: [{ dir, kind, more, name, rank, act }]. `kind` and `more` are for the painter, and `act` is what a press does. */
    hidden: [],
    /** When the dots were found, on the clock of the page. */
    since: null,
    /** Whether anybody knows when it was taken. Otherwise there is no telling where the planets were. */
    dated: false,
    moving: false,
    get busy() {
      return here > 0 && (layer.moving || layer.film >= 0 || layer.now.marks > 0 || (!!layer.print.ringed && layer.want.rings > 0));
    },

    /** A new photo: { rgba, w, h }, laid out by `pose` for as long as nobody knows where it belongs. */
    open(photo, pose) {
      layer.close();
      paint ??= printPainter(gl);
      layer.print = { ...paint.open(photo), pose };
      paint.lay(layer.print, pose);
      Object.assign(layer, { now: { ...SOFT }, want: { ...SOFT }, cut: null, film: -1, years: 0, ahead: 0, named: [], hidden: [], since: null, dated: false });
    },
    close() {
      if (layer.print) paint.close(layer.print);
      layer.print = null;
      here = 0;
    },
    /** Rings around the dots, one after the other. `dots` are places in the photo. */
    ring(dots) {
      const { print } = layer;
      if (!print) return;
      print.dots = dots;
      circle(print);
      layer.since = null; // from the next picture on
    },
    /** Now it is known where it belongs. `plate` is the photo without its stars, and `stars` as the painter wants them. */
    place(pose, plate, stars) {
      const { print } = layer;
      if (!print) return;
      print.pose = pose;
      paint.lay(print, pose);
      paint.lift(print, plate, stars);
      if (print.dots) circle(print);
    },
    hide(list) {
      layer.hidden = list;
      if (layer.print) paint.mark(layer.print, new Float32Array(list.filter(m => m.kind !== NOTHING).flatMap(({ dir, kind, more = [0, 0, 0] }) => [...dir, kind, ...more])));
    },

    prepare(f) {
      const { print, now, want } = layer,
        step = clamp(f.seconds - (clock ?? f.seconds), 0, 0.1);
      clock = f.seconds;
      layer.moving = false;
      here = !print || f.sky < 0.02 ? 0 : clamp(here + (layer.shown ? 1 : -1) * (f.calm ? 1 : step / 0.45));
      f.mine = here;
      f.blank = 0;
      if (!here) return;
      if (here < 1) layer.moving = true;
      for (const k in SOFT) {
        const gap = want[k] - now[k],
          most = f.calm ? 1 : step / TAKES[k];
        now[k] = Math.abs(gap) <= most ? want[k] : now[k] + Math.sign(gap) * most;
        if (now[k] !== want[k]) layer.moving = true;
      }
      f.blank = (1 - now.sky) * here; // nothing around the photo
      f.named = 1.3 + (1.8 - 4 * now.marks) * here; // there is room for more names than usual, but not next to those of what it doesn't show
      layer.big = (f.zoom * f.px.h) / 2 / print.pose.lens; // of the screen's pixels, one of its own is so many
      // Close up, each of them is a blot. Then the photos of real telescopes take over.
      layer.near = 1 - smooth(2.6, 8, layer.big / f.px.ratio);
      layer.lift = clamp(0.85 / layer.big, 1, 4);
      if (layer.shown) sky.years = layer.years;
    },

    /** Over the stars of the sky, and under their names. */
    draw(f) {
      const { print, now, cut } = layer;
      if (!here) return;
      const { ratio } = f.px,
        [right, , back] = print.pose.turn,
        line = cut === null ? null : layer.lineAt(f) * ratio,
        sky = f.sky * here,
        far = smooth(3, 45, layer.ahead), // the paper stays behind
        fade = now.paper * layer.near * (1 - far) * sky;
      if (now.sky < 1) paint.dark((1 - now.sky) * sky);
      paint.paper(f.view, print, { fade, bare: now.loose, light: now.light, lift: layer.lift, cut: line, ratio });
      if (now.loose > 0)
        paint.grains(f.view, print, {
          fade: now.loose * sky * now.paper * lerp(layer.near, 1, smooth(0, 3, layer.ahead)),
          lift: layer.lift,
          eye: mul(back, -layer.ahead),
          years: layer.years,
          film: layer.film,
          big: layer.big,
          turn: Math.atan2(dot(right, f.up), dot(right, f.right)),
          px: f.px,
        });
      edge(f, fade * 0.45);
      if (now.marks > 0 && line !== null) {
        // In a small picture they are small, or there would be nothing but them. They grow as somebody comes closer.
        const zoom = clamp((Math.sqrt(print.w * print.h) * layer.big) / ratio / 900, 0.55, 1.25);
        paint.marks(f.view, print, { fade: now.marks * sky, cut: line, zoom, spread: (f.zoom * f.px.h) / 2 / ratio, ratio, seconds: f.calm ? 0 : f.seconds });
        seam(f, line / ratio, now.marks * sky);
        tell(f, line / ratio, now.marks * sky);
      }
      if (now.rings > 0 && print.ringed) {
        layer.since ??= f.seconds;
        paint.rings(f.view, print, { fade: now.rings * sky, since: f.calm ? 99 : f.seconds - layer.since, ratio });
      }
      name(f, sky);
    },

    /** What is under a finger there, of all that the photo doesn't show: { hid }, or null. */
    pick(f, x, y, reach) {
      if (layer.now.marks < 0.5 || layer.cut === null || x < layer.lineAt(f)) return null;
      let best = null,
        least = reach;
      for (const m of layer.hidden) {
        const at = m.act && dot(m.dir, f.fwd) > 0 && f.screen(m.dir),
          d = at ? Math.hypot(at.x - x, at.y - y) - (m.rank ?? 0) * 0.2 : Infinity;
        if (d < least) [best, least] = [m, d];
      }
      return best && { hid: best };
    },
    spotOf: (f, { hid }) => f.screen(hid.dir),
    /** Where the photo's edges are on the screen now, in CSS pixels: { left, right, top, bottom }, or null. */
    box(f) {
      const { pose, w, h } = layer.print,
        all = [[0, 0], [w / 2, 0], [w, 0], [w, h / 2], [w, h], [w / 2, h], [0, h], [0, h / 2]].map(([x, y]) => {
          const v = lookingAt(pose, x, y),
            z = dot(v, f.fwd);
          return z > 0.05 && [f.centre[0] + ((dot(v, f.right) / z) * f.zoom * f.px.h) / 2 / f.px.ratio, f.centre[1] - ((dot(v, f.up) / z) * f.zoom * f.px.h) / 2 / f.px.ratio];
        });
      if (!all.every(Boolean)) return null;
      const [xs, ys] = [0, 1].map(k => all.map(p => p[k]));
      return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
    },
  };

  const circle = print => paint.ring(print, print.dots.map(([x, y]) => lookingAt(print.pose, x, y)), Math.min(0.03, 1.6 / print.dots.length));
  /** A hair around the photo, like the edge of a print. It stays where the photo has been taken off. */
  function edge(f, fade) {
    if (fade <= 0.02) return;
    const { pose, w, h } = layer.print,
      lines = lineBatch(f.px.ratio),
      side = ([ax, ay], [bx, by]) => Array.from({ length: 25 }, (_, i) => lookingAt(pose, lerp(ax, bx, i / 24), lerp(ay, by, i / 24)));
    for (const [a, b] of [[[0, 0], [w, 0]], [[w, 0], [w, h]], [[w, h], [0, h]], [[0, h], [0, 0]]]) lines.path(side(a, b), [1, 1, 1, fade], { width: 1 });
    draw.drawLines(f, lines.list);
  }
  /** The line itself. The handle on it is a button on the page, so that hands and keys can move it. */
  function seam(f, x, fade) {
    const { top, bottom } = layer.box(f) ?? { top: 0, bottom: Infinity },
      lines = lineBatch(f.px.ratio);
    lines.path([f.ray(x, Math.max(0, top)), f.ray(x, Math.min(f.px.h / f.px.ratio, bottom))], [1, 1, 1, 0.95 * fade], { width: 1.5 });
    draw.drawLines(f, lines.list);
  }
  /** The names of what the photo doesn't show, to the right of the line. */
  function tell(f, line, fade) {
    let n = 0;
    for (const m of layer.hidden) {
      if (!m.name) continue;
      const at = dot(m.dir, f.fwd) > 0 && f.screen(m.dir);
      if (!at || at.x < line + 6) continue;
      f.label({ id: `hid${m.name}`, ...at, text: m.name, kind: 'hid', rank: 6 + m.rank, fade, ...(m.act && { act: { hid: m } }) });
      if (++n > 40) return;
    }
  }
  /** The names of stars whose light sets out, or that we fly past. */
  function name(f, sky) {
    const { named, film, ahead, print } = layer;
    if (film < 0 && !ahead) return;
    const eye = mul(print.pose.turn[2], -ahead);
    let n = 0;
    for (const { dir, ly, name, text, out, star, mag } of named) {
      const since = film - out,
        up = film < 0 ? 1 : smooth(0, 0.3, since) * (1 - smooth(2.6, 3.4, since));
      if (up <= 0) continue;
      const to = ly ? add(mul(dir, ly), mul(eye, -1)) : dir,
        far = Math.hypot(...to),
        at = dot(to, f.fwd) > 0 && f.screen(unit(to));
      if (!at || (film < 0 && mag + 5 * Math.log10(Math.max(far, 0.01) / (ly || far)) > TELLS)) continue;
      f.label({ id: `mine${star}`, ...at, text: film < 0 ? name : text, kind: 'star lit', rank: film < 0 ? 5 + 8 * Math.exp(-far / 60) : 12 - n * 0.1, fade: up * sky });
      if (++n > 24) return;
    }
  }
  return layer;
}
