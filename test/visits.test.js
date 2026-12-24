// The counter: what GoatCounter gets to know about a visit, and how its answers are read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { countIn, countUrl, sayVisits, totalUrls } from '../site/js/visits.js';
import { num } from '../site/js/words.js';

test('a visit tells which website led here, and nothing else about the visitor', () => {
  const url = new URL(countUrl({ from: 'https://news.ycombinator.com/item?id=1', account: 'afar', salt: 'abcde' }));
  assert.equal(url.origin + url.pathname, 'https://afar.goatcounter.com/count');
  assert.deepEqual(Object.fromEntries(url.searchParams), { p: '/', t: 'Afar', r: 'https://news.ycombinator.com/item?id=1', rnd: 'abcde' });
  assert.deepEqual([...new URL(countUrl()).searchParams.keys()], ['p', 't', 'rnd']);
  assert.notEqual(countUrl(), countUrl()); // or the browser would not ask again
  assert.equal(new URL(countUrl({ robot: true })).searchParams.get('b'), '153');
});

test('the numbers come as text, with thin spaces', () => {
  assert.equal(countIn({ count: '7' }), 7);
  assert.equal(countIn({ count: '1\u202f234' }), 1234);
  assert.equal(countIn({ count: '1\u2009234\u2009567' }), 1234567);
  for (const odd of [null, {}, { count: '' }, { count: 'forbidden' }, { count: '-3' }, { error: 'no' }]) assert.equal(countIn(odd), null);
  assert.equal(totalUrls('afar').length, 3);
  for (const url of totalUrls('afar')) assert.match(url, /^https:\/\/afar\.goatcounter\.com\/counter\/TOTAL\.json(\?start=(week|month))?$/);
});

test('what the page says about them', () => {
  assert.equal(sayVisits([null, null, null], num), ''); // blocked, or not allowed to see them
  assert.equal(sayVisits([0, 0, 0], num), '');
  assert.equal(sayVisits([1, 1, 1], num), '1 visit since December 24, 2026.');
  assert.equal(sayVisits([1234, 1234, 1234], num), '1,234 visits since December 24, 2026.'); // the first week
  assert.equal(sayVisits([12345, 4000, 900], num), '12,345 visits since December 24, 2026, 4,000 in the last 30 days and 900 in the last 7.');
  assert.equal(sayVisits([12345, null, 900], num), '12,345 visits since December 24, 2026, 900 in the last 7 days.');
  assert.equal(sayVisits([1000, 1000, 900], num), '1,000 visits since December 24, 2026, 900 in the last 7 days.'); // the second week
});
