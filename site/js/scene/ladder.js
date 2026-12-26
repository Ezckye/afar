// A scale of heights beside a way up: how high everything is that one passes, with ourselves in the middle. Ten times as high is always equally far. What is still above us comes down as we go up. It is drawn
// on the picture, because clips are to have it, too.
import { tall } from '../umbra.js';
import { lineBatch } from './frame.js';
import { mul, smooth } from '../math.js';

const WHITE = [1, 1, 1, 1];
/** A color, but only so much of it. */
const much = ([r, g, b, a], by) => [r, g, b, a * by];
/**
 * `at` is how high we are, in km. `things` are what is up there: { key, h, name, text, color, kind, rank }, where `text` stands there instead of the name and the height, and the last three are for what counts more than the others. `ladder` says where to draw it: { left, gap, top,
 * tenfold, half, most }, on which side of the picture, and at most how far from its edge and from the header, in pixels. `most` is the most that it may be from the edge as a share of the picture. `colorAt` gives the color of the line at a height, `act` what a press on a name does, and `low`
 * where the line begins. `say` puts a height into words.
 */
export function drawLadder(f, draw, { at, things, ladder, fade, colorAt, act, low = 1e-3, say = tall }) {
  const { left, gap, top, tenfold } = ladder,
    free = (f.px.w / f.px.ratio) * (1 - f.cover.right),
    x = left ? gap : free - Math.min(gap, (ladder.most ?? 0.3) * free),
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
    if (hOf(a) > low) lines.add(spot(x, a), spot(x, b), much(colorAt(hOf(mid)), 0.75 * seen(mid)), { width: 1.4 });
  }
  // The steps get narrower toward each power of ten, and that shows how the scale works.
  for (let e = Math.floor(Math.log10(hOf(middle + half))); e <= Math.log10(hOf(middle - half)); e++)
    for (let k = 1; k < 10; k++) if (k * 10 ** e > low * 0.5) across(k * 10 ** e, 0, k === 1 ? -11 : -5, colorAt(k * 10 ** e), 1.2);
  for (const { key, h, name, text, color, kind = 'floor', rank = 26 } of things) {
    const { y } = across(h, 0, 11, color ?? WHITE, color ? 2.6 : 1.6),
      alpha = seen(y) * (color ? 1 : smooth(0.72, 0.36, (y - middle) / half)); // what is behind us soon doesn't matter any more
    if (alpha > 0.06) f.label({ id: `ladder ${key}`, x, y, text: text ?? `${name}, ${say(h)}`, kind, rank: rank - Math.abs(y - middle) / 24, fade: alpha, sides, sure: true, room: 12, act: act(h) });
  }
  lines.add(spot(x - 11, middle), spot(x + 11, middle), much(WHITE, fade), { width: 2.8 });
  draw.drawLines(f, lines.list);
}
