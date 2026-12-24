// Where things are, from JPL's Horizons service: rows of positions and speeds at the moments we ask for, or the shape of a path around the Sun.
import { get, sleep } from './lib.mjs';
import { DAY } from '../site/js/astro.js';

const PATHS = 'https://ssd.jpl.nasa.gov/api/horizons.api',
  /** From where to measure: the middle of the Earth, or of the Sun. */
  EARTH = "'500@399'",
  SUN = "'500@10'";

/** JPL's times are even. Our clocks run behind them by so many seconds, since these dates. */
const BEHIND = [[2017, 0, 69.184], [2015, 6, 68.184], [2012, 6, 67.184], [2009, 0, 66.184], [2006, 0, 65.184]].map(([y, m, s]) => [Date.UTC(y, m), s]),
  behind = ms => 1000 * (BEHIND.find(([since]) => ms >= since) ?? BEHIND.at(-1))[1];
/** Between days since 4713 BC, on JPL's clock, and milliseconds since 1970 on ours. */
export const fromJulian = jd => {
  const even = (jd - 2440587.5) * DAY;
  return even - behind(even);
};
export const toJulian = ms => (ms + behind(ms)) / DAY + 2440587.5;

/** The rows of an answer from Horizons, each a day and six numbers. */
export const readRows = text =>
  (text.split('$$SOE')[1]?.split('$$EOE')[0] ?? '')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map(l => l.split(',').map(s => s.trim()))
    .map(r => [+r[0], ...r.slice(2, 8).map(Number)]);

/** One question to it. The answer is a long text. */
async function ask(query, maxAge) {
  const all = { format: 'json', OBJ_DATA: "'NO'", MAKE_EPHEM: "'YES'", TIME_TYPE: "'TDB'", TLIST_TYPE: "'JD'", REF_SYSTEM: "'ICRF'", CSV_FORMAT: "'YES'", ...query },
    // It takes %20 for a space, but not every server takes a plus.
    address = Object.entries(all).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&'),
    { result = '', error = '' } = await get(`${PATHS}?${address}`, { as: 'json', maxAge });
  await sleep(250);
  return result + error;
}
/** The last words of an answer that is of no use. They say why. */
const lastWords = text => text.trim().split('\n').slice(-3).join(' ').slice(0, 200);

/**
 * Where something is at some moments, in km from the middle of the Earth, and how it moves, in km a second. `what` is how Horizons finds it, such
 * as 99942; or DES=1P;CAP;NOFRAG. A list that is too long for an address is asked for in parts. Some paths end, because the thing itself did:
 * then the last moment is when it did.
 */
export async function states(what, times, { maxAge = 0 } = {}) {
  const out = [];
  let most = Infinity;
  for (let i = 0; i < times.length; i += 60) {
    let some = times.slice(i, i + 60).filter(t => t < most);
    for (let tries = 0; some.length && tries < 3; tries++) {
      const text = await ask(
          {
            COMMAND: `'${what}'`,
            EPHEM_TYPE: "'VECTORS'",
            CENTER: EARTH,
            TLIST: some.map(t => `'${toJulian(t).toFixed(7)}'`).join(' '),
            REF_PLANE: "'FRAME'",
            OUT_UNITS: "'KM-S'",
            VEC_TABLE: "'2'",
            VEC_CORR: "'NONE'",
          },
          maxAge,
        ),
        end = text.match(/No ephemeris for target .* after A\.D\. (\d{4}-[A-Za-z]{3}-\d{2} \d{2}:\d{2}(?::\d{2})?)/);
      if (end) {
        const last = Date.parse(end[1] + 'Z');
        most = last - behind(last) - 1000;
        some = [...some.filter(t => t < most), most];
        continue;
      }
      const rows = readRows(text);
      if (rows.length !== some.length) throw new Error(`${what}: ${lastWords(text)}`);
      out.push(...rows.map((r, k) => [some[k], ...r.slice(1)]));
      break;
    }
  }
  return out;
}

/**
 * The path around the Sun that something is on at a moment, as if nothing else pulled on it: how close it comes in au, its shape, three angles
 * from the plane of the Earth's path in degrees, and when it is closest to the Sun, in ms.
 */
export async function pathAt(what, ms, { maxAge = 0 } = {}) {
  const text = await ask({ COMMAND: `'${what}'`, EPHEM_TYPE: "'ELEMENTS'", CENTER: SUN, TLIST: `'${toJulian(ms).toFixed(5)}'`, REF_PLANE: "'ECLIPTIC'", OUT_UNITS: "'AU-D'" }, maxAge),
    [row] = readRows(text);
  if (!row) throw new Error(`${what}: ${lastWords(text)}`);
  const [, e, q, i, node, w, tp] = row;
  return { name: text.match(/Target body name: (.+?)\s+\{/)?.[1] ?? '', q, e, i, w, node, tp: fromJulian(tp) };
}

/** Moments around a pass, in milliseconds from it: close together where it is nearest, and farther and farther apart. */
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
