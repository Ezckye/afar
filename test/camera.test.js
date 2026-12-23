// Moving around: the ground stays under your finger, and what you point at stays put when you zoom.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCamera } from '../site/js/camera.js';
import { DEG, add, angle, dot, len, mul, sub, unit } from '../site/js/math.js';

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
