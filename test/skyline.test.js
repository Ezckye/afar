// What of a picture is sky, tried on small streets, squares and fields. skies.png has twelve of them, cut out of free panoramas (Poly Haven, CC0), and below each what of it is
// sky. That was settled with the whole panorama at hand, and looked over by eye.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { PLAIN, behindOf, fineOf, lightOf, oddsOf, skyIn, skyOf, skyTold, smallOf } from '../site/js/skyline.js';
import { turnOf } from '../site/js/street.js';

/** A plain PNG with three bytes a dot: { w, h, at(x, y) }. */
function readPng(file) {
  const parts = [];
  let [w, h] = [0, 0];
  for (let i = 8; i < file.length; ) {
    const size = file.readUInt32BE(i),
      kind = file.toString('latin1', i + 4, i + 8);
    if (kind === 'IHDR') {
      [w, h] = [file.readUInt32BE(i + 8), file.readUInt32BE(i + 12)];
      assert.deepEqual([...file.subarray(i + 16, i + 21)], [8, 2, 0, 0, 0]);
    }
    if (kind === 'IDAT') parts.push(file.subarray(i + 8, i + 8 + size));
    i += size + 12;
  }
  const raw = inflateSync(Buffer.concat(parts)),
    row = w * 3,
    out = new Uint8Array(row * h),
    near = (a, b, c) => {
      const [p, q, r] = [Math.abs(b - c), Math.abs(a - c), Math.abs(a + b - 2 * c)];
      return p <= q && p <= r ? a : q <= r ? b : c;
    };
  for (let y = 0; y < h; y++) {
    const how = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const [a, b, c] = [x > 2 ? out[y * row + x - 3] : 0, y ? out[(y - 1) * row + x] : 0, x > 2 && y ? out[(y - 1) * row + x - 3] : 0];
      out[y * row + x] = raw[y * (row + 1) + 1 + x] + [0, a, b, (a + b) >> 1, near(a, b, c)][how];
    }
  }
  return { w, h, at: (x, y) => out.subarray((y * w + x) * 3, (y * w + x) * 3 + 3) };
}
const sheet = readPng(readFileSync(new URL('./skies.png', import.meta.url))),
  /** How each was held: bearing, height and turn, in degrees. The first five lie, the others stand. */
  HELD = [[300, 6, -4], [60, 16, 0], [140, 6, 1], [20, 16, -1], [100, 26, 2], [178, 20, 3], [140, 16, 2], [20, 6, -2], [200, 12, 4], [95, 10, -3], [60, 14, 1], [0, 4, 0]],
  LEVEL = { east: [1, 0, 0], north: [0, 1, 0], up: [0, 0, 1] };
const STREETS = HELD.map(([az, alt, roll], k) => {
  const lies = k < 5,
    [w, h] = lies ? [128, 96] : [96, 128],
    [left, top] = lies ? [k * 128, 0] : [(k - 5) * 96, 192],
    rgba = new Uint8ClampedArray(w * h * 4),
    is = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      rgba.set([...sheet.at(left + x, top + y), 255], (y * w + x) * 4);
      is[y * w + x] = +(sheet.at(left + x, top + h + y)[0] > 127);
    }
  return { k, w, h, rgba, is, held: { axes: turnOf({ az, alt, roll }, LEVEL), wide: [w, h].map(side => (0.6 * side) / 128), was: null } };
});
const right = (sky, is) => sky.reduce((sum, s, i) => sum + (s === is[i]), 0) / is.length;

test('in a photo that says nothing about itself', () => {
  for (const { k, w, h, rgba, is } of STREETS) {
    const { sky, gain, low } = skyOf(rgba, w, h);
    assert.ok(right(sky, is) > 0.965, `picture ${k}: ${right(sky, is)}`);
    assert.ok(gain >= PLAIN, `picture ${k}: ${gain}`);
    const foot = is.lastIndexOf(1) / w / h;
    assert.ok(Math.abs(low - foot) < 0.12, `picture ${k}: down to ${low}, and really ${foot}`);
  }
});

test('a yellow house in the sun is as smooth as the sky, and only a second look tells', () => {
  const { w, h, rgba, is } = STREETS[11];
  assert.ok(right(skyIn(rgba, w, h).sky, is) < 0.5);
  assert.ok(right(skyOf(rgba, w, h).sky, is) > 0.99);
});

test('and with a phone that says how it is held, also when it looks at the ground or at the sky', () => {
  for (const { k, w, h, rgba, is, held } of STREETS) assert.ok(right(skyIn(rgba, w, h, held).sky, is) > 0.965, `picture ${k}`);
  const { w, h, rgba, held } = STREETS[0];
  const down = turnOf({ az: 0, alt: -40 }, LEVEL),
    up = turnOf({ az: 0, alt: 70 }, LEVEL);
  assert.ok(!skyIn(rgba, w, h, { ...held, axes: down }).sky.includes(1), 'there is none below the horizon, whatever it looks like');
  const blue = Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => [90, 140, 210, 255][i % 4] + ((i * 7919) % 5));
  assert.ok(!skyIn(blue, w, h, { ...held, axes: up }).sky.includes(0), 'and nothing else in a picture that is blue all over');
});

test('what was sky a moment ago mostly still is', () => {
  const { w, h, rgba, held } = STREETS[1],
    one = skyIn(rgba, w, h, held),
    { each } = oddsOf(w, h, { ...held, was: { sky: one.sky, w, h, axes: held.axes, wide: held.wide } }),
    before = oddsOf(w, h, held).each;
  for (let i = 0; i < w * h; i += 7) if (before[i] > -Infinity) assert.ok(Math.abs(each[i] - before[i] - (one.sky[i] ? 0.8 : -0.8)) < 1e-4);
});

test('it says so when there is no telling, and then goes by what somebody points at', () => {
  const [w, h] = [128, 96],
    wall = (glass, stone, much) => {
      const out = new Uint8ClampedArray(w * h * 4);
      let seed = 5;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          seed = (seed * 16807) % 2147483647;
          const n = (seed / 2147483647 - 0.5) * much;
          out.set([...(x % 16 < 9 && y % 14 < 8 ? glass : stone).map(q => q + n), 255], (y * w + x) * 4);
        }
      return out;
    };
  // Walls full of windows, by night and by day. There is no sky in either.
  for (const rgba of [wall([30, 40, 50], [22, 24, 26], 8), wall([60, 75, 95], [150, 140, 125], 14)]) {
    const none = skyOf(rgba, w, h);
    assert.ok(none.gain < PLAIN);
    const told = skyTold(rgba, w, h, none, { x: 20 / w, y: 18 / h, sky: true });
    assert.ok(told.gain >= PLAIN);
    assert.equal(told.sky[18 * w + 20], 1, 'one of its windows');
    assert.equal(told.sky[18 * w + 28], 0, 'the wall next to it');
    assert.ok(told.low > 0.2 && told.low < 0.25, `down to ${told.low}`);
  }
});

test('somebody who points at a wall that was taken for sky is believed, and at the next one as well', () => {
  const { w, h, rgba, is } = STREETS[2],
    [one, two] = [
      [0.5, 0.2],
      [0.1, 0.3],
    ].map(([x, y]) => ({ x, y, sky: false, at: Math.floor(y * h) * w + Math.floor(x * w) })),
    first = skyOf(rgba, w, h);
  assert.deepEqual([is[one.at], first.sky[one.at]], [1, 1]);
  const now = skyTold(rgba, w, h, first, one);
  assert.equal(now.sky[one.at], 0);
  assert.equal(first.sky[one.at], 1, 'the first look stays as it was');
  const back = skyTold(rgba, w, h, now, { ...one, sky: true });
  assert.equal(back.sky[one.at], 1);
  assert.equal(skyTold(rgba, w, h, now, two).sky[one.at], 0);
});

test('along the edge, the color of every dot decides', () => {
  for (const { k, w, h, rgba, is } of STREETS) {
    const found = skyOf(rgba, w, h),
      fine = fineOf(rgba, w, h, found);
    let ok = 0;
    for (let i = 0; i < w * h; i++) {
      const at = [0, 1, 2].reduce((sum, c) => sum + (fine[i * 4 + c] * rgba[i * 4 + c]) / 255, fine[i * 4 + 3]);
      ok += at > 0.5 === !!is[i];
    }
    assert.ok(ok / (w * h) > 0.955, `picture ${k}: ${ok / w / h}`);
  }
});

test('the sky goes on behind the houses and above the picture, in its own colors', () => {
  for (const { k, w, h, rgba, is } of STREETS) {
    const all = behindOf(rgba, w, h, is),
      { light, lit } = lightOf(rgba, is);
    assert.equal(all.length, w * h * 8);
    const tone = (from, to) => {
      let sum = 0;
      for (let i = from; i < to; i++) sum += 0.299 * all[i * 4] + 0.587 * all[i * 4 + 1] + 0.114 * all[i * 4 + 2];
      return sum / (to - from) / 255;
    };
    assert.ok(Math.abs(tone(w * h, 2 * w * h) - light) < 0.12, `picture ${k}, behind the houses`);
    assert.ok(Math.abs(tone(0, w * h) - light) < 0.15, `picture ${k}, above`);
    assert.ok(lit > 0 && lit <= 1);
    // Where it is sky already, it stays as it is, but for its smallest marks.
    let off = 0,
      many = 0;
    for (let i = 0; i < w * h; i += 3) if (is[i]) ((off += Math.abs(all[(w * h + i) * 4 + 2] - rgba[i * 4 + 2])), many++);
    assert.ok(off / many < 9, `picture ${k}: ${off / many}`);
  }
  assert.deepEqual(lightOf(new Uint8Array([0, 0, 0, 255]), new Uint8Array([1])), { light: 0, lit: null });
});

test('the small copy keeps what a wire is made of', () => {
  const [w, h] = [400, 300],
    rgba = Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => (i % 4 === 3 ? 255 : Math.floor(i / 4 / w) === 150 ? 0 : 200)),
    small = smallOf(rgba, w, h, 100);
  assert.deepEqual([small.w, small.h], [100, 75]);
  const row = y => small.rgba[(y * 100 + 50) * 4];
  assert.equal(row(10), 200);
  assert.ok(Math.abs(row(37) - 150) <= 1, 'a quarter of the dot is wire');
});
