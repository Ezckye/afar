// Words dug into the ground of the Moon. See gl/dig.js for how it is drawn, and app/words.js for who writes there.
import { digger } from '../gl/dig.js';
import { MOON_R, compass } from '../astro.js';
import { RAD, clamp, dot, len, lerp, mul, smooth } from '../math.js';

export function wordLayer(studio, worlds) {
  let paint = null,
    whole = false; // letters from one edge of the Moon to the other
  const layer = {
    /** Whether there is anything to see of it. */
    on: false,
    /** Where on the Moon: the middle of the piece of ground. Then the piece itself, or null where we have none, and what is dug into it. */
    lay({ lat, lon, whole: all = false }, piece) {
      paint ??= digger(studio.gl);
      whole = all;
      Object.assign(paint.frame, compass(lat, lon));
      paint.lay(piece);
      studio.touch();
    },
    write(text) {
      paint ??= digger(studio.gl);
      paint.write(text);
      studio.touch();
    },
    prepare() {
      worlds.dug = layer.on && paint ? moon : null;
    },
  };
  /**
   * The Moon with all that. Close to its ground, a camera lets in as much light as it takes to show plain ground in the low Sun, and goes on doing so when
   * the Sun has set. Where all of the Moon is written on, it lets in less, or the fresh ground would be as white as the bright hills around it.
   */
  function moon(f, ball, dress) {
    const up = ball.turn.map(row => dot(row, paint.frame.up)),
      high = Math.max(dot(up, ball.sun), Math.sin(4 * RAD)),
      large = f.pixels(ball.radius, len(ball.at)) / (f.px.h / f.px.ratio), // its radius next to how high the picture is
      more = clamp((0.22 * (high + 0.7)) / (0.12 * 2 * high) / dress.gain[1], 1, 5);
    paint.moon(f, ball, { ...dress, gain: mul(dress.gain, whole ? 0.62 : lerp(1, more, smooth(0.5, 1.4, large))), fresh: whole ? [2.3, 2] : [1.9, 1.65] }, 1 / MOON_R);
  }
  return layer;
}
