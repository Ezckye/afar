import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { isBall } from '../site/js/scene/toss.js';
import { isUmbra } from '../site/js/scene/umbra.js';
import { isVoyage } from '../site/js/scene/voyage.js';

// On the sky and from the ground, the camera looks into a direction and at no thing. Zooming asks what it looks at all the same, and one that couldn't answer stopped it on all those pages.
test('whoever asks what the camera looks at is ready for nothing', () => {
  for (const [is, its] of [[isBall, 'toss:3'], [isUmbra, 'umbra:way'], [isVoyage, 'way:ship']]) {
    assert.equal(is(its), true);
    for (const other of [undefined, null, '', 'earth']) assert.equal(is(other), false, `${its} and ${other}`);
  }
});
test('nobody takes a thing for granted there', () => {
  const folder = new URL('../site/js/scene/', import.meta.url);
  for (const name of readdirSync(folder)) {
    const text = readFileSync(new URL(name, folder), 'utf8'),
      bad = text.match(/export const is[A-Z]\w* = (\w+) => \1\.\w+/);
    assert.equal(bad, null, `${name}: ${bad?.[0]}`);
  }
  assert.doesNotMatch(readFileSync(new URL('../site/js/app/navigate.js', import.meta.url), 'utf8'), /view\.focus\.\w/);
});
