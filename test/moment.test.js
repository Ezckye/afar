// The clock that the picture moves by. A clip takes it over for a while.
import test from 'node:test';
import assert from 'node:assert/strict';
import { holdAt, letRun, moment, since } from '../site/js/moment.js';

test('the clock of the picture is the one of the browser', () => {
  const a = performance.now(),
    b = moment();
  assert.ok(b >= a && b - a < 50);
  assert.equal(since(1234), 1234);
});

test('a clip holds it, and afterwards nobody goes back in time', () => {
  const before = moment();
  holdAt(before + 60e3); // a clip of a minute, made in no time
  assert.equal(moment(), before + 60e3);
  assert.equal(moment(), before + 60e3, 'and there it stands');
  letRun();
  const after = moment();
  assert.ok(after >= before + 60e3 && after < before + 61e3);
  assert.ok(Math.abs(since(performance.now()) - moment()) < 50, 'what the browser says about its pictures fits');
  holdAt(after + 5); // this one takes longer to make than it lasts
  const until = performance.now() + 30;
  while (performance.now() < until);
  letRun();
  assert.ok(moment() >= after + 30);
  letRun();
  assert.ok(moment() >= after + 30, 'letting go twice changes nothing');
  holdAt(moment() + 100);
  const last = moment(),
    asked = performance.now() - 40; // the browser had asked for its next picture before the clip was over
  letRun();
  assert.ok(since(asked) >= last, 'nor does its first picture after a clip');
});
