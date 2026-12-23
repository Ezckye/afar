// Storms, icebergs, volcanoes and fires: how the page reads the lists that NASA and the Smithsonian publish.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { courseOf, cyclonesFrom, daysOf, inWords, kindOf, lengthOf, passOver, peakOf, strength, unnamed, whereAt } from '../site/js/cyclones.js';
import { bergsFrom, drift, readName, tableFrom } from '../site/js/bergs.js';
import { reportFrom, volcanoesFrom, yearWords } from '../site/js/volcanoes.js';
import { fireCells, packFires, unpackFires } from '../site/js/fires.js';
import { pathFrom } from '../tools/sources/cyclones.mjs';
import { GREAT } from '../site/js/about/cyclones.js';

const data = name => JSON.parse(readFileSync(new URL(`../site/data/${name}.json`, import.meta.url))),
  near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, expected ${b}`),
  HOUR = 36e5;

test('a storm is as strong as the scale says, and is named after its ocean', () => {
  for (const [knots, s] of [[30, -1], [34, 0], [63, 0], [64, 1], [82, 1], [83, 2], [96, 3], [113, 4], [136, 4], [137, 5], [185, 5]]) assert.equal(strength(knots), s, `${knots} knots`);
  assert.equal(kindOf({ lat: 25, lon: -80 }), 'hurricane'); // Florida
  assert.equal(kindOf({ lat: 17, lon: -100 }), 'hurricane'); // Acapulco
  assert.equal(kindOf({ lat: 31, lon: 122 }), 'typhoon'); // Shanghai
  assert.equal(kindOf({ lat: 15, lon: 88 }), 'cyclone'); // Bay of Bengal
  assert.equal(kindOf({ lat: -20, lon: 45 }), 'cyclone'); // Madagascar
  assert.equal(inWords({ lat: 31, lon: 122, knots: 75 }), 'category 1 typhoon');
  assert.equal(inWords({ lat: -8, lon: -171, knots: 45 }), 'tropical storm');
});

test('a storm is between the points of its path, also across the date line', () => {
  const path = [
    [0, 10, 178, 40],
    [6 * HOUR, 10, -178, 60],
    [12 * HOUR, 14, -178, 100],
  ];
  const half = whereAt(path, 3 * HOUR);
  near(Math.abs(half.lon), 180, 0.01, 'longitude halfway');
  near(half.lat, 10, 0.02, 'latitude halfway');
  near(half.knots, 50, 1e-9, 'wind halfway');
  assert.deepEqual([whereAt(path, -HOUR).knots, whereAt(path, 99 * HOUR).knots], [40, 100]);
  near(lengthOf(path), 438 + 445, 2, 'length in km');
  assert.equal(peakOf(path)[3], 100);
  const { way, speed } = courseOf([[0, 20, 130, 50], [6 * HOUR, 20, 129, 50], [12 * HOUR, 21, 129, 50], [18 * HOUR, 22, 129, 50]]); // it has turned north
  near(way, 0, 0.1, 'which way');
  near(speed, 222.4 / 12, 0.1, 'how fast');
  assert.deepEqual([unnamed('08P'), unnamed('Milton')], [{ number: 8, sea: 'south of the equator' }, null]);
});

test('there is one photograph a day, taken in the early afternoon', () => {
  for (const { key } of GREAT) {
    const path = data('cyclones').paths[key];
    if (!path) continue; // the rest come with the daily update
    const days = daysOf(path);
    near(days.length, (path.at(-1)[0] - path[0][0]) / 24 / HOUR, 1.3, `${key}: days`);
    for (const { ms, lon, date } of days) {
      const local = (((ms / HOUR + lon / 15) % 24) + 24) % 24;
      near(local, 13.5, 0.05, `${key} on ${date}: hour of the day`);
      assert.equal(new Date(ms).toISOString().slice(0, 10), date);
    }
  }
  assert.equal(new Date(passOver(Date.parse('2024-09-16'), 121.5)).toISOString().slice(0, 16), '2024-09-16T05:24'); // 13:24 by Shanghai's clocks
});

test('the great storms have a path or can ask for one, and something to say on real days', () => {
  const { paths } = data('cyclones');
  assert.ok(Object.keys(paths).every(key => GREAT.some(g => g.key === key)));
  for (const { key, season, days } of GREAT) {
    assert.equal(key.slice(-4), String(season));
    const has = paths[key] && new Set(daysOf(paths[key]).map(d => d.date));
    for (const date of Object.keys(days)) assert.ok(!has || has.has(date), `${key}: there is no photograph of ${date}`);
  }
  // What we say about them, against their paths.
  const knots = key => peakOf(paths[key])[3] * 1.852;
  near(knots('dorian-2019'), 295, 12, 'Dorian');
  near(knots('katrina-2005'), 280, 5, 'Katrina');
});

test('NASA’s list of storms is read right', () => {
  const at = (date, lon, lat, magnitudeValue, magnitudeUnit) => ({ magnitudeValue, magnitudeUnit, date, type: 'Point', coordinates: [lon, lat] });
  const events = [
    { id: 'EONET_1', title: 'Tropical Cyclone Yani', closed: '2026-12-17T00:00:00Z', sources: [{ id: 'JTWC' }], geometry: [at('2026-12-12T00:00:00Z', -171.1, -7.6, 40, 'kts'), at('2026-12-11T18:00:00Z', -171.5, -7.7, 35, 'kts')] },
    { id: 'EONET_2', title: 'Tropical Cyclone 08P', closed: null, sources: [], geometry: [at('2026-12-22T00:00:00Z', 170, -15, 45, 'kts'), at('2026-12-22T06:00:00Z', 170.5, -15.4, 65, 'kts')] },
    { id: 'EONET_3', title: 'Severe storms in Texas', closed: null, sources: [], geometry: [at('2026-12-22T00:00:00Z', -97, 31, null, null)] },
  ];
  const [first, second, ...none] = cyclonesFrom({ events });
  assert.equal(none.length, 0);
  assert.deepEqual([first.id, first.name, first.over, first.path.length], ['2', '08P', false, 2]);
  assert.deepEqual([second.name, second.by, second.over], ['Yani', 'JTWC', true]);
  assert.deepEqual(second.path[0], [Date.parse('2026-12-11T18:00Z'), -7.7, -171.5, 35]); // oldest first
});
test('the size of an iceberg is from the ice center, and its way from NASA', () => {
  const at = (date, lat, lon) => ({ date, type: 'Point', coordinates: [lon, lat], magnitudeValue: 252, magnitudeUnit: 'NM^2' }),
    events = [
      { title: 'Iceberg D33B', geometry: [at('2026-01-01T00:00:00Z', -66, 30), at('2025-01-01T00:00:00Z', -66, 40), at('2026-12-18T00:00:00Z', -55.4, -35.8)] },
      { title: 'Iceberg A-81', geometry: [at('2026-12-02T00:00:00Z', -53, -38), at('2026-12-06T00:00:00Z', -53, 38), at('2026-12-10T00:00:00Z', -52.8, -37.6)] }, // someone forgot a minus
      { title: 'Sea ice off Alaska', geometry: [at('2026-01-01T00:00:00Z', 71, -150)] },
    ],
    // The start of the real table of December 18, 2026.
    csv = `\ufeffIceberg,Length (NM),Width (NM),Latitude,Longitude,Area (sqMI),Area (sqNM),Area (sqKM),Last Update
A81,28,25,-52.65,-37.39,444.59,335.72,1151.47,12/18/2026
D15A,51,22,-66.63,81.92,1172.77,885.59,3037.47,12/18/2026
D33B,21,12,-55.36,-35.72,94.61,71.44,245.05,12/18/2026
`,
    ice = bergsFrom({ events }, tableFrom(csv));
  assert.deepEqual(ice.map(b => [b.name, b.area, b.long, b.wide, b.path.length]), [['D15A', 3037, 94, 41, 1], ['A81', 1151, 52, 46, 3], ['D33B', 245, 39, 22, 3]]);
  assert.deepEqual(ice[2].path.at(-1), [Date.parse('2026-12-18T12:00Z'), -55.36, -35.72]);
  near(drift(ice[2].path.slice(0, 2)).straight, 452, 3, 'drift');
  assert.ok(ice[1].path.every(p => p[2] < 0), 'the mistake is left out');
  assert.deepEqual(bergsFrom({ events }, null).map(b => [b.name, b.area]), [['D33B', null], ['A81', null]]); // without the table
});

test('the name of an iceberg says where it is from', () => {
  assert.deepEqual([readName('A23A').quarter, readName('A23A').number, readName('A23A').parent], ['A', 23, 'A23']);
  assert.equal(readName('B52').parent, '');
  assert.equal(readName('D33AB').parent, 'D33A');
  assert.equal(readName('Titanic'), null);
});

test('the Smithsonian’s weekly report is read right', () => {
  const item = (title, vn, text) =>
    `<item><title>${title}</title><description>&lt;p&gt;${text}&lt;/p&gt;</description><link>https://volcano.si.edu/reports_weekly.cfm</link><guid isPermaLink="true">https://volcano.si.edu/reports_weekly.cfm#vn_${vn}</guid></item>`;
  const [a, b, c, ...none] = reportFrom(
    `<?xml version="1.0"?><rss><channel><title>Report</title>${item('Kilauea (United States) - Report for 17-23 December 2026 - Continuing Eruptive Activity', 332010, 'The eruption within Kilauea?s caldera continued, with lava at 1,150&amp;deg;C. Halema`uma`u was busy.')}${item(
      'Pelorus Reef (Tonga) - Report for 31 December 2026-6 January 2027 - New Eruptive Activity',
      243018,
      'It began &amp;amp; went on.',
    )}${item('Taal (Philippines) - Report for 17-23 December 2026 - New Unrest', 273070, 'It trembled.')}<item><title>Something else</title></item></channel></rss>`,
  );
  assert.equal(none.length, 0);
  assert.deepEqual([a.number, a.name, a.fresh, a.quiet], [332010, 'Kilauea', false, false]);
  assert.equal(a.text, 'The eruption within Kilauea’s caldera continued, with lava at 1,150°C. Halema’uma’u was busy.');
  assert.equal(new Date(a.until).toISOString().slice(0, 10), '2026-12-23');
  assert.deepEqual([b.fresh, new Date(b.until).toISOString().slice(0, 10), b.text], [true, '2027-01-06', 'It began & went on.']);
  assert.ok(c.quiet);
});

test('the list of volcanoes is whole', () => {
  const list = volcanoesFrom(data('volcanoes')),
    texts = data('volcano-texts'),
    fuji = list.find(v => v.name === 'Fujisan');
  assert.ok(list.length > 1200);
  assert.deepEqual([fuji.number, fuji.where, fuji.high, fuji.form, fuji.largest], [283030, 'Japan', 3776, 0, 5]);
  for (const v of list) {
    assert.ok(Math.abs(v.lat) <= 90 && Math.abs(v.lon) <= 180 && v.high > -6000 && v.high < 6900, v.name);
    assert.ok(v.form >= 0 && v.form <= 9 && v.where && !/,/.test(v.name), v.name);
    assert.match(texts[v.number], /^[\p{Lu}\d“][\s\S]{40,}[.)”]$/u, v.name);
  }
});

test('years are said the way people say them', () => {
  for (const [year, said] of [[2023, 'in 2023'], [1707, 'in 1707'], [850, 'around the year 850'], [-5677, 'about 7,700 years ago'], [79, 'about 1,900 years ago']]) assert.equal(yearWords(year, 2026), said);
});

test('fires are gathered in cells, and come out where they went in', () => {
  const head = 'latitude,longitude,bright_ti4,scan,track,acq_date,acq_time,satellite,confidence,version,bright_ti5,frp,daynight',
    fire = (lat, lon, frp, sure = 'nominal', day = '2026-12-22') => `${lat},${lon},330,0.4,0.4,${day},0112,N20,${sure},2.0NRT,290,${frp},N`,
    { count, day, cells } = fireCells([head, fire(-9.31, 20.01, 12), fire(-9.32, 20.02, 4, 'high', '2026-12-23'), fire(48.05, 179.99, 1), fire(10, 10, 5, 'low')].join('\n'));
  assert.deepEqual([count, day, cells.length], [3, '2026-12-23', 2]);
  const [east, congo] = unpackFires(packFires(cells).buffer);
  near(congo.lat, -9.3, 0.11, 'latitude');
  near(congo.lon, 20.1, 0.11, 'longitude');
  near(congo.heat, 16, 0.6, 'heat');
  assert.equal(congo.count, 2);
  near(east.lon, 179.9, 0.11, 'longitude at the date line');
});

test('the archive of storms is read right', () => {
  const csv = 'time,latitude,longitude,usa_wind\nUTC,degrees_north,degrees_east,kts\n2023-02-06T00:00:00Z,-12.0,115.8,35.0\n2023-02-06T03:00:00Z,-12.1,115.2,37.0\n2023-02-06T06:00:00Z,-12.2,253.6,40.0\n2023-02-06T12:00:00Z,-12.2,114.0,NaN\n';
  assert.deepEqual(pathFrom(csv), [
    [Date.parse('2023-02-06T00:00Z'), -12, 115.8, 35],
    [Date.parse('2023-02-06T06:00Z'), -12.2, -106.4, 40],
  ]);
  // The other place has every storm in one file.
  const all = 'SID,SEASON,NAME,ISO_TIME,LAT,LON,USA_WIND\n ,Year, , ,degrees_north,degrees_east,kts\n1,2025,RAGASA,2025-09-18 06:00:00,14.2,132.4,35\n1,2025,RAGASA,2025-09-18 09:00:00,14.3,132.1, \n2,2025,NEOGURI,2025-09-18 06:00:00,20,160,45\n3,2021,RAGASA,2021-09-18 06:00:00,20,160,45\n';
  assert.deepEqual(pathFrom(all, 'Ragasa', 2025), [[Date.parse('2025-09-18T06:00Z'), 14.2, 132.4, 35]]);
});
