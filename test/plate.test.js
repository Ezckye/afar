// Which stars a photo of the night sky shows. The photos here are painted: real stars where a lens would put them, in noise, so that everybody knows
// what the answer has to be. Photos that people really took are not ours to keep here. They were tried by hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { atlasOf, dotsIn, enough, filmOf, grayOf, landing, lensOf, lookingAt, readStars, recognize } from '../site/js/plate.js';
import { cameraAt, painted } from '../site/js/mine.js';
import { DEG, RAD, angle, apply, dot, fromSky, len, spin, sub, unit } from '../site/js/math.js';

const file = readFileSync(new URL('../site/data/stars.bin', import.meta.url)),
  bytes = new DataView(file.buffer, file.byteOffset, file.length),
  count = file.length / 8,
  dirs = new Float64Array(count * 3),
  mags = new Float32Array(count);
for (let i = 0; i < count; i++) {
  dirs.set(fromSky((bytes.getUint16(i * 8, true) / 65535) * 360, (bytes.getInt16(i * 8 + 2, true) / 32767) * 90), i * 3);
  mags[i] = bytes.getInt16(i * 8 + 4, true) / 1000;
}
const atlas = atlasOf(dirs, mags),
  STARS = Array.from({ length: 9000 }, (_, i) => ({ dir: atlas.star(i), mag: mags[i], color: [1, 1, 1] }));
/** A camera that looks at this place in the sky, turned by so many degrees. */
const facing = (ra, dec, roll, mm, w = 1200, h = 900) => cameraAt(fromSky(ra, dec), spin([0, 0, 1], fromSky(ra, dec), roll * RAD), w, h, mm);
/** Everything that happens to a photo, from its pixels to its stars. */
function read(rgba, w, h, more) {
  const dots = dotsIn(grayOf(rgba), w, h),
    found = recognize(dots, w, h, atlas, more);
  return { dots, found, ...(found && !found.unsure && readStars(found, dots, atlas)) };
}
let seed = 11;
const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('where a star lands in a photo, and which one is at a place in it, are the same question', () => {
  for (const more of [{}, { bend: 0.08, wave: -0.1 }, { bend: 0.12, wave: -0.2, edge: 0.3 }, { mid: [580, 470], bend: -0.05 }]) {
    const pose = { ...facing(200, -35, 70, 24), ...more };
    for (const [x, y] of [[600, 450], [0, 0], [1200, 900], [30, 800], [777, 12]]) {
      const back = landing(pose, lookingAt(pose, x, y));
      assert.ok(Math.hypot(back[0] - x, back[1] - y) < 0.02, `${x}, ${y} came back as ${back}`);
    }
    assert.equal(landing(pose, fromSky(20, 35)), null, 'nothing behind the camera is in the photo');
  }
  for (const [mm, w, h] of [[26, 4032, 3024], [13, 3024, 4032], [50, 1500, 1000]]) assert.ok(Math.abs(filmOf(lensOf(mm, w, h), w, h) - mm) < 1e-9);
  // 26 mm on old film, 36 by 24 mm, see 79.5 degrees from corner to corner.
  const wide = facing(0, 0, 0, 26);
  assert.ok(Math.abs(angle(lookingAt(wide, 0, 0), lookingAt(wide, 1200, 900)) * DEG - 79.5) < 0.1);
});

test('beyond its last star, nobody knows how a lens goes on, so it bends no further', () => {
  // As an iPhone's comes out when trees are in the corners. Its edges are straight in truth.
  const lens = { ...facing(280, 40, 0, 24, 1536, 2048), bend: 0.12, wave: -0.205 },
    half = pose => {
      const at = (x, y) => {
        const [a, b, c] = apply(pose.turn, lookingAt(pose, x, y));
        return [(a / -c) * pose.lens, (b / -c) * pose.lens];
      };
      return Math.abs((at(0, 0)[1] + at(1536, 0)[1]) / 2 - at(768, 0)[1]);
    };
  assert.ok(half(lens) > 60, 'as it was found, the upper edge of the photo is a bow');
  assert.ok(half({ ...lens, edge: 0.43 }) < 3, 'and now it is straight');
});

test('a photo is recognized, wherever it looks, however it is held and however wide it is', () => {
  for (const [ra, dec, turned, mm, what] of [
    [84, 0, 0, 26, 'Orion, as a phone sees it'],
    [310, 45, 200, 24, 'the Swan, upside down'],
    [186, -61, 90, 35, 'the Southern Cross, on its side'],
    [30, 88, 33, 14, 'the pole, very wide'],
    [270, -28, 10, 50, 'the middle of the Milky Way'],
  ]) {
    const pose = facing(ra, dec, turned, mm),
      { dots, found, pose: got, pairs, off } = read(painted(pose, STARS, { seed: ra }), pose.w, pose.h);
    assert.ok(found && !found.unsure, `${what}: not recognized`);
    assert.ok(found.odds >= enough(dots.length), `${what}: found by odds of ${found.odds}`);
    for (const [x, y] of [[600, 450], [60, 60], [1140, 840]]) {
      const wrong = angle(lookingAt(pose, x, y), lookingAt(got, x, y)) * DEG;
      assert.ok(wrong < 0.12, `${what}: ${wrong} degrees off at ${x}, ${y}`);
    }
    assert.ok(Math.abs(got.lens / pose.lens - 1) < 0.004, `${what}: the lens is ${got.lens} instead of ${pose.lens}`);
    assert.ok(off < 0.8, `${what}: dots are ${off} pixels from their stars`);
    assert.ok(pairs.length > dots.length * 0.6, `${what}: only ${pairs.length} of ${dots.length} dots are stars`);
    // Every one of them is the star that was painted there.
    for (const [d, s] of pairs) {
      const at = landing(pose, atlas.star(s));
      assert.ok(Math.hypot(at[0] - dots[d].x, at[1] - dots[d].y) < 3, `${what}: star ${s} is somewhere else`);
    }
    assert.equal(new Set(pairs.map(([, s]) => s)).size, pairs.length, 'no star is taken twice');
  }
});

test('a lens that bends is straightened', () => {
  const pose = { ...facing(120, 30, 15, 24), bend: 0.06, wave: -0.07 },
    { pose: got, off } = read(painted(pose, STARS, { seed: 3 }), pose.w, pose.h);
  assert.ok(off < 0.8, `${off} pixels off`);
  for (const [x, y] of [[100, 450], [600, 40], [1100, 800]]) assert.ok(angle(lookingAt(pose, x, y), lookingAt(got, x, y)) * DEG < 0.1);
});

test('dots that are no stars are not taken for some', () => {
  const none = Array.from({ length: 45 }, () => ({ x: roll() * 1200, y: roll() * 900, light: 1, out: 1 })),
    found = recognize(none, 1200, 900, atlas, { mm: 26 });
  assert.ok(!found || found.unsure, 'made-up dots were recognized');
  assert.equal(recognize(none.slice(0, 5), 1200, 900, atlas), null, 'five dots are too few to say anything');
  assert.ok(enough(200) > enough(20), 'the more dots, the easier it is to be lucky');
});

test('only small round lights are dots', () => {
  const [w, h] = [400, 300],
    rgba = new Uint8ClampedArray(w * h * 4).fill(20),
    light = (x, y, v) => rgba.fill(v, (y * w + x) * 4, (y * w + x) * 4 + 4);
  for (let x = 0; x < w; x++) for (let y = 0; y < 3; y++) light(x, 200 + y, 180); // the edge of a roof
  for (let y = 0; y < 180; y++) for (let x = 220; x < w; x++) light(x, y, 20 + Math.round(90 * Math.exp(-((x - 330) ** 2 + (y - 70) ** 2) / 3000))); // a cloud
  const stars = [[60, 60], [120, 90.4], [200.3, 140]];
  for (const [sx, sy] of stars) for (let y = -5; y < 6; y++) for (let x = -5; x < 6; x++) light(Math.floor(sx) + x, Math.floor(sy) + y, 20 + 200 * Math.exp(-((Math.floor(sx) + x + 0.5 - sx) ** 2 + (Math.floor(sy) + y + 0.5 - sy) ** 2) / 3));
  const dots = dotsIn(grayOf(rgba), w, h);
  assert.equal(dots.length, 3, `found ${dots.map(d => [d.x, d.y].map(Math.round)).join(' and ')}`);
  for (const [x, y] of stars) assert.ok(dots.some(d => Math.hypot(d.x - x, d.y - y) < 0.35), `none at ${x}, ${y}`);
});

test('the atlas finds the nearest star, and knows nothing about those that are too far away', () => {
  for (let i = 0; i < 40; i++) {
    const dir = unit([roll() - 0.5, roll() - 0.5, roll() - 0.5]),
      got = atlas.nearest(dir, 3000, 0.08);
    let [best, least] = [-1, Math.cos(0.08)];
    for (let k = 0; k < 3000; k++) if (dot(dir, atlas.star(k)) > least) [best, least] = [k, dot(dir, atlas.star(k))];
    assert.equal(got, best);
  }
  assert.ok(len(sub(atlas.star(0), fromSky(101.287, -16.716))) < 1e-3, 'the brightest is Sirius');
});
