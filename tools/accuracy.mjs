// Checks this project against the world and saves the score, which the page shows under "What's real".
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { get, save, published, DATA } from './lib.mjs';
import { FEED } from '../site/js/dsn.js';
import * as antennas from './check-antennas.mjs';
import * as storms from './check-storms.mjs';
import { moonScore } from './check-moons.mjs';

const DAY = 864e5,
  KEEP = 2000; // antenna readings to remember

/** Carry on from the last score: the one on the live site if it is newer, or else the one saved with the code. */
async function lastScore() {
  await published(['accuracy.json']).catch(() => false);
  const last = await readFile(join(DATA, 'accuracy.json')).then(JSON.parse, () => ({}));
  return { readings: last.readings ?? [], scores: last.scores ?? [], first: last.antennas?.first, moons: last.moons };
}

export async function accuracy(now = Date.now(), folder) {
  const old = await lastScore(),
    fleet = await antennas.loadFleet();
  const snapshots = folder
    ? await Promise.all(
        (await readdir(folder)).filter(f => f.endsWith('.xml')).map(f => readFile(join(folder, f), 'utf8')),
      )
    : [await get(FEED).catch(() => '')];
  const known = new Map(old.readings.map(r => [r[0] + r[2], r]));
  for (const xml of snapshots) for (const r of antennas.readings(xml, fleet)) known.set(r[0] + r[2], r);
  const readings = [...known.values()].sort((a, b) => a[2] - b[2]).slice(-KEEP);

  // The first time, go back to 2020. After that, only look at the last two months.
  const from = old.scores.length ? now - 60 * DAY : Date.parse('2020-01-01'),
    fresh = await storms
      .scoreForecasts(from, now, 6)
      .catch(e => (console.warn('  storm check:', e.message), [])),
    scores = [...new Map([...old.scores, ...fresh]).entries()].sort((a, b) => a[0] - b[0]);

  const result = {
    at: new Date(now).toISOString(),
    antennas: {
      ...antennas.summary(readings),
      first: old.first ?? new Date(readings[0]?.[2] ?? now).toISOString().slice(0, 10),
    },
    storms: storms.summary(scores),
    moons: await moonScore(now).catch(e => (console.warn('  moon check:', e.message), old.moons)),
    readings,
    scores,
  };
  await save('accuracy.json', result);
  return { antennas: result.antennas, storms: result.storms, moons: result.moons };
}
// By hand, with a folder of saved antenna snapshots: node tools/accuracy.mjs <folder>
if (process.argv[1] === import.meta.filename) console.log(await accuracy(Date.now(), process.argv[2]));
