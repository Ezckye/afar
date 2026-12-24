// NASA's maps of the ground, which the page asks for in small pieces while somebody looks at them. Nothing is kept from here: this only tells
// whether each of them still answers, because the page would go on without a word if one didn't.
import { MAPS } from '../../site/js/gl/closeup.js';
import { photosOf } from '../../site/js/days.js';
import { get } from '../lib.mjs';

/** The levels to try, where that is more than the finest, and over which place: Shanghai. */
const LEVELS = { land: [7, 8, 11] },
  [LON, LAT] = [121.47, 31.23];

export async function maps() {
  const [photo] = photosOf(new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10)),
    found = {},
    lost = [];
  for (const [name, { across, last, at }] of Object.entries(MAPS))
    for (const z of LEVELS[name] ?? [last]) {
      const wide = across / 2 ** z,
        address = at(z, Math.floor((LON + 180) / wide), Math.floor((90 - LAT) / wide), photo);
      try {
        found[`${name} ${z}`] = `${Math.round((await get(address, { as: 'bytes', tries: 2, timeout: 30e3 })).length / 1024)} KB`;
      } catch (e) {
        lost.push(`${name} ${z}: ${e.message}`);
      }
    }
  if (lost.length) throw new Error(lost.join(', '));
  return found;
}
