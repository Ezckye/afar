// Rockets: reading the list of launches, which way they fly, how they climb, and who can see them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readLaunch, seconds } from '../tools/sources/liftoffs.mjs';
import { apart, climbOf, placeAt, seriesOf, waysInto, wentWhere } from '../site/js/liftoffs.js';
import { dot, len } from '../site/js/math.js';

const json = name => JSON.parse(readFileSync(new URL(name, import.meta.url))),
  satellites = json('../site/data/satellites.json'),
  answer = json('./launch-library.json').results, // two launches as the library sent them, less what we don't read
  CAPE = { lat: 28.56, lon: -80.58 },
  VANDENBERG = { lat: 34.632, lon: -120.611 },
  near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not within ${by} of ${b}`);

test('a launch of the library, as short as it gets', () => {
  const lists = { rockets: {}, pads: {}, places: {}, companies: {} },
    [electron, falcon] = answer.map(r => readLaunch(r, lists));
  assert.equal(electron.name, 'The Sea God Surveys (iQPS Launch 9)');
  assert.equal(electron.at, Date.parse('2026-11-02T16:41:00Z'));
  assert.equal(electron.sure, 'MIN');
  assert.equal(electron.orbit, 'LEO');
  assert.ok(!('number' in electron) && !('why' in electron), 'what is empty is left out');
  assert.match(electron.page, /^https:/);
  assert.match(falcon.stream, /^https:/);
  assert.match(falcon.about, /^A classified mission .*\.$/);
  const rocket = lists.rockets[electron.rocket];
  assert.deepEqual([rocket.name, rocket.long, rocket.wide, rocket.mass], ['Electron', 18, 1.2, 13]);
  assert.equal(lists.places[lists.pads[electron.pad].at].zone, 'Pacific/Auckland');
  assert.equal(lists.companies[falcon.by].name, 'SpaceX');
});

test('periods of time, as the library writes them', () => {
  assert.deepEqual(['P0D', '-PT38M', 'PT2M32S', 'PT1H2M', 'P1DT2H'].map(seconds), [0, -2280, 152, 3720, 93600]);
  assert.equal(seconds(''), null);
  assert.equal(seconds(null), null);
});

test('launches of one series have the same name, but for the number', () => {
  assert.equal(seriesOf('Starlink Group 15-21'), seriesOf('Starlink Group 15-19'));
  assert.notEqual(seriesOf('Starlink Group 15-21'), seriesOf('Starlink Group 10-38'));
  assert.equal(seriesOf('SatNet LEO Group 32'), seriesOf('SatNet LEO Group 7'));
  assert.equal(seriesOf('Unknown Payload'), '');
});

test('the two ways from a place into an orbit', () => {
  // The Space Station from Florida: up along the coast. Over the turning ground that is 43 or so degrees.
  const [north, south] = waysInto(51.64, CAPE.lat);
  near(north.azimuth, 43, 2);
  near(south.azimuth, 137, 2);
  // Around the poles, with the Sun: a little west of south from California.
  near(waysInto(97.6, VANDENBERG.lat)[1].azimuth, 192, 2);
  // Straight east, into an orbit that leans as much as the place is north.
  near(waysInto(CAPE.lat, CAPE.lat)[0].azimuth, 90, 1);
  // Nobody can go straight into an orbit that never comes over the place.
  assert.equal(waysInto(5, CAPE.lat)[0].tilt, CAPE.lat);
});

test('the way that a rocket went, from the orbits of its satellites', () => {
  const went = (number, at, pad) => wentWhere({ number, at: Date.parse(at), pad }, satellites);
  // Crew-13 went up along the coast, as all do that go to the Space Station from Florida.
  const crew = went('2026-226', '2026-10-01T15:10:06Z', CAPE);
  near(crew.azimuth, 43, 3);
  near(crew.tilt, 51.6, 0.1);
  // Transporter 18 went south from California, with a hundred satellites.
  const many = went('2026-227', '2026-10-01T18:32:00Z', VANDENBERG);
  near(many.azimuth, 192, 3);
  assert.ok(many.count > 60, `${many.count}`);
  assert.equal(went('2026-999', '2026-12-01T00:00Z', CAPE), null);
});

test('the climb of a rocket', () => {
  const climb = climbOf();
  assert.equal(climb.height(0), 0);
  near(climb.height(147), 66, 0.5);
  near(climb.speed(147), 2.22, 0.02);
  near(climb.height(520), 160, 0.5);
  near(climb.speed(520), 7.55, 0.02);
  for (let t = 1; t < 520; t++) {
    // Falcon 9 climbs a little higher than its orbit first, and so does this.
    assert.ok(climb.height(t) >= climb.height(t - 1) || climb.height(t) > climb.high, `it sinks at ${t} s`);
    assert.ok(climb.height(t) < climb.high + 8, `it is too high at ${t} s`);
    assert.ok(climb.speed(t) >= climb.speed(t - 1), `it slows down at ${t} s`);
    assert.ok(climb.far(t) >= climb.far(t - 1), `it turns back at ${t} s`);
  }
  // It leaves from its pad, and after the climb it is as high and as far as it should be.
  const from = placeAt(climb, CAPE, 43, 0),
    there = placeAt(climb, CAPE, 43, 520);
  near(len(from), 6371, 0.01);
  near(len(there), 6531, 0.5);
  near(Math.acos(dot(from, there) / len(from) / len(there)) * 6371, climb.far(520), 1);
  near(apart(CAPE, VANDENBERG), 3830, 40);
});
