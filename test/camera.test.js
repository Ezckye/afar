// Moving around: the ground stays under your finger, and what you point at stays put when you zoom.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crossing, makeCamera, UPS } from '../site/js/camera.js';
import { EARTH_R, bodyTurn, compass, earth } from '../site/js/astro.js';
import { DEG, add, angle, apply, cross, dot, len, mul, sub, toSky, transpose, unit } from '../site/js/math.js';

const R = 6378,
  H = 900,
  LIMITS = { dist: [R * 1.06, 1e6], fov: [0.004, 85] },
  ORIGIN = [1000, 2000, 3000];
const over = view => {
  const camera = makeCamera(
    () => ORIGIN,
    () => null,
    () => R,
  );
  camera.go({ mode: 'world', focus: 'earth', up: 'earth', fov: 42, k: 1, lon: 30, lat: 20, roll: 0, ...view }, { seconds: 0, ms: 0 });
  camera.pose(0);
  return camera;
};
/** Which spot of the ground is x and y pixels from the middle of the picture. */
function under(camera, x, y) {
  const p = camera.pose(0),
    s = (2 * Math.tan(21 / DEG)) / H,
    ray = unit(add(p.fwd, add(mul(p.right, x * s), mul(p.up, -y * s)))),
    from = sub(p.eye, ORIGIN),
    ahead = -dot(from, ray);
  return unit(add(from, mul(ray, ahead - Math.sqrt(R * R - dot(from, from) + ahead * ahead))));
}
const lookingDown = p => angle(p.fwd, sub(ORIGIN, p.eye)) * DEG;

test('from the window seat, the world goes by slowly, and at the same height', () => {
  for (const dist of [R + 400, R * 3, R * 40]) {
    const camera = over({ dist });
    for (let i = 0; i < 600; i++) camera.drift(0.1); // a minute
    const { lon, lat, dist: after } = camera.view,
      gone = lon - 30;
    assert.ok(gone > 1 && gone < 25, `${gone} degrees in a minute from ${dist} km`);
    assert.ok(Math.abs(lat - 20) < 1e-9 && after === dist);
  }
  const sky = makeCamera(() => ORIGIN, () => null, () => R);
  sky.go({ mode: 'sky', ra: 350, dec: 60, fov: 58 }, { seconds: 0, ms: 0 });
  for (let i = 0; i < 600; i++) sky.drift(0.1);
  assert.ok(sky.view.ra > 0 && sky.view.ra < 60 && sky.view.dec === 60, `${sky.view.ra}`); // all the way around is 360
});

test('from far away it looks straight at the world', () => {
  assert.ok(lookingDown(over({ dist: R * 3 }).pose(0)) < 1e-6);
});

test('coming down, the horizon comes into view, and stays level', () => {
  const camera = over({ dist: R * 3, roll: -14 }),
    seen = [];
  for (let i = 0; i < 60; i++) {
    camera.zoom(0.9, LIMITS);
    seen.push(lookingDown(camera.pose(0)));
  }
  assert.ok(seen.every((d, i) => !i || d >= seen[i - 1] - 1e-6), 'it only ever looks farther up');
  const p = camera.pose(0),
    horizon = Math.asin(R / len(sub(p.eye, ORIGIN))) * DEG;
  assert.ok(Math.abs(len(sub(p.eye, ORIGIN)) / R - 1.06) < 1e-9, 'it stops where it should');
  assert.ok(horizon - seen.at(-1) > 5 && horizon - seen.at(-1) < 21, 'the horizon is in the upper half of the picture');
  assert.ok(Math.abs(dot(p.right, unit(sub(p.eye, ORIGIN)))) < 1e-9, 'and level');
});

test('close by, the ground stays under your finger', () => {
  for (const dist of [1.08, 1.2, 1.35]) {
    const camera = over({ dist: R * dist, turn: 70 }),
      grabbed = under(camera, 150, 60),
      pixel = ((dist - 1) * 2 * Math.tan(21 / DEG)) / H; // what one covers right below us, in radii
    camera.drag(40, 30, H, { x: 190, y: 90 });
    assert.ok(angle(grabbed, under(camera, 190, 90)) < pixel, `at ${dist} radii`);
  }
});

test('zooming keeps the ground under the mouse', () => {
  const camera = over({ dist: R * 1.5 }),
    at = { x: 180, y: 90, h: H },
    aimed = under(camera, at.x, at.y);
  for (let i = 0; i < 12; i++) camera.zoom(0.9, LIMITS, at);
  assert.ok(angle(aimed, under(camera, at.x, at.y)) * DEG < 0.3);
});

test('looking around works close to the ground only, and a flight takes off from there without a jump', () => {
  assert.equal(over({ dist: R * 3 }).lean(50, 50), false);
  const camera = over({ dist: R * 1.1 });
  assert.equal(camera.lean(100, -60), true);
  const before = camera.pose(0);
  camera.go({ dist: R * 4, lon: 80 }, { seconds: 3, now: 0, ms: 0 });
  const after = camera.pose(0, 1);
  assert.ok(angle(before.fwd, after.fwd) < 1e-3 && angle(before.up, after.up) < 1e-3);
  assert.ok(lookingDown(camera.pose(0, 3000)) < 1e-6, 'it ends looking straight at the world again');
});

/** Mars, turning. `spot` is the ground right below us. */
const NOW = Date.parse('2026-12-23T03:00Z'),
  HOUR = 36e5;
const overMars = view => {
  const camera = makeCamera(
    () => ORIGIN,
    () => null,
    () => R,
    bodyTurn,
  );
  camera.pose(NOW);
  camera.go({ mode: 'world', focus: 'mars', up: 'sun', fov: 42, k: 1, lon: 30, lat: 20, roll: 0, ...view }, { seconds: 0, ms: NOW });
  camera.pose(NOW);
  return camera;
};
const below = (camera, ms) => apply(transpose(bodyTurn('mars', ms)), unit(sub(camera.pose(ms).eye, ORIGIN)));

test('low over a world we turn with it, and from farther away we watch it turn', () => {
  const low = overMars({ dist: R * 1.3 }),
    spot = below(low, NOW);
  for (let h = 1; h <= 12; h++) assert.ok(angle(spot, below(low, NOW + h * HOUR)) < 1e-6, `after ${h} hours`);
  const far = overMars({ dist: R * 4 }),
    from = unit(sub(far.pose(NOW).eye, ORIGIN));
  assert.ok(angle(from, unit(sub(far.pose(NOW + 6 * HOUR).eye, ORIGIN))) < 1e-9);
});

test('turning with a world does not tip the picture over', () => {
  const camera = overMars({ dist: R * 1.2 }),
    before = camera.pose(NOW),
    after = camera.pose(NOW + 1);
  assert.equal(camera.view.up, 'mars');
  for (const axis of ['fwd', 'right', 'up']) assert.ok(angle(before[axis], after[axis]) < 1e-5, axis);
  assert.ok(Math.abs(dot(UPS.mars, bodyTurn('mars', NOW).map(row => row[2])) - 1) < 1e-6);
});

test('a place we fly to ends up in the middle of the picture, even next to a pole', () => {
  for (const [lat, lon, turn] of [
    [-4.6, 137.4, 0],
    [68.2, -125.7, 0],
    [87.3, 55, 0],
    [-83.9, 160, 180],
    [-89.7, 129.8, 180],
  ])
    for (const dist of [R * 1.1, R * 1.4, R * 3]) {
      const camera = overMars({}),
        up = apply(bodyTurn('mars', NOW), compass(lat, lon).up);
      camera.go({ focus: 'mars', up: 'mars', dist, turn }, { seconds: 0, ms: NOW, onto: up });
      const { eye, fwd } = camera.pose(NOW),
        toward = unit(sub(add(ORIGIN, mul(up, R)), eye));
      assert.ok(angle(toward, fwd) * DEG < 1, `${lat}, ${lon} from ${dist / R} radii`);
    }
});

test('a flight between worlds starts and ends where it should, and never rushes', () => {
  for (const [a, b, gap] of [
    [7832, 445983, 421800], // from Io to Jupiter
    [445983, 7832, 421800],
    [48, 11071, 9e8], // from Phobos to Titan
    [1e4, 1e4, 1e3], // so close that there is no need to back off
  ]) {
    const way = crossing(a, b, gap),
      ends = [way.at(0), way.at(1)];
    assert.ok(Math.abs(ends[0].dist / a - 1) < 1e-9 && Math.abs(ends[1].dist / b - 1) < 1e-9);
    assert.ok(Math.abs(ends[0].done) < 1e-12 && Math.abs(ends[1].left) < 1e-12);
    let last = ends[0];
    for (let i = 1; i <= 400; i++) {
      const now = way.at(i / 400),
        pace = way.long / 400;
      assert.ok(now.done >= last.done - 1e-12 && Math.abs(now.done + now.left - 1) < 1e-9, 'it slides one way only');
      assert.ok(Math.abs(Math.log(now.dist / last.dist)) < 1.5 * pace, 'it backs off and comes down evenly');
      assert.ok(((now.done - last.done) * gap) / Math.max(now.dist, last.dist) < 1.5 * pace, 'the picture never slides by faster than that');
      last = now;
    }
  }
});

test('two orders at almost the same moment make one flight', () => {
  // A page that is left sends the camera home, and the next one sends it on from there. While time runs fast, the world is on its way around the Sun,
  // and the flight has to go along with it from the start.
  const watch = orders => {
    const camera = makeCamera((focus, ms) => [ms, 0, 0], () => null, () => R); // a thousand km in every second
    camera.go({ mode: 'world', focus: 'earth', up: 'earth', fov: 42, k: 1, lon: 30, lat: 20, roll: 0, dist: R * 3 }, { seconds: 0, ms: 0 });
    camera.pose(0);
    for (const [next, now] of orders) camera.go(next, { seconds: 2, now, ms: 0 });
    return Array.from({ length: 23 }, (_, i) => camera.pose(i * 100, 1000 + i * 100));
  };
  const there = { lon: 90, lat: -10, dist: R * 2 },
    one = watch([[there, 1000]]),
    two = watch([[{ lon: -60, lat: 40, dist: R * 8 }, 990], [there, 1000]]);
  one.forEach((p, i) => {
    assert.ok(len(sub(p.eye, two[i].eye)) < 1, `${i / 10} s after it began, the two are ${len(sub(p.eye, two[i].eye))} km apart`);
    assert.ok(angle(p.fwd, two[i].fwd) < 1e-3);
    assert.ok(len(sub(p.eye, [i * 100, 0, 0])) > R * 1.5, 'and it never leads through the world');
  });
});

test('someone who watches a rocket stands on the ground, and not where the last one stood', () => {
  const camera = makeCamera(
      () => ORIGIN,
      () => ({ lat: 31.2, lon: 121.5 }),
      () => R,
    ),
    ms = Date.parse('2026-12-24T09:00Z'),
    up = () => len(sub(camera.pose(ms).eye, earth(ms))) - EARTH_R;
  camera.go({ mode: 'ground', place: { lat: 28.4, lon: -80.6 }, high: 0.003, az: 90, alt: 5, fov: 46 }, { seconds: 0, ms });
  assert.ok(Math.abs(up() - 0.003) < 1e-4, `${up()} km above the ground`);
  camera.go({ mode: 'sky', ra: 80, dec: 5, fov: 60 }, { seconds: 0, ms });
  camera.go({ mode: 'ground', az: 90, alt: 5 }, { seconds: 0, ms });
  assert.equal(camera.view.high, null);
  assert.equal(camera.view.place, null);
});

test('a photo that hangs in the sky stays upright, however somebody moves around it', () => {
  const { pose, view, ...camera } = makeCamera(
      () => ORIGIN,
      () => null,
      () => R,
    ),
    ahead = unit([0.4, -0.5, 0.75]),
    held = unit(cross(cross(ahead, unit([0.3, 0.9, 0.1])), ahead)), // the top of the photo, far from north
    level = why => {
      const p = pose(0);
      assert.ok(Math.abs(dot(p.right, held)) < 1e-6, `it leans after ${why}`);
      assert.ok(dot(p.up, held) > 0, `it is upside down after ${why}`);
    };
  camera.go({ mode: 'sky', ...toSky(ahead), fov: 60, held }, { seconds: 0, ms: 0 });
  level('hanging it up');
  assert.ok(angle(pose(0).fwd, ahead) < 1e-6);
  for (const [dx, dy] of [[200, 0], [0, -300], [-500, 240]]) {
    camera.drag(dx, dy, H);
    level(`pulling it by ${dx}, ${dy}`);
  }
  // What is under the mouse stays there while it comes closer.
  const at = { x: 260, y: -180, h: H },
    ray = p => {
      const s = (2 * Math.tan((p.fov / 2) * (p.fov > 4 ? 1 / DEG : 1))) / H;
      return unit(add(p.fwd, add(mul(p.right, at.x * s), mul(p.up, -at.y * s))));
    },
    before = ray(pose(0));
  for (let i = 0; i < 10; i++) camera.zoom(0.93, LIMITS, at);
  level('coming closer');
  assert.ok(angle(ray(pose(0)), before) * DEG < 2.5, `it slipped by ${angle(ray(pose(0)), before) * DEG} degrees`);
  // And the next page in the sky has north at the top again.
  camera.go({ mode: 'sky', ra: 30, dec: 10, fov: 60 }, { seconds: 0, ms: 0 });
  assert.ok(Math.abs(pose(0).right[2]) < 1e-6);
});
