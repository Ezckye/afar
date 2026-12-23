// Does our math agree with where NASA's antennas really point? The live feed gives each dish's bearing and height, rounded to whole
// degrees. We work out where the craft it is hearing should be, and measure the angle between the two.
// Usage: node tools/check-antennas.mjs [folder of saved dsn.xml files]
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { DATA, get } from './lib.mjs';
import { makeFleet, addLoopers } from '../site/js/craft.js';
import { parseDsn, offTarget, FEED } from '../site/js/dsn.js';

const read = async name => JSON.parse(await readFile(join(DATA, name)));
export async function loadFleet() {
  const bin = await readFile(join(DATA, 'spacecraft.bin')),
    fleet = makeFleet(
      await read('spacecraft.json'),
      bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength),
    );
  addLoopers(fleet, await read('satellites.json'));
  return fleet;
}

/** One reading for each link that data is flowing over: [craft, degrees off, when]. A dish still turning into place proves nothing. */
export function readings(xml, fleet) {
  const out = [];
  for (const link of parseDsn(xml).links) {
    const craft = fleet.byDsn.get(link.code);
    if (!craft || !(link.down?.rate > 0)) continue;
    const off = offTarget(link, craft);
    if (off !== null) out.push([craft.key, Math.round(off * 100) / 100, link.time]);
  }
  return out;
}

export function summary(list) {
  const off = list.map(r => r[1]).sort((a, b) => a - b),
    at = share => off[Math.floor((off.length - 1) * share)];
  return {
    count: off.length,
    craft: new Set(list.map(r => r[0])).size,
    median: at(0.5),
    p95: at(0.95),
    worst: at(1),
  };
}

if (process.argv[1] === import.meta.filename) {
  const fleet = await loadFleet(),
    folder = process.argv[2],
    seen = new Map();
  const add = xml => readings(xml, fleet).forEach(r => seen.set(r[0] + r[2], r));
  if (folder)
    for (const f of (await readdir(folder)).filter(f => f.endsWith('.xml')))
      add(await readFile(join(folder, f), 'utf8'));
  else add(await get(FEED));
  const all = [...seen.values()];
  for (const key of new Set(all.map(r => r[0]))) {
    const s = summary(all.filter(r => r[0] === key));
    console.log(
      fleet.byKey.get(key).name.padEnd(28),
      String(s.count).padStart(5),
      'readings, median',
      s.median.toFixed(2) + '°, worst',
      s.worst.toFixed(2) + '°',
    );
  }
  console.log(summary(all));
}
