// One frame's point of view, and the small questions every layer asks about it.
import { RAD, DEG, add, dot, sub, mul, len, unit } from '../math.js';
import { earth } from '../astro.js';
import { squash } from '../camera.js';

/** In how many steps to go through a cloud: when little is asked of the graphics card, something less, the usual, and when much is. */
export const stepsAt = ({ quality: q }, least, less, usual, most) => (q < 0.7 ? least : q < 0.95 ? less : q < 1.2 ? usual : most);

export function makeFrame(cam, { ms, seconds, px, calm, quality, grain, cover }) {
  const { eye, right, up, fwd, fov, k } = cam;
  const zoom = 1 / Math.tan((fov * RAD) / 2),
    aspect = px.w / px.h,
    scale = 1 / cam.dist,
    perSlope = (zoom * px.h) / 2 / px.ratio,
    // Slide the picture toward the part of the screen the card leaves free.
    shift = [-cover.right * cam.aside, cover.bottom * cam.aside];
  const labels = [];
  return {
    ...cam,
    ms,
    seconds, // on the clock of the page, which never races
    px,
    calm,
    cover, // how much of the picture the card hides
    quality, // how finely gas, dust and the like are worked out: 1 is the usual
    grain, // how large a dot of a map may be before a finer map is fetched: 1 is the usual, and less is finer
    zoom,
    aspect,
    scale,
    labels,
    one: len(earth(ms)),
    /** The middle of the picture, in CSS pixels. */
    centre: [((1 + shift[0]) * px.w) / 2 / px.ratio, ((1 - shift[1]) * px.h) / 2 / px.ratio],
    /** Degrees from the middle to the farthest corner. */
    reach: Math.atan(Math.hypot(1 + Math.abs(shift[1]), aspect * (1 + Math.abs(shift[0]))) / zoom) * DEG,
    space: 1 - cam.sky, // 1 out in space, 0 when looking at the sky
    sway: calm ? 0 : 0.1,
    daylight: 0, // how much the Sun washes out the stars, for someone on the ground
    glare: 0, // the same out in space, when the Sun shines right into the lens
    by: 0, // 1 when we are right next to a spacecraft, and everything else is only its background
    view: {
      uView: [right, up, mul(fwd, -1)],
      uLens: [zoom / aspect, zoom],
      uShift: shift,
      uAspect: aspect,
      uTime: calm ? 0 : seconds,
    },
    /** Up to two balls that hide what is behind them: centre and radius, four numbers each. */
    hide: new Float32Array(8),
    squash: p => squash(p, k, ms),
    /** From kilometres to drawing units, measured from the eye. */
    rel: p => mul(sub(p, eye), scale),
    /** Where something lands, in CSS pixels, or null if it is behind us or well off the edge. */
    screen(p) {
      const z = dot(p, fwd);
      if (z <= 0) return null;
      const x = ((dot(p, right) / z) * zoom) / aspect + shift[0],
        y = (dot(p, up) / z) * zoom + shift[1];
      if (Math.abs(x) > 1.15 || Math.abs(y) > 1.15) return null;
      return { x: ((x * 0.5 + 0.5) * px.w) / px.ratio, y: ((0.5 - y * 0.5) * px.h) / px.ratio };
    },
    /** And back: the direction that a point of the picture, in CSS pixels, looks in. */
    ray(x, y) {
      const across = (((2 * x * px.ratio) / px.w - 1 - shift[0]) * aspect) / zoom,
        above = (1 - (2 * y * px.ratio) / px.h - shift[1]) / zoom;
      return unit(add(fwd, add(mul(right, across), mul(up, above))));
    },
    /** How big a ball of radius r looks from a distance d, in CSS pixels. */
    pixels: (r, d) => (r / Math.sqrt(Math.max(d * d - r * r, r * r * 1e-4))) * perSlope,
    /** The radius something at a distance d needs to look this many CSS pixels big. */
    radiusFor: (pixels, d) => (pixels / perSlope) * d,
    /** Is a point hidden behind one of the balls? For stars and planets give only a direction, and say it is `far`. */
    hidden(p, far = false) {
      const d = far ? Infinity : len(p),
        u = mul(p, 1 / len(p));
      for (let i = 0; i < 8; i += 4) {
        const c = [this.hide[i], this.hide[i + 1], this.hide[i + 2]],
          r = this.hide[i + 3],
          t = dot(c, u);
        if (r > 0 && t > 0 && t < d * 0.999999 && dot(c, c) - t * t < r * r) return true; // and never behind itself, whatever the rounding
      }
      return false;
    },
    /** Behind the houses in a picture of a real place, which stands where the land is otherwise drawn? */
    behindHouses(dir) {
      return this.ground > 0.5 && !!this.street?.hides?.(dir);
    },
    /** Lost behind the hills, for someone on the ground? */
    behindHills(dir) {
      return this.ground > 0.5 && (dot(dir, this.zenith) < 0.08 || this.behindHouses(dir));
    },
    /** A name for the picture. Right next to something, only its own ones stay: those of its parts, and those that are `ours`. The others also go if something large `covers` their place. */
    label(l) {
      if (!l.ours && this.covers?.(l)) return;
      if (l.kind !== 'part' && l.kind !== 'lump' && !l.ours) l.fade *= 1 - this.by;
      if (l.fade > 0.05) labels.push(l);
    },
  };
}

/** Collects straight lines, so they can all be drawn at once. */
export function lineBatch(ratio) {
  const list = [];
  const add = (a, b, color, { width = 1, kind = 0, from = 0, to = 0 } = {}) =>
    list.push(...a, from, ...b, to, ...color, width * ratio, kind, width * ratio * 0.5, 0);
  return {
    list,
    add,
    /** Join a run of points. Gaps are marked with null. `color` may be a function of how far along we are, 0 to 1. */
    path(points, color, options) {
      let last = null;
      points.forEach((p, i) => {
        if (p && last) add(last, p, typeof color === 'function' ? color(i / points.length) : color, options);
        last = p;
      });
    },
  };
}
/** Kinds of line. */
export const PLAIN = 0,
  SIGNAL = 1,
  DASHED = 2;
