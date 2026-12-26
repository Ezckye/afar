// The asteroids: reading the lists, packing each path into twelve bytes, and finding the rocks where JPL says they are.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import {
  CARD, FIRST, GROUPS, PATH, along, anomaly, codeOf, foundCode, foundDay, jupiterAt, meanAt, nameOf, pack, placeOf, readCard, readCode, tally, unpack, whenOf, wideFrom, writeCard, yearsOf,
} from '../site/js/rocks.js';
import { gather, groupOf, readFind, readOrbit, unpackDate, unpackNumber } from '../tools/sources/asteroids.mjs';
import { linesOf } from '../tools/lib.mjs';
import { part } from '../site/js/feeds.js';
import { AU, DAY, planet } from '../site/js/astro.js';
import { DEG, RAD, len } from '../site/js/math.js';
import * as rocks from '../site/js/about/rocks.js';

const file = name => readFileSync(new URL(name, import.meta.url)),
  real = JSON.parse(file('asteroids.json')),
  about = JSON.parse(file('../site/data/asteroids.json')),
  names = JSON.parse(file('../site/data/asteroid-names.json')),
  [paths, cards, index] = ['asteroids.bin', 'asteroid-ids.bin', 'asteroid-index.bin'].map(name => file(`../site/data/${name}`)),
  words = new Uint32Array(paths.buffer.slice(paths.byteOffset, paths.byteOffset + paths.length)),
  pathOf = n => unpack(words.subarray(n * 3, n * 3 + 3), n),
  cardOf = n => readCard(new DataView(cards.buffer, cards.byteOffset + n * CARD, CARD)),
  called = names.names.split('\n'),
  finders = names.finders.split('\n').map(f => f.split('\t')),
  near = (a, b, off, what) => assert.ok(Math.abs(a - b) <= off, `${what ?? ''} ${a} is not within ${off} of ${b}`),
  day = (y, m, d) => (Date.UTC(y, m - 1, d) - FIRST) / DAY;
let sum = 0;
const numberAt = new Map(names.steps.map((step, n) => [(sum += step), n]));

test('both lists of the Minor Planet Center are read', () => {
  assert.deepEqual(['00001  ', 'A0000  ', 'a0000  ', 'z9999  ', '~0000  ', '~000z  ', '~0010  ', 'J60S01B', 'PLS4847', '_EH0000'].map(unpackNumber), [1, 1e5, 36e4, 619999, 62e4, 620061, 620062, 0, 0, 0]);
  assert.equal(unpackDate('K2669'), Date.UTC(2026, 5, 9));
  assert.equal(unpackDate('K243V'), Date.UTC(2024, 2, 31));
  const [ceres, , , , , ys4, sb1, pl, ha] = real.later.map(readOrbit);
  assert.deepEqual([ceres.number, ceres.name, ceres.code, ceres.H, ceres.a, ceres.e, ceres.i, ceres.times, ceres.last, ceres.risk], [1, 'Ceres', 0, 3.34, 2.7655526, 0.0796923, 10.58803, 126, 2026, false]);
  assert.deepEqual([ys4.number, ys4.name, nameOf(ys4.code), ys4.kind], [620000, '', '2019 YS4', 3]);
  assert.deepEqual([sb1, pl, ha].map(o => [o.number, nameOf(o.code), o.times, o.arc]), [[0, '1960 SB1', 4, 0], [0, '4847 P-L', 8, 0], [0, '2014 HA620', 1, 2]]);
  assert.ok(real.orbits.map(readOrbit).find(o => o.name === 'Apophis').risk);
  const finds = real.finds.map(readFind);
  assert.deepEqual(finds.map(f => [f.number, f.at, f.place, f.who]), [
    [1, 0, 'Palermo', 'Piazzi, G.'],
    [2, day(1802, 3, 28), 'Bremen', 'Olbers, H. W.'],
    [3, day(1804, 9, 1), 'Lilienthal', 'Harding, K.'],
    [1e5, day(1982, 9, 28), 'Palomar', 'Gibson, J.'],
    [36e4, day(2001, 12, 18), 'Socorro', 'LINEAR'],
    [62e4, day(2019, 12, 30), 'Haleakala', 'Pan-STARRS 1'],
  ]);
  assert.equal(nameOf(finds[3].code), '1982 SH1');
  assert.equal(readFind(''), null);
});

test('first names fit in a number, come back the same, and sort by the time they were given', () => {
  const list = ['4847 P-L', '2040 T-3', 'A801 AA', 'A924 WA', '1925 AA', '1950 DA', '1960 SB1', '1999 JU3', '1999 JV3', '2004 MN4', '2014 HA620', '2024 YR4', '2026 AB'];
  for (const name of list) assert.equal(nameOf(codeOf(name)), name);
  const dated = list.slice(2).map(codeOf);
  assert.deepEqual([...dated].sort((a, b) => a - b), dated);
  for (const no of ['', 'Ceres', '1999 IU3', '1999 JI', '99942', '1999', '1799 AA', '2010 A1']) assert.equal(codeOf(no), 0, no);
  assert.deepEqual(whenOf(codeOf('1999 JU3')), [Date.UTC(1999, 4, 1), Date.UTC(1999, 4, 16)]);
  assert.deepEqual(whenOf(codeOf('2024 YR4')), [Date.UTC(2024, 11, 16), Date.UTC(2025, 0, 1)]);
  assert.deepEqual(['1999ju3', '1999-JU3', '4847 p-l', '4847 PL', '2040 t3', 'a801 aa', '2024yr4', '2024 YR04'].map(t => nameOf(readCode(t))), ['1999 JU3', '1999 JU3', '4847 P-L', '4847 P-L', '2040 T-3', 'A801 AA', '2024 YR4', '2024 YR4']);
  for (const no of ['ngc 1300', '99942', 'eros', 'm31', '433 eros']) assert.equal(readCode(no), 0, no);
});

test('a path fits in twelve bytes, and who it is in twenty', () => {
  const turned = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;
  for (const [n, l] of [...real.orbits, ...real.later].entries()) {
    const o = { ...readOrbit(l), found: 81234 - n * 2900, size: n % 16, group: n % 7 },
      words = pack(o),
      back = unpack(words, n);
    assert.ok(words.every(w => Number.isInteger(w) && w >= 0 && w < 2 ** 32));
    near(back.a / o.a, 1, 4.5e-5, `${o.name} a`);
    near(back.e, o.e, 0.0021, `${o.name} e`);
    near(back.i * DEG, o.i, 0.18, `${o.name} i`);
    for (const [k, off] of [['node', 0.09], ['peri', 0.09], ['mean', 0.023]]) near(turned(back[k] * DEG, o[k]), 0, off, `${o.name} ${k}`);
    assert.ok(back.found <= o.found && back.found > o.found - (o.found > day(1990, 1, 1) ? 10 : 47));
    assert.deepEqual([back.size, back.group, back.risk], [n % 16, n % 7, o.risk]);
  }
  for (const d of [0, 1, 40, 69033, 69034, 69050, 82000]) assert.ok(foundDay(foundCode(d)) <= d);
  const view = new DataView(new ArrayBuffer(CARD * 2)),
    who = { number: 99942, times: 14, code: codeOf('2004 MN4'), found: 74314, exactly: true, risk: true, H: 19.09, finder: 1234, wide: 0.34, light: 0.35, day: 30.56, last: 2022, arc: 0 },
    once = { number: 0, times: 1, code: codeOf('2014 HA620'), found: 77900, exactly: false, risk: false, H: NaN, finder: 0, last: 2014, arc: 400 };
  writeCard(view, 0, who);
  writeCard(view, CARD, once);
  const [a, b] = [readCard(view, 0), readCard(view, CARD)];
  for (const k of ['number', 'times', 'code', 'found', 'exactly', 'risk', 'H', 'finder', 'last', 'arc']) assert.equal(a[k], who[k], k);
  for (const k of ['wide', 'light', 'day']) near(a[k] / who[k], 1, 0.01, k);
  assert.deepEqual([b.number, b.H, b.wide, b.light, b.day, b.arc, b.exactly], [0, null, null, null, null, 400, false]);
});

test('Kepler’s equation is solved for every shape of path', () => {
  for (const e of [0, 0.01, 0.35, 0.7, 0.97, 0.999])
    for (let mean = -9; mean < 9; mean += 0.37) {
      const E = anomaly(mean, e),
        off = E - e * Math.sin(E) - mean;
      near(off - 2 * Math.PI * Math.round(off / 2 / Math.PI), 0, 1e-9, `e ${e}, at ${mean}`);
    }
  near(yearsOf(5.2044), 11.87, 0.01);
  near(wideFrom(3.34, 0.09), 952, 2); // Ceres is 939 km wide
});

test('asteroids are where JPL’s Horizons has them', () => {
  const [s, c] = [Math.sin(23.4392911 * RAD), Math.cos(23.4392911 * RAD)];
  let worst = 0;
  for (const [n, l] of real.orbits.entries()) {
    const o = readOrbit(l),
      places = real.places[o.number];
    if (!places) continue;
    const packed = unpack(pack({ ...o, found: 0, size: 0, group: 0 }), n);
    for (const [k, [t, x, y, z]] of places.entries()) {
      const p = placeOf(packed, (t * 1e3 - o.epoch) / DAY, o.epoch),
        off = len([p[0] / AU - x, p[1] / AU - (y * c - z * s), p[2] / AU - (y * s + z * c)]);
      if (k === 0) worst = Math.max(worst, off);
      if (k === 0) assert.ok(off < 0.009, `${o.name} is ${off} au off after half a year`);
      else if (o.name !== 'Apophis') assert.ok(off < 0.1, `${o.name} is ${off} au off after ${Math.round((t * 1e3 - o.epoch) / DAY / 365)} years`);
    }
  }
  assert.ok(worst * AU < 1.3e6, `${worst * AU} km`); // docs/accuracy.md says so
});

test('each belongs to a kind', () => {
  const jupiter = ms => {
      const [x, y, z] = planet('jupiter', ms),
        t = 23.4392911 * RAD;
      return Math.atan2(y * Math.cos(t) + z * Math.sin(t), x) * DEG;
    },
    kinds = Object.fromEntries(real.orbits.map(readOrbit).map(o => [o.name, GROUPS[groupOf(o, jupiter(o.epoch))]]));
  assert.deepEqual(kinds, {
    Ceres: 'belt', Pallas: 'belt', Vesta: 'belt', Hygiea: 'belt', Psyche: 'belt', Lutetia: 'belt', Ida: 'belt', Gaspra: 'belt',
    Eros: 'near', Phaethon: 'near', Itokawa: 'near', Didymos: 'near', Apophis: 'near', Bennu: 'near', Ryugu: 'near',
    Achilles: 'ahead', Patroclus: 'behind', Hilda: 'hilda', Chiron: 'between', Sedna: 'beyond',
  });
});

test('Trojans stay in their camps, and Hildas out of Jupiter’s way', () => {
  const { epoch } = about,
    turned = x => x - 2 * Math.PI * Math.round(x / 2 / Math.PI);
  let [seen, stray] = [0, 0];
  for (let n = 0; n < about.count; n++) {
    const o = pathOf(n),
      kind = GROUPS[o.group];
    if (!['ahead', 'behind', 'hilda'].includes(kind)) continue;
    for (const years of [-150, -40, 0, 15, 90]) {
      const days = years * 365.25,
        mean = meanAt(o, days, epoch),
        low = o.node + o.peri,
        jupiter = jupiterAt(epoch + days * DAY);
      let off;
      if (kind !== 'hilda') off = turned(mean + low - jupiter) * DEG * (kind === 'ahead' ? 1 : -1);
      else off = 60 - Math.abs(turned(3 * jupiter - 2 * mean - 3 * low) * DEG) / 3; // how near Jupiter can be when a Hilda is at its farthest
      seen++;
      if (!(off > 10 && off < 130)) stray++; // a few are only passing by
    }
  }
  assert.ok(seen > 3000, `only ${seen} looked at`);
  assert.ok(stray / seen < 0.02, `${stray} of ${seen} strayed`);
});

test('a list is read line by line, packed or not, however it is cut', async () => {
  const text = 'Čiurlionis\nplain\n\nʻOumuamua, the last one',
    cut = function* (b, size) {
      for (let i = 0; i < b.length; i += size) yield b.subarray(i, i + size);
    },
    all = async pieces => {
      const out = [];
      for await (const l of linesOf(pieces)) out.push(l);
      return out;
    };
  for (const size of [1, 7, 1000]) {
    assert.deepEqual(await all((async function* () { yield* cut(Buffer.from(text), size); })()), text.split('\n'));
    assert.deepEqual(await all((async function* () { yield* cut(gzipSync(text), Math.max(2, size)); })()), text.split('\n'));
  }
  assert.deepEqual(await all((async function* () {})()), []);
});

test('the lists become files that find their way to each other', async () => {
  const each = async function* (list) { yield* list; },
    files = await gather({
      orbits: each(['MPCORB', 'Credit: the Minor Planet Center', '-'.repeat(160), ...real.orbits, '', ...real.later.slice(5)]),
      finds: each(real.finds),
      sizes: { data: [['1', '939.4', '0.09', '9.07'], ['1960 SB1', '4.2', null, null]] },
      at: Date.UTC(2026, 11, 24),
    }),
    j = files['asteroids.json'],
    [bin, ids, index] = ['asteroids.bin', 'asteroid-ids.bin', 'asteroid-index.bin'].map(f => files[f]),
    list = files['asteroid-names.json'];
  assert.deepEqual([j.count, j.known, j.named, j.numbered, j.once, j.measured], [24, 24, 20, 21, 1, 2]);
  assert.equal(j.epoch, Date.UTC(2026, 5, 9)); // all are moved on to the latest date
  assert.equal(j.groups.reduce((a, b) => a + b), 24);
  assert.equal(j.months.reduce((a, b) => a + b), 24);
  assert.deepEqual([bin.length, ids.length], [24 * PATH, 24 * CARD]);
  assert.match(files['asteroid-orbits-header.txt'].toString(), /^MPCORB\nCredit: the Minor Planet Center\n$/);
  // By its number, then who it is, then who found it.
  const at = number => index.readUIntLE((number - 1) * 3, 3) - 1,
    who = n => readCard(new DataView(ids.buffer, ids.byteOffset + n * CARD, CARD));
  assert.equal(list.names.split('\n')[at(1)], 'Ceres');
  assert.equal(list.finders.split('\n')[who(at(1)).finder], 'Palermo\tPiazzi, G.');
  near(who(at(1)).wide, 939.4, 4);
  assert.equal(at(5), -1); // there is no such one here
  // By its first name. They are sorted, so that it can be looked up.
  const codes = Array.from({ length: j.index.codes }, (_, k) => [index.readUInt32LE(j.index.numbers * 3 + k * 7), index.readUIntLE(j.index.numbers * 3 + k * 7 + 4, 3) - 1]);
  assert.deepEqual(codes.map(([c]) => c), codes.map(([c]) => c).sort((a, b) => a - b));
  const sb1 = codes.find(([c]) => c === codeOf('1960 SB1'))[1];
  near(who(sb1).wide, 4.2, 0.02);
  // The path was moved on to the same date as the others.
  const ceres = unpack(new Uint32Array(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)).subarray(at(1) * 3, at(1) * 3 + 3), at(1));
  near(ceres.mean * DEG, 274.4, 0.3); // 274.42 in the list of September
});

test('how many were known at any moment follows from the months', () => {
  const known = tally(about.months);
  assert.equal(known(FIRST), 0);
  assert.equal(known(Date.UTC(1810, 0, 1)), 4);
  assert.equal(known(Date.now() + 9e11), about.known);
  assert.equal(known(Date.UTC(1945, 0, 1)), known(Date.UTC(1946, 0, 1))); // in that year, nobody found any
  let last = 0;
  for (let y = 1801; y < 2027; y += 0.7) assert.ok(known(Date.UTC(y | 0, (y % 1) * 12)) >= last && (last = known(Date.UTC(y | 0, (y % 1) * 12))) >= 0);
});

test('a piece of a large file arrives, also from a server that can only start at its beginning, and after a broken connection', async () => {
  const all = Buffer.from(Array.from({ length: 5000 }, (_, i) => i % 251));
  let calls = 0;
  const server = createServer((q, r) => {
    calls++;
    if (q.url === '/whole') return void r.end(all);
    if (q.url === '/none') return void r.writeHead(404).end();
    if (q.url === '/breaks' && calls < 3) return void (r.writeHead(206, { 'content-length': 100 }), r.write(all.subarray(0, 40)), setTimeout(() => r.destroy(), 5));
    const [, from, to] = q.headers.range.match(/bytes=(\d+)-(\d+)/);
    r.writeHead(206).end(all.subarray(+from, +to + 1));
  });
  await new Promise(done => server.listen(0, done));
  const get = (path, ...more) => part(`http://localhost:${server.address().port}${path}`, ...more);
  try {
    for (const path of ['/ranges', '/whole', '/breaks']) {
      calls = 0;
      assert.deepEqual(Buffer.from(await get(path, 1200, 1300, { patience: 1 })), all.subarray(1200, 1300), path);
    }
    calls = 0;
    await assert.rejects(get('/none', 0, 10, { patience: 1 }), /404/);
    assert.equal(calls, 1);
    await assert.rejects(get('/whole', 0, 10, { signal: AbortSignal.abort() }));
  } finally {
    server.close();
  }
});

/* ---------- The files that come with the code ---------- */

test('the asteroid files belong together', () => {
  const { count, named, rare, index: at } = about;
  assert.deepEqual([paths.length, cards.length, index.length], [count * PATH, count * CARD, at.numbers * 3 + at.codes * 7]);
  assert.ok(named <= rare && rare <= count && called.length === named && names.steps.length === named);
  assert.equal(about.months.reduce((a, b) => a + b), about.known);
  assert.equal(about.groups.reduce((a, b) => a + b), about.known);
  assert.deepEqual([...at.marks].sort((a, b) => a - b), at.marks);
  assert.match(file('../site/data/asteroid-orbits-header.txt').toString(), /proper attribution\s+to the Minor Planet Center/);
  for (const [number, n] of [...numberAt].filter((_, i) => i % 97 === 0)) {
    assert.equal(index.readUIntLE((number - 1) * 3, 3) - 1, n);
    const card = cardOf(n);
    assert.equal(card.number, number);
    assert.ok(Math.abs(card.found - pathOf(n).found) < 47);
  }
});

/** Whole sentences, typed properly, with nothing missing from the middle. */
function reads(text, whose) {
  assert.match(text, /^[“\d\p{Lu}ʻꞌ].*[.”]$/su, `${whose}: ${text}`);
  assert.doesNotMatch(text, /undefined|null|NaN|Infinity|[—"]| {2}|\.\.|\b0 (km|meters|years|days)\b/, `${whose}: ${text}`);
}
const whoAt = n => {
  const card = cardOf(n),
    [place, who] = finders[card.finder];
  return { ...card, name: called[n] ? rocks.spelled(called[n], card.number) : null, first: nameOf(card.code), place, who, day: FIRST + card.found * DAY, half: whenOf(card.code)?.[0] ?? null, spin: card.day };
};
test('there is something to say about every asteroid', () => {
  const some = [...Object.keys(rocks.NOTABLE)].map(k => numberAt.get(+k)).filter(n => n !== undefined);
  for (let n = 3; n < about.count; n += 23) some.push(n);
  for (const n of some) {
    const who = whoAt(n),
      path = pathOf(n),
      { text, found, facts } = rocks.describe(who, path, GROUPS[path.group]),
      whose = who.name ?? who.first;
    assert.ok(text.length && found.length, whose);
    for (const t of [...text, ...found]) reads(t, whose);
    for (const [what, value] of facts) if (value) assert.doesNotMatch(String(value), /undefined|null|NaN|Infinity|^$/, `${whose}: ${what}`);
  }
});
test('the stories are about asteroids that exist, and every list on the cards leads to one', () => {
  const said = new Set(Object.keys(rocks.NOTABLE));
  for (const [who, [line, ...text]] of Object.entries(rocks.NOTABLE)) {
    reads(line, who);
    assert.ok(line.length < 62, `${who}: ${line}`);
    assert.ok(text.length, who);
    for (const t of text) reads(t, who);
    assert.ok(numberAt.has(+who) || rocks.LATELY[who] || codeOf(who), who);
  }
  for (const who of [...rocks.VISITS, ...Object.values(rocks.KIND).flatMap(k => k.members)]) assert.ok(said.has(String(who)), `${who} has no story`);
  for (const who of rocks.MORE.flatMap(([, list]) => list)) assert.ok(said.has(String(who)) || rocks.NAMED[who], `there is nothing to say about ${who}`);
  for (const number of [...rocks.ON_PICTURE, ...Object.keys(rocks.NAMED).map(Number)]) assert.ok(numberAt.has(number), String(number));
  assert.deepEqual(Object.keys(rocks.KIND), GROUPS.filter(kind => kind !== 'behind'));
  for (const [kind, { short, text, say }] of Object.entries(rocks.KIND)) for (const t of [short, ...text, say]) reads(t, kind);
  for (const t of [rocks.watched(2405), rocks.ROUND, rocks.ROUND_SAYS, rocks.TURNING, rocks.TURNING_SAYS]) reads(t, 'the card');
});
test('the years in which they were found each have a line', () => {
  assert.ok(rocks.MOMENTS.every(([year], i, all) => !i || year > all[i - 1][0]));
  for (let year = 1801; year < 2030; year++) reads(rocks.momentAt(year), String(year));
});
test('names, sizes and jumps are put in words', () => {
  assert.equal(rocks.people('Brown, M. E., Trujillo, C. A., Rabinowitz, D. L.'), 'M. E. Brown, C. A. Trujillo and D. L. Rabinowitz');
  assert.equal(rocks.people('LINEAR'), 'LINEAR');
  assert.deepEqual(rocks.finders([['LINEAR', 120], ['Mount Lemmon Survey', 100], ['Mt. Lemmon Survey', 60], ['CSS', 7]]), [['Mount Lemmon Survey', '160'], ['LINEAR', '120'], ['Catalina Sky Survey', '7']]);
  assert.equal(rocks.wideWords({ from: 0.8, to: 1.9 }), '800 meters to 1.9 km');
  assert.equal(rocks.wideWords({ is: 939 }), '939 km');
  assert.equal(rocks.jump(1), 'You would never come down');
  assert.match(rocks.jump(939), /^Up 2\d meters, and down after 2\d seconds$/);
  assert.equal(rocks.widthKnown(99942), '370 meters');
  assert.equal(rocks.widthKnown(153), '');
  // Pluto at its brightest is of magnitude 13.7, and Vesta can be seen without a telescope.
  near(rocks.brightnessOf(-0.55, 29.66, 28.66, 0), 14.1, 0.5);
  near(rocks.brightnessOf(3.25, 2.15, 1.14, 0), 5.2, 0.2);
});
test('a point of a path is on it', () => {
  const o = pathOf(0),
    [low, high] = [len(along(o, 0)) / AU, len(along(o, Math.PI)) / AU];
  near(low, o.a * (1 - o.e), 1e-9);
  near(high, o.a * (1 + o.e), 1e-9);
});
