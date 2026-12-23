// Eruptions and the solar wind.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { earth, DAY, AU } from '../site/js/astro.js';
import { len } from '../site/js/math.js';
import { makeStorm, frontShape, windMap, windAxes, sunLongitude, R0 } from '../site/js/storm.js';
import { trim } from '../site/js/eruption.js';

const saved = name => JSON.parse(readFileSync(new URL(`../site/data/${name}.json`, import.meta.url))).storms;

test('every eruption reaches Earth when NASA says, or when it was felt', () => {
  const aimed = [...saved('may2024'), ...saved('storms')].filter(s => s.shock ?? s.earth);
  assert.ok(aimed.length > 5);
  for (const s of aimed) {
    const when = s.shock ?? s.earth,
      front = makeStorm(s).reach(when);
    assert.ok(
      Math.abs(front / len(earth(when)) - 1) < 0.01,
      `${s.id} is at ${front / AU} AU when it should be here`,
    );
  }
});

test('eruptions only move outward, and settle toward the speed of the wind', () => {
  for (const s of saved('may2024')) {
    const storm = makeStorm(s, 420);
    let last = 0;
    for (let ms = s.t0; ms < s.t0 + 5 * DAY; ms += DAY / 24) {
      const nose = storm.nose(ms);
      assert.ok(nose >= last, `${s.id} went backward`);
      last = nose;
    }
    const early = Math.abs(storm.speed(s.t0) - storm.wind),
      late = Math.abs(storm.speed(s.t0 + 4 * DAY) - storm.wind);
    assert.ok(late <= early);
  }
});

test('the front is farthest out at its nose', () => {
  assert.equal(frontShape(0, 45), 1);
  assert.ok(frontShape(20, 45) < 1 && frontShape(44, 45) < frontShape(20, 45));
});

test('a steady wind comes from every side of the Sun', () => {
  const now = Date.parse('2026-12-23T00:00Z'),
    steady = Array.from({ length: 27 * 24 }, (_, i) => [now - i * 36e5, 400, 5]),
    { speed } = windMap(steady, now);
  assert.equal(speed.length, 360);
  assert.ok(speed.every(v => Math.abs(v - 400) < 1));
});

test('a fast stream comes from the side of the Sun that faced us when it left', () => {
  // Seen from Earth, the Sun turns once in 27.27 days. This stream passed half a turn ago.
  const now = Date.parse('2026-12-23T00:00Z'),
    halfTurn = now - (27.27 / 2) * DAY,
    hourly = Array.from({ length: 27 * 24 }, (_, i) => now - i * 36e5),
    { speed } = windMap(
      hourly.map(t => [t, Math.abs(t - halfTurn) < DAY ? 800 : 400, 5]),
      now,
    ),
    from = speed.indexOf(Math.max(...speed));
  const degrees = radians => (radians * 180) / Math.PI,
    facingUs = degrees(sunLongitude(earth(now)) - (windAxes.turn * now) / 1000),
    turnedOnItsWay = degrees((windAxes.turn * AU) / 800),
    expected = facingUs + 180 + turnedOnItsWay,
    off = ((((from - expected) % 360) + 540) % 360) - 180;
  assert.ok(Math.abs(off) < 15, `it is drawn ${off} degrees from where it left`);
});

const record = {
  activityID: '2026-12-21T16:24:00-CME-001',
  startTime: '2026-12-21T16:24Z',
  sourceLocation: 'S10W05',
  cmeAnalyses: [
    {
      isMostAccurate: true,
      speed: 385,
      latitude: -4,
      longitude: 12,
      halfAngle: 30,
      time21_5: '2026-12-21T23:00Z',
      enlilList: [
        { modelCompletionTime: '2026-12-22T01:00Z', estimatedShockArrivalTime: '2026-12-26T00:00Z', kp_90: 5 },
        {
          modelCompletionTime: '2026-12-22T09:00Z',
          estimatedShockArrivalTime: '2026-12-25T12:00Z',
          isEarthGB: true,
          kp_90: 2,
          kp_180: 4,
        },
        { estimatedShockArrivalTime: '2026-12-24T00:00Z' },
      ],
    },
    {
      isMostAccurate: false,
      speed: 900,
      latitude: 0,
      longitude: 0,
      halfAngle: 20,
      time21_5: '2026-12-21T19:00Z',
    },
  ],
  linkedEvents: [{ activityID: 'shock-at-stereo' }, { activityID: 'shock-at-earth' }],
};
test('NASA’s records are read correctly', () => {
  const felt = new Map([['shock-at-earth', Date.parse('2026-12-25T10:00Z')]]),
    s = trim(record, felt);
  assert.equal(s.v, 385, 'uses the most accurate measurement');
  assert.equal(s.earth, Date.parse('2026-12-25T12:00Z'), 'uses the last finished model run');
  assert.equal(s.glancing, 1);
  assert.deepEqual(s.kp, [2, 4]);
  assert.equal(s.shock, Date.parse('2026-12-25T10:00Z'), 'ignores shocks felt by craft elsewhere');
  assert.equal(trim({ ...record, linkedEvents: [{ activityID: 'shock-at-stereo' }] }, felt).shock, undefined);
  assert.equal(trim({ activityID: 'x', cmeAnalyses: [] }), null, 'nobody has measured it yet');
});

test('the clock starts where NASA starts it', () => {
  const [s] = saved('may2024');
  assert.ok(Math.abs(makeStorm(s).nose(s.t0) / R0 - 1) < 1e-6);
});
