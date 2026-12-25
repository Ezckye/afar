// The night sky of other places: are there as many stars, and as much light, as was measured there?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BY_DAY, CENTER, CLUSTER, GLOWS, INWARD, KEYS, MIDST, NEXT_DOOR, NORTH, ONWARD, PARSEC, PLACES, STOPS, VOID,
  bySecond, byTheSun, centerStars, clusterStars, countFrom, crowdAt, deskFor, dimmed, diskStars, eyeAt, faintestIn, farAt, fieldOf, galactic, glowAt,
  inbound, keepFew, lightOf, limitOf, looksFrom, outAt, shareAt, smallStars, spreadOf, tallyOf, thereAt, weightWithin,
} from '../site/js/elsewhere.js';
import { openNear } from '../site/js/galaxies.js';
import { DEG, TAU, add, angle, cross, dot, fromSky, len, mul, sub, unit } from '../site/js/math.js';
import { EYES, SKIES } from '../site/js/about/elsewhere.js';

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not ${b} ± ${by}`),
  file = name => new Uint8Array(readFileSync(new URL(`../site/data/${name}`, import.meta.url))).buffer,
  SKY = 4 * Math.PI * (DEG * 3600) ** 2, // in square seconds of arc
  FULL_MOON = -12.7,
  light = mag => 10 ** (-0.4 * mag),
  // Somewhere to look at, and straight up beside it
  dir = unit([0.3, -0.7, 0.4]),
  up = unit(add(dir, unit(cross(dir, [0, 0, 1])))),
  below = galactic(10, -55),
  gray = () => [1, 1, 1];
/** All stars that `make` gives, as a list of [x, y, z, how bright]. */
function all(make, how) {
  const list = [],
    left = make((x, y, z, bright) => list.push([x, y, z, bright]), how);
  return { list, left };
}
const m13 = all(clusterStars);
/** How bright each star looks from a place, brightest first, and whether it is up. */
const seenFrom = ({ list }, eye) =>
  list.map(([x, y, z, bright]) => [looksFrom(bright, Math.hypot(x - eye[0], y - eye[1], z - eye[2])), dot([x - eye[0], y - eye[1], z - eye[2]], up) > 0]).sort((a, b) => a[0] - b[0]);
/** The faintest one that an eye sees among them, and how bright those are together that it can't see. `more` is light of others. */
function night(stars, more = 0) {
  const after = new Float64Array(stars.length + 1);
  for (let i = stars.length - 1; i >= 0; i--) after[i] = after[i + 1] + light(stars[i][0]);
  const moons = (stars.reduce((sum, [mag, high]) => sum + (high ? light(mag) : 0), 0) + more / 2) / light(FULL_MOON);
  let limit = 6,
    rest = 0;
  for (let i = 0; i < 40; i++) {
    let a = 0,
      b = stars.length;
    while (a < b) {
      const m = (a + b) >> 1;
      if (stars[m][0] < limit) a = m + 1;
      else b = m;
    }
    rest = after[a] + more;
    limit = (limit + limitOf(-2.5 * Math.log10(rest / SKY), moons)) / 2;
  }
  return { limit, rest: -2.5 * Math.log10(rest / SKY) };
}

test('an eye sees as much as Schaefer says', () => {
  near(faintestIn(21.9), 6.6, 0.1, 'far from every town');
  near(limitOf(99, 1), 4, 0.5, 'under a full Moon');
  near(limitOf(99, 0), faintestIn(21.9), 1e-9);
  assert.ok(limitOf(23, 0) < limitOf(25, 0) && limitOf(25, 1) < limitOf(25, 0));
  near(byTheSun(-30), 6.6, 0.01);
  near(byTheSun(50), BY_DAY, 0.01);
  for (let high = -20; high < 20; high++) assert.ok(byTheSun(high + 1) <= byTheSun(high), 'the higher the Sun, the fewer');
});

test('the Sun looks from here as it does', () => {
  near(looksFrom(4.83, 1 / 63241), -26.74, 0.02);
  near(lightOf(4.83), 1, 1e-12);
  near(lightOf(-0.17), 100, 1e-9);
});

test('M13 shines, weighs and spreads as in the catalogs', () => {
  const { list } = m13,
    shine = list.reduce((sum, star) => sum + lightOf(star[3]), 0);
  near(shine / lightOf(CLUSTER.bright), 1, 0.01, 'light');
  near(looksFrom(CLUSTER.bright, CLUSTER.far), 5.8, 0.05, 'from here'); // Harris: 5.78
  near(CLUSTER.stars / smallStars(), 1, 0.01, 'small stars');
  assert.ok(list.length > 4.6e5 && list.length < 4.8e5, `${list.length} stars`);
  // Half of its light comes from within 1.69 minutes of arc of its middle, says the catalog.
  const bright = list.map(([x, y, , m]) => [Math.hypot(x, y), lightOf(m)]).sort((a, b) => a[0] - b[0]);
  let sum = 0,
    i = 0;
  while (sum < shine / 2) sum += bright[i++][1];
  near(((bright[i][0] / CLUSTER.far) * DEG * 60) / 1.69, 1, 0.15, 'half of its light');
  assert.ok(list.every(([x, y, z]) => Math.hypot(x, y, z) <= CLUSTER.edge * 1.0001), 'none outside of it');
});

test('from its middle as many stars can be seen as William Harris and Jeremy Webb found', () => {
  const stars = seenFrom(m13, [0, 0, 0]),
    than = mag => stars.findIndex(([m]) => m > mag);
  near(than(1) / 10000, 1, 0.1, 'brighter than the first magnitude');
  assert.ok(than(6) > 9e4 && than(6) < 1.5e5, `${than(6)} brighter than the sixth: they say more than 130,000`);
  near(than(BY_DAY), 190, 60, 'as bright as Venus');
});

test('a cluster after King thins out as he wrote', () => {
  const { at, within, pick } = spreadOf(4.3646, 147.9);
  near(within(147.9), 1, 1e-9);
  near(at(4.3646) / at(0.01), 2 ** -1.5, 0.03, 'at the edge of the core');
  assert.ok(at(100) < at(0.01) / 5000);
  for (const u of [0.01, 0.3, 0.5, 0.9, 0.999]) near(within(pick(u)), u, 1e-3);
});

test('the nights along the way into the cluster are those that its stars give', () => {
  for (const far of [0, 10, 25, 60, 130, 300]) {
    const n = night(seenFrom(m13, mul(dir, -far))),
      there = thereAt('cluster', far);
    near(there.limit, n.limit, 0.04, `${far} light-years, limit`);
    near(there.rest, n.rest, 0.1, `${far} light-years, rest`);
  }
});

test('the stars around the black hole weigh what was measured', () => {
  near(weightWithin(PARSEC), 1e6, 1);
  near(weightWithin(0.1 * PARSEC) / 1.3e4, 1, 0.1, 'within a tenth of a parsec'); // Schödel and others, 2018
  near(weightWithin(3 * PARSEC) / 7.8e6, 1, 0.1, 'within three');
  const young = CENTER.young.reduce((sum, [n]) => sum + n, 0);
  assert.equal(young, 177); // Bartko and others, 2010, after Genzel and others
});

test('the nights along the way to the center are those that its stars give', () => {
  for (const far of [1, 2, 4]) {
    const there = thereAt('center', far),
      reach = there.limit + 1.2,
      made = all(centerStars, { within: bright => far + 10 * PARSEC * 10 ** ((reach - bright) / 5) }),
      n = night(seenFrom(made, mul(dir, -far)), light(made.left) * SKY);
    near(there.limit, n.limit, 0.12, `${far} light-years, limit`);
    near(there.rest, n.rest, 0.2, `${far} light-years, rest`);
  }
});

test('the stars that are made up for the way out are as many as there are here', () => {
  // How many should look brighter than that from here, against how many do. The list of real stars ends near 8.
  const buffer = Buffer.from(file('stars.bin')),
    real = Array.from({ length: buffer.length / 8 }, (_, i) => buffer.readInt16LE(i * 8 + 4) / 1000);
  for (const [mag, by] of [[4, 0.25], [5, 0.2], [6, 0.2], [7, 0.2]]) {
    let n = 0;
    for (let bright = -6.75; bright < 13; bright += 0.5) {
      const reach = 10 * PARSEC * 10 ** ((mag - bright) / 5),
        step = reach / 60;
      for (let j = 0; j < 24; j++) {
        const slope = -1 + (j + 0.5) / 12;
        for (let far = step / 2; far < reach; far += step) {
          const h = far * slope;
          if (looksFrom(bright, far) + dimmed(0, h, far) > mag) break;
          n += crowdAt(bright, h) * 0.5 * 2 * TAU * far * far * step * (1 / 24);
        }
      }
    }
    near(n / real.filter(m => m < mag).length, 1, by, `brighter than ${mag}`);
  }
});

test('hardly any of the made-up stars could be seen from here, where the real ones are known', () => {
  const { list } = all(diskStars, { at: far => outAt(below, far), faintest: 7.4, to: 6e4 }),
    seen = list.filter(([x, y, z, bright]) => looksFrom(bright, Math.hypot(x, y, z)) < 6.5).length;
  assert.ok(list.length > 5e4, `${list.length}`);
  assert.ok(seen < 130, `${seen}, next to 9,000 real ones`); // these stand behind dust that a way out of the disk leaves behind
});

test('light where no star can be told apart is as bright as the stars that make it', () => {
  const glow = GLOWS.cluster,
    { at } = spreadOf(CLUSTER.core, CLUSTER.edge),
    shine = lightOf(CLUSTER.bright);
  near(glow.balls.reduce((sum, [, part]) => sum + part, 0), 1, 0.06);
  // From the middle, and from outside of it: add up what lies along the line of sight
  for (const [far, off] of [[0, 0], [40, 0.05], [200, 0], [200, 0.1]]) {
    let sum = 0;
    for (let s = 0.05; s < 400; s += 0.1) sum += at(Math.hypot(s * Math.cos(off) - far, s * Math.sin(off))) * 0.1;
    near(glowAt(glow, far, off) / (sum * shine), 1, 0.25, `${far} light-years, ${off}`);
  }
  // One Sun for each square parsec is 26.4 for each square second of arc
  near(bySecond(1 / PARSEC ** 2), 26.4, 0.02);
});

test('and as bright, over the whole sky, as what an eye cannot tell apart along the way', () => {
  for (const [key, ways] of [['cluster', [0, 10, 25, 60, 130, 300]], ['center', [1, 2, 4]]])
    for (const far of ways) {
      let sum = 0;
      for (let i = 0; i < 2000; i++) {
        const a = ((i + 0.5) / 2000) * Math.PI;
        sum += (glowAt(GLOWS[key], far, a) * Math.sin(a) * Math.PI) / 2000 / 2;
      }
      const { rest, share } = thereAt(key, far);
      near(bySecond(sum * share), rest, 0.2, `${key}, ${far} light-years`);
    }
});

test('the ways begin and end where they should, and can be read backward', () => {
  for (const key of KEYS) {
    const { from, to } = PLACES[key];
    near(farAt(key, 0), from, Math.max(from, to) * 1e-9);
    near(farAt(key, 1), to, Math.max(from, to) * 1e-9);
    for (const share of [0, 0.2, 0.5, 0.77, 1]) near(shareAt(key, farAt(key, share)), share, 1e-9);
    let was = farAt(key, 0);
    for (let s = 0.05; s <= 1; s += 0.05) {
      const now = farAt(key, s);
      assert.ok(inbound(key) ? now < was : now > was);
      was = now;
    }
  }
  assert.deepEqual(KEYS.filter(inbound), ['cluster', 'center']);
  assert.equal(inbound('home'), false);
});

test('on the way out our Galaxy comes to the middle of the picture, and later the void around us', () => {
  const core = mul(INWARD, MIDST),
    aim = (key, far) => angle(unit(sub(core, outAt(below, far, key === 'void' ? fromSky(VOID.ra, VOID.dec) : null))), below) * DEG;
  near(len(outAt(below, 100)), 100, 1e-6);
  near(angle(outAt(below, 100), mul(below, -1)), 0, 1e-6, 'straight away from what we look at');
  assert.ok(aim('outside', 6e4) < 1, `${aim('outside', 6e4)}`);
  near(len(sub(outAt(below, 6e4), core)) / 6e4, 1, 0.01, 'as far from its middle');
  const there = outAt(below, VOID.far, fromSky(VOID.ra, VOID.dec));
  near(angle(there, fromSky(VOID.ra, VOID.dec)), 0, 1e-6);
  near(len(there) / VOID.far, 1, 1e-6);
  // No jump anywhere
  for (let far = 10; far < VOID.far; far *= 1.05) assert.ok(len(sub(outAt(below, far * 1.05, fromSky(VOID.ra, VOID.dec)), outAt(below, far, fromSky(VOID.ra, VOID.dec)))) < far * 1.2, `${far}`);
});

test('the axes of our Galaxy are where astronomers put them', () => {
  near(angle(INWARD, fromSky(266.405, -28.936)) * DEG, 0, 0.01, 'the center');
  near(angle(NORTH, fromSky(192.8595, 27.1283)) * DEG, 0, 0.01, 'the north');
  near(angle(cross(NORTH, INWARD), ONWARD) * DEG, 0, 0.01);
  near(angle(galactic(59.01, 40.91), fromSky(250.42, 36.46)) * DEG, 0, 0.05, 'M13');
});

test('where nothing is, there is no galaxy that an eye could see', () => {
  const galaxies = openNear(file('galaxies.bin')),
    at = mul(fromSky(VOID.ra, VOID.dec), VOID.far / 1e6);
  let brightest = 99,
    closest = Infinity;
  for (let i = 0; i < galaxies.n; i++) {
    const far = Math.hypot(galaxies.place[3 * i] - at[0], galaxies.place[3 * i + 1] - at[1], galaxies.place[3 * i + 2] - at[2]);
    closest = Math.min(closest, far);
    brightest = Math.min(brightest, looksFrom(-20.7 - 2.5 * Math.log10(galaxies.light[i]), far * 1e6));
  }
  near(brightest, 9.2, 0.15);
  near(10 ** (0.4 * (brightest - limitOf(99, 0))), 12, 2, 'times too faint, as the page says');
  assert.ok(closest > 20, `${closest} million light-years`);
  for (const [name, ra, dec, far, mag] of NEXT_DOOR) assert.ok(looksFrom(mag - 5 * Math.log10(far / (10 * PARSEC)), len(sub(mul(fromSky(ra, dec), far), mul(at, 1e6)))) > 8, name);
});

test('stars for the painter come brightest first, and no more than asked for', () => {
  const { data, n } = fieldOf('cluster', { dir, hue: gray, most: 5000 });
  assert.equal(n, 5000);
  assert.equal(data.length, 5000 * 11);
  assert.ok(data.every(Number.isFinite));
  for (let i = 0; i < n; i++) near(Math.hypot(data[i * 11], data[i * 11 + 1], data[i * 11 + 2]), 1, 1e-5);
  const again = fieldOf('cluster', { dir, hue: gray, most: 5000 });
  assert.deepEqual(again.data.slice(0, 1100), data.slice(0, 1100), 'everybody finds the same stars there');
});

test('counting: bright ones, those that are up, and the closest', () => {
  const star = (way, mag, far) => [...way, 1, 1, 1, mag, far, 0, 0, 0],
    field = { n: 5, data: new Float32Array([star(up, -13, 2), star(up, -5, 4), star(up, 0, 10), star(up, 6.4, 100), star(mul(up, -1), -20, 1)].flat()) },
    found = countFrom(tallyOf(field), { up });
  assert.deepEqual([found.moon, found.day, found.sirius], [1, 2, 2]);
  near(found.near, 1, 1e-6);
  near(found.moons, 10 ** 0.12, 0.01, 'the one below the ground gives no light');
  assert.equal(found.seen, 3); // the faintest drowns in the light
  // From twice as close it is four times as bright
  near(countFrom(tallyOf(field), { up, eye: mul(up, 1) }).moons / found.moons, 4, 0.05);
  assert.equal(countFrom(tallyOf({ n: 0, data: new Float32Array(0) }), { up }).seen, 0);
  assert.equal(countFrom(tallyOf(field), { up, sun: 30 }).seen, 2, 'by day only what is as bright as Venus');
});

test('a worker is asked for the stars once, and counts them along the way', () => {
  const desk = deskFor(gray),
    made = desk({ make: { name: 'a', key: 'cluster', dir, up } });
  assert.equal(made.along.length, STOPS + 1);
  const { found } = desk({ count: { name: 'a', up, ...eyeAt('cluster', dir, 0) } });
  assert.equal(found.seen, made.along.at(-1));
  assert.ok(found.seen > 3e4 && found.seen < 4.5e4, `${found.seen} stars in the middle of M13`);
  near(found.moons, 0.24, 0.05);
  assert.ok(Math.max(...made.along) > found.seen, 'outside of the thick of it, less light and more stars');
  const few = new Map();
  for (const k of 'abcd') keepFew(few, k, k);
  assert.deepEqual([...few.keys()], ['b', 'c', 'd']);
});

test('at the center more than ten thousand stars outshine Sirius, and dozens the full Moon', () => {
  const desk = deskFor(gray);
  desk({ make: { name: 'c', key: 'center', dir, up } });
  const { found } = desk({ count: { name: 'c', up, ...eyeAt('center', dir, 1) } });
  assert.ok(found.sirius > 2e4 && found.sirius < 6e4, `${found.sirius}`);
  assert.ok(found.moon >= 24 && found.moon < 90, `${found.moon} brighter than the full Moon`);
  assert.ok(found.day > 2000 && found.day < 6000, `${found.day} by day`);
  assert.ok(found.moons > 100 && found.moons < 250, `${found.moons} full Moons of light`);
  assert.ok(found.near < 0.05, `the closest is ${found.near} light-years away`);
});

test('after 6,000 light-years about one star in ten is left, and from far outside none', () => {
  const field = tallyOf(fieldOf('outside', { dir: below, hue: gray })),
    from = far => countFrom(field, { ...eyeAt('outside', below, far), up: unit(add(below, unit(cross(below, [0, 0, 1])))) });
  assert.ok(from(6000).seen > 300 && from(6000).seen < 650, `${from(6000).seen} of 4,800`);
  assert.ok(from(6e4).seen < 20);
  assert.equal(from(1e6).seen, 0);
});

test('every place says what it is, how that is known, and from where', () => {
  assert.deepEqual(Object.keys(SKIES).sort(), ['home', ...KEYS].sort());
  for (const [key, sky] of Object.entries(SKIES)) {
    assert.ok(sky.name.length <= 12 && sky.title && sky.line.endsWith('.'), key);
    assert.ok(sky.text.length >= 2 && sky.how.length >= 1, key);
    for (const p of [...sky.text, ...sky.how, sky.line]) assert.match(p, /^[A-Z0-9“].*[.”]$/, p);
    if (key !== 'home') assert.ok(sky.from.length >= 2, key);
    for (const [url, name, who] of sky.from) assert.ok(url.startsWith('https://') && name && who, url);
  }
  assert.ok(EYES[0].startsWith('https://'));
});

test('what the texts say about sizes is right', () => {
  // The black hole, 4.3 million Suns, from one light-year: its shadow is about five times as wide as half of its horizon is
  const wide = ((2 * Math.sqrt(27) * 1.4766 * CENTER.weight) / 9.4607e12) * DEG * 3600;
  near((0.067 / Math.tan(wide / 3600 / DEG)) / 1000, 10, 1, 'a tennis ball, in km');
  // Once around it: Kepler, with the stars that are closer in as well
  near(Math.sqrt(63241 ** 3 / (CENTER.weight + weightWithin(1))), 7600, 200, 'years');
  // Our Galaxy from outside
  near(2 * Math.atan(50500 / 6e4) * DEG, 80, 2, 'degrees');
});
