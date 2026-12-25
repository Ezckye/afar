// The shape of a gravitational wave: against shapes that others have published, and against what is known of a few waves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chirp, leftover, ringing } from '../site/js/chirp.js';

const near = (a, b, off, what) => assert.ok(Math.abs(a - b) <= off, `${what}: ${a} instead of ${b}`);
/** When a wave gets to some pitch, in seconds before it is strongest. */
function reaches(wave, pitch) {
  let [a, b] = [wave.from, 0];
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (wave.at(m).pitch < pitch) a = m;
    else b = m;
  }
  return b;
}

/**
 * Points of published waves, seen as if they had not been stretched by the universe: [pitch in Hz, milliseconds from the strongest moment, how strong it is then,
 * as a share of the most]. They were read off the shapes in the catalog of Cardiff University (gwcat-data, MIT license), which come from computer models that
 * are fitted to full solutions of Einstein's equations.
 */
const PUBLISHED = {
  GW150914: { m1: 35.6, m2: 30.6, chi: -0.01, top: 177.5, points: [[40, -97.9, 0.442], [60, -29.8, 0.586], [80, -13.7, 0.706], [100, -7.3, 0.806], [120, -3.9, 0.891], [150, -1.2, 0.978]] },
  GW230814_230901: { m1: 33.7, m2: 28.2, chi: -0.01, top: 187.8, points: [[40, -106.5, 0.429], [60, -33.5, 0.563], [80, -14.9, 0.686], [100, -8.1, 0.781], [120, -4.4, 0.871], [150, -1.5, 0.963]] },
};

test('the tone rises as fast as in published waves, and gets as loud', () => {
  for (const [name, { points, top, ...pair }] of Object.entries(PUBLISHED)) {
    const wave = chirp(pair);
    near(wave.at(0).pitch, top, 0.03 * top, `${name} at its strongest`);
    for (const [pitch, ms, strong] of points) {
      const t = reaches(wave, pitch) * 1000;
      near(t, ms, 0.8 + 0.05 * Math.abs(ms), `${name}, when it is at ${pitch} Hz`);
      near(wave.at(t / 1000).size / wave.peak, strong, 0.05, `${name}, how strong it is at ${pitch} Hz`);
    }
  }
});

test('so do those of very unequal pairs', () => {
  // the same for a pair of nine to one and one of nearly four to one, with times and pitches counted by the mass of the pair
  for (const [m1, m2, chi, points] of [
    [23.2, 2.59, 0, [[0.1, -238], [0.15, -54], [0.2, -19]]],
    [30.1, 8.3, 0.25, [[0.098, -206], [0.151, -58], [0.2, -26]]],
  ]) {
    const wave = chirp({ m1, m2, chi }),
      second = (m1 + m2) * 4.925491e-6;
    for (const [w, m] of points) near(reaches(wave, w / (2 * Math.PI * second)) / second, m, 4 + 0.06 * Math.abs(m), `${m1} and ${m2} Suns at ${w}`);
  }
});

test('after the strongest moment it rings like a bell and fades', () => {
  const { m1, m2, chi } = PUBLISHED.GW150914,
    wave = chirp({ m1, m2, chi });
  for (const [ms, strong] of [[2, 0.877], [4, 0.631], [6, 0.397], [8, 0.236], [10, 0.139]]) near(wave.at(ms / 1000).size / wave.peak, strong, 0.05, `${ms} ms later`);
  near(wave.at(0.012).pitch, 267, 8, 'the pitch of the bell');
  let was = Infinity;
  for (let t = 0; t < wave.to; t += 1e-4) {
    const { size } = wave.at(t);
    assert.ok(size <= was + 1e-30, `louder again after ${t} s`);
    was = size;
  }
  assert.ok(was < 0.001 * wave.peak);
});

test('what is left is a little lighter, and spins', () => {
  const { mass, spin } = leftover(0.25); // two equal holes that don't spin: 0.9516 and 0.6864, as computers have found
  near(mass, 0.9516, 0.001, 'mass');
  near(spin, 0.6864, 0.003, 'spin');
  near(leftover(0).mass, 1, 1e-12, 'nothing falls in');
  near(leftover(0).spin, 0, 1e-12, 'nothing falls in');
  assert.ok(leftover(0.25, 0.5).spin > spin && leftover(0.25, -0.5).spin < spin);
  // a hole that doesn't spin rings with 0.3737 / GM and fades within 11.24 GM (Berti, Cardoso and Will 2006, a fit good to a few percent)
  near(ringing(0).pitch, 0.3737, 0.012, 'pitch');
  near(ringing(0).fades, 11.24, 0.5, 'fades');
  assert.ok(ringing(0.9).pitch > ringing(0.5).pitch && ringing(0.9).fades > ringing(0.5).fades);
});

test('two neutron stars can be heard for as long as they were', () => {
  const wave = chirp({ m1: 1.46, m2: 1.27, z: 0.0099, mpc: 40 }, 200);
  near(-reaches(wave, 24), 100, 3, 'seconds from 24 Hz to the end'); // "for about 100 seconds", LIGO wrote about GW170817
  assert.ok(wave.stars && wave.at(0).pitch > 1200 && wave.at(0).pitch < 2500);
  assert.equal(wave.at(0.01).size, 0); // nobody has heard what came after
});

test('it stretches the Earth as much as LIGO has measured', () => {
  const wave = chirp({ m1: 34.6, m2: 30, z: 0.09, mpc: 430 }); // GW150914: at most 10^-21, for detectors that don't lie across it just right
  assert.ok(wave.peak > 1e-21 && wave.peak < 2.5e-21, `${wave.peak}`);
  near(chirp({ m1: 34.6, m2: 30, z: 0.09, mpc: 860 }).peak * 2, wave.peak, 1e-27, 'twice as far, half as strong');
  near(wave.at(0).pitch * 1.09, chirp({ m1: 34.6, m2: 30 }).at(0).pitch, 0.01, 'the universe has stretched it');
});

test('it has no gaps or jumps', () => {
  for (const pair of [{ m1: 35.6, m2: 30.6 }, { m1: 23.2, m2: 2.59 }, { m1: 1.46, m2: 1.27 }, { m1: 137, m2: 101, chi: 0.3 }, { m1: 27, m2: 1, chi: -0.4 }, { m1: 9, m2: 9, chi: 0.9 }]) {
    const wave = chirp(pair),
      step = 1 / wave.at(0).pitch / 40;
    assert.ok(wave.from <= -8 && wave.to > 0);
    assert.deepEqual([wave.at(wave.from - 1).size, wave.at(wave.to + 1).size], [0, 0]);
    let was = wave.at(-0.4),
      pitch = 0;
    for (let t = -0.4 + step; t < wave.to; t += step) {
      const now = wave.at(t);
      near((now.turns - was.turns) / step / (2 * Math.PI), (now.pitch + was.pitch) / 2, 0.02 * now.pitch, `${pair.m1} and ${pair.m2} Suns: turns at ${t}`);
      near(now.size / wave.peak, was.size / wave.peak, 0.12, `strength at ${t}`);
      assert.ok(now.pitch >= pitch * 0.9999 && now.size <= wave.peak * 1.0001, `${pair.m1} and ${pair.m2} Suns at ${t}`);
      ({ pitch } = now);
      was = now;
    }
  }
});
