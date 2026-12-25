// How far from the magnetic equator each place on the Earth is, as it counts for auroras: which latitude its line of the magnetic field belongs to, 110 km up. Writes
// site/data/shells.json, a value for every 5 degrees of latitude (from the south pole) and every 10 of longitude (from -180). site/js/magnet.js follows the lines, and gives
// up on those that go out farther than 12 radii of the Earth, so close to the poles the values stop at 73. The field drifts: once in five years is enough.
//
//     node tools/make-shells.mjs
import { writeFileSync } from 'node:fs';
import { follow } from '../site/js/magnet.js';

const ms = Date.UTC(2027, 0, 1),
  steps = (from, to, by) => Array.from({ length: (to - from) / by + 1 }, (_, i) => from + i * by),
  rows = steps(-90, 90, 5).map(lat => steps(-180, 180, 10).map(lon => +follow({ lat, lon }, { ms }).lat.toFixed(1)));
writeFileSync(new URL('../site/data/shells.json', import.meta.url), JSON.stringify(rows));
console.log(`${rows.length} rows of ${rows[0].length}, from ${Math.min(...rows.flat())} to ${Math.max(...rows.flat())} degrees`);
