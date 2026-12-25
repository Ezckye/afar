// An aurora over the visitor's own city: do the heights add up, are the storms those of the books, is there a night for every place, and do the texts fit the numbers?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FARTHEST, HOME, NEVER, ORDINARY, STORMS, STRONGEST, TOPS, YEARS, awayFrom, courseOf, dipAt, heightOf, latOf, latOfDip, lightOver, lightsWhat, luxUnder, neededFor, nightFrom, oftenOver,
  reached, readLights, roughly, shellAt, shellOn, standsAt, upTo,
} from '../site/js/lights.js';
import { LIGHTS, TOLD } from '../site/js/about/lights.js';
import { follow } from '../site/js/magnet.js';
import { sunHeight } from '../site/js/place.js';
import { RAD } from '../site/js/math.js';

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not ${b} ± ${by}`),
  MIN = 6e4,
  HOUR = 36e5,
  over = (key, lat) => lightOver(lat, key),
  // Magnetic latitudes of today, see magnet.test.js for where they come from
  CITIES = { Shanghai: 25.6, London: 47.5, 'New York': 48.5, 'Los Angeles': 39.9, Sydney: -43.22, Tokyo: 28.9, Singapore: -5.9, Mumbai: 13.5, Tromsø: 67.1, 'Buenos Aires': -26 };

test('heights in the sky and distances on the ground belong together', () => {
  for (const high of [110, 250, 400]) {
    near(standsAt(0, high), 90, 1e-9, 'right overhead');
    near(standsAt(Math.acos(6371 / (6371 + high)) / RAD, high), 0, 1e-6, 'on the horizon');
    for (const el of [0, 5, 30, 60, 89, 120, 170]) near(standsAt(awayFrom(el, high), high), el, 1e-6, `${high} km up, ${el} degrees high`);
    for (const lat of [5, 25, 45, 65]) near(latOf(shellAt(lat, high), high), lat, 1e-9);
  }
  near(standsAt(10, 400), 17.9 - 2.5, 3); // about a third of the way to 45, as one would sketch it
  assert.equal(latOf(5, 400), 0, 'a line that never gets there');
  for (const lat of [10, 33, 60]) near(latOfDip(dipAt(lat)), lat, 1e-9);
  near(dipAt(45), 63.4, 0.1);
});

test('how strong a storm it takes is what the study of 2025 says', () => {
  // Love and others: ln L = 3.9825 - 0.5478 ln(nT), where L is how far out a line goes that passes 250 km over a place, in radii of the Earth
  for (const lat of [20, 26, 40, 48, 60]) {
    const { nt, least, most } = neededFor(lat),
      out = (6371 + 250) / 6371 / Math.cos(lat * RAD) ** 2;
    near(Math.log(out), 3.9825 - 0.5478 * Math.log(nt), 1e-9);
    assert.ok(least < nt && nt < most && most / least > 1.5 && most / least < 1.7);
    near(neededFor(-lat).nt, nt, 1e-9);
  }
  const asked = Object.fromEntries(Object.entries(CITIES).map(([name, lat]) => [name, roughly(neededFor(lat).nt)]));
  assert.deepEqual(
    [asked.Shanghai, asked.London, asked['New York'], asked['Los Angeles'], asked.Sydney, asked.Tokyo, asked['Buenos Aires']],
    [900, 320, 300, 500, 420, 800, 900],
  );
  // The great storms all came at least as far as it says for one of their strength. That is what the page says about the faint red light
  for (const { nt, over: lat } of Object.values(STORMS)) if (nt) assert.ok(neededFor(shellAt(lat, TOPS)).nt > nt * 0.88, `${lat}: ${nt}`);
  assert.deepEqual([917, 324, 295, 1049].map(roughly), [900, 320, 300, 1050]);
});

test('the great storms stood over a city as high as its page says', () => {
  const high = (name, key) => Math.round(over(key, CITIES[name]).el);
  assert.deepEqual(YEARS.map(y => high('Shanghai', y)), [83, 133, 153, 23, 13, 20]);
  near(high('Singapore', '1872'), 8, 1);
  assert.ok(YEARS.filter(y => y !== '1872').every(y => high('Singapore', y) < 5));
  assert.deepEqual(reached(CITIES.Shanghai), ['1770', '1859', '1872']);
  assert.deepEqual(reached(CITIES.Singapore), []);
  assert.deepEqual(reached(CITIES.London), YEARS);
  assert.equal(FARTHEST, '1872');
  assert.equal(over('1872', 25.6).el, over('1872', -25.6).el, 'both halves of the Earth alike');
});

test('one that is just strong enough stands right over the city, and where there is none it is the one that came farthest', () => {
  for (const [name, lat] of Object.entries(CITIES)) {
    const light = over('enough', lat);
    assert.equal(light.kind, Math.abs(lat) >= ORDINARY ? 'ordinary' : Math.abs(lat) >= NEVER ? 'enough' : 'never', name);
    if (light.kind === 'enough') assert.ok(light.el > 90 && light.el < 140 && light.nt > 150, `${name}: ${light.el}`);
    if (light.kind === 'never') assert.deepEqual([light.shell, light.nt], [over('1872', lat).shell, STORMS[1872].nt]);
    if (light.kind === 'ordinary') assert.ok(light.nt === null && light.power < 0.5 && light.green > light.red * 5, name);
    // The first curtain, 250 km up, is not more than a few degrees off the point overhead
    if (light.kind !== 'never') near(latOf(light.shell + 1.5, 250), Math.abs(lat), 1.5, name);
  }
});

test('from inside the ring one looks back at its other edge', () => {
  const ring = lightOver(67, 'enough'),
    look = lat => heightOf(ring, lat);
  assert.ok(!look(67).inside && !look(60).inside && !look(-60).back);
  assert.ok(look(75).inside && look(-75).inside && look(75).back);
  assert.ok(look(75).el > 90 && upTo(look(75)) > 0 && upTo(look(75)) < 90);
  assert.ok(upTo(look(80)) < upTo(look(75)), 'the farther in, the lower');
  let was = -90; // On the way from the equator into the ring it climbs, and passes over once
  for (let lat = 45; lat <= 69; lat += 0.5) {
    const { el, inside } = look(lat);
    assert.ok(inside || el > was, `${lat}: ${el} after ${was}`);
    was = inside ? was : el;
  }
});

test('the storms since 1957 are counted right', () => {
  assert.equal(STRONGEST.length, 34);
  assert.ok(STRONGEST.every(([nt], i) => !i || nt <= STRONGEST[i - 1][0]), 'in order');
  assert.deepEqual(oftenOver(neededFor(CITIES.Shanghai).nt), { times: 0, last: null });
  assert.deepEqual(oftenOver(neededFor(CITIES['Los Angeles']).nt), { times: 1, last: '1989-03-14' });
  assert.deepEqual(oftenOver(neededFor(CITIES.London).nt), { times: 18, last: '2024-10-11' });
  assert.deepEqual(oftenOver(neededFor(CITIES.Sydney).nt), { times: 5, last: '2003-11-20' });
  // Below the weakest in the list it is a rate, fitted to 387 storms with 100 nanoteslas and 71 with 200 in 50 years. That leaves 22 with 300, as counted
  near(oftenOver(100).yearly * 50, 387, 0.5);
  near(oftenOver(200).yearly * 50, 71, 0.5);
  near((387 / 50) * 3 ** (Math.log(71 / 387) / Math.LN2) * 50, 22, 5);
  assert.ok(oftenOver(267).yearly > 0.5 && oftenOver(267).yearly < 1.2);
});

test('there is a dark night for every place, whatever the season', () => {
  for (const [name, lat, lon] of [['Shanghai', 31.23, 121.47], ['Tromsø', 69.65, 18.96], ['Sydney', -33.87, 151.21], ['Quito', -0.18, -78.47], ['the South Pole', -89.99, 0], ['the North Pole', 90, 0]])
    for (let month = 0; month < 12; month++) {
      const place = { lat, lon },
        now = Date.UTC(2027, month, 21, 12),
        night = nightFrom(place, now),
        what = `${name} in month ${month + 1}`;
      assert.ok(night, what);
      assert.ok(night.start <= night.best && night.best < night.end && night.end > now, what);
      assert.ok(sunHeight(place, night.best) < -8.9, `${what}: ${sunHeight(place, night.best)}`);
      assert.ok(night.end - night.start > 3 * HOUR && night.end - night.start <= 24 * HOUR, what);
      if (sunHeight(place, now) < -12) assert.equal(night.best, now, `${what}: it is dark, so now`);
    }
});

test('a night begins and ends quiet, and is at its best in the middle', () => {
  const all = Array.from({ length: 201 }, (_, i) => courseOf(i / 200));
  assert.ok(all.every(({ come, bright }) => come >= 0 && come <= 1 && bright >= 0 && bright <= 1));
  assert.ok(all[0].come < 0.01 && all[0].bright < 0.15 && all[200].bright < 0.2 && all[100].come > 0.99 && all[100].bright > 0.99);
  const light = over('enough', 25.6);
  near(shellOn(light, 1), light.shell, 1e-9);
  assert.equal(shellOn(light, 0), HOME);
  // Close to the pole it is at home all night
  assert.ok(shellOn(over('enough', 69), 0) >= over('enough', 69).shell);
  assert.ok(luxUnder(light, 180) <= 0.25 && luxUnder(light, 10) < luxUnder(light, 90));
});

test('the old nights are as people wrote them down', () => {
  assert.deepEqual(Object.keys(TOLD), YEARS);
  const clock = ({ tz, ms }) => new Intl.DateTimeFormat('en-US', { timeZone: tz, month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(ms).replace(/\s/g, ' '), // prettier-ignore
    there = y => STORMS[y].there,
    high = y => lightOver(there(y).field.lat, y, there(y)).el;
  assert.match(clock(there(1872)), /^February 5 at (1:5\d|2:0\d) AM$/); // Shanghai, "about 2 AM on February 5"
  assert.match(clock(there(1859)), /^September 2 at 2:[012]\d AM$/); // Santiago, "between 2 and 2:30 AM"
  assert.match(clock(there(1909)), /^September 26 at 1:4\d AM$/); // Matsuyama, "from 1:40 to 1:57 AM"
  assert.match(clock(there(2024)), /^May 10 at 9:30 PM$/); // Chirimoyos, "so here it is 9:30 PM"
  near(high(1909), 30, 3, 'Matsuyama, 30 degrees above the horizon:'); // To half a degree of latitude, as in the table, is up to 3 degrees in the sky
  near(high(2024), 60, 3, 'Chirimoyos, up to 60 degrees high:');
  assert.ok(high(1770) > 85 && high(1859) > 70, 'Kyoto and Santiago, half and a third of the sky');
  const { shell, wide } = lightOver(there(1872).field.lat, '1872', there(1872));
  near(latOf(shell + wide * 0.6, 270), there(1872).field.lat, 0.1, 'Shanghai, the middle of the arc is overhead:');
  for (const y of YEARS) assert.ok(sunHeight(there(y), there(y).ms) < (y === '1989' ? -5 : -12), `${y}: it was dark`);
  // The field of 2024 is the one that magnet.js still knows
  const now = follow(there(2024), { ms: there(2024).ms });
  for (const k of ['lat', 'dip', 'turned']) near(now[k], there(2024).field[k], 0.1, `Chirimoyos, ${k}:`);
});

test('an address says all there is to say', () => {
  for (const what of ['', 'camera', 'night', 'space', 'space/night', '1872', '1872/there', '1859/there/camera', '1989/camera', '2024/space', '1770/night'])
    assert.equal(lightsWhat(readLights(what)), what);
  for (const what of ['there', '1873', 'nope', '1872/there/there', 'toString', '1872/x']) assert.equal(readLights(what), null, what);
});

test('every text is there, and whole', () => {
  const lines = [...LIGHTS.text, LIGHTS.ordinary, LIGHTS.inside, ...LIGHTS.more, LIGHTS.twin, LIGHTS.both, ...LIGHTS.how, ...Object.values(TOLD).flatMap(t => [t.line, ...t.text, ...t.saw])];
  assert.ok(lines.length > 30 && lines.every(line => /^[A-Z0-9“{]/.test(line) && /[.”]$/.test(line) && !/—| {2}|undefined/.test(line)));
  assert.ok(lines.every(line => !/\bis the strongest storm since\b/.test(line)), 'that would not stay true');
  for (const [year, { line, from }] of Object.entries(TOLD)) {
    assert.ok(line.length < 62, `${year}: ${line.length}`);
    assert.ok(from.length > 1 && from.every(([url, name, who]) => /^https:\/\//.test(url) && name.length < 32 && who.length < 18), year);
  }
});
