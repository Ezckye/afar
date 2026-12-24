// Close-up maps: which tiles are asked for, and which way the ground in them leans.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BARE, MAPS, litFrom, patch, tilesInView } from '../site/js/gl/closeup.js';
import { DEG, RAD, angle, clamp } from '../site/js/math.js';

const LAND = MAPS.land,
  LEVEL = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
  point = (lon, lat) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
/** Straight above longitude 0 on the equator, `high` radii up, looking down with north at the top. */
function above(high, { sun = [1, 0, 0], ...more } = {}) {
  const zoom = 1 / Math.tan(21 * RAD),
    f = {
      right: [0, 1, 0],
      up: [0, 0, 1],
      fwd: [-1, 0, 0],
      px: { h: 900, ratio: 1 },
      view: { uLens: [zoom / 1.6, zoom], uShift: [0, 0] },
    };
  return tilesInView(LAND, f, { at: [-(1 + high) * 500, 0, 0], radius: 500, turn: LEVEL, sun }, { ours: 4096, ...more });
}
const holds = (t, lon, lat) => t.west <= lon && lon < t.west + t.wide && t.north >= lat && lat > t.north - t.wide;

test('a tile lies where NASA says it does', () => {
  // The first level that fits the ball is 10 tiles of 36 degrees by 5, counted from the top left.
  assert.deepEqual(patch(LAND, 3, 5, 1), { z: 3, x: 5, y: 1, wide: 36, west: 0, north: 54 });
  assert.equal(patch(LAND, 7, 159, 79).west + 2.25, 180);
});

test('the tiles in view cover what is below us, once each, and get finer as we come down', () => {
  let before = 0;
  for (const high of [0.6, 0.3, 0.1, 0.06, 0.02, 0.005, 0.0014]) {
    const tiles = above(high),
      level = Math.max(...tiles.map(t => t.z)),
      horizon = Math.acos(1 / (1 + high));
    for (const [lon, lat] of [
      [0.1, 0.1],
      [-high * 15, high * 12],
      [high * 20, -high * 9],
    ])
      assert.equal(tiles.filter(t => holds(t, lon, lat)).length, 1, `${high} up, at ${lon}, ${lat}`);
    for (const t of tiles) {
      const nearest = point(clamp(0, t.west, t.west + t.wide), clamp(0, t.north - t.wide, t.north));
      assert.ok(angle(nearest, [1, 0, 0]) < horizon + 0.25, 'none is far behind the horizon');
    }
    assert.ok(tiles.length <= 70);
    assert.ok(level >= before);
    before = level;
  }
  assert.equal(before, LAND.last);
});

test('what is finer than the photograph with the right colors knows where to find them', () => {
  const { known, last, at } = LAND;
  assert.match(at(known, 1, 2), /BlueMarble_NextGeneration\/default\/500m\/7\/2\/1\.jpeg$/);
  assert.match(at(known + 1, 1, 2), /Landsat_WELD\w+\/default\/2000-12-01\/31\.25m\/8\/2\/1\.jpeg$/);
  for (const [x, y] of [
    [2143, 417],
    [4, 1279],
    [2559, 0],
  ]) {
    const t = patch(LAND, last, x, y),
      by = last - known,
      from = patch(LAND, known, x >> by, y >> by);
    assert.ok(t.west >= from.west && t.north <= from.north && t.west + t.wide <= from.west + from.wide && t.north - t.wide >= from.north - from.wide);
  }
});

test('from far away our own map will do', () => assert.equal(above(3).length, 0));

test('photographs of the day are not asked for at night, nor town lights at noon', () => {
  assert.equal(above(0.1, { sun: [-1, 0, 0] }).length, 0);
  assert.ok(above(0.1, { sun: [-1, 0, 0], day: false }).length > 0);
  assert.equal(above(0.1, { day: false }).length, 0);
});

test('it can tell which side a photograph was lit from', () => {
  const n = 64,
    high = (x, y) => Math.sin(x * 0.7) * Math.cos(y * 0.5) + 0.6 * Math.sin(x * 0.31 + y * 0.43),
    climb = Float32Array.from({ length: n * n }, (_, i) => high((i % n) + 1, i / n) - high((i % n) - 1, i / n)),
    photo = by => Float32Array.from(climb, (c, i) => 120 + by * c * 20 + 30 * Math.sin(i / n / 9)),
    dots = Float32Array.from({ length: n * n }, (_, i) => 100 + ((i * 7919) % 61));
  assert.equal(litFrom(photo(1), climb, n), 1);
  assert.equal(litFrom(photo(-1), climb, n), -1);
  assert.equal(litFrom(dots, climb, n), 0);
});

test('the Moon, Mars and Mercury are lit again', () => assert.deepEqual(BARE, ['moon', 'mars', 'mercury']));
