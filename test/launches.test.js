// The sky filling up: which satellites were up when.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { launchesOf, momentOf, yearOf } from '../site/js/launches.js';

const list = JSON.parse(readFileSync(new URL('../site/data/satellites.json', import.meta.url))),
  NOW = Date.parse(list.at);

test('a moment is a year with a fraction, and back', () => {
  assert.equal(yearOf(Date.parse('2019-01-01')), 2019);
  assert.ok(Math.abs(yearOf(Date.parse('2019-07-02T12:00Z')) - 2019.5) < 1e-9);
  for (const day of ['1964-10-06', '2000-02-29', '2024-12-31', '2026-12-23']) assert.ok(Math.abs(momentOf(yearOf(Date.parse(day))) - Date.parse(day)) < 864e5, day);
});

test('every satellite goes up once, on its own day', () => {
  const all = launchesOf(list, NOW),
    byDay = day => list.launch.filter(d => d && d <= day).length;
  assert.equal(all.perYear.reduce((a, b) => a + b, 0), list.count);
  assert.equal(all.upBy(all.last), list.count);
  assert.equal(all.upBy(all.first), 0);
  for (const day of ['1975-01-01', '1999-06-15', '2019-12-31', '2024-05-10']) assert.ok(Math.abs(all.upBy(yearOf(Date.parse(day)) + 1e-3) - byDay(day)) < 40, day);
  let last = 0;
  for (let year = all.first; year <= all.last; year += 0.1) {
    assert.ok(all.upBy(year) >= last);
    last = all.upBy(year);
  }
  assert.ok(Math.abs(all.upBy(all.half) - list.count / 2) < 150, 'half of them are up by then');
  assert.equal(all.perYear[all.busiest.year - all.first], all.busiest.count);
});

test('a satellite without a date goes by its number, and nothing goes up tomorrow', () => {
  const { born } = launchesOf({ launch: ['2025-03-01', '', '', '2030-01-01'], intl: ['2025-040A', '2025-040B', '2026-001A', '2026-002A'] }, Date.parse('2026-06-01'));
  assert.equal(born[1], born[0]);
  assert.equal(Math.floor(born[2]), 2026);
  assert.ok(born[3] <= yearOf(Date.parse('2026-06-01')));
});
