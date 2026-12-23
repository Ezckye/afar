// The paths of great storms of the past, from NOAA. The past doesn't change, so each is asked for once: from then on the live site has it.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DATA, get, lastCopy, save } from '../lib.mjs';
import { GREAT } from '../../site/js/about/cyclones.js';

/** NOAA has the same table in two places. One can be asked for a single storm. The other has files with every storm of some years, or of an ocean. */
const ASK = 'https://erddap.aoml.noaa.gov/hdb/erddap/tabledap/IBTrACS_since1980_1.csv',
  FILES = 'https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv',
  OCEAN = { Philippines: 'WP', Shanghai: 'WP', Acapulco: 'EP', across: 'SI' }; // by the first word of the place. The rest is the Atlantic

/** Where a storm was every six hours, and its wind in knots. The table has a line of names and one of units, whichever place it is from. */
export function pathFrom(csv, name, season) {
  const [head, , ...lines] = csv.trim().split('\n'),
    names = head.trim().toLowerCase().split(','),
    column = (...ways) => names.findIndex(n => ways.includes(n)),
    [time, lat, lon, wind, who, when] = [['time', 'iso_time'], ['latitude', 'lat'], ['longitude', 'lon'], ['usa_wind'], ['name'], ['season']].map(ways => column(...ways));
  return lines
    .map(line => line.split(','))
    .filter(f => who < 0 || !name || (f[who] === name.toUpperCase() && +f[when] === season))
    .map(f => [Date.parse(f[time].replace(' ', 'T').replace(/Z?$/, 'Z')), +(+f[lat]).toFixed(1), +(((+f[lon] + 540) % 360) - 180).toFixed(1), Math.round(f[wind])])
    .filter(([ms, a, b, knots]) => ms % 216e5 === 0 && Math.abs(a) <= 90 && Math.abs(b) <= 180 && knots > 0)
    .sort((a, b) => a[0] - b[0]);
}

async function find({ name, season, place }) {
  const lately = season >= new Date().getUTCFullYear() - 2,
    part = lately ? 'last3years' : (OCEAN[place.split(/\W/)[0]] ?? 'NA'),
    ways = [`${ASK}?time,latitude,longitude,usa_wind&name=%22${name.toUpperCase()}%22&season=${season}`, `${FILES}/ibtracs.${part}.list.v04r01.csv`],
    trouble = [];
  for (const way of ways)
    try {
      const path = pathFrom(await get(way, { tries: 2, maxAge: 3 }), name, season);
      if (path.length >= 8) return path;
      trouble.push(`only ${path.length} points`);
    } catch (e) {
      trouble.push(e.cause?.message ?? e.message);
    }
  throw new Error(trouble.join('; '));
}

export async function cyclones() {
  const here = JSON.parse(await readFile(join(DATA, 'cyclones.json'))),
    paths = { ...(await lastCopy('cyclones.json'))?.paths, ...here.paths },
    missing = [];
  for (const storm of GREAT)
    if (!paths[storm.key])
      try {
        paths[storm.key] = await find(storm);
      } catch (e) {
        missing.push(`${storm.key} (${e.message})`);
      }
  if (missing.length) console.warn(`  missing: ${missing.join(', ')}`);
  await save('cyclones.json', { from: 'NOAA', at: new Date().toISOString(), paths });
  return Object.fromEntries(Object.entries(paths).map(([key, path]) => [key, path.length]));
}
