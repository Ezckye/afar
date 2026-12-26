import test from 'node:test';
import assert from 'node:assert/strict';
import { FROM, STOPS, UNTIL, aboard, pace, readVisitor, stageOf } from '../site/js/visitor.js';
import { AU, planet } from '../site/js/astro.js';
import { len, sub } from '../site/js/math.js';
import * as TEXTS from '../site/js/about/visitor.js';

test('it passes the planets when and where it did', () => {
  // As published: https://en.wikipedia.org/wiki/3I/ATLAS
  for (const [key, day, au] of [['mars', '2025-10-03', 0.194], ['venus', '2025-11-03', 0.649], ['earth', '2025-12-19', 1.798], ['jupiter', '2026-03-16', 0.358]]) {
    let best = [9, 0];
    for (let h = -240; h <= 240; h += 2) {
      const ms = Date.parse(`${day}T00:00Z`) + h * 36e5,
        d = len(sub(aboard(ms).at, planet(key, ms))) / AU;
      if (d < best[0]) best = [d, ms];
    }
    assert.ok(Math.abs(best[0] - au) < 0.002, `${key}: ${best[0]}`);
    assert.equal(new Date(best[1]).toISOString().slice(0, 10), day, key);
  }
});
test('speed, light and warmth', () => {
  const near = aboard(STOPS.summer.ms),
    far = aboard(Date.UTC(2035, 0, 1));
  assert.ok(Math.abs(near.speed - 68) < 0.6 && Math.abs(far.speed - 58) < 0.6, `${near.speed} ${far.speed}`);
  assert.ok(Math.abs(near.au - 1.3565) < 1e-3 && near.warm < -30 && near.warm > -40, near.warm);
  assert.ok(far.au > 100 && far.warm < -240);
});
test('the film takes about a minute and a half, and tells everything', () => {
  const seen = new Set();
  let s = 0;
  for (let ms = FROM; ms < UNTIL; ms += pace(ms) * 100, s += 0.1) seen.add(stageOf(ms));
  assert.ok(s > 60 && s < 110, s);
  assert.deepEqual([...seen], Object.keys(TEXTS.SAY));
  for (const key of Object.keys(STOPS)) assert.equal(stageOf(STOPS[key].ms), key);
});
test('addresses and texts', () => {
  assert.deepEqual(readVisitor(''), { stop: '' });
  for (const what of ['venus', 'constructor']) assert.equal(readVisitor(what), null);
  const walk = v => (typeof v === 'string' ? assert.doesNotMatch(v, /[—'"]| {2}/, v) : Object.values(v).forEach(walk));
  walk(TEXTS);
  assert.deepEqual(Object.keys(TEXTS.STOPS), Object.keys(STOPS));
});
