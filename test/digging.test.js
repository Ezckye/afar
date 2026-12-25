// Digging words into the Moon: how far every dot is from an edge, how steep the walls are, how much comes out, and the pieces of real ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { DEEPEST, GRID, SLOPE, dig, distances, dug, smaller, unpackHeights, unpacked } from '../site/js/digging.js';
import { PLACES } from '../site/js/carve.js';
import { MOON_R, compass } from '../site/js/astro.js';
import { dot } from '../site/js/math.js';

/** Whether a point of a picture of that size is on what is drawn there: a ring, and a bar that leans a little. */
const covered = (x, y, w, h) => {
  const r = Math.hypot(x - 0.3 * w, y - 0.5 * h);
  return (r > 0.12 * w && r < 0.21 * w) || (x > 0.62 * w && x < 0.8 * w && Math.abs(y - 0.5 * h - 0.2 * (x - 0.7 * w)) < 0.09 * h);
};
/** That picture, its edges softened as a browser does it: how much of every dot is covered, by asking 64 points in it. */
const drawn = (w, h) =>
  Uint8Array.from({ length: w * h }, (_, i) => {
    let n = 0;
    for (let k = 0; k < 64; k++) n += covered((i % w) + ((k & 7) + 0.5) / 8, Math.floor(i / w) + ((k >> 3) + 0.5) / 8, w, h);
    return Math.round((n / 64) * 255);
  });

test('every dot knows how far it is from the nearest edge', () => {
  const [w, h] = [90, 52],
    far = distances(drawn(w, h), w, h),
    edge = [];
  // The slow way: walk along the real edges in steps of a tenth of a dot, and ask each of these points.
  for (let y = 0; y < h; y += 0.1)
    for (let x = 0; x < w; x += 0.1) {
      const here = covered(x, y, w, h);
      if (here !== covered(x + 0.1, y, w, h) || here !== covered(x, y + 0.1, w, h)) edge.push([x + 0.05, y + 0.05]);
    }
  let most = 0,
    sum = 0,
    many = 0;
  for (let i = 0; i < far.length; i += 7) {
    const [x, y] = [(i % w) + 0.5, Math.floor(i / w) + 0.5],
      nearest = Math.min(...edge.map(([a, b]) => Math.hypot(a - x, b - y))) * (covered(x, y, w, h) ? -1 : 1),
      off = Math.abs(far[i] - nearest);
    most = Math.max(most, off);
    sum += off;
    many++;
  }
  assert.ok(most < 0.75 && sum / many < 0.06, `off by ${most} at the most, and by ${sum / many} on average`);
  // A picture with nothing on it has no edge anywhere.
  assert.ok(distances(new Uint8Array(60), 10, 6).every(d => d > 1e5));
});

test('the walls are as steep as loose ground can stand, and no steeper', () => {
  assert.ok(Math.abs(Math.atan(SLOPE) - Math.PI / 6) < 1e-12);
  const [w, h, km] = [240, 120, 0.8],
    ground = dig(drawn(w, h), w, h, km);
  let steepest = 0,
    walls = 0;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const z = (a, b) => ground.data[2 * (b * w + a)],
        slope = Math.hypot(z(x + 1, y) - z(x - 1, y), z(x, y + 1) - z(x, y - 1)) / 2 / km;
      if (z(x, y) < 0) steepest = Math.max(steepest, slope);
      if (z(x, y) < -0.8 && z(x, y) > -DEEPEST + 0.8 && Math.abs(slope / SLOPE - 1) < 0.08) walls++;
    }
  assert.ok(steepest < SLOPE * 1.08, `${(Math.atan(steepest) * 180) / Math.PI}°`);
  assert.ok(walls > 300);
  // Wide strokes go all the way down, narrow ones only as far as their walls let them.
  assert.equal(ground.deepest, DEEPEST);
  assert.equal(ground.low, -DEEPEST);
  const narrow = dig(drawn(w, h), w, h, 0.2);
  assert.ok(narrow.deepest < 1.8 && narrow.deepest > 0.9, `${narrow.deepest} km`);
});

test('a straight trench holds as much as a ruler and a pencil say', () => {
  // 40 dots of 1 km wide, 100 long: two walls that reach 4 km down, and a flat floor between them.
  const [w, h] = [100, 80],
    alpha = Uint8Array.from({ length: w * h }, (_, i) => (Math.floor(i / w) >= 20 && Math.floor(i / w) < 60 ? 255 : 0)),
    { km3, km2, top, data } = dig(alpha, w, h, 1),
    wall = DEEPEST / SLOPE;
  assert.equal(km2, 4000);
  assert.ok(Math.abs(km3 / (100 * (40 - wall) * DEEPEST) - 1) < 0.01, `${km3} km³`);
  // Some of it lies along the edges, higher than the ground before, and all around it is lighter at first.
  const edge = Array.from({ length: 20 }, (_, y) => data[2 * (y * w + 50)]);
  assert.ok(Math.max(...edge) > 0.9 * top && top > 0.3 && top < 0.8);
  assert.equal(data[2 * (40 * w + 50) + 1], 1);
  assert.ok(data[2 * (18 * w + 50) + 1] > 0.3 && data[2 * 50 + 1] < 0.1);
});

test('from far away it is the same ground, only with fewer dots', () => {
  const w = 37,
    h = 21,
    data = Float32Array.from({ length: 2 * w * h }, (_, i) => (i % 2 ? 1 : 3)),
    levels = smaller({ w, h, data });
  assert.deepEqual(levels.map(l => [l.w, l.h]), [[37, 21], [18, 10], [9, 5], [4, 2], [2, 1], [1, 1]]);
  for (const l of levels) assert.ok(l.data.length === 2 * l.w * l.h && l.data.every((v, i) => v === (i % 2 ? 1 : 3)));
});

test('a picture of words becomes ground', () => {
  const [w, h] = [64, 40],
    alpha = drawn(w, h),
    rgba = new Uint8ClampedArray(4 * w * h);
  alpha.forEach((a, i) => (rgba[4 * i + 3] = a));
  const { levels, top, low, deepest, km3, km2 } = dug({ rgba, w, h, dot: 2 });
  assert.deepEqual([levels[0].w, levels[0].h, levels[0].data.length], [w, h, 2 * w * h]);
  assert.ok(low === -deepest && top > 0 && km3 > 0 && km2 > 0);
  assert.deepEqual([...levels[0].data], [...dig(alpha, w, h, 2).data]);
});

/** How high the ground is at a place, in meters over the mean radius of the Moon, in one of the pieces. */
function heightAt({ w, h, data, mean }, place, lat, lon) {
  const { up, east, north } = compass(place.lat, place.lon),
    dir = compass(lat, lon).up,
    x = Math.floor((dot(dir, east) * MOON_R) / GRID.step + w / 2),
    y = Math.floor(h / 2 - (dot(dir, north) * MOON_R) / GRID.step);
  assert.ok(dot(dir, up) > 0 && x >= 0 && x < w && y >= 0 && y < h);
  return 1000 * (data[y * w + x] + mean);
}
/**
 * Craft on the ground of these places, and how high it is there, in meters: from the list of the team of the Lunar Reconnaissance Orbiter's camera, who found them
 * in its photos. Their heights come from photos too, taken from two sides, and ours from the laser.
 */
const LANDED = [
  ['tranquility', 'Apollo 11', 0.67416, 23.47314, -1926],
  ['tranquility', 'Surveyor 5', 1.4551, 23.1943, -2052],
  ['tranquility', 'Ranger 8', 2.6376, 24.7881, -2165],
  ['serenity', 'Luna 21', 25.9994, 30.4076, -2680],
  ['crises', 'Luna 23', 12.6667, 62.1511, -3668],
  ['crises', 'Luna 24', 12.7142, 62.2129, -3670],
];
test('the pieces of ground are real', async () => {
  const folder = new URL('../site/art/ground/', import.meta.url),
    dugIn = Object.keys(PLACES).filter(key => !PLACES[key].whole);
  assert.deepEqual(readdirSync(folder).sort(), dugIn.map(key => `${key}.bin`).sort());
  const ground = {};
  for (const key of dugIn) {
    const file = readFileSync(new URL(`${key}.bin`, folder));
    assert.ok(file.length < 1.25e6, `${key} takes ${file.length} bytes`);
    const g = (ground[key] = unpackHeights(new Uint8Array(gunzipSync(file))));
    // Nowhere on the Moon is it lower than 9.2 km below the mean radius, or higher than 10.8 km above it.
    assert.ok(g.low + g.mean > -9.2 && g.top + g.mean < 10.8 && g.top - g.low > 2, key);
    assert.ok(Math.abs(g.data.reduce((a, b) => a + b) / g.data.length) < 1e-3, key);
  }
  for (const [key, name, lat, lon, height] of LANDED) {
    const ours = heightAt(ground[key], PLACES[key], lat, lon);
    assert.ok(Math.abs(ours - height) < 25, `${name}: ${ours.toFixed(0)} m, not ${height}`);
  }
  // The same through the way that the page takes, with nothing in the file that isn't a piece of ground.
  const { levels, top, low } = await unpacked(readFileSync(new URL('crises.bin', folder)));
  assert.deepEqual([levels.length, levels[0].w, levels[0].h, top, low], [11, GRID.w, GRID.h, ground.crises.top, ground.crises.low]);
  assert.throws(() => unpackHeights(new Uint8Array(100)));
});
