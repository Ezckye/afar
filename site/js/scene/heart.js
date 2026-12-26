// The dead stars that keep time: all of them in the Milky Way, each flashing as often as it turns, or one from close by. Nothing else is drawn while they are there. The sums are in ../heart.js, gl/heart.js paints them, and
// app/heart.js says what is to see.
import { REACH, milkyway } from '../gl/milkyway.js';
import { pulsars } from '../gl/heart.js';
import { picture, texture } from '../gl/core.js';
import { DASHED, lineBatch, stepsAt } from './frame.js';
import { INWARD, NORTH, ONWARD } from '../elsewhere.js';
import { KPC, LIGHT, MIDDLE, R, SEEN, fits, inGalaxy, slowed } from '../heart.js';
import { add, clamp, cross, dot, len, lerp, mul, smooth, sub, unit } from '../math.js';

const GOES = 0.6,
  PALE = [0.8, 0.88, 1],
  AMBER = [1, 0.71, 0.18];

export function heartLayer(studio) {
  const { gl, draw } = studio;
  let paint = null,
    way = null,
    maps = null,
    asked = false,
    was = null,
    left = 0,
    before = 0,
    light = null, // how bright each of them is
    kept = null;
  async function fetchMaps() {
    asked = true;
    const get = async (name, options) => texture(gl, await picture(`art/${name}.webp`), options);
    try {
      const [uYoung, uOld, uDust] = await Promise.all([get('milkyway-young'), get('milkyway-old', { gray: true }), get('milkyway-dust', { gray: true })]);
      maps = { uYoung, uOld, uDust };
      studio.touch();
    } catch {
      setTimeout(() => (asked = false), 5000);
    }
  }
  const starAt = s => mul(s.at, KPC);
  const layer = {
    /**
     * What there is to see, or null: { stars, star, stand, beat, off, only, line, words }. `beat` and `off` are what somebody's taps say so far, `only` how far all others have gone dark, from 0 to 1, and `line` whether to
     * draw the way to us. `stand` is how the star stands, see standOf.
     */
    show: null,
    /** How far the star has turned in the last picture. */
    turned: 0,
    prepare(f) {
      const dt = clamp(f.seconds - before, 0, 0.1);
      before = f.seconds;
      if (layer.show) [was, left] = [layer.show, Math.min(1, left + dt / GOES)];
      else left = Math.max(0, left - dt / GOES);
      f.heart = left;
    },
    alone: f => f.heart === 1 && !!layer.show,
    settle: () => (left = 1),
    /** Everything here flashes or turns. */
    get busy() {
      return left > 0;
    },
    where(key) {
      const s = layer.show ?? was;
      return key === 'heart:star' && s?.star ? starAt(s.star) : mul(MIDDLE, KPC);
    },
    draw(f) {
      const s = layer.show ?? was;
      paint ??= pulsars(gl);
      way ??= milkyway(gl);
      if (!maps && !asked) fetchMaps();
      paint.shade(left);
      if (!s?.stars) return;
      const { star } = s,
        dist = 1 / f.scale,
        off = star && sub(f.eye, starAt(star)),
        close = star && len(off) < 1e10, // from here on a number as large as the way from the Sun is too coarse, and the camera looks right at the star
        from = close ? mul(f.fwd, -dist) : off,
        away = star ? len(from) : Infinity,
        eye = close ? star.at : mul(f.eye, 1 / KPC),
        fade = left * f.exposure;
      if (maps) galaxy(f, eye, away < 1e14, fade * lerp(0.3, 0.8, smooth(1e14, 1e17, away)));
      if (kept !== s.stars) {
        kept = s.stars;
        light = new Float32Array(kept.length);
        paint.keep(new Float32Array(kept.flatMap(p => p.at)));
      }
      kept.forEach((p, i) => (light[i] = lightOf(f, s, p)));
      const mine = star ? kept.indexOf(star) : -1,
        flash = mine < 0 ? 0 : light[mine];
      if (mine >= 0) light[mine] = 0;
      paint.dots(f.view, light, { uEye: eye, uHue: PALE, uPx: f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.8, 1.3), uFade: fade * (star ? smooth(1e8, 1e13, away) : 1) });
      if (star) {
        layer.turned = f.calm ? 0 : f.seconds / star.turn / slowed(star.turn);
        if (away > 1e9) draw.drawMoving(f.view, [...mul(unit(from), -1), ...PALE, lerp(3, -2.2, flash)], { uPx: f.px.ratio * 1.2, uZoom: 0, uFade: fade, uTwinkle: 0, uBall: f.hide });
        if (away < 1e13) theStar(f, s, from, away, fade * smooth(1e13, 1e11, away));
      }
      signs(f, s, from, away, eye, fade);
    },
  };
  /** How bright one of them is at a moment: a short flash in each turn, as long as that isn't too fast to see. */
  function lightOf(f, s, p) {
    const quick = p.turn < 0.4 || f.calm,
      at = f.seconds / p.turn + (p === s.star ? 0 : p.i * 0.618034),
      since = (at - Math.floor(at)) * p.turn,
      flash = quick ? 0.35 : Math.exp(-since / 0.11),
      b = 0.1 + 0.55 * flash,
      fit = s.beat ? fits(p.turn, s.beat, Math.max(s.off, 1e-4) * 1.2) : 1;
    if (p === s.star) return 0.35 + 0.65 * flash;
    return b * (s.beat ? lerp(0.07, 1.3, fit) : 1) * (1 - 0.88 * (s.only ?? 0));
  }
  function galaxy(f, eye, inside, fade) {
    const from = inGalaxy(eye),
      slant = Math.abs(from[2]) / len(from);
    way.draw(f.view, [-1, -1, 1, 1], { uAxes: [ONWARD, INWARD, NORTH], uFrom: from, ...maps, uPixel: 2 / f.zoom / f.px.h, uSteps: inside ? stepsAt(f, 10, 12, 16, 24) : stepsAt(f, 18, 22, 28, 40), uGain: 0.5 + 0.9 * (1 - Math.exp(-slant / 0.2)), uFade: fade * (len(from) < REACH ? 0.8 : 1) });
  }
  function theStar(f, { star, stand }, from, away, fade) {
    const { x, y, z, lean } = stand,
      into = v => [dot(v, x), dot(v, y), dot(v, z)];
    paint.star(f.view, { uAxes: [x, y, z], uEye: into(from), uAway: away, uTurn: layer.turned % 1, uApart: LIGHT * star.turn, uLean: lean, uWide: clamp((star.wide / star.turn) * Math.PI, 0.045, 0.16), uFine: 2 / f.zoom / f.px.h, uFade: fade, uR: R, uSeen: SEEN });
  }
  function signs(f, s, from, away, eye, fade) {
    const lines = lineBatch(f.px.ratio),
      sun = mul(eye, -KPC),
      at = p => f.screen(mul(p, f.scale)),
      name = (p, label) => {
        const on = at(p);
        if (on) f.label({ ...on, ours: true, fade, ...label });
      },
      wide = smooth(1e15, 1e16, away);
    if (wide * fade > 0.05) {
      name(sun, { id: 'heartsun', text: s.words.us, kind: 'here', rank: 24, fade: wide * fade });
      if (s.star) {
        const star = mul(from, -1);
        name(star, { id: 'heartstar', text: s.words.name, kind: 'floor dawn', rank: 25, fade: wide * fade, room: 8, sides: ['', ' flip', ' over', ' under'] });
        if (s.line) lines.add(mul(star, f.scale), mul(sun, f.scale), [...AMBER, 0.75 * wide * fade], { width: 1.5, kind: DASHED });
      }
    }
    if (s.star) {
      const apart = LIGHT * s.star.turn,
        ring = smooth(0.8 * apart, 2 * apart, away) * smooth(40 * apart, 20 * apart, away);
      if (ring * fade > 0.05) {
        // From one winding to the next, on the side that we see best
        const { x, y, z, lean } = s.stand,
          side = unit(cross(f.fwd, z)),
          on = r => add(mul(from, -1), add(mul(side, r * Math.sin(lean)), mul(z, r * Math.cos(lean)))),
          turned = (Math.atan2(dot(side, y), dot(side, x)) / (2 * Math.PI) - (layer.turned % 1) + 2) % 1,
          [a, b] = [1 - turned + (turned > 0.85 ? 1 : 0), 2 - turned + (turned > 0.85 ? 1 : 0)].map(n => on(n * apart));
        lines.add(mul(a, f.scale), mul(b, f.scale), [...AMBER, ring * fade], { width: 2 });
        name(b, { id: 'heartapart', text: s.words.apart, kind: 'floor dawn', rank: 25, fade: ring * fade, room: 6, sides: ['', ' under', ' over'] });
      }
    }
    if (lines.list.length) draw.drawLines(f, lines.list);
  }
  return layer;
}
