// How high the night is: do the sums agree with an astronomy library, with the standard atmosphere and with those who run satellites, and is what the page says about it true?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  FLOORS, HOURS, LEAST, LOW, TIP, above, below, bentAt, clearAt, climbAt, dipAt, endsOf, frameFor, heightAt, heightOf, heightsOf, hoursOf, inShade, midnightAt, missing, nightOver, opposite, overEdge, paceOf,
  peekAt, readUmbra, rideTo, seenAt, shareOf, slowed, sunFixed, sunFrom, tall, umbraWhat, yearOf,
} from '../site/js/umbra.js';
import { LIGHT, PASSED, UMBRA } from '../site/js/about/umbra.js';
import { EARTH_R, ground, moon } from '../site/js/astro.js';
import { DEG, RAD, len } from '../site/js/math.js';
import { sunHeight } from '../site/js/place.js';
import { Body, Observer, SearchRiseSet } from '../site/js/vendor/astronomy.js';

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not ${b} ± ${by}`),
  DAY = 864e5,
  MIN = 6e4,
  NOW = Date.parse('2026-12-25T16:00:00Z'),
  CITIES = {
    Shanghai: { lat: 31.23, lon: 121.47 }, London: { lat: 51.51, lon: -0.13 }, Sydney: { lat: -33.87, lon: 151.21 }, Quito: { lat: -0.18, lon: -78.47 }, Mecca: { lat: 21.42, lon: 39.83 },
    Dubai: { lat: 25.2, lon: 55.27 }, Ushuaia: { lat: -54.8, lon: -68.3 }, 'New York': { lat: 40.71, lon: -74.01 }, Vancouver: { lat: 49.28, lon: -123.12 },
  }, // prettier-ignore
  TROMSO = { lat: 69.65, lon: 18.96 },
  DAYS = ['2026-12-25T12:00:00Z', '2027-03-20T12:00:00Z', '2027-06-21T12:00:00Z', '2027-09-05T12:00:00Z'].map(Date.parse),
  each = visit => Object.entries(CITIES).forEach(([name, place]) => DAYS.forEach(ms => visit(place, ms, `${name}, ${new Date(ms).toISOString().slice(0, 10)}`))),
  /** The year from now on, once for each place. */
  years = new Map(),
  year = place => years.get(place) ?? years.set(place, yearOf(place, NOW)).get(place);

test('sunset and sunrise come when an astronomy library says, on the ground and up on a tower', () => {
  each((place, ms, what) => {
    const night = nightOver(place, ms);
    for (const h of [0, 0.1, 0.31, 0.56, 0.828]) {
      const { from, to } = h ? above(place, night, h) : night,
        stand = new Observer(place.lat, place.lon, h * 1000),
        [set, rise] = [SearchRiseSet(Body.Sun, stand, -1, new Date(from - DAY / 8), 1, h * 1000), SearchRiseSet(Body.Sun, stand, 1, new Date(night.mid), 1, h * 1000)].map(t => t.date.getTime());
      near(from, set, 3e3, `${what}, ${h} km up, dark:`);
      near(to, rise, 3e3, `${what}, ${h} km up, light:`);
    }
  });
});

test('the air bends light as the standard atmosphere does', () => {
  // The US Standard Atmosphere of 1976: from which height on, how warm it is there, and by how much that changes with every km.
  const layers = [[0, 288.15, -6.5], [11, 216.65, 0], [20, 216.65, 1], [32, 228.65, 2.8], [47, 270.65, 0], [51, 270.65, -2.8], [71, 214.65, -2]],
    R = 6371,
    fall = 34.1632, // how quickly pressure falls, in K a km
    through = ([, warm, by], up) => (by ? (warm / (warm + by * up)) ** (fall / by) : Math.exp((-fall * up) / warm)),
    foot = [1];
  for (let i = 1; i < layers.length; i++) foot.push(foot[i - 1] * through(layers[i - 1], layers[i][0] - layers[i - 1][0]));
  const index = z => {
      if (z > 84) return 1;
      const up = (z * 6356.766) / (6356.766 + z),
        i = layers.findLastIndex(l => up >= l[0]),
        l = layers[i];
      return 1 + (2.77e-4 * foot[i] * through(l, up - l[0]) * 288.15) / (l[1] + l[2] * (up - l[0]));
    },
    reach = z => index(z) * (R + z), // stays the same along a ray, times the sine of its angle
    start = reach(0),
    heightFor = x => {
      let [a, b] = [0, 2e5];
      for (let i = 0; i < 60; i++) reach((a + b) / 2) < x ? (a = (a + b) / 2) : (b = (a + b) / 2);
      return a;
    };
  /** Follow a ray that touches the ground until it is `h` km up: how far below the horizontal it comes from there, and how much it has been bent since. */
  function follow(h) {
    const end = Math.acos(start / reach(h)),
      n = 1500;
    let bent = 0;
    for (let i = 0; i < n; i++) {
      const at = z => end * (z / n) ** 2,
        z = heightFor(start / Math.cos(at(i + 0.5)));
      if (z > 84) break;
      const lower = Math.max(0, z - 1e-3),
        q = ((R + z) * (index(z + 1e-3) - index(lower))) / (z + 1e-3 - lower);
      bent -= (q / (index(z) + q)) * (at(i + 1) - at(i));
    }
    return { below: end * DEG, bent: bent * DEG };
  }
  const out = follow(3000).bent;
  near(out * 60, 34, 1.5, 'on the way down to the ground, in minutes of arc:');
  for (const h of [0.1, 0.5, 0.828, 2, 5, 11, 41.4, 82, 424, 2000, 20200, 96100]) {
    const { below, bent } = follow(h);
    near(seenAt(h) + bentAt(h), below + bent + out, 0.04, `${h} km up:`); // the Sun moves by that in ten seconds
    near(seenAt(h), below, 0.035, `the edge of the Earth from ${h} km:`);
    assert.ok(seenAt(h) < dipAt(h), 'the air lifts the edge of the Earth');
  }
});

test('satellites are in the dark for as long as those say who run them', () => {
  /** How many minutes there is no ray at all, and how many a part of the Sun is hidden, for something that goes around over the equator in so many hours. */
  const hidden = (r, hours, ms) => {
    const n = 2400,
      span = Math.min(hours, 6) * 36e5,
      out = { dark: 0, part: 0 };
    for (let i = 0; i < n; i++) {
      const t = ms + (i / n - 0.5) * span,
        sun = sunFixed(t),
        [x, y] = sunFixed(ms),
        turn = Math.atan2(-y, -x) + (t - ms) * (((2 * Math.PI) / 36e5) * (1 / hours - 1 / 23.9345)), // counted along the ground, which turns too
        p = [r * Math.cos(turn), r * Math.sin(turn), 0],
        { over, half } = overEdge(p, sun);
      if (inShade(p, sun)) out.dark += span / n / MIN;
      if (over < half) out.part += span / n / MIN;
    }
    return out;
  };
  const tv = hidden(42164.2, 23.9345, Date.parse('2027-03-20T20:25:00Z'));
  near(tv.part, 72, 1, 'TV satellites, in minutes:'); // NOAA: "up to 72 minutes"
  assert.ok(tv.dark < tv.part && tv.dark > 50, tv.dark);
  for (const day of ['2027-06-21T12:00:00Z', '2026-12-21T12:00:00Z', '2027-02-10T12:00:00Z']) assert.equal(hidden(42164.2, 23.9345, Date.parse(day)).part, 0, day); // only in the weeks around March 20 and September 23
  assert.ok(hidden(42164.2, 23.9345, Date.parse('2027-09-23T07:00:00Z')).part > 70);
  const gps = hidden(26560, 11.967, Date.parse('2027-03-20T20:25:00Z'));
  assert.ok(gps.dark > 45 && gps.dark < 60 && gps.part < 62, `${gps.dark} ${gps.part}`); // "up to an hour at a time"
});

test('the shadow as a whole', () => {
  for (const ms of DAYS) {
    const under = opposite(ms),
      high = heightAt(under, ms);
    near(sunHeight(under, ms), -90, 0.3);
    assert.ok(high > 24e4 && high < 26e4, high); // "only the first 250,000 km or so are really dark"
    near(peekAt(under, ms), 1.38e6, 3.5e4, 'the cone:'); // "1.4 million km long"
    assert.equal(clearAt(under, ms), Infinity);
    assert.ok(high < TIP);
  }
  // The Moon is always farther away than the dark part. Studies of its eclipses have a ray that touches the ground miss the middle by about 7,800 km there.
  for (let i = 0; i < 400; i++) assert.ok(len(moon(NOW + i * DAY)) > 35e4);
  near(Math.tan(bentAt(384400) * RAD) * 384400, 7800, 300);
});

test('below the edge it is night, and above it day', () => {
  each((place, ms, what) => {
    for (const t of [ms, ms + DAY / 4, ms + DAY / 2, ms + (DAY * 3) / 4]) {
      const sun = sunFixed(t),
        high = heightAt(place, t, sun),
        dark = h => missing(ground(place.lat, place.lon, h), sun, h) < 0;
      if (!high) {
        assert.ok(!dark(0.002) && !dark(500) && !dark(4e4), what);
        assert.ok(sunHeight(place, t) > -1.1, what);
        continue;
      }
      for (const k of [0.02, 0.3, 0.7, 0.98]) assert.ok(dark(high * k), `${what}: ${high * k} of ${high}`);
      for (const k of [1.02, 1.5, 4, 30]) assert.ok(!dark(high * k), `${what}: ${high * k} of ${high}`);
      for (const h of [300, 550, 2000, 20200, 35786]) if (Math.abs(h / high - 1) > 0.02) assert.equal(inShade(ground(place.lat, place.lon, h), sun), h < high, `${what}: a satellite ${h} km up`);
      assert.ok(sunHeight(place, t) < -0.5, what);
      assert.ok(high < peekAt(place, t, sun) && peekAt(place, t, sun) < clearAt(place, t, sun), what);
    }
  });
});

test('one night: when it is on, how high it gets, and what is up there', () => {
  each((place, ms, what) => {
    const night = nightOver(place, ms);
    assert.ok(night.from < night.mid && night.mid < night.to && night.to > ms && night.from < ms + DAY, what);
    // At any hour of the day, it is the one that is on, or the very next
    for (let t = night.from - DAY + 6e4; t < night.to; t += 2.7 * 36e5) if (t > nightOver(place, night.from - DAY / 2).from - 1) near(nightOver(place, t).mid, t > night.to - DAY ? night.mid : night.mid - DAY, 4e5, `${what}, asked at ${new Date(t).toISOString()}`);
    assert.ok(!night.always && night.to - night.from > 5 * 36e5, what);
    for (const t of [-3, -1, 1, 3]) assert.ok(heightAt(place, night.mid + t * 36e5) <= night.high * 1.0001, `${what}: higher at another hour`);
    assert.ok(climbAt(place, night.mid - 36e5) > 0 && climbAt(place, night.mid + 36e5) < 0, what);
    // The higher up, the later it gets dark, and the earlier light
    const hours = hoursOf(place, night).filter(h => h.from);
    for (let i = 1; i < hours.length; i++) assert.ok(hours[i].from > hours[i - 1].from && hours[i].to < hours[i - 1].to, `${what}: ${hours[i].key}`);
    for (const { h, from, to } of hours) assert.ok(from > night.from && to < night.to && h < night.high, what);
    for (const { from, h } of hoursOf(place, night)) assert.equal(from === null, h >= night.high, what);
    near(midnightAt(place, night.mid + 5 * 36e5), night.mid, 90e3, `${what}: midnight`);
  });
  // The space station stays in the light all night over London in June, and hardly ever does over Quito
  assert.equal(above(CITIES.London, nightOver(CITIES.London, Date.parse('2027-06-21T12:00:00Z')), 424), null);
  assert.ok(above(CITIES.London, nightOver(CITIES.London, NOW), 424));
  for (const { high } of year(CITIES.Quito)) assert.ok(high > 8000);
});

test('where the Sun stays down or up for weeks', () => {
  const winter = nightOver(TROMSO, NOW);
  assert.ok(winter.always && winter.high > 2000);
  near(winter.to - winter.from, DAY, 1);
  near(heightAt(TROMSO, winter.mid + DAY / 2), 4, 1.5, 'even at noon the light is some km up:');
  assert.equal(nightOver(TROMSO, Date.parse('2027-06-21T12:00:00Z')), null);
  const { without, lowest, highest } = endsOf(year(TROMSO));
  near(without, 69, 3);
  assert.ok(lowest.high < 1 && highest.high > 2200, `${lowest.high} ${highest.high}`);
  near(endsOf(yearOf({ lat: -90, lon: 0 }, NOW)).without, 182, 8);
});

test('the lowest and the highest night of a year', () => {
  const day = ms => (ms - Date.UTC(new Date(ms).getUTCFullYear(), 0, 1)) / DAY,
    [june, december] = [172, 355];
  for (const [name, place] of Object.entries(CITIES)) {
    const { lowest, highest, without } = endsOf(year(place));
    assert.equal(without, 0, name);
    if (Math.abs(place.lat) < 24) continue;
    near(day(lowest.ms), place.lat > 0 ? june : december, 3, name);
    near(day(highest.ms), place.lat > 0 ? december : june, 3, name);
  }
  // In the tropics the highest ones are those when the Sun is right below, twice a year
  for (const [name, place] of [['Quito', CITIES.Quito], ['Mecca', CITIES.Mecca], ['Darwin', { lat: -12.46, lon: 130.84 }]]) {
    const high = year(place).filter(n => n.high > 192200);
    assert.ok(high.length >= 4 && high.length < 25, `${name}: ${high.length} nights that go more than halfway to the Moon`);
    for (const { ms } of high) near(sunHeight(place, ms), -90, 1.6, name);
    let times = 1;
    for (let i = 1; i < high.length; i++) if (high[i].ms - high[i - 1].ms > 20 * DAY) times++;
    assert.equal(times, 2, name);
  }
  // "Nights this high only come in and near the tropics, for a few weeks a year"
  const quarter = lat => yearOf({ lat, lon: 0 }, NOW).filter(n => n.high > 96100).length;
  for (const lat of [0, 12, -20, 23]) assert.ok(quarter(lat) > 20 && quarter(lat) < 75, `${lat}: ${quarter(lat)}`);
  for (const lat of [28, 35, -45]) assert.equal(quarter(lat), 0, lat);
});

test('the light goes from red to white', () => {
  each((place, ms, what) => {
    const { mid, high, clear } = nightOver(place, ms),
      sun = sunFixed(mid),
      light = h => {
        const { over, half } = overEdge(ground(place.lat, place.lon, h), sun);
        return sunFrom(h, dipAt(h) - over, half);
      };
    assert.ok(light(high * 0.985).light[0] < 1e-9, `${what}: light in the night`);
    const { light: [r, g, b], down } = light(high * 1.015); // prettier-ignore
    assert.ok(r > 1e-7 && r > 15 * g && g > b, `${what}: ${r} ${g} ${b}`);
    near(down, seenAt(high * 1.015), 0.1, `${what}: along the edge of the Earth`);
    let last = r;
    for (let k = 1.05; k < 3; k *= 1.15) {
      const now = light(high * k).light[0];
      assert.ok(now >= last * 0.995, `${what}: ${now} after ${last}`);
      last = now;
    }
    if (Number.isFinite(clear)) for (const v of light(clear * 1.3).light) assert.ok(v > 0.93, `${what}: ${v}`);
  });
});

test('the ride goes up all the time, slows down for the sunrise, and ends', () => {
  const nights = [...Object.values(CITIES).flatMap(place => DAYS.map(ms => nightOver(place, ms))), { high: 0.6, clear: 2.1 }, { high: 22, clear: 45 }, { high: 25e4, clear: Infinity }];
  for (const { high, clear } of nights) {
    const way = rideTo(high, clear);
    near(way.at(0), LOW, 1e-9);
    near(way.at(way.seconds) / way.end, 1, 1e-6);
    assert.ok(way.end > high && way.end < TIP && way.seconds > 9 && way.seconds < 48, `${high}: ${way.seconds} s`);
    let last = 0;
    for (let i = 0; i <= 200; i++) {
      const h = way.at((way.seconds * i) / 200);
      assert.ok(h >= last, `${high}: back down at ${i}`);
      last = h;
      near(heightOf(shareOf(h, way.end), way.end) / h, 1, 1e-9);
    }
    for (const share of [0.2, 0.5, 0.8]) near(way.when(way.at(way.seconds * share)), way.seconds * share, 0.01);
    if (high > 100 && Number.isFinite(clear)) near(way.when(clear) - way.when(high), 7, 1, `${high}:`);
  }
});

test('the film of a night shows all of it, and the camera can follow', () => {
  each((place, ms, what) => {
    const night = nightOver(place, ms),
      { seconds, rate } = paceOf(place, night);
    let t = night.from,
      last = frameFor(heightAt(place, t)).dist,
      n = 0;
    for (; t < night.to && n < 3000; n++) {
      t += rate(t) * 50;
      const { dist } = frameFor(heightAt(place, Math.min(t, night.to)));
      assert.ok(Math.abs(Math.log(dist / last)) < 0.12, `${what}: from ${last} to ${dist}`);
      last = dist;
    }
    near(n / 20, seconds, 0.5, what);
    assert.ok(seconds >= 24 && seconds < 40, `${what}: ${seconds}`);
  });
  for (const high of [0, 200, 1300, 33e3, 25e4]) {
    const { mid, dist, top } = frameFor(high);
    assert.ok(top > high * 1.2 && dist > top / 2 && mid < top && mid > -EARTH_R, high);
  }
});

test('what the texts say', () => {
  for (const { key, h, name } of FLOORS) {
    assert.ok(PASSED[key]?.line && PASSED[key].text && name.length <= 34, key);
    assert.ok(tall(h).length < 11, key);
  }
  assert.deepEqual(FLOORS.map(f => f.h), FLOORS.map(f => f.h).sort((a, b) => a - b)); // prettier-ignore
  assert.ok(HOURS.every(key => FLOORS.some(f => f.key === key)) && PASSED.start.line && LEAST > LOW);
  const { text, why, tropics, highest, whole, satellites, satellitesDark, satellitesLit, goesOut, see, how, from } = UMBRA;
  for (const say of [...text, why, tropics, ...whole, goesOut, ...see, ...how, ...Object.values(LIGHT), ...Object.values(PASSED).flatMap(p => [p.line, p.text])].filter(Boolean)) {
    assert.match(say, /^[\p{Lu}\d“].*[.”]$/u);
    assert.ok(!/[—'"]/.test(say), say);
  }
  for (const say of [highest, satellites, satellitesDark, satellitesLit]) assert.match(say, /^\{when\}.*\.$/);
  for (const [url, name, note] of from) assert.ok(url.startsWith('https://') && name.length < 40 && note.length < 20, name);

  const { Shanghai, London, Vancouver, Quito } = CITIES,
    list = JSON.parse(readFileSync(new URL('../site/data/satellites.json', import.meta.url)));
  // "Most satellites fly lower than this. On a summer night over London or Vancouver, those overhead have sunlight even at midnight."
  const heights = heightsOf(list.n);
  assert.ok(below(heights, 2000) / heights.length > 0.85);
  assert.equal(below(heights, 0), 0);
  assert.equal(below(heights, 1e7), heights.length);
  const high = below(heights, 2000) - below(heights, 256);
  for (const place of [London, Vancouver]) assert.ok(endsOf(year(place)).lowest.high < 256 && high / below(heights, 2000) > 0.95, `${high}`);
  // "If it only gets through 5 km up, a night in late December over Shanghai is 7 percent higher."
  {
    const { mid, high } = nightOver(Shanghai, NOW),
      sun = sunFixed(mid),
      through = (h, z) => {
        const { over, half } = overEdge(ground(Shanghai.lat, Shanghai.lon, h), sun);
        return over + half + 2 * (34 / 60) * Math.exp(-z / 8) + Math.acos(((EARTH_R + z) * slowed(z)) / ((EARTH_R + h) * slowed(h))) * DEG - dipAt(h) >= 0;
      },
      first = z => {
        let [a, b] = [1e3, 1e6];
        for (let i = 0; i < 50; i++) through((a + b) / 2, z) ? (b = (a + b) / 2) : (a = (a + b) / 2);
        return b;
      };
    near(first(0) / high, 1, 1e-4);
    near(first(5) / high, 1.07, 0.005);
  }
  // "Stand up: it is back, and sets again about ten seconds later." From eyes that lie on the sand to eyes that stand
  for (const place of [Quito, Shanghai, CITIES['New York'], London])
    for (const ms of DAYS) {
      const night = nightOver(place, ms),
        [lying, standing] = [0.0003, 0.0017].map(h => above(place, night, h).from);
      assert.ok(standing - lying > 6e3 && standing - lying < 15e3, `${(standing - lying) / 1000} s`);
    }
  // "Low in the east a dark blue band comes up": ten to twenty minutes after sunset the shadow is still low
  // "You would weigh a quarter on it of what you weigh at home"
  const radius = FLOORS.find(f => f.key === 'radius').h;
  near((6371 / (6371 + radius)) ** 2, 0.25, 1e-9);
  // The Moon is 384,400 km away on average
  for (const [key, share] of [['quarter', 4], ['half', 2]]) near(FLOORS.find(f => f.key === key).h, 384400 / share, 1);
});

test('addresses', () => {
  for (const what of ['', 'lowest', 'highest', 'ride', 'lowest/ride', 'highest/ride/36000km', 'ride/0.8km', 'ride/424km']) assert.equal(umbraWhat(readUmbra(what)), what);
  assert.deepEqual(readUmbra(), { which: 'now', ride: false, at: null });
  assert.equal(readUmbra('ride/99999999km').at, TIP);
  assert.equal(readUmbra('ride/0km').at, LOW);
  for (const wrong of ['up', '424km', 'ride/km', 'ride/-3km', 'lowest/there', 'toString', 'constructor']) assert.equal(readUmbra(wrong), null, wrong);
});
