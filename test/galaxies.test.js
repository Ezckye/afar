// The map of the galaxies: its files open the way they were packed, everything that has a page is on it, and what is said about it is complete.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EDGE, KINDS, agoOf, farOf, lightOf, lying, onMap, openNear, openQuasars, openSloan, redshiftOf, slugOf } from '../site/js/galaxies.js';
import { BAR, CUTS, FAMOUS, GROUPS, HONESTLY, HOW, KIND, PLACES, SOURCES, ZOOM } from '../site/js/about/galaxies.js';
import { HOLES } from '../site/js/about/holes.js';
import { STORY } from '../site/js/about/objects.js';
import { DEG, cross, dot, fromSky, len, sub, toSky, unit } from '../site/js/math.js';

const file = name => new URL(`../site/data/${name}`, import.meta.url),
  buffer = name => new Uint8Array(readFileSync(file(name))).buffer,
  json = name => JSON.parse(readFileSync(file(`${name}.json`), 'utf8')),
  near = openNear(buffer('galaxies.bin')),
  { names: lines, hosts } = json('galaxy-names'),
  names = lines.map(line => line.split('|')),
  sloan = [1, 2, 3].map(n => openSloan(buffer(`sloan-${n}.bin`))),
  rows = json('quasars'),
  quasars = openQuasars(rows),
  bySlug = new Map();
names.forEach((all, i) => {
  for (const name of all) if (!bySlug.has(slugOf(name))) bySlug.set(slugOf(name), i);
});
const called = slug => {
    assert.ok(bySlug.has(slug), `there is no ${slug}`);
    return near.of(bySlug.get(slug));
  },
  placeAt = ({ place }, i) => [place[3 * i], place[3 * i + 1], place[3 * i + 2]],
  close = (a, b, within, what) => assert.ok(Math.abs(a - b) <= within, `${what}: ${a} instead of ${b}`);

test('how far away something is follows from how much its light was stretched', () => {
  // Added up a second way, by scipy's quad: how far away it is today, in millions of light-years, and how many millions of years its light took
  for (const [z, far, ago] of [
    [0.0231, 332, 328.2],
    [0.158, 2196.9, 2041.7],
    [1, 11074.5, 7935.1],
    [2.219, 18310.8, 10831],
    [7, 28737, 13025.4],
    [14.44, 33857, 13502.8],
  ]) {
    close(farOf(z), far, far * 0.0005, `z ${z}`);
    close(agoOf(farOf(z)), ago, ago * 0.0005, `ago at z ${z}`);
    close(redshiftOf(farOf(z)), z, z * 0.0005, `back from z ${z}`);
  }
  close(EDGE, 45280, 3, 'the edge');
  close(agoOf(EDGE), 13785, 2, 'the age of the oldest light');
  for (let mly = 1, last = 0; mly < EDGE; mly *= 1.3) {
    assert.ok(agoOf(mly) > last && agoOf(mly) <= mly, `${mly}`);
    last = agoOf(mly);
  }
});

test('the files hold what they should', () => {
  assert.ok(near.n > 46000 && names.length > 19000 && names.length < near.n);
  assert.ok(sloan.reduce((sum, part) => sum + part.n, 0) > 650000);
  assert.equal(quasars.n, rows.length);
  for (const list of [near, ...sloan, quasars])
    for (let i = 0; i < list.n; i += 97) {
      const far = len(placeAt(list, i));
      assert.ok(far > 0.01 && far < EDGE, `${far}`);
    }
  // Each part of the great map shows all of it: they reach as far, and each has a third of the galaxies in any direction
  const north = sloan.map(part => {
    let n = 0;
    for (let i = 0; i < part.n; i++) n += part.place[3 * i + 2] > 1000;
    return n;
  });
  for (const n of north) close(n / north[0], 1, 0.03, 'one part of the map');
  for (const list of names) for (const name of list) assert.ok(name && name.trim() === name && !/[|<>]/.test(name), name);
  // No two go by the same name, or the address of one would lead to the other
  assert.equal(new Set(names.map(([name]) => slugOf(name))).size, names.length);
  for (const [i, of] of Object.entries(hosts)) assert.ok(names[i] && (of === -1 || names[of]), i);
});

test('the galaxies that everybody knows are where they should be', () => {
  // How far they are, in millions of light-years, as their pages at NASA say, and what they are
  for (const [slug, far, within, kind] of [
    ['andromeda-galaxy', 2.5, 0.1, /^S/],
    ['triangulum', 2.8, 0.3, /^S/],
    ['large-magellanic-cloud', 0.16, 0.01, /irregular/],
    ['small-magellanic-cloud', 0.2, 0.01, /irregular/],
    ['m-87', 54, 5, /elliptical/],
    ['sombrero', 30, 4, /^S|lenticular/],
    ['whirlpool', 27, 5, /^S/],
    ['pinwheel', 22, 4, /^S/],
    ['cigar-galaxy', 12, 1, /./],
    ['centaurus-a', 12, 2, /./],
  ]) {
    const g = called(slug);
    close(g.far, far, within, slug);
    assert.match(g.kind, kind, slug);
  }
  const { ra, dec } = called('andromeda-galaxy');
  close(ra, 10.6847, 0.01, 'right ascension');
  close(dec, 41.2688, 0.01, 'declination');
});

test('a disk lies in space the way it looks from here', () => {
  const g = { ...called('andromeda-galaxy') },
    { up, long, lean } = lying(g, true),
    out = fromSky(g.ra, g.dec);
  close(len(up), 1, 1e-6, 'length');
  close(dot(up, long), 0, 1e-6, 'right angle');
  close(Math.acos(Math.abs(dot(up, out))) * DEG, lean, 0.01, 'lean');
  assert.ok(lean > 74 && lean < 80, `Andromeda leans by ${lean}`);
  // Its long side runs from the northeast to the southwest, 35 degrees from north
  const north = unit(sub([0, 0, 1], out.map(x => x * out[2]))),
    east = cross([0, 0, 1], out);
  const angle = (Math.atan2(dot(long, unit(east)), dot(long, north)) * DEG + 180) % 180;
  close(angle, 35, 3, 'direction');
});

test('every place on the map is there, and has a story with a source', () => {
  assert.equal(new Set(PLACES.map(p => p.key)).size, PLACES.length);
  for (const p of PLACES) {
    const { key, kind, line, story, sources, size, range } = p;
    assert.ok(Object.hasOwn(GROUPS, kind), key);
    assert.ok(line.length <= 62, `${line.length} characters are too many: ${line}`);
    assert.ok(story.length > 0 && sources.length > 0, key);
    for (const [url, name] of sources) assert.ok(/^https:\/\/\S+$/.test(url) && name, `${key}: ${url}`);
    if (p.to) {
      assert.ok(rows.some(([name]) => `@${slugOf(name)}` === p.to), p.to);
      continue;
    }
    assert.ok((size > 0 || p.of) && range[0] < range[1], key);
    if (p.of) {
      const { group } = called(slugOf(p.of));
      let n = 0;
      for (let i = 0; i < near.n; i++) n += near.groups[i] === group;
      assert.ok(group && n >= 20, `${key} has only ${n}`);
    } else assert.ok(p.at || (p.ra >= 0 && p.ra < 360 && Math.abs(p.dec) <= 90 && (p.far > 0 || p.z > 0)), key);
  }
});

test('the great walls stand out, and the voids are nearly empty', () => {
  const within = (p, size) => {
    const [x, y, z] = fromSky(p.ra, p.dec).map(v => v * p.far);
    let n = 0;
    for (const { place, n: all } of sloan) for (let i = 0; i < all; i++) if (Math.hypot(place[3 * i] - x, place[3 * i + 1] - y, place[3 * i + 2] - z) < size) n++;
    return n;
  };
  const find = key => PLACES.find(p => p.key === key),
    hole = find('bootes-void'),
    usual = [-1, 1].map(side => within({ ...hole, ra: hole.ra + side * 40 }, (hole.size * 2) / 3));
  assert.ok(within(hole, (hole.size * 2) / 3) < 0.35 * Math.max(...usual), 'the Boötes Void');
});

test('what the card says is complete', () => {
  const reads = (t, what) => {
    assert.match(t, /^[\p{Lu}\d“]/u, `${what}: ${t}`);
    assert.match(t, /[.”]$/, `${what}: ${t}`);
    assert.doesNotMatch(t, /[—'"]| {2}/, `${what}: ${t}`);
  };
  for (const p of PLACES) for (const t of [p.line, ...p.story]) reads(t, p.key);
  for (const kind of [...KINDS, 'quasar', 'golden', 'blue', 'mixed']) {
    assert.ok(KIND[kind], `nothing is said about ${kind}`);
    reads(KIND[kind][1], kind);
  }
  for (const t of [BAR, ...Object.values(HOW), ...HONESTLY]) reads(t, 'how true it is');
  for (const [slug, name, line] of FAMOUS) {
    called(slug);
    assert.ok(name && line.length < 60 && !/[.—'"]$/.test(line), line);
  }
  for (const [north, name, line] of CUTS) {
    assert.ok(Number.isFinite(north) && name.length < 34, name);
    reads(line, name);
  }
  for (const [url] of SOURCES) assert.match(url, /^https:\/\/\S+$/);
  // The way out never turns back, and each of its lines fits on the picture
  for (const [i, [seconds, km, , line]] of ZOOM.entries()) {
    assert.ok(!i || (seconds > ZOOM[i - 1][0] && km > ZOOM[i - 1][1]), line);
    assert.ok(line.length <= 62, line);
    reads(line, 'on the way');
  }
});

test('the galaxies of the night sky are found on the map, and black holes in their galaxies', () => {
  const objects = json('objects');
  let n = 0;
  for (const o of objects) {
    const to = onMap(o);
    if (!to) continue;
    n++;
    if (to[0] !== '@') {
      assert.ok(PLACES.some(p => p.key === to), to);
      continue;
    }
    const g = called(to.slice(1)),
      apart = Math.acos(Math.min(1, dot(fromSky(g.ra, g.dec), fromSky(o[3], o[4])))) * DEG * 60;
    assert.ok(apart < Math.max(4, o[5] / 6), `${o[0]} is ${apart.toFixed(1)}′ from ${to}`);
  }
  assert.ok(n > 230, `${n}`);
  for (const { key, galaxy } of HOLES) if (galaxy) assert.ok(galaxy[0] !== '@' ? PLACES.some(p => p.key === galaxy) : bySlug.has(galaxy.slice(1)) || rows.some(([name]) => slugOf(name) === galaxy.slice(1)), key);
  assert.ok(names.some(all => all.some(name => STORY[name.replace(/^M (?=\d)/, 'M')])), 'their stories go by the same numbers');
});

test('colors and light come out of a byte the way they went in', () => {
  assert.ok(lightOf(0) < 0.02 && lightOf(255) > 10);
  for (let b = 1; b < 256; b++) assert.ok(lightOf(b) > lightOf(b - 1));
  const { ra, dec } = toSky(unit(placeAt(quasars, 0)));
  close(ra, rows[0][1], 0.01, 'right ascension');
  close(dec, rows[0][2], 0.01, 'declination');
});
