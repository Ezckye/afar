import test from 'node:test';
import assert from 'node:assert/strict';
import { THINGS, TUBES, came, click, perSecond, readGrains } from '../site/js/grains.js';
import * as TEXTS from '../site/js/about/grains.js';

test('how many grains there are', () => {
  assert.ok(Math.abs(perSecond('pluto') - 0.537) < 0.01, perSecond('pluto'));
  assert.ok(Math.abs(1 / perSecond('faintest') / 86400 - 86) < 2);
  const minute = 1 / perSecond('faintest', 'hubble');
  assert.ok(minute > 50 && minute < 75, minute); // as those who made that photo say: about one a minute
  assert.ok(Math.abs(perSecond('sirius') / perSecond('andromeda') / 100 ** (4.9 / 5) - 1) < 1e-9);
});
test('chance is fair', () => {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const mean of [0.02, 3, 500]) {
    const all = Array.from({ length: 20000 }, () => came(mean, random)),
      middle = all.reduce((a, b) => a + b) / all.length,
      wide = all.reduce((a, b) => a + (b - middle) ** 2, 0) / all.length;
    assert.ok(Math.abs(middle / mean - 1) < 0.15 && Math.abs(wide / mean - 1) < 0.15, `${mean}: ${middle}, ${wide}`);
  }
  assert.equal(came(0), 0);
});
test('addresses', () => {
  assert.deepEqual(readGrains(''), { thing: 'pluto', tube: 'eye' });
  assert.deepEqual(readGrains('quasar/hubble'), { thing: 'quasar', tube: 'hubble' });
  for (const what of ['moon', 'pluto/spoon', 'pluto/eye/x', 'constructor', 'pluto/toString']) assert.equal(readGrains(what), null, what);
});
test('sound and texts', () => {
  assert.ok(click().every(x => Math.abs(x) <= 1));
  const walk = v => (typeof v === 'string' ? assert.doesNotMatch(v, /[—'"]| {2}/, v) : Object.values(v).forEach(walk));
  walk(TEXTS);
  for (const key of Object.keys(THINGS)) assert.equal(TEXTS.NAMES[key].length, 3);
  for (const key of Object.keys(TUBES)) assert.equal(TEXTS.INTO[key].length, 4);
});
