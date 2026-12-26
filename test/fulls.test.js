import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STEP, THOUSAND, YEAR, ageAt, allOf, between, closeTo, darkOnes, dirTo, edgeOf, everyFull, extremes, filmOf, fullsFrom, fullsWhat, gapsIn, highest, keyOf, lookAt, moonOver, nearestTo, pictureAt, pointIn, readFulls, seenIn, spotOn,
  stageAt, sunkIn, viewAt, whenOf,
} from '../site/js/fulls.js';
import { EARLIEST, addressFor, decadesFrom, hiddenIn, nightsOf, packed, unpacked, wasHidden } from '../site/js/nights.js';
import { DAY, EARTH_R, earth, earthTurn, moon } from '../site/js/astro.js';
import { DEG, apply, len, sub, transpose } from '../site/js/math.js';
import { noonOf } from '../site/js/born.js';
import { FULLS, MARKS, ONE, PICKS, SAY } from '../site/js/about/fulls.js';
import { thingAt } from '../site/js/explore.js';

const NOW = Date.UTC(2026, 11, 26, 14),
  SHANGHAI = { name: 'Shanghai', lat: 31.23, lon: 121.47 },
  SYDNEY = { name: 'Sydney', lat: -33.87, lon: 151.21 },
  SVALBARD = { name: 'Longyearbyen', lat: 78.22, lon: 15.65 },
  near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not within ${by} of ${b}`),
  /** The place that has the Moon straight above it. From there it looks as from the middle of the Earth, only larger. */
  below = ms => {
    const at = apply(transpose(earthTurn(ms)), sub(moon(ms), earth(ms)));
    return { lat: Math.asin(at[2] / len(at)) * DEG, lon: Math.atan2(at[1], at[0]) * DEG };
  };
const kept = new Map();
/** All of them for somebody who was born on a day. */
function lifeOf(day, place = SHANGHAI) {
  const name = `${day} ${place.name}`;
  if (!kept.has(name)) kept.set(name, everyFull({ place, from: noonOf(day, place.lon) - DAY / 2, now: NOW }));
  return kept.get(name);
}

test('they are full when Fred Espenak says so, and as far away', () => {
  // https://astropixels.com/ephemeris/moon/fullperigee2001.html, from the middle of the Earth
  for (const [when, km] of [
    ['2001-01-09T20:24Z', 357406],
    ['2002-02-27T09:17Z', 357091],
    ['2004-07-02T11:09Z', 357699],
    ['2005-07-21T11:00Z', 357291],
    ['2016-10-16T04:23Z', 358475],
    ['2016-11-14T13:52Z', 356523],
    ['2016-12-14T00:06Z', 359450],
    ['2018-01-02T02:24Z', 356604],
    ['2026-12-24T01:28Z', 356740],
    ['2027-01-22T12:17Z', 357644],
    ['2034-11-25T22:32Z', 356448],
  ]) {
    const ms = Date.parse(when),
      [full] = fullsFrom(ms - 5 * DAY, 1);
    near(full, ms, 60e3, when);
    near(len(sub(moon(full), earth(full))), km, 25, when);
  }
});

test('they are turned and tilted as in NASA’s table for 2026', () => {
  // https://svs.gsfc.nasa.gov/5588: hour by hour, how far away, how wide in seconds of arc, where on the Moon the Earth is overhead, and how its axis leans
  for (const [when, km, wide, l, b, angle] of [
    ['2026-01-01T00:00Z', 361045, 1985.1, -1.279, -6.556, 349.893],
    ['2026-01-03T10:00Z', 362307, 1978.2, 3.251, -5.579, 4.814],
    ['2026-01-03T16:00Z', 363000, 1974.4, 3.673, -5.34, 6.308],
  ]) {
    const ms = Date.parse(when),
      look = lookAt(below(ms), ms);
    near(look.far + EARTH_R, km, 60, when);
    near(look.wide * 60 * (look.far / (look.far + EARTH_R)), wide, 0.5, when);
    near(look.l, l, 0.01, when);
    near(look.b, b, 0.01, when);
    near((look.c + 360) % 360, angle, 0.2, when); // theirs goes by the north of that day, ours by the one of 2000
    near(look.el, 90, 0.05, when);
  }
});

test('they hang the right way up, and from the south the other way round', () => {
  // The first full Moon for somebody who was born on June 15, 2004. The Sea of Crises is near the right edge, the crater Tycho at the bottom, as everybody in the north knows it.
  const [full] = fullsFrom(Date.UTC(2004, 5, 15), 1),
    [north, south] = [SHANGHAI, SYDNEY].map(place => moonOver(place, full)),
    [crises, tycho] = [look => spotOn(look, 59.1, 17), look => spotOn(look, -11.2, -43.3)];
  assert.equal(north.key, '2004-07-02');
  assert.ok(crises(north).x > 0.7 && Math.abs(crises(north).y) < 0.4 && crises(north).z > 0, JSON.stringify(crises(north)));
  assert.ok(tycho(north).y < -0.6 && Math.abs(tycho(north).x) < 0.4, JSON.stringify(tycho(north)));
  assert.ok(crises(south).x < -0.7 && tycho(south).y > 0.6, JSON.stringify([crises(south), tycho(south)]));
  near(Math.hypot(...Object.values(crises(north))), 1, 1e-9);
});

test('each one is shown when it stands highest over the city', () => {
  for (const place of [SHANGHAI, SYDNEY, SVALBARD, { lat: 0, lon: -179.9 }])
    for (const full of fullsFrom(Date.UTC(2020, 0, 1), 14)) {
      const ms = highest(place, full),
        up = t => lookAt(place, t).el;
      near(ms, full, 0.55 * DAY);
      for (const off of [-3 * 36e5, -36e5, 36e5, 3 * 36e5]) assert.ok(up(ms) > up(ms + off) - 0.12, `${place.name} ${keyOf(full)}`); // it moves a little by itself, so that its highest is a few minutes off
    }
});

test('the ones that go dark are those of NASA’s list', async () => {
  // https://eclipse.gsfc.nasa.gov/LEdecade/LEdecade2001.html and the two pages after it
  const { list } = await lifeOf('2004-06-15'),
    until = list.filter(m => m.full < Date.UTC(2031, 0, 1)),
    of = kind => until.filter(m => m.eclipse?.kind === kind).map(m => m.key);
  assert.deepEqual(of('total'), '2004-10-28 2007-03-03 2007-08-28 2008-02-21 2010-12-21 2011-06-15 2011-12-10 2014-04-15 2014-10-08 2015-04-04 2015-09-28 2018-01-31 2018-07-27 2019-01-21 2021-05-26 2022-05-16 2022-11-08 2025-03-14 2025-09-07 2026-03-03 2028-12-31 2029-06-26 2029-12-20'.split(' '));
  assert.deepEqual(of('partial'), '2005-10-17 2006-09-07 2008-08-16 2009-12-31 2010-06-26 2012-06-04 2013-04-25 2017-08-07 2019-07-16 2021-11-19 2023-10-28 2024-09-18 2026-08-28 2028-01-12 2028-07-06 2030-06-15'.split(' '));
});

test('the shadow reaches as far across them as NASA says', () => {
  for (const [day, deep] of [['2017-08-07', 0.246], ['2019-07-16', 0.653], ['2021-11-19', 0.974], ['2023-10-28', 0.122], ['2024-09-18', 0.085], ['2026-08-28', 0.93], ['2030-06-15', 0.502]]) {
    const [full] = fullsFrom(Date.parse(day) - 3 * DAY, 1),
      { eclipse } = moonOver(SHANGHAI, full);
    near(sunkIn(lookAt(below(eclipse.ms), eclipse.ms)), deep, 0.02, day); // from below one can’t see it any different: the shadow is up there
  }
  for (const day of ['2015-04-04', '2018-07-27']) {
    const [full] = fullsFrom(Date.parse(day) - 3 * DAY, 1),
      { ms } = moonOver(SHANGHAI, full).eclipse;
    assert.equal(sunkIn(lookAt(below(ms), ms)), 1, day);
  }
  assert.equal(sunkIn(null), 0);
});

test('over a city, only those count that could be seen from there', async () => {
  const { list, now } = await lifeOf('2004-06-15'),
    past = list.slice(0, now),
    { whole, part } = darkOnes(past);
  assert.deepEqual(whole.map(m => m.key), '2007-08-28 2011-06-15 2011-12-10 2014-10-08 2015-04-04 2018-01-31 2018-07-27 2021-05-26 2022-11-08 2025-09-07 2026-03-03'.split(' '));
  assert.ok(past.some(m => m.eclipse && !m.gone), 'some were below the ground');
  for (const m of [...whole, ...part]) {
    assert.ok(m.gone.el > 0, m.key);
    near(m.gone.ms, m.eclipse.ms, 0.1 * DAY);
  }
  // So much longer they are exposed, says the card: up to about 2,000 times.
  for (const m of whole) assert.ok(m.gone.light > 400 && m.gone.light < 2300, `${m.key} ${m.gone.light}`);
  assert.ok(past.filter(m => !m.gone).every(m => m.light < 2.2));
});

test('a thousand of them are 80 years and 10 months', async () => {
  for (const day of ['2004-06-15', '1990-03-03']) {
    const { list } = await lifeOf(day),
      from = noonOf(day, SHANGHAI.lon) - DAY / 2;
    near(ageAt(from, list[THOUSAND - 1].full), 80 + 10 / 12, 0.09, day);
    assert.equal(list.length, THOUSAND);
    assert.ok(list[0].full > from && list[0].full - from < 30 * DAY);
  }
});

test('nobody has seen fewer than there were, and whoever is past the thousandth sees ten years more', async () => {
  for (const [day, now, all] of [['2026-12-25', 0, THOUSAND], ['2026-12-20', 1, THOUSAND], ['2024-05-01', 33, THOUSAND], ['2004-06-15', 279, THOUSAND], ['1940-01-01', 1076, 1200]]) {
    const life = await lifeOf(day);
    near(life.now, now, 0, day);
    near(life.list.length, all, 2, day);
    assert.ok(life.list.every((m, i) => m.n === i + 1 && Object.values(m).every(v => typeof v !== 'number' || Number.isFinite(v))), day);
  }
});

test('they breathe as much as the page says', async () => {
  for (const place of [SHANGHAI, SYDNEY, SVALBARD, { name: 'Quito', lat: 0, lon: -78.5 }]) {
    const { list } = await lifeOf('2004-06-15', place),
      [widest, narrowest] = extremes(list);
    assert.ok(widest.wide / narrowest.wide > 1.13 && widest.wide / narrowest.wide < 1.17, place.name);
    assert.ok(list.every(m => m.wide <= widest.wide && m.wide >= narrowest.wide));
  }
});

test('they lean one way in March and the other in September', async () => {
  const { list } = await lifeOf('2004-06-15'),
    of = month => list.filter(m => new Date(m.full).getUTCMonth() === month).map(m => m.c),
    mean = values => values.reduce((a, b) => a + b) / values.length;
  // The full Moon stands opposite to the Sun: in March it is where the Sun is in September.
  near(mean(of(2)), 23, 3, 'March');
  near(mean(of(8)), -23, 3, 'September');
  near(mean(of(5)), 0, 6, 'June');
  near(mean(of(11)), 0, 6, 'December');
});

test('on the picture no two of them touch, and the decades have gaps between them', async () => {
  const { list } = await lifeOf('2004-06-15');
  let least = Infinity;
  for (const [i, a] of list.entries()) for (const b of list.slice(i + 1, i + 200)) least = Math.min(least, Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r);
  assert.ok(least > 0.05, `${least}`);
  assert.ok(list.every((m, i) => !i || m.out > list[i - 1].out), 'outward, one after the other');
  const gaps = gapsIn(list);
  assert.deepEqual(gaps.map(g => g.tens), [1, 2, 3, 4, 5, 6, 7, 8]);
  for (const { tens, n, x, y } of gaps) {
    assert.ok(ageAt(noonOf('2004-06-15', SHANGHAI.lon) - DAY / 2, list[n - 1].full) >= 10 * tens && list[n - 2].tens === tens - 1);
    assert.ok(list[n - 1].out - list[n - 2].out > 1.25, 'one can see it');
    assert.ok(y > 0 && Math.abs(x) < 0.45 * y, 'its number is near the top');
    assert.ok(Math.min(...list.map(m => Math.hypot(m.x - x, m.y - y) - m.r)) > 0.1, 'and on none of the Moons');
  }
  assert.ok(edgeOf(list, 1000) > list[999].out && edgeOf(list, 0) === edgeOf(list, 1));
});

test('one can find each of them on the picture again', async () => {
  const { list } = await lifeOf('2004-06-15');
  for (const m of [list[0], list[56], list[999]]) assert.equal(nearestTo(list, m.x + 0.4 * m.r, m.y - 0.4 * m.r), m);
  assert.equal(nearestTo(list, 200, 0, 0.4), null);
  assert.equal(nearestTo([], 0, 0, 1), null);
  const at = pointIn(dirTo(12.5, -31));
  near(at.x, 12.5, 1e-9);
  near(at.y, -31, 1e-9);
});

test('the camera shows what is asked for, next to the words', () => {
  for (const free of [{ r: 0.32, x: 0.2, y: 0.05 }, { r: 0.1, x: 0, y: 0.31 }, { r: 0.45, x: 0, y: 0 }])
    for (const want of [{ x: 0, y: 0, reach: 44 }, { x: 4.75, y: -1.99, reach: 1.1 }]) {
      const view = viewAt(want, free),
        got = seenIn(view, free);
      for (const key of ['x', 'y', 'reach']) near(got[key], want[key], 1e-3 * want.reach, key);
      near((2 * Math.tan(view.fov / 2 / DEG)) / STEP, want.reach / free.r, 1e-6 * want.reach);
    }
});

test('from one to the next everything changes smoothly', async () => {
  const { list } = await lifeOf('2004-06-15');
  for (const n of [1, 2, 27, 28]) for (const key of ['l', 'b', 'c', 'wide', 'full']) near(between(list, n)[key], list[n - 1][key], 1e-6, `${key} of ${n}`);
  let was = between(list, 1);
  for (let s = 1; s <= 28; s += 0.02) {
    const is = between(list, s);
    assert.ok(Math.abs(is.l - was.l) < 0.5 && Math.abs(is.b - was.b) < 0.5 && Math.abs(is.c - was.c) < 1.2 && Math.abs(is.r - was.r) < 0.01, `at ${s}`);
    was = is;
  }
});

test('the film fits everybody, from the first day to over a hundred', async () => {
  for (const [day, parts] of [
    ['2026-12-25', 'room next'],
    ['2026-12-20', 'first room next'],
    ['2026-07-01', 'first gather sofar clouds room next'],
    ['2024-05-01', 'first turns breathes rocks gather sofar largest red clouds room next'],
    ['2004-06-15', 'first turns breathes rocks gather sofar largest red clouds room next'],
    ['1920-02-29', 'first turns breathes rocks gather sofar largest red clouds room next'],
  ]) {
    const life = await lifeOf(day),
      film = filmOf(life);
    if (day !== '2026-07-01') assert.equal(Object.keys(film.parts).join(' '), parts, day);
    assert.equal(film.stages.length, Object.keys(film.parts).length);
    let was = null;
    for (let u = 0; u <= film.long + 0.01; u += 0.1) {
      const p = pictureAt(film, u, life),
        at = `${day} at ${u.toFixed(1)}`;
      for (const [key, value] of Object.entries(p)) if (typeof value === 'number') assert.ok(Number.isFinite(value), `${key} ${at}`);
      for (const key of ['rest', 'bright', 'dim', 'veil', 'lit', 'pair', 'ring', 'axis', 'sea', 'ages', 'last', 'thousandth']) assert.ok(p[key] >= 0 && p[key] <= 1, `${key} ${at}: ${p[key]}`);
      assert.ok(p.soft >= 1 && p.count <= life.now + 1e-9 && p.ahead >= life.now && p.ahead <= life.list.length + 1e-9, at);
      assert.ok(p.view.reach > 0.9 && Number.isFinite(p.view.x + p.view.y), at);
      assert.ok(p.full >= life.list[0].full - 1 && p.full <= life.list.at(-1).full + 1, at);
      if (was) {
        assert.ok(p.count >= was.count - 1e-9 && p.ahead >= was.ahead - 1e-9, `none of them goes away ${at}`);
        assert.ok(Math.abs(Math.log(p.view.reach / was.view.reach)) < 0.3, `the camera doesn’t jump ${at}`);
        assert.ok(Math.hypot(p.view.x - was.view.x, p.view.y - was.view.y) < 0.35 * Math.max(p.view.reach, was.view.reach), `nor to the side ${at}`);
      }
      was = p;
    }
    near(pictureAt(film, film.long, life).full, life.list[life.now].full, 1, 'it ends with the next one');
  }
});

test('nothing that is told is over before one has seen it', async () => {
  const life = await lifeOf('2004-06-15'),
    film = filmOf(life);
  for (const [name, from, best] of film.stages) {
    assert.equal(stageAt(film, best), name);
    assert.equal(stageAt(film, from), name);
  }
  const at = name => pictureAt(film, film.stages.find(([n]) => n === name)[2], life);
  assert.ok(at('turns').sea > 0.99 && at('breathes').ring > 0.99 && at('rocks').axis > 0.99);
  assert.ok(at('largest').pair > 0.99 && at('largest').only === film.pair[0].n);
  assert.ok(at('red').only === 'red' && at('red').dim > 0.8);
  assert.ok(at('clouds').veil > 0.99 && at('clouds').dim < 0.01);
  assert.ok(at('sofar').last > 0.99 && at('sofar').count === life.now);
  assert.ok(at('room').thousandth > 0.99 && at('room').ahead === life.list.length);
  assert.ok(at('next').lit > 0.99);
  // Each of them comes into the picture when the strip says so.
  for (const n of [28, 100, 279, 280, 600, 1000]) {
    const u = whenOf(film, life, n),
      p = pictureAt(film, u, life);
    near(n > life.now ? p.ahead : p.count, n, 0.01, `number ${n}`);
  }
  assert.equal(whenOf(film, life, 3), 0);
  assert.deepEqual(Object.keys(closeTo(life.list[0])), ['x', 'y', 'reach']);
  assert.ok(allOf(life.list, 0).reach > 1);
});

test('its addresses', () => {
  for (const what of ['', 'all', 'next', '2016-11-14', '2004-07-02/sky', '1969-07-29']) assert.equal(fullsWhat(readFulls(what)), what);
  for (const what of ['al', 'next/sky', 'all/sky', '2016-11-14/ground', '2016-11-14/sky/up', '2016-11-31', '2016-13-01', '16-11-14', '1799-01-01', '2300-01-01', 'sky', '2016']) assert.equal(readFulls(what), null, what);
  assert.equal(keyOf(Date.UTC(2016, 10, 14, 13, 52)), '2016-11-14');
  for (const what of ['my-moons', 'my-moons/2016-11-14', 'my-moons/2004-07-02/sky']) assert.equal(thingAt(what)?.key, 'fulls', what);
  assert.equal(thingAt('my-moons/all')?.key, 'fullwall');
  assert.equal(thingAt('my-moons/next')?.key, 'fullnext');
});

test('the archive is only asked about whole decades, so nobody can tell from it when somebody was born', () => {
  assert.deepEqual(decadesFrom(Date.UTC(2004, 5, 15), NOW), [2020, 2010, 2000]);
  assert.deepEqual(decadesFrom(Date.UTC(2009, 11, 31), NOW), [2020, 2010, 2000]);
  assert.deepEqual(decadesFrom(Date.UTC(1912, 0, 1), NOW), [2020, 2010, 2000, 1990, 1980, 1970, 1960, 1950, 1940]);
  assert.deepEqual(decadesFrom(NOW - DAY, NOW), [2020]);
  assert.equal(EARLIEST, 1940);
  const nights = nightsOf(SHANGHAI, 2000, NOW),
    url = new URL(addressFor(SHANGHAI, nights)),
    ask = key => url.searchParams.get(key);
  assert.equal(url.host, 'archive-api.open-meteo.com');
  near(nights.length, 124, 1);
  assert.equal(nights[0].key.slice(0, 7), '2000-01');
  assert.equal(nights.at(-1).key.slice(0, 7), '2009-12');
  assert.ok(url.href.length < 6000, `${url.href.length}`);
  assert.deepEqual([ask('latitude'), ask('longitude'), ask('models')], ['31.2', '121.5', 'era5']);
  const [from, to] = [ask('start_date'), ask('end_date')].map(days => days.split(','));
  assert.equal(from.length, nights.length);
  assert.equal(to.length, nights.length);
  nights.forEach(({ ms }, i) => assert.ok(Date.parse(from[i]) <= ms - 1.6 * 36e5 && Date.parse(to[i]) + DAY > ms + 1.6 * 36e5));
  // What isn’t in the archive yet is not asked for.
  assert.ok(nightsOf(SHANGHAI, 2020, NOW).every(({ ms }) => ms < NOW - 6 * DAY));
  assert.equal(nightsOf(SHANGHAI, 2030, NOW).length, 0);
});

test('what the archive answers', () => {
  const ms = Date.UTC(2020, 0, 10, 16, 30),
    hours = Array.from({ length: 48 }, (_, i) => Date.UTC(2020, 0, 10) / 1000 + i * 3600),
    span = (low, mid) => ({ hourly: { time: hours, cloud_cover_low: hours.map(low), cloud_cover_mid: hours.map(mid) } });
  near(hiddenIn(span(() => 50, () => 50), ms), 0.75, 1e-9);
  near(hiddenIn(span(t => (Math.abs(t * 1000 - ms) < 2 * 36e5 ? 100 : 0), () => 0), ms), 1, 1e-9); // only the hours around it count
  assert.equal(hiddenIn(span(() => null, () => null), ms), null);
  assert.equal(hiddenIn(undefined, ms), null);
  const nights = [{ key: 'a', ms }, { key: 'b', ms }, { key: 'c', ms }],
    signs = packed(nights, [span(() => 0, () => 0), span(() => null, () => null), span(() => 100, () => 0)]);
  assert.equal(signs, '0-9');
  assert.deepEqual(unpacked(nights, signs), [['a', 0], ['c', 1]]);
  assert.equal(packed([nights[0]], span(() => 100, () => 0)), '9'); // for a single night it answers without a list
  assert.ok(wasHidden(1) && !wasHidden(0.5));
});

test('every gap in the texts can be filled', () => {
  const known = new Set('city start first last n percent dark hidden share thousandth next time high i km age years deep best'.split(' ')),
    all = [];
  (function walk(o) {
    if (typeof o === 'string') all.push(o);
    else if (o) Object.values(o).forEach(walk);
  })([SAY, ONE, MARKS, PICKS, FULLS]);
  for (const text of all) for (const [, name] of text.matchAll(/\{(\w+)\}/g)) assert.ok(known.has(name), `${name} in “${text}”`);
  const lines = Object.values(SAY).flatMap(s => [s.line, ...Object.values(s).map(v => v?.line)]).filter(Boolean);
  for (const line of lines) assert.ok(line.length <= 62 && /[.]$/.test(line), line);
  assert.ok(YEAR > 365 * DAY);
});
