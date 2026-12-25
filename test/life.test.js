import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  FIRST_STAR, MANY, SPACE_AGE, acrossOf, aimFor, arcsTo, besideFor, codeOf, crossingsOf, dayFrom, fanOf, figures, fitOf, inRows, layOf, lifeOf, matches, momentOf, nightFor, readLife, saidOf, seenWith, sidesOf, standing, varied, whatOf,
} from '../site/js/life.js'; // prettier-ignore
import { YEAR, starOf } from '../site/js/born.js';
import { makePlacer } from '../site/js/labels.js';
import { standsAt as sunAt } from '../site/js/suns.js';
import { lookToward } from '../site/js/astro.js';
import { DEG, RAD, angle, cross, dot, fromSky, len, mul, unit } from '../site/js/math.js';

const NOW = Date.UTC(2026, 11, 25, 8),
  SHANGHAI = { name: 'Shanghai', lat: 31.23, lon: 121.47, tz: 'Asia/Shanghai' },
  near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? 'got'} ${a}, wanted ${b} ± ${by}`);

/** The stars as the page has them: where they are, how bright, and how far. */
const stars = (() => {
  const file = name => readFileSync(new URL(`../site/data/${name}`, import.meta.url)),
    [sky, facts] = [file('stars.bin'), file('starfacts.bin')],
    list = [];
  for (let o = 0; o + 8 <= sky.length; o += 8) {
    const [ra, dec, far] = [(sky.readUInt16LE(o) / 65535) * 360, (sky.readInt16LE(o + 2) / 32767) * 90, facts.readUInt16LE(o)];
    list.push({ dec, mag: sky.readInt16LE(o + 4) / 1000, ly: far ? 2 ** (far / 4000) : 0, dir: fromSky(ra, dec) });
  }
  for (const [, ra, dec, ly, mag] of JSON.parse(file('neighbors.json')).stars ?? JSON.parse(file('neighbors.json'))) list.push({ dec, mag, ly, dir: fromSky(ra, dec) });
  return list;
})();
const reachesOf = days => days.map(d => (NOW - momentOf(d, NOW)) / YEAR),
  SPACE = reachesOf(SPACE_AGE.map(d => d.when)),
  LIFE = reachesOf(['1991-08-21', '1997-09', '2003', '2009-07', '2013-10-10', '2017-05-20', '2019-02-11']);
/** A made-up life, always the same for the same number. */
function someLife(n) {
  let seed = 7919 * (n + 1);
  const next = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648),
    age = 16 + next() * 64;
  return [age, ...Array.from({ length: 2 + Math.floor(next() * 8) }, () => 4.3 + next() * (age - 4.3))].sort((a, b) => b - a);
}

test('a day may be a year, a month or a day', () => {
  assert.equal(dayFrom('1998'), '1998');
  assert.equal(dayFrom('1998', '6'), '1998-06');
  assert.equal(dayFrom('1998', '6', '7'), '1998-06-07');
  assert.equal(dayFrom('2000', '2', '29'), '2000-02-29');
  for (const no of [[''], ['98'], ['1700'], ['1998', '13'], ['1999', '2', '29'], ['1998', '', '7'], ['nineteen'], ['1998.5']]) assert.equal(dayFrom(...no), null, no.join());
  assert.equal(momentOf('1998-06-07', NOW), Date.UTC(1998, 5, 7, 12));
  near(momentOf('1998', NOW), Date.UTC(1998, 6, 2), 864e5, 'the middle of the year');
  near(momentOf('1998-06', NOW), Date.UTC(1998, 5, 16), 864e5, 'the middle of the month');
  assert.equal(momentOf('2026', Date.UTC(2026, 1, 1)), Date.UTC(2026, 1, 1), 'a year that has only begun');
  assert.equal(momentOf('2027', NOW), null);
  assert.equal(momentOf('2026-12-26', NOW), null);
  assert.equal(momentOf('2026-12-26', Date.UTC(2026, 11, 25, 14)), Date.UTC(2026, 11, 25, 14), 'where it is tomorrow already');
});

test('the light of each star set out at about that time', () => {
  for (const reach of [5, 12, 30, 57, 90, 120])
    for (const { i, off } of matches(stars, reach)) {
      near(stars[i].ly - reach, off, 1e-9);
      assert.ok(Math.abs(off) <= 3 * fitOf(reach));
    }
  assert.ok(matches(stars, 57.4).length > 20);
  assert.equal(matches(stars, 3).length, 0, 'light of three years has not come to any star');
  assert.ok(matches(stars, 4.3).some(m => Math.abs(stars[m.i].ly - 4.34) < 0.1), 'Alpha Centauri is the first');
  assert.ok(FIRST_STAR < 4.25);
});

test('a figure has a star for each day, the older ones farther out', () => {
  for (const life of [SPACE, LIFE, ...Array.from({ length: 24 }, (_, n) => someLife(n))]) {
    const found = figures(stars, life, { lat: 31.2 }),
      [best] = found;
    assert.equal(best.stars.length, life.length);
    life.forEach((reach, k) => assert.ok(Math.abs(stars[best.stars[k]].ly - reach) <= 3 * fitOf(reach), `day ${k} of ${life}`));
    const far = best.stars.map(i => stars[i].ly);
    far.forEach((ly, k) => assert.ok(!k || ly <= far[k - 1] + 1e-9 || life[k - 1] - life[k] < 0.3, `order in ${far}`));
    assert.ok(found.every((f, n) => !n || f.cost >= found[n - 1].cost));
    // One that doesn't rise here is only taken for the last few years, when there is hardly any other.
    best.stars.forEach((i, k) => assert.ok(Math.abs(stars[i].dec - 31.2) < 82 || life[k] < 9, `${life[k]} years ago: ${stars[i].dec}`));
  }
});

test('most figures fit into one look at the sky, and older people see most of theirs without a telescope', () => {
  const across = [],
    seen = [],
    offs = [];
  for (let n = 0; n < 60; n++) {
    const life = someLife(n),
      [{ stars: set }] = figures(stars, life, { lat: 31.2 });
    across.push(acrossOf(set.map(i => stars[i].dir)));
    offs.push(...set.map((i, k) => Math.abs(stars[i].ly - life[k])));
    if (life[0] > 45) seen.push(...set.map(i => seenWith(stars[i].mag)));
  }
  across.sort((a, b) => a - b);
  assert.ok(across[30] < 75, `half of them are at most ${across[30]} degrees across`);
  assert.ok(across.at(-1) < 125, `the widest is ${across.at(-1)}`);
  assert.ok(seen.filter(s => s === 'eyes' || s === 'dark').length / seen.length > 0.65);
  // What the page says about how right the light is: half of it within six months, and most of the rest within a year.
  offs.sort((a, b) => a - b);
  near(offs[Math.floor(offs.length / 2)], 0.5, 0.1, 'half of the stars are off by less than');
  assert.ok(offs.filter(off => off < 1).length / offs.length > 0.78);
});

test('the numbers in the texts are right', () => {
  // How wide a mirror has to be to make out something 0.7 m across, a person, from 35 light-years away: as wide as the path of the Earth, which is two times as far across as the Sun is away.
  const [light, year, sun] = [550e-9, 9.4607e15, 1.495979e11];
  near((1.22 * light * 35 * year) / 0.7 / sun, 2, 0.3, 'the mirror');
  // Hipparcos measured the shift of a star to about a thousandth of a second of arc. 3.26156 light-years have one second of it.
  const months = ly => ((ly * ly) / 3261.56) * 12;
  near(months(35), 5, 0.6, 'months of doubt at 35 light-years');
  near(months(70), 18, 0.6, 'months of doubt at 70 light-years');
  near(matches(stars, 35).length, 90, 5, 'stars for a day 35 years ago');
});

test('stars that have been chosen stay when a day is added', () => {
  const few = LIFE.filter((_, k) => k !== 3),
    [{ stars: before }] = figures(stars, few, { lat: 31.2 }),
    kept = LIFE.map((_, k) => (k === 3 ? undefined : before[k > 3 ? k - 1 : k])),
    [{ stars: after }] = figures(stars, LIFE, { lat: 31.2, kept });
  assert.deepEqual(after.filter((_, k) => k !== 3), before);
  assert.ok(after[3] !== null && !before.includes(after[3]));
  // And one that no longer fits is replaced.
  assert.notEqual(figures(stars, LIFE, { kept: [after[6]] })[0].stars[0], after[6]);
});

test('stars that somebody has got used to stay unless others are much better', () => {
  const free = figures(stars, SPACE, { lat: 31.2 }),
    [best, ...others] = varied(free),
    price = f => f.cost - best.cost,
    close = others.find(f => price(f) < 9),
    dear = figures(stars, SPACE, { lat: 31.2 }).at(-1);
  assert.ok(close && price(dear) > 2.2 * SPACE.length);
  assert.deepEqual(figures(stars, SPACE, { lat: 31.2, liked: close.stars })[0].stars, close.stars);
  assert.notDeepEqual(figures(stars, SPACE, { lat: 31.2, liked: dear.stars })[0].stars, dear.stars);
  // One star that would spoil the whole figure is given up.
  const birthday = starOf(stars, LIFE[0], 31.2).i,
    [around] = figures(stars, LIFE, { lat: 31.2, kept: [birthday] }),
    [better] = figures(stars, LIFE, { lat: 31.2, liked: [birthday] });
  assert.ok(around.cost > figures(stars, LIFE, { lat: 31.2 })[0].cost + 10 && better.stars[0] !== birthday);
});

test('a figure can be built around the birthday star', () => {
  const star = starOf(stars, LIFE[0], 31.2);
  assert.ok(star && !star.next);
  const list = varied(figures(stars, LIFE, { lat: 31.2, kept: [star.i] }));
  assert.ok(list.length > 2);
  for (const { stars: set } of list) assert.equal(set[0], star.i);
  // Each looks different from those before it.
  list.forEach((a, n) => list.slice(0, n).forEach(b => assert.ok(a.stars.filter((i, k) => i !== b.stars[k]).length >= 2)));
});

test('days that are too young have no star yet', () => {
  const [{ stars: set }] = figures(stars, [20, 9, 3, 0.5]);
  assert.ok(set[0] >= 0 && set[1] >= 0);
  assert.deepEqual(set.slice(2), [null, null]);
  assert.deepEqual(figures(stars, [2])[0].stars, [null]);
  assert.deepEqual(figures(stars, [])[0].stars, []);
});

test('two days at the same time share a star only if there is no other', () => {
  const [{ stars: pair }] = figures(stars, [30.02, 30]);
  assert.notEqual(pair[0], pair[1]);
  const lonely = [{ ly: 6, mag: 9, dec: 0, dir: [1, 0, 0] }];
  assert.deepEqual(figures(lonely, [6.1, 6])[0].stars, [0, 0]);
});

test('a figure lies across the picture, and its middle is in the middle', () => {
  for (const life of [SPACE, LIFE, someLife(3), someLife(8)]) {
    const dirs = figures(stars, life, { lat: 31.2 })[0].stars.map(i => stars[i].dir),
      lay = layOf(dirs),
      { out, along, over } = lay;
    for (const v of [out, along, over]) near(len(v), 1, 1e-9);
    near(dot(out, along), 0, 1e-9);
    near(len(cross(along, out).map((v, i) => v - over[i])), 0, 1e-9);
    const side = axis => dirs.map(d => Math.atan2(dot(d, axis), dot(d, out)) * DEG),
      [x, y] = [side(along), side(over)];
    near(Math.max(...x) + Math.min(...x), 0, 4, 'as far to the left as to the right');
    near(Math.max(...y) + Math.min(...y), 0, 6, 'as far up as down');
    near((Math.max(...x) - Math.min(...x)) / 2, lay.long, 3);
    assert.ok(lay.long >= lay.wide - 9, `longer than high: ${lay.long} and ${lay.wide}`);
    assert.ok(over[2] >= -1e-9, 'north is up');
  }
  const one = layOf([fromSky(100, 20)]);
  near(angle(one.out, fromSky(100, 20)), 0, 1e-6);
  assert.deepEqual([one.long, one.wide], [0, 0]);
});

/** Pictures: a wide one with the card beside it, one that is nearly square, and a phone. */
const ROOMS = [
  { h: 900, middle: [529, 315], free: [104, 104, 930, 549], words: [610, 577], foot: 704, edges: [0, 1058] },
  { h: 1000, middle: [450, 350], free: [104, 104, 772, 640], words: [420, 668], foot: 804, edges: [0, 900] },
  { h: 844, middle: [195, 287], free: [40, 128, 328, 464], words: [390, 486], foot: 577, edges: [0, 390] },
];

test('from the Earth, all of it is in the free part of the picture', () => {
  for (const life of [SPACE, LIFE, someLife(3), someLife(8), someLife(21), [35.3], [40, 39.9]])
    for (const room of ROOMS) {
      const dirs = figures(stars, life, { lat: 31.2 })[0].stars.map(i => stars[i].dir),
        lay = layOf(dirs),
        [left, top, right, foot] = room.free,
        views = [lay.over, lay.along].map(up => aimFor(dirs, lay.out, up, room, [44, 124])),
        { aim, fov, spots } = views.sort((a, b) => a.tight - b.tight)[0];
      near(len(aim), 1, 1e-9);
      assert.ok(fov >= 44 && fov <= 124.01);
      if (fov > 123.9) continue; // too wide for any picture
      for (const [x, y] of spots) assert.ok(x > left - 2 && x < right + 2 && y > top - 2 && y < foot + 2, `${x},${y} in ${room.free}`);
      const middle = [0, 1].map(axis => (Math.min(...spots.map(s => s[axis])) + Math.max(...spots.map(s => s[axis]))) / 2);
      near(middle[0], (left + right) / 2, 1.5, 'in the middle');
      near(middle[1], (top + foot) / 2, 1.5, 'in the middle');
    }
});

test('the spots are where the camera sees the stars', () => {
  const [room] = ROOMS,
    dirs = figures(stars, SPACE, { lat: 31.2 })[0].stars.map(i => stars[i].dir),
    lay = layOf(dirs),
    { aim, fov, spots } = aimFor(dirs, lay.out, lay.over, room, [44, 124]),
    right = unit(cross(aim, lay.over)),
    up = cross(right, aim),
    per = Math.tan((fov / 2) * RAD) / (room.h / 2);
  dirs.forEach((d, k) => {
    near(spots[k][0], room.middle[0] + dot(d, right) / dot(d, aim) / per, 0.5);
    near(spots[k][1], room.middle[1] - dot(d, up) / dot(d, aim) / per, 0.5);
  });
});

test('from the side, the Earth and all stars are in the picture, clear of the sentence', () => {
  for (const life of [SPACE, LIFE, someLife(3), someLife(8), someLife(21), [35.3], [2]])
    for (const room of ROOMS) {
      const set = figures(stars, life, { lat: 31.2 })[0].stars,
        ahead = stars.find(s => Math.abs(s.ly - 4.34) < 0.05).dir,
        days = set.map((i, k) => (i === null ? { dir: ahead, ly: life[k] } : stars[i])),
        lay = layOf(days.map(d => d.dir)),
        far = Math.max(...days.map(d => d.ly), 4.3),
        { x, y, dist, spots: [spots, ...others] } = besideFor(days, lay, far, room, 42, 9),
        per = room.h / 2 / Math.tan(21 * RAD) / dist, // pixels to a light-year
        [left, top, right] = room.free,
        home = [room.middle[0] - x * per, room.middle[1] + y * per],
        wide = Math.sin(fanOf(lay) * RAD) * far * per;
      assert.ok(home[0] - wide > left - 1 && home[0] + wide < right + 1, 'the arcs fit');
      assert.ok(home[1] - far * per > top - 1 && home[1] <= room.foot);
      assert.ok(home[1] < room.words[1] || home[0] > room.words[0], 'the Earth is not behind the sentence');
      for (const [a, b] of spots) assert.ok(a > left && a < right && b > top - 1 && (b < room.words[1] || a > room.words[0]), `${a},${b}`);
      assert.equal(others.length, 2); // and turned by 9 degrees to both sides
      for (const turned of others) turned.forEach(([a, b], k) => assert.ok(b === spots[k][1] && Math.abs(a - spots[k][0]) <= Math.sin(9.1 * RAD) * days[k].ly * per));
    }
});

test('names stand where no line goes through them', () => {
  const [one, room] = [[100, 1], { edges: [0, 1000] }],
    best = (ways, sizes, where = room) => sidesOf(ways, sizes, where).map(([side]) => side);
  assert.deepEqual(best([[[300, 300], [500, 300]]], [one, one]), [' flip', ''], 'away from each other');
  assert.deepEqual(best([[[300, 300], [310, 500]]], [one, one]), ['', ''], 'on the right if all sides are free');
  assert.deepEqual(best([[[950, 300]]], [one]), [' flip'], 'not over the edge');
  assert.deepEqual(best([[[500, 300]]], [one], { edges: [420, 580] }), [' over'], 'over it, if there is no room beside it');
  assert.deepEqual(best([[[500, 300]]], [one], { edges: [420, 580], clear: [[400, 200, 600, 290]] }), [' under']);
  // The line counts in all the ways it may lie.
  assert.deepEqual(best([[[300, 300], [310, 500]], [[300, 300], [420, 305]]], [one, one])[0], ' flip');
  for (const sides of sidesOf([[[300, 300], [500, 300]]], [one, one], room)) assert.equal(new Set(sides).size, 4, 'the others follow');
});

test('hardly any day loses its name, on a wide screen or a phone', () => {
  // As many names as in the lives of sixty people, put up by the same rules as on the page. Every day keeps its mark in any case.
  const names = ['Born', 'First day of school', 'Moved', 'Met my best friend', 'First job', 'Met my partner', 'Wedding', 'First child', 'Got a pet', 'Graduation', 'Moved to the sea'],
    long = text => Math.max(...text.split('\n').map(row => row.length)) * 7.3,
    lost = ROOMS.map((room, screen) => {
      const small = screen === 2;
      let [all, gone] = [0, 0];
      for (let n = 0; n < 60; n++) {
        const set = figures(stars, someLife(n), { lat: 31.2 })[0].stars,
          days = set.map(i => stars[i]),
          lay = layOf(days.map(d => d.dir)),
          clear = [[0, room.words[1], room.words[0], room.h]],
          ways = n % 2 ? besideFor(days, lay, Math.max(...days.map(d => d.ly)), room, 42, 9).spots : [aimFor(days.map(d => d.dir), lay.out, small ? lay.along : lay.over, room, [44, small ? 138 : 118]).spots],
          said = days.map((_, k) => saidOf({ text: names[k % names.length], year: '1999', i: 0 }, small)),
          sides = sidesOf(ways, said.map(text => [long(text), text.split('\n').length]), { ...room, clear }),
          placer = makePlacer(long),
          list = ways[0].map(([x, y], k) => ({ id: k, x, y, sides: sides[k], sure: true, text: said[k], kind: 'life', rank: 18 - k * 0.1 }));
        for (let now = 0; now < 1200; now += 60) placer.step(list, { avoid: clear, width: room.edges[1], now, dt: 60 });
        for (const k of set.keys()) {
          if (set.indexOf(set[k]) !== k) continue; // it shares its star with an older day, and then both are written there
          const { up, worded } = placer.known.get(k);
          assert.ok(up, 'its mark is up');
          all++;
          gone += !worded;
        }
      }
      return gone / all;
    });
  assert.ok(lost[0] < 0.03 && lost[1] < 0.05 && lost[2] < 0.12, `${lost.map(l => (l * 100).toFixed(1) + ' %').join(', ')} of the names have no room`);
});

test('a long name gets two rows on a small screen', () => {
  assert.equal(inRows('Wedding'), 'Wedding');
  assert.equal(inRows('First day of school'), 'First day\nof school');
  assert.equal(inRows('Weltraumteleskop'), 'Weltraumteleskop');
  assert.equal(saidOf({ text: 'Voyager 1 sets out', year: '1977', i: 4 }, false), 'Voyager 1 sets out, 1977');
  assert.equal(saidOf({ text: 'Voyager 1 sets out', year: '1977', i: 4 }, false, false), 'Voyager 1 sets out');
  assert.equal(saidOf({ text: 'Voyager 1 sets out', year: '1977', i: 4 }, true), 'Voyager 1\nsets out');
  assert.equal(saidOf({ text: 'Ann', year: '2025', i: null }, false), 'Ann, on its way');
});

test('few figures have lines that cross', () => {
  const cross = [[0, 0], [30, 30], [30, 0], [0, 30]].map(([a, b]) => fromSky(a, b));
  assert.equal(crossingsOf(cross), 1);
  assert.equal(crossingsOf([cross[0], cross[2], cross[1], cross[3]]), 0);
  let clear = 0;
  for (let n = 0; n < 60; n++) clear += crossingsOf(figures(stars, someLife(n), { lat: 31.2 })[0].stars.map(i => stars[i].dir)) === 0;
  assert.ok(clear >= 50, `${clear} of 60 are clear`);
});

test('there are a few round arcs to measure it by', () => {
  assert.deepEqual(arcsTo(69.2), [10, 20, 30, 40, 50, 60, 70]);
  assert.deepEqual(arcsTo(17.6), [5, 10, 15]);
  assert.deepEqual(arcsTo(5), [1, 2, 3, 4, 5]);
  for (let far = 4.3; far < 130; far += 1.7) assert.ok(arcsTo(far).length >= 2 && arcsTo(far).length <= 7);
});

test('the best moment of the night is dark, and the figure stands well', () => {
  const [{ stars: set }] = figures(stars, SPACE, { lat: SHANGHAI.lat }),
    corners = set.map(i => ({ dir: stars[i].dir, weight: stars[i].mag <= 6 ? 1 : 0.3 })),
    night = nightFor(SHANGHAI, corners, NOW);
  assert.ok(night.at >= NOW && night.at < NOW + 864e5);
  assert.ok(night.dark && sunAt(SHANGHAI, night.at).el < -9);
  assert.ok(night.up >= 1 && night.up <= 8);
  if (night.later) {
    const up = corners.filter(c => lookToward(SHANGHAI, c.dir, night.later.at).el > 6).length;
    assert.equal(up, night.later.up);
    assert.ok(night.later.well > night.well && sunAt(SHANGHAI, night.later.at).el <= -12);
  }
  // Orion is a figure of winter evenings: up tonight, and nothing better to wait for.
  const orion = [[88.8, 7.4], [78.6, -8.2], [83.0, -0.3], [81.3, 6.3]].map(([ra, dec]) => ({ dir: fromSky(ra, dec), weight: 1 })),
    now = nightFor(SHANGHAI, orion, NOW);
  assert.equal(now.up, 4);
  assert.equal(now.later, null);
  assert.ok(now.well > 0.9);
  // In June it stands behind the Sun, and is best in some winter evening.
  const june = nightFor(SHANGHAI, orion, Date.UTC(2026, 5, 15, 8));
  assert.ok(june.well < 0.4);
  assert.ok([11, 0, 1, 2, 3].includes(new Date(june.later.at).getUTCMonth()));
  // In the far north the Sun never sets in June.
  assert.equal(nightFor({ lat: 69.6, lon: 18.9 }, orion, Date.UTC(2026, 5, 15, 8)).dark, false);
});

test('a link holds the days, their names and their stars', () => {
  const life = { name: 'Zoë’s stars', days: [{ when: '1991-08-21', name: 'Born', star: 'h1a2b' }, { when: '1997', name: '小学' }, { when: '2003-04', name: 'Moved → <b>north</b>', star: 'n7' }] },
    code = codeOf(life);
  assert.match(code, /^[\w-]+$/);
  assert.deepEqual(lifeOf(code), life);
  for (const bad of ['', 'nonsense', 'space-age', codeOf({ days: [{ when: '1998-14', name: 'x' }] }), codeOf({ days: [] }), codeOf({ days: Array.from({ length: MANY + 1 }, () => ({ when: '1999', name: 'x' })) }), codeOf({ days: [{ when: '1999', name: 'a\nb' }] })]) assert.equal(lifeOf(bad), null, bad);
  assert.equal(lifeOf(codeOf({ days: [{ when: '1999', name: 'x'.repeat(90) }] })).days[0].name.length, 40);
});

test('an address says whose days and how to look at them', () => {
  const code = codeOf({ name: 'Us', days: [{ when: '1999', name: 'Met' }] });
  for (const whose of ['mine', 'space-age', code])
    for (const view of ['earth', 'side', 'years', 'tonight']) assert.deepEqual(readLife(whatOf({ whose, view })), { whose, view });
  assert.deepEqual(readLife(''), { whose: 'mine', view: 'earth' });
  assert.deepEqual(readLife('tonight'), { whose: 'mine', view: 'tonight' });
  for (const bad of ['space-age/inside', 'side/tonight', 'nobody', `${code}/side/years`, 'constructor']) assert.equal(readLife(bad), null, bad);
});

test('the strip of time shows when it stands high', () => {
  const pole = [{ dir: [0, 0, 1], weight: 1 }],
    { well, up } = standing(SHANGHAI, pole, NOW);
  assert.equal(well, 1); // 31 degrees up, day and night
  assert.equal(up, 1);
  assert.deepEqual(standing({ ...SHANGHAI, lat: -31.23 }, pole, NOW), { well: 0, up: 0 });
});
