// The graphics settings: what can be chosen, and what follows from it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BRIGHT, CHOICES, POINTED, REST, WAYS, choose, grainOf, isUsual, namesOf, own, pauseAfter, read, stepsFor, wayOf } from '../site/js/settings.js';
import { ONE, WAY, gaugesOf, panel } from '../site/js/panel.js';

const AUTO = read(null);

test('whatever was saved, the choices make sense', () => {
  assert.equal(wayOf(AUTO, 2), 'auto');
  assert.deepEqual(read({ sharp: 0.3, rate: 'fast', detail: 7, names: null, bright: 99, more: 1 }), AUTO);
  assert.deepEqual(read('nonsense'), AUTO);
  const mine = { sharp: 0.75, rate: 30, detail: 'high', motion: 'calm', names: 'few', data: 'save', bright: BRIGHT.most };
  assert.deepEqual(read(mine), mine);
  for (const key in CHOICES) assert.ok(CHOICES[key].includes(AUTO[key]), key);
});

test('each of the four ways is known again on any screen, and a mix is none of them', () => {
  for (const ratio of [1, 1.25, 1.5, 2, 3])
    for (const key in WAYS) {
      const picked = { ...AUTO, ...WAYS[key](ratio) };
      assert.deepEqual(read(picked), picked, `${key} at ${ratio}`);
      assert.equal(wayOf(picked, ratio), key, `${key} at ${ratio}`);
    }
  assert.equal(wayOf({ ...AUTO, rate: 30 }, 2), null);
});

test('left to the page, it starts sharp and has lighter ways to fall back on', () => {
  for (const [ratio, wide, high, touch] of [
    [2, 1440, 900, false],
    [1, 1920, 1080, false],
    [1.25, 1536, 864, false],
    [3, 390, 844, true],
    [2, 2560, 1440, false],
    [1, 5120, 2880, false],
  ]) {
    const steps = stepsFor(AUTO, { ratio, wide, high, touch }),
      what = `${wide} x ${high} at ${ratio}`,
      work = steps.map(s => s.ratio ** 2 * (0.4 + 0.6 * s.detail));
    assert.ok(steps[0].ratio <= Math.min(ratio, 2) && steps[0].detail === 1, what);
    assert.ok(steps[0].ratio ** 2 * wide * high < 9.1e6, `${what}: too many pixels to begin with`);
    assert.ok(steps.length >= 4 && steps.length < 10, `${what}: ${steps.length} steps`);
    for (let i = 1; i < steps.length; i++) {
      assert.ok(steps[i].ratio <= steps[i - 1].ratio && steps[i].detail <= steps[i - 1].detail, what);
      assert.ok(work[i] < work[i - 1] * 0.95, `${what}: step ${i} is hardly lighter than the one before`);
      assert.ok(work[i] > work[i - 1] * 0.45, `${what}: step ${i} is a leap`);
    }
    assert.ok(work.at(-1) < 0.35 && steps.at(-1).ratio >= 0.55, what);
  }
});

test('what somebody chose is what they get', () => {
  const screen = { ratio: 2, wide: 1440, high: 900, touch: false };
  assert.deepEqual(stepsFor({ ...AUTO, sharp: 1, detail: 'high' }, screen), [{ ratio: 2, detail: 1.4 }]);
  assert.deepEqual(stepsFor({ ...AUTO, sharp: 1, detail: 'normal' }, { ...screen, ratio: 3 }), [{ ratio: 3, detail: 1 }]);
  assert.ok(stepsFor({ ...AUTO, sharp: 0.5 }, screen).every(s => s.ratio === 1));
  assert.ok(stepsFor({ ...AUTO, detail: 'low' }, screen).every(s => s.detail === 0.5));
});

test('the number of pictures a second fits the screen', () => {
  /** What comes out on a screen that shows a new picture every so often, if we wait at least this long. */
  const shown = (hertz, pause) => hertz / Math.max(1, Math.ceil((pause * hertz) / 1000 - 1e-9));
  for (const hertz of [60, 75, 90, 120, 144, 165, 240]) {
    assert.equal(shown(hertz, pauseAfter(AUTO, { moving: true })), hertz);
    const quiet = shown(hertz, pauseAfter(AUTO)),
      half = shown(hertz, pauseAfter({ ...AUTO, rate: 30 }, { moving: true }));
    assert.ok(quiet >= 55 && quiet <= 95, `${quiet} on a screen with ${hertz}`);
    assert.ok(half >= 25 && half <= 36, `${half} on a screen with ${hertz}`);
    assert.equal(shown(hertz, pauseAfter({ ...AUTO, rate: 'screen' }, { rests: true })), hertz);
  }
  // When nothing moves, fewer will do, unless somebody asked for more.
  assert.equal(pauseAfter(AUTO, { rests: true }), REST);
  assert.ok(pauseAfter({ ...AUTO, rate: 60 }, { rests: true }) < 16);
});

test('a choice is remembered, and only what differs from the usual', () => {
  const kept = {};
  globalThis.localStorage = { getItem: key => kept[key] ?? null, setItem: (key, value) => void (kept[key] = value) };
  choose({ rate: 30, bright: 1.2 });
  assert.deepEqual([own.rate, own.bright, own.sharp], [30, 1.2, 'auto']);
  assert.deepEqual(JSON.parse(kept['afar:graphics']), { rate: 30, bright: 1.2 });
  choose({ ...WAYS.auto(), bright: 1 });
  assert.equal(kept['afar:graphics'], '{}');
  delete globalThis.localStorage;
});

test('fewer names are the ones that matter most, and whatever is pointed at keeps its name', () => {
  const labels = [3, 20, 1, 8, 15, 4, 4.2, 5, 6, 7, 2, POINTED].map(rank => ({ rank }));
  assert.equal(namesOf(labels, { names: 'all' }), labels);
  assert.deepEqual(namesOf(labels, { names: 'none' }), [{ rank: POINTED }]);
  const few = namesOf(labels, { names: 'few' }).map(l => l.rank);
  assert.deepEqual(few, [POINTED, 20, 15, 8, 7, 6, 5]);
  assert.equal(namesOf(Array.from({ length: 12 }, () => ({ rank: 30 })), { names: 'few' }).length, 12, 'none of those that must be there is left out');
  assert.equal(labels[0].rank, 3, 'the list itself stays in its order');
});

test('maps get finer with more detail, and coarser with less', () => {
  assert.equal(grainOf(1), 1);
  assert.ok(grainOf(1.4) < 1 && grainOf(0.5) > 1);
  assert.equal(grainOf(0.8), 1, 'and stay the same while the page is only looking for its pace');
});

test('the panel has a word for every choice, and shows what was chosen', () => {
  assert.deepEqual(Object.keys(WAY), [...Object.keys(WAYS), 'own']);
  for (const [key, [name, called, line]] of Object.entries(ONE)) {
    assert.ok(name && /^$|^[A-Z].*\.$/.test(line), key);
    assert.equal(called.length, CHOICES[key]?.length ?? 0, key);
  }
  for (const key in CHOICES) assert.ok(ONE[key], key);
  const live = { w: 2880, h: 1800, whole: 2880 * 1800, rate: 60 },
    ticked = html => [...html.matchAll(/value="([^"]*)" data-set="(\w+)" checked/g)].map(m => `${m[2]}: ${m[1]}`),
    usual = panel(AUTO, { ratio: 2, live });
  assert.ok(isUsual(AUTO) && !usual.includes('Back to automatic') && !usual.includes('Your own'));
  assert.deepEqual(ticked(usual), ['way: auto', 'sharp: auto', 'rate: auto', 'detail: auto', 'names: all', 'motion: auto', 'data: auto']);
  const mine = { ...AUTO, rate: 30, sharp: 0.75, bright: 1.25 },
    mixed = panel(mine, { ratio: 2, live });
  assert.ok(!isUsual(mine) && mixed.includes('Back to automatic') && mixed.includes('125%'));
  assert.deepEqual(ticked(mixed).slice(0, 3), ['way: own', 'sharp: 0.75', 'rate: 30']);
  // Each choice comes back as what it was: a number as a number, a word as a word.
  for (const [key, all] of Object.entries(CHOICES)) for (const value of all) assert.ok(mixed.includes(`value="${value}" data-set="${key}"`), `${key}: ${value}`);
});

test('the panel says how much is drawn', () => {
  const [dots, rate] = gaugesOf({ w: 2880, h: 1800, whole: 2880 * 1800, rate: 59 });
  assert.deepEqual(dots, ['dots', '5.2 million', 'pixels, as many as your screen has']);
  assert.equal(rate[1], '59');
  assert.equal(gaugesOf({ w: 390, h: 844, whole: 390 * 844 * 4, rate: 0 })[0].slice(1).join(' '), '330,000 pixels, 25% of what your screen has');
  assert.equal(gaugesOf({ w: 1, h: 1, whole: 1, rate: 0 })[1][1], '…');
});
