// The Earth's magnetic field: is it that of the official model, and do its lines end where other programs say?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { follow } from '../site/js/magnet.js';
import { ground } from '../site/js/astro.js';
import { magneticLatitude } from '../site/js/place.js';
import { DEG, dot, len, sub, unit } from '../site/js/math.js';

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not ${b} ± ${by}`),
  data = name => JSON.parse(readFileSync(new URL(`../site/data/${name}.json`, import.meta.url), 'utf8')),
  ms = Date.UTC(2027, 0, 1),
  // The field on the ground on January 1, 2027, in nanoteslas to the east, to the north and up, from ppigrf 2.2.0 (IGRF-14). Then the magnetic latitude 110 km up, and where the
  // line comes down again to that height, from aacgmv2 2.7.1
  PLACES = {
    Shanghai: [31.23, 121.47, -3800.1, 33063.2, -36246.6, 26.63, -16.81, 122.5],
    London: [51.51, -0.13, 421.8, 19555.6, -45068.9, 47.71, -42.77, 15.36],
    Tromsø: [69.65, 18.96, 2122.1, 10581.9, -52818.8, 67.27, -62.6, 61.37],
    Sydney: [-33.87, 151.21, 5461.3, 24008.6, 51354.5, -43.72, 49.55, 158.69],
    'New York': [40.71, -74.01, -4535.1, 20546.9, -46165.6, 48.87, -62.08, -69.94],
    'Buenos Aires': [-34.6, -58.38, -3015.2, 16605.4, 14900.2, -27.01, 18.93, -68.91],
    Tokyo: [35.68, 139.69, -4203.3, 30123.2, -35683.2, 29.8, -19.76, 138.99],
    'Cape Town': [-33.92, 18.42, -4838.7, 9575.1, 22547.5, -42.2, 46.86, 9.62],
    Fairbanks: [64.84, -147.72, 3227.6, 12312.2, -54652, 65.18, -58.5, 172.19],
    Quito: [-0.18, -78.47, -2367.3, 26395.6, -9584, 12.85, -22.03, -77.31],
  };

test('the field is that of the official model, IGRF-14', () => {
  for (const [name, [lat, lon, east, north, up]] of Object.entries(PLACES)) {
    const { strength, dip, turned } = follow({ lat, lon }, { ms });
    near(strength, Math.hypot(east, north, up), 0.5, `${name}, strength:`);
    near(dip, Math.atan2(-up, Math.hypot(east, north)) * DEG, 0.002, `${name}, how steep:`);
    near(turned, Math.atan2(east, north) * DEG, 0.002, `${name}, how far a compass is off:`);
  }
  // It drifts: Shanghai's changes by 0.05 to 0.1 degrees a year
  const drift = follow({ lat: 31.23, lon: 121.47 }, { ms: Date.UTC(2029, 0, 1) }).turned - follow({ lat: 31.23, lon: 121.47 }, { ms: Date.UTC(2027, 0, 1) }).turned;
  assert.ok(Math.abs(drift) > 0.05 && Math.abs(drift) < 0.3, `${drift}`);
});

test('a line comes down again where it does by AACGM, the coordinates that studies of auroras use', () => {
  for (const [name, [lat, lon, , , , , to, on]] of Object.entries(PLACES)) {
    const { twin } = follow({ lat, lon }, { ms }),
      off = Math.acos(Math.min(1, dot(unit(ground(twin.lat, twin.lon)), unit(ground(to, on))))) * DEG;
    assert.ok(off < 0.12, `${name}: ${twin.lat}, ${twin.lon} is ${off} degrees off`);
    near(twin.high, 110, 0.5, name);
  }
  // And there and back again
  const there = follow({ lat: 51.51, lon: -0.13 }, { ms }).twin,
    back = follow(there, { ms }).twin;
  near(back.lat, 51.51, 0.05);
  near(back.lon, -0.13, 0.05);
});

test('a line runs along the field, without a kink and without a hole', () => {
  for (const [name, [lat, lon]] of Object.entries(PLACES)) {
    const { path, top, dip } = follow({ lat, lon }, { ms }),
      at = ground(lat, lon, 110),
      highest = Math.max(...path.map(len));
    near(len(sub(path[0], at)), 0, 0.01, `${name} begins over the place:`);
    near(highest - 6371.2, top, 1, `${name}, the top:`);
    // It leaves the ground as steeply as the field goes into it. Between here and 110 km up, that changes a little
    near(Math.asin(dot(unit(sub(path[1], path[0])), unit(at))) * DEG, Math.abs(dip), 3, `${name}, how steeply it leaves:`);
    for (let i = 1; i < path.length - 1; i++) {
      const [a, b] = [sub(path[i], path[i - 1]), sub(path[i + 1], path[i])];
      assert.ok(len(b) < 0.03 * len(path[i]), `${name}: a hole of ${len(b)} km`);
      assert.ok(i > path.length - 3 || dot(unit(a), unit(b)) > 0.99, `${name}: a kink at ${i}`);
    }
  }
});

test('between 35 and 60 degrees the latitude agrees with that of the rest of the site, and close to the poles nothing breaks', () => {
  const grid = data('magnetic');
  let most = 0,
    n = 0;
  for (let lat = -80; lat <= 80; lat += 8)
    for (let lon = -180; lon < 180; lon += 24) {
      const here = follow({ lat, lon }, { ms }).lat,
        there = magneticLatitude(grid, lat, lon);
      if (Math.abs(there) < 35 || Math.abs(there) > 60) continue;
      most = Math.max(most, Math.abs(here - there));
      n++;
    }
  assert.ok(n > 60 && most < 1.3, `${n} places, up to ${most} degrees off`);
  for (const [lat, lon, side] of [[-90, 0, -1], [-89.99, 0, -1], [90, 0, 1], [86.5, -164, 1], [-75, 123, -1]]) {
    const { twin, dip, turned, lat: own, path, top } = follow({ lat, lon }, { ms }); // prettier-ignore
    assert.equal(twin, null, 'these go out farther than the Earth’s field is the one that counts');
    assert.ok([dip, turned, own, top].every(Number.isFinite) && path.flat().every(Number.isFinite));
    assert.ok(Math.sign(own) === side && Math.abs(own) > 70 && Math.abs(own) < 90, `${lat}, ${lon}: ${own}`);
  }
});

test('the table for the picture of the whole Earth holds the same latitudes', () => {
  const rows = data('shells');
  assert.equal(rows.length, 37);
  assert.ok(rows.every(row => row.length === 37 && row.every(Number.isFinite) && row[0] === row[36]));
  for (const [lat, lon] of [[30, 120], [50, 0], [-35, 150], [-35, -60], [65, -150], [0, 0], [-5, -80]]) // prettier-ignore
    near(rows[(lat + 90) / 5][(lon + 180) / 10], follow({ lat, lon }, { ms }).lat, 0.06, `${lat}, ${lon}:`);
});
