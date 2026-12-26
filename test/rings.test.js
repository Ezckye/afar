// Rings around the Earth: is their light what Hubble has seen, does their shadow fall where others have put it, and does a year over a city add up?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FILMS, HALF, KINDS, MAP, SUNLIGHT, VIEWS, crosses, darkestNoon, daylightAt, daysOver, decOf, earthOver, eyeAt, glowAround, heightOf, highOf, inSight, innerOf, lastLat, looksAt,
  luxAt, momentAt, momentsOf, nightsUnder, noonsBehind, onSides, onYear, outOfShadow, outerOf, partAt, passedOn, readRings, sunAt, sunBehind, sunLeft, sunOver, thickAt, thrownBack, tintOf,
  upAt, westOf, whatOf, wouldHit, yearUnder,
} from '../site/js/rings.js';
import { RINGS } from '../site/js/about/rings.js';
import { standsAt } from '../site/js/suns.js';
import { EARTH_R } from '../site/js/astro.js';
import { RAD } from '../site/js/math.js';

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not ${b} ± ${by}`),
  mean = list => list.reduce((a, b) => a + b, 0) / list.length,
  HOUR = 36e5,
  DAY = 864e5,
  SATURN = 60268, // km, its radius at the equator
  SHANGHAI = { name: 'Shanghai', lat: 31.23, lon: 121.47 },
  year = (place, hours) => daysOver(place, Array.from({ length: 365 }, (_, i) => Date.UTC(2026, 11, 1) - hours * HOUR + i * DAY)),
  dates = (days, spans, hours) => spans.map(span => span.map(i => new Date(days[i].noon + hours * HOUR).toISOString().slice(5, 10)).join(' to ')).join(', ');

test('they are as bright as Hubble saw Saturn’s, in three colors', () => {
  // French and others 2007: red, green and blue light, with the Sun 6.4 degrees beside us and the rings 26 degrees open
  const steep = Math.sin(26 * RAD);
  for (const [name, from, to, seen] of [['C', 78000, 83000, [0.045, 0.041, 0.039]], ['B', 100000, 107000, [0.54, 0.47, 0.35]], ['A', 127000, 129000, [0.33, 0.29, 0.23]]]) // prettier-ignore
    seen.forEach((want, color) => {
      const got = [];
      for (let km = from; km < to; km += 50) got.push(((partAt('ice', km / SATURN).white[color] * thrownBack(6.4 * RAD)) / 4) * passedOn(thickAt('ice', km / SATURN), steep, 0, steep));
      near(mean(got), want, 0.012 * want + 0.0005, `ring ${name}, color ${color}:`);
    });
});

test('they lie where Saturn’s do, and are as thick', () => {
  // From the tables of NASA's Planetary Data System, in km from the middle of Saturn
  for (const [key, from, to, least, most] of [['c', 74491, 91975, 0.05, 0.35], ['b', 91975, 117570, 0.4, 5], ['gap', 117570, 122050, 0, 0.2], ['a', 122050, 136770, 0.4, 1]]) {
    const parts = KINDS.ice.filter(p => p.key === key),
      thick = [];
    near(parts[0].from * SATURN, from, 30, `${key} begins`);
    near(parts.at(-1).to * SATURN, to, 30, `${key} ends`);
    for (let km = from + 200; km < to - 200; km += 300) thick.push(thickAt('ice', km / SATURN));
    thick.sort((a, b) => a - b);
    const [low, middle, high] = [0.1, 0.5, 0.9].map(share => thick[Math.floor(share * thick.length)]);
    assert.ok(middle >= least && middle <= most, `${key}: ${middle}`);
    // What counts is how much light gets through: next to nothing at 5, which was as thick as anybody could measure, and next to nothing at 6
    assert.ok(Math.exp(-low) <= Math.exp(-least) + 0.05 && Math.exp(-high) >= Math.exp(-most) - 0.01, `${key}: from ${low} to ${high}`);
  }
  assert.ok(MAP[0] < innerOf('ice') && MAP[1] > outerOf('ice'), 'the map covers them all');
  near((outerOf('ice') - 1) * EARTH_R, 8100, 50, 'km up');
  near((outerOf('rock') - 1) * EARTH_R, 15800, 50, 'km up'); // where the Earth would pull an asteroid of rubble apart
});

test('their shadow falls where a climate study has put it', () => {
  // Fawcett and Boslough 2002: a ring that lets nothing through, from 9,758 to 12,310 km. On December 21 it shades the ground from 14.1 to 26.8 degrees north.
  KINDS.solid = [{ key: 'solid', from: 9758 / EARTH_R, to: 12310 / EARTH_R, thick: 1e6, white: [0, 0, 0] }];
  try {
    const edges = [];
    for (let lat = -70, was = false; lat <= 70; lat += 0.05) {
      const is = sunLeft('solid', lat, sunAt(-23.44, 0)) < 0.5;
      if (is !== was) edges.push(lat);
      was = is;
    }
    assert.equal(edges.length, 2);
    near(edges[0], 14.1, 0.2);
    near(edges[1], 26.8, 0.2);
    // How much of all sunlight it takes in a year, added up over the globe, and seen from the Sun, as the part of its disk that the ring hides
    let [got, all, hidden, seen] = [0, 0, 0, 0];
    for (let n = 0; n < 36; n++) {
      const dec = Math.asin(Math.sin(23.44 * RAD) * Math.sin(((n + 0.5) / 72) * 2 * Math.PI)) / RAD;
      for (let lat = -88.5; lat < 90; lat += 3)
        for (let west = -176; west < 180; west += 8) {
          const sun = sunAt(dec, west),
            light = Math.max(0, Math.sin(highOf(lat, sun) * RAD)) * Math.cos(lat * RAD);
          all += light;
          if (light) got += light * sunLeft('solid', lat, sun);
        }
      for (let x = -0.99; x < 1; x += 0.02)
        for (let y = -0.99; y < 1; y += 0.02) {
          if (x * x + y * y > 1) continue;
          seen++;
          const r = Math.hypot(x, y / Math.sin(dec * RAD));
          if (y > 0 && r > innerOf('solid') && r < outerOf('solid')) hidden++;
        }
    }
    near(1 - got / all, hidden / seen, 0.003, 'the share of the sunlight');
    near(1 - got / all, 17.6 / 341.8, 0.01, 'and in the study, which had a coarser grid');
  } finally {
    delete KINDS.solid;
  }
});

test('how high the arch stands is plain geometry', () => {
  for (const lat of [5, 31.23, 45, 60])
    for (const r of [1.3, 2, 2.2694]) {
      // The triangle of the middle of the Earth, the place and the ring over the same meridian, on a round Earth
      const high = Math.atan2(r * Math.cos(lat * RAD) - 1, r * Math.sin(lat * RAD)) / RAD;
      near(heightOf(lat, r), high, 0.35, `${lat} degrees north, ${r} radii`);
    }
  near(heightOf(0, 2), 90, 0.2);
  near(lastLat('ice'), Math.acos(1 / outerOf('ice')) / RAD, 0.3); // from where they just touch the horizon
  near(lastLat('rock'), Math.acos(1 / outerOf('rock')) / RAD, 0.3);
  assert.equal(inSight('ice', 64.1), false); // Reykjavik
  assert.equal(inSight('ice', 59.9), true); // Oslo
  assert.equal(inSight('ice', -53.2), true); // Punta Arenas
});

test('light that goes into the crowd comes out again, or not', () => {
  near(passedOn(50, 0.4, 0, 0.4), 0.5, 1e-6); // so thick that nothing gets through
  near(passedOn(0.001, 0.4, 0, 0.3), 0.001 / 0.3, 1e-5); // so thin that every piece stands free
  near(passedOn(0.001, 0, 0.4, 0.3), 0.001 / 0.3, 1e-5); // and then the side doesn't matter
  near(0.3 * passedOn(0.7, 0.5, 0, 0.3), 0.5 * passedOn(0.7, 0.3, 0, 0.5), 1e-9); // the way in and the way out can change places
  near(passedOn(0.7, 0, 0.4, 0.4), passedOn(0.7, 0, 0.4, 0.4005), 1e-3); // no jump where the formula has a gap
  // All that a piece throws back, in all directions, is as much as it has got
  let sum = 0;
  for (let i = 0.5; i < 900; i++) sum += (thrownBack((i / 900) * Math.PI) * Math.sin((i / 900) * Math.PI) * Math.PI) / 1800;
  near(sum, 1, 1e-4);
});

test('the Sun goes over from one side to the other without a jump', () => {
  for (const high of [-0.3, -HALF, -HALF / 2, 0, HALF / 3, HALF, 0.2]) {
    const { north, south } = onSides(high);
    near(north - south, high, 1e-12);
    assert.ok(north >= 0 && south >= 0);
  }
  near(onSides(0).north, (HALF * 2) / (3 * Math.PI), 1e-6); // half of the Sun, a little over the plane
  near(onSides(HALF * 0.999).north, HALF, HALF * 0.002);
});

test('how much of the sky over the rings is Earth', () => {
  near(earthOver(1.01), 0.5, 0.1); // right over the ground it fills half of it
  assert.ok(earthOver(1.3) > earthOver(2) && earthOver(2) > 0 && earthOver(2.27) < 0.02);
  assert.equal(outOfShadow(2, 0.5), 1); // toward the Sun
  assert.equal(outOfShadow(2, -2), 0); // right behind the Earth
  assert.equal(outOfShadow(2, -1.5), 1); // past its edge
  near(outOfShadow(2, -Math.sqrt(3)), 0.5, 0.01); // on it
});

test('the light on the ground is the sum of what one sees', () => {
  for (const [kind, lat, dec, west] of [['ice', 31.23, 23.4, 124], ['ice', 31.23, 23.4, 180], ['ice', -33.9, -20, 110], ['ice', 45, -10, 150], ['rock', 20, 15, 130]]) {
    const eye = eyeAt(lat),
      [ux, , uz] = upAt(lat),
      sun = sunAt(dec, west);
    let lux = 0;
    for (let alt = 0.25; alt < 90; alt += 0.5)
      for (let az = 0.5; az < 360; az++) {
        const [north, east, up] = [Math.cos(alt * RAD) * Math.cos(az * RAD), Math.cos(alt * RAD) * Math.sin(az * RAD), Math.sin(alt * RAD)],
          at = crosses(eye, [up * ux - north * uz, east, up * uz + north * ux]);
        if (at) lux += ((looksAt(kind, at, eye, sun)[1] * SUNLIGHT) / Math.PI) * up * Math.exp(-0.2 / (up + 0.05)) * Math.cos(alt * RAD) * 0.5 * RAD * RAD;
      }
    near(luxAt(kind, lat, sun) / lux, 1, 0.04, `${kind}, ${lat} degrees north:`);
  }
});

test('the table of a year says the same as the sum', () => {
  const at = nightsUnder('ice', 31.23);
  for (const [dec, west] of [[23, 120], [12, 150], [3, 170], [1, 100], [-2, 130], [-15, 180], [-23, 110]]) near(Math.log10(at(dec, west) / luxAt('ice', 31.23, sunAt(dec, west))), 0, 0.03, `${dec}, ${west}`);
  assert.equal(at(10, 130), at(10, -130)); // the morning is the evening in a mirror
});

test('a year over Shanghai', () => {
  const days = year(SHANGHAI, 8),
    { taken, lux, sunny, rows, hours } = yearUnder('ice', SHANGHAI, days),
    midnight = days.map(d => nightsUnder('ice', SHANGHAI.lat)(d.dec, 180));
  near(taken, 0.076, 0.002);
  assert.equal(dates(days, noonsBehind('ice', SHANGHAI, days), 8), '11-22 to 01-21'); // as the card, Explore and docs/features.md say
  near(Math.max(...midnight), 232, 5);
  near(Math.min(...midnight), 0.26, 0.03);
  assert.match(dates(days, [[midnight.indexOf(Math.max(...midnight))]], 8), /^06-(20|21|22)$/);
  assert.match(dates(days, [[darkestNoon('ice', SHANGHAI, days)]], 8), /^(12-|01-)/);
  near(Math.max(...hours), 9.3, 0.4);
  // The brightest evening: like an office, which has 400 lux and more
  const { night } = momentsOf({ place: SHANGHAI, days, bright: midnight.indexOf(Math.max(...midnight)), dark: null, low: 0 }),
    sun = sunOver(SHANGHAI, night);
  near(highOf(SHANGHAI.lat, sun), -14, 0.2);
  near(luxAt('ice', SHANGHAI.lat, sun), 929, 30);
  for (let i = 0; i < lux.length; i += 997) assert.ok(lux[i] > sunny[i] && lux[i] < 1.4e5);
  assert.equal(lux.length, 365 * rows);
});

test('and over other cities', () => {
  const over = (lat, lon, hours, kind = 'ice') => {
    const place = { lat, lon },
      days = year(place, hours);
    return { taken: yearUnder(kind, place, days, 48).taken, behind: dates(days, noonsBehind(kind, place, days), hours), dark: darkestNoon(kind, place, days) };
  };
  near(over(19.4, -99.1, -6).taken, 0.204, 0.006); // Mexico City
  assert.equal(over(1.35, 103.8, 8).behind.split(', ').length, 2); // over Singapore it goes along behind them twice a year
  assert.match(over(-33.9, 151.2, 10).behind, /^05-\d\d to 07-\d\d$/); // in Sydney that is the winter
  const london = over(51.5, -0.1, 0);
  assert.ok(london.taken < 0.001 && london.behind === '' && london.dark === null); // there the Sun stands above them all year, as its card says
  for (const lat of [42.5, 51.5, 60, 63]) for (const dec of [-23.44, -15, 0, 23.44]) assert.ok(highOf(lat, sunAt(dec, 0)) > heightOf(lat, outerOf('ice')) || dec > 0, `${lat}, ${dec}`);
  assert.match(over(31.23, 121.47, 8, 'rock').behind, /^10-\d\d to 02-\d\d$/); // the ring of rock hides hardly anything, but it is there
});

test('where the Sun is, by the clock', () => {
  const ms = Date.parse('2026-12-25T05:30:00Z'),
    sun = sunOver(SHANGHAI, ms),
    { az, el } = standsAt(SHANGHAI, ms);
  near(highOf(SHANGHAI.lat, sun), el, 0.3);
  assert.ok(az > 180 === westOf(sun) > 0);
  near(decOf(sun), -23.4, 0.1);
  near(sunBehind('ice', SHANGHAI.lat, sunAt(-23.44, 0)).from, 2.0251, 0.08); // about where the A ring begins
  assert.equal(sunBehind('ice', SHANGHAI.lat, sunAt(10, 0)), null);
  near(daylightAt(60) / 1e5, 1.05, 0.15);
  near(daylightAt(-6), 3, 1.5); // the end of civil twilight
  assert.equal(daylightAt(-19), 0);
});

test('days with a missing or an extra hour', () => {
  // New York: clocks go forward on March 14, 2027, and back on November 7
  const midnights = ['2027-03-13T05:00Z', '2027-03-14T05:00Z', '2027-03-15T04:00Z', '2027-03-16T04:00Z'].map(t => Date.parse(t)),
    days = daysOver({ lat: 40.7, lon: -74 }, midnights),
    at = t => onYear({ days }, Date.parse(t));
  assert.equal(at('2027-03-14T16:00Z').day, 1);
  assert.equal(at('2027-03-15T03:59Z').day, 1);
  assert.equal(at('2027-03-15T04:01Z').day, 2);
  assert.equal(at('2027-03-13T04:59Z'), null);
  for (const d of days) near(d.noon, d.from + 13 * HOUR, 1.2 * HOUR);
  near(momentAt({ days }, 0.6, 0.5), Date.parse('2027-03-15T16:00Z'), 1);
  assert.equal(momentAt({ days }, 0.3, 0.123) % 3e5, 0); // to five minutes
});

test('what is up there today would go through them', () => {
  const up = (low, high = low, w = 0) => ({ a: EARTH_R + (low + high) / 2, e: (high - low) / 2 / (EARTH_R + (low + high) / 2), w: w * RAD });
  assert.equal(wouldHit('ice', up(420)), false); // the Space Station stays below
  assert.equal(wouldHit('rock', up(420)), true);
  assert.equal(wouldHit('ice', up(8062)), true); // O3b, in the last 30 km of the A ring
  for (const kind of ['ice', 'rock']) for (const high of [20200, 35786]) assert.equal(wouldHit(kind, up(high)), false); // GPS, and those over the equator
  assert.equal(wouldHit('ice', up(500, 39800, 270)), true); // a long orbit that goes through the plane halfway
  assert.equal(wouldHit('ice', up(500, 39800, 0)), false); // and one that goes through it at both ends
});

test('the picture of the year, and their light from space', () => {
  assert.deepEqual(tintOf(0, 1), tintOf(0.0004, 1));
  assert.ok(tintOf(1e5, 1).every(v => v > 235));
  const [red, green, blue] = tintOf(700, 0);
  assert.ok(red > green && green > blue + 60); // amber
  let was = -1;
  for (let steps = -3; steps <= 5; steps += 0.5) {
    const light = tintOf(10 ** steps, 0)[0];
    assert.ok(light >= was, `${steps}`);
    was = light;
  }
  const glow = glowAround('ice', 23.4),
    row = lat => mean([...glow.subarray(24 * Math.floor((lat + 90) / 9), 24 * Math.floor((lat + 90) / 9) + 24)]);
  assert.equal(glow.length, 20 * 24);
  assert.ok(row(30) > row(-30), 'their lit side is the one that has summer');
  assert.equal(row(80), 0);
});

test('addresses', () => {
  for (const kind of Object.keys(KINDS)) for (const view of VIEWS) for (const film of [null, ...FILMS]) assert.deepEqual(readRings(whatOf({ kind, view, film })), { kind, view, film });
  assert.deepEqual(readRings(), { kind: 'ice', view: 'night', film: null });
  assert.deepEqual(readRings('rock/space'), { kind: 'rock', view: 'space', film: null });
  assert.deepEqual(readRings('year'), { kind: 'ice', view: 'night', film: 'year' });
  for (const wrong of ['fire', 'ice/fire', 'year/ice', 'noon/night', 'rock/space/year/more']) assert.equal(readRings(wrong), null, wrong);
});

test('the words about them', () => {
  assert.deepEqual(Object.keys(RINGS), Object.keys(KINDS));
  for (const { text, low = [], overhead = [], more, how, from } of Object.values(RINGS)) {
    for (const line of [...text, ...low, ...overhead, ...more, ...how]) assert.match(line, /^[A-Z“].*[.”]$/);
    for (const [url, name, note] of from) assert.ok(/^https?:\/\/\S+$/.test(url) && name && note.length < 20, url);
  }
  const all = JSON.stringify(RINGS);
  assert.ok(all.includes('8,100 km') && all.includes('15,800 km') && all.includes('hides 2 percent') && !all.includes('—'));
  assert.equal(KINDS.rock[0].thick, 0.02);
});
