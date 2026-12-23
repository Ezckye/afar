// Every fire that a satellite saw by its heat in the last day, from NASA.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DATA, get, save } from '../lib.mjs';
import { fireCells, packFires, placeOf } from '../../site/js/fires.js';
import { angle } from '../../site/js/math.js';
import { compass } from '../../site/js/astro.js';

const FIRMS = 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/noaa-20-viirs-c2/csv/J1_VIIRS_C2_Global_24h.csv';

/** Which countries have the most: each cell counts for the country of the nearest city. */
async function byCountry(cells) {
  const cities = JSON.parse(await readFile(join(DATA, 'places.json'))).map(([, , country, lat, lon]) => ({ country, lat, lon, up: compass(lat, lon).up })),
    sum = {};
  for (const { at, count } of cells) {
    const { lat, lon } = placeOf(at),
      { up } = compass(lat, lon);
    let best,
      least = Infinity;
    for (const city of cities) {
      if (Math.abs(city.lat - lat) > least) continue;
      const away = angle(city.up, up) * (180 / Math.PI);
      if (away < least) [best, least] = [city, away];
    }
    sum[best.country] = (sum[best.country] ?? 0) + count;
  }
  return Object.entries(sum).sort((a, b) => b[1] - a[1]);
}

export async function fires() {
  const { count, day, cells } = fireCells(await get(FIRMS, { maxAge: 3 }));
  if (count < 1000) throw new Error(`only ${count} fires, expected many thousands`);
  const countries = (await byCountry(cells)).slice(0, 12);
  await save('fires.bin', packFires(cells));
  await save('fires.json', { from: 'NASA FIRMS', at: new Date().toISOString(), day, count, countries });
  return { fires: count, cells: cells.length, most: countries.slice(0, 3).map(c => c.join(' ')).join(', ') };
}
