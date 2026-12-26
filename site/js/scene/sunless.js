// The Sun has gone out. Over a city the day ends within two seconds, and stars come out as fast as eyes can find them, with the dark Sun in front of them. From outside, the last light is a ball that
// grows around the place it came from, and what it has passed is dark. Without the pull of the Sun, the planets go straight on and leave the paths that they have been on. The sums are in ../sunless.js,
// and app/sunless.js says what is shown.
import { BODIES, C, ECLIPTIC_UP, offset } from '../astro.js';
import { DAY, HOUR, SPAN, YEAR, darkTo, faintestAfter, glowAfter, goesDark, leaves, lightLeft, placeAfter, reaches } from '../sunless.js';
import { wordsOf } from '../labels.js';
import { add, clamp, cross, dot, fromSky, len, lerp, mul, smooth, spin, sub, unit } from '../math.js';
import { lineBatch } from './frame.js';

/** The middle of the Milky Way. */
export const HEART = fromSky(266.41683, -29.00781);
const AMBER = [1, 0.71, 0.18],
  PALE = [0.8, 0.88, 1],
  LAST = [1, 0.9, 0.7], // the last light
  /** What eyes can do that are used to the dark. */
  USED = { faintest: faintestAfter(2 * HOUR), glow: glowAfter(2 * HOUR) },
  /** For a moon, the last light is as late as it is for its planet. Only for our own, two seconds make a difference. */
  homeOf = key => (key === 'moon' ? key : (BODIES[key]?.of ?? key));

/** What a sky with all of its light has. */
const AS_EVER = { left: 1, dark: 0, echo: 0, dazzled: 0, glow: 1, lamps: 1, shines: () => 1 };

/** `where` says where a spacecraft is. */
export function sunlessLayer({ draw, bubble }, where) {
  let before = AS_EVER; // what was left over the city when one looked last
  const layer = {
    /**
     * What there is to see, or null: { way, off, dark, moon }. `way` is `here`, `outside` or `gone`, as in ../sunless.js, `off` when the Sun was switched off, and `dark` after how many seconds that
     * is seen from here.
     */
    show: null,
    /** Works out what the rest of the picture has to know: `f.sunless` is what is left of the light, and `f.off` whether that is seen from outside. */
    prepare(f) {
      const { show } = layer;
      f.sunless = null;
      f.off = 0;
      if (!show) return void (before = AS_EVER);
      const t = Math.max(0, (f.ms - show.off) / 1000);
      if (show.way !== 'here') {
        f.off = 1 - f.sky;
        const lit = t <= 0 && !f.calm; // the film begins with it. Whoever goes from one thing to the next sees it as it says there
        // On the way out from the ground, the sky stays as it was. `reached` is for the worlds as they are seen from outside, and `shines` for the same ones in the sky of a city.
        f.sunless = { ...before, out: true, gone: show.way === 'gone', t, lit, reach: C * t, reached: key => (key === 'sun' ? +lit : lightLeft(t - reaches(homeOf(key), show.off))) };
        return;
      }
      if (!f.ground) return;
      const s = t - show.dark,
        left = lightLeft(s);
      f.sunless = before = {
        t,
        s,
        left,
        /** The part of the disc that is dark, and how far sideways light has come since, in halves of the Sun's width: that is how far out its corona has gone. */
        dark: darkTo(s),
        echo: Math.max(0, s / SPAN),
        /** How many magnitudes are missing until eyes see the faintest stars, and how well they see what is large and faint. */
        dazzled: s > 0 ? USED.faintest - faintestAfter(s) : 0,
        glow: s > 0 ? Math.min(1, glowAfter(s) / USED.glow) : 1,
        /** Street lamps with a sensor go on at once, and then people switch on their lights. */
        lamps: 0.35 * smooth(0.5, 4, s) + 0.65 * smooth(6, 100, s),
        shines: key => lightLeft(t - goesDark(homeOf(key), show.off)),
      };
    },
    /** Where the worlds are once they go straight on. `where` is where they would be. */
    whereIn: where => (key, ms, k) => {
      const { show } = layer,
        t = (ms - show.off) / 1000;
      if (key === 'sun' || t <= 0) return where(key, ms, k);
      if (BODIES[key].of) return add(placeAfter(BODIES[key].of, show.off, t), offset(key, ms));
      return placeAfter(key, show.off, t);
    },

    /** Over a city: a ring around the dark Sun, and one around the dark Moon if that is up, so that one can see where they are. `dark` are those: [key, way there, radius in drawing units]. */
    drawInSky(f, dark) {
      const { sunless } = f,
        lines = lineBatch(f.px.ratio),
        balls = []; // where they are on the picture
      for (const [key, dir, radius] of dark) {
        const strong = f.sky * (key === 'sun' ? smooth(9, 30, sunless.s) : smooth(20, 60, sunless.s)) * smooth(2.5, 5, f.fov);
        const high = dot(dir, f.zenith);
        if (strong < 0.02 || high < 0.05 || f.behindHouses(dir)) continue; // most hills are lower than that
        const x = unit(cross(dir, Math.abs(dir[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])),
          y = cross(dir, x),
          wide = radius * 1.35;
        lines.path(
          Array.from({ length: 49 }, (_, i) => add(dir, add(mul(x, wide * Math.cos((i / 24) * Math.PI)), mul(y, wide * Math.sin((i / 24) * Math.PI))))),
          [...PALE, 0.5 * strong * smooth(0.06, 0.1, high)],
          { width: 1.1 },
        );
        const on = f.screen(dir),
          r = f.pixels(wide, 1),
          low = f.behindHills(unit(sub(dir, mul(f.up, (r + 30) / f.pixels(1, 1))))); // then its name stands above it
        if (!on) continue;
        balls.push([on.x - r, on.y - r, on.x + r, on.y + r]);
        f.label({ id: `sunless ${key}`, x: on.x, y: on.y + (low ? -r - 24 : r + 5), text: key === 'sun' ? 'The dark Sun' : 'The dark Moon', kind: 'world', rank: key === 'sun' ? 22 : 17, fade: strong });
      }
      draw.drawLines(f, lines.list);
      const heart = !f.behindHills(HEART) && f.screen(HEART);
      if (!heart) return;
      const words = wordsOf(heart, 185),
        sides = [' over', '', ' flip', ' under'].filter(side => !balls.some(([a, b, c, d]) => words[side][0] < c && words[side][2] > a && words[side][1] < d && words[side][3] > b)); // it must not lie on the dark Sun
      f.label({ id: 'sunless heart', ...heart, text: 'Heart of the Milky Way', kind: 'mark', rank: 21, fade: f.sky * smooth(0.25, 0.7, sunless.glow) * smooth(10, 25, f.fov), sides, act: { hole: 'sagittarius-a' } });
    },

    /** From outside: the ball that the last light has grown to, where the Sun was, and without its pull, the way that each planet has gone. */
    draw(f) {
      const { sunless } = f,
        { off } = layer.show,
        { t, reach, gone } = sunless,
        near = f.off * (1 - f.among),
        lines = lineBatch(f.px.ratio),
        ring = (r, color, width = 1.1) => lines.path(circle(r).map(p => f.rel(p)), color, { width });
      if (near < 0.01) return;
      if (reach > 1e6) {
        const shine = near * (gone ? smooth(9 * HOUR, 5 * HOUR, t) : 1);
        if (shine > 0.01) {
          bubble(f, { eye: mul(f.eye, 1 / reach), color: LAST, fade: 0.85 * shine, rim: 1.3 * f.px.ratio, glow: 0.05 });
          ring(reach, [...LAST, 0.4 * shine]);
          nameRim(f, reach, gone ? 'Its last pull and its last light' : 'The last light', shine);
        }
      }
      if (gone)
        for (const key of ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']) {
          const { from, at } = leaves(key, off);
          if (t <= from) continue;
          const [a, b] = [f.rel(at), f.rel(placeAfter(key, off, t))],
            own = key === 'earth';
          lines.path([0, 0.15, 0.4, 0.7, 1].map(s => lerpTo(a, b, s)), s => [...(own ? AMBER : PALE), near * (own ? 0.95 : 0.7) * lerp(0.3, 1, s)], { width: own ? 1.9 : 1.3 });
        }
      const sun = !sunless.lit && f.screen(f.rel([0, 0, 0]));
      if (sun) {
        // A mark of the picture itself, as large however far away it is.
        const at = f.rel([0, 0, 0]),
          d = len(at),
          r = f.radiusFor(6, d);
        lines.path(Array.from({ length: 33 }, (_, i) => add(at, add(mul(f.right, r * Math.cos((i / 16) * Math.PI)), mul(f.up, r * Math.sin((i / 16) * Math.PI))))), [...PALE, 0.75 * near], { width: 1.2 });
        f.label({ id: 'sunless sun', x: sun.x, y: sun.y + 11, text: gone ? 'Where the Sun was' : 'The dark Sun', kind: 'world', rank: 13, fade: near });
      }
      draw.drawLines(f, lines.list);
      const far = !gone && near * smooth(5 * HOUR, 9 * HOUR, t) * smooth(20 * DAY, 8 * DAY, t),
        probe = far > 0.01 && where('voyager1', f.ms, 1),
        on = probe && f.screen(f.rel(probe));
      if (on) f.label({ id: 'sunless probe', ...on, text: 'Voyager 1', kind: 'craft', rank: 22, fade: far, act: { craft: 'voyager1' } });
    },
  };
  const lerpTo = (a, b, s) => add(a, mul(sub(b, a), s));
  /** A circle around the Sun in the plane in which the planets go around it. */
  function circle(r) {
    const x = unit(cross(ECLIPTIC_UP, [1, 0, 0]));
    return Array.from({ length: 145 }, (_, i) => mul(spin(x, ECLIPTIC_UP, (i / 72) * Math.PI), r));
  }
  /** A name at the upper edge of a ball around the Sun. */
  function nameRim(f, r, text, fade) {
    const eye = mul(f.eye, 1 / r),
      away = len(eye);
    if (away < 1.05) return;
    const back = mul(eye, 1 / away),
      over = unit(sub(f.up, mul(back, dot(f.up, back)))),
      rim = add(mul(back, 1 / away), mul(over, Math.sqrt(1 - 1 / away ** 2))),
      on = f.screen(mul(sub(rim, eye), r * f.scale));
    if (on) f.label({ id: 'sunless rim', ...on, text, kind: 'hoop', rank: 23, fade, sides: [' over', ' under'], sure: true });
  }
  return layer;
}
/** After how many years the last light is so many light-years away. */
export const lightYears = t => clamp(t / YEAR, 0, 1e4);
