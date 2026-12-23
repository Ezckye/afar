// Asteroids that come close to the Earth: those of these weeks, a few great passes, some that hit, and some that stayed for a while as a second
// moon. When and how close is from JPL's list of close approaches, and the way they take past us from its Horizons service.
import { get, save, sleep } from '../lib.mjs';
import { DAY } from '../../site/js/astro.js';
import { EACH, LUNAR, below, closest, closestToMoon, placeAt, spanOf } from '../../site/js/passes.js';

const LIST = 'https://ssd-api.jpl.nasa.gov/cad.api',
  PATHS = 'https://ssd.jpl.nasa.gov/api/horizons.api',
  // Everything near the Earth that has been followed for less than two months, with the first night on which it was seen.
  FRESH =
    'https://ssd-api.jpl.nasa.gov/sbdb_query.api?fields=pdes,first_obs&sb-group=neo&sb-cdata=' + encodeURIComponent('{"AND":["data_arc|LT|61"]}'),
  AU = 149597870.7;

/** How many days back and ahead we look, and how far away a pass still counts, in times the Moon's distance. */
const BACK = 30,
  AHEAD = 60,
  WITHIN = 10;

/** Passes that people remember, or will. Of each, the days between which it happens. */
const GREAT = [
  ['137108', '2027-08-05', '2027-08-09'],
  ['153814', '2028-06-24', '2028-06-28'],
  ['99942', '2029-04-11', '2029-04-15'],
  ['2024 YR4', '2032-12-20', '2032-12-24'],
  ['2026 JH2', '2026-05-16', '2026-05-20'],
  ['2025 UC11', '2025-10-29', '2025-10-31'],
  ['2024 MK', '2024-06-27', '2024-07-01'],
  ['2023 BU', '2023-01-25', '2023-01-28'],
  ['2020 VT4', '2020-11-12', '2020-11-14'],
  ['2019 OK', '2019-07-23', '2019-07-26'],
  ['367943', '2013-02-14', '2013-02-17'],
  ['308635', '2011-11-06', '2011-11-10'],
];
/** Those that were found before they hit, when they came down, and about where. See Wikipedia, "List of predicted asteroid impacts on Earth". */
const HITS = [
  ['2008 TC3', '2008-10-07T02:45:40Z', 20.9, 31.8],
  ['2014 AA', '2014-01-02T03:04:00Z', 13.1, -44.2],
  ['2018 LA', '2018-06-02T16:44:00Z', -21.3, 23.3],
  ['2019 MO', '2019-06-22T21:25:00Z', 14.9, -66.2],
  ['2022 EB5', '2022-03-11T21:22:00Z', 70, -9.1],
  ['2022 WJ1', '2022-11-19T08:26:00Z', 43, -81.7],
  ['2023 CX1', '2023-02-13T02:59:00Z', 49.8, 0.4],
  ['2024 BX1', '2024-01-21T00:32:00Z', 52.6, 12.6],
  ['2024 RW1', '2024-09-04T16:39:00Z', 18, 122.9],
  ['2024 UQ', '2024-10-22T10:54:00Z', 30, -136],
  ['2024 XA1', '2024-12-03T16:14:00Z', 60.9, 119.5],
  ['2026 RW1', '2026-09-06T16:07:00Z', null, null],
];
/** Those that went around us for a while, and from when to when we show them. */
const MOONS = [
  ['2006 RH120', '2006-04-01', '2007-10-15'],
  ['2020 CD3', '2018-06-01', '2020-06-15'],
  ['2024 PT5', '2024-07-20', '2025-02-10'],
  ['2026 QQ8', '2026-03-01', '2027-01-10'],
];

/* ---------- Clocks ---------- */

/** JPL's times are even. Our clocks run behind them by so many seconds, since these dates. */
const BEHIND = [[2017, 0, 69.184], [2015, 6, 68.184], [2012, 6, 67.184], [2009, 0, 66.184], [2006, 0, 65.184]].map(([y, m, s]) => [Date.UTC(y, m), s]),
  behind = ms => 1000 * (BEHIND.find(([since]) => ms >= since) ?? BEHIND.at(-1))[1];
/** Between days since 4713 BC, on JPL's clock, and milliseconds since 1970 on ours. */
export const fromJulian = jd => {
  const even = (jd - 2440587.5) * DAY;
  return even - behind(even);
};
export const toJulian = ms => (ms + behind(ms)) / DAY + 2440587.5;

/* ---------- When and how close ---------- */

/** One row of the list. Its names are in one text, such as " 99942 Apophis (2004 MN4)". */
export function readPass(row, fields) {
  const r = Object.fromEntries(fields.map((f, i) => [f, row[i]])),
    [, number, name, first] = (r.fullname ?? '').match(/^\s*(\d+)?\s*([^()]*?)\s*\(([^()]+)\)\s*$/) ?? [],
    [, days, hours, minutes] = (r.t_sigma_f ?? '').match(/^(?:(\d+)_)?(\d+):(\d+)$/) ?? [],
    km = x => Math.round(+x * AU);
  return {
    des: r.des,
    number: +number || 0,
    name: name || '',
    first: first ?? r.des,
    at: Math.round(fromJulian(+r.jd)),
    km: km(r.dist),
    least: km(r.dist_min),
    most: km(r.dist_max),
    vague: Math.round(((+days || 0) * 24 + (+hours || 0) + (+minutes || 0) / 60) * 10) / 10, // hours, either way
    v: +(+r.v_rel).toFixed(2),
    far: +(+r.v_inf).toFixed(2), // how fast before it began to fall toward us
    h: r.h === null || r.h === undefined ? null : +r.h,
    wide: r.diameter ? +r.diameter : null,
    body: r.body ?? 'Earth',
  };
}
async function list(query, maxAge) {
  const { fields, data = [] } = await get(`${LIST}?${new URLSearchParams({ diameter: 'true', fullname: 'true', ...query })}`, { as: 'json', maxAge });
  return data.map(row => readPass(row, fields));
}

/* ---------- Which way ---------- */

/** The rows of an answer from Horizons, each a day and six numbers. */
export const readRows = text =>
  (text.split('$$SOE')[1]?.split('$$EOE')[0] ?? '')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map(l => l.split(',').map(s => s.trim()))
    .map(r => [+r[0], ...r.slice(2, 8).map(Number)]);

/** Where something is at some moments, seen from the middle of the Earth. A list that is too long for an address is asked for in parts. */
async function states(des, times, maxAge) {
  const out = [];
  let most = Infinity; // some paths end, because the thing itself did
  for (let i = 0; i < times.length; i += 60) {
    let some = times.slice(i, i + 60).filter(t => t < most);
    for (let tries = 0; some.length && tries < 3; tries++) {
      const q = {
        format: 'json',
        COMMAND: /^\d+$/.test(des) ? `'${des};'` : `'DES=${des};'`,
        OBJ_DATA: "'NO'",
        MAKE_EPHEM: "'YES'",
        EPHEM_TYPE: "'VECTORS'",
        CENTER: "'500@399'",
        TLIST: some.map(t => `'${toJulian(t).toFixed(7)}'`).join(' '),
        TLIST_TYPE: "'JD'",
        TIME_TYPE: "'TDB'",
        REF_PLANE: "'FRAME'",
        REF_SYSTEM: "'ICRF'",
        OUT_UNITS: "'KM-S'",
        VEC_TABLE: "'2'",
        VEC_CORR: "'NONE'",
        CSV_FORMAT: "'YES'",
      };
      // It takes %20 for a space, but not every server takes a plus.
      const address = Object.entries(q).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&'),
        { result = '', error = '' } = await get(`${PATHS}?${address}`, { as: 'json', maxAge }),
        text = result + error,
        end = text.match(/No ephemeris for target .* after A\.D\. (\d{4}-[A-Za-z]{3}-\d{2} \d{2}:\d{2}(?::\d{2})?)/);
      await sleep(250);
      if (end) {
        const last = Date.parse(end[1] + 'Z');
        most = last - behind(last) - 1000;
        some = [...some.filter(t => t < most), most];
        continue;
      }
      const rows = readRows(text);
      if (rows.length !== some.length) throw new Error(`${des}: ${text.trim().split('\n').slice(-3).join(' ').slice(0, 200)}`);
      out.push(...rows.map((r, k) => [some[k], ...r.slice(1)]));
      break;
    }
  }
  return out;
}

/** Moments around a pass, in milliseconds from it: close together near the Earth, and farther and farther apart. */
export function around(km, v, before, after = before, step = 0.5) {
  const beat = (km / v) * 1000,
    out = [0];
  for (const [side, end] of [[-1, before], [1, after]]) {
    for (let k = 1; ; k++) {
      const t = beat * Math.sinh(k * step);
      if (t > end * 0.75) break;
      out.push(side * t);
    }
    if (end) out.push(side * end);
  }
  return out.sort((a, b) => a - b);
}
/** The rows as one list of whole numbers, counted from the moment `at`. */
export const packed = (rows, at) => rows.flatMap(([t, x, y, z, u, v, w]) => [Math.round((t - at) / 100) / 10, ...[x, y, z].map(Math.round), ...[u, v, w].map(s => Math.round(s * 1e4) / 10)]);

/** So long before and after a pass is the thing within 12 times the Moon's distance, but at least three days and at most three weeks. */
const daysOf = v => Math.min(21, Math.max(3, (12 * LUNAR) / v / 86400)) * DAY;

async function withPath(pass, { step, also = [], maxAge }) {
  const reach = daysOf(pass.far),
    times = [...around(pass.km, pass.v, reach, reach, step).map(t => pass.at + t), ...also].map(Math.round).sort((a, b) => a - b),
    path = packed(await states(pass.des, times, maxAge), pass.at),
    { body: _body, ...rest } = pass,
    whole = { ...rest, path },
    moon = closestToMoon(whole);
  if (moon.km < LUNAR * 0.6) whole.moon = { at: Math.round(moon.at), km: Math.round(moon.km) };
  return whole;
}
/** What came out, in one line, and how far the path is off from the list where it is closest. */
function tell(p, more = '') {
  const c = closest(p);
  console.log(
    `  ${new Date(p.at).toISOString().slice(0, 16)}  ${p.name || p.first}: ${(p.km / LUNAR).toFixed(2)} times the Moon, ${p.v} km/s, H ${p.h}, ${p.path.length / EACH} points, ${Math.round(c.km - p.km)} km and ${Math.round((c.at - p.at) / 1000)} s off${p.moon ? `, ${p.moon.km} km from the Moon` : ''}${p.seen ? `, first seen ${p.seen}` : ''}${more}`,
  );
}

/* ---------- Each of the lists ---------- */

async function lately(now) {
  const day = ms => new Date(ms).toISOString().slice(0, 10),
    all = await list({ 'date-min': day(now - BACK * DAY), 'date-max': day(now + AHEAD * DAY), 'dist-max': `${WITHIN}LD`, sort: 'date' }),
    out = [];
  const seen = await get(FRESH, { as: 'json', maxAge: 4 }).then(
    r => new Map(r.data),
    e => (console.warn(`  first seen: ${e.message}`), new Map()),
  );
  for (const pass of all) {
    try {
      const p = await withPath({ ...pass, seen: seen.get(pass.des) ?? null }, { step: 0.5, maxAge: 24 * 9 });
      tell(p);
      out.push(p);
    } catch (e) {
      console.warn(`  no path: ${e.message}`);
    }
  }
  if (out.length < all.length / 2) throw new Error(`paths for only ${out.length} of ${all.length}`);
  return out;
}

const RARELY = 24 * 9.5; // hours. What is over does not change, and copies are kept for ten days
async function great() {
  const out = [];
  for (const [des, from, to] of GREAT) {
    try {
      const all = await list({ des, 'date-min': from, 'date-max': to, 'dist-max': '0.05', body: 'ALL' }, RARELY),
        pass = all.filter(p => p.body === 'Earth').sort((a, b) => a.km - b.km)[0],
        moon = all.filter(p => p.body === 'Moon').sort((a, b) => a.km - b.km)[0],
        // Close to the Moon the path bends a second time.
        also = moon && moon.km < 1.5e5 ? around(moon.km, moon.v, 4 * 36e5, 4 * 36e5, 0.5).map(t => moon.at + t) : [],
        p = await withPath(pass, { step: 0.3, also, maxAge: RARELY });
      tell(p);
      out.push(p);
    } catch (e) {
      console.warn(`  no path: ${e.message}`);
    }
  }
  return out;
}

/** Where the air is thick enough to stop them, more or less, in km above the ground. */
const AIR = 40;
async function hits() {
  const out = [];
  for (const [des, when, lat, lon] of HITS) {
    try {
      const at = Date.parse(when),
        falls = around(150, 15, 9 * DAY, 90e3, 0.35).map(t => at + t),
        rows = await states(des, falls, RARELY),
        rough = { at, path: packed(rows, at) };
      // Cut it off where it comes down.
      let [a, b] = [at - 36e5, spanOf(rough)[1]];
      const up = ms => below(placeAt(rough, ms), ms).up;
      if (up(b) < AIR)
        while (b - a > 50) {
          const m = (a + b) / 2;
          if (up(m) > AIR) a = m;
          else b = m;
        }
      const end = Math.round(b),
        path = packed([...rows.filter(r => r[0] < end - 500), ...(await states(des, [end], RARELY))], end),
        last = placeAt({ at: end, path }, end),
        ground = below(last, end),
        off = lat === null ? null : Math.round(Math.hypot(ground.lat - lat, (ground.lon - lon) * Math.cos((lat * Math.PI) / 180)) * 111),
        [vx, vy, vz] = path.slice(-3),
        p = { des, number: 0, name: '', first: des, at: end, km: Math.round(Math.hypot(...last)), v: Math.round(Math.hypot(vx, vy, vz) / 10) / 100, lat: +ground.lat.toFixed(2), lon: +ground.lon.toFixed(2), path };
      console.log(`  ${new Date(end).toISOString().slice(0, 19)}  ${des}: down at ${p.lat}, ${p.lon}, ${off} km from where it was seen, ${Math.round(ground.up)} km up, ${p.v} km/s, ${path.length / EACH} points`);
      out.push(p);
    } catch (e) {
      console.warn(`  no path: ${e.message}`);
    }
  }
  return out;
}

async function moons() {
  const out = [];
  for (const [des, from, to] of MOONS) {
    try {
      const [a, b] = [Date.parse(from), Date.parse(to)],
        near = await list({ des, 'date-min': from, 'date-max': to, 'dist-max': '0.02', sort: 'date' }, RARELY),
        times = near.flatMap(p => around(p.km, p.v, 6 * DAY, 6 * DAY, 0.6).map(t => p.at + t)).filter(t => t > a && t < b);
      for (let t = a; t <= b; t += 3 * DAY) times.push(t);
      times.sort((x, y) => x - y);
      const some = times.filter((t, i) => !i || t - times[i - 1] > 20e3).map(Math.round),
        best = near.toSorted((x, y) => x.km - y.km)[0],
        { body: _body, ...rest } = best ?? { des, number: 0, name: '', first: des, at: a, km: 0, v: 1 },
        p = { ...rest, path: packed(await states(des, some, RARELY), rest.at), near: near.map(n => [n.at, n.km]) };
      tell(p, `, close ${near.length} times`);
      out.push(p);
    } catch (e) {
      console.warn(`  no path: ${e.message}`);
    }
  }
  return out;
}

export async function passes(now = Date.now()) {
  const out = { from: 'JPL', at: new Date(now).toISOString(), since: now - BACK * DAY, until: now + AHEAD * DAY, within: WITHIN, now: await lately(now), great: await great(), hits: await hits(), moons: await moons() };
  await save('passes.json', out);
  if (process.env.GITHUB_ACTIONS) for (const some of JSON.stringify(out).match(/.{1,4000}/gs)) console.log(`PASSES ${some}`); // to start the page with
  return { now: out.now.length, great: out.great.length, hits: out.hits.length, moons: out.moons.length };
}
