import test from 'node:test';
import assert from 'node:assert/strict';
import { arrived, farTo, lateBy, lightAt, telescopeFor } from '../site/js/mirror.js';
import * as TEXTS from '../site/js/about/mirror.js';

test('light needs about two and a half seconds to the Moon and back', () => {
  const all = Array.from({ length: 800 }, (_, i) => lateBy(farTo(Date.UTC(2026, 0, 1) + i * 12 * 36e5)));
  assert.ok(Math.min(...all) > 2.31 && Math.min(...all) < 2.37, Math.min(...all));
  assert.ok(Math.max(...all) > 2.63 && Math.max(...all) < 2.67, Math.max(...all));
  assert.ok(Math.abs(lateBy(35786) - 0.24) < 0.002 && Math.abs(lateBy(1.5e6) - 10) < 0.01);
});
test('it sets out, turns at the mirror and comes back', () => {
  assert.deepEqual(lightAt(0, 2.5), { x: 0, back: false });
  assert.deepEqual(lightAt(1.25, 2.5), { x: 1, back: true });
  assert.ok(Math.abs(lightAt(2.4, 2.5).x - 0.08) < 1e-9 && lightAt(-0.1, 2.5).back);
});
test('the mirror shows the last picture that has arrived, and nothing before', () => {
  assert.equal(arrived([], 5000, 2500), -1);
  assert.equal(arrived([3000, 4000], 5000, 2500), -1);
  assert.equal(arrived([5000, 1000, 2400, 2600], 5000, 2500), 2);
});
test('one would have to be 50 km wide to show a finger', () => assert.ok(Math.abs(telescopeFor(0.01, 768800) - 51.6) < 0.1));
test('its texts are clean', () => {
  const walk = v => (typeof v === 'string' ? assert.doesNotMatch(v, /[—'"]| {2}/, v) : Object.values(v).forEach(walk));
  walk(TEXTS);
});
