// Jumping on other worlds: how fast one leaves the ground, how high that goes, how a phone measures it, and what is said about it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AT_HOME, MORE, REAL, SIX, WORLDS, asFrom, farewell, filmAt, flight, gone, jumpOn, pullOn, pushOff, readJump, standing, worldOf } from '../site/js/jump.js';
import { ALL, HOW, MARKS, PHONE, SOURCES, WORLDS as TEXTS } from '../site/js/about/jump.js';
import { skyOf, wideFrom } from '../site/js/scene/jump.js';
import { layOut } from '../site/js/gl/floor.js';
import { BONES } from '../site/js/gl/figure.js';
import { poseOf } from '../site/js/pose.js';
import { massOf, readSmall } from '../site/js/small.js';
import { DEG, RAD, dot, len } from '../site/js/math.js';

const near = (a, b, by, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not within ${by} of ${b}`),
  on = key => worldOf(key),
  small = readSmall(JSON.parse(readFileSync(new URL('../site/data/small.json', import.meta.url))));

test('the worlds pull as hard as people have measured', () => {
  // In meters per second squared, from JPL's tables: https://ssd.jpl.nasa.gov/planets/phys_par.html
  for (const [key, pull] of Object.entries({ mercury: 3.7, venus: 8.87, mars: 3.71, pluto: 0.62, moon: 1.62, titan: 1.35, io: 1.8, europa: 1.31, ganymede: 1.43, callisto: 1.24, triton: 0.78, enceladus: 0.113 })) near(pullOn(on(key)), pull, pull * 0.012, key);
  for (const [key, kms] of Object.entries({ earth: 11.19, mars: 5.03, mercury: 4.25, venus: 10.36, pluto: 1.21, moon: 2.38 })) near(farewell(on(key)) / 1000, kms, kms * 0.01, key);
  // The small ones are the same as on their own pages.
  for (const key of ['ceres', 'phobos', 'deimos', '67p', 'bennu', 'vesta', 'eros']) {
    const w = small.get(key);
    near(on(key).r, w.r * 1000, w.r * 2, `${key}, how large`);
    near(on(key).pull / 6.6743e-11 / massOf(w).mass, 1, 0.002, `${key}, how heavy`);
  }
  assert.equal(new Set([...WORLDS, ...MORE].map(w => w.key)).size, WORLDS.length + MORE.length);
});

test('legs push off faster where there is less to hold up, but not much', () => {
  for (const high of [0.1, 0.25, 0.4, 0.8]) near(jumpOn(on('earth'), high).high, high, 0.002, 'at home, nothing changes');
  let last = 9;
  for (const g of [0, 1, 1.62, 3.7, 9.81, 14]) {
    const speed = pushOff(0.4, g);
    assert.ok(speed < last, `${speed} m/s where everything falls with ${g}`);
    last = speed;
  }
  assert.equal(pushOff(0.05, 60), 0, 'nobody gets off the ground where they are six times as heavy');
  // What people push with is known from many who were measured: between 20 and 40 newtons for each kilogram, if they jump 40 cm.
  near((pushOff(0.4, 0) ** 2 / 2 + 1.75 * pushOff(0.4, 0)) / 0.35, 35, 6);
});

test('up and down again, and up for good', () => {
  // John Young on the Moon, as worked out from the film: https://lunarnetworks.blogspot.com/2012/04/forty-years-ago-big-ol-navy-salute.html
  const young = flight(on('moon'), 1.17);
  near(young.high, 0.42, 0.005);
  near(young.seconds, 1.45, 0.01);
  // Step by step, with a pull that gets weaker on the way up.
  for (const [key, speed] of [['ceres', 3.5], ['phobos', 3.5], ['deimos', 3.5], ['deimos', 5.2], ['bennu', 0.12], ['bennu', 3.5]]) {
    const w = on(key),
      f = flight(w, speed),
      until = Number.isFinite(f.seconds) ? f.seconds : 4000,
      dt = until / 20000;
    let [h, v] = [0, speed];
    for (let i = 1; i <= 18000; i++) {
      v -= (w.pull / (w.r + h) ** 2) * (dt / 2);
      h += v * dt;
      v -= (w.pull / (w.r + h) ** 2) * (dt / 2);
      if (i % 3000 === 0) near(f.at(i * dt) / Math.max(h, w.r * 1e-3), h / Math.max(h, w.r * 1e-3), 2e-3, `${key} after ${i * dt} s`);
    }
    if (f.high === Infinity) {
      assert.ok(speed > farewell(w) && f.seconds === Infinity && f.at(1e6) > 1e5, key);
      continue;
    }
    near(f.at(f.seconds / 2) / f.high, 1, 1e-6, `${key} at the top`);
    near(speed ** 2 / 2 / (w.pull / w.r - w.pull / (w.r + f.high)), 1, 1e-6, `${key}: nothing gets lost`);
    assert.equal(f.at(f.seconds + 1), 0);
    assert.equal(f.at(0), 0);
  }
  // Where the short way to work it out ends and the long one begins, both say the same.
  const w = on('ceres'),
    edge = Math.sqrt(2 * pullOn(w) * w.r * 1e-5);
  near(flight(w, edge * 1.0001).high / flight(w, edge * 0.9999).high, 1, 1e-3);
  near(flight(w, edge * 1.0001).seconds / flight(w, edge * 0.9999).seconds, 1, 1e-3);
});

test('the film runs in real time at first, and then faster and faster', () => {
  let last = -1;
  for (let s = 0; s < 27; s += 0.1) {
    const t = gone(s);
    assert.ok(t >= last, `${s}`);
    near(filmAt(t), s, 1e-6);
    last = t;
  }
  assert.equal(gone(3), 3);
  near(gone(REAL + 0.01) - gone(REAL), 0.01, 1e-4, 'it speeds up gently');
  // In the order in which they stand, everybody is down after the one before. The last one never is.
  for (const high of [0.2, 0.4, 0.6]) {
    const all = SIX.map(key => jumpOn(on(key), high).seconds);
    all.slice(1).forEach((s, i) => assert.ok(s > all[i] * 1.5, `${SIX[i + 1]} at ${high}`));
    assert.equal(all.at(-1), Infinity);
    assert.ok(filmAt(all.at(-2)) < 22, 'nobody has to wait for long');
  }
});

/**
 * What a phone at somebody's chest feels: they stand, go down, push off, are in the air, land and stand again. The push of the ground doesn't end
 * from one moment to the next. It fades within the last seven hundredths of a second, and a landing takes a fortieth of one.
 */
function readings({ high = 0.3, rate = 60, sign = 1, lean = 0.3, arms = 0, seed = 1 } = {}) {
  const air = 2 * Math.sqrt((2 * high) / AT_HOME),
    off = 2.4,
    up = [Math.sin(lean) * 0.6, Math.cos(lean), Math.sin(lean) * 0.8],
    side = [Math.cos(lean), -Math.sin(lean), 0],
    list = [];
  let n = seed;
  const noise = () => ((n = (n * 16807) % 2147483647) / 2147483647 - 0.5) * 0.5;
  for (let i = 0; i < rate * 5; i++) {
    const t = i / rate + 0.003,
      s = t - off;
    let push = AT_HOME;
    if (s > -0.7 && s <= -0.35) push = AT_HOME * (1 - 0.6 * Math.sin((Math.PI * (s + 0.7)) / 0.35));
    else if (s > -0.35 && s <= -0.07) push = AT_HOME * (1 + 1.3 * Math.sin((Math.PI * (s + 0.35)) / 0.56));
    else if (s > -0.07 && s <= 0) push = (AT_HOME * 2.3 * -s) / 0.07;
    else if (s > 0 && s <= air) push = arms * Math.cos((s / air) * Math.PI);
    else if (s > air && s < air + 0.5) push = AT_HOME * Math.min((s - air) / 0.025, 1) * (1 + 3.2 * Math.exp(-(s - air) / 0.07) * Math.cos((s - air) * 30));
    list.push([t + 7, ...up.map((u, k) => sign * (u * push + side[k] * noise() * 2 + noise()))]);
  }
  return { list, air };
}
const measure = made => {
  const still = standing(made.list.filter(r => r[0] < 8.6));
  assert.ok(still, 'standing still is noticed');
  return readJump(made.list, still);
};

test('a phone at the chest tells how high the jump was', () => {
  for (const rate of [50, 60, 100, 128])
    for (const high of [0.12, 0.26, 0.45, 0.9])
      for (const sign of [1, -1]) {
        const made = readings({ high, rate, sign, seed: rate + high * 100 }),
          jump = measure(made);
        assert.ok(jump, `${high} m at ${rate} readings a second`);
        near(jump.seconds, made.air, 0.6 / rate + 0.013, `${high} m at ${rate} readings a second`);
        assert.ok(!jump.thrown);
      }
  near(measure(readings({ high: 0.3, lean: 1.2 })).high, 0.3, 0.035, 'however the phone is held');
  assert.ok(measure(readings({ high: 1.6 })).thrown, 'nobody jumps that high');
  // Nobody jumped: standing, walking, and lifting the phone.
  const calm = readings().list.filter(r => r[0] < 8.6),
    still = standing(calm);
  assert.equal(readJump(calm, still), null);
  const walk = Array.from({ length: 300 }, (_, i) => [i / 60, 0, AT_HOME * (1 + 0.35 * Math.sin(i / 5)), 0.4 * Math.cos(i / 9)]);
  assert.equal(readJump(walk, { up: [0, 1, 0], weight: AT_HOME }), null);
  assert.equal(standing(walk), null, 'whoever walks is not standing still');
  assert.equal(standing(calm.slice(0, 10)), null, 'a few readings are not enough');
  assert.equal(standing(calm.map(([t, ...v]) => [t, ...v.map(x => x * 0.5)])), null, 'nor is it, if there is no weight on it');
});

/**
 * A jump on a moon that always shows its planet the same side: with its own pull, that of the planet, and the turning. x points at the planet, and the
 * moon turns around z. Returns how high it goes, for how long, and how far to the east it comes down, for a place so many degrees north and east of
 * where the planet stands overhead.
 */
function withAll(w, speed, { pull, far, north, east }) {
  const pace = Math.sqrt(pull / far ** 3),
    [la, lo] = [north * RAD, east * RAD],
    up = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)],
    pushed = (p, v) => {
      const r = len(p),
        to = [far - p[0], -p[1], -p[2]],
        d = len(to),
        own = p.map(x => (-w.pull * x) / r ** 3),
        tide = to.map((x, i) => (pull * x) / d ** 3 - (i ? 0 : pull / far ** 2));
      return [own[0] + tide[0] + pace ** 2 * p[0] + 2 * pace * v[1], own[1] + tide[1] + pace ** 2 * p[1] - 2 * pace * v[0], own[2] + tide[2]];
    };
  let p = up.map(x => x * w.r),
    v = up.map(x => x * speed),
    t = 0,
    high = 0;
  const dt = 0.25;
  while (t < 1e5) {
    const a = pushed(p, v),
      half = v.map((x, i) => x + (a[i] * dt) / 2),
      b = pushed(p.map((x, i) => x + (v[i] * dt) / 2), half);
    p = p.map((x, i) => x + half[i] * dt);
    v = v.map((x, i) => x + b[i] * dt);
    t += dt;
    high = Math.max(high, len(p) - w.r);
    if (len(p) <= w.r) break;
  }
  return { high, seconds: t, east: Math.asin(dot(p, [-Math.sin(lo), Math.cos(lo), 0]) / len(p)) * w.r };
}

test('the numbers in the texts are right', () => {
  const said = key => [TEXTS[key].line, ...TEXTS[key].text].join(' '),
    moons = degrees => degrees / 0.518; // that is how wide the Moon is for us, on average
  assert.match(said('mars'), /38 percent/);
  near((pullOn(on('mars')) / AT_HOME) * 100, 38, 0.6);
  assert.match(said('moon'), /nearly four times as wide/);
  near(moons(wideFrom('moon')), 3.7, 0.1);
  assert.match(said('pluto'), /almost seven times/);
  near(moons(wideFrom('pluto')), 6.85, 0.1);
  assert.match(said('enceladus'), /29 degrees .* 56 of our Moons/);
  near(wideFrom('enceladus'), 29.3, 0.3);
  near(moons(wideFrom('enceladus')), 56.5, 0.7);
  assert.match(said('phobos'), /42 degrees .* 80 of our Moons .* 41 grams/);
  near(wideFrom('phobos'), 42.4, 0.3);
  near(moons(wideFrom('phobos')), 81, 1.5);
  near(((70 * pullOn(on('phobos'))) / AT_HOME) * 1000, 41, 0.6);
  // Stickney is 49 degrees west of the place that has Mars overhead: https://planetarynames.wr.usgs.gov
  assert.match(said('phobos'), /1,400 meters .* 29 minutes .* 600 meters farther east/);
  const jump = withAll(on('phobos'), pushOff(0.4, pullOn(on('phobos'))), { pull: 4.282837e13, far: 9.376e6, north: 1, east: -49 });
  near(jump.high, 1400, 30);
  near(jump.seconds / 60, 28.8, 0.6);
  near(jump.east, 620, 40);
  assert.match(said('deimos'), /20 kilometers an hour/);
  near(farewell(on('deimos')) * 3.6, 20, 0.2);
  assert.match(said('67p'), /90 centimeters a second/);
  near(farewell(on('67p')) * 100, 90, 1);
  assert.match(said('bennu'), /20 are enough/);
  near(farewell(on('bennu')) * 100, 20, 0.3);
  assert.match(HOW.join(' '), /3\.5 instead of 2\.8 meters a second for a jump of 40 centimeters/);
  near(pushOff(0.4), 2.8, 0.03);
  near(pushOff(0.4, pullOn(on('phobos'))), 3.5, 0.03);
  assert.match(HOW.join(' '), /a low wall/);
  near(asFrom(pushOff(0.4, 0)), 0.62, 0.02);
  // Titan's air, 5.3 kilograms to the cubic meter, against somebody of 70 kilograms who is a seventh of a square meter wide from above.
  const g = pullOn(on('titan')),
    most = (2 * 70 * g) / (5.3 * 0.15),
    speed = pushOff(0.4, g),
    lost = 1 - ((most / (2 * g)) * Math.log(1 + speed ** 2 / most)) / (speed ** 2 / (2 * g));
  assert.match(said('titan'), /a few percent/);
  assert.ok(lost > 0.015 && lost < 0.06, `${lost}`);
});

test('there is something to say about each world, and where it is from', () => {
  assert.deepEqual(Object.keys(TEXTS).sort(), WORLDS.map(w => w.key).sort());
  const right = text => {
    assert.match(text, /^[A-Z\d“].*[.”]$/s, text);
    assert.ok(!/[—–'"]|\s{2}/.test(text), text);
  };
  for (const [key, { line, text, doors }] of Object.entries(TEXTS)) {
    assert.ok(line.length <= 62, `${key}: ${line.length} characters`);
    [line, ...text].forEach(right);
    assert.ok(doors.length && doors.every(([url, name, who]) => /^https:\/\//.test(url) && name && who), key);
  }
  [...ALL, ...PHONE, ...HOW].forEach(right);
  assert.ok(SOURCES.every(([url]) => /^https:\/\//.test(url)));
  assert.ok(MARKS.every(([m], i) => !i || m > MARKS[i - 1][0]), 'from low to high');
  assert.equal(skyOf('phobos'), 'Mars');
  assert.equal(skyOf('mars'), null);
});

test('the ground is laid out from the horizon to the lower edge of the picture', () => {
  const rows = new Float32Array(160),
    edges = new Float32Array(160);
  for (const [r, up, back, pitch] of [[6371e3, 1.6, 7, -0.04], [6371e3, 1.6, 7, 0], [11077, 900, 5, 0.6], [245, 3, 6, 0.1], [245, 4000, 4, 1.3], [1737e3, 30, 60, 0]]) {
    const low = -0.45,
      { uBelow, uAhead, uTop } = layOut({ r, up, back, low, wide: 0.8, pitch }, rows, edges),
      what = `${r} m large, seen from ${up} m up`;
    for (let i = 1; i < rows.length; i++) assert.ok(rows[i] <= rows[i - 1] + 1e-6 * r, `${what}: line ${i}`);
    assert.ok(edges.every(e => e >= 0 && e <= r * 1.001) && rows.every(Number.isFinite), what);
    for (const v of [uAhead, uTop]) near(len(v), 1, 1e-9);
    near(dot(uAhead, uTop), 0, 1e-9);
    // The nearest line, as the camera sees it: at the lower edge, or it is the near side of a ball that floats in the picture.
    const d = rows.at(-1),
      drop = (d * d) / (r + Math.sqrt(Math.max(r * r - d * d, 0))),
      p = uBelow.map((x, i) => x + uAhead[i] * d - uTop[i] * drop),
      [y, z] = [p[1] * Math.cos(pitch) - p[2] * Math.sin(pitch), -p[2] * Math.cos(pitch) - p[1] * Math.sin(pitch)];
    if (z > 1e-3) assert.ok(y / z >= low - 0.02, `${what}: ${y / z}`);
    assert.ok(d < rows[0], what);
  }
});

test('the one who jumps stays in one piece', () => {
  const count = +BONES.match(/uBone\[(\d+)\]/)[1] / 2,
    poses = [{}, { crouch: 1 }, { crouch: 0.5 }, { air: 1 }, { air: 1, loose: 1, sway: 1 }, { air: 1, loose: 1, sway: -1 }],
    lengths = pose => {
      const bones = poseOf(pose),
        out = [];
      for (let i = 0; i < bones.length; i += 8) out.push(Math.hypot(bones[i] - bones[i + 4], bones[i + 1] - bones[i + 5], bones[i + 2] - bones[i + 6]));
      return out;
    },
    first = lengths({});
  for (const pose of poses) {
    const bones = poseOf(pose);
    assert.ok(bones.length === count * 8 && bones.every(Number.isFinite), JSON.stringify(pose));
    lengths(pose).forEach((l, i) => near(l, first[i], 0.03, `bone ${i} in ${JSON.stringify(pose)}`));
    const low = Math.min(...Array.from({ length: 2 * count }, (_, i) => bones[4 * i + 1] - bones[4 * i + 3]));
    assert.ok(low > -0.12 && low < 0.12, `${JSON.stringify(pose)}: the lowest point is at ${low} m`);
  }
  near(DEG * RAD, 1, 1e-12);
});
