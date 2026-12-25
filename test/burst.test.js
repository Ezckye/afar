// Stars that explode over the visitor's city: does the light go the way that people wrote down, do the old ones stand where they saw them, is there a good hour for every city, and
// which stars will really do it one day?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BY_DAY, FAINTEST, KINDS, MOON, NOTES, SEEN, SIRIUS, STARS, VENUS, YEARS, ageAt, ageFor, behindBy, bestFrom, burstOf, burstWhat, dayFor, dayOf, elsewhereFor, endFor, fateOf, hourFor, kindFor,
  lonFor, luxOf, magAt, momentFor, moonsOf, neutrinosFrom, readBurst, rednessAt, shareOf, sunThen, topOver,
} from '../site/js/burst.js';
import { measure } from '../site/js/about/stars.js';
import { BURST, STAR, TOLD } from '../site/js/about/burst.js';
import { earth, lookToward, moon, planet } from '../site/js/astro.js';
import { sunHeight } from '../site/js/place.js';
import { DEG, angle, fromSky, sub, unit } from '../site/js/math.js';

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not ${b} ± ${by}`),
  DAY = 864e5,
  NOW = Date.parse('2026-12-25T16:00:00Z'),
  CITIES = {
    Shanghai: { lat: 31.23, lon: 121.47 }, London: { lat: 51.51, lon: -0.13 }, Sydney: { lat: -33.87, lon: 151.21 }, Quito: { lat: -0.18, lon: -78.47 },
    Tromsø: { lat: 69.65, lon: 18.96 }, Ushuaia: { lat: -54.8, lon: -68.3 }, 'New York': { lat: 40.71, lon: -74.01 },
  }, // prettier-ignore
  file = name => readFileSync(new URL(`../site/data/${name}`, import.meta.url)),
  toward = (key, ms) => unit(sub(planet(key, ms), earth(ms)));

/** The stars of the site, with all that `fateOf` asks for. */
const all = (() => {
  const view = b => new DataView(b.buffer, b.byteOffset, b.byteLength),
    [sky, facts] = ['stars.bin', 'starfacts.bin'].map(name => view(file(name))),
    names = new Map(JSON.parse(file('starnames.json')).map(([i, name]) => [i, name]));
  return Array.from({ length: sky.byteLength / 8 }, (_, i) => {
    const o = i * 8,
      far = facts.getUint16(o, true),
      star = { name: names.get(i), mag: sky.getInt16(o + 4, true) / 1000, ly: far ? 2 ** (far / 4000) : null, kind: facts.getUint8(o + 2), size: facts.getUint8(o + 3), hip: facts.getUint32(o + 4, true) };
    return { ...star, ...measure(star), dir: fromSky((sky.getUint16(o, true) / 65535) * 360, (sky.getInt16(o + 2, true) / 32767) * 90) };
  });
})();
const star = name => all.find(s => s.name === name);

test('what Tycho Brahe wrote down goes the way of a star that telescopes watched in 2011', () => {
  for (const [year, by, spread] of [['1572', 0.3, 0.65], ['1604', 0.45, 1]]) {
    const burst = burstOf(year),
      off = NOTES[year].map(([ms, mag]) => mag - magAt(burst, (ms - SEEN[year].zero) / DAY)),
      mean = off.reduce((a, b) => a + b) / off.length;
    near(mean, 0, 0.06, `${year}: on the whole`);
    assert.ok(Math.sqrt(off.reduce((a, b) => a + b * b, 0) / off.length) < by, `${year}: scatter ${Math.sqrt(off.reduce((a, b) => a + b * b, 0) / off.length)}`);
    for (const o of off) assert.ok(Math.abs(o) < spread, `${year}: ${o}`);
    // Both of them were lost to the eye when they had got as faint as the faintest stars
    const gone = SEEN[year].zero + ageAt(burst, FAINTEST) * DAY;
    if (year === '1572') assert.ok(gone > Date.UTC(1574, 2, 1) && gone < Date.UTC(1574, 4, 15), new Date(gone).toISOString()); // "in March it was gone"
    else assert.ok(gone > Date.UTC(1605, 9, 7) && gone < Date.UTC(1605, 11, 15), new Date(gone).toISOString()); // last seen on October 7 or 8
  }
});

test('the old ones stand where the people who wrote about them saw them', () => {
  const at = key => {
    const { there, ms } = SEEN[key],
      look = dir => lookToward(there, dir, ms),
      { dir } = burstOf(key);
    return { ...look(dir), sun: sunHeight(there, ms), look, dir, ms, toMoon: unit(sub(moon(ms), earth(ms))) };
  };
  // In Cairo, that of 1006 never got higher than 23 degrees. The night is dark and without the Moon
  const cairo = at('1006');
  near(cairo.el, 22.4, 0.5);
  near(cairo.az, 180, 3);
  assert.ok(cairo.sun < -25 && cairo.look(cairo.toMoon).el < -2);
  // That of 1054 rose shortly before the Sun, below a thin Moon
  const kaifeng = at('1054');
  assert.ok(kaifeng.el > 10 && kaifeng.el < 20 && kaifeng.sun < -9 && kaifeng.sun > -16);
  assert.ok(angle(kaifeng.toMoon, kaifeng.dir) * DEG < 24 && kaifeng.look(kaifeng.toMoon).el > kaifeng.el);
  // Tycho saw his almost overhead on the way to dinner, and that of 1604 stood close to three planets
  const herrevad = at('1572');
  assert.ok(herrevad.el > 70 && herrevad.sun < -10);
  const prague = at('1604');
  assert.deepEqual(['jupiter', 'saturn', 'mars'].map(key => Math.round(angle(toward(key, prague.ms), prague.dir) * DEG)), [3, 6, 8]);
  assert.ok(prague.el > 9 && prague.sun < -8);
  const andes = at('1987');
  assert.ok(andes.el > 25 && andes.sun < -20);
  near(magAt(burstOf('1987'), burstOf('1987').rest), 5, 0.15, 'on the first night');
  assert.ok(at('1181').el > 30 && at('1181').sun < -30);
});

test('dates before 1582 are written by the calendar of the time', () => {
  const by = key => new Date(SEEN[key].ms - behindBy(SEEN[key].ms) * DAY).toISOString().slice(0, 13);
  assert.deepEqual(['1006', '1054', '1181', '1572', '1604', '1987'].map(by), ['1006-05-19T19', '1054-07-03T20', '1181-08-06T14', '1572-11-11T17', '1604-10-17T17', '1987-02-24T06']);
  assert.deepEqual([Date.UTC(1006, 0, 10), Date.UTC(1150, 5, 1), Date.UTC(1572, 10, 1), Date.UTC(1604, 9, 9)].map(behindBy), [6, 7, 10, 0]);
});

test('Betelgeuse does what those who worked it out expect', () => {
  const b = burstOf('betelgeuse');
  near(1 / moonsOf(b.best), 9, 0.2, 'nine times fainter than the full Moon'); // Goldberg and Bauer
  for (const age of [5, 20, 60, 100]) near(magAt(b, age), b.best, 0.35, `on day ${age}`);
  assert.ok(ageAt(b, BY_DAY) > 365 && ageAt(b, BY_DAY) < 540, 'by day for more than a year');
  near(ageAt(b, FAINTEST) / 365.25, 6.1, 0.2, 'years until it is gone');
  near(neutrinosFrom(b.ly) / 1e4, 1.7e15, 1e14, 'neutrinos on each square centimeter');
  assert.ok(magAt(b, -3) === b.before && magAt(b, 0.2) < b.before && magAt(b, 0.2) > -8);
  // Six years as a film
  assert.ok(b.last > 2200 && b.last < 2500);
});

test('the kinds of explosions, from the distances of their stars', () => {
  const best = Object.fromEntries(Object.keys(STARS).map(key => [key, +burstOf(key).best.toFixed(1)]));
  assert.deepEqual(best, { betelgeuse: -10.3, antares: -10.9, spica: -12.7, rigel: -9, regor: -9.8, 'ik-pegasi': -16, 't-crb': 2 });
  near(moonsOf(best.spica), 1, 0.1, 'like the full Moon');
  near(moonsOf(best['ik-pegasi']), 19, 2);
  near(luxOf(MOON), 0.25, 1e-9);
  near(bestFrom('blue', 168000), 2.5, 0.2); // the star of 1987, without the dust in front of it
  // T Coronae Borealis lost 2 magnitudes in 3 days, 3 in 5 and 6 in 12 (Schaefer 2023)
  const nova = burstOf('t-crb');
  for (const [days, lost] of [[3, 2], [5, 3], [12, 6]]) near(magAt(nova, 0.4 + days) - nova.best, lost, 0.05);
  near(ageAt(nova, FAINTEST), 7.7, 0.6, 'days to be seen');
  for (const [name, { rows, colors, measured }] of Object.entries(KINDS)) {
    for (const list of [rows, colors]) assert.ok(list.every(([at], i) => !i || at > list[i - 1][0]), `${name} goes forward in time`);
    assert.ok(measured <= rows.at(-1)[0] || name === 'nova' || !measured, name);
    const best = Math.min(...rows.map(([, down]) => down));
    assert.ok(best <= 0 && best >= -0.2, name);
  }
  assert.ok(rednessAt(burstOf('betelgeuse'), 5) < 0 && rednessAt(burstOf('betelgeuse'), 120) > 1.5);
});

test('the strip: the first weeks have as much room as years later on', () => {
  for (const key of [...Object.keys(STARS), ...YEARS]) {
    const b = burstOf(key);
    assert.ok(b.rest <= b.last && b.last > 5, key);
    for (const age of [0, 1, b.rest, b.last / 2, b.last]) near(ageFor(b, shareOf(b, age)), age, 1e-6, key);
    assert.equal(shareOf(b, 0), 0);
    near(shareOf(b, b.last), 1, 1e-12);
    for (let share = 0.02; share < 1; share += 0.02) assert.ok(Number.isFinite(magAt(b, ageFor(b, share))));
  }
});

test('the stars stand still over a place while years go by', () => {
  const place = CITIES.Shanghai,
    { dir } = burstOf('betelgeuse'),
    base = momentFor(place, dir, NOW).ms,
    was = lookToward(place, dir, base);
  for (const days of [0.3, 1, 100, 400.5, 1000, 2200]) {
    const ms = base + days * DAY,
      now = lookToward({ ...place, lon: lonFor(place, base, ms) }, dir, ms);
    near(now.el, was.el, 0.1, `${days} days`);
    near(now.az, was.az, 0.15, `${days} days`);
  }
  const { ms, there } = SEEN[1006],
    old = burstOf('1006').dir,
    first = lookToward(there, old, ms);
  for (let days = 0; days < 3; days += 0.13) near(lookToward({ ...there, lon: lonFor(there, ms, ms + days * DAY) }, old, ms + days * DAY).el, first.el, 0.02, 'also with the axis of 1006');
});

test('there is a good hour for every star over every city, if it ever rises there', () => {
  for (const [name, place] of Object.entries(CITIES))
    for (const key of Object.keys(STARS))
      for (const from of [NOW, Date.parse('2027-06-20T03:00:00Z')]) {
        const b = burstOf(key),
          found = momentFor(place, b.dir, from),
          what = `${key} over ${name}`;
        if (topOver(place, b.dir) < 5) {
          assert.equal(found, null, what);
          assert.ok(topOver(elsewhereFor(b.dir), b.dir) > 30, 'but over that place it does');
          continue;
        }
        // A film starts so many days before that, and it is dark then, too
        const film = momentFor(place, b.dir, from, b.rest);
        if (Math.abs(place.lat) < 60) assert.ok(film.sun < -10.9 && sunThen(place, film.ms, film.ms - b.rest * DAY) < -10.9, `${what}: ${new Date(film.ms).toISOString()}`);
        near(lookToward(place, b.dir, found.ms).el, found.el, 1e-6);
        assert.ok(found.ms >= from - 6e5 && found.ms < from + 366 * DAY, what);
        assert.ok(found.sun < -10.9, `${what}: ${found.sun}`);
        assert.ok(found.el > Math.min(11, topOver(place, b.dir) - 4) && found.el < 76, `${what}: ${found.el}`);
        assert.ok(found.moon < 0.75, `${what}: Moon ${found.moon}`);
        const day = dayFor(b, place, found.ms);
        if (day !== null) {
          const ms = found.ms + (day - b.rest) * DAY;
          assert.ok(magAt(b, day) <= BY_DAY && sunHeight({ ...place, lon: lonFor(place, found.ms, ms) }, ms) > 11, what);
        }
      }
  assert.ok(dayFor(burstOf('betelgeuse'), CITIES.Shanghai, momentFor(CITIES.Shanghai, burstOf('betelgeuse').dir, NOW).ms) > 60);
  assert.equal(dayFor(burstOf('t-crb'), CITIES.Shanghai, NOW), null, 'too faint for that');
});

test('the light of a star tells what is ahead of it', () => {
  // Masses in Suns, from Wikipedia’s "List of nearest supergiants". It takes about eight to explode
  const heavy = { Betelgeuse: 16, Antares: 13, Saiph: 15.5, 'ζ Per': 14.5, Rigel: 21, Naos: 25 },
    light = { Rasalgethi: 2.5, Rastaban: 6, Atria: 7, Polaris: 5.1, Mirfak: 6.5, Sadalsuud: 6.4, Suhail: 7, Sadalmelik: 6.5, Aspidiske: 6.9, Saclateni: 5.8 },
    between = { Canopus: 9.8, Enif: 11.5 },
    fate = name => fateOf(star(name));
  for (const name of Object.keys(heavy)) if (star(name)) assert.equal(fate(name), 'yes', name);
  for (const name of Object.keys(light)) assert.equal(fate(name), 'no', name);
  for (const name of Object.keys(between)) assert.equal(fate(name), 'perhaps', name);
  // Those in its "List of supernova candidates", as far as they have a name here
  for (const name of ['Spica', 'Mimosa', 'Acrux', 'Hadar', 'Adhara', 'Saik', 'Acrab', 'Dschubba', 'Mirzam', 'Shaula', 'Mintaka', 'Alnilam', 'Alnitak', 'Wezen', 'Sadr', 'Deneb', 'Regor'])
    assert.equal(fate(name), 'yes', name);
  for (const name of ['Nunki', 'Bellatrix']) assert.equal(fate(name), 'perhaps', name);
  for (const name of ['Sirius', 'Vega', 'Arcturus', 'Aldebaran', 'Capella', 'Regulus', 'Gacrux', 'Achernar', 'Alcyone', 'Kochab']) assert.equal(fate(name), 'no', name);
  // Nothing close to the Sun will explode, whatever a wrong entry in a catalog says
  const near = all.filter(s => fateOf(s) === 'yes' && s.ly && s.ly < 160);
  assert.deepEqual(near.map(s => s.hip), [STARS['ik-pegasi'].hip]);
  assert.equal(star('Bubup').letter, 'W');
  assert.equal(fate('Bubup'), null);
  assert.deepEqual(['Regor', 'Naos', 'Rigel', 'Deneb', 'Spica', 'Betelgeuse', 'Wezen'].map(name => kindFor(star(name))), ['bare', 'bare', 'blue', 'blue', 'giant', 'giant', 'giant']);
});

test('the stars of the page are those of the catalog', () => {
  for (const [key, { hip, ra, dec, ly, before }] of Object.entries(STARS)) {
    const it = all.find(s => s.hip === hip);
    if (key === 't-crb') assert.equal(it, undefined, 'too faint to be in it');
    else {
      near(angle(it.dir, fromSky(ra, dec)) * DEG, 0, 0.01, key);
      near(it.mag, before, 0.02, key);
      if (key !== 'betelgeuse') near(it.ly, ly, ly * 0.01, key); // for that one, the page says why
    }
  }
});

/** What people wrote about one of the old ones, each with its moment, as app/burst.js works it out. */
const reports = key => {
  const { there, ms } = SEEN[key],
    { dir } = burstOf(key);
  return TOLD[key].notes.map(({ on, at, noon }) => (on ? hourFor(there, dir, dayOf(...on, 12 - there.lon / 15), noon) : { ms: at ? dayOf(...at) : ms }));
};

test('every report stands at an hour when the star could be seen from there', () => {
  for (const key of YEARS) {
    const b = burstOf(key),
      { there } = SEEN[key],
      when = reports(key);
    when.forEach(({ ms }, i) => {
      const note = TOLD[key].notes[i],
        what = `${key}: ${note.line}`,
        { el } = lookToward(there, b.dir, ms),
        sun = sunHeight(there, ms);
      assert.ok(!i || ms > when[i - 1].ms, `${what} comes after the one before`);
      assert.ok(el > 5, `${what} ${el.toFixed(1)}° high, above the hills`);
      if (note.noon) assert.ok(sun > 10 && magAt(b, (ms - b.zero) / DAY) < BY_DAY + 1.2, `${what} by day`);
      else if (!note.at) assert.ok(sun < -5, `${what} with the Sun at ${sun.toFixed(1)}°`);
    });
    assert.equal(TOLD[key].notes.filter(note => !note.on && !note.at).length, 1, 'one of them is that with which the page opens');
  }
  // A date is the one that people wrote, by the clock of the place
  const [, noon] = reports('1054');
  assert.equal(new Date(noon.ms + (114.35 / 15) * 36e5 - behindBy(noon.ms) * DAY).toISOString().slice(0, 10), '1054-07-16');
});

test('what the texts say about the old ones adds up', () => {
  const at = (key, i) => reports(key)[i].ms,
    away = (a, b, ms) => angle(toward(a, ms), toward(b, ms)) * DEG,
    days = (key, i, j) => (at(key, j) - at(key, i)) / DAY,
    age = (key, i) => (at(key, i) - SEEN[key].zero) / DAY,
    mag = (key, i) => magAt(burstOf(key), age(key, i));
  // 1006: "about 16 times as bright as Venus", "more like a hundredth" of the Moon, and it stayed hidden "for almost three months"
  near(10 ** (0.4 * (VENUS - SEEN[1006].best)), 16, 2);
  assert.ok(moonsOf(SEEN[1006].best) > 1 / 140 && moonsOf(SEEN[1006].best) < 1 / 80);
  assert.ok(days('1006', 2, 3) > 80 && days('1006', 2, 3) < 95);
  // 1054: "642 days after it came". 1181: "after 185 days"
  near(days('1054', 0, 4), 642, 2);
  near(days('1181', 0, 3), 185, 2);
  // 1572: like Venus, Jupiter, the brightest stars, those of the Big Dipper, the third, the fourth and the sixth magnitude, and gone "after 16 months"
  for (const [i, low, high] of [[1, -4.4, -3.5], [2, -3, -2], [3, -2, -1], [4, -0.2, 0.9], [5, 0.9, 2.4], [6, 2.4, 3.7], [7, 3.8, 4.8], [8, 5, 6.2]]) assert.ok(mag('1572', i) > low && mag('1572', i) < high, `1572, ${i}: ${mag('1572', i)}`);
  near(days('1572', 0, 9) / 30.44, 16, 0.8);
  // 1604: "Mars passed Jupiter less than two degrees away", and in winter it "lost most of its light"
  assert.ok(away('mars', 'jupiter', at('1604', 0)) < 2 && away('saturn', 'jupiter', at('1604', 0)) < 10);
  assert.ok(angle(toward('jupiter', at('1604', 0)), burstOf('1604').dir) * DEG < 3);
  assert.ok(10 ** (0.4 * (mag('1604', 4) - mag('1604', 3))) > 4);
  near(days('1604', 0, 1), 6, 0.6);
  // 1987: "At its best, after three months"
  near(age('1987', 2) / 30.44, 3, 0.25);
  assert.ok(mag('1987', 3) > FAINTEST - 0.6);
});

test('how many of the stars that one can see will explode', () => {
  const share = most => {
    const up = all.filter(s => s.mag < most);
    return up.length / up.filter(s => fateOf(s) === 'yes').length;
  };
  near(share(6), 30, 2); // "about every thirtieth"
  near(share(3), 4, 0.5); // "about every fourth"
});

test('the film ends in the first dark night without the star', () => {
  for (const [name, place] of Object.entries(CITIES))
    for (const key of ['betelgeuse', 'antares', 'rigel', 'ik-pegasi', 't-crb']) {
      const b = burstOf(key),
        found = momentFor(place, b.dir, NOW);
      if (!found) continue;
      const end = endFor(b, place, found.ms),
        ms = found.ms + (end - b.rest) * DAY,
        sun = sunHeight({ ...place, lon: lonFor(place, found.ms, ms) }, ms),
        what = `${key} over ${name}, day ${end}`;
      assert.ok(end > b.rest && end <= KINDS[b.kind].rows.at(-1)[0] + 371, what);
      if (found.el > 14 && Math.abs(place.lat) < 48) assert.ok(sun < -10, `${what}: ${sun.toFixed(1)}`);
      if (ageAt(b, FAINTEST) < KINDS[b.kind].rows.at(-1)[0]) assert.ok(magAt(b, end) > FAINTEST, `${what}: gone`);
    }
});

test('there are words for every star, and none is a danger', () => {
  for (const key of Object.keys(STARS)) assert.ok(STAR[key].text.length && STAR[key].end, key);
  for (const key of YEARS) {
    const { text, left, notes, from } = TOLD[key];
    assert.ok(text.length && left && notes.length > 3 && from.length > 1, key);
    for (const { line, small } of notes) {
      assert.ok(line.length <= 40 && small.length <= 80, `${line} ${small}`);
      for (const say of [line, small]) assert.match(say, /^[\p{Lu}\d“].*[.”]$/u);
    }
  }
  for (const say of [...Object.values(STAR).flatMap(s => [...s.text, s.end, s.how]), ...Object.values(TOLD).flatMap(t => [...t.text, t.left]), ...BURST.how, ...BURST.all, ...BURST.danger].filter(Boolean)) {
    assert.match(say, /^[\p{Lu}\d“].*[.”]$/u);
    assert.ok(!/[—'"]/.test(say), say);
  }
  // Only one star that will explode is closer than 160 light-years, as the page says
  assert.deepEqual(Object.keys(STARS).filter(key => STARS[key].ly < 160), ['ik-pegasi']);
});

test('addresses', () => {
  for (const what of ['', 'antares', '1572', '1572/day-400', 'rigel/film', 'betelgeuse/film', 'betelgeuse/day-111', 'hip-26311', 'hip-26311/day-30/film', 'all']) assert.equal(burstWhat(readBurst(what)), what);
  assert.equal(burstWhat(readBurst('betelgeuse')), '');
  for (const wrong of ['sun', 'all/film', '1572/there', 'hip-', 'toString', 'constructor/film', 'betelgeuse/day-', 'betelgeuse/film/day-3']) assert.equal(readBurst(wrong), null, wrong);
  assert.ok(VENUS < SIRIUS && BY_DAY === VENUS);
});
