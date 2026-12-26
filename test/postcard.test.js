import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BITS, DAY, DOT, DOTS, FOV, HOUR, LINE, MIN, RATE, REAL, SENDERS, SIDE, WHOLE,
  caught, dotsAhead, filmOf, fit, flightOf, grayOf, heardAt, highOver, laidAt, momentOf, packed, passes, phaseAt, photonsFor, poseAt, poseOut, postcardWhat, rayAt, reachAt, readPostcard, realOf, sane, senderAt, shiftsOf, stageAt, stagesOf, stateAt, timeOf, wideAt, withMarks, zoomOf,
} from '../site/js/postcard.js';
import { makeFleet } from '../site/js/craft.js';
import { AU, C, EARTH_R, earth, planet } from '../site/js/astro.js';
import { RAD, add, cross, dot, len, mul, sub, unit } from '../site/js/math.js';
import { calendarOf } from '../site/js/calendar.js';
import { LONG, MARKS, POSTCARD, RAY, REAL as LIVE, SAY, SEE, SHIFTS, WAITS } from '../site/js/about/postcard.js';

const at = name => new URL(`../site/data/${name}`, import.meta.url),
  bin = readFileSync(at('spacecraft.bin')),
  fleet = makeFleet(JSON.parse(readFileSync(at('spacecraft.json'), 'utf8')), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)),
  voyager = fleet.byKey.get('voyager1').where,
  NOW = Date.UTC(2026, 11, 26, 9),
  flight = flightOf(NOW, voyager),
  { trip, last } = flight,
  near = (a, b, by, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not within ${by} of ${b}`),
  /** Every few minutes and seconds of it, and closer together where the first dot gets here. */
  TIMES = [0, 0.05, 0.4, 1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 25, 40, 60, 100, 200, 400, 640, 1000, 2000, 3600, 7200, 15000, 25000, WHOLE, 34000, 41040, 50000, 60000, 70000, trip - 9000, trip - 2000, trip - 300, trip - 40, trip - 5, trip - 1, trip - 0.1, trip, trip + 0.2, trip + 1, trip + 10, trip + 100, trip + 1600, trip + 9000, trip + 20000, last]; // prettier-ignore

test('Voyager 1 is about a light-day away, and a photo needs almost nine hours to leave it', () => {
  near(trip / HOUR, 24, 0.25);
  near(BITS, 5.12e6, 0);
  assert.equal(DOT, 0.05);
  assert.equal(LINE, 40);
  near(WHOLE / HOUR, 8.889, 0.001);
  near(last - trip, WHOLE, 12); // meanwhile both have moved
  near(last / HOUR, 32.9, 0.3);
  // The first dot gets to where the Earth is by then
  near(len(sub(earth(NOW + trip * 1000), voyager(NOW))), trip * C, 1);
  near(len(sub(earth(NOW + last * 1000), voyager(NOW + WHOLE * 1000))), (last - WHOLE) * C, 1);
});
test('the ray is counted from the Earth, although Voyager 1 flies on', () => {
  const start = rayAt(flight, 0);
  near(start.front, 0, 1);
  for (const t of TIMES) {
    const ray = rayAt(flight, t);
    near(len(sub(ray.from, voyager(NOW + t * 1000))), 0, 1e-3);
    near(len(sub(add(ray.from, mul(ray.dir, ray.far)), ray.to)), 0, 0.01);
    near(dot(ray.dir, ray.right), 0, 1e-9);
    near(len(sub(cross(ray.right, ray.dir), ray.up)), 0, 1e-9);
    if (t < trip) near(ray.far - ray.front, C * (trip - t), 1, 'the first dot still has to go');
    else assert.equal(ray.front, ray.far);
    if (t > WHOLE + 10) near(ray.far - ray.tail, C * (last - t), 1, 'and the last one');
    else assert.ok(ray.tail < 3e6);
    // The first dot is number 0, the last one that has left is at Voyager 1
    const ahead = dotsAhead(flight, t, ray);
    if (t < trip && t > 1) near(ahead(ray.front), 0, 1e-3);
    if (t < WHOLE && t > 1) near(ahead(0), t / DOT, 1e-3);
    if (t > WHOLE && t < last - 1) near(ahead(ray.tail), DOTS, 1e-3);
    if (t > trip) near(ahead(ray.far), ((t - trip) / (last - trip)) * DOTS, 1e-3);
  }
  assert.ok(rayAt(flight, trip).far - trip * C > 1e6, 'in a day it gets more than a million km further away');
});
test('it was one light-day away when NASA says', () => {
  // https://science.nasa.gov/mission/voyager/voyager-1/voyager-1-what-is-a-light-day/: "Wednesday, Nov. 18, 2026, at 5:16:07 a.m. EST"
  const then = Date.UTC(2026, 10, 18, 10, 16, 7),
    off = ms => len(sub(voyager(ms), earth(ms))) - DAY * C;
  near(off(then), 0, 1500); // the table keeps its place to about 1,000 km
  assert.ok(off(then - 60000) < 0 && off(then + 60000) > 0);
});
test('dots leave, are on their way, and get here', () => {
  assert.deepEqual(stateAt(flight, 0), { left: 0, here: 0, long: 0 });
  assert.equal(stateAt(flight, 1).left, 20);
  assert.equal(stateAt(flight, LINE).left, SIDE);
  assert.equal(stateAt(flight, HOUR).left, 90 * SIDE);
  assert.equal(stateAt(flight, WHOLE).left, DOTS);
  near(stateAt(flight, WHOLE).long, 9.593e9, 1e6);
  near(stateAt(flight, 60000).long, 9.593e9, 1e6);
  assert.equal(stateAt(flight, trip - 0.01).here, 0);
  assert.equal(stateAt(flight, last).here, DOTS);
  assert.equal(stateAt(flight, last).long, 0);
  let before = 0;
  for (const t of TIMES) {
    const { left, here } = stateAt(flight, t);
    assert.ok(here <= left && here >= before);
    before = here;
  }
});
test('the photo is upright for whoever looks along the ray from above', () => {
  // The camera is behind and above. Its right hand has to be the right of the photo, and the ray goes up in the picture.
  const { dir, right, up } = rayAt(flight, 40000),
    fwd = unit(sub(dir, mul(up, 0.8))),
    hand = unit(cross(fwd, up));
  near(dot(hand, right), 1, 1e-9);
  assert.ok(dot(cross(right, fwd), dir) > 0);
});
test('NASA hears it, one station after the other', () => {
  const shifts = shiftsOf(flight);
  near(shifts[0].from, trip, 0.01);
  assert.ok(shifts.at(-1).to > last - 6 * MIN);
  shifts.forEach(({ from }, i) => i && near(from, shifts[i - 1].to, 5 * MIN + 1));
  for (let t = trip; t < last; t += 20 * MIN) {
    const { el, key } = heardAt(flight, t);
    assert.ok(el > 20, `it is ${el} degrees high`);
    assert.ok(shifts.some(s => s.key === key && s.from <= t + 5 * MIN && s.to >= t - 5 * MIN));
  }
  // Voyager 1 is 12 degrees north of the celestial equator, so it gets 90 - 40.4 + 12 degrees high over Madrid
  let most = 0;
  for (let t = 0; t < DAY; t += 5 * MIN) most = Math.max(most, highOver(flight, { lat: 40.4, lon: -4.25 }, t));
  near(most, 62, 1);
  // Everybody gets a day of it, whenever one starts
  for (let i = 0; i < 24; i++) assert.ok(shiftsOf(flightOf(NOW + i * HOUR * 1000, voyager)).length <= 3);
});
test('how faint it is', () => {
  // NASA: for a 70 m dish, something like 1e-19 to 1e-18 watts. DESCANSO gives 48.2 dBi and 18 W for X-band.
  const watts = caught(trip * C, 70);
  assert.ok(watts > 1e-19 && watts < 1e-18, `${watts}`);
  near(photonsFor(trip * C, 70), 420, 25);
  near(photonsFor(trip * C, 70) / photonsFor(trip * C, 35), 4, 1e-9);
});
test('the film runs from the first dot to the last without a jump', () => {
  const film = filmOf(flight),
    stages = stagesOf(flight);
  near(film.long, 80, 6);
  let before = -1;
  for (let u = 0; u <= film.long; u += 0.01) {
    const t = film.at(u);
    assert.ok(t >= before, `at ${u}`);
    before = t;
  }
  for (let u = 0; u <= REAL; u += 0.5) near(film.at(u), u, 1e-9);
  for (const [key, from] of stages) near(film.at(film.when(from)), from, key === 'home' ? 4 : Math.max(0.01, from * 1e-6), key);
  for (let u = 0.3; u < film.when(last) - 2; u += 0.7) near(film.when(film.at(u)), u, 1e-3);
  // Nothing passes in a hurry: from one tenth of a second to the next, the way to the front of it is at most half as long again, and the way that is left shrinks by no more than that
  for (let u = 3; u < film.when(trip - 0.1) - 0.1; u += 0.1) {
    const [a, b] = [film.at(u), film.at(u + 0.1)];
    assert.ok(b / a < 1.5 && (trip - a) / (trip - b) < 1.6, `at ${u}: ${a} ${b}`);
  }
  // The first dot is seen in slow motion
  const u = film.when(trip);
  for (let v = u; v < film.when(trip + 0.18); v += 0.1) {
    const speed = (film.at(v + 0.05) - film.at(v - 0.05)) / 0.1;
    near(1 / speed, 30.5, 2.5);
    assert.ok((speed * RATE) / 2 < 3, 'no place may see more than three light stripes a second');
  }
  // Every sentence stays long enough to be read
  stages.forEach(([key, from], i) => {
    const to = stages[i + 1] ? film.when(stages[i + 1][1]) : film.long,
      { line, why } = SAY[key],
      words = `${line} ${why}`.split(/\s+/).length;
    assert.ok(to - film.when(from) > words / 6 + 0.6, `${key}: ${words} words in ${to - film.when(from)} s`);
  });
});
test('which sentence belongs to which moment', () => {
  const stages = stagesOf(flight);
  assert.equal(stageAt(stages, 0), 'send');
  assert.equal(stageAt(stages, 8.9, true), 'send');
  assert.equal(stageAt(stages, 39.98), 'line');
  assert.equal(stageAt(stages, 39.98, true), 'more');
  assert.equal(stageAt(stages, WHOLE), 'whole');
  assert.equal(stageAt(stages, trip - 0.05), 'first');
  assert.equal(stageAt(stages, trip - 5), 'close');
  assert.equal(stageAt(stages, trip + 1), 'stations');
  assert.equal(stageAt(stages, last), 'home');
  assert.deepEqual(stages.map(([key]) => key), Object.keys(SAY));
  stages.forEach(([, from], i) => i && assert.ok(from > stages[i - 1][1]));
});
/** Where a point is in the picture, in shares of half its height: { x, y, deep }. */
function seen(pose, t, p, room, of = flight) {
  const { from, to, dir, right, up, far } = rayAt(of, t),
    { along, aside, dist, lon, lat } = pose,
    [a, b] = [lon * RAD, lat * RAD],
    hand = add(mul(dir, Math.sin(a)), mul(right, Math.cos(a))),
    focus = add(along > far / 2 ? add(to, mul(dir, along - far)) : add(from, mul(dir, along)), mul(hand, aside)),
    back = add(mul(add(mul(dir, -Math.cos(a)), mul(right, Math.sin(a))), Math.cos(b)), mul(up, Math.sin(b))),
    fwd = mul(back, -1),
    over = cross(hand, fwd),
    q = sub(p, add(focus, mul(back, dist))),
    deep = dot(q, fwd),
    half = Math.tan((FOV / 2) * RAD);
  return { x: dot(q, hand) / deep / half, y: dot(q, over) / deep / half, deep };
}
const WIDE = { up: 0.55, down: 0.55, side: 1.1, craft: 0.6, thread: 0.6, home: { left: 0.6, sink: 0, wide: 0.755 }, flat: { left: 0, side: 0.97 } },
  TALL = { up: 0.47, down: 0.32, side: 0.44, craft: 0, thread: 0.39, home: { left: 0.23, sink: -0.3, wide: 0.32 }, flat: { left: 0.07, side: 0.36 } };
for (const [name, room] of Object.entries({ wide: WIDE, tall: TALL }))
  test(`both ends of the ray are where one can see them: ${name}`, () => {
    let before = null;
    for (const t of TIMES) {
      const pose = poseAt(flight, t, room),
        { from, dir, to, front, far } = rayAt(flight, t),
        first = seen(pose, t, front > far / 2 ? add(to, mul(dir, front - far)) : add(from, mul(dir, front)), room),
        craft = seen(pose, t, from, room);
      Object.values(pose).forEach(v => assert.ok(Number.isFinite(v), `${t}: ${JSON.stringify(pose)}`));
      assert.ok(pose.dist > 0.02 && pose.lat > 0 && pose.lat < 60);
      if (t > 6.5 && t < trip) assert.ok(first.deep > 0 && first.y < room.up + 0.03 && first.y > -room.down - 0.03 && Math.abs(first.x) < 1.2, `${t}: the first dot is at ${first.x}, ${first.y}`);
      if (t > 4 && t < 0.6 * trip) assert.ok(craft.y > -room.down - 0.05 && craft.y < 0.4, `${t}: Voyager 1 is at ${craft.y}`);
      if (t > WHOLE + 2.5 * HOUR && t < trip) assert.ok(seen(pose, t, to, room).y < room.up + 0.03, `${t}: the Earth is at ${seen(pose, t, to, room).y}`);
      if (t > trip + 2 * MIN) {
        const { x, y } = seen(pose, t, earth(NOW + t * 1000), room);
        near(x, -room.home.left, 0.05);
        near(y, -room.home.sink, 0.12);
      }
      before = pose;
    }
    assert.ok(before);
  });
test('laid out, all of the photo fits into the picture', () => {
  for (const room of [WIDE, TALL]) {
    const pose = poseAt(flight, WHOLE, room),
      { from, dir, right } = rayAt(flight, WHOLE);
    for (const share of [0.16, 0.5, 1])
      for (const side of [-0.5, 0.5]) {
        const { x, y } = seen(pose, WHOLE, add(add(from, mul(dir, share * C * WHOLE)), mul(right, side * wideAt(WHOLE) * laidAt(WHOLE))), room);
        assert.ok(Math.abs(x) < room.side + 0.02 && y < room.up + 0.03, `${x} ${y}`);
      }
  }
});
test('the camera glides: no jump from one hundredth of a second to the next', () => {
  const film = filmOf(flight);
  for (const room of [WIDE, TALL]) {
    let before = null;
    for (let u = 0; u < film.long; u += 0.01) {
      const t = film.at(u),
        pose = poseAt(flight, t, room);
      if (before) {
        assert.ok(Math.abs(Math.log(pose.dist / before.dist)) < 0.3, `at ${u} s: ${before.dist} ${pose.dist}`);
        near(pose.lon, before.lon, 1.2, `at ${u} s`);
        near(pose.lat, before.lat, 1.2, `at ${u} s`);
      }
      before = pose;
    }
  }
});
test('a part of the ray fills the picture between the foot and the top', () => {
  for (const low of [30, 46, 52]) {
    const { dist, near: b } = fit(100, low, WIDE),
      [s, c] = [Math.sin(low * RAD), Math.cos(low * RAD)],
      half = Math.tan((FOV / 2) * RAD),
      height = x => (x * s) / (dist + x * c) / half; // of a point that is x further along than the middle
    near(height(-b), -WIDE.down, 1e-6);
    near(height(100 - b), WIDE.up, 1e-6);
  }
});
test('the planets that it passes', () => {
  const ray = rayAt(flight, 60000);
  for (const [key, name] of [['neptune', 'neptune'], ['jupiter', 'jupiter']]) {
    const t = passes(flight, key),
      { front, from, dir } = rayAt(flight, t);
    near(len(add(from, mul(dir, front))) / AU, len(planet(name, NOW)) / AU, key === 'neptune' ? 1.3 : 0.9, name);
  }
  assert.ok(ray.far / AU > 170);
});

test('how long the photo is as a ray, by who sends it', () => {
  const long = Object.fromEntries(SENDERS.map(s => [s.key, s.long]));
  near(long.psyche, 5750, 5);
  near(long.webb / (2 * EARTH_R), 4.3, 0.05);
  near(long.mars / 384400, 0.666, 0.01);
  near(long.jupiter / 384400, 37.4, 0.2);
  near(long.neptune / AU, 0.475, 0.005);
  near(long.pluto / AU, 5.13, 0.02);
  near(long.today / AU, 64.1, 0.1);
  near(long.mariner / (trip * C), 7.1, 0.1);
  near(SENDERS.at(-1).takes / DAY, 7.11, 0.01);
  // They lie one behind the other and do not touch
  SENDERS.forEach(({ begins, ends, long }, i) => {
    near(ends - begins, long, 1e-3);
    if (i) assert.ok(begins > SENDERS[i - 1].ends && long > SENDERS[i - 1].long);
  });
});
test('the film about that goes farther and farther out', () => {
  const zoom = zoomOf(),
    still = { ms: NOW, craftAt: voyager, trip: 0, last: WHOLE };
  let before = -1;
  for (let u = 0; u <= zoom.long; u += 0.05) {
    const x = zoom.at(u);
    assert.ok(x >= before - 1e-9, `at ${u}`);
    before = x;
  }
  assert.equal(before, SENDERS.length - 1);
  SENDERS.forEach(({ key, ends }, i) => {
    near(zoom.at(zoom.when(i)), i, 1e-6);
    assert.equal(senderAt(i).key, key);
    near(reachAt(i) / ends, 1, 1e-9);
    for (const room of [WIDE, TALL]) {
      // All of the photo is in the picture, and so is the Earth
      const pose = poseOut(still, i, room),
        { from, to, dir, right } = rayAt(still, 0);
      near(len(sub(to, earth(NOW))), 0, 1e-6);
      assert.ok(seen(pose, 0, to, room, still).y < room.up + 0.02);
      const { long, begins } = SENDERS[i];
      for (const s of [begins, begins + 0.84 * long, ends])
        for (const side of [-0.5, 0.5]) {
          const { x, y } = seen(pose, 0, add(sub(to, mul(dir, s)), mul(right, side * long)), room, still);
          assert.ok(y > -room.down - 0.02 && y < room.up + 0.02 && Math.abs(x + room.flat.left) < room.flat.side * 1.09, `${key}: ${x} ${y}`);
        }
      assert.ok(from);
    }
  });
});

test('the marks are those of its camera', () => {
  assert.equal(MARKS.length, 404);
  assert.ok(MARKS.every(Number.isInteger));
  const inside = [];
  for (let i = 0; i < MARKS.length; i += 2) if (MARKS[i] >= 1 && MARKS[i] <= SIDE && MARKS[i + 1] >= 1 && MARKS[i + 1] <= SIDE) inside.push([MARKS[i], MARKS[i + 1]]);
  assert.ok(inside.length > 150, `${inside.length}`);
  const bright = new Uint8Array(DOTS).fill(200),
    marked = withMarks(bright, MARKS);
  for (const [row, col] of inside) assert.equal(marked[(row - 1) * SIDE + col - 1], 0);
  const dark = marked.reduce((sum, v) => sum + (v < 100), 0);
  assert.ok(dark < 5 * 202 && dark > 3 * inside.length, `${dark}`);
  assert.equal(bright[0], 200); // the photo itself stays as it is
});
test('a photo becomes gray, and as bright as it gets', () => {
  const rgba = new Uint8ClampedArray(DOTS * 4);
  for (let i = 0; i < DOTS; i++) rgba.set([60 + (i % SIDE) / 8, 60 + (i % SIDE) / 8, 60 + (i % SIDE) / 8, 255], i * 4);
  const gray = grayOf(rgba);
  assert.equal(Math.min(...gray.subarray(0, SIDE)), 0);
  assert.equal(Math.max(...gray.subarray(0, SIDE)), 255);
  assert.equal(grayOf(new Uint8ClampedArray(DOTS * 4).fill(90))[7], 90); // and one with nothing on it stays that way
});
/** Reads what packed() counts: Rice's code, written out bit by bit and read again. */
function thereAndBack(gray) {
  const bits = [],
    write = (v, n) => {
      for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1);
    };
  for (let from = 0; from < gray.length; from += 16) {
    const steps = [];
    for (let i = from; i < from + 16; i++) {
      const before = i % SIDE ? gray[i - 1] : i ? gray[i - SIDE] : 0,
        step = ((gray[i] - before + 384) & 255) - 128;
      steps.push(step < 0 ? -2 * step - 1 : 2 * step);
    }
    let [k, least] = [7, 16 * 8];
    for (let j = 0; j < 7; j++) {
      const n = steps.reduce((sum, s) => sum + (s >> j) + 1 + j, 0);
      if (n < least) [k, least] = [j, n];
    }
    write(k, 3);
    for (const s of steps) {
      if (k === 7) write(s, 8);
      else {
        for (let j = 0; j < s >> k; j++) bits.push(1);
        bits.push(0);
        write(s & ((1 << k) - 1), k);
      }
    }
  }
  const long = bits.length,
    out = new Uint8Array(gray.length);
  let p = 0;
  const read = n => {
    let v = 0;
    for (; n; n--) v = v * 2 + bits[p++];
    return v;
  };
  for (let from = 0; from < gray.length; from += 16) {
    const k = read(3);
    for (let i = from; i < from + 16; i++) {
      let s = 0;
      if (k === 7) s = read(8);
      else {
        while (bits[p++]) s++;
        s = s * 2 ** k + read(k);
      }
      const before = i % SIDE ? out[i - 1] : i ? out[i - SIDE] : 0;
      out[i] = (before + (s % 2 ? -(s + 1) / 2 : s / 2)) & 255;
    }
  }
  return { long, out };
}
test('the short way to send it loses nothing', () => {
  const gray = new Uint8Array(SIDE * 40);
  let seed = 7;
  const chance = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < gray.length; i++) gray[i] = i < SIDE * 20 ? 120 + 80 * Math.sin(i / 90) + 6 * chance() : 256 * chance();
  const { long, out } = thereAndBack(gray);
  assert.deepEqual(out, gray);
  assert.equal(packed(gray), long);
  assert.ok(packed(gray.subarray(0, SIDE * 20)) < 0.62 * SIDE * 20 * 8); // smooth pictures get much shorter
  assert.ok(packed(gray.subarray(SIDE * 20)) < 1.03 * SIDE * 20 * 8); // and noise gets hardly any longer
});

test('addresses', () => {
  for (const [text, page] of Object.entries({
    '': { way: 'film', at: null }, arrival: { way: 'film', at: 'arrival' }, home: { way: 'film', at: 'home' }, '40s': { way: 'film', at: 40 }, '12min': { way: 'film', at: 720 }, '9h': { way: 'film', at: 32400 }, live: { way: 'live', at: null }, long: { way: 'long', at: null }, 'long/neptune': { way: 'long', at: 'neptune' },
  })) { // prettier-ignore
    assert.deepEqual(readPostcard(text), page, text);
    assert.equal(postcardWhat(page), text);
  }
  for (const wrong of ['tomorrow', '9h/9h', 'arrival/9h', 'live/9h', '-3h', '9x', 'long/arrival', 'long/9h', 'long/saturn']) assert.equal(readPostcard(wrong), null, wrong);
  near(timeOf(flight, 'arrival'), trip, 0.1);
  assert.equal(timeOf(flight, 'home'), last);
  assert.equal(momentOf(flight, trip - 0.05), 'arrival');
  assert.equal(momentOf(flight, last + 3), 'home');
  assert.equal(momentOf(flight, 720), 720);
  // Every stage that the card lists has an address that leads back to it
  for (const [key, from] of stagesOf(flight).filter(([key]) => SEE[key])) {
    const { at } = readPostcard(postcardWhat({ at: momentOf(flight, from) }));
    assert.equal(stageAt(stagesOf(flight), timeOf(flight, at)), key, key);
  }
});

test('the numbers in the texts are right', () => {
  const text = JSON.stringify([POSTCARD, SAY, SEE]);
  assert.equal(SIDE * SIDE, 640000);
  near(BITS / 1e6, 5.12, 0.001);
  near((LINE * C) / 1e6, 12, 0.02); // 12 million km
  near((LINE * C) / 384400, 31, 0.3); // the way to the Moon
  near((WHOLE * C) / 1e9, 9.6, 0.02);
  assert.ok(WHOLE * C > 2 * 30.07 * AU); // longer than the path of Neptune is wide
  assert.ok(DOT * C > 2 * EARTH_R); // the first dot is longer than the Earth is wide
  near(BITS / 16 / DAY, 3 + 17 / 24, 0.03); // commands go up at 16 bits a second
  near(BITS / 115200, 44, 1); // without the time in which nothing was sent
  assert.ok(text.includes('48 seconds'));
  const { far } = rayAt(flight, 0);
  near(far / (5.2 * AU), 30, 5); // more than 30 times as far as Jupiter is
  assert.ok(Object.keys(SHIFTS).length === 3);
  for (const [key, { line, why }] of Object.entries(SAY)) {
    const full = line.replace(/\{\w+\}/g, '000');
    assert.ok(full.length <= 62, `${key}: ${full.length}`);
    assert.ok(/[.!?]$/.test(why) || why === '{shift}', key);
    assert.ok(/^[A-Z0-9{“]/.test(line) && /[.”]$/.test(line), key);
  }
});
test('in real time a second is a second, and there is a sentence for every part of the way', () => {
  const { trip, last } = flight,
    real = realOf(flight);
  for (const t of [0, 1, 5000, trip, last]) assert.deepEqual([real.at(t), real.when(t)], [t, t]);
  assert.ok(real.long > last && real.long < 1.05 * last); // the end of the strip is a little after the last dot
  assert.deepEqual(
    [0, 79, 81, WHOLE - 1, WHOLE + 1, trip - 1, trip + 1, last - 1, last + 1].map(t => phaseAt(flight, t)),
    ['off', 'off', 'leaves', 'leaves', 'flies', 'flies', 'comes', 'comes', 'here'],
  );
  assert.deepEqual(Object.keys(WAITS), ['ready', 'off', 'leaves', 'flies', 'comes', 'here']);
  const longest = { first: 'tomorrow at 12:33 PM', here: '799', lines: '799', dots: '1,599', all: '1 day 9 hours' };
  for (const [key, { line, why }] of Object.entries(WAITS)) {
    const full = line.replace(/\{(\w+)\}/g, (_, name) => longest[name] ?? assert.fail(name));
    assert.ok(full.length <= 62 && /^[A-Z0-9{]/.test(line) && line.endsWith('.') && why.endsWith('.'), key);
  }
  for (const text of [...LIVE.ready, ...LIVE.under, ...LIVE.here, LIVE.honest, LIVE.lost]) assert.match(text, /^[A-Z].*\.$/);
});

test('what the browser has kept is only believed if it makes sense', () => {
  const good = { at: 1, first: 2, home: 3, own: true, pic: 'data:image/jpeg;base64,AAAA', told: 1, seen: false };
  assert.deepEqual(sane(good), good);
  assert.deepEqual(sane({ ...good, told: undefined, own: 1, more: 'x' }), { ...good, told: 0 });
  for (const bad of [null, undefined, 'x', 7, [], {}, { ...good, at: 2 }, { ...good, home: 2 }, { ...good, first: '2' }, { ...good, at: NaN }, { ...good, pic: 'https://example.com/x.jpg' }, { ...good, pic: 'data:text/html;base64,AAAA' }, { ...good, pic: undefined }])
    assert.equal(sane(bad), null, JSON.stringify(bad));
});

test('a calendar can read when the photo gets here', () => {
  const at = Date.UTC(2026, 11, 27, 5, 33, 7),
    file = calendarOf(
      [
        { id: 'a', at, title: 'Your photo; is, here', text: 'One. ' + 'Zürich – 上海 \\ '.repeat(12), url: 'https://afar.ezcky.dev/#postcard/live' },
        { id: 'b', at: at + 32e6, title: 'All of it', text: 'Two.', url: 'https://afar.ezcky.dev/#postcard/live' },
      ],
      at - DAY * 1000,
    ),
    rows = file.split('\r\n'),
    whole = file.replace(/\r\n /g, '').split('\r\n'); // long lines put back together
  assert.ok(file.endsWith('END:VCALENDAR\r\n') && !/[^\r]\n/.test(file));
  for (const row of rows) assert.ok(new TextEncoder().encode(row).length <= 75, row);
  assert.deepEqual([whole[0], whole.filter(row => row === 'BEGIN:VEVENT').length, whole.filter(row => row === 'END:VEVENT').length], ['BEGIN:VCALENDAR', 2, 2]);
  assert.deepEqual(whole.filter(row => /^DT/.test(row)).slice(0, 3), ['DTSTAMP:20261226T053307Z', 'DTSTART:20261227T053307Z', 'DTEND:20261227T054807Z']);
  assert.ok(whole.includes('SUMMARY:Your photo\\; is\\, here'));
  assert.ok(whole.some(row => row.startsWith('DESCRIPTION:One. Zürich – 上海 \\\\ Zürich') && row.endsWith('\\nhttps://afar.ezcky.dev/#postcard/live')));
});

test('how long a photo is: the texts say what the sums say', () => {
  const of = Object.fromEntries(SENDERS.map(one => [one.key, one])),
    MOON = 384400,
    { far } = rayAt(flight, 0);
  assert.deepEqual(Object.keys(LONG), ['start', ...SENDERS.map(({ key }) => key)]);
  near(of.psyche.long, 5750, 5);
  assert.ok(of.psyche.long < 0.5 * 2 * EARTH_R); // the Earth is more than twice as wide
  near(of.webb.long, 54800, 50);
  near(of.webb.long / (2 * EARTH_R), 4, 0.35);
  near(of.webb.takes, 0.2, 0.02);
  near(of.mars.long, 256000, 500);
  near(of.mars.long / MOON, 2 / 3, 0.005);
  near(of.jupiter.long / 1e6, 14.4, 0.05);
  near(of.jupiter.long / MOON, 37, 0.5);
  near(of.neptune.long / 1e6, 71, 0.5);
  near(of.neptune.long / AU, 0.475, 0.002); // almost half the way to the Sun
  near(of.neptune.takes / MIN, 4, 0.1);
  near(of.pluto.long / 1e6, 767, 1);
  assert.ok(of.pluto.long > 4.95 * AU && of.pluto.long < 5.46 * AU); // as near and as far as Jupiter gets to the Sun
  near(of.pluto.takes / MIN, 43, 0.5);
  near(of.today.long / 1e9, 9.6, 0.02);
  assert.ok(of.today.long > 2 * 30.33 * AU); // the path of Neptune at its widest
  near(of.today.takes / HOUR, 9, 0.15);
  near(of.mariner.long / 1e9, 184, 0.5);
  near(of.mariner.takes / DAY, 7, 0.15); // a week
  near(of.mariner.long / far, 7, 0.4);
  near(C / MOON, 0.78, 0.005); // more than three quarters of the way to the Moon
  near((40000 * 6) / (25 / 3) / HOUR, 8, 0.1); // its own photos, without anything that went along
  for (const [key, { short, tick, name, line, why, text }] of Object.entries(LONG)) {
    assert.ok(line.replace('{times}', 'seven times').length <= 62, `${key}: ${line.length}`);
    assert.ok(/^[A-Z].*[.?]$/.test(line) && /^[A-Z].*\.$/.test(why), key);
    if (key !== 'start') assert.ok(short.length <= 20 && tick.length <= 15 && name.length <= 26 && /^[0-9].*\.$/.test(text), key);
  }
  for (const text of [...RAY.text, ...RAY.how]) assert.match(text, /^[A-Z].*\.$/);
});
