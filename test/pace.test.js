// How sharp the picture is follows what a device can do.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePace } from '../site/js/pace.js';

/** The pixels of each step, next to those of the first. */
const PIXELS = [1, 0.7, 0.5, 0.35, 0.25, 0.18, 0.12];
/**
 * Draw for so many seconds on a make-believe device. `work(now)` is how long its graphics card takes for all the pixels, and `rest` what
 * takes as long however few there are. Every `refresh` ms the screen shows a new picture. If it is `strict`, a late picture waits for the next time.
 */
function draw(pace, seconds, { work, rest = 1, refresh = 1000 / 60, strict = false, hiccup = () => 0, from = 1000 }) {
  let now = from,
    n = 0;
  const seen = [];
  while (now < from + seconds * 1000) {
    const cost = work(now - from) * PIXELS[pace.step] + rest,
      gap = (strict ? Math.ceil(cost / refresh) * refresh : Math.max(refresh, cost)) + hiccup(n++);
    now += gap;
    if (pace.note(gap, now)) seen.push([Math.round(now - from), pace.step]);
  }
  return { changes: seen, now };
}

test('a quick device draws everything as sharp as it can', () => {
  for (const refresh of [1000 / 60, 1000 / 120]) {
    const pace = makePace(PIXELS.length);
    assert.deepEqual(draw(pace, 60, { work: () => 5, refresh }).changes, []);
  }
});

test('a slow one draws less within seconds, and then stays with it', () => {
  for (const strict of [false, true])
    for (const work of [24, 33, 48, 70, 110]) {
      const pace = makePace(PIXELS.length),
        first = draw(pace, 8, { work: () => work, strict });
      assert.ok(work * PIXELS[pace.step] + 1 < 23, `${work} ms, ${strict ? 'strict' : 'free'}: still slow at step ${pace.step}`);
      // Once in a while it tries whether more is possible by now. That may not happen all the time.
      const { changes } = draw(pace, 120, { work: () => work, strict, from: first.now });
      assert.ok(changes.length <= 14, `${work} ms, ${strict ? 'strict' : 'free'}: ${changes.length} changes in two minutes`);
      const { changes: late } = draw(pace, 120, { work: () => work, strict, from: first.now + 130e3 });
      assert.ok(late.length <= 4, `${late.length} changes in two more`);
    }
});

test('a phone that saves power shows 30 pictures a second, and that is no reason to draw less', () => {
  const pace = makePace(PIXELS.length);
  const { changes, now } = draw(pace, 10, { work: () => 6, refresh: 1000 / 30 });
  assert.equal(pace.step, 0);
  assert.ok(changes.length <= TRIED, `${changes.length} changes`);
  assert.deepEqual(draw(pace, 120, { work: () => 6, refresh: 1000 / 30, from: now }).changes, [], 'it has learned that');
  // Later it is plugged in, and something hard to draw comes.
  draw(pace, 5, { work: () => 6, from: now + 130e3 });
  draw(pace, 8, { work: () => 60, from: now + 140e3 });
  assert.ok(pace.step >= 3);
});
const TRIED = 4;

test('one that takes a third of a second for each picture gets help as well', () => {
  const pace = makePace(PIXELS.length);
  draw(pace, 20, { work: () => 340, rest: 4 });
  assert.equal(pace.step, PIXELS.length - 1);
});

test('hiccups while something loads change nothing', () => {
  const pace = makePace(PIXELS.length);
  assert.deepEqual(draw(pace, 60, { work: () => 8, hiccup: n => (n % 9 === 4 ? 45 : n % 131 === 7 ? 600 : 0) }).changes, []);
});

test('when it gets easier, the picture gets sharp again', () => {
  const pace = makePace(PIXELS.length),
    heavy = draw(pace, 10, { work: () => 90 });
  assert.ok(pace.step >= 4);
  pace.elsewhere();
  draw(pace, 16, { work: () => 6, from: heavy.now });
  assert.equal(pace.step, 0);
});

test('there is a lightest way to draw, and a place to start from', () => {
  const pace = makePace(3, { at: 9 });
  assert.equal(pace.step, 2);
  draw(pace, 20, { work: () => 900 / 5 });
  assert.equal(pace.step, 2);
  const only = makePace(1);
  assert.deepEqual(draw(only, 20, { work: () => 100 }).changes, []);
});
