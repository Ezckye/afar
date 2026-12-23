// Storms that turn: hurricanes, typhoons and cyclones. They are the same thing, and which name one gets depends on the ocean it is over.
import { DEG, angle, clamp, dot, slerp } from './math.js';
import { compass } from './astro.js';

const HOUR = 36e5,
  DAY = 24 * HOUR;
/** Kilometers an hour in one knot. Storms are measured in knots, by the strongest wind that lasts for a minute. */
export const KNOT = 1.852;
/** From how many knots on a storm has a name, and then each step of the Saffir–Simpson scale. */
const STEPS = [34, 64, 83, 96, 113, 137];
/** How strong it is: 1 to 5 on the scale, 0 for a tropical storm, and -1 for less than that. */
export const strength = knots => STEPS.filter(step => knots >= step).length - 1;

/** What a strong one is called where it is. */
export const kindOf = ({ lat, lon }) => (lat < 0 || (lon > 20 && lon < 100) ? 'cyclone' : lon >= 100 ? 'typhoon' : 'hurricane');
/** In words: “category 4 typhoon”, “tropical storm”. */
export function inWords({ lat, lon, knots }) {
  const s = strength(knots);
  return s > 0 ? `category ${s} ${kindOf({ lat, lon })}` : s === 0 ? 'tropical storm' : 'tropical depression';
}

const upAt = ([, lat, lon]) => compass(lat, lon).up;
/**
 * A storm has a `path`: a list of [time, latitude, longitude, knots], oldest first. This is where it was at some moment, and how strong,
 * or at the start or the end of its path if that is nearer.
 */
export function whereAt(path, ms) {
  let i = path.findIndex(p => p[0] > ms);
  if (i < 0) i = path.length;
  const a = path[Math.max(0, i - 1)],
    b = path[Math.min(path.length - 1, i)],
    t = b[0] > a[0] ? clamp((ms - a[0]) / (b[0] - a[0])) : 0,
    [x, y, z] = slerp(upAt(a), upAt(b), t);
  return { lat: Math.asin(clamp(z, -1, 1)) * DEG, lon: Math.atan2(y, x) * DEG, knots: a[3] + (b[3] - a[3]) * t };
}
/** How far it has come, in km. */
export const lengthOf = path => path.slice(1).reduce((sum, p, i) => sum + angle(upAt(path[i]), upAt(p)) * 6371, 0);
/** The strongest it got. */
export const peakOf = path => path.reduce((best, p) => (p[3] > best[3] ? p : best));

/** Which way something is going, in degrees from north, and how many km an hour, by the end of its path: the last half day, or so many hours. */
export function courseOf(path, hours = 11) {
  const b = path.at(-1),
    a = path.findLast(p => p[0] <= b[0] - hours * HOUR) ?? path[0],
    { up, north, east } = compass(a[1], a[2]),
    to = upAt(b);
  return { way: (Math.atan2(dot(to, east), dot(to, north)) * DEG + 360) % 360, speed: (angle(up, to) * 6371) / ((b[0] - a[0]) / HOUR || 1) };
}
/**
 * Until it has a name, a storm goes by its number this season and a letter for its part of the ocean. The Arabian Sea and the Bay of Bengal
 * (A and B) are counted together, and so are the oceans south of the equator (S and P).
 */
const SEAS = {
  L: 'in the Atlantic',
  E: 'in the eastern Pacific',
  C: 'in the central Pacific',
  W: 'in the western Pacific',
  A: 'in the northern Indian Ocean',
  B: 'in the northern Indian Ocean',
  S: 'south of the equator',
  P: 'south of the equator',
};
export function unnamed(name) {
  const [, number, sea] = name.match(/^(\d\d)([A-Z])$/) ?? [];
  return SEAS[sea] ? { number: +number, sea: SEAS[sea] } : null;
}

/** The satellites that photograph the whole Earth every day pass over around half past one in the afternoon, wherever they are. */
export const passOver = (day, lon) => day + ((((13.5 - lon / 15) % 24) + 24) % 24) * HOUR;
/** Every day of a storm that there is a photograph of: when it was taken, and where the storm was then. */
export function daysOf(path) {
  const first = path[0][0],
    last = path.at(-1)[0],
    days = [];
  for (let day = Math.floor(first / DAY) * DAY; day <= last; day += DAY) {
    let ms = day + DAY / 2;
    for (let i = 0; i < 4; i++) ms = passOver(day, whereAt(path, ms).lon); // it moves while we look for it
    if (ms >= first - 3 * HOUR && ms <= last + 3 * HOUR) days.push({ ms, date: new Date(day).toISOString().slice(0, 10), ...whereAt(path, ms) });
  }
  return days;
}

/** Storms as NASA's list of natural events has them. The ones that ended lately come after the ones that are still going. */
export function cyclonesFrom({ events }) {
  return events
    .map(({ id, title, closed, geometry, sources }) => {
      const path = geometry
          .filter(g => g.type === 'Point' && g.magnitudeUnit === 'kts' && g.magnitudeValue > 0)
          .map(g => [Date.parse(g.date), g.coordinates[1], g.coordinates[0], g.magnitudeValue])
          .sort((a, b) => a[0] - b[0]),
        [, name] = title.match(/(?:Hurricane|Typhoon|Cyclone|Storm|Depression)\s+(.+)$/) ?? [, title];
      return { id: id.replace('EONET_', ''), name, by: sources?.[0]?.id ?? '', over: !!closed, path };
    })
    .filter(c => c.path.length > 1)
    .sort((a, b) => a.over - b.over || peakOf(b.path)[3] - peakOf(a.path)[3]);
}
