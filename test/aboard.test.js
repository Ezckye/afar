import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  END, FIRST, HOUR, LAND, MOON_WIDE, SPOT, START, UP,
  aboardWhat, crosses, filmOf, from, landAt, lineAt, lineFrom, litAt, looksAt, overCity, overGround, readAboard, seenAt, shineAt, speedPast, stageAt, stagesFor, tumbling, viewAt, wideFrom,
} from '../site/js/aboard.js';
import { later, rowsOf, twist } from '../site/js/tumble.js';
import { SOLUTIONS, momentOf, refine, takeOn } from '../tools/apophis.mjs';
import { horizonAt, shapeOfApophis, upFor } from '../tools/apophis-spot.mjs';
import { closestToMoon, placeAt } from '../site/js/flybys.js';
import { AU, DAY, EARTH_R, earth } from '../site/js/astro.js';
import { FULL_MOON } from '../site/js/swap.js';
import { DEG, RAD, TAU, add, angle, apply, cross, dot, len, mul, sub, unit } from '../site/js/math.js';
import { fromRow } from '../site/js/place.js';
import { ABOARD, SAY, SEE, SEEN } from '../site/js/about/aboard.js';

const read = name => JSON.parse(readFileSync(new URL(`../site/data/${name}`, import.meta.url))),
  near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not within ${by} of ${b}`),
  pass = read('flybys.json').great.find(p => p.des === '99942'),
  ride = tumbling(pass),
  PLACES = read('places.json').map(fromRow),
  SHANGHAI = PLACES.find(p => p.name === 'Shanghai');

/** What all of its turning adds up to, along the axes of the sky. Without a pull it stays the same. */
const whole = ({ heavy, turn, spin }) => apply(rowsOf(turn), spin.map((v, i) => v * heavy[i])); // prettier-ignore
/** How long it takes to sway around that once, and to roll around its own long axis once, in hours, if nothing pulls at it. */
function periodsOf({ heavy, turn, spin }) {
  const axis = unit(whole({ heavy, turn, spin })),
    x = unit(cross(axis, [0.3, 0.5, 0.8])),
    y = cross(axis, x),
    marks = [];
  let [state, sway, roll, last] = [[turn, spin], 0, 0, null];
  for (let t = 0; marks.length < 5; t += 0.1) {
    const rows = rowsOf(state[0]),
      [a, b, c] = [0, 1, 2].map(k => rows.map(row => row[k])), // its own axes in the sky
      now = [Math.atan2(dot(c, y), dot(c, x)), Math.atan2(dot(a, axis), dot(b, axis))];
    if (last) {
      const [on, over] = now.map((v, i) => v - last[i] - TAU * Math.round((v - last[i]) / TAU));
      sway += on;
      if (Math.floor(roll / TAU) !== Math.floor((roll + over) / TAU)) marks.push([t, sway]);
      roll += over;
    }
    last = now;
    state = later(heavy, state, 0.1);
  }
  const [a, b] = [marks[0], marks.at(-1)];
  return [(TAU * (b[0] - a[0])) / Math.abs(b[1] - a[1]), (b[0] - a[0]) / (marks.length - 1)];
}

test('Apophis lies there as two different solutions of the astronomers say', () => {
  const day = 2462239,
    there = Object.fromEntries(
      Object.entries(SOLUTIONS).map(([name, solution]) => {
        const fine = refine(solution);
        near(fine.tilt, solution.angles[1], 0.15, `${name}: the second angle`);
        return [name, takeOn(solution, day, fine, 0.4)];
      }),
    ),
    apart = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(unit4(a).reduce((sum, v, i) => sum + v * unit4(b)[i], 0)))) * DEG;
  assert.equal(START.at, momentOf(day));
  assert.ok(apart(there.A[0], START.turn) < 0.1 && len(sub(there.A[1], START.spin)) < 1e-5);
  // They were made for two days in the winter of 2012/13. More than sixteen years later they still nearly agree. The study says that models like these are up to 20° apart by then.
  assert.ok(apart(there.A[0], there['A*'][0]) < 10);
  const [sways, rolls] = periodsOf(START);
  near(sways, SOLUTIONS.A.sways, 0.01);
  near(rolls, SOLUTIONS.A.rolls, 0.3);
});
const unit4 = q => q.map(v => v / Math.hypot(...q));

test('left alone it goes on as before, and the pull of the Earth changes that as the study says', () => {
  let state = [START.turn, START.spin];
  const before = whole({ ...START, turn: unit4(START.turn) });
  for (let i = 0; i < 2000; i++) state = later(START.heavy, state, 0.05);
  assert.ok(len(sub(whole({ ...START, turn: state[0], spin: state[1] }), before)) < 1e-7 * len(before));
  // The near end is pulled more than the far one. That turns nothing that points right at the Earth or lies square to the way there, and the long end toward the Earth otherwise.
  for (const way of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) assert.ok(len(twist(START.heavy, way, 1)) < 1e-12);
  assert.ok(twist(START.heavy, unit([1, 1, 0]), 1)[2] > 0, 'from its long end toward the Earth');
  // Afterwards. Theirs: 24.5 to 27.5 hours, 230 to 290 hours, and its axis has moved by about 10°.
  const then = { heavy: START.heavy, turn: ride.turns.at(-1), spin: ride.spin },
    [sways, rolls] = periodsOf(then);
  assert.ok(sways > 24.5 && sways < 27.5, `${sways}`);
  assert.ok(rolls > 230 && rolls < 290, `${rolls}`);
  near(angle(whole(START), whole(then)) * DEG, 9.8, 2, 'its axis');
});

test('it passes the Earth and the Moon as the page says', () => {
  const far = len(from(ride, 0));
  near(far - EARTH_R, 31600, 60);
  for (const t of [-0.05, 0.05]) assert.ok(len(from(ride, t)) > far);
  near(wideFrom(far), 19.3, 0.1);
  near(wideFrom(far) / MOON_WIDE, 37, 0.5);
  near(speedPast(ride, 0), 7.4, 0.05);
  // Its year before and after: what the Earth still holds back is taken off first.
  const year = days => {
    const at = ms => add(earth(ms), placeAt(pass, ms)),
      ms = pass.at + days * DAY,
      speed = f => mul(sub(f(ms + 6e5), f(ms - 6e5)), 1 / 1200),
      ours = speed(earth),
      past = sub(speed(at), ours),
      v = add(ours, mul(past, Math.sqrt(dot(past, past) - (2 * 398600.4418) / len(placeAt(pass, ms))) / len(past))),
      size = -1.32712440018e11 / (dot(v, v) - (2 * 1.32712440018e11) / len(at(ms)));
    return 365.256 * (size / AU) ** 1.5;
  };
  const card = readFileSync(new URL('../site/js/app/cards/aboard.js', import.meta.url), 'utf8'),
    [, before, after] = card.match(/before: (\d+), year: (\d+)/);
  near(year(-2), +before, 0.6);
  near(year(2), +after, 0.6);
  // The Moon: a quarter of the way from us to it, four times as wide as at home for some hours, and wider than the Earth.
  const moon = closestToMoon(pass);
  near(moon.km / 384400, 0.25, 0.005);
  near((moon.at - pass.at) / HOUR, 17, 0.5);
  for (const t of [16, 17, 18, 19]) {
    const wide = 2 * Math.asin(1737.4 / seenAt(ride, 'moon', t).far) * DEG;
    assert.ok(wide > 3.4 * MOON_WIDE && wide > wideFrom(len(from(ride, t))), `${t} hours after`);
  }
  // A full Earth as bright as from the Moon, where it gives 40 to 60 times as much light as the full Moon gives us.
  const t = 12.9;
  assert.ok(litAt(ride, t) > 0.98);
  const there = (shineAt(ride, t) * (len(from(ride, t)) / 384400) ** 2) / FULL_MOON;
  assert.ok(there > 40 && there < 62, `${there}`);
});

test('we stand on a level place of its shape, with the horizon that it has there', async () => {
  const shape = await shapeOfApophis(),
    spot = mul(SPOT, 1000);
  assert.ok(shape.at.some(p => len(sub(p, spot)) < 0.01));
  assert.ok(angle(upFor(shape)(spot), UP) * DEG < 0.2, 'down is where all of it pulls');
  assert.ok(Math.hypot(...LAND.slope) < Math.tan(6 * RAD));
  for (const eye of [1.6, 4]) {
    const off = horizonAt(shape, spot, UP, eye).map((el, i) => el - lineAt(i * 10, eye));
    assert.ok(Math.sqrt(off.reduce((sum, v) => sum + v * v, 0) / off.length) < 1.6, `${eye} m`);
  }
});

test('the horizon is where the ground ends for somebody who looks along it', () => {
  for (const [x, y, z] of [[0, 0, 1.6], [-9, 4, 2.4], [6, -12, 5]])
    for (let az = 0; az < 360; az += 24) {
      let most = -Infinity;
      for (let far = 0.2; far < 300; far *= 1.004) most = Math.max(most, (landAt(x + far * Math.sin(az * RAD), y + far * Math.cos(az * RAD)) - z) / far);
      near(lineFrom([x, y, z], az), Math.atan(most) * DEG, 0.02, `${az}°`);
    }
});

test('the Earth comes up, rolls along the horizon, sinks in halfway and comes up again', () => {
  const over = (key, t, share = 0) => overGround(ride, key, t) + (share * wideFrom(len(from(ride, t)))) / 2,
    az = t => seenAt(ride, 'earth', t).az;
  assert.ok(over('earth', -5.1, 1) < 0 && over('earth', -4.7, 1) > 0, 'its upper edge comes up');
  assert.ok(over('earth', -0.5, -1) > 0 && over('earth', 0.2, -1) < 0, 'it touches the ground when it is closest');
  // Against the stars, to the left, and later with them, to the right.
  for (let t = -2; t < 2; t += 0.25) assert.ok(az(t + 0.25) < az(t), `${t}`);
  for (let t = 3.5; t < 25; t += 0.25) assert.ok(az(t + 0.25) > az(t), `${t}`);
  for (let t = 3; t < 5; t += 0.25) assert.ok(over('earth', t, 1) > 0, 'some of it stays in sight');
  const hidden = t => 0.5 - overGround(ride, 'earth', t) / wideFrom(len(from(ride, t)));
  assert.ok(hidden(4.5) > 0.5 && hidden(4.5) < 0.75);
  assert.ok(over('earth', 7.2, -1) > 0, 'clear of the ground again');
  const up = crosses(ride, 'earth', [8, 33]) - crosses(ride, 'earth', [-8, -2]);
  near(up, 29, 0.5, 'hours');
  // A thin crescent with the Sun right above it, and in the end a full Earth over a ground without any Sun.
  const [e, s] = ['earth', 'sun'].map(key => seenAt(ride, key, -4.4));
  assert.ok(litAt(ride, -4.4) < 0.05 && Math.abs(e.az - s.az) < 5 && s.el > e.el);
  assert.ok(litAt(ride, -3.6) < 0.1 && litAt(ride, 1.2) > 0.75);
  assert.ok(Math.abs(seenAt(ride, 'sun', 1.2).az - az(1.2)) > 120, 'the Sun is behind you');
  assert.ok(overGround(ride, 'sun', 10.5) > 0 && overGround(ride, 'sun', 12.5) < 0);
  // The shadow of the ground goes from your feet to your head in an hour and a half.
  const sets = eye => {
    let t = 9;
    while (seenAt(ride, 'sun', t).el > lineAt(seenAt(ride, 'sun', t).az, eye)) t += 0.01;
    return t;
  };
  near(sets(1.86) - sets(0.01), 1.5, 0.15);
  near(sets(0.01), 10.7, 0.1);
});

/** Where a direction is in a picture with that view, from 0 to 1 and from its upper left corner. Two of its three axes lie level, to the east and to the north. */
function inPicture(view, { shape, right = 0, bottom = 0 }, way) {
  const a = view.face * RAD,
    fwd = unit(sub([-view.beside * Math.cos(a), view.beside * Math.sin(a), view.over], view.eye)),
    side = unit(cross(fwd, [0, 0, 1])),
    zoom = 1 / Math.tan((view.fov / 2) * RAD),
    deep = dot(way, fwd);
  return { x: (1 - right * view.aside) / 2 + (dot(way, side) / deep) * (zoom / shape / 2), y: (1 - bottom * view.aside) / 2 - (dot(way, cross(side, fwd)) / deep) * (zoom / 2) };
}
const wayOf = (az, el) => [Math.cos(el * RAD) * Math.sin(az * RAD), Math.cos(el * RAD) * Math.cos(az * RAD), Math.sin(el * RAD)],
  ROOMS = {
    computer: { shape: 1.6, right: 0.3, top: 0.08 },
    'a very wide window': { shape: 2.2, right: 0.2, top: 0.07 },
    tablet: { shape: 0.75, right: 0.37, top: 0.07 },
    phone: { shape: 0.462, bottom: 0.12, top: 0.114 },
    'a phone with its card open': { shape: 0.462, bottom: 0.45, top: 0.114 },
    'a phone on its side': { shape: 2.16, right: 0.36, top: 0.16 },
    'an upright clip': { shape: 0.5625, bottom: 0.2, top: 0.03 },
    'a square clip': { shape: 1, bottom: 0.2, top: 0.03 },
    'a wide clip': { shape: 1.78, right: 0.3, top: 0.03 },
  };

test('whatever shape the picture has, the Earth is in it, and you stand beside it', () => {
  for (const [name, room] of Object.entries(ROOMS)) {
    const { shape, right = 0, bottom = 0, top } = room,
      open = bottom > 0.4; // then the card hides your legs
    let before;
    for (let t = FIRST; t <= END; t += 0.05) {
      const view = viewAt(ride, t, room),
        { eye, fov } = view,
        what = `${name}, ${t.toFixed(2)} hours`,
        at = way => inPicture(view, room, way),
        head = at(sub([0, 0, 1.86], eye)),
        feet = at(sub([0, 0, 0], eye)),
        line = at(wayOf(view.face, lineFrom(eye, view.face)));
      assert.ok(eye[2] - landAt(eye[0], eye[1]) > 0.49, `${what}: the camera is above the ground`);
      assert.ok(head.x > 0.4 && head.x < 0.9 * (1 - right), `${what}: you are at ${head.x}`);
      assert.ok(head.y > top + 0.1 && (open || feet.y < 1 - bottom), `${what}: from ${head.y} to ${feet.y}`);
      assert.ok(line.y > 0.3 && line.y < 0.8 && line.y < feet.y, `${what}: the horizon is at ${line.y}`);
      if (t > -4.6 && t < 13.1) {
        const { az, el, far } = seenAt(ride, 'earth', t),
          { x, y } = at(wayOf(az, el)),
          half = Math.tan((wideFrom(far) / 2) * RAD) / Math.tan((fov / 2) * RAD) / 2;
        assert.ok(x - half / shape > 0.015 && x + half / shape < head.x - 0.03, `${what}: the Earth is at ${x}`);
        if (t > -3.6) assert.ok(y - half > top + 0.02, `${what}: its upper edge is at ${y - half}`);
      }
      if (t > 14.9) {
        const { az, el } = seenAt(ride, 'moon', t),
          { x, y } = at(wayOf(az, el));
        assert.ok(x > 0.03 && x < head.x - 0.03 && y > top + 0.02 && y < line.y, `${what}: the Moon is at ${x}, ${y}`);
      }
      if (before) {
        // In the film, that is less than half a second.
        assert.ok(Math.abs(((view.face - before.face + 540) % 360) - 180) < 6 && Math.abs(fov - before.fov) < 5 && len(sub(eye, before.eye)) < 2, `${what}: no jumps`);
      }
      before = view;
    }
  }
  assert.ok(looksAt(ride, 13).moon === 0 && looksAt(ride, 14.9).moon === 1);
});

test('the film shows every city when it can be seen best, and nothing twice', () => {
  const kinds = {};
  PLACES.forEach((place, n) => {
    if (n % 5) return; // one in five will do
    const stages = stagesFor(ride, place),
      yours = stages.findIndex(([key]) => key === 'yours'),
      { long } = filmOf(stages);
    stages.forEach(([key, start, best, seconds], i) => {
      const next = stages[i + 1]?.[1] ?? END;
      assert.ok(next - start > 0.3 && best >= start - 1e-9 && best <= next && seconds >= 3, `${place.name}: ${key}`);
      assert.ok(SAY[key] && SEE[key], key);
    });
    assert.ok(long > 60 && long < 85, `${place.name}: ${long} seconds`);
    kinds[stages.map(([key]) => key).join(' ')] = true;
    if (yours < 0) return;
    // For the last 20 minutes it may be gone, if nothing else could begin so soon.
    for (let t = stages[yours][1]; t < stages[yours + 1][1] - 0.36; t += 0.1) {
      const { el, over } = overCity(ride, place, t);
      assert.ok(el > 3.5 && over > 0.4, `${place.name}, ${t.toFixed(1)} hours: ${el}° high, and ${over}° over the ground`);
    }
  });
  assert.ok(Object.keys(kinds).length >= 6);
  // In Shanghai it is before dawn, and people see it with the lights of their city below.
  const { el, sun } = overCity(ride, SHANGHAI, -3.1);
  assert.ok(el > 10 && sun < -9);
  // From most of the Pacific it can never be seen well.
  assert.ok(!stagesFor(ride, PLACES.find(p => p.name === 'Auckland')).some(([key]) => key === 'yours'));
});

test('a film goes on from one part to the next, and an address leads into the middle of it', () => {
  const stages = stagesFor(ride, SHANGHAI),
    film = filmOf(stages);
  near(film.at(0), FIRST, 1e-9);
  near(film.at(film.long), END, 1e-9);
  for (let u = 0.1; u <= film.long; u += 0.1) assert.ok(film.at(u) > film.at(u - 0.1), `${u}`);
  for (const [key, start, best] of stages) {
    near(film.at(film.when(best)), best, 1e-4);
    assert.equal(stageAt(stages, start + 1e-6), key);
    assert.equal(stageAt(stages, readAboard(aboardWhat({ at: start })).at), key, 'also with a rounded number');
  }
  for (const [at, what] of [[null, ''], [0, 'closest'], [-3.1, '3.1h-before'], [2, '2h-after'], [12.25, '12.25h-after']]) {
    assert.equal(aboardWhat({ at }), what);
    assert.deepEqual(readAboard(what), { at });
  }
  assert.deepEqual([readAboard('90h-after').at, readAboard('90h-before').at], [END, FIRST]);
  for (const wrong of ['3h', 'before', '3h-later', '-3h-after', 'h-after', '3.123h-after', 'closest/2', 'toString']) assert.equal(readAboard(wrong), null, wrong);
});

test('there is something to say about each part, and it fits on the picture', () => {
  const card = readFileSync(new URL('../site/js/app/cards/aboard.js', import.meta.url), 'utf8'),
    whole = /^[A-Z0-9“{].*[.”}]$/;
  assert.deepEqual(Object.keys(SAY), Object.keys(SEE));
  for (const [key, { line, why }] of Object.entries(SAY)) {
    assert.ok(line.replace(/\{\w+\}/g, 'San Francisco').length <= 62 && line.endsWith('.'), `${key}: ${line}`);
    assert.match(why, whole);
  }
  for (const [name, text] of Object.values(SEE)) assert.ok(name.length <= 26 && whole.test(text), `${name}: ${text}`);
  for (const text of [...ABOARD.text, ABOARD.clocks, ...ABOARD.stand, ...ABOARD.back, ABOARD.moon, ABOARD.changes, ...ABOARD.how, ...Object.values(SEEN)]) assert.match(text, whole);
  // Every gap in a sentence gets filled.
  for (const [, name] of JSON.stringify([ABOARD, SAY, SEE, SEEN]).matchAll(/\{(\w+)\}/g)) assert.match(card, new RegExp(`\\b${name}[:,]`), name);
  // How far off the tumbling may be, and how far one would have to walk then to have the same view.
  near((20 * RAD * 340) / 2, 60, 2);
});
