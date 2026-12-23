// Are eclipses when and where NASA says they are?
import test from 'node:test';
import assert from 'node:assert/strict';
import { eclipseOn, eclipsesAfter, leftOf, skyLight, sunAndMoon } from '../site/js/eclipses.js';
import { standing } from '../site/js/camera.js';
import { moonExposure } from '../site/js/shadow.js';

const MIN = 6e4,
  /** NASA gives moments in a time that has been 69.184 seconds ahead of our clocks since 2017. */
  msOf = (day, time) => Date.parse(`${day}T${time}Z`) - 69184,
  /** 4:28 minutes in seconds, or 3:27 hours in minutes. */
  small = text => text.split(':').reduce((sum, n) => sum * 60 + +n, 0),
  near = (value, expected, slack, what) => assert.ok(Math.abs(value - expected) <= slack, `${what}: ${value}, and NASA has ${expected}`);

/** https://eclipse.gsfc.nasa.gov/SEdecade/SEdecade2021.html: the greatest moment, the kind, and how long it lasts there or, if it is partial, how much of the Sun's width is covered. */
const SUN = {
  '2024-04-08': ['18:18:29', 'total', '4:28'],
  '2024-10-02': ['18:46:13', 'ring', '7:25'],
  '2025-03-29': ['10:48:36', 'partial', 0.938],
  '2025-09-21': ['19:43:04', 'partial', 0.855],
  '2026-02-17': ['12:13:05', 'ring', '2:20'],
  '2026-08-12': ['17:47:05', 'total', '2:18'],
  '2027-02-06': ['16:00:47', 'ring', '7:51'],
  '2027-08-02': ['10:07:49', 'total', '6:23'],
  '2028-01-26': ['15:08:58', 'ring', '10:27'],
  '2028-07-22': ['02:56:39', 'total', '5:10'],
  '2029-01-14': ['17:13:47', 'partial', 0.871],
  '2029-06-12': ['04:06:13', 'partial', 0.458],
  '2029-07-11': ['15:37:18', 'partial', 0.23],
  '2029-12-05': ['15:03:57', 'partial', 0.891],
  '2030-06-01': ['06:29:13', 'ring', '5:21'],
  '2030-11-25': ['06:51:37', 'total', '3:44'],
};
/** https://eclipse.gsfc.nasa.gov/LEdecade/LEdecade2021.html: the greatest moment, and how long the Moon is partly and fully in the shadow. */
const MOON = {
  '2024-09-18': ['02:45:25', '1:03'],
  '2025-03-14': ['06:59:56', '3:38', '1:05'],
  '2025-09-07': ['18:12:58', '3:29', '1:22'],
  '2026-03-03': ['11:34:52', '3:27', '0:58'],
  '2026-08-28': ['04:14:04', '3:18'],
  '2028-01-12': ['04:14:13', '0:56'],
  '2028-07-06': ['18:20:57', '2:21'],
  '2028-12-31': ['16:53:15', '3:29', '1:11'],
  '2029-06-26': ['03:23:22', '3:40', '1:42'],
  '2029-12-20': ['22:43:12', '3:33', '0:54'],
  '2030-06-15': ['18:34:34', '2:24'],
};
/**
 * https://eclipse.gsfc.nasa.gov/SEpath/SEpath.html: where the middle of the shadow is, how wide its path is there in km, and how long it
 * lasts. The first number is how far ahead of the Earth's turning NASA expected its time to be, in seconds.
 */
const PATHS = {
  '2026-08-12': [71.4, ['17:14', 83.932, -21.187, 276, 124.9], ['17:30', 73.683, -27.788, 282, 135.4], ['17:46', 65.172, -25.205, 294, 138.2], ['18:00', 58.272, -21.573, 307, 135.3], ['18:28', 43.372, -6.188, 304, 109.3]],
  '2027-08-02': [71.7, ['08:30', 33.085, -25.903, 222, 231.1], ['08:48', 35.718, -5.01, 237, 293.8], ['09:30', 32.24, 19.683, 253, 368.5], ['10:06', 25.638, 32.98, 258, 382.7], ['11:00', 11.852, 49.768, 257, 334], ['11:30', 1.108, 63.005, 245, 272.1]],
  '2028-01-26': [71.9, ['13:46', -4.26, -74.917, 343, 542.8], ['14:16', -3.212, -63.877, 340, 604.7], ['15:08', 2.995, -51.517, 323, 627], ['16:00', 13.433, -40.255, 314, 570.9], ['16:48', 30.52, -19.168, 338, 470.2]],
  '2030-11-25': [77.3, ['05:30', -27.918, 27.635, 151, 145.5], ['06:00', -36.635, 46.192, 166, 192.6], ['06:50', -43.592, 71.078, 169, 223.5], ['07:44', -42.757, 101.583, 162, 191.1], ['08:12', -36.893, 123.463, 148, 144.6]],
};

test('eclipses of the Sun come within 5 seconds of NASA’s table, and last as long to the second', () => {
  for (const [day, [time, type, much]] of Object.entries(SUN)) {
    const e = eclipseOn(day);
    assert.equal(e?.type, type, day);
    near((e.peak - msOf(day, time)) / 1000, 0, 5, `${day}, the greatest moment in seconds from it`);
    if (type !== 'partial') near(e.seconds, small(much), 1, `${day}, how many seconds it lasts`);
    else {
      const { size } = e.from(e.deepest);
      near(e.covered, 1 - leftOf(size, 1 + size - 2 * much), 0.004, `${day}, how much is covered`);
    }
  }
});

test('eclipses of the Moon too', () => {
  for (const [day, [time, part, whole]] of Object.entries(MOON)) {
    const e = eclipseOn(day);
    assert.equal(e?.type, whole ? 'total' : 'partial', day);
    near((e.peak - msOf(day, time)) / 1000, 0, 5, `${day}, the greatest moment in seconds from it`);
    near((e.part[1] - e.part[0]) / MIN, small(part), 2.5, `${day}, minutes in the shadow`);
    if (whole) near((e.whole[1] - e.whole[0]) / MIN, small(whole), 2, `${day}, minutes all the way in it`);
  }
});

test('the Moon’s shadow crosses the Earth within 8 km of where NASA’s tables have it, as wide and for as long', () => {
  for (const [day, [ahead, ...rows]] of Object.entries(PATHS)) {
    const track = eclipseOn(day).track(),
      edges = track.edges();
    for (const [time, lat, lon, wide, lasts] of rows) {
      const ms = Date.parse(`${day}T${time}Z`) + (ahead - 69.184) * 1000,
        at = track.at(ms),
        turned = lon - ((ahead - 69.184) * 360) / 86164, // by our clocks the Earth has turned a little further by then
        i = track.line.findIndex(p => p.ms > ms),
        what = `${day} at ${time}`;
      near(111.2 * Math.hypot(at.lat - lat, (at.lon - turned) * Math.cos((lat * Math.PI) / 180)), 0, 8, `${what}, km off`);
      near((edges[0][i].km + edges[1][i].km + edges[0][i - 1].km + edges[1][i - 1].km) / 2, wide, 4, `${what}, km wide`);
      near(eclipseOn(day).from(at).whole.seconds, lasts, 1, `${what}, seconds it lasts`);
    }
  }
});

test('a place sees what it should', () => {
  const e = eclipseOn('2027-08-02'),
    luxor = { lat: 25.7, lon: 32.65 },
    shanghai = { lat: 31.23, lon: 121.47 },
    seen = e.from(luxor);
  assert.ok(seen.up && !seen.rises && !seen.sets && seen.covered === 1);
  assert.ok(seen.start < seen.whole.start && seen.whole.start < seen.best && seen.best < seen.whole.end && seen.whole.end < seen.end);
  assert.equal(seen.coveredAt(seen.start - 1000), 0);
  assert.ok(seen.coveredAt(seen.whole.start - 2000) < 1 && seen.coveredAt(seen.whole.start + 500) === 1);
  assert.equal(e.from(shanghai), null); // the Sun has set there
  const partly = eclipseOn('2030-06-01').from(shanghai);
  assert.ok(partly.covered > 0.3 && partly.covered < 0.5 && !partly.whole);
  // The same from the Sun and the Moon in the sky, worked out in another way.
  for (const ms of [seen.start + 20 * MIN, seen.whole.start - 5000, seen.best, seen.end - 9 * MIN]) {
    const { left } = sunAndMoon(standing(luxor, ms).site, ms);
    near(1 - left, seen.coveredAt(ms), 0.002, 'how much is covered');
  }
});

test('the next eclipses come in order, without those that nobody would notice', () => {
  const next = eclipsesAfter(Date.parse('2026-12-23'), 9);
  assert.deepEqual(next.map(e => e.key), ['2027-02-06', '2027-08-02', '2028-01-12', '2028-01-26', '2028-07-06', '2028-07-22', '2028-12-31', '2029-01-14', '2029-06-12']);
  for (const e of next) assert.ok(e.span()[0] < e.peak && e.peak < e.span()[1]);
  for (const nothing of ['2027-08-03', '2027-02-20', '2027-13-45', 'today', '']) assert.equal(eclipseOn(nothing), null, nothing);
});

test('it gets dark under the shadow, and only there', () => {
  const siteOf = (place, ms) => standing(place, ms).site,
    { whole, start } = eclipseOn('2027-08-02').from({ lat: 25.7, lon: 32.65 }),
    look = (ms, place = { lat: 25.7, lon: 32.65 }) => skyLight(place, ms, siteOf);
  assert.equal(look(start - 90 * MIN), null);
  assert.ok(look(start + 20 * MIN).overhead > 0.9);
  const dark = look((whole.start + whole.end) / 2);
  assert.ok(dark.overhead < 0.01 && dark.around.every(light => light > 0.2 && light < 0.7), 'dark overhead, with light all around the horizon');
  assert.ok(look(whole.start, { lat: 41, lon: 29 }).overhead > 0.6, 'Istanbul stays light');
  // And the Moon needs a much longer exposure in the Earth's shadow.
  const red = eclipseOn('2026-03-03');
  assert.ok(moonExposure(red.peak) > 20 * moonExposure(red.peak - 5 * 60 * MIN));
});
