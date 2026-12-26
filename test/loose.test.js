import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CALM, DAY, HOUR, MIN, PULLS, TO_MOON, WAYS, WEIGHT, YEAR,
  airAt, farthest, filmOf, heightAt, highIn, holds, lapOf, letGo, lifts, looseWhat, placeAt, readLoose, returnsFor, speedAt, stageAt, stagesHere, stagesOutside, stagesYear, thingsFor, through, when, windAt, yearOf,
} from '../site/js/loose.js';
import { ASKED, LEVELS, airFrom, layOut, layerFrom, sizeOf } from '../site/js/aloft.js';
import { ACROSS, cloudAt, inside, shadeAt } from '../site/js/cloud.js';
import { stepAt } from '../site/js/walk.js';
import { EARTH_R } from '../site/js/astro.js';
import { len } from '../site/js/math.js';
import { fromRow } from '../site/js/place.js';
import { LOOSE, SAY, SEE } from '../site/js/about/loose.js';

const NOW = Date.UTC(2026, 11, 26, 5, 45),
  SHANGHAI = { lat: 31.23, lon: 121.47 },
  NONE = { air: [], high: 200 }, // so high up, there is no air at all
  PLACES = JSON.parse(readFileSync(new URL('../site/data/places.json', import.meta.url))).map(fromRow),
  near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not within ${by} of ${b}`),
  let_ = (place, winds = CALM, days = 14) => letGo({ place, ms: NOW, winds, days });
/** What the forecast says on a day with clouds. `more` changes some of it. */
const answer = (more = {}) => {
  const hourly = { wind_speed_10m: [3], wind_direction_10m: [270] };
  LEVELS.forEach((p, i) => {
    const h = [110, 540, 990, 1460, 1950, 3010, 4200, 5570, 7180, 9160, 11780, 16180, 20570, 23840][i];
    Object.assign(hourly, { [`geopotential_height_${p}hPa`]: [h], [`wind_speed_${p}hPa`]: [i * 4], [`wind_direction_${p}hPa`]: [270], [`cloud_cover_${p}hPa`]: [p === 850 || p === 800 ? 60 : 5] });
  });
  return { elevation: 4, hourly: { ...hourly, ...more } };
};

test('the air is that of the standard atmosphere', () => {
  // How hard it presses at the foot of each layer, from the published table. Its heights are a little smaller than real ones, because things weigh less up there.
  for (const [h, push] of [[0, 101325], [11, 22632.1], [20, 5474.89], [32, 868.019], [47, 110.906], [51, 66.9389], [71, 3.95642]]) near(airAt((6356.766 * h) / (6356.766 - h)).push / push, 1, 2e-5, `${h} km`); // prettier-ignore
  near(airAt(0).dense, 1.225, 1e-3);
  near(airAt(0).warm, 288.15, 1e-9);
  near(airAt(5.5).push / airAt(0).push, 0.5, 0.01, 'half of it is below 5.5 km');
  assert.ok(airAt(42).push / airAt(0).push < 0.01, 'more than 99 % of it is below 42 km');
  near(airAt(19.1).push, 6360, 160, 'where water boils at 37 °C');
  for (let h = 1; h < 200; h++) assert.ok(airAt(h).dense < airAt(h - 1).dense, `there is less and less of it, also at ${h} km`);
});

test('without air, one rises as others have worked it out by hand', () => {
  // Andrew York, from the equator, and Ben Craven, from Edinburgh at 56 degrees north
  const equator = let_({ lat: 0, lon: 103.8 }, NONE),
    edinburgh = let_({ lat: 56, lon: -3.2 }, NONE);
  for (const [t, km, by] of [[1, 1.7e-5, 1e-6], [5, 4.2e-4, 1e-5], [30, 0.015, 5e-4], [MIN, 0.06, 2e-3], [5 * MIN, 1.5, 0.04], [HOUR, 216, 2], [6 * HOUR, 5521, 30]]) near(heightAt(equator, t), km, by, `equator, ${t} s:`); // prettier-ignore
  for (const [t, km, by] of [[1, 5e-6, 5e-7], [10, 5.3e-4, 5e-6], [MIN, 0.019, 3e-4], [HOUR, 68.5, 1]]) near(heightAt(edinburgh, t), km, by, `Edinburgh, ${t} s:`); // prettier-ignore
  assert.ok(heightAt(let_({ lat: 90, lon: 0 }, NONE), HOUR) < 0.2, 'at the pole, nothing lifts you');
  // Craven: near the ground, the air more than doubles the first of these
  near(heightAt(let_({ lat: 56, lon: -3.2 }), 1) / heightAt(edinburgh, 1), 2.1, 0.1);
});

test('the air carries you, holds you back, and lets go of you in the end', () => {
  const way = let_(SHANGHAI),
    { turns, floats } = lifts(SHANGHAI);
  // Straight up, step by step, with nothing but these two and the air
  let [h, v] = [0, 0];
  for (let i = 0; i < 60000; i++) {
    v += (turns + floats - (PULLS * v * v) / 0.055 ** 2) * 1e-3;
    h += v * 1e-3;
  }
  near(heightAt(way, MIN), h, 0.0006, 'after a minute');
  near(heightAt(way, 1), 1.84e-5, 2e-7);
  near(when(way, 100) / HOUR, 1.99, 0.03, 'hours to space');
  near(speedAt(way, 3 * MIN).up * 3600, 12, 1.2, 'km/h');
  near(1000 * holds(SHANGHAI, 0), 263, 2, 'grams');
  near(1000 * holds({ lat: 0, lon: 0 }, 0), 328, 2);
  near(1000 * holds({ lat: 90, lon: 0 }, 0), (WEIGHT * floats * 1000) / PULLS, 0.5);
  // The card says that a full can of drink is enough to stay on the ground. That is 330 g of drink, and the can.
  for (const place of PLACES) assert.ok(holds(place, 0) < 0.33, `${place.name}`);
  // Far out you go straight on, at the speed of the ground, and nothing slows you down.
  near(len(stepAt(way, 2 * DAY).v), 0.4651 * Math.cos(31.23 * (Math.PI / 180)), 0.004);
  near(when(way, TO_MOON) / DAY, 11, 0.3);
});

test('one goes with the wind', () => {
  const winds = { high: 0, air: [[0.01, 0.01, 0], [5, 0.01, 0], [12, 0.05, 0], [24, 0.02, 0]] }, // toward the east
    way = let_(SHANGHAI, winds),
    [east, north] = placeAt(way, 10 * MIN).aside;
  // Ten minutes with 10 m/s. But you are heavy, and at first the air blows past you: that costs ln(1 + k v t) / k.
  const k = PULLS / 0.055 ** 2;
  near(east, 6 - Math.log(1 + 600 * k * 0.01) / k, 0.25);
  // The turning of the Earth swings you away from its axis, so also toward the equator, with or without a wind.
  const [aside, toward] = placeAt(let_(SHANGHAI), 10 * MIN).aside;
  near(north, toward, 0.35);
  assert.ok(toward < -0.4 && toward > -2 && Math.abs(aside) < 0.2, 'without a wind, one stays above the city at first');
  near(speedAt(way, 10 * MIN).over, 0.01, 0.0015);
  assert.deepEqual(windAt(winds, 0), [0, 0], 'the grass holds it back');
  near(windAt(winds, 8.5)[0], 0.03, 1e-9);
  near(windAt(winds, 60)[0], 0.02, 1e-9, 'and above that, the last one goes on');
  assert.deepEqual(windAt(CALM, 3), [0, 0]);
});

test('the forecast says how the wind blows and where the clouds are', () => {
  const { winds, cloud } = airFrom(answer());
  near(winds.high, 0.004, 1e-9);
  assert.equal(winds.air.length, 1 + LEVELS.length);
  assert.ok(winds.air.every(([h], i) => !i || h > winds.air[i - 1][0]), 'from the lowest to the highest');
  near(winds.air[1][1], 0, 1e-9);
  near(winds.air[4][1], 0.012, 1e-9, 'from the west means toward the east, in km a second');
  near(cloud.low, (0.99 + 1.46) / 2 - 0.004, 1e-9, 'halfway to the level below');
  assert.ok(cloud.top > cloud.low && cloud.cover === 0.6);
  // In the mountains the lowest levels are under the ground, and some numbers may be missing.
  const high = airFrom({ ...answer({ wind_speed_500hPa: [null] }), elevation: 3640 });
  assert.ok(high.winds.air.every(([h]) => h > 0) && high.winds.air.length === LEVELS.filter(p => p < 700).length, `${high.winds.air.length}`);
  assert.equal(airFrom({}).cloud, null);
  assert.deepEqual(airFrom({}).winds, { air: [], high: 0 });
  // Too few of them, or thin ones far up, are none.
  assert.equal(layerFrom([[1, 0.1], [2, 0.2], [3, 0.1]]), null);
  assert.equal(layerFrom([[1, 0], [6.5, 0], [8.5, 0.9]]), null);
  assert.equal(layerFrom([[1, 0.3], [2, 0], [3, 0.9], [4, 0]]).cover, 0.9, 'the floor that hides the most');
  // The names that are asked for are all there is.
  assert.ok(ASKED.every(name => name in answer().hourly));
});

test('the clouds cover as much of the sky as the forecast says', () => {
  const n = 160;
  for (const cover of [0.3, 0.5, 0.75, 0.95]) {
    let seen = 0;
    for (let i = 0; i < n * n; i++) seen += inside({ cover, wide: 1, moved: [0, 0] }, [((i % n) / n) * ACROSS, (Math.floor(i / n) / n) * ACROSS]) > 0;
    near(seen / n / n, cover, 0.05);
  }
  near(cloudAt(0.31, 0.77), cloudAt(1.31, -0.23), 1e-9, 'and their map goes on and on');
  const cloud = { low: 1200, top: 2400, cover: 0.45, wide: 1000 * sizeOf({ low: 1.2, top: 2.4 }) },
    sunny = [0.4, -1.1],
    moved = layOut(cloud, { passes: [900, -300], face: 40, sunny });
  assert.ok(shadeAt({ ...cloud, moved }, [0, 0], sunny) < 0.2, 'one begins in the sun');
  assert.ok(Math.abs(inside({ ...cloud, moved }, [900, -300])) < 0.15, 'and passes the edge of a cloud');
  assert.deepEqual(layOut({ ...cloud, cover: 0.95 }, { passes: [0, 0], face: 0, sunny }), [0, 0]);
});

test('the film beside you begins as slowly as it would really be, and then goes by the heights', () => {
  for (const [place, air] of [[SHANGHAI, airFrom(answer())], [{ lat: -0.2, lon: -78.5 }, airFrom({ ...answer(), elevation: 2850 })], [{ lat: 64.1, lon: -21.9 }, null], [{ lat: -16.5, lon: -68.1 }, airFrom({ ...answer(), elevation: 3640 })], [{ lat: -90, lon: 0 }, null]]) { // prettier-ignore
    const way = let_(place, air?.winds ?? CALM, 24),
      stages = stagesHere(way, air?.cloud),
      film = filmOf(stages),
      told = new Set();
    for (const s of [0, 1, 3.5, 6]) near(film.at(s), s, 1e-6);
    for (let s = 0.02, before = 0; s <= film.long; s += 0.02) {
      const t = film.at(s);
      assert.ok(t > before, `after ${s} s of it`);
      before = t;
      told.add(stageAt(stages, t));
    }
    for (const t of [2, 100, 5000, DAY]) near(film.when(t) && film.at(film.when(t)), t, t * 1e-6);
    assert.deepEqual([...told], stages.slice(1).map(([key]) => key), 'every one of them comes, in this order');
    assert.ok(film.long > 45 && film.long < 90, `${film.long} s`);
    for (const [key, from, best] of stages) {
      assert.ok(key === 'ready' || SAY.here[key], `${key} has a sentence`);
      assert.ok(best >= from && stageAt(stages, best) === key, `${key} is what one sees at its best moment`);
    }
    for (const key of ['room', 'trees', 'tower', 'space', 'day']) assert.ok(told.has(key), key);
  }
});

test('a film ends with the last thing that there is to see, and not beyond what has been worked out', () => {
  for (const lat of [0, 31.2, -54.8, 64.1, 69.6, 78.2, -90]) {
    const way = let_({ lat, lon: 20 }, CALM, 32);
    for (const [stages, real] of [[stagesHere(way), true], [stagesOutside(way), false]]) { // prettier-ignore
      const film = filmOf(stages, { real, most: way.seconds }),
        end = film.at(film.long),
        [last, from] = stages.at(-1);
      assert.ok(end < way.seconds + 1 && heightAt(way, end) > heightAt(way, film.at(film.long - 0.5)), `${lat}°, ${last}: ${end / DAY} days`);
      assert.ok(end > from && end < 1.5 * from + (real ? 0 : DAY), `${lat}°, ${last}, from ${from / DAY} to ${end / DAY} days`);
    }
  }
});

test('from outside, the ground turns away below you', () => {
  for (const place of [SHANGHAI, { lat: 0, lon: 0 }, { lat: -54.8, lon: -68.3 }, { lat: 90, lon: 0 }]) {
    const way = let_(place, CALM, 24),
      stages = stagesOutside(way),
      film = filmOf(stages, { real: false });
    assert.ok(stages.every(([key, from], i) => Number.isFinite(from) && (!i || from > stages[i - 1][1]) && SAY.outside[key]), JSON.stringify(stages));
    assert.ok(film.long > 20 && film.long < 40);
    near(film.at(0), 0, 1e-9);
  }
  assert.ok(!stagesOutside(let_({ lat: 90, lon: 0 }, CALM, 24)).some(([key]) => key === 'moon'), 'from a pole, one doesn’t get that far');
});

test('twice a day, the Earth comes back to you after a year', () => {
  const back = place => [...returnsFor({ place, from: NOW })].filter(Boolean),
    [first, second] = back(SHANGHAI);
  for (const way of [first, second]) {
    near(yearOf(way) / DAY, 365.256, 0.4, 'as long a year as ours');
    near(way.meets.t / DAY, 361, 3);
    assert.ok(way.meets.km < 1e5 && way.meets.km > 200);
    assert.ok(way.far.km > 5e6 && way.far.t < way.meets.t);
    near(way.far.km, farthest(way).km, 1);
    const stages = stagesYear({ ...way, far: way.far }),
      film = filmOf(stages, { real: false });
    assert.ok(stages.every(([key, from], i) => SAY.year[key] && (!i || from > stages[i - 1][1])), JSON.stringify(stages));
    assert.ok(film.at(film.long) > way.meets.t);
  }
  // One afternoon and one early morning: in between, the ground goes along with the Earth, or against it.
  const hour = way => ((way.ms / HOUR / 1000 + SHANGHAI.lon / 15) % 24 + 24) % 24; // prettier-ignore
  near(hour(first), 16.5, 1.2);
  near(hour(second), 4.6, 1.2);
  // A second makes a difference of `slip` km. So somebody who is ten seconds late is farther away by that.
  const late = letGo({ place: SHANGHAI, ms: first.ms + 10e3, days: 420, airy: 100 * DAY });
  near(Math.min(...late.steps.filter(s => s.t > 340 * DAY).map(s => len(s.p))), Math.hypot(first.meets.km + EARTH_R, 10 * first.slip), 15e3);
  // Everybody else has another year.
  const noon = letGo({ place: SHANGHAI, ms: Date.UTC(2026, 11, 26, 4), days: 60 }),
    midnight = letGo({ place: SHANGHAI, ms: Date.UTC(2026, 11, 26, 16), days: 60 });
  assert.ok(yearOf(noon) < 357 * DAY && yearOf(midnight) > 374 * DAY);
  near(lapOf(yearOf(noon)) / YEAR, 1 / (YEAR / yearOf(noon) - 1), 1e-9);
  assert.deepEqual(back({ lat: -90, lon: 0 }), [], 'at the pole there is no such moment');
});

test('if the Earth comes right up to you, its air takes you along for a while', () => {
  const way = [...returnsFor({ place: { lat: 52.52, lon: 13.4 }, from: NOW })].filter(Boolean).find(w => w.meets.stay);
  assert.ok(way, 'from Berlin on that day, it does');
  assert.equal(way.meets.km, 0);
  assert.ok(way.meets.low > 8 && way.meets.low < 60, `${way.meets.low} km`);
  assert.ok(way.meets.stay > 20 * MIN && way.meets.stay < DAY);
  assert.ok(way.steps.every((s, i) => !i || s.t > way.steps[i - 1].t));
  const after = way.meets.t + way.meets.stay;
  near(heightAt(way, after), 140, 2, 'then one leaves it again');
  assert.ok(heightAt(way, after + 6 * HOUR) > 500);
  // It is the air that lets go of you this time, and that goes around as fast as the ground below it.
  const { v } = stepAt(way, after + DAY);
  assert.ok(len(v) > 0.03 && len(v) < 0.48, `${len(v)} km/s`);
});

test('its address says which way to watch, and how long after', () => {
  for (const [page, what] of [
    [{ way: 'here' }, ''],
    [{ way: 'here', at: 4.25 }, '4.3s'],
    [{ way: 'here', at: 12 * MIN }, '12min'],
    [{ way: 'here', at: 20.25 * HOUR }, '20.25h'],
    [{ way: 'outside', at: 11.03 * DAY }, 'outside/11d'],
    [{ way: 'year' }, 'year'],
    [{ way: 'year', now: true, at: 200 * DAY }, 'year/now/200d'],
  ]) {
    assert.equal(looseWhat(page), what);
    const read = readLoose(what);
    assert.deepEqual([read.way, read.now], [page.way, !!page.now]);
    if (page.at === undefined) assert.equal(read.at, null);
    else near(read.at, page.at, page.at * 0.02);
  }
  for (const wrong of ['here', 'moon', 'outside/now', 'year/then', '3km', '5min/7min', '-3h', 'toString']) assert.equal(readLoose(wrong), null, wrong);
  // A rounded time still belongs to the same moment of the film.
  const stages = stagesOutside(let_(SHANGHAI, CALM, 24));
  for (const [key, from] of stages.slice(1)) assert.equal(stageAt(stages, readLoose(looseWhat({ way: 'outside', at: from })).at), key);
});

test('there is something to say about everything, and it fits on the picture', () => {
  const card = readFileSync(new URL('../site/js/app/cards/loose.js', import.meta.url), 'utf8');
  for (const way of WAYS) {
    assert.ok(LOOSE.text[way].length && LOOSE.how[way].length);
    for (const [key, { line, why }] of Object.entries(SAY[way])) {
      assert.ok(line.replace(/\{\w+\}/g, '2 hours').length <= 62, `${key}: ${line}`);
      assert.match(why, /^[A-Z0-9{].*[.!?}]$/, `${key}: ${why}`);
    }
    for (const [key, [name, text = 'It.']] of Object.entries(SEE[way])) {
      assert.ok(SAY[way][key], `${key} is something that one sees`);
      assert.ok(name.length <= 26 && /^[A-Z0-9].*[.]$/.test(text), `${name}: ${text}`);
    }
  }
  // Every gap in a sentence gets filled.
  for (const [, name] of JSON.stringify([LOOSE, SAY]).matchAll(/\{(\w+)\}/g)) assert.match(card, new RegExp(`\\b${name}[:,]`), name);
  assert.deepEqual([4.6e-4, 0.0024, 0.33, 1.26, 27625, 275439].map(highIn), ['46 cm', '2.4 m', '330 m', '1.3 km', '27,600 km', '275,000 km']);
  const things = thingsFor(let_(SHANGHAI), { low: 0.84, top: 2.4 });
  assert.ok(things.every(({ h, name, text }) => h > 0 && (name || text)));
  assert.equal(new Set(things.map(({ key }) => key)).size, things.length);
});

test('a smooth line through the points of a film never turns back', () => {
  const at = through([[0, 0], [1, 0.1], [2, 5], [3, 5.1], [6, 9]], 0.1); // prettier-ignore
  for (const [x, y] of [[0, 0], [1, 0.1], [2, 5], [3, 5.1], [6, 9]]) near(at(x), y, 1e-9); // prettier-ignore
  for (let x = 0.01; x <= 6; x += 0.01) assert.ok(at(x) >= at(x - 0.01) - 1e-12, `at ${x}`);
});
