import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as TEXTS from '../site/js/about/heart.js';
import { ENOUGH, HEARTS, KPC_LY, aboutStar, beatOf, closest, howMany, inGalaxy, knock, nameOf, pulsarsFrom, readHeart, slowed, standOf, thump } from '../site/js/heart.js';
import { angle, dot, len } from '../site/js/math.js';

const stars = pulsarsFrom(JSON.parse(readFileSync(new URL('../site/data/pulsars.json', import.meta.url)))),
  called = name => stars.find(s => s.name === name),
  near = (a, b, off, what) => assert.ok(Math.abs(a - b) <= off, `${what}: ${a} is not ${b}`);

test('the list has the pulsars that everybody knows', () => {
  assert.ok(stars.length > 4200);
  near(called('J1921+2153').turn, 1.3373, 1e-4, 'the first one that was found');
  near(called('J0534+2200').turn, 0.0334, 1e-4, 'the Crab');
  near(called('J0835-4510').turn, 0.0893, 1e-4, 'Vela');
  near(called('J0437-4715').ly, 512, 6, 'a close one');
  assert.equal(called('J0534+2200').home, 'the Crab Nebula');
  assert.equal(nameOf(called('J0835-4510')), 'PSR J0835−4510');
  // The Crab lies away from the middle of the Galaxy, and a cluster in the bulge close to it
  near(len(inGalaxy(called('J0534+2200').at)), 10.1, 0.2, 'the Crab from the middle');
  assert.ok(len(inGalaxy(called('J1748-2446ad').at)) < 3);
});

test('nearly every pulse has a star that keeps time to a thousandth', () => {
  const off = [];
  for (let rate = 40; rate <= 200; rate += 0.1) off.push(Math.abs(closest(stars, 60 / rate).turn / (60 / rate) - 1));
  off.sort((a, b) => a - b);
  assert.ok(off[Math.floor(off.length * 0.9)] < 0.001);
  assert.ok(off.at(-1) < 0.005);
  for (const rate of Object.values(HEARTS)) assert.ok(Math.abs(closest(stars, 60 / rate).turn * rate / 60 - 1) < 0.02, rate);
});

test('taps give a pulse, also with one too few and one too many', () => {
  const beats = Array.from({ length: ENOUGH }, (_, i) => 5000 + 850 * i + 25 * Math.sin(i * 2.1)),
    all = beatOf(beats);
  near(all.beat, 0.85, 0.004, 'beat');
  assert.equal(all.n, ENOUGH);
  assert.ok(all.off < 0.004 && all.short < 0.85 && all.long > 0.85);
  near(beatOf(beats.filter((_, i) => i !== 5)).beat, 0.85, 0.005, 'one left out');
  near(beatOf([...beats.slice(0, 6), beats[5] + 120, ...beats.slice(6)]).beat, 0.85, 0.005, 'one twice');
  assert.equal(beatOf([1, 2]), null);
  // The more beats, the fewer stars are left
  const left = [4, 8, 16].map(n => beatOf(beats.slice(0, n))).map(b => howMany(stars, b.beat, b.off));
  assert.ok(left[0] > left[1] && left[1] > left[2] && left[2] < 60, left.join());
});

test('what is said about one of them', () => {
  const s = called('J0332+5434'),
    a = aboutStar(s);
  near(a.apart, 214208, 100, 'km between two beats');
  near(a.age / 1e6, 5.5, 0.1, 'million years');
  near(a.fast, 105.5, 1, 'km/s');
  near(a.onTheWay / ((1.68 * KPC_LY * 31557600) / 0.71452), 1, 1e-6, 'beats on the way');
});

test('its beam comes by here once in each turn', () => {
  for (const s of stars.filter(s => s.at).slice(0, 4000)) {
    const { x, y, z, lean } = standOf(s);
    for (const [a, b] of [[x, y], [y, z], [z, x]]) assert.ok(Math.abs(dot(a, b)) < 1e-9);
    assert.ok(Math.abs(angle(z, s.dir.map(v => -v)) - lean) < 1e-6 && dot(x, s.dir) < 0, s.name);
  }
});

test('nothing flashes more than three times a second', () => {
  for (const s of stars) assert.ok(1 / (s.turn * slowed(s.turn)) < 3, s.name);
  assert.equal(slowed(0.83), 1);
});

test('addresses', () => {
  assert.deepEqual(readHeart(''), { rate: null, key: '' });
  assert.equal(readHeart('72.5').rate, 72.5);
  assert.equal(readHeart('cat').rate, HEARTS.cat);
  for (const what of ['0', 'dog', '9999', '-3', '7e2', 'constructor']) assert.equal(readHeart(what), null, what);
});

test('sounds don’t hurt, and texts are complete', () => {
  for (const sound of [thump(), knock(0.03, 0.8), knock(0, 0.005)]) assert.ok(sound.every(x => Math.abs(x) <= 1) && sound.some(x => Math.abs(x) > 0.1));
  const all = [];
  const walk = v => (typeof v === 'string' ? all.push(v) : Object.values(v).forEach(walk));
  walk(TEXTS);
  for (const text of all) assert.doesNotMatch(text, /[—'"]| {2}/, text);
  for (const key of Object.keys(HEARTS)) assert.ok(TEXTS.WHOSE[key] && TEXTS.HEART.hearts.some(([k]) => k === key), key);
});
