// Are things where they should be? Every expected value here comes from outside this project.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { C, planet, moon, earth, dayTurn, lookFrom, lightTrip } from '../site/js/astro.js';
import { DEG, add, angle, apply, len, sub, toSky } from '../site/js/math.js';
import { sunOver, daylight, nextSunrise } from '../site/js/daylight.js';
import { packOrbits } from '../site/js/orbits.js';
import { load, where, passes } from '../site/js/sky.worker.js';
import { tileSquare, tilePoint, tilesIn, photoPoint } from '../site/js/gl/tiles.js';

const real = JSON.parse(readFileSync(new URL('reference.json', import.meta.url)));
const dates = real.dates.map(Date.parse);
const TORONTO = { lat: 43.6532, lon: -79.3832 };

test('planets are where JPL says, to a fiftieth of a degree', () => {
  for (const [key, spots] of Object.entries(real.vectors))
    spots.forEach((expected, i) => {
      const ours = key === 'moon' ? moon(dates[i]) : planet(key, dates[i]);
      assert.ok(angle(ours, expected) * DEG < 0.02, `${key} is off by ${angle(ours, expected) * DEG}°`);
      assert.ok(Math.abs(len(ours) / len(expected) - 1) < 5e-4, `${key} is at the wrong distance`);
    });
});

test('from Toronto, they stand where JPL says in the sky', () => {
  for (const [key, spots] of Object.entries(real.look))
    spots.forEach(([az, el], i) => {
      const at = key === 'moon' ? moon : ms => planet(key, ms),
        ms = dates[i],
        seen = at(ms - lightTrip(at, earth(ms), ms) * 1000), // we see it where it was when its light set out
        look = lookFrom(TORONTO, seen, ms);
      const turn = (((look.az - az + 540) % 360) - 180) * Math.cos(el / DEG);
      assert.ok(
        Math.hypot(turn, look.el - el) < 0.05,
        `${key}: ${look.az}, ${look.el} instead of ${az}, ${el}`,
      );
    });
});

test('light takes the right time to reach us', () => {
  const ms = dates[1],
    trip = lightTrip(t => planet('jupiter', t), earth(ms), ms);
  assert.ok(Math.abs(trip - len(sub(real.vectors.jupiter[1], real.vectors.earth[1])) / C) < 1);
});

test('the Sun stood over the Apollo crews as high as NASA says when they landed', () => {
  // https://www.nasa.gov/wp-content/uploads/static/history/SP-4029/Apollo_18-27_LM_Lunar_Landing.htm. Apollo 16 is missing, because the
  // table has what was planned for it, and it landed six hours late.
  for (const [mission, lat, lon, landed, height] of [
    [11, 0.67408, 23.47297, '1969-07-20T20:17:39Z', 10.8],
    [12, -3.01239, -23.42157, '1969-11-19T06:54:36Z', 5.1],
    [14, -3.6453, -17.47136, '1971-02-05T09:18:13Z', 10.3],
    [15, 26.13222, 3.63386, '1971-07-30T22:16:29Z', 12.2],
    [17, 20.1908, 30.77168, '1972-12-11T19:54:58Z', 13],
  ]) {
    const ours = sunOver('moon', { lat, lon }, Date.parse(landed));
    assert.ok(Math.abs(ours - height) < 0.35, `Apollo ${mission}: ${ours}`);
  }
});

test('it finds daylight and the next sunrise on other worlds', () => {
  const now = Date.parse('2026-12-23T03:00Z');
  for (const [world, lat, lon] of [
    ['moon', -43.3, -11.2],
    ['moon', -89.67, 129.8],
    ['mars', -5.4, 137.8],
    ['mars', 87.3, 55],
    ['mercury', 85.8, 62.9],
    ['pluto', 19.5, 178.7],
    ['earth', 65, -20],
  ]) {
    const place = { lat, lon },
      day = daylight(world, place, now),
      rise = nextSunrise(world, place, now);
    assert.ok(day !== null && sunOver(world, place, day) >= 0.99, `${world} ${lat}`);
    if (rise === null) continue;
    assert.ok(rise > now && Math.abs(sunOver(world, place, rise)) < 0.05, `${world} ${lat}`);
    assert.ok(sunOver(world, place, rise + 1e6) > sunOver(world, place, rise - 1e6), `${world} ${lat}`);
  }
  assert.equal(daylight('pluto', { lat: -60, lon: 0 }, now), null); // its winter takes decades
});

/** Write the test orbits the way CelesTrak does, so this covers reading its table too. */
function asCSV(list) {
  const columns = Object.keys(list[0]).filter(k => k !== 'expected'),
    cell = x => (/[",]/.test(x) ? `"${String(x).replaceAll('"', '""')}"` : x);
  return [columns, ...list.map(s => columns.map(c => cell(s[c])))].map(row => row.join(',')).join('\r\n');
}
test('satellites follow the official SGP4 results', () => {
  const orbits = packOrbits(asCSV(real.satellites));
  assert.equal(orbits.name[0], 'TEST 5, "QUOTED"');
  load(orbits);
  real.satellites.forEach((s, i) => {
    const epoch = Date.parse(orbits.epoch0) + orbits.epoch[i] * 864e5;
    for (const [minutes, ...expected] of s.expected) {
      const off = len(sub(where(i, epoch + minutes * 6e4), expected));
      assert.ok(off < 0.1, `${s.OBJECT_NAME} is ${off} km off after ${minutes} minutes`);
    }
  });
});

test('from Toronto, the Space Station is where Skyfield says', () => {
  load(packOrbits(asCSV([real.station.orbit])));
  for (const [time, az, el, km] of real.station.look) {
    const ms = Date.parse(time),
      look = lookFrom(TORONTO, add(earth(ms), apply(dayTurn(ms), where(0, ms))), ms),
      turn = (((look.az - az + 540) % 360) - 180) * Math.cos(el / DEG);
    assert.ok(Math.hypot(turn, look.el - el) < 0.05, `${time}: ${look.az}, ${look.el} instead of ${az}, ${el}`);
    assert.ok(Math.abs(look.km - km) < 1);
  }
});

test('ten days of passes match Skyfield, and only the ones you could really see are offered', () => {
  load(packOrbits(asCSV([real.station.orbit])));
  const expected = real.station.passes,
    found = passes(0, TORONTO, Date.parse('2026-12-23T05:00Z'), 10);
  const shown = expected.slice(0, 12); // no more than twelve at a time
  assert.equal(found.length, shown.length);
  shown.forEach(([start, , end, height, bearing], i) => {
    const p = found[i];
    assert.ok(
      Math.abs(p.start.ms - Date.parse(start)) < 15e3,
      `starts ${new Date(p.start.ms).toISOString()}, not ${start}`,
    );
    assert.ok(
      Math.abs(p.end.ms - Date.parse(end)) < 15e3,
      `ends ${new Date(p.end.ms).toISOString()}, not ${end}`,
    );
    assert.ok(Math.abs(p.top.el - height) < 2, `rises to ${p.top.el}, not ${height}`);
    assert.ok(Math.abs(((p.start.az - bearing + 540) % 360) - 180) < 4);
    assert.ok(p.path[0][2] < 1 && p.path.at(-1)[2] < 1, 'the path we draw runs from horizon to horizon');
  });
});

test('sky photographs are cut the way HEALPix says', () => {
  for (const [order, tile, ra, dec] of real.healpix) {
    const ours = toSky(tilePoint(tileSquare(order, tile), 0.5, 0.5)),
      across = (((ours.ra - ra + 540) % 360) - 180) * Math.cos(dec / DEG);
    assert.ok(Math.hypot(across, ours.dec - dec) < 1e-3, `tile ${tile} of order ${order}`);
  }
});

test('the tiles for a view cover its middle', () => {
  for (const [order, tile] of real.healpix.filter(h => h[0] >= 3)) {
    const middle = tilePoint(tileSquare(order, tile), 0.5, 0.5);
    assert.equal(tilesIn(order, middle, 0.001)[0].pix, tile);
  }
});

test('a telescope photo is pinned the right way up', () => {
  const photo = { ra: 10, dec: 20, rot: 0, rx: 0.5, ry: 0.5, sw: 1, sh: 1 },
    at = (u, v) => toSky(photoPoint(photo, u, v));
  assert.ok(Math.abs(at(0.5, 0.5).ra - 10) < 1e-9 && Math.abs(at(0.5, 0.5).dec - 20) < 1e-9);
  assert.ok(at(0.5, 0).dec > 20.49, 'north is up');
  assert.ok(at(0, 0.5).ra > 10.5, 'east is to the left, as it is when you look up');
});
