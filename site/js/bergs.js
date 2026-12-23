// Icebergs: what their names say, how large they are, and how far they have drifted.
import { angle } from './math.js';
import { compass } from './astro.js';

/** Square kilometers in a square nautical mile, which is how icebergs are measured. */
export const MILE2 = 3.43;

/**
 * The name of an iceberg says where it was first seen: A to D for the four quarters of Antarctica, going west from Greenwich. The
 * number counts them, and more letters mean that it is a piece of a larger one.
 */
const FROM = {
  A: ['the Weddell Sea', 'between Greenwich and 90° west'],
  B: ['the Amundsen and Ross Seas', 'between 90° west and 180°'],
  C: ['the coast south of Australia', 'between 180° and 90° east'],
  D: ['the coast south of Africa and the Indian Ocean', 'between 90° east and Greenwich'],
};
export function readName(name) {
  const [, quarter, number, pieces] = name.match(/^([A-D])(\d+)([A-Z]*)$/) ?? [];
  return quarter ? { quarter, number: +number, pieces, parent: pieces && quarter + number + pieces.slice(0, -1), from: FROM[quarter][0], where: FROM[quarter][1] } : null;
}

const upAt = ([, lat, lon]) => compass(lat, lon).up;
/** How far it has come since it was first followed, in km: along its path, and in a straight line. */
export function drift(path) {
  const ups = path.map(upAt);
  return { along: ups.slice(1).reduce((sum, up, i) => sum + angle(ups[i], up) * 6371, 0), straight: angle(ups[0], ups.at(-1)) * 6371 };
}

/** Icebergs as NASA's list of natural events has them, largest first. A path is a list of [time, latitude, longitude, square km]. */
export function bergsFrom({ events }) {
  return events
    .map(({ id, title, geometry }) => {
      const path = geometry
        .filter(g => g.type === 'Point')
        .map(g => [Date.parse(g.date), g.coordinates[1], g.coordinates[0], g.magnitudeUnit === 'NM^2' && g.magnitudeValue ? Math.round(g.magnitudeValue * MILE2) : null])
        .sort((a, b) => a[0] - b[0]);
      return { id: id.replace('EONET_', ''), name: title.match(/\b([A-D])-?(\d+[A-Z]*)\b/)?.slice(1).join(''), path };
    })
    .filter(b => b.name && b.path.length)
    .sort((a, b) => (areaOf(b) ?? 0) - (areaOf(a) ?? 0));
}
/** Its size when it was last measured, in square km. */
export const areaOf = ({ path }) => path.findLast(p => p[3])?.[3] ?? null;
