// When the graphics fail, the page starts over by itself, but not again and again.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { startOver } from '../site/js/again.js';

test('the page starts over once, and once more only when it has worked for a while', () => {
  const kept = new Map();
  let loads = 0;
  globalThis.sessionStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, String(v)) };
  globalThis.location = { reload: () => loads++ };
  mock.timers.enable({ apis: ['Date', 'setTimeout'], now: Date.UTC(2026, 11, 25) });
  assert.equal(startOver(), true);
  assert.equal(loads, 0, 'not at once');
  mock.timers.tick(1500);
  assert.equal(loads, 1);
  assert.equal(startOver(), false, 'it failed again right away');
  mock.timers.tick(59e3);
  assert.equal(startOver(300), true, 'a minute later it may try again');
  mock.timers.tick(300);
  assert.equal(loads, 2);
  sessionStorage.getItem = () => {
    throw new Error('no storage in this window');
  };
  mock.timers.tick(1e7);
  assert.equal(startOver(), false, 'without a memory it could go on for ever');
  mock.timers.reset();
  delete globalThis.sessionStorage;
  delete globalThis.location;
});
