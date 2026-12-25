// What phones write into their photos about where they were, which way they looked and how they were held.
import test from 'node:test';
import assert from 'node:assert/strict';
import { momentIn, standOf, takenAt } from '../site/js/exif.js';
import { turnOf } from '../site/js/street.js';

/**
 * Such a file by hand. `place` and `pull` are written the way that iPhones do: the place in a list of its own, and which way their weight pulled in another one that belongs to
 * Apple, always with the high byte first, with places counted from its own beginning.
 */
function photo({ little = false, place, pull, maker = 'Apple iOS' }) {
  const v = new DataView(new ArrayBuffer(1200)),
    from = 20 + 6,
    text = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0))),
    list = (at, base, entries, little) => {
      v.setUint16(base + at, entries.length, little);
      entries.forEach(([tag, kind, many, value], k) => {
        const o = base + at + 2 + 12 * k;
        v.setUint16(o, tag, little);
        v.setUint16(o + 2, kind, little);
        v.setUint32(o + 4, many, little);
        if (typeof value === 'string') text(o + 8, value);
        else v.setUint32(o + 8, value, little);
      });
    },
    parts = (at, all, little) =>
      all.forEach((q, i) => {
        v.setInt32(at + 8 * i, Math.round(q * 10000), little);
        v.setInt32(at + 8 * i + 4, 10000, little);
      });
  text(20, 'Exif');
  text(from, little ? 'II' : 'MM');
  v.setUint16(from + 2, 42, little);
  v.setUint32(from + 4, 8, little);
  list(8, from, [[0x8769, 4, 1, 60], ...(place ? [[0x8825, 4, 1, 120]] : [])], little);
  list(60, from, pull ? [[0x927c, 7, 300, 500]] : [], little);
  if (place) {
    const { lat, lon, az, north = 'T' } = place,
      split = q => [Math.floor(Math.abs(q)), Math.floor((Math.abs(q) * 60) % 60), (Math.abs(q) * 3600) % 60];
    list(120, from, [[1, 2, 2, lat < 0 ? 'S' : 'N'], [2, 5, 3, 300], [3, 2, 2, lon < 0 ? 'W' : 'E'], [4, 5, 3, 330], ...(az === undefined ? [] : [[16, 2, 2, north], [17, 5, 1, 360]])], little);
    parts(from + 300, split(lat), little);
    parts(from + 330, split(lon), little);
    if (az !== undefined) parts(from + 360, [az], little);
  }
  if (pull) {
    text(from + 500, maker);
    text(from + 512, 'MM');
    list(14, from + 500, [[1, 9, 1, 14], [8, 10, 3, 100]], false);
    parts(from + 600, pull, false);
  }
  return v.buffer;
}
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not ${b}`);

test('where it was and which way it looked, in either order of the bytes', () => {
  for (const little of [true, false])
    for (const [lat, lon] of [[31.242, 121.4865], [-33.8568, 151.2153], [40.7484, -73.9857]]) {
      const stand = standOf(photo({ little, place: { lat, lon, az: 251.5 } }));
      near(stand.lat, lat, 1e-6);
      near(stand.lon, lon, 1e-6);
      near(stand.az, 251.5, 1e-9);
      assert.equal(stand.magnetic, false);
      assert.equal(stand.alt, undefined);
    }
  assert.equal(standOf(photo({ place: { lat: 1, lon: 2, az: 10, north: 'M' } })).magnetic, true);
  assert.equal(standOf(photo({ place: { lat: 1, lon: 2 } })).az, undefined);
  assert.deepEqual(standOf(photo({ place: { lat: 0, lon: 0 } })), {}, 'a phone that doesn’t know where it is writes zeros');
});

test('how it was held, whichever way up', () => {
  // What they keep is how the hand pushes them up. As one looks at the screen, x goes to the left, y to the foot, and z into it, so standing upright that is one g along −y.
  assert.deepEqual(standOf(photo({ pull: [0, -1, 0] })), { alt: 0, roll: 0 });
  const LEVEL = { east: [1, 0, 0], north: [0, 1, 0], up: [0, 0, 1] };
  for (const roll of [-30, -4, 0, 12, 40])
    for (const alt of [-20, 0, 15, 55])
      for (const quarter of [0, 90, 180, 270]) {
        // The axes of a picture go to the right, up, and out of the screen: just the other way around.
        const pull = turnOf({ az: 40, alt, roll: roll + quarter }, LEVEL).map(axis => -1.004 * axis[2]),
          stand = standOf(photo({ pull }));
        near(stand.alt, alt, 0.1, `held ${roll + quarter}, looking ${alt} up:`);
        near(stand.roll, roll, 0.1, `held ${roll + quarter}, looking ${alt} up:`);
      }
  assert.equal(standOf(photo({ pull: [0.01, 0.02, -1] })).roll, undefined, 'looking straight down, there is no telling');
  assert.equal(standOf(photo({ pull: [2, -3, 0.4] })).alt, undefined, 'somebody shook it');
  assert.deepEqual(standOf(photo({ pull: [0, -1, 0], maker: 'Nikon' })), {}, 'the notes of another maker mean something else');
  assert.deepEqual(standOf(photo({}).slice(0, 60)), {}, 'a file that ends too early');
});

test('an hour on the clock of another city, also around the days on which it changes', () => {
  const at = (tz, ...said) => new Date(momentIn(tz, Date.UTC(...said))).toISOString();
  assert.equal(at('Asia/Shanghai', 2018, 3, 21, 21, 28), '2018-04-21T13:28:00.000Z');
  assert.equal(at('America/New_York', 2026, 0, 5, 18, 0), '2026-01-05T23:00:00.000Z');
  assert.equal(at('America/New_York', 2026, 6, 5, 18, 0), '2026-07-05T22:00:00.000Z');
  assert.equal(at('Europe/London', 2026, 2, 29, 0, 30), '2026-03-29T00:30:00.000Z');
  assert.equal(at('Europe/London', 2026, 2, 29, 2, 30), '2026-03-29T01:30:00.000Z');
  assert.equal(at('Asia/Kathmandu', 2026, 5, 1, 0, 10), '2026-05-31T18:25:00.000Z');
  assert.equal(takenAt({ taken: '2018:04:21 21:28:00' }, 'Asia/Shanghai'), Date.UTC(2018, 3, 21, 13, 28));
  assert.equal(takenAt({ taken: '2018:04:21 21:28:00', zone: '+08:00' }, 'Europe/London'), Date.UTC(2018, 3, 21, 13, 28), 'what the file says counts more');
});
