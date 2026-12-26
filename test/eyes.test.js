import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AFTER, DARKEST, FILLS, FIRST, KEEPS, KEYS, NEARER, READY, REAL, SIGHTS, catches, countsEach, evenAt, eyesWhat, faintest, filmOf, glimmerAt, inTheWay, justSeen, longSide, lookedFor, nearerAt, placeOf, readEyes, smaller, solidOf, stageAt, stagesOf, standOff, sweepAt, timesMore, veil } from '../site/js/eyes.js';
import { photoCentre, photoPoint } from '../site/js/gl/tiles.js';
import { DEG, RAD, angle, clamp } from '../site/js/math.js';
import { EYES, SAY, THINGS } from '../site/js/about/eyes.js';

const file = name => new URL(`../site/${name}`, import.meta.url),
  text = name => readFileSync(file(name), 'utf8'),
  about = JSON.parse(text('data/eyes.json')),
  near = (a, b, share, what = '') => assert.ok(Math.abs(a / b - 1) <= share, `${what} ${a} is not ${b} within ${share * 100}%`),
  between = (a, from, to, what = '') => assert.ok(a >= from && a <= to, `${what} ${a} is not between ${from} and ${to}`);

test('the faintest star that one can see is the one of the tables', () => {
  // H. F. Weaver, 1947 (https://articles.adsabs.harvard.edu/pdf/1947PASP...59..232W), tables 1 and 3, after Knoll, Tousey and Hulburt: how bright the sky is, as a power of ten in
  // millimicrolamberts, and the faintest star on it. From a black sky to one with the Moon near the horizon.
  const lamberts = 1e4 / Math.PI / 1e9;
  for (const [log, mag] of [[0, 7.5], [1, 7], [2, 6.1], [2.08, 6.1], [2.74, 5.2]]) between(faintest(lamberts * 10 ** log) - mag, -0.4, 0.4, `at ${log}`);
  // The Bright Star Catalogue lists what eyes see under the darkest sky, 22 magnitudes per square arcsecond: down to 6.5.
  between(faintest(10 ** ((12.58 - 22) / 2.5)), 6.4, 6.6);
  assert.ok(faintest(1) < faintest(0.01) && faintest(0.01) < faintest(1e-4));
  assert.equal(faintest(0), faintest(DARKEST));
});

test('what is larger, or in brighter surroundings, is easier to see', () => {
  for (const b of [1e-5, 1e-4, 1e-3, 1e-2, 0.1, 1, 10]) for (const d of [0.001, 0.01, 0.1, 1, 10]) {
    assert.ok(justSeen(d * 3, b) < justSeen(d, b), `${d} square degrees at ${b}`);
    assert.ok(justSeen(d, b * 3) < justSeen(d, b) * 1.001, `${d} square degrees at ${b}`);
  }
  // By day, people notice a difference of about one percent. In the deepest dark, one that is smaller than two thirds is lost, however large the thing is.
  between(justSeen(4, 100), 0.002, 0.02);
  between(justSeen(1000, DARKEST), 0.1, 0.7);
});

test('the painter goes by the same formula', () => {
  const shader = text('js/gl/eyes.js'),
    sums = text('js/eyes.js'),
    all = name => sums.slice(sums.indexOf(name)).split('\n}')[0];
  for (const n of ['6.505e-4', '8.461e-4', '1.772e-4', '7.167e-5', '7.633e-3', '7.174e-3', '2.72e-3', '.8861', '.0885', '1.146', '.193']) {
    assert.ok(shader.includes(n), `the painter lacks ${n}`);
    assert.ok(all('const SQUARE').includes(n) || all('export function justSeen').includes(n), `the sums lack ${n}`);
  }
  assert.match(shader, /3282\.806/); // square degrees in a steradian
  near((180 / Math.PI) ** 2, 3282.806, 1e-6);
  assert.match(shader, /\$\{REAL\.toFixed\(2\)\}/);
  between(REAL, 1.4, 2.4); // what the study says of real life
});

test('eyes get used to the dark as they do in the textbook', () => {
  // The cells of the day are ready after five to eight minutes, those of the night overtake them after about seven, and get better until 40. In all it is a hundred thousand times or more.
  const [day, night] = [0, 1].map(which => minutes => veil(minutes)[which]),
    green = minutes => day(minutes) / SIGHTS.pillars.day; // the light of oxygen, which the first ones don't see so well
  for (let m = 0; m < 45; m += 0.25) assert.ok(day(m + 0.25) <= day(m) && night(m + 0.25) <= night(m), `after ${m} minutes`);
  near(day(8), day(40), 0.05);
  assert.ok(night(3) > green(3) && night(5.5) > green(5.5), 'too early');
  assert.ok(night(8.5) < green(8.5), 'too late');
  between(night(20) / night(40), 3, 30);
  near(night(READY), DARKEST, 1e-9);
  assert.ok(night(0) / night(40) > 1e5);
  assert.deepEqual(inTheWay(5, false), veil(READY));
  assert.deepEqual(inTheWay(600, true), veil(10));
});

test('more light falls into an eye up there than into the telescope down here', () => {
  for (const key of KEYS) {
    const { eye, hubble } = catches(key),
      { w, h, ly, wide, field } = SIGHTS[key];
    near(timesMore(key), eye / hubble, 1e-12);
    between(timesMore(key), 8, 120, key);
    near(evenAt(key), KEEPS * timesMore(key), 1e-12);
    // Light gets thinner with the square of the distance. What the camera sees at once is only a part of some photos, and a view this wide is a little less than that, because its edges are farther away.
    const part = Math.min(1, field / ((wide * wide * h) / w)),
      byDistance = ((0.35 ** 2 / (120 ** 2 - 39.6 ** 2)) * (ly / standOff(key)) ** 2) / part;
    between(timesMore(key) / byDistance, 0.6, 1, key);
    between(standOff(key) / ly, 1e-4, 0.01, key);
  }
  // A sphere has 4π steradians, and what is far away takes up as much as if it were flat.
  near(solidOf(1, 1, 90) * 6, 4 * Math.PI, 1e-9); // one side of a cube around us
  near(solidOf(1, 0.5, 1), RAD ** 2 / 2, 1e-3);
  assert.equal(FILLS, 70);
});

test('how long Hubble looked is the sum of its parts', () => {
  const hours = key => SIGHTS[key].took / 3600;
  assert.equal(SIGHTS.orion.took, 104 * 1915); // fields and seconds, Robberto et al. 2013, table 3
  assert.equal(SIGHTS.crab.took, 8 * 11700); // program 8222
  assert.equal(SIGHTS.veil.took, 6 * 6345); // program 14056
  assert.equal(SIGHTS.ring.took, 9010); // O'Dell et al. 2013
  for (const [key, h] of [['pillars', 30.5], ['cats-eye', 1.2], ['butterfly', 6.5], ['whirlpool', 9], ['sombrero', 10.2]]) near(hours(key), h, 1e-9, key); // NASA's page of each
});

test('each photo is there, with its map, and lies where it was taken', () => {
  const size = name => {
      const it = readFileSync(file(`art/eyes/${name}.webp`));
      assert.equal(it.toString('latin1', 8, 15), 'WEBPVP8', name);
      return [it.readUInt16LE(26) & 0x3fff, it.readUInt16LE(28) & 0x3fff];
    },
    { photos } = JSON.parse(text('data/photos.json'));
  assert.equal(KEYS.length, 9);
  assert.deepEqual(Object.keys(about), KEYS);
  for (const key of KEYS) {
    const { photo, w, h, wide } = SIGHTS[key],
      it = placeOf(key);
    assert.deepEqual(size(key), [w, h], key);
    const [a, b] = size(`${key}-light`);
    near(a / b, w / h, 0.003, key);
    assert.deepEqual([about[key].w, about[key].h], [w, h], key);
    near(angle(photoPoint(it, 0, 0.5), photoPoint(it, 1, 0.5)) * DEG * 60, wide, 0.001, key);
    near(longSide(SIGHTS[key]) / 60, Math.max(it.sw, it.sh), 1e-9, key);
    // ESA may correct its list, but not by much.
    const theirs = photos.find(p => p.tel === 'h' && p.id === photo);
    if (!theirs) continue;
    assert.ok(angle(photoCentre(it), photoPoint(theirs, 0.5, 0.5)) * DEG < 0.03 * it.sw, `${key} lies somewhere else`);
    near(theirs.sw, it.sw, 0.03, key);
    // The full-size one is laid over ours when one looks closer. sizesFrom() in photos.js takes none of another shape.
    near(theirs.w / theirs.h, w / h, 0.005, `${key} has another shape`);
    assert.ok(theirs.w > 1300 && theirs.w > 1.15 * w, `${key} is no sharper there`);
    between(Math.abs(((theirs.rot - it.rot + 540) % 360) - 180), 0, 1, `${key} is turned`);
  }
});

test('the texts say how bright they are, and that is true', () => {
  const { pillars, veil: threads, whirlpool, 'cats-eye': cat } = about,
    MOONLIT = (0.25 * 0.15) / Math.PI, // ground that sends back 15 percent of the 0.25 lux of a full Moon, in cd/m²
    MILKY_WAY = 10 ** ((12.58 - 21) / 2.5); // 21 magnitudes per square arcsecond
  between(pillars.patch / MOONLIT, 0.5, 2, 'the haze of the Pillars');
  between(whirlpool.mean / MILKY_WAY, 0.5, 2, 'the Whirlpool');
  between(cat.patch, 0.5, 2, 'the middle of the Cat’s Eye'); // a street under its lamps
  for (const key of KEYS) {
    const { mean, patch, most, decades } = about[key];
    assert.ok(mean < patch && patch <= most * 1.001, key);
    between(decades, 3, 5, key);
    if (key !== 'veil') assert.ok(threads.mean < mean && threads.patch < patch, `the Veil isn’t fainter than ${key}`);
    if (key !== 'cats-eye') assert.ok(cat.patch > 5 * patch, `the Cat’s Eye isn’t brighter than ${key}`);
  }
  // Cells for the day see colors at the heart of Orion and in the Cat's Eye. In the haze of the Pillars, in the Veil and in the galaxies they hardly see a thing.
  // As in the painter, colors begin at twice what those cells can just see, and are all there at 27 times that.
  const [dim] = inTheWay(1, false),
    colorful = key => clamp(((about[key].patch * SIGHTS[key].day) / (dim * REAL * justSeen(6, dim)) - 2) / 25);
  assert.equal(colorful('cats-eye'), 1);
  assert.ok(colorful('orion') > 0.6, 'no green at the heart of Orion');
  between(colorful('ring'), 0.2, 0.7, 'a hint of green');
  for (const key of ['pillars', 'veil']) assert.ok(colorful(key) < 0.1, `too much color at ${key}`);
});

test('whoever comes from the light sees the brightest thing first', () => {
  const after = Object.fromEntries(KEYS.map(key => [key, glimmerAt(key, about[key].patch)]));
  for (const key of KEYS) between(after[key], 10, 900, key);
  assert.equal(Math.min(...Object.values(after)), after['cats-eye']);
  assert.equal(Math.max(...Object.values(after)), after.veil);
  assert.ok(glimmerAt('pillars', 1e-9) >= READY * 60 - 1); // never, in truth
});

test('the race goes on in order, and only ever forward', () => {
  for (const key of KEYS) for (const light of [false, true]) {
    const { patch } = about[key],
      stages = stagesOf(key, light, patch),
      film = filmOf(key, light, patch),
      { took } = SIGHTS[key];
    assert.equal(stages[0][1], FIRST);
    assert.deepEqual(stages.at(-1), ['done', took]);
    for (let i = 1; i < stages.length; i++) assert.ok(stages[i][1] > stages[i - 1][1], `${key}: ${stages[i][0]} comes too early`);
    for (const [name, from] of stages) {
      assert.equal(stageAt(stages, from), name);
      assert.ok(SAY[name] ?? SAY[light ? 'light' : 'dark'][name], `nothing is said about ${name}`);
    }
    between(film.long, 20, 35, key);
    assert.equal(film.at(0), FIRST);
    assert.equal(film.at(film.long), took);
    let last = 0;
    for (let s = 0; s <= film.long + AFTER; s += 0.05) {
      const at = film.at(s);
      assert.ok(at >= last, `${key} goes back at ${s}`);
      last = at;
      between(nearerAt(film, s), 1, NEARER, key);
      between(sweepAt(film, s, 0.4), 0.05, 0.95, key);
      if (s > 0.5 && s < film.long - 0.5) between(film.of(at) - s, -0.01, 0.01, key);
    }
    assert.equal(nearerAt(film, 0), 1);
    assert.equal(nearerAt(film, film.long + AFTER), 1);
    if (!light) assert.ok(nearerAt(film, film.of(600)) > 2.9, 'it doesn’t look closer');
    near(sweepAt(film, 0, 0.4), 0.4, 1e-9);
    near(sweepAt(film, film.long + AFTER, 0.4), 0.4, 1e-9);
  }
});

test('smaller copies of a map have as much light on them', () => {
  const [w, h] = [97, 64],
    data = Float32Array.from({ length: w * h }, (_, i) => 1 + Math.sin(i * 0.37) + 5 * +(i === 3000)),
    levels = smaller({ w, h, data }),
    mean = a => a.reduce((sum, x) => sum + x, 0) / a.length;
  assert.deepEqual(levels.map(l => [l.w, l.h]), [[97, 64], [48, 32], [24, 16], [12, 8]]);
  for (const l of levels) {
    assert.equal(l.data.length, l.w * l.h);
    near(mean(l.data), mean(data), 0.05);
  }
  for (const l of smaller({ w: 40, h: 40, data: new Float32Array(1600).fill(3) })) for (const x of l.data) near(x, 3, 1e-6);
});

test('so many dots of light come in', () => {
  for (const key of KEYS) between(countsEach(key, about[key].mean), 1e5, 1e7, key);
  near(countsEach('orion', 2 * about.orion.mean), 2 * countsEach('orion', about.orion.mean), 1e-9);
  // After a tenth of a second, Hubble has fewer than there are cells on the page, and in the end more than there are dots on the real photo.
  for (const key of KEYS) assert.ok(countsEach(key, about[key].mean) * SIGHTS[key].took > THINGS[key].dots * 1e6, key);
});

test('how long it was is told in few words', () => {
  for (const [seconds, words] of [[0.001, '0.001 seconds'], [0.1, '0.1 seconds'], [2.04, '2.0 seconds'], [12, '12 seconds'], [60, '60 seconds'], [120, '2 minutes'], [4320, '72 minutes'], [7200, '2 hours'], [109800, '30.5 hours']]) assert.equal(lookedFor(seconds), words);
});

test('an address says which photo, whether one comes from the light, and after how long', () => {
  assert.equal(eyesWhat({}), '');
  assert.equal(eyesWhat({ key: 'orion', light: true }), 'orion/from-the-light');
  assert.equal(eyesWhat({ light: true }), 'pillars/from-the-light');
  assert.equal(eyesWhat({ key: 'crab', at: 0.1 }), 'crab/0.1s');
  assert.deepEqual(readEyes(''), { key: 'pillars', light: false, at: null });
  assert.deepEqual(readEyes('from-the-light'), { key: 'pillars', light: true, at: null });
  assert.deepEqual(readEyes('ring/from-the-light/40min'), { key: 'ring', light: true, at: 2400 });
  assert.deepEqual(readEyes('ring/900h'), { key: 'ring', light: false, at: SIGHTS.ring.took });
  for (const key of KEYS) for (const light of [false, true]) for (const at of [null, 0.001, 0.1, 2, 47, 600, 3600, SIGHTS[key].took]) {
    const page = readEyes(eyesWhat({ key, light, at }));
    assert.deepEqual([page.key, page.light, page.at === null], [key, light, at === null], eyesWhat({ key, light, at }));
    if (at !== null) near(page.at, at, 0.06, key);
  }
  for (const nonsense of ['moon', 'orion/moon', 'orion/12', 'orion/12s/3s', 'orion/from-the-light/from-the-light', 'constructor', '__proto__', 'orion/ring', '12parsec']) assert.equal(readEyes(nonsense), null, nonsense);
});

test('there is something to say about each of them', () => {
  const sentence = /^[\p{Lu}\d“].*[.”]$/u,
    fine = t => {
      assert.match(t, sentence, t);
      assert.doesNotMatch(t, /[—'"]| {2}|minus/, t);
    },
    credits = text('THIRD-PARTY.txt').replace(/\s+/g, ' ');
  assert.deepEqual(Object.keys(THINGS), KEYS);
  for (const key of KEYS) {
    const { it, short, sees, more, colors, dots, credit, from } = THINGS[key];
    assert.match(it, /^the \p{Lu}/u);
    assert.ok(short.length <= 9, short);
    assert.ok(sees.length <= 62 && /^\p{Ll}/u.test(sees) && !sees.endsWith('.'), sees);
    for (const t of [more, colors]) fine(t);
    assert.ok(dots >= 1 && credit.includes('NASA'), key);
    assert.ok(credits.includes(`(${SIGHTS[key].photo}): ${credit.replaceAll('’', "'")}`), `the credit of ${key} isn’t in THIRD-PARTY.txt`);
    assert.ok(from.length > 1 && from.every(([url, name, kind]) => /^https:\/\/\S+$/.test(url) && name && kind), key);
  }
  for (const t of [...EYES.text, EYES.light, ...EYES.closer, EYES.colors, EYES.bright, EYES.dark, EYES.long, ...EYES.how]) fine(t.replace(/\{\w+\}/g, 'x').replace(/^x/, 'X'));
  for (const { line, why } of [SAY.way, SAY.done, ...Object.values(SAY.dark), ...Object.values(SAY.light)]) {
    fine(line.replace('{took}', '30.5 hours').replace('{it}', 'it'));
    fine(why.replace(/^\{far\}/, '6,500').replace(/\{\w+\}/g, 'x'));
    assert.ok(line.replace('{took}', '30.5 hours').replace('{it}', 'the Whirlpool Galaxy').length <= 46, line);
  }
  // The photos of the largest copy: ESA says how many dots each of them has.
  const { photos } = JSON.parse(text('data/photos.json'));
  for (const key of KEYS) {
    const p = photos.find(p => p.tel === 'h' && p.id === SIGHTS[key].photo);
    if (p) between((p.w * p.h) / 1e6 - THINGS[key].dots, -1, 1, key);
  }
});
