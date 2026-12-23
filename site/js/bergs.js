// Icebergs: what their names say, how large they are, and how far they have drifted.
import { angle } from './math.js';
import { compass } from './astro.js';

const MILE = 1.852, // a nautical mile, in km
  DAY = 864e5;

/**
 * The name of an iceberg says where it was first seen: A to D for the four quarters of Antarctica, going west from Greenwich. The
 * number counts them, and more letters mean that it is a piece of a larger one. So the US National Ice Center has named them since 1978.
 */
const FROM = {
  A: 'the Weddell Sea or the Bellingshausen Sea, south of the Atlantic',
  B: 'the Amundsen Sea or the eastern Ross Sea, south of the Pacific',
  C: 'the western Ross Sea or the coast south of Australia',
  D: 'the coast south of the Indian Ocean and Africa',
};
export function readName(name) {
  const [, quarter, number, pieces] = name.match(/^([A-D])(\d+)([A-Z]*)$/) ?? [];
  return quarter ? { quarter, number: +number, pieces, parent: pieces && quarter + number + pieces.slice(0, -1), from: FROM[quarter] } : null;
}

const upAt = ([, lat, lon]) => compass(lat, lon).up;
/** How far it has come since it was first followed, in km: along its path, and in a straight line. */
export function drift(path) {
  const ups = path.map(upAt);
  return { along: ups.slice(1).reduce((sum, up, i) => sum + angle(ups[i], up) * 6371, 0), straight: angle(ups[0], ups.at(-1)) * 6371 };
}

/** The US National Ice Center's table of every iceberg that it follows: how large each is, in km and square km, and where it was last seen. */
export function tableFrom(csv) {
  const [head, ...lines] = csv
      .replace(/^\ufeff/, '')
      .trim()
      .split(/\r?\n/)
      .map(line => line.split(',').map(s => s.trim())),
    [name, long, wide, lat, lon, area, seen] = ['Iceberg', 'Length (NM)', 'Width (NM)', 'Latitude', 'Longitude', 'Area (sqKM)', 'Last Update'].map(title => head.indexOf(title));
  return lines
    .map(f => ({
      name: f[name],
      area: Math.round(f[area]) || null,
      long: Math.round(f[long] * MILE) || null,
      wide: Math.round(f[wide] * MILE) || null,
      at: [Date.parse(`${f[seen]} 12:00 UTC`), +f[lat], +f[lon]],
    }))
    .filter(b => readName(b.name ?? '') && b.at.every(Number.isFinite));
}

/** Icebergs drift by up to some 40 km a day. If one was much faster both on its way to a place and away from it, someone made a mistake. */
const tidy = path => {
  const hasty = (a, b) => a && b && angle(upAt(a), upAt(b)) * 6371 > 60 + (80 * (b[0] - a[0])) / DAY;
  return path.filter((p, i) => !(hasty(path[i - 1], p) && hasty(p, path[i + 1])));
};
/**
 * Every iceberg there is, largest first, with its `path`: a list of [time, latitude, longitude]. NASA's list of natural events knows where
 * they have been. It takes their length times their width for their size, though, which can be three times too much, and it has lost sight
 * of some, so the rest is from the table. Without a table we don't know how large they are, and leave out those not seen lately.
 */
export function bergsFrom({ events }, table) {
  const paths = new Map(
    events.map(({ title, geometry }) => [
      title.match(/\b([A-D])-?(\d+[A-Z]*)\b/)?.slice(1).join(''),
      geometry
        .filter(g => g.type === 'Point')
        .map(g => [Date.parse(g.date), g.coordinates[1], g.coordinates[0]])
        .sort((a, b) => a[0] - b[0]),
    ]),
  );
  if (table)
    return table
      .map(({ at, ...b }) => ({ ...b, path: tidy([...(paths.get(b.name) ?? []).filter(p => p[0] < at[0] - DAY / 2), at]) }))
      .sort((a, b) => b.area - a.area);
  const latest = Math.max(...[...paths.values()].map(path => path.at(-1)?.[0] ?? 0));
  return [...paths].filter(([name, path]) => name && path.at(-1)?.[0] > latest - 90 * DAY).map(([name, path]) => ({ name, area: null, long: null, wide: null, path: tidy(path) }));
}
