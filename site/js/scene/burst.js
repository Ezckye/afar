// A star that explodes in the sky. How bright it is by which day is worked out in ../burst.js, and app/burst.js says which one and when. This draws the point of light, what it does to the
// eye, and rings around all stars that will do the same one day.
import { glares } from '../gl/burst.js';
import { lineBatch } from './frame.js';
import { BY_DAY, luxOf } from '../burst.js';
import { starColor } from '../stars.js';
import { add, clamp, cross, dot, lerp, mix, mul, smooth, unit } from '../math.js';

/** How bright a dark sky is, in candelas for each square meter, how much a full Moon adds to it, and the sky by day. */
const NIGHT = 2e-4,
  MOONLIT = 0.0085,
  DAY = 4000;

export function burstLayer(studio) {
  const { gl, draw } = studio;
  let glare = null;
  const layer = {
    /**
     * What to draw, or null: { dir, mag, red, name, act, skip, hurry }. `dir` is its way in the sky, `mag` and `red` how bright and how red it is now, `skip` the number of the old star, which
     * is gone, or -1, and `hurry` whether years rush by, so that the Moon had better stay away. Or { marks: [{ dir, name, act, rank }] } for all stars that are going to explode.
     */
    show: null,
    prepare(f) {
      f.burst = null;
      const { show } = layer;
      if (!show || f.away) return;
      f.burst = { ...show, day: 0 }; // `day` is how much daylight there is without it, see lightUp in index.js
      if (show.skip >= 0) f.starry = { ...f.starry, uSkip: [show.skip, -1, -1, -1] };
    },
    /** Its light on the ground, in lux, next to that of a full Moon high up: a quarter of one. */
    lux(f, up) {
      const { dir, mag, marks } = f.burst;
      if (marks) return 0;
      const high = dot(dir, up);
      return luxOf(mag) * airLeft(high) * Math.max(0, high) ** 0.7;
    },
    /** The point of light. */
    draw(f, here) {
      const { dir, mag, red, name, over, act, marks, day: sunny } = f.burst;
      if (marks) return void ring(f, marks);
      if (f.behindHills(dir)) return;
      const high = dot(dir, here.up),
        seen = mag - 2.5 * Math.log10(airLeft(high)),
        day = smooth(0.35, 1, sunny),
        there = lerp(1, smooth(BY_DAY + 1.3, BY_DAY - 0.1, seen), day), // by day the blue sky swallows all but the brightest
        fade = f.sky * f.exposure * f.ground;
      draw.drawMoving(f.view, [...dir, ...starColor(red), seen], {
        uPx: f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.7, 1.3) * (1 + lerp(0.15, 0.75, day) * smooth(-4, -11, seen)),
        uZoom: -4.6 * sunny,
        uFade: fade * there,
        uTwinkle: f.calm ? 0 : 0.7,
        uBall: f.hideStars,
      });
      const on = f.screen(dir),
        seenAt = fade * smooth(6.4, 5.8, seen + 3 * sunny) * smooth(0.02, 0.2, there); // as long as an eye could find it
      if (!on || !name) return;
      const gap = lerp(8, 20, smooth(-2, -10, seen));
      f.label({ id: 'burst', ...on, y: over ? on.y - gap - 18 : on.y + gap, text: name, kind: 'world', rank: 18, fade: seenAt, act });
    },
    /** The veil and the needles. They are in the eye, so they go over the land as well. */
    drawGlare(f, here) {
      const { dir, mag, red, marks, day } = f.burst;
      if (marks || f.behindHills(dir)) return;
      const lux = luxOf(mag) * airLeft(dot(dir, here.up)),
        // The brighter all of the sky, the less there is to see of it. Its own light on the air counts as well, but eyes adapt to that only in part.
        sky = 10 ** lerp(Math.log10(NIGHT + MOONLIT * (f.moonlit + 0.14 * (lux / 0.25))), Math.log10(DAY), smooth(0, 0.9, day)),
        power = (10 * lux) / sky,
        hue = mix([1, 1, 1], starColor(red), 0.75);
      glare ??= glares(gl);
      glare(f, { to: dir, power, needle: clamp(0.16 * power ** 0.38, 0, 2.6), hue, fade: f.sky * f.exposure * f.ground, seconds: f.calm ? 0 : f.seconds });
    },
  };
  /** How much of the light of a star comes through the air, next to one straight overhead. */
  const airLeft = high => 10 ** (-0.4 * 0.2 * (1 / Math.max(0.05, high + 0.02) - 1));
  /** A ring around each star that is going to explode, with its name. */
  function ring(f, marks) {
    const batch = lineBatch(f.px.ratio),
      fade = f.sky * f.ground * f.exposure * (1 - smooth(0.2, 0.7, f.daylight));
    if (fade <= 0) return;
    for (const { dir, name, act, rank, large } of marks) {
      if (dot(dir, f.fwd) < 0.2 || f.behindHills(dir)) continue;
      const wide = f.radiusFor(large ? 9 : 6.5, 1),
        x = unit(cross(dir, f.right)),
        y = cross(x, dir);
      batch.path(
        Array.from({ length: 25 }, (_, i) => mul(unit(add(dir, add(mul(x, wide * Math.cos((i / 24) * 2 * Math.PI)), mul(y, wide * Math.sin((i / 24) * 2 * Math.PI))))), 50)),
        [1, 0.71, 0.18, (large ? 0.95 : 0.6) * fade],
        { width: 1.4 },
      );
      const on = name && f.screen(dir);
      if (on) f.label({ id: 'burst:' + (act?.burst ?? name), ...on, y: on.y + 6, text: name, kind: 'star', rank, fade, act });
    }
    draw.drawLines(f, batch.list);
  }
  return layer;
}
