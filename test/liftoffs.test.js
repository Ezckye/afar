// Rockets: reading the list of launches, which way they fly, how they climb, and who can see them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readLaunch, seconds } from '../tools/sources/liftoffs.mjs';
import {
  FAILED, ahead, apart, behind, climbOf, countdown, freshen, glows, isOwn, liftoffsFrom, nextOf, onAir, placeAt, seenFrom, seriesOf, ticking, wayOf, waysInto, webcastsOf, wentWhere, whenOf,
} from '../site/js/liftoffs.js';
import { PORTS } from '../site/js/about/spaceports.js';
import { clockIn } from '../site/js/words.js';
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
  assert.deepEqual(falcon.watch.map(v => [v.kind, v.url]), [[1, 'https://x.com/i/broadcasts/1kKzDPYrZNdJv'], [4, 'https://www.youtube.com/watch?v=cANr44iNjd8']]);
  assert.ok(!('watch' in electron));
  assert.match(falcon.about, /^A classified mission .*\.$/);
  const rocket = lists.rockets[electron.rocket];
  assert.deepEqual([rocket.name, rocket.long, rocket.wide, rocket.mass], ['Electron', 18, 1.2, 13]);
  assert.equal(lists.places[lists.pads[electron.pad].at].zone, 'Pacific/Auckland');
  assert.equal(lists.companies[falcon.by].name, 'SpaceX');
});

test('where a launch can be watched: the company itself first, then the others, and no video twice', () => {
  const video = (id, priority, publisher, more = {}) => ({ priority, publisher, url: `https://www.youtube.com/watch?v=${publisher.replace(/\W/g, '')}`, type: { id, name: '' }, language: { id: 1, name: 'English', code: 'en' }, start_time: null, end_time: null, live: false, ...more }),
    // As the library has them for a Falcon 9 in 2023, in its own order. The more a video matters to it, the higher its number.
    r = {
      vid_urls: [
        video(4, 7, 'The Space Devs'),
        video(3, 8, 'Spaceflight Now', { start_time: '2023-11-28T03:19:51Z', end_time: '2023-11-28T04:44:32Z' }),
        video(3, 9, 'NASASpaceflight'),
        video(1, 10, 'SpaceX', { url: 'http://twitter.com/i/broadcasts/1OyKAWXNpQaJb', live: true }),
        video(8, 10, 'A press conference'),
        video(3, 5, 'A stranger', { url: 'javascript:alert(1)' }),
      ],
      mission: { vid_urls: [video(3, 9, 'NASASpaceflight'), video(7, 4, 'Always on'), video(1, 1, 'Someone', { language: { id: 2, name: 'French', code: 'fr' } })] },
    },
    all = webcastsOf(r);
  assert.deepEqual(all.map(v => v.by), ['SpaceX', 'Someone', 'NASASpaceflight', 'Spaceflight Now'], 'no copy of what is on the same site already, and no camera that shows an empty pad');
  assert.deepEqual(all[0], { url: 'https://twitter.com/i/broadcasts/1OyKAWXNpQaJb', kind: 1, by: 'SpaceX', on: true });
  assert.equal(all[1].tongue, 'French');
  assert.deepEqual([all[3].from, all[3].to], ['2023-11-28T03:19:51Z', '2023-11-28T04:44:32Z'].map(Date.parse));
  assert.deepEqual(all.map(isOwn), [true, true, false, false]);
  const only = (...videos) => webcastsOf({ vid_urls: videos }).map(v => v.by);
  assert.deepEqual(only(video(4, 7, 'The Space Devs'), video(1, 10, 'SpaceX', { url: 'https://x.com/i/broadcasts/1' })), ['SpaceX', 'The Space Devs'], 'a copy for those who are not on X');
  assert.deepEqual(only(video(7, 4, 'Always on'), video(5, 4, 'The control room')), ['The control room', 'Always on']);
  // The library names the site instead of the company for what is on X.
  assert.deepEqual(only(video(1, 10, 'X', { url: 'https://x.com/i/broadcasts/2VNzaXJAnLvKld' }), video(4, 7, 'SPACE AFFAIRS')), [undefined, 'SPACE AFFAIRS']);
  assert.deepEqual(only(video(1, 10, 'NASA', { url: 'https://plus.nasa.gov/scheduled-video/x/' })), ['NASA']);
  assert.deepEqual(webcastsOf({}), []);
  assert.deepEqual(webcastsOf({ vid_urls: null, mission: { vid_urls: null } }), []);
});

test('a webcast is live only if somebody has said so, or it has begun by its own times', () => {
  const at = Date.parse('2026-12-24T12:00Z'),
    l = { at },
    after = minutes => at + minutes * 6e4;
  assert.equal(onAir({ kind: 1 }, l, after(1)), false, 'we don’t know when it began');
  assert.equal(onAir({ kind: 1, on: true }, l, after(-10)), true);
  assert.equal(onAir({ kind: 1, on: true }, l, after(400)), false, 'that was said long ago');
  assert.equal(onAir({ kind: 1, from: after(-15) }, l, after(-16)), false);
  assert.equal(onAir({ kind: 1, from: after(-15) }, l, after(-14)), true);
  assert.equal(onAir({ kind: 1, from: after(-15) }, l, after(80)), false);
  assert.equal(onAir({ kind: 1, from: after(-15), to: after(20) }, l, after(21)), false);
  assert.equal(onAir({ kind: 1, on: true, from: after(-15), to: after(20) }, l, after(21)), false);
  // A stream that was set up for a day on which the rocket did not leave.
  assert.equal(onAir({ kind: 1, from: after(-1500) }, l, after(-300)), false);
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

/* ---------- The list ---------- */

const file = json('../site/data/liftoffs.json'),
  { at: made, list, early } = liftoffsFrom(file, PORTS),
  launch = part => list.find(l => l.slug.includes(part));

test('every launch has its rocket, its pad and a place that we tell about', () => {
  assert.ok(list.length > 100 && made > Date.parse('2026-12-24'));
  for (const l of list) {
    assert.ok(l.rocket.name && l.port.key && l.zone && l.at, l.name);
    assert.ok(!l.port.stranger, `${l.pad.name} belongs to ${l.port.name}`);
    assert.ok(apart(l.port, l.pad) < (l.port.wide ?? 60), l.name);
  }
  // A ship at sea belongs to the waters it is in, and a pad that nobody has told about makes a place of its own.
  assert.equal(launch('tiangang').port.key, 'south-china-sea');
  assert.equal(launch('geely').port.key, 'haiyang');
  const { list: alone } = liftoffsFrom(file, []);
  assert.ok(alone.every(l => l.port.stranger && l.port.name));
  assert.ok(Array.isArray(early));
});

test('what comes next, and what is over', () => {
  const now = Date.parse('2026-12-24T05:00Z');
  assert.equal(nextOf(list, now).slug, 'long-march-2c-unknown-payload');
  assert.ok(ahead(list, now).every(l => !l.over && l.at > now - 18e5));
  assert.ok(behind(list, now).every((l, i, all) => l.over && (!i || l.at <= all[i - 1].at)));
  // Until somebody says that it has left, it stays the next one for half an hour.
  assert.equal(nextOf(list, Date.parse('2026-12-24T14:50Z')).slug, 'long-march-2c-unknown-payload');
  assert.notEqual(nextOf(list, Date.parse('2026-12-24T14:56Z')).slug, 'long-march-2c-unknown-payload');
});

test('when it leaves, only as well as anyone knows', () => {
  const now = Date.parse('2026-12-24T05:00Z'),
    utc = clockIn('UTC'),
    when = (at, sure) => whenOf({ at: Date.parse(at), sure, exact: sure === 'MIN', timed: ['MIN', 'HR'].includes(sure) }, utc, utc, now);
  const real = Date.now;
  Date.now = () => now; // the names of days depend on what day it is
  try {
    assert.match(when('2026-12-24T14:25Z', 'MIN'), /^today at 2:25\sPM$/);
    assert.match(when('2026-12-24T14:00Z', 'HR'), /^today at about 2:00\sPM$/);
    assert.equal(when('2027-01-29T00:00Z', 'DAY'), 'on Fri, Jan 29');
    assert.equal(when('2027-01-31T00:00Z', 'M'), 'in January 2027');
    assert.equal(when('2027-03-31T00:00Z', 'Q1'), 'between January and March 2027');
    assert.equal(when('2027-06-30T00:00Z', 'H1'), 'in the first half of 2027');
    assert.equal(when('2027-12-31T00:00Z', 'Y'), 'in 2027');
  } finally {
    Date.now = real;
  }
});

test('counting down', () => {
  const at = Date.parse('2026-12-27T19:18Z');
  assert.deepEqual(countdown(at, at - 3 * 864e5 - 4 * 36e5 - 5 * 6e4 - 6000), { days: 3, hours: 4, minutes: 5, seconds: 6 });
  assert.equal(ticking(at, at - 33674e3), '9:21:14');
  assert.equal(ticking(at, at - 65e3), '0:01:05');
});

test('taking over what the library says by now', () => {
  const now = list.map(l => ({ ...l })),
    l = now.find(l => l.slug.includes('group-15-21')),
    same = { id: l.id, net: new Date(l.at).toISOString(), status: { id: l.status }, net_precision: { abbrev: l.sure } };
  assert.equal(freshen(now, [same, { ...same, id: 'nobody' }]), false, 'nothing has changed');
  assert.equal(freshen(now, [{ ...same, net: '2026-12-26T20:01:30Z', net_precision: { abbrev: 'SEC' } }]), true);
  assert.deepEqual([l.at, l.exact, l.over], [Date.parse('2026-12-26T20:01:30Z'), true, false]);
  assert.equal(freshen(now, [{ ...same, net: '2026-12-26T20:01:30Z', status: { id: FAILED }, failreason: 'The engine stopped.' }]), true);
  assert.deepEqual([l.over, l.why], [true, 'The engine stopped.']);
  assert.ok(now.every((l, i) => !i || l.at >= now[i - 1].at), 'the soonest still comes first');
  assert.equal(freshen(now, [{ id: l.id, net: null }, {}]), false, 'an answer without a time is no news');
});

/* ---------- Which way, and who can see it ---------- */

test('which way a launch goes, and how we know', () => {
  const way = part => wayOf(launch(part), [...early, ...list], satellites);
  // Its own satellites tell. This one went west, against the turning of the Earth.
  const west = way('yaogan-50-05');
  assert.equal(west.how, 'seen');
  assert.ok(west.tilt > 135 && west.azimuth > 260 && west.azimuth < 300, `${west.azimuth}`);
  near(way('oneweb-21').azimuth, 180, 8);
  // To high orbit, a rocket flies east.
  assert.equal(way('h3-22-jsdf').how, 'east');
  near(way('h3-22-jsdf').azimuth, 90, 3);
  // Nothing of its kind has left from there, and nobody knows.
  assert.equal(wayOf(launch('long-march-2c'), [], satellites), null);
  // Others of its kind have. A launch still to come goes the same way.
  const like = { ...launch('yaogan-50-05'), id: 'next', number: undefined, at: Date.parse('2027-02-01T00:00Z'), over: false },
    guess = wayOf(like, list, satellites);
  assert.equal(guess.how, 'series');
  near(guess.azimuth, west.azimuth, 4);
});

test('who can see it go', () => {
  const climb = climbOf(),
    from = (place, at, azimuth = 43, pad = CAPE) => seenFrom(place, { at: Date.parse(at), pad }, azimuth, climb),
    ORLANDO = { lat: 28.54, lon: -81.38 },
    BERMUDA = { lat: 32.3, lon: -64.78 };
  const night = from(ORLANDO, '2026-12-20T05:00Z');
  assert.ok(night.best.el > 20 && night.dark && !night.day && night.least < 90, 'high over Orlando');
  assert.ok(from(ORLANDO, '2026-12-20T17:00Z').day);
  // Along the coast it comes past Bermuda minutes later, low in the west or northwest.
  const far = from(BERMUDA, '2026-12-20T05:00Z');
  assert.ok(far.first.t > 200 && far.best.el < 25 && far.best.az > 270, `${far.best.az}`);
  // People in New York do see those that go to the Space Station: low in the southeast, about eight minutes after they leave.
  const coast = from({ lat: 40.7, lon: -74 }, '2026-12-20T05:00Z').best;
  assert.ok(coast.az > 110 && coast.az < 160 && coast.el > 8 && coast.el < 25 && coast.t > 420, JSON.stringify(coast));
  assert.equal(from({ lat: 31.23, lon: 121.47 }, '2026-12-20T05:00Z'), null, 'not from Shanghai');
});

test('when its exhaust glows in the dark sky', () => {
  const climb = climbOf(),
    glow = at => glows({ at: Date.parse(at), pad: VANDENBERG }, 180, climb);
  assert.equal(glow('2017-12-23T01:27Z'), true, 'half of California stopped to look at this one');
  assert.equal(glow('2017-12-22T20:00Z'), false, 'at noon');
  assert.equal(glow('2017-12-23T08:00Z'), false, 'at midnight');
});
