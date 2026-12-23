// Flying up to a spacecraft: the way there, how it is turned, its model, and what there is to say about it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeCamera } from '../site/js/camera.js';
import { CLOSE, jointRows, pointing, sunlightAt, upright } from '../site/js/attitude.js';
import { STRIDE, openModel, shapeOf } from '../site/js/model.js';
import { UP_CLOSE } from '../site/js/about/beside.js';
import { DEG, add, angle, apply, cross, dot, len, mul, sub, transpose, unit } from '../site/js/math.js';

const close = (a, b, by = 1e-9) => Math.abs(a - b) < by;
/** Fly over the Earth, 420 km up, at a place on the orbit given in degrees. */
const orbiting = degrees => {
  const a = degrees / DEG,
    lean = 51.6 / DEG,
    up = [Math.cos(a), Math.sin(a) * Math.cos(lean), Math.sin(a) * Math.sin(lean)],
    along = [-Math.sin(a), Math.cos(a) * Math.cos(lean), Math.cos(a) * Math.sin(lean)];
  return { up, along, from: mul(up, 6790) };
};
const SUN = unit([0.3, -0.7, -0.35]);

test('a craft is turned, never bent or mirrored', () => {
  const turns = [pointing([1, 2, 3], [0, 0, 1]), upright([1, 2, 3], [0, 1, 0])];
  for (const id of Object.keys(CLOSE)) for (let d = 0; d < 360; d += 30) turns.push(CLOSE[id].turn({ ...orbiting(d), sun: SUN, ms: 0 }));
  for (const turn of turns) {
    const [x, y, z] = transpose(turn);
    for (const v of [x, y, z]) assert.ok(close(len(v), 1));
    assert.ok(len(sub(cross(x, y), z)) < 1e-9);
  }
  const { up, along } = orbiting(70),
    [x, , z] = transpose(CLOSE[25544].turn({ up, along }));
  assert.ok(dot(x, along) > 0.999 && dot(z, up) > 0.999, 'the Station flies level');
});

test('sunlight turns red at the edge of the Earth, and then it is gone', () => {
  assert.deepEqual(sunlightAt([7000, 0, 0], [1, 0, 0]), [1, 1, 1]);
  assert.deepEqual(sunlightAt([-7000, 1000, 0], [1, 0, 0]), [0, 0, 0]);
  let last = [1, 1, 1],
    reddest = 0;
  for (let high = 200; high > -60; high--) {
    const light = sunlightAt([-2300, 6371 + high, 0], [1, 0, 0]);
    assert.ok(light[0] >= light[1] && light[1] >= light[2], `${high} km up`);
    light.forEach((v, i) => assert.ok(v <= last[i] + 1e-9 && last[i] - v < 0.2, `${high} km up`));
    reddest = Math.max(reddest, light[0] - light[2]);
    last = light;
  }
  assert.ok(last[0] === 0 && reddest > 0.3);
});

/** Everything we have a model of, opened the way the page does it. */
const MODELS = await Promise.all(
  Object.entries(CLOSE).map(async ([id, craft]) => {
    const file = readFileSync(new URL(`../site/models/${craft.model}.bin`, import.meta.url)),
      opened = openModel(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
    return { id, craft, bytes: file.length, head: opened.head, ...(await shapeOf(opened)) };
  }),
);
test('the models arrive whole', () => {
  for (const { id, bytes, head, corners, index } of MODELS) {
    assert.ok(bytes < 8e6, `${id} is not too much to download`);
    assert.equal(corners.byteLength, head.n * STRIDE);
    assert.equal(index.length, head.triangles * 3);
    assert.ok(index.every(i => i < head.n));
    assert.equal(
      head.parts.reduce((sum, p) => sum + p.count, 0),
      index.length,
    );
    const joints = new Uint8Array(corners);
    for (let i = 0; i < head.n; i++) assert.ok(joints[i * STRIDE + 6] <= head.joints.length);
    assert.ok(CLOSE[id].far > head.radius, 'we stop outside of it');
  }
});

/** The way the large flat faces of a joint look when it is at rest: the direction that most of its surface is at right angles to. */
function flatSide({ head, corners, index }, name) {
  const j = head.joints.findIndex(j => j.name === name) + 1,
    shorts = new Int16Array(corners),
    bytes = new Uint8Array(corners),
    at = i => [0, 1, 2].map(k => shorts[(i * STRIDE) / 2 + k]),
    sum = [0, 1, 2].map(() => [0, 0, 0]);
  assert.ok(j, `${name} is in the file`);
  for (let t = 0; t < index.length; t += 3) {
    if (bytes[index[t] * STRIDE + 6] !== j) continue;
    const [a, b, c] = [at(index[t]), at(index[t + 1]), at(index[t + 2])],
      n = cross(sub(b, a), sub(c, a)),
      size = len(n);
    if (size) for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) sum[r][k] += (n[r] * n[k]) / size;
  }
  let v = unit([1, 1.1, 0.9]);
  for (let i = 0; i < 60; i++) v = unit(apply(sum, v));
  return v;
}
test('the Station turns its wings to the Sun, and its radiators edge-on', () => {
  const station = MODELS.find(m => m.id === '25544'),
    wings = ['1A', '1B', '2A', '2B', '3A', '3B', '4A', '4B'].map(name => [name, flatSide(station, name)]),
    radiators = ['portRadiator', 'starboardRadiator'].map(name => [name, flatSide(station, name)]);
  for (let d = 0; d < 360; d += 15) {
    const turn = CLOSE[25544].turn(orbiting(d)),
      rows = jointRows(station.head, station.craft, SUN, turn),
      sun = apply(transpose(turn), SUN),
      turned = (name, v) => {
        const j = (station.head.joints.findIndex(j => j.name === name) + 1) * 12;
        return [0, 4, 8].map(i => rows[j + i] * v[0] + rows[j + i + 1] * v[1] + rows[j + i + 2] * v[2]);
      };
    for (const [name, side] of wings) assert.ok(Math.abs(dot(turned(name, side), sun)) > 0.995, `${name} at ${d} degrees`);
    const overhead = Math.abs(Math.atan2(sun[0], Math.abs(sun[2]))) * DEG < 10; // then they swing across
    if (!overhead) for (const [name, side] of radiators) assert.ok(Math.abs(dot(turned(name, side), sun)) < 0.05, `${name} at ${d} degrees`);
  }
});
test('a joint turns around its own middle, and hangs on to the one before it', () => {
  for (const { id, head, craft } of MODELS) {
    const turn = craft.turn({ ...orbiting(40), sun: SUN, ms: 0 }),
      rows = jointRows(head, craft, SUN, turn),
      move = (j, p) => [0, 4, 8].map(i => rows[j * 12 + i] * p[0] + rows[j * 12 + i + 1] * p[1] + rows[j * 12 + i + 2] * p[2] + rows[j * 12 + i + 3]);
    assert.equal(rows.length, (head.joints.length + 1) * 12);
    head.joints.forEach(({ name, on, at }, i) => {
      assert.ok(on <= i, 'parents come first');
      assert.ok(len(sub(move(i + 1, at), move(on, at))) < 1e-3, `${id} ${name}`);
    });
  }
});

/** Whole sentences, typed properly. */
const reads = (text, whose) => {
  assert.match(text, /^[“\d\p{Lu}].*[.”]$/su, `${whose}: ${text}`);
  assert.doesNotMatch(text, /undefined|null|NaN|[—'"]| {2}|\.\./, `${whose}: ${text}`);
};
test('there is something to say about every craft and every part, and each part is where it says', () => {
  assert.deepEqual(Object.keys(UP_CLOSE).sort(), Object.keys(CLOSE).sort());
  for (const { id, head } of MODELS) {
    const { text, facts, model, parts } = UP_CLOSE[id];
    assert.ok(text.length && facts.length);
    for (const t of [...text, model]) reads(t, id);
    for (const [key, p] of Object.entries(parts)) {
      assert.ok(p.name && p.text.length && p.what, key);
      for (const t of p.text) reads(t, key);
      assert.match(p.what, /^\p{Lu}.*[^.]$/u, key);
      for (const [label, value] of p.facts) assert.ok(label && value, key);
      assert.ok(p.size > 0.5 && p.size < head.radius && p.rank < 10, key);
      assert.ok(p.from === null || Math.abs(p.from[1]) < 80, key);
      if (p.on) assert.ok(head.joints.some(j => j.name === p.on), `${key} hangs on something that is there`);
      p.at.forEach((v, i) => assert.ok(v > head.low[i] - 1 && v < head.high[i] + 1, `${key} is somewhere on it`));
    }
  }
});

test('the way to a craft leads straight at it, and on the way back the Earth is never out of the picture', () => {
  const EARTH = [1000, 2000, 3000],
    spots = { earth: EARTH, 'by/1': add(EARTH, orbiting(30).from) },
    [x, y, z] = transpose(upright(orbiting(30).up, orbiting(30).along)),
    camera = makeCamera(
      focus => spots[focus],
      () => null,
      focus => (focus === 'earth' ? 6378 : 0),
      null,
      () => ({ x, y, z }),
    ),
    beside = { focus: 'by/1', up: 'by/1', dist: 0.15, lon: 34, lat: 17 },
    onView = (now, focus) => {
      const { eye, fwd } = camera.pose(0, now),
        away = len(sub(eye, EARTH)),
        edge = (angle(fwd, sub(EARTH, eye)) - Math.asin(6378 / away)) * DEG; // how far off the middle the Earth begins
      return { off: angle(fwd, sub(spots[focus], eye)) * DEG, high: away - 6378, edge };
    };
  for (const [lon, lat, dist] of [
    [60, 40, 25500],
    [10, -20, 13000],
    [-30, 60, 40000],
  ]) {
    const home = { mode: 'world', focus: 'earth', up: 'earth', dist, lon, lat, k: 1, roll: 0 };
    camera.go(home, { seconds: 0, now: 0, ms: 0 });
    camera.go(beside, { seconds: 6, now: 0, ms: 0 });
    let last = onView(0, 'by/1').off;
    for (let ms = 100; ms <= 9000; ms += 100) {
      const { off, high } = onView(ms, 'by/1');
      assert.ok(off < last + 0.5 && high > 100, `${ms} ms on the way there, ${off} degrees off, ${high} km up`);
      last = off;
    }
    assert.ok(last < 1e-4);
    camera.go(home, { seconds: 2.4, now: 1e5, ms: 0 });
    for (let ms = 100; ms <= 4000; ms += 100) {
      const { edge, high } = onView(1e5 + ms, 'by/1');
      assert.ok(edge < 15 && high > 100, `${ms} ms on the way back, the Earth is ${edge} degrees off, and we are ${high} km up`);
    }
  }
});
