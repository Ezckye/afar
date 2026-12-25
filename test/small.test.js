// The small worlds: the list and its files, where they are and how they turn, what it is like to stand on them, the row, and the way low over their hills.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { SHAPED, axisOf, dayOf, escapeFrom, fallOf, leap, longest, massOf, placeOf, pullOf, readSmall, rideOf, rowOf, turnOf, weightOn, yearOf } from '../site/js/small.js';
import { brightWay, groundOf } from '../site/js/hills.js';
import { goodLight } from '../site/js/daylight.js';
import { pushOff } from '../site/js/jump.js';
import { makeCamera, standing } from '../site/js/camera.js';
import { STRIDE, fileOf, openModel, shapeOf } from '../site/js/model.js';
import { MOONS } from '../site/js/moons.js';
import { DAY, planet } from '../site/js/astro.js';
import { DEG, RAD, TAU, angle, cross, dot, fromSky, len, mul, sub, unit } from '../site/js/math.js';
import { outlineOf, scaleDrawing } from '../site/js/app/cards/scale.js';
import * as texts from '../site/js/about/small.js';

const file = name => new URL(`../site/${name}`, import.meta.url),
  list = JSON.parse(readFileSync(file('data/small.json'))),
  all = readSmall(list),
  worlds = [...all.values()],
  NOW = Date.parse('2026-12-24T00:00Z'),
  near = (a, b, off, what = '') => assert.ok(Math.abs(a - b) <= off, `${what} ${a} is not within ${off} of ${b}`),
  /** A shape as it comes out of a file, from corners as [x, y, z] of at most 1 and triangles. */
  packed = (points, index) => {
    const corners = new ArrayBuffer(points.length * STRIDE),
      shorts = new Int16Array(corners);
    points.forEach((p, i) => p.forEach((v, k) => (shorts[(i * STRIDE) / 2 + k] = Math.round(v * 32767))));
    return { corners, index: Uint32Array.from(index) };
  },
  /** A ball that has been pulled out to all sides as `shape` says, with a triangle for every few degrees. */
  lump = shape => {
    const [around, down] = [96, 48],
      points = [],
      index = [];
    for (let j = 0; j <= down; j++)
      for (let i = 0; i < around; i++) {
        const d = fromSky((i / around) * 360, 90 - (j / down) * 180);
        points.push(mul(d, shape(d)));
      }
    for (let j = 0; j < down; j++)
      for (let i = 0; i < around; i++) {
        const [a, b] = [j * around + i, j * around + ((i + 1) % around)];
        index.push(a, a + around, b, b, a + around, b + around);
      }
    return packed(points, index);
  },
  /** How far out the skin of an ellipsoid is, on the side d. */
  egg = (x, y, z) => d => 1 / Math.hypot(d[0] / x, d[1] / y, d[2] / z);

test('every small world has its files, its words and its place in the row', () => {
  assert.ok(worlds.length === list.worlds.length && worlds.length > 60);
  for (const w of worlds) {
    assert.ok(existsSync(file(fileOf(w.key))), w.key);
    assert.ok(['near', 'belt', 'comet', 'moon', 'far', 'with'].includes(w.kind), w.key);
    assert.ok(w.size.every(v => v > 0) && w.r > 0 && w.long > w.r, w.key);
    assert.ok(w.kind !== 'moon' || w.of, w.key);
    assert.ok(w.kind !== 'with' || all.has(w.beside), w.key);
    near(w.long / Math.max(...(w.sides ?? w.size)), 1, 0.05, w.key);
    assert.ok(w.line.length > 20 && w.line.length % 2 === 0 && Math.min(...w.line.filter((_, i) => i % 2)) === 0, w.key);
    const [line, text] = texts.STORY[w.key];
    assert.ok(line.length <= 62, `${w.key}: ${line.length} characters are too many for the picture`);
    for (const t of [line, text]) assert.match(t, /^[\p{Lu}\d“].*[.”]$/u, w.key);
    assert.ok(texts.KNOWN[texts.SEEN[w.key] ?? 'visit'], w.key);
    assert.equal(!!w.names?.length, !!texts.NAMES[w.key], w.key);
    for (const [name, lon, lat, wide, code] of w.names ?? []) assert.ok(name && Math.abs(lat) <= 90 && Math.abs(lon) <= 360 && wide >= 0 && (code === 'AA' || texts.WORDS[code]), `${w.key} ${name}`);
  }
  for (const key of [...Object.keys(texts.STORY), ...Object.keys(texts.MADE), ...Object.keys(texts.SEEN), ...Object.keys(texts.NAMES)]) assert.ok(all.has(key), key);
  // Those next to each other in the row are of about the same size.
  const sizes = worlds.map(w => w.r);
  assert.deepEqual(sizes, [...sizes].sort((a, b) => a - b));
});

test('the places with a story are really there', () => {
  let n = 0;
  for (const [key, told] of Object.entries(texts.PLACES))
    for (const [name, text] of Object.entries(told)) {
      assert.ok(
        all.get(key).names.some(p => p[0] === name),
        `${name} is not on ${key}`,
      );
      assert.match(text, /^[\p{Lu}\d“].*[.”]$/u, name);
      n++;
    }
  assert.ok(n > 90);
});

test('the other pages know which of them have a shape, and lead to the right one', () => {
  const { rocks, comets, moons } = SHAPED,
    numbered = worlds.filter(w => w.number);
  assert.ok(numbered.length > 30);
  for (const w of numbered) assert.equal(rocks[w.number], w.key);
  for (const [who, key] of Object.entries(rocks)) assert.ok(all.has(key) && (!/^\d+$/.test(who) || all.get(key).number === +who), key);
  assert.deepEqual(Object.values(comets).sort(), worlds.filter(w => w.kind === 'comet').map(w => w.key).sort());
  assert.deepEqual(Object.values(moons).flat().sort(), worlds.filter(w => w.of).map(w => w.key).sort());
  for (const [of, keys] of Object.entries(moons)) for (const key of keys) assert.equal(all.get(key).of, of);
});

test('each is where it should be, and turns as it should', () => {
  for (const w of worlds) {
    const turn = turnOf(w, NOW),
      [x, y, z] = [0, 1, 2].map(k => turn.map(row => row[k]));
    for (const axis of [x, y, z]) near(len(axis), 1, 1e-4, w.key);
    assert.ok(angle(cross(x, y), z) < 1e-3, `${w.key} is not turned inside out`);
    if (w.turn.wobble) continue;
    // After one of its days it looks the same again. Moons that wobble a little do so only nearly.
    const later = turnOf(w, NOW + dayOf(w));
    assert.ok(angle(x, later.map(row => row[0])) * DEG < (w.of ? 3 : 0.5), `${w.key}: ${angle(x, later.map(row => row[0])) * DEG}`);
    assert.ok(angle(axisOf(w, NOW), z) * DEG < 0.5, w.key);
  }
  const hours = key => dayOf(all.get(key)) / 36e5,
    years = key => yearOf(all.get(key)) / DAY / 365.25,
    away = (key, ms = NOW) => len(sub(placeOf(all, all.get(key), ms), all.get(key).of ? planet(all.get(key).of, ms) : placeOf(all, all.get(all.get(key).beside), ms)));
  near(hours('eros'), 5.27, 0.01);
  near(hours('ceres'), 9.074, 0.01);
  near(hours('vesta'), 5.342, 0.01);
  near(hours('ky26'), 5.35 / 60, 0.01); // five minutes
  near(years('halley'), 75.5, 1.5);
  near(years('67p'), 6.43, 0.05);
  near(years('ceres'), 4.6, 0.03);
  near(years('arrokoth'), 293, 6);
  near(away('phobos'), 9376, 160);
  near(away('dimorphos'), 1.17, 0.05);
  near(away('amalthea'), 181366, 1000);
  // A moon shows the same side to its planet all the way around.
  for (const w of worlds.filter(w => w.of && (w.turn.held || MOONS[w.key])))
    for (const share of [0, 0.3, 0.7]) {
      const ms = NOW + share * yearOf(w),
        home = unit(sub(planet(w.of, ms), placeOf(all, w, ms)));
      assert.ok(angle(home, turnOf(w, ms).map(row => row[0])) * DEG < 9, `${w.key}: ${angle(home, turnOf(w, ms).map(row => row[0])) * DEG}`);
    }
});

test('what it is like to stand there', () => {
  // Known from the craft that went around them.
  const of = key => all.get(key);
  near(pullOf(of('ceres')).pull, 0.28, 0.015);
  near(escapeFrom(of('ceres')), 510, 12);
  near(pullOf(of('vesta')).pull, 0.25, 0.02);
  near(escapeFrom(of('vesta')), 360, 12);
  near(escapeFrom(of('bennu')), 0.2, 0.02);
  near(pullOf(of('phobos')).pull, 0.0057, 0.0006);
  // On something like the Earth, the jump takes us up by 40 centimeters and down again.
  const home = { r: 6371, size: [12742, 12742, 12742], mass: 5.972e24, turn: { pace: TAU }, path: { pace: 1 } },
    jump = leap(home);
  near(jump.high, 0.4, 0.002);
  near(jump.seconds, 2 * Math.sqrt(2 * 0.4 / 9.82), 0.002);
  near(fallOf(home), Math.sqrt(3 / 9.82), 0.002);
  near(weightOn(home), 70, 0.2);
  for (const w of worlds) {
    const up = leap(w),
      out = escapeFrom(w);
    assert.equal(up === null, out <= pushOff(0.4, pullOf(w).pull), `${w.key}: whoever jumps faster than ${out} m/s never comes back`);
    if (up) assert.ok(up.high > 5 && up.seconds > 10, w.key);
    assert.ok(massOf(w).mass > 0 && fallOf(w) > 0 && weightOn(w) < 70, w.key);
  }
});

test('in the row nobody touches anybody, and the ride along it stops at each', () => {
  const spots = rowOf(all),
    ride = rideOf(spots, 3.9),
    keys = [...spots.keys()];
  let end = -Infinity,
    far = 0;
  for (const [key, { at, half }] of spots) {
    assert.ok(at - half > end, key);
    end = at + half;
    assert.ok(ride.before(key) > far, key);
    far = ride.before(key);
    assert.ok(far >= half * 3.9 - 1e-9, `${key} fits into the picture`);
    near(ride.middle(far), at, 1e-6 * Math.max(1, at), key);
  }
  near(ride.along(0) / ride.before(keys[0]), 1, 1e-6);
  near(ride.along(1) / ride.before(keys.at(-1)), 1, 1e-6);
  let last = ride.along(0),
    pace = null;
  for (let i = 1; i <= 600; i++) {
    const now = ride.along(i / 600),
      step = Math.log(now / last);
    assert.ok(step > 0, 'it never goes back');
    if (pace !== null) assert.ok(Math.abs(step - pace) < 0.025, `no jolts, at ${i}`);
    [last, pace] = [now, step];
  }
});

test('the ground of a ball, and of something long', () => {
  const ball = groundOf(lump(() => 1));
  near(ball.reach, 1, 0.01);
  for (const [lon, lat] of [[0, 0], [77, 40], [200, -60], [310, 89]]) {
    const d = fromSky(lon, lat);
    near(ball.above(d), 1, 0.01, `${lon}, ${lat}`);
    const { far, up } = ball.hit(mul(d, 3), mul(d, -1));
    near(far, 2, 0.01);
    assert.ok(angle(up, d) * DEG < 4);
  }
  assert.equal(ball.hit([3, 0, 0], [0, 1, 0]), null);
  assert.equal(ball.hit([3, 0, 0], [-1, 0, 0], 1.5), null, 'nothing that close');
  // Seen from where the Sun is, it is brightest. From the side it is less than half as bright, and from behind dark.
  const full = ball.glow([1, 0, 0], [1, 0, 0]);
  assert.ok(ball.glow([1, 0, 0], [0, 1, 0]) < full / 2 && ball.glow([1, 0, 0], [-1, 0, 0]) < full * 1e-3);
  const long = groundOf(lump(egg(1, 0.4, 0.3)));
  near(long.above([1, 0, 0]), 1, 0.05);
  assert.ok(long.above([0, 1, 0]) < 0.47 && long.above([0, 1, 0]) >= 0.4);
  assert.ok(long.above([0, 0, 1]) < 0.37 && long.above([0, 0, 1]) >= 0.29);
  assert.ok(long.glow([0, 1, 0], [0, 1, 0]) > long.glow([1, 0, 0], [1, 0, 0]) * 1.5, 'it is brighter from its long side');
});

test('a low flight goes where the light is good', () => {
  for (const axes of [[1, 1, 1], [1, 0.4, 0.3], [0.8, 1, 0.7]]) {
    const ground = groundOf(lump(egg(...axes)));
    for (const [lon, lat] of [[0, 0], [120, 35], [250, -50]]) {
      const sun = fromSky(lon, lat),
        way = brightWay(ground, sun),
        // How high the Sun stands over the ground of that ellipsoid, all along the way. It goes around with us.
        high = Array.from({ length: 24 }, (_, i) => i * 15).map(at => {
          const up = unit(fromSky(at, way.lat).map((v, k) => v / axes[k] ** 2));
          return Math.asin(dot(up, fromSky(lon + at - way.lon, lat))) * DEG;
        });
      assert.ok(Math.abs(way.lat) <= 60 && way.score > 20, `${way.score} of 24`);
      assert.ok(Math.min(...high) > 8 && Math.max(...high) < 65, `neither low nor overhead: ${high.map(Math.round)}`);
    }
  }
});

test('low over a slope the horizon is level, and at the same height in the picture all the way', () => {
  // A small world that is twice as long as it is wide, seen from above one of its slopes.
  const R = 10,
    shape = egg(1, 0.5, 0.5),
    ground = groundOf(lump(shape)),
    axes = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] },
    camera = makeCamera(
      () => [0, 0, 0],
      () => null,
      (_, out) => R * ground.above(out),
      null,
      () => axes,
      () => 70 * RAD,
    ),
    low = { mode: 'world', focus: 'rock', up: 'rock', fov: 50, k: 1, aside: 1, lon: 35, lat: 0, turn: -90 },
    out = fromSky(35, 0),
    high = d => R * ground.above(d);
  camera.go({ ...low, dist: high(out) * 1.12, skim: true }, { seconds: 0, ms: 0 });
  const p = camera.pose(0),
    slope = unit(sub([out[0] / 1, out[1] / 0.25, 0], [0, 0, 0])); // straight away from the ground of this ellipsoid
  assert.ok(Math.abs(dot(p.right, slope)) < 0.09, `level to within 5 degrees, not ${Math.asin(dot(p.right, slope)) * DEG}`);
  near(angle(p.fwd, mul(slope, -1)) * DEG, 59, 5, 'the horizon is 11 degrees above the middle');
  // Whatever comes next is seen the usual way again.
  camera.go({ dist: high(out) * 1.12 }, { seconds: 0, ms: 0 });
  assert.equal(camera.view.skim, false);
  camera.go({ ...low, dist: R * 6, skim: true }, { seconds: 0, ms: 0 });
  assert.ok(angle(camera.pose(0).fwd, mul(out, -1)) * DEG < 1e-3, 'and from far away we look straight at it');
});

test('something large on a city stands in good light', () => {
  for (const place of [{ lat: 31.2, lon: 121.5 }, { lat: -33.9, lon: 151.2 }, { lat: 69.6, lon: 18.9 }, { lat: 0, lon: -78 }, { lat: -89, lon: 0 }]) {
    const { ms, lon } = goodLight(place, NOW),
      { site, east, up } = standing(place, ms),
      sun = unit(mul(site, -1)),
      high = Math.asin(dot(sun, up)) * DEG;
    assert.ok(ms >= NOW && ms < NOW + 200 * DAY);
    assert.ok(high > 11 && high < 43, `${place.lat}: ${high}`);
    assert.ok(dot(sun, east) < 0, 'it is afternoon');
    assert.ok(Math.abs(lon) <= 180, `${lon}`);
  }
});

test('the drawing of how large each is', () => {
  for (const w of worlds) {
    const { svg, names } = scaleDrawing(w.long * 1000, w.long * 1000, outlineOf(w.line), w.name);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/, w.key);
    assert.match(names, /^.{4,}$/, w.key);
  }
});

test('every shape can be unpacked, and is as large as the list says', async () => {
  for (const w of worlds) {
    const bytes = new Uint8Array(readFileSync(file(fileOf(w.key)))),
      { head, piece } = await openModel({ part: async (from, to) => bytes.subarray(from, to) });
    assert.ok(head.shapes.length === 2 && head.shapes[0].triangles <= 5000 && head.shapes[1].triangles >= head.shapes[0].triangles, w.key);
    near(head.radius / w.row.radius, 1, 0.03, w.key);
    const { corners, index } = await shapeOf(head.shapes[0], await piece(head.shapes[0].at));
    assert.equal(corners.byteLength, head.shapes[0].n * STRIDE, w.key);
    assert.equal(index.length, head.shapes[0].triangles * 3, w.key);
  }
});
