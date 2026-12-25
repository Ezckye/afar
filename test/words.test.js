// Plain language, places, and the phone's sensors.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as words from '../site/js/words.js';
import * as places from '../site/js/place.js';
import { ground } from '../site/js/astro.js';
import { len, sub } from '../site/js/math.js';
import { aimOfPhone, phoneReader } from '../site/js/app/phone.js';

const data = name => JSON.parse(readFileSync(new URL(`../site/data/${name}.json`, import.meta.url)));
const close = (a, b, within = 1e-6) => assert.ok(Math.abs(a - b) <= within, `${a} is not ${b}`);

test('durations read the way people say them', () => {
  assert.equal(words.lasting(0.4), 'under a second');
  assert.equal(words.lasting(1.3), '1 second');
  assert.equal(words.lasting(39 * 60), '39 minutes');
  assert.equal(words.lasting(20 * 3600 + 600), '20 hours 10 minutes');
  assert.equal(words.lasting(86400 + 180), '1 day 3 minutes');
  assert.equal(words.lasting(4.4 * 86400), '4 days');
});

test('distances, directions and full stops', () => {
  assert.equal(words.distance(357891), '357,900 km');
  assert.equal(words.distance(147.1e6), '147 million km');
  assert.equal(words.distance(26.0e9), '26.0 billion km');
  assert.equal(words.compassWord(359), 'north');
  assert.equal(words.compassWord(238), 'southwest');
  assert.equal(words.placeInSky({ az: 180, el: 80 }), 'almost overhead');
  assert.equal(words.placeInSky({ az: 90, el: 30 }), 'a third of the way up, in the east');
  assert.equal(words.stop('at 6:06 p.m.'), 'at 6:06 p.m.');
  assert.equal(words.stop('at 18:06'), 'at 18:06.');
});

test('news is so many minutes or hours old, and then from a day', () => {
  const clock = words.clockIn('Asia/Shanghai'),
    now = Date.parse('2026-12-24T10:00:00Z'), // 6 PM on a Thursday
    ago = minutes => clock.ago(now - minutes * 6e4, now);
  assert.deepEqual([0, 1, 5, 59, 60, 100, 600].map(ago), ['just now', 'just now', '5 minutes ago', '59 minutes ago', '1 hour ago', '2 hours ago', '10 hours ago']);
  assert.equal(ago(26 * 60), 'yesterday');
  assert.match(ago(9 * 1440), /^on Tue, Dec 15$/);
  assert.equal(words.upper('just now'), 'Just now');
  assert.equal(words.upper(''), '');
});

test('text from outside cannot become part of the page', () => {
  assert.ok(!/[<>"']/.test(words.esc('<img src=x onerror="alert(\'hi\')">')));
});

test('targets written for computers become readable', () => {
  assert.equal(words.tidyTarget('HYDRA-II'), 'Hydra-II');
  assert.equal(words.tidyTarget('HD118203'), 'HD 118203');
  assert.equal(words.tidyTarget('NGC_4068'), 'NGC 4068');
  assert.equal(words.subject({ category: 'Solar System' }), 'a small world circling the Sun');
});

test('cities are found however they are typed', () => {
  const all = data('places');
  assert.equal(places.search(all, 'shangh')[0][0], 'Shanghai');
  assert.equal(places.search(all, 'zurich')[0][0], 'Zürich');
  assert.equal(places.search(all, 'x').length, 0);
  const near = places.nearest(all, 43.7, -79.4);
  assert.equal(near.name, 'Toronto');
  assert.equal(near.tz, 'America/Toronto');
});

test('the emptier parts of the world have their towns too', () => {
  const all = data('places'),
    small = all.findIndex(p => !p[6]);
  for (const [text, name, country] of [
    ['alice sp', 'Alice Springs', 'Australia'],
    ['longyear', 'Longyearbyen', 'Norway'],
    ['nuuk', 'Nuuk', 'Greenland'],
    ['rovani', 'Rovaniemi', 'Finland'],
    ['south pole', 'Amundsen–Scott South Pole Station', 'Antarctica'],
  ]) {
    const [found] = places.search(all, text);
    assert.deepEqual([found[0], found[2], found[6]], [name, country, 0]);
  }
  // They stand behind all the others, and never close to a bigger one, so nobody is put into a village by mistake.
  assert.ok(small > 4000 && all.slice(small).every(p => p[6] === 0));
  const ways = all.map(p => ground(p[3], p[4], 0));
  for (let i = small; i < all.length; i += 7) for (let k = 0; k < i; k++) assert.ok(len(sub(ways[i], ways[k])) > 155, `${all[i][0]} and ${all[k][0]}`);
  assert.equal(places.guess(all, Intl.DateTimeFormat('en', { timeZone: 'America/Juneau' }).resolvedOptions().timeZone).name, 'Juneau');
});

test('every city has its own time', () => {
  const all = data('places'),
    zone = name => all.find(p => p[0] === name)[5];
  for (const [name, , , lat, lon, tz] of all) {
    const now = Date.UTC(2026, 0, 15, 12),
      ahead = (Date.parse(new Date(now).toLocaleString('en-US', { timeZone: tz }) + ' UTC') - now) / 36e5;
    assert.ok(Math.abs(((ahead - lon / 15 + 36) % 24) - 12) < 3.6, `${name} at ${lat}, ${lon} cannot be in ${tz}`);
  }
  for (const [name, tz] of Object.entries({ Moscow: 'Europe/Moscow', Sydney: 'Australia/Sydney', Houston: 'America/Chicago', Lagos: 'Africa/Lagos', Tangier: 'Africa/Casablanca', Luxor: 'Africa/Cairo' }))
    assert.equal(zone(name), tz);
  // Some browsers still use the old names.
  assert.equal(places.guess(all, 'Asia/Shanghai').name, 'Shanghai');
  assert.equal(places.guess(all, Intl.DateTimeFormat('en', { timeZone: 'Asia/Calcutta' }).resolvedOptions().timeZone).name, 'Mumbai');
});

test('the dark hours are the same whenever you ask, to the minute', () => {
  const toronto = { lat: 43.65, lon: -79.38 },
    ends = [1, 5, 11, 13, 47].map(m => places.night(toronto, Date.UTC(2026, 11, 23, 5, m)).end);
  assert.ok(Math.max(...ends) - Math.min(...ends) < 3e4);
  close(places.sunHeight(toronto, ends[0]), -8, 0.05);
  const later = places.night(toronto, Date.UTC(2026, 11, 23, 17));
  assert.equal(later.now, false);
  close(places.sunHeight(toronto, later.start), -8, 0.05);
});

test('the far north has nights that never come and days that never do', () => {
  const svalbard = { lat: 78.22, lon: 15.65 };
  assert.equal(places.night(svalbard, Date.UTC(2026, 5, 21)), null);
  assert.equal(places.night(svalbard, Date.UTC(2026, 11, 21)).always, true);
});

test('auroras need a stronger storm the farther you are from the magnetic pole', () => {
  const grid = data('magnetic'),
    need = (lat, lon) => places.kpNeeded(places.magneticLatitude(grid, lat, lon));
  assert.ok(need(69.6, 18.9) < 1, 'Tromsø sees them on quiet nights');
  assert.ok(need(43.7, -79.4) > 5 && need(43.7, -79.4) < 8, 'Toronto needs a big storm');
  assert.ok(need(31.2, 121.5) > 15, 'Shanghai never sees them');
});

test('a phone knows where its back is pointing', () => {
  close(aimOfPhone(0, 0, 0).alt, -90); // flat on a table: straight down
  const upright = aimOfPhone(0, 90, 0);
  close(upright.alt, 0);
  close(Math.min(upright.az, 360 - upright.az), 0); // north
  close(aimOfPhone(90, 90, 0).az, 270); // turned a quarter to the left: west
  close(aimOfPhone(0, 135, 0).alt, 45); // leaned back: halfway up the sky
});

test('an iPhone finds north while it is low, and keeps it when it is lifted to the sky', () => {
  // This one started out turned 77 degrees from north. Its compass gives the bearing of its top edge.
  const read = phoneReader(),
    hold = (facing, tilt) => {
      const { top } = aimOfPhone(-facing, tilt, 0);
      return read({ alpha: -facing + 77, beta: tilt, gamma: 0, webkitCompassHeading: top.az });
    };
  close(hold(120, 40).az, 120, 1e-6); // reading the card
  for (let tilt = 40; tilt <= 150; tilt += 5) {
    const aim = hold(120, tilt);
    close(aim.az, 120, 1e-6);
    close(aim.alt, tilt - 90, 1e-6);
  }
  close(hold(250, 130).az, 250, 1e-6); // turning around with it held up
});

test('an Android phone already knows where north is', () => {
  const aim = phoneReader()({ alpha: 315, beta: 120, gamma: 0 });
  close(aim.az, 45);
  close(aim.alt, 30);
});
