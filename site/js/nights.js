// Whether clouds were in front of the Moon in the nights of long ago: what to ask the weather archive of Open-Meteo for, and what its answer says. app/nights.js does the asking.
import { DAY } from './astro.js';
import { fullsFrom, highest, keyOf } from './fulls.js';

/** The archive begins with this year. */
export const EARLIEST = 1940;
const HOUR = 36e5,
  /** So many days it takes until a night is in it. */
  LATE = 7 * DAY,
  /** So long before and after the Moon stands highest we look at the clouds. */
  AROUND = 1.6 * HOUR,
  /** With more clouds than this, one doesn't get to see it, or hardly. */
  HIDDEN = 0.75;

/** The nights of all full Moons of a decade, like 1990, over a place: [{ key, ms }], with the moment when it stood highest. Only those that are in the archive by now. */
export function nightsOf(place, decade, now) {
  const from = Date.UTC(Math.max(decade, EARLIEST), 0, 2),
    to = Math.min(Date.UTC(decade + 10, 0, 2), now - LATE);
  return fullsFrom(from, 125)
    .filter(full => full < to)
    .map(full => ({ key: keyOf(full), ms: highest(place, full) }));
}
/** The decades that somebody has seen, each by its first year, the latest first. */
export function decadesFrom(from, now) {
  const [first, last] = [from, now].map(ms => Math.floor(new Date(ms).getUTCFullYear() / 10) * 10);
  return Array.from({ length: Math.max(0, (last - Math.max(first, EARLIEST)) / 10 + 1) }, (_, i) => last - 10 * i);
}
const dayOf = ms => new Date(ms).toISOString().slice(0, 10);
/** The address to ask: one short span of days for each night. Always whole decades are asked for, so that nobody can tell from it when the visitor was born. */
export const addressFor = ({ lat, lon }, nights) =>
  `https://archive-api.open-meteo.com/v1/archive?${new URLSearchParams({
    latitude: lat.toFixed(1),
    longitude: lon.toFixed(1),
    start_date: nights.map(({ ms }) => dayOf(ms - AROUND)).join(),
    end_date: nights.map(({ ms }) => dayOf(ms + AROUND)).join(),
    hourly: 'cloud_cover_low,cloud_cover_mid',
    models: 'era5',
    timeformat: 'unixtime',
    timezone: 'UTC',
  })}`.replaceAll('%2C', ',');
/** How much of the sky was behind clouds, from 0 to 1, or null if the archive has nothing for that night. Only those up to six kilometers count: through higher ones, which are thin, the Moon shines. */
export function hiddenIn(span, ms) {
  const { time = [], cloud_cover_low: low = [], cloud_cover_mid: mid = [] } = span?.hourly ?? {},
    there = time.flatMap((t, i) => (Math.abs(t * 1000 - ms) <= AROUND && Number.isFinite(low[i]) && Number.isFinite(mid[i]) ? [1 - (1 - low[i] / 100) * (1 - mid[i] / 100)] : []));
  return there.length ? there.reduce((a, b) => a + b) / there.length : null;
}
/** What to keep of an answer: one sign for each night, how many ninths of the sky were behind clouds, or a dash. */
export const packed = (nights, answer) => nights.map(({ ms }, i) => hiddenIn([answer].flat()[i], ms)).map(v => (v === null ? '-' : Math.round(v * 9))).join('');
/** And back: the day of each full Moon, and how much of the sky was behind clouds. */
export const unpacked = (nights, kept) => nights.flatMap(({ key }, i) => (/\d/.test(kept[i] ?? '-') ? [[key, Number(kept[i]) / 9]] : []));
/** Whether one didn't get to see it. */
export const wasHidden = share => share > HIDDEN;
