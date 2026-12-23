// Are things where they should be? Every expected value here comes from outside this project.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { C, planet, moon, earth, dayTurn, lookFrom, lightTrip } from '../site/js/astro.js';
import { DEG, add, angle, apply, len, sub, toSky } from '../site/js/math.js';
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
