// Among the stars: where they stand, how bright they look from one another, and when they pass us.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { UPS, anglesOf, facing } from '../site/js/camera.js';
import { closest, leaving, seenFrom, sunFrom, LY, STEP } from '../site/js/stars.js';
import { DEG, cross, dot, fromSky, len, mul, unit } from '../site/js/math.js';

const file = name => readFileSync(new URL(`../site/data/${name}`, import.meta.url)),
  data = name => JSON.parse(file(`${name}.json`));

/** All the stars, the way the page has them: first those of our sky, then the faint ones around us. */
const sky = file('stars.bin'),
  facts = file('starfacts.bin'),
  moves = file('starmoves.bin'),
  neighbors = data('neighbors'),
  first = sky.length / 8,
  names = new Map(data('starnames')),
  { names: letters, planets } = data('stardetails'),
  all = [
    ...Array.from({ length: first }, (_, i) => ({
      name: names.get(i),
      ra: (sky.readUInt16LE(i * 8) / 65535) * 360,
      dec: (sky.readInt16LE(i * 8 + 2) / 32767) * 90,
      mag: sky.readInt16LE(i * 8 + 4) / 1000,
      ly: facts.readUInt16LE(i * 8) ? 2 ** (facts.readUInt16LE(i * 8) / 4000) : null,
    })),
    ...neighbors.map(([name, ra, dec, ly, mag]) => ({ name, ra, dec, mag, ly })),
  ];
all.forEach((s, i) => {
  s.at = s.ly && mul(fromSky(s.ra, s.dec), s.ly);
  s.way = [0, 2, 4].map(k => moves.readInt16LE(i * 6 + k) * STEP);
});
const star = name => all.find(s => s.name === name),
  near = (found, wanted, off, what) => assert.ok(Math.abs(found - wanted) <= off, `${what}: ${found}, not ${wanted}`);

test('the Sun looks as bright from other stars as it should', () => {
  // https://en.wikipedia.org/wiki/Alpha_Centauri, Tau_Ceti and Epsilon_Indi
  near(sunFrom(star('Rigil Kentaurus').ly), 0.5, 0.06, 'from Alpha Centauri');
  near(sunFrom(star('Tau Ceti')?.ly ?? 11.91), 2.6, 0.06, 'from Tau Ceti');
  // From here to the Sun is 8.3 light-minutes.
  near(sunFrom(8.317 / 60 / 24 / 365.25), -26.74, 0.02, 'from Earth');
  assert.equal(seenFrom(1, 10, 10), 1);
  near(seenFrom(1, 10, 100), 6, 1e-9, 'ten times as far away');
});

test('stars pass the Sun when others say they do', () => {
  // How near, in light-years, and in how many years, from the pages on Wikipedia about each of them.
  for (const [name, ly, years, off = 0.1] of [
    ['Proxima Centauri', 3.11, 26700],
    ['Barnard’s Star', 3.75, 9770], // around the year 11,800
    ['Lalande 21185', 4.65, 19900],
    ['Ross 248', 3.05, 36500],
    ['Gliese 445', 3.34, 46000],
    ['Ross 128', 6.23, 71000],
    ['Kruger 60', 6.4, 88600],
    ['EZ Aquarii', 8.2, 32300, 0.9], // three stars in one, so its speed is hard to tell
    ['UV Ceti', 7.2, -28700],
    ['Kapteyn’s Star', 7, -10900],
    ['Scholz’s Star', 1.08, -80000],
  ]) {
    const { at, way } = star(name),
      pass = closest(at, way);
    near(pass.ly, ly, off, `${name} passes at`);
    near(pass.years, years, Math.abs(years) * 0.03, `${name} passes in`);
    // One that is yet to pass us is coming closer now.
    assert.equal(leaving(at, way) < 0, years > 0, name);
  }
  assert.equal(closest([1, 2, 3], [0, 0, 0]), null);
});

test('the faint stars around us are there, and all the stars move at the speed of stars', () => {
  assert.equal(moves.length, all.length * 6);
  assert.ok(neighbors.length > 1400);
  assert.equal(new Set(neighbors.map(n => n[0])).size, neighbors.length, 'every one has a name of its own');
  neighbors.forEach(([name, ra, dec, ly, mag, , kind, size], i) => {
    assert.ok(name && ra >= 0 && ra < 360 && Math.abs(dec) <= 90 && ly > 4.2 && ly < 65.3, name);
    assert.ok(!i || neighbors[i - 1][4] <= mag, `${name} is in order of brightness`);
    assert.ok(kind >= 0 && kind < 140 && (size === 0 || size === 5), name);
  });
  const speeds = all.filter(s => s.ly).map(s => len(s.way) * 299792.458);
  assert.ok(speeds.length > 26000);
  assert.ok(Math.max(...speeds) < 700, 'none is leaving the Milky Way');
  speeds.sort((a, b) => a - b);
  near(speeds[speeds.length >> 1], 30, 15, 'an ordinary star, in km a second');
  near(LY / 299792.458 / 86400, 365.25, 1e-6, 'light takes a year for a light-year, in days');
});

test('the nearest stars are the ones they should be', () => {
  const nearest = all
    .filter(s => s.ly)
    .sort((a, b) => a.ly - b.ly)
    .slice(0, 12)
    .map(s => s.name);
  for (const name of ['Proxima Centauri', 'Rigil Kentaurus', 'Barnard’s Star', 'Luhman 16', 'WISE 0855-0714', 'Wolf 359', 'Lalande 21185', 'Sirius', 'Sirius B', 'UV Ceti'])
    assert.ok(nearest.includes(name), `${name} is one of ${nearest.join(', ')}`);
  assert.equal(nearest[0], 'Proxima Centauri');
});

test('next to every star, the Sun stands where we want it', () => {
  for (const { at, ly, name } of all) {
    if (!ly || ly > 80) continue;
    const toSun = unit(mul(at, -1)),
      up = UPS[Math.abs(dot(toSun, UPS.galaxy)) < 0.8 ? 'galaxy' : 'earth'];
    for (const [right, above] of [
      [-21, 8],
      [3, 14],
    ]) {
      const fwd = facing(toSun, right, above, up),
        x = unit(cross(fwd, up)),
        ahead = dot(toSun, fwd);
      near(Math.atan2(dot(toSun, x), ahead) * DEG, right, 1e-6, `${name}: right of the middle`);
      near(Math.atan2(dot(toSun, cross(x, fwd)), ahead) * DEG, above, 1e-6, `${name}: above the middle`);
      assert.ok(Math.abs(anglesOf(up, fwd).lat) < 87, `${name}: not straight up or down`);
    }
  }
});
