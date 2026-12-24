// Orbits of every active satellite, from CelesTrak.
import { gzipSync } from 'node:zlib';
import { get, save } from '../lib.mjs';
import { packOrbits, parseCSV } from '../../site/js/orbits.js';

const GP = 'https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=csv';
const SATCAT = 'https://celestrak.org/satcat/records.php?GROUP=active&FORMAT=csv';

export async function satellites() {
  // CelesTrak updates every two hours and asks people not to download more often than that.
  const d = packOrbits(await get(GP, { maxAge: 5, tries: 2 }));
  if (d.count < 5000) throw new Error(`only ${d.count} satellites, expected thousands`);
  const catalogue = await get(SATCAT, { maxAge: 72, tries: 2 }).then(parseCSV, () => []),
    info = new Map(catalogue.map(c => [+c.NORAD_CAT_ID, c]));
  await save('satellites.json', {
    from: 'CelesTrak',
    at: new Date().toISOString(),
    ...d,
    owner: d.id.map(id => info.get(id)?.OWNER ?? ''),
    launch: d.id.map(id => info.get(id)?.LAUNCH_DATE ?? ''),
    site: d.id.map(id => info.get(id)?.LAUNCH_SITE ?? ''),
  });
  const sites = Object.fromEntries(d.id.map((id, k) => [(d.intl[k] ?? '').slice(0, 8), info.get(id)?.LAUNCH_SITE ?? '']));
  console.log('COPY sites ' + gzipSync(JSON.stringify(sites), { level: 9 }).toString('base64')); // for one run, to save a first copy with the code
  return { satellites: d.count };
}
