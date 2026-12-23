// The paths of great storms of the past, from NOAA. The past doesn't change, so each is asked for once: from then on the live site has it.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DATA, get, lastCopy, save } from '../lib.mjs';
import { GREAT } from '../../site/js/about/cyclones.js';

const TRACKS = 'https://erddap.aoml.noaa.gov/hdb/erddap/tabledap/IBTrACS_since1980_1.csv';

/** Where it was every six hours, and its wind in knots. The table has a line of names and one of units. */
export function pathFrom(csv) {
  const [head, , ...lines] = csv.trim().split('\n'),
    names = head.split(','),
    [time, lat, lon, wind] = ['time', 'latitude', 'longitude', 'usa_wind'].map(name => names.indexOf(name));
  return lines
    .map(line => line.split(','))
    .map(f => [Date.parse(f[time]), +(+f[lat]).toFixed(1), +(((+f[lon] + 540) % 360) - 180).toFixed(1), Math.round(f[wind])])
    .filter(([ms, a, b, knots]) => ms % 216e5 === 0 && Math.abs(a) <= 90 && Math.abs(b) <= 180 && knots > 0)
    .sort((a, b) => a[0] - b[0]);
}

export async function cyclones() {
  const here = JSON.parse(await readFile(join(DATA, 'cyclones.json'))),
    paths = { ...(await lastCopy('cyclones.json'))?.paths, ...here.paths },
    missing = [];
  for (const { key, name, season } of GREAT) {
    if (paths[key]) continue;
    try {
      const path = pathFrom(await get(`${TRACKS}?time,latitude,longitude,usa_wind&name=%22${name.toUpperCase()}%22&season=${season}`, { tries: 2 }));
      if (path.length < 8) throw new Error(`only ${path.length} points`);
      paths[key] = path;
    } catch (e) {
      missing.push(`${key} (${e.message})`);
    }
  }
  if (missing.length) console.warn(`  missing: ${missing.join(', ')}`);
  await save('cyclones.json', { from: 'NOAA', at: new Date().toISOString(), paths });
  return Object.fromEntries(Object.entries(paths).map(([key, path]) => [key, path.length]));
}
