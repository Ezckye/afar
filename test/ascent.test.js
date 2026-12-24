// Riding along beside a rocket: how each is built, how it climbs and comes apart, and the film that is made of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ODD, SHAPES, comesBack, enginesOf, shapeOf, tallOf, wideOf } from '../site/js/rockets.js';
import { STRIDE, piecesOf } from '../site/js/clay.js';
import { flightOf, loadOf, momentsOf, poseAt } from '../site/js/ascent.js';
import { awayFor, curve, filmOf } from '../site/js/shots.js';
import { SHIP, padOf } from '../site/js/pad.js';
import { liftoffsFrom } from '../site/js/liftoffs.js';
import { ROCKETS } from '../site/js/about/rockets.js';
import { PORTS } from '../site/js/about/spaceports.js';
import { cross, dot, len, mul } from '../site/js/math.js';

const { list } = liftoffsFrom(JSON.parse(readFileSync(new URL('../site/data/liftoffs.json', import.meta.url))), PORTS),
  near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not within ${by} of ${b}`),
  familyOf = l => ROCKETS.find(r => r.is.test(l.rocket.name))?.key,
  /** Every rocket that we can ride along with, as the first of its launches has it, and as it is without one. */
  flights = Object.keys(SHAPES)
    .filter(key => !ODD.has(key))
    .flatMap(key => {
      const l = list.find(l => familyOf(l) === key),
        { many, ship } = loadOf(l?.name ?? '', l?.ship);
      return [
        { key, flight: flightOf(shapeOf(key, { name: key })) },
        ...(l ? [{ key: `${key}, ${l.name}`, l, flight: flightOf(shapeOf(key, l.rocket, ship), { record: l.rocket, plan: l.plan, many }) }] : []),
      ];
    }),
  get = key => flights.find(f => f.key === key).flight,
  SUNS = [[0, -1, 0.5], [0.3, 0.6, 0.5], [-0.7, 0.1, -0.7]],
  ROOM = { wide: 1.2, high: 1 };

test('every rocket that we write about has a shape', () => {
  assert.deepEqual(ROCKETS.map(r => r.key).filter(key => !Object.hasOwn(SHAPES, key)), []);
  assert.deepEqual(Object.keys(SHAPES).filter(key => !ROCKETS.some(r => r.key === key)), []);
  assert.ok([...ODD].every(key => Object.hasOwn(SHAPES, key)));
  assert.equal(shapeOf('nobody-knows', { long: 50, wide: 3 }).stranger, true);
});

test('they are as tall and as wide as the launch library says', () => {
  const seen = new Set();
  for (const l of list) {
    const { ship } = loadOf(l.name, l.ship),
      { name, long, wide } = l.rocket;
    if (!long || seen.has(name + ship)) continue;
    seen.add(name + ship);
    const shape = shapeOf(familyOf(l), l.rocket, ship);
    near(tallOf(shape) / long, 1, 0.12, `${name}: height`);
    assert.ok(wideOf(shape) > wide * 0.8, `${name} is ${wideOf(shape)} m wide, and not ${wide}`);
  }
  assert.ok(seen.size > 30, `only ${seen.size} rockets`);
});

test('each stage has engines, a fuel, and burns for as long as one can', () => {
  for (const [key, { flight: { shape } }] of flights.map(f => [f.key, f])) {
    for (const s of [...shape.stages, shape.sides].filter(Boolean)) {
      assert.ok(s.long > 0.8 && s.long < 80 && s.wide > 0.4 && s.wide < 11, `${key}: ${s.long} by ${s.wide} m`);
      assert.ok(s.engines >= 1 && s.engines <= 35 && s.fuel, `${key}: engines`);
      assert.ok(s.burn > 20 && s.burn < 1300, `${key} burns for ${s.burn} s`);
    }
    assert.ok(enginesOf(shape) >= 1);
  }
  assert.equal(enginesOf(shapeOf('falcon-9')), 9);
  assert.equal(enginesOf(shapeOf('falcon-heavy')), 27);
  assert.ok(comesBack(shapeOf('falcon-9').stages[0]) && !comesBack(shapeOf('falcon-9').stages[1]));
});

test('their pieces are whole, and stand on top of each other', () => {
  for (const { key, flight: { shape } } of flights) {
    const pieces = piecesOf(shape),
      body = pieces.filter(p => p.stage !== undefined && !p.hidden).sort((a, b) => a.stage - b.stage);
    assert.equal(new Set(pieces.map(p => p.key)).size, pieces.length, `${key}: two pieces with the same name`);
    near(body[0].from, 0, 0.01, `${key} stands on the ground:`);
    body.slice(1).forEach((p, i) => near(p.from, body[i].to, 0.01, `${key}: stage ${p.stage + 1} on the one below:`));
    near(Math.max(...pieces.filter(p => p.part !== 'tower').map(p => p.to)), tallOf(shape), 0.6, `${key} ends at its tip:`);
    for (const { mesh, part, from, to } of pieces) {
      assert.ok(to > from, `${key}, ${part}`);
      const { corners, index, count } = mesh,
        at = new Float32Array(corners),
        faces = new Int8Array(corners);
      assert.ok(count > 20 && corners.byteLength === count * STRIDE, `${key}, ${part}: ${count} corners`);
      assert.ok(index.length % 3 === 0 && index.every(i => i < count), `${key}, ${part}: triangles`);
      let [low, high, wide] = [Infinity, -Infinity, 0];
      for (let i = 0; i < count; i++) {
        const [x, y, z] = at.subarray(i * 5, i * 5 + 3),
          n = faces.subarray(i * STRIDE + 12, i * STRIDE + 15);
        assert.ok(Math.abs(Math.hypot(...n) / 127 - 1) < 0.02, `${key}, ${part}: which way corner ${i} faces, ${n}`);
        [low, high, wide] = [Math.min(low, z), Math.max(high, z), Math.max(wide, Math.hypot(x, y))];
      }
      assert.ok(low > from - 4.5 && high < to + 4.5 && wide < 22, `${key}, ${part}: from ${low} to ${high}, ${wide} wide, and not from ${from} to ${to}`);
    }
  }
});

test('things happen one after the other', () => {
  for (const { key, flight } of flights) {
    const { stages, sides, nose, tower, end, press, quick } = flight.times;
    stages.forEach(({ light, cut, off }, i) => {
      assert.ok(light < cut && cut <= off, `${key}, stage ${i + 1}: ${light}, ${cut}, ${off}`);
      if (i) assert.ok(light >= stages[i - 1].off - 1.2, `${key}: stage ${i + 1} starts at ${light}, while the one below leaves at ${stages[i - 1].off}`);
    });
    if (sides) assert.ok(sides.cut <= sides.off && sides.off <= stages[0].off, `${key}: its sides leave at ${sides.off}`);
    assert.ok(quick > 20 && quick < 120 && press > quick * 0.7 && press < stages[0].cut + 40, `${key}: ${quick}, ${press}`);
    if (Number.isFinite(nose)) {
      assert.ok(nose > 60 && nose < end, `${key}: its nose opens after ${nose} s of ${end}`);
      assert.ok(flight.climb.height(nose) > 55, `${key}: its nose opens ${flight.climb.height(nose)} km up`);
    }
    if (tower) assert.ok(tower > 60 && tower < (Number.isFinite(nose) ? nose : end), `${key}: its tower leaves after ${tower} s`);
    const moments = momentsOf(flight);
    assert.deepEqual(moments, [...moments].sort((a, b) => a[1] - b[1]), key);
    assert.equal(new Set(moments.map(m => m[0])).size, moments.length, key);
    for (const what of ['leave', 'quick', 'press', 'end']) assert.ok(moments.some(m => m[0] === what), `${key}: ${what}`);
  }
});

test('they climb, lean over, and end up as fast as an orbit needs', () => {
  for (const { key, flight: { climb, end } } of flights) {
    let [high, far] = [climb.height(0), climb.far(0)];
    near(high, 0, 0.001, key);
    for (let t = 1; t <= climb.cut; t++) {
      assert.ok(climb.height(t) > high && climb.far(t) >= far, `${key} climbs after ${t} s`);
      [high, far] = [climb.height(t), climb.far(t)];
    }
    for (let t = 1; t < end; t++) {
      const push = (climb.speed(t + 1) - climb.speed(t)) * 1000;
      assert.ok(push > -30 && push < 95, `${key}: ${push} m/s more in one second, after ${t} s`);
      assert.ok(climb.lean(t) >= climb.lean(t - 1) - 0.8 && climb.lean(t) < 105, `${key} leans ${climb.lean(t)}° after ${t} s`);
    }
    assert.ok(climb.lean(4) < 6, `${key} goes straight up at first`);
    assert.ok(climb.speed(end) > 6.2 && climb.speed(end) < 8, `${key}: ${climb.speed(end)} km/s at the end`);
    assert.ok(climb.height(end) > 120 && climb.height(end) < 700, `${key}: ${climb.height(end)} km at the end`);
  }
});

test('where somebody has told when things happen, that is when they happen', () => {
  const told = flights.filter(f => f.l?.plan?.length > 4);
  assert.ok(told.length > 3, `${told.length} with a plan`);
  for (const { key, l, flight: { times } } of told) {
    const at = is => l.plan.find(([name]) => is.test(name))?.[1],
      cut = at(/^(MECO|BECO)$/);
    if (cut && !flights.find(f => f.l === l).flight.shape.sides) assert.equal(times.stages[0].cut, cut, `${key}: first cutoff`);
    const nose = at(/^Fairing/);
    if (nose && Number.isFinite(times.nose)) near(times.nose, nose, 25, `${key}: nose`);
    const press = at(/^Max-?Q/);
    if (press) assert.equal(times.press, press, `${key}: max q`);
  }
});

test('what has let go stays behind, and never comes through what goes on', () => {
  for (const { key, flight } of flights) {
    const { pieces, times } = flight,
      gone = pieces
        .map(p => ({ p, off: p.part === 'sides' ? times.sides.off : p.stage !== undefined ? times.stages[p.stage].off : p.half !== undefined ? times.nose : p.part === 'tower' ? times.tower : NaN }))
        .filter(({ off }) => Number.isFinite(off));
    for (const { p, off } of gone) {
      const find = t => flight.piecesAt(t).find(q => q.p === p),
        before = find(off - 0.01),
        after = find(off + 0.05);
      assert.ok(before && after, `${key}: ${p.key} is gone at once`);
      // It doesn't jump when it lets go.
      const middle = q => {
        const m = [p.spot?.[0] ?? 0, p.spot?.[1] ?? 0, (p.from + p.to) / 2];
        return q.at.map((a, i) => a + dot(q.turn[i], m));
      };
      near(len(middle(before).map((a, i) => a - middle(after)[i])), 0, 0.6, `${key}: ${p.key} jumps by`);
      // And soon it is far away, below the rest or at its side.
      const later = find(off + 6);
      if (later) assert.ok(len(middle(later).map((a, i) => a - middle(before)[i])) > 6, `${key}: ${p.key} is still there after 6 s`);
      for (const q of [before, after, later].filter(Boolean)) {
        for (let i = 0; i < 3; i++) near(len(q.turn[i]), 1, 1e-6, `${key}: ${p.key} keeps its size`);
        near(dot(cross(q.turn[0], q.turn[1]), q.turn[2]), 1, 1e-6, `${key}: ${p.key} is not mirrored`);
      }
    }
  }
});

test('the fire goes on and off with the engines', () => {
  const f = get('falcon-9'),
    { stages } = f.times,
    of = t => f.firesAt(t).map(({ p }) => p.key);
  assert.equal(f.firesAt(-20).length, 0);
  assert.deepEqual(of(10), ['stage0']);
  assert.deepEqual(of(stages[1].light + 20), ['stage1']);
  assert.equal(f.firesAt(f.end + 10).length, 0);
  const shuttle = get('falcon-heavy'),
    power = shuttle.firesAt(20);
  assert.ok(power.length === 3 && power.every(p => p.power > 0.9 && p.power <= 1), 'three rockets side by side');
  for (const { key, flight } of flights)
    for (let t = -10; t < flight.end + 20; t += 1.7)
      for (const { power, fuel, p } of flight.firesAt(t)) assert.ok(power > 0 && power <= 1 && fuel && p.engines?.length, `${key}, after ${t} s`);
});

test('the film of a flight', () => {
  for (const { key, flight } of flights)
    for (const sun of SUNS) {
      const film = filmOf(flight, sun);
      assert.ok(film.takes > 60 && film.takes < 150, `${key} takes ${film.takes} s`);
      assert.ok(film.from < film.arrives && film.arrives < 0 && film.to > flight.end);
      near(film.seen(film.from), 0, 1e-9);
      near(film.seen(film.to), film.takes, 0.02);
      let before = null;
      for (let s = 0; s < film.takes; s += 0.25) {
        const t = film.when(s),
          shot = film.shot(t),
          away = awayFor(flight, t, shot, ROOM);
        near(film.seen(t), s, 0.01, `${key}: there and back at ${s} s:`);
        assert.ok([...Object.values(shot), away].every(Number.isFinite), `${key} at ${s} s`);
        assert.ok(shot.lat > -12 && shot.lat < 45 && shot.fit > 1 && shot.fit < 4 && shot.far >= 0 && shot.far <= 1, `${key} at ${s} s: ${JSON.stringify(shot)}`);
        assert.ok(away * 1000 > flight.span(t).long * 0.5, `${key} at ${s} s: ${away} km away from ${flight.span(t).long} m`);
        // From the moment that it has come down to the pad, it never turns or comes closer in a rush.
        if (before && s > 6.5 && s < film.takes - 5) {
          assert.ok(Math.abs(shot.lon - before.shot.lon) * 4 < 60, `${key} at ${s} s: turns ${Math.abs(shot.lon - before.shot.lon) * 4}° in a second`);
          assert.ok(Math.abs(shot.lat - before.shot.lat) * 4 < 30, `${key} at ${s} s: tilts ${Math.abs(shot.lat - before.shot.lat) * 4}° in a second`);
          assert.ok(Math.abs(Math.log(away / before.away)) * 4 < 2.2, `${key} at ${s} s: comes closer by ${Math.exp(Math.abs(Math.log(away / before.away)) * 4)} in a second`);
        }
        before = { shot, away };
      }
    }
});

test('a curve goes through its points, and never beyond them', () => {
  const points = [[0, 1], [1, 3], [1.4, 3], [4, -2], [9, 5]],
    at = curve(points);
  for (const [x, y] of points) near(at(x), y, 1e-9);
  assert.deepEqual([at(-3), at(20)], [1, 5]);
  for (let i = 1; i < points.length; i++) {
    const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
    for (let u = 0; u <= 1; u += 0.05) {
      const y = at(x0 + (x1 - x0) * u);
      assert.ok(y >= Math.min(y0, y1) - 1e-9 && y <= Math.max(y0, y1) + 1e-9, `${y} between ${y0} and ${y1}`);
    }
  }
});

test('the pad leaves room for the rocket that stands on it', () => {
  for (const { key, flight } of flights.filter(f => !f.l))
    for (const afloat of [false, true]) {
      const { mesh, wide } = padOf(flight.shape, { afloat, stand: flight.stand }),
        at = new Float32Array(mesh.corners),
        r = flight.shape.stages[0].wide / 2;
      assert.ok(wide >= 16 && wide <= 78);
      for (let i = 0; i < mesh.count; i++) {
        const [x, y, z] = at.subarray(i * 5, i * 5 + 3);
        assert.ok(Number.isFinite(x + y + z));
        if (z > flight.stand + 0.2) assert.ok(Math.hypot(x, y) > r, `${key}: something of the pad is inside the rocket, at ${x}, ${y}, ${z}`);
        if (afloat) assert.ok(Math.abs(x) < SHIP[0] + 1 && Math.abs(y) < SHIP[1] + 1, `${key}: beside the ship, at ${x}, ${y}`);
      }
    }
});

test('it flies the way that it leans', () => {
  const f = get('falcon-9'),
    pad = { lat: 28.56, lon: -80.58 };
  for (const azimuth of [43, 90, 190]) {
    const [low, soon, later] = [0, 60, 300].map(t => poseAt(f, pad, azimuth, t));
    near(len(low.at) / 6378.137, 1, 0.004, 'it starts on the ground:');
    assert.ok(len(later.at) > len(soon.at) && len(soon.at) > len(low.at));
    for (const p of [low, soon, later]) {
      for (const [a, b] of [['x', 'y'], ['y', 'z'], ['z', 'x'], ['up', 'ahead']]) near(dot(p[a], p[b]), 0, 1e-6, `${a} and ${b}:`);
      near(dot(cross(p.x, p.y), p.z), 1, 1e-6);
      assert.ok(dot(p.ahead, p.z) >= -1e-9 && dot(p.up, p.z) > -0.3);
    }
    near(dot(low.z, low.up), 1, 1e-3, 'upright at first:');
    near(Math.acos(dot(low.up, later.up)) * 6371, f.climb.far(300), 1, 'as far over the ground as it has gone:');
    // It leaves in the way that it was asked to: so many degrees from north, to the east.
    const [north, east] = [[0, 0, 1], cross([0, 0, 1], low.up)];
    near((Math.atan2(dot(low.ahead, mul(east, 1 / len(east))), dot(low.ahead, north) / len(east)) * 180) / Math.PI, azimuth > 180 ? azimuth - 360 : azimuth, 0.01);
  }
});

test('what a rocket carries, by its name', () => {
  assert.deepEqual([loadOf('Starlink Group 10-38').many, loadOf('SatNet LEO Group 7').many, loadOf('Sentinel-6B').many], [true, true, false]);
  assert.match(loadOf('Crew-12', 'Crew Dragon 2').ship, /Dragon/);
});
